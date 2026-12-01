import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupKind
} from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  createEmptyWorkspaceSetupDraft,
  draftFromWorkspaceConfig,
  mergeScannedRepos,
  sanitizeWorkspaceSetupDraft,
  switchDraftKind
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { isGitRepoKind } from '../../../../../../shared/repository/repo-kind'
import { readWorkspaceInstructions } from '../../../../../../shared/workspace-kit/workspace-instructions'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { readWorkspaceRootText } from '../../workspace-kit/workspace-kit-snapshot'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { createWorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { normalizeRuntimePathForComparison } from '../../../../../../shared/file-access/cross-platform-path'
import { isWorkspaceSetupApplyRunning } from './workspace-setup-apply-runner'
import { removeSessionSetupDrafts } from './workspace-setup-drafts-cleanup'
import { isDeepEqual } from './workspace-setup-apply-finish'
import {
  detectWorkspaceType,
  scanWorkspaceRepos,
  type WorkspaceTypeDetection
} from './workspace-setup-detection'
import { resolveWorkspaceSetupRoot, workspaceSetupHostSupport } from './workspace-setup-root'

/** A new guided setup with an empty draft for the detected type (D15); scanned repos are pre-filled. */
export function guidedSetupSessionFor(
  rootPath: string,
  detection: WorkspaceTypeDetection
): WorkspaceSetupSession {
  const empty = createEmptyWorkspaceSetupDraft(detection.kind, { rootHasGit: detection.rootHasGit })
  const draft = detection.scan.ok ? mergeScannedRepos(empty, detection.scan.repos) : empty
  return {
    ...createWorkspaceSetupSession(rootPath, draft),
    detection: {
      status: detection.conclusive ? 'conclusive' : 'inconclusive',
      message: detection.message
    }
  }
}

/**
 * The workspace's live setup session, or null. A session saved for another folder (the root was relocated or
 * moved) is stale: its draft no longer describes this root.
 */
export function selectWorkspaceSetupSession(workspaceKey: string): WorkspaceSetupSession | null {
  const session = useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!session || !root) {
    return null
  }
  return normalizeRuntimePathForComparison(session.rootPath) ===
    normalizeRuntimePathForComparison(root.rootPath)
    ? session
    : null
}

/** Starts (or keeps) the guided setup of a workspace: detection, an empty draft, nothing written (D5). */
export async function ensureGuidedWorkspaceSetup(
  workspaceKey: string,
  detection?: WorkspaceTypeDetection
): Promise<WorkspaceSetupSession | null> {
  const existing = selectWorkspaceSetupSession(workspaceKey)
  if (existing) {
    return existing
  }
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root) {
    return null
  }
  const session = guidedSetupSessionFor(
    root.rootPath,
    detection ?? (await detectWorkspaceType(root))
  )
  useAppStore.getState().putWorkspaceSetupSession(workspaceKey, session)
  return session
}

/** Drafts a rerun started from, by workspace: Close discards silently only while the draft still equals it. */
const rerunBaselines = new Map<string, WorkspaceSetupDraft>()

/** The member's answers: the Claude facts Review records on its own are not one, the member's import choice is. */
function answersOf(draft: WorkspaceSetupDraft): unknown {
  const { importChosenByMember, addAgentsImport } = draft.agentInstructions
  return { ...draft, agentInstructions: importChosenByMember ? { addAgentsImport } : null }
}

/** Whether a rerun's answers differ from the saved settings it started from (unknown baseline counts as changed). */
export function workspaceSetupRerunChanged(
  workspaceKey: string,
  draft: WorkspaceSetupDraft
): boolean {
  const baseline = rerunBaselines.get(workspaceKey)
  return !baseline || !isDeepEqual(answersOf(baseline), answersOf(draft))
}

/**
 * Run guided setup again (3.11): the draft starts from the saved `.workspace/instructions.md` (roles, team docs, doc
 * links, agent), with repos found since added, so applying unchanged answers rewrites nothing. A file that no longer
 * reads falls back to a fresh setup.
 */
