// Shared pieces of the setup chat controller: the workspace's session and root, its agent, refusals, prompt inputs.
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import { repositoryPreviewLines } from '../sections/repositories-preview-lines'
import { useAppStore } from '@/store'
import { readOwnedAgentSessionStatus } from '@/lib/agent-session/owned/owned-agent-session-messaging'
import {
  ownedAgentSessionHostRefusal,
  ownedAgentSessionTabId
} from '@/lib/agent-session/owned/owned-agent-session'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type {
  RulePlanPromptInput,
  SetupChatDraftKind,
  SetupPlanPromptInput
} from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import type { RepositoriesDescribePromptInput } from '../../../../../../shared/workspace-kit/setup-chat-describe-prompt'
import type { SkillPlanPromptInput } from '../../../../../../shared/workspace-kit/setup-chat-skill-prompt'
import { readSkillsScan } from '../skills/workspace-setup-skills-scan'
import type {
  SetupChatAnswer,
  SetupPlanAnswer
} from '../../../../../../shared/workspace-kit/setup-chat-answer-messages'
import {
  AGENTS_MD_FILE,
  WORKSPACE_SETUP_DRAFT_DIR
} from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type {
  WorkspaceSetupChatLive,
  WorkspaceSetupChatRefusal
} from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import {
  readWorkspaceRootText,
  readWorkspaceRules
} from '../../workspace-kit/workspace-kit-snapshot'
import {
  callWorkspaceSetupHostOp,
  resolveWorkspaceSetupRoot,
  selectWorkspaceSetupSession,
  type WorkspaceSetupRoot
} from '../engine/workspace-setup-root'
import { readWorkspaceHostPlatform } from '../sections/use-workspace-host-platform'
import { workspaceSetupSessionOwner } from './workspace-setup-session'
import {
  readTeamDocsPathStates,
  rulesPromptTeamDocs,
  rulesPromptTeamDocsFor
} from './rules-team-docs-sources'
import { rulesTeamDocsSources } from '../../../../../../shared/workflow/workspace-setup-rules-team-docs'
import {
  teamDocsSignature,
  type RulesPromptTeamDocs
} from '../../../../../../shared/workspace-kit/setup-chat-team-docs-lines'

/**
 * `state` (launches only): `started` once the agent proved its start, `starting` while the host has published the
 * chat but the agent has not answered yet (a later refusal shows as the chat view's refusal).
 */
export type WorkspaceSetupChatResult =
  /** `delivery` (sends): `unconfirmed` when the host could not confirm the agent received the text. */
  | { ok: true; state?: 'started' | 'starting'; delivery?: 'sent' | 'unconfirmed' }
  | { ok: false; refusal: WorkspaceSetupChatRefusal }

/** What the member (or a step) sends into the session. */
export type WorkspaceSetupChatMessage =
  | { kind: 'member'; text: string }
  /** Send answers (3.5): the Rules step's choices in one message, plus any rules typed alongside. */
  | { kind: 'answers'; answers: SetupChatAnswer[]; newRules?: string[]; batchId?: string }
  /** Send answers (3.2): the setup plan's open questions with the member's answers. */
  | { kind: 'plan-answers'; answers: SetupPlanAnswer[] }
  /** Organize with … (3.5): the rules prompt; starts the session when none runs. */
  | { kind: 'organize-rules'; chatRules?: string[] }
  /** The skills prompt with the member's words after it (3.6b); starts the session when none runs. */
  | { kind: 'start-skills'; text?: string }
  /** The skill plan's questions with the member's answers (3.6b). */
  | { kind: 'skill-answers'; answers: SetupChatAnswer[] }
  /** The Repositories chip (3.3): the describe prompt, with the chip's label as the member's message. */
  | { kind: 'describe-repositories'; label: string }
  /** Team docs changed since the running Rules chat was told (3.5): a context-only turn with the sources now. */
  | { kind: 'team-docs-update' }
  /** Ask … to fix (3.12): the problems Orca found in that draft. */
  | { kind: 'fix'; draft: SetupChatDraftKind }

/** How a start launches: the plain setup prompt, or one a chip or step supplies. */
export type StartOptions = {
  rules?: { chatRules: string[] }
  /** The Repositories chip's describe prompt starts the session (3.3); `label` is the member's message. */
  describe?: { label: string }
  /** The skills prompt starts the session (3.6b); `message` is the member's first words. */
  skills?: { message: string | null }
  /** Launch again even though a session is recorded live (Restart after a terminal agent exited to its shell). */
  restart?: boolean
  manualFor?: WorkspaceSetupChatRefusal['manualFor']
}

export type SetupChatContext = {
  workspaceKey: string
  session: WorkspaceSetupSession
  root: WorkspaceSetupRoot
}

