import { isGitRepoKind } from '../../../../../../shared/repository/repo-kind'
import { useAppStore } from '@/store'
import { getIntlLocale, translate } from '@/i18n/i18n'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupKind
} from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  createEmptyWorkspaceSetupDraft,
  sanitizeWorkspaceSetupDraft,
  switchDraftKind
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { mergeScannedRepos } from '../../../../../../shared/workflow/workspace-setup-scan-merge'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { createWorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import { isWorkspaceSetupApplyRunning } from './workspace-setup-apply-runner'
import { removeSessionSetupDrafts, setupDraftsLeftMessage } from './workspace-setup-drafts-cleanup'
import { readWorkspaceSettingsSeed } from './workspace-settings-seed'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import { defaultWorkspaceLanguage } from '../../../../../../shared/workspace-kit/workspace-language'
import { stopWorkspaceSetupChatForCleanup } from '../setup-session/workspace-setup-chat-stop'
import { runSetupChatExclusive } from '../setup-session/workspace-setup-chat-lock'
import {
  detectWorkspaceType,
  scanWorkspaceRepos,
  type WorkspaceTypeDetection
} from './workspace-setup-detection'
import {
  resolveWorkspaceSetupRoot,
  selectWorkspaceSetupSession,
  workspaceSetupHostSupport
} from './workspace-setup-root'

export { selectWorkspaceSetupSession } from './workspace-setup-root'

/** A new guided setup with an empty draft for the detected type (D15); scanned repos are pre-filled. */
export function guidedSetupSessionFor(
  rootPath: string,
  detection: WorkspaceTypeDetection
): WorkspaceSetupSession {
  const empty = {
    ...createEmptyWorkspaceSetupDraft(detection.kind, { rootHasGit: detection.rootHasGit }),
    language: defaultWorkspaceLanguage(getIntlLocale())
  }
  const draft = detection.scan.ok ? mergeScannedRepos(empty, detection.scan.repos) : empty
  return {
    ...createWorkspaceSetupSession(rootPath, draft),
    detection: {
      status: detection.conclusive ? 'conclusive' : 'inconclusive',
      message: detection.message,
      report: detection.report
    }
  }
}

/** Starts (or keeps) the guided setup of a workspace: detection, an empty draft, nothing written (D5). */
export async function ensureGuidedWorkspaceSetup(
  workspaceKey: string,
  detection?: WorkspaceTypeDetection
): Promise<WorkspaceSetupSession | null> {
  const existing = selectWorkspaceSetupSession(workspaceKey)
  if (existing) {
    // The settings page owns a settings session; only its explicit hand-over gives it to the wizard.
    return existing.mode === 'guided' ? existing : null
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
  const session = selectWorkspaceSetupSession(workspaceKey)
  const baseline =
    rerunBaselines.get(workspaceKey) ?? session?.handover?.draft ?? session?.settingsBaseline?.draft
  return !baseline || !isDeepEqual(answersOf(baseline), answersOf(draft))
}

/** The answers a rerun opened from the settings page compares with on Close (the settings draft handed over). */
export function rememberRerunBaseline(workspaceKey: string, draft: WorkspaceSetupDraft): void {
  rerunBaselines.set(workspaceKey, draft)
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
    return existing?.mode === 'guided' ? existing : null
  }
  const seed = await readWorkspaceSettingsSeed(root)
  if (!seed) {
    return ensureGuidedWorkspaceSetup(workspaceKey)
  }
  let draft = seed.draft
  if (draft.kind === 'multi-repo') {
    const scan = await scanWorkspaceRepos(root)
    draft = scan.ok ? mergeScannedRepos(draft, scan.repos) : draft
  }
  // Sanitized like every stored draft, so an untouched rerun compares equal.
  draft = sanitizeWorkspaceSetupDraft(draft)
  const raced = selectWorkspaceSetupSession(workspaceKey)
  if (raced) {
    return raced.mode === 'guided' ? raced : null
  }
  // The rerun keeps the file it started from: its instructions write is fenced to that text.
  const session = { ...createWorkspaceSetupSession(root.rootPath, draft), settingsBaseline: seed }
  rerunBaselines.set(workspaceKey, draft)
  useAppStore.getState().putWorkspaceSetupSession(workspaceKey, session)
  return session
}

/**
 * Rescan (3.2/3.3): repos found since are added, rows the member shaped are kept, and a complete scan confirms the
 * type. Returns what the scan could not read (null when it read everything); the session keeps the same report.
 */
export async function rescanWorkspaceSetup(
  workspaceKey: string
): Promise<WorkspaceScanReport | null> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!root || !session) {
    return null
  }
  const scan = await scanWorkspaceRepos(root)
  const store = useAppStore.getState()
  if (scan.ok) {
    store.updateWorkspaceSetupDraft(workspaceKey, (draft) => mergeScannedRepos(draft, scan.repos))
  }
  // As at detection (D15): only a Git root whose scan found nothing and could not read everything is undecided.
  const undecided =
    isGitRepoKind(root.repo) &&
    (!scan.ok || scan.repos.length === 0) &&
    scan.report !== null &&
    scan.report.kind !== 'too-many'
  store.setWorkspaceSetupDetection(workspaceKey, {
    status: undecided ? 'inconclusive' : 'conclusive',
    message: null,
    report: scan.report,
    capKept: session.detection.capKept
  })
  return scan.report
}