export async function ensureGuidedSetupRerun(
  workspaceKey: string
): Promise<WorkspaceSetupSession | null> {
  const existing = selectWorkspaceSetupSession(workspaceKey)
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (existing || !root) {
    return existing
  }
  const read = await readWorkspaceRootText(root.files, root.rootPath, WORKSPACE_INSTRUCTIONS_PATH)
  const parsed = read.kind === 'text' ? readWorkspaceInstructions(read.text) : null
  if (!parsed?.ok) {
    return ensureGuidedWorkspaceSetup(workspaceKey)
  }
  let draft = draftFromWorkspaceConfig(parsed.config, { docLinks: parsed.docLinks, rules: [] })
  draft = {
    ...draft,
    workspaceGit: { ...draft.workspaceGit, rootHasGit: isGitRepoKind(root.repo) }
  }
  if (draft.kind === 'multi-repo') {
    const scan = await scanWorkspaceRepos(root)
    draft = scan.ok ? mergeScannedRepos(draft, scan.repos) : draft
  }
  // Sanitized like every stored draft, so an untouched rerun compares equal.
  draft = sanitizeWorkspaceSetupDraft(draft)
  if (selectWorkspaceSetupSession(workspaceKey)) {
    return selectWorkspaceSetupSession(workspaceKey)
  }
  const session = createWorkspaceSetupSession(root.rootPath, draft)
  rerunBaselines.set(workspaceKey, draft)
  useAppStore.getState().putWorkspaceSetupSession(workspaceKey, session)
  return session
}

/**
 * Rescan (3.2/3.3): repos found since are added, rows the member shaped are kept, and a complete scan confirms the
 * type. Returns the scan's message when it could not finish.
 */
export async function rescanWorkspaceSetup(workspaceKey: string): Promise<string | null> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root || !selectWorkspaceSetupSession(workspaceKey)) {
    return null
  }
  const scan = await scanWorkspaceRepos(root)
  const store = useAppStore.getState()
  if (scan.ok) {
    store.updateWorkspaceSetupDraft(workspaceKey, (draft) => mergeScannedRepos(draft, scan.repos))
  }
  const message = !scan.ok
    ? scan.message
    : scan.truncated
      ? translate(
          'workflow.setup.scanTruncated',
          'The scan could not look into every folder (too deep, too many or unreadable).'
        )
      : null
  store.setWorkspaceSetupDetection(workspaceKey, {
    status: message === null ? 'conclusive' : 'inconclusive',
    message
  })
  return message
}

/**
 * The member's explicit type (D15) after an inconclusive scan: the draft restarts for that type (a single-repo draft
 * keeps its root row), the AI is kept, and the wizard rail restarts at the new type's first step.
 */
export function chooseWorkspaceSetupKind(workspaceKey: string, kind: WorkspaceSetupKind): boolean {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return false
  }
  // Session-level exception to member edits (6A): the type choice restarts the draft, the rail and detection in one
  // compare-and-set, so it cannot be a field edit; nothing in the restarted draft is a member's answer yet.
  const draft = switchDraftKind(session.draft, kind)
  const restarted = createWorkspaceSetupSession(session.rootPath, draft)
  return useAppStore.getState().transitionWorkspaceSetupSession(workspaceKey, session, {
    ...session,
    draft,
    wizard: restarted.wizard,
    detection: { status: 'conclusive', message: null }
  })
}

export type WorkspaceSetupCancelResult = {
  /** What could not be cleaned (the root is gone, the host refused, or other files stay in `.workspace/setup/`). */
  leftOnDisk: string | null
}

/**
 * Cancel (D5): remove this session's agent drafts on the verified root, then forget the answers. Cancel always
 * exits: when the root is gone or cleanup refuses, the session is still discarded and the result says what was left.
 * The session is removed only if it is still the one being cancelled.
 */
export async function cancelWorkspaceSetup(
  workspaceKey: string
): Promise<WorkspaceSetupCancelResult> {
  if (isWorkspaceSetupApplyRunning(workspaceKey)) {
    throw new Error(
      translate(
        'workflow.setup.cancelWhileApplying',
        'Setup is applying; wait for it to finish or stop on a failed step before cancelling.'
      )
    )
  }
  const session = useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]
  if (!session) {
    return { leftOnDisk: null }
  }
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  let leftOnDisk: string | null = null
  if (root && workspaceSetupHostSupport(root).supported) {
    try {
      const { leftover } = await removeSessionSetupDrafts(root, session)
      leftOnDisk = leftover
        ? translate(
            'workflow.setup.cancelLeftover',
            '.workspace/setup/ still holds files setup does not own; they were kept.'
          )
        : null
    } catch (error) {
      leftOnDisk = error instanceof Error ? error.message : String(error)
    }
  } else {
    leftOnDisk = translate(
      'workflow.setup.cancelUnreachable',
      'Orca could not reach this workspace’s folder, so any setup drafts there were left as they are.'
    )
  }
  if (useAppStore.getState().transitionWorkspaceSetupSession(workspaceKey, session, null)) {
    useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, false)
    rerunBaselines.delete(workspaceKey)
  }
  return { leftOnDisk }
}