export function refuse(
  workspaceKey: string,
  refusal: WorkspaceSetupChatRefusal
): { ok: false; refusal: WorkspaceSetupChatRefusal } {
  useAppStore.getState().setWorkspaceSetupChatLive(workspaceKey, (live) => ({ ...live, refusal }))
  return { ok: false, refusal }
}

export function clearRefusal(workspaceKey: string): void {
  useAppStore
    .getState()
    .setWorkspaceSetupChatLive(workspaceKey, (live) =>
      live.refusal === null ? live : { ...live, refusal: null }
    )
}

export function contextFor(workspaceKey: string): SetupChatContext | null {
  const session = selectWorkspaceSetupSession(workspaceKey)
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  return session && root ? { workspaceKey, session, root } : null
}

export function chosenAgent(session: WorkspaceSetupSession): TuiAgent | null {
  const id = session.draft.agent.agentId
  return id && isTuiAgent(id) ? id : null
}

export function ownerOf(workspaceKey: string, root: WorkspaceSetupRoot) {
  return workspaceSetupSessionOwner(workspaceKey, root.executionHostId)
}

/**
 * Why the chat cannot start here, before trying: no reachable root, no usable agent from Choose AI, or a paired
 * server owning the workspace (6B cannot hide a session there in Phase 1). Null when a start can be tried.
 */
export function workspaceSetupChatAvailability(
  workspaceKey: string
): WorkspaceSetupChatRefusal | null {
  const context = contextFor(workspaceKey)
  if (!context) {
    return { action: 'start', reason: 'no-root' }
  }
  if (!chosenAgent(context.session)) {
    return { action: 'start', reason: 'no-agent' }
  }
  const hostRefusal = ownedAgentSessionHostRefusal(context.root.rootWorktreeId)
  return hostRefusal ? { action: 'start', reason: hostRefusal } : null
}

/** The composer's model and reasoning apply to the agent they were picked for. */
export function pickedLaunchOptions(
  session: WorkspaceSetupSession,
  agent: TuiAgent
): Record<string, string> | undefined {
  const picked = session.pendingLaunchOptions
  return picked?.agent === agent ? picked.options : undefined
}

/** Public or private per remote URL, as the host's provider CLI answers; empty when it cannot say. */
export async function readRepoVisibilities({
  session,
  root
}: SetupChatContext): Promise<Record<string, 'public' | 'private' | null>> {
  const urls = [
    ...new Set(
      session.draft.repos.flatMap((repo) =>
        repo.onDisk === true && repo.remoteUrl ? [repo.remoteUrl] : []
      )
    )
  ]
  if (urls.length === 0) {
    return {}
  }
  try {
    return await callWorkspaceSetupHostOp(root, { op: 'remote-visibility', urls })
  } catch {
    return {}
  }
}

export function setupPromptInput(
  { workspaceKey, session, root }: SetupChatContext,
  visibilities: Record<string, 'public' | 'private' | null> = {}
): SetupPlanPromptInput {
  return {
    kind: session.draft.kind,
    roles: session.draft.roles,
    platform: readWorkspaceHostPlatform(root),
    language: workspaceSetupResolvedLanguage(session.draft),
    scan: {
      repos: session.draft.repos
        .filter((repo) => repo.onDisk === true && repo.path !== WORKSPACE_ROOT_REPO_PATH)
        .map((repo) => ({
          path: repo.path,
          branch: repo.branch,
          remoteUrl: repo.remoteUrl,
          ...(repo.lastCommitAt !== undefined ? { lastCommitAt: repo.lastCommitAt } : {}),
          ...(repo.remoteUrl && visibilities[repo.remoteUrl]
            ? { visibility: visibilities[repo.remoteUrl] }
            : {}),
          ...(repo.hasAgentsMd !== undefined ? { hasAgentsMd: repo.hasAgentsMd } : {}),
          ...(repo.detectedStack ? { detectedStack: repo.detectedStack } : {})
        })),
      complete: session.detection.status === 'conclusive'
    },
    // Describe with … text still waiting for a launch is the newest; a launched agent's stays for handovers.
    description: session.pendingDescription ?? session.chat?.description ?? null,
    teamDocs: rulesPromptTeamDocsFor(workspaceKey, session.draft, root)
  }
}

export async function rulesPromptInput(
  { workspaceKey, session, root }: SetupChatContext,
  chatRules: readonly string[]
): Promise<RulePlanPromptInput> {
  const [agentsMd, rules] = await Promise.all([
    readWorkspaceRootText(root.files, root.rootPath, AGENTS_MD_FILE).catch(() => null),
    readWorkspaceRules(root.files, root.rootPath)
  ])
  return {
    kind: session.draft.kind,
    roles: session.draft.roles,
    platform: readWorkspaceHostPlatform(root),
    language: workspaceSetupResolvedLanguage(session.draft),
    agentsMd: agentsMd?.kind === 'text' ? agentsMd.text : null,
    chatRules,
    teamDocs: rulesPromptTeamDocsFor(workspaceKey, session.draft, root),
    existingRuleFiles:
      rules.status === 'ready'
        ? rules.rules.map((rule) => ({ file: rule.file, when: rule.when }))
        : []
  }
}