/** Keep this folder (3.2): the notice about more than 20 repositories stays hidden, also after a restart. */
export function keepWorkspaceSetupScanCap(workspaceKey: string): void {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (session) {
    useAppStore
      .getState()
      .setWorkspaceSetupDetection(workspaceKey, { ...session.detection, capKept: true })
  }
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
  /**
   * The setup agent's stop could not be confirmed: nothing was deleted and the setup was kept (its record is what a
   * retry stops and cleans), so Cancel did not happen.
   */
  agentNotStopped: string | null
}

/**
 * Cancel (D5): stop the setup agent with proof, read its drafts a last time, remove only the drafts it wrote on the
 * verified root, then forget the answers. Runs in the workspace's setup lock, so a Cancel during the first launch
 * waits for it and stops what it started. When the root is gone or cleanup refuses, the session is still discarded
 * and the result says what was left; an unconfirmed stop keeps everything for a retry.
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
  return runSetupChatExclusive(workspaceKey, () => cancelUnlocked(workspaceKey))
}

async function cancelUnlocked(workspaceKey: string): Promise<WorkspaceSetupCancelResult> {
  // Re-checked in the lock: an Apply may have started while this Cancel waited for a Start or Change AI.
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
    return { leftOnDisk: null, agentNotStopped: null }
  }
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const stopped = await stopWorkspaceSetupChatForCleanup(workspaceKey, root)
  if (!stopped.ok) {
    return { leftOnDisk: null, agentNotStopped: stopped.message }
  }
  // The final read may have updated the claims: that newer record of the same setup is the one to clean and drop.
  const cancelled = useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]
  if (cancelled?.setupId !== session.setupId) {
    return { leftOnDisk: null, agentNotStopped: null }
  }
  let leftOnDisk: string | null = null
  if (root && workspaceSetupHostSupport(root).supported) {
    try {
      leftOnDisk = setupDraftsLeftMessage(await removeSessionSetupDrafts(root, cancelled))
    } catch (error) {
      leftOnDisk = error instanceof Error ? error.message : String(error)
    }
  } else if (cancelled.draftFiles.length > 0) {
    leftOnDisk = translate(
      'workflow.setup.cancelUnreachable',
      'Aurox could not reach this workspace’s folder, so any setup drafts there were left as they are.'
    )
  }
  // A rerun the settings page handed over goes back to it with the settings edits it had, never dropped.
  const handedBack = cancelled.handover
    ? {
        ...createWorkspaceSetupSession(cancelled.rootPath, cancelled.handover.draft, 'settings'),
        settingsBaseline: cancelled.settingsBaseline ?? null
      }
    : null
  if (useAppStore.getState().transitionWorkspaceSetupSession(workspaceKey, cancelled, handedBack)) {
    useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, false)
    rerunBaselines.delete(workspaceKey)
  }
  return { leftOnDisk, agentNotStopped: null }
}