/** What the describe prompt lists: the included repositories as the preview shows them, and the scan facts. */
export function describePromptInput(
  context: SetupChatContext,
  label: string,
  visibilities: Record<string, 'public' | 'private' | null> = {}
): RepositoriesDescribePromptInput {
  const { scan } = setupPromptInput(context, visibilities)
  const lines = repositoryPreviewLines(context.session.draft)
  const included = new Set(lines.map((line) => line.path))
  return {
    roles: context.session.draft.roles,
    platform: readWorkspaceHostPlatform(context.root),
    language: workspaceSetupResolvedLanguage(context.session.draft),
    scan: { ...scan, repos: scan.repos.filter((repo) => included.has(repo.path)) },
    repos: lines.map(({ path, what, yours }) => ({ path, what, yours })),
    teamDocs: rulesPromptTeamDocsFor(context.workspaceKey, context.session.draft, context.root),
    message: label
  }
}

/** What the skills prompt lists: the items the last scan found in the included repositories. */
export function skillsPromptInput(
  { workspaceKey, session, root }: SetupChatContext,
  message: string | null
): SkillPlanPromptInput {
  const included = new Set(
    session.draft.repos.filter((repo) => repo.included).map((repo) => repo.path)
  )
  return {
    platform: readWorkspaceHostPlatform(root),
    roles: session.draft.roles,
    language: workspaceSetupResolvedLanguage(session.draft),
    items: (readSkillsScan(workspaceKey)?.found ?? [])
      .filter((item) => included.has(item.repo))
      .map(({ repo, kind, name, installed }) => ({ repo, kind, name, installed })),
    message
  }
}

/**
 * The team docs now when a Rules chat was told something else (3.5): the next message into it carries them. Null
 * before the rules prompt (it lists them itself), when nothing changed, or while the host is still checking a source
 * (a settled list goes once, never a partial one). A chat with no record was told none.
 */
export function changedTeamDocs({
  workspaceKey,
  session,
  root
}: SetupChatContext): { teamDocs: RulesPromptTeamDocs; signature: string } | null {
  if (!session.chat?.rulesStarted) {
    return null
  }
  const sources = rulesTeamDocsSources(session.draft, readTeamDocsPathStates(workspaceKey))
  if (sources.some((source) => source.status === 'checking')) {
    return null
  }
  const teamDocs = rulesPromptTeamDocs(sources, root)
  const signature = teamDocsSignature(teamDocs)
  const told = session.chat.teamDocsSent ?? teamDocsSignature(undefined)
  return signature === told ? null : { teamDocs, signature }
}

/** A running session; one whose start failed (not signed in) is not, so Start launches again. */
export function hasLiveSession(workspaceKey: string, root: WorkspaceSetupRoot): boolean {
  const owner = ownerOf(workspaceKey, root)
  const state = useAppStore.getState()
  const phase = readOwnedAgentSessionStatus(state, owner).phase
  return ownedAgentSessionTabId(state, owner) !== null && phase !== 'gone' && phase !== 'failed'
}

export function liveDraft<K extends SetupChatDraftKind>(
  workspaceKey: string,
  kind: K
): WorkspaceSetupChatLive['drafts'][K] {
  return useAppStore.getState().workspaceSetupChatLiveByWorkspace[workspaceKey]?.drafts[kind]
}

/**
 * What a send says about who started the turn: Aurox's own prompts (organize, fix) start turns whose suggestions the
 * member did not ask for (`after` = the turn-end stamp before it); the member's words do (null).
 */
export function startsOwnTurn(
  message: WorkspaceSetupChatMessage,
  owner: ReturnType<typeof ownerOf>
): { after: number | null } | null {
  const own =
    message.kind === 'fix' ||
    message.kind === 'team-docs-update' ||
    (message.kind === 'organize-rules' && !message.chatRules?.some((rule) => rule.trim() !== ''))
  return own
    ? { after: readOwnedAgentSessionStatus(useAppStore.getState(), owner).turnEndedAt }
    : null
}

export function launchFailure(
  action: WorkspaceSetupChatRefusal['action'],
  failureReason: string | null | undefined
): WorkspaceSetupChatRefusal {
  return failureReason === 'notSignedIn'
    ? { action, reason: 'not-signed-in' }
    : { action, reason: 'launch-failed', ...(failureReason ? { message: failureReason } : {}) }
}

export function stillSetup(workspaceKey: string, setupId: string): boolean {
  return useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]?.setupId === setupId
}

export function ownedDraftPaths(session: WorkspaceSetupSession): string[] {
  return session.draftFiles.map((claim) => `${WORKSPACE_SETUP_DRAFT_DIR}/${claim.name}`)
}
