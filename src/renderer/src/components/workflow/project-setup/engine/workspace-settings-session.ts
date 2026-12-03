// Settings page (3.11): unsaved edits live in a `settings` session seeded from the saved file; nothing is written
// until Apply changes. The session exists only while something differs from the file, and it has one owner at a
// time: the settings page, or (after an explicit hand-over) the guided rerun, which hands it back on Close.
import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { claudeCheckInput } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import type { WorkspaceSetupHostFacts } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import { mergeScannedRepos } from '../../../../../../shared/workflow/workspace-setup-scan-merge'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import {
  rebaseWorkspaceSettingsDraft,
  workspaceSettingsChanges,
  type WorkspaceSettingsChange
} from '../../../../../../shared/workflow/workspace-settings-changes'
import {
  createWorkspaceSetupSession,
  type WorkspaceSettingsBaseline,
  filesTouchedByRun,
  type WorkspaceSetupSession
} from '../../../../../../shared/workflow/workspace-setup-session'
import { checkClaudeAgentsImport } from '../../../../../../shared/workspace-kit/claude-agents-import'
import { isWorkspaceSetupApplyRunning } from './workspace-setup-apply-runner'
import { scanWorkspaceRepos } from './workspace-setup-detection'
import { resolveWorkspaceSetupRoot } from './workspace-setup-root'
import { readWorkspaceSettingsSeed } from './workspace-settings-seed'
import { selectWorkspaceSetupSession } from './workspace-setup-start'

const store = useAppStore.getState

/** Bumped whenever a settings session starts or is discarded: an Undo from an older discard no longer applies. */
export const generations = new Map<string, number>()
const bump = (workspaceKey: string): number => {
  const next = (generations.get(workspaceKey) ?? 0) + 1
  generations.set(workspaceKey, next)
  return next
}
function settingsSession(workspaceKey: string): WorkspaceSetupSession | null {
  const session = selectWorkspaceSetupSession(workspaceKey)
  return session?.mode === 'settings' ? session : null
}

/** An editable settings session, created from `seed` on the first edit; none while a guided setup or a run holds it. */
function ensureSettingsSession(workspaceKey: string, seed: WorkspaceSettingsBaseline): boolean {
  const existing = selectWorkspaceSetupSession(workspaceKey)
  if (existing) {
    return existing.mode === 'settings' && existing.apply === null
  }
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root) {
    return false
  }
  bump(workspaceKey)
  store().putWorkspaceSetupSession(workspaceKey, {
    ...createWorkspaceSetupSession(root.rootPath, seed.draft, 'settings'),
    settingsBaseline: seed
  })
  return true
}

/** Back to no session once every edit is undone: the file already says it all. */
export function dropIfUnchanged(workspaceKey: string): void {
  const session = settingsSession(workspaceKey)
  const baseline = session?.settingsBaseline
  if (
    session &&
    baseline &&
    session.apply === null &&
    workspaceSettingsChanges(baseline.draft, session.draft).length === 0
  ) {
    store().transitionWorkspaceSetupSession(workspaceKey, session, null)
  }
}

/** One member edit on the settings page, through the same `editWorkspaceSetupDraft` as the wizard. */
export function editWorkspaceSettings(
  workspaceKey: string,
  seed: WorkspaceSettingsBaseline,
  edit: WorkspaceSetupMemberEdit
): void {
  if (!ensureSettingsSession(workspaceKey, seed)) {
    return
  }
  store().editWorkspaceSetupDraft(workspaceKey, edit)
  dropIfUnchanged(workspaceKey)
}

/**
 * 3.8 on the settings page: the member's import choice is recorded with the host's Claude check it was made on
 * (the page does not record checks on its own, so opening it never creates a change).
 */
export function chooseWorkspaceSettingsClaudeImport(
  workspaceKey: string,
  seed: WorkspaceSettingsBaseline,
  facts: WorkspaceSetupHostFacts,
  add: boolean
): void {
  if (!ensureSettingsSession(workspaceKey, seed)) {
    return
  }
  store().updateWorkspaceSetupDraft(workspaceKey, (draft) => ({
    ...draft,
    agentInstructions: {
      ...draft.agentInstructions,
      claudeCheck: checkClaudeAgentsImport(claudeCheckInput(facts.claude.files)),
      claudeVersion: facts.claude.version
    }
  }))
  editWorkspaceSettings(workspaceKey, seed, { kind: 'claude-import', add })
}

/** Rescan on the settings page: repositories found since setup become changes to apply. */
export async function rescanWorkspaceSettings(
  workspaceKey: string,
  seed: WorkspaceSettingsBaseline
): Promise<string | null> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root) {
    return null
  }
  const scan = await scanWorkspaceRepos(root)
  if (!scan.ok) {
    return scan.message
  }
  if (ensureSettingsSession(workspaceKey, seed)) {
    store().updateWorkspaceSetupDraft(workspaceKey, (draft) => mergeScannedRepos(draft, scan.repos))
    dropIfUnchanged(workspaceKey)
  }
  return scan.truncated
    ? translate(
        'workflow.setup.scanTruncated',
        'The scan could not look into every folder (too deep, too many or unreadable).'
      )
    : null
}

export type WorkspaceSettingsDiscard = { session: WorkspaceSetupSession; generation: number }

/** Discard: the edits go, nothing was written. Returns what Undo needs. */
export function discardWorkspaceSettings(workspaceKey: string): WorkspaceSettingsDiscard | null {
  const session = settingsSession(workspaceKey)
  if (!session || session.apply) {
    return null
  }
  if (!store().transitionWorkspaceSetupSession(workspaceKey, session, null)) {
    return null
  }
  return { session, generation: bump(workspaceKey) }
}

/**
 * Undo a Discard, only while nothing happened since: no newer settings session, the same root, and the file still
 * the one the edits started from (an Apply or an outside edit since makes the old draft stale).
 */
export async function restoreWorkspaceSettings(
  workspaceKey: string,
  discarded: WorkspaceSettingsDiscard
): Promise<boolean> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const baseline = discarded.session.settingsBaseline
  if (!root || root.rootPath !== discarded.session.rootPath || !baseline) {
    return false
  }
  const fresh = await readWorkspaceSettingsSeed(root).catch(() => null)
  // The workspace may have been removed (its session pruned) while the file was read.
  const still = resolveWorkspaceSetupRoot(workspaceKey)
  if (
    still?.rootPath !== discarded.session.rootPath ||
    fresh?.instructionsSignature !== baseline.instructionsSignature ||
    generations.get(workspaceKey) !== discarded.generation ||
    selectWorkspaceSetupSession(workspaceKey)
  ) {
    return false
  }
  bump(workspaceKey)
  store().putWorkspaceSetupSession(workspaceKey, discarded.session)
  return true
}

/** The files (instructions, folded rule names) a stopped run touched or whose text differs between what the edits started from and `fresh`. */
export function changedSettingsFiles(
  baseline: WorkspaceSettingsBaseline,
  fresh: WorkspaceSettingsBaseline
): Set<string> {
  const changed = new Set<string>(baseline.touchedFiles ?? [])
  if (baseline.instructionsSignature !== fresh.instructionsSignature) {
    changed.add('instructions')
  }
  const was = baseline.ruleSignatures ?? {}
  const now = fresh.ruleSignatures ?? {}
  for (const name of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (was[name] !== now[name]) {
      changed.add(name)
    }
  }
  return changed
}

function noteRunRuleChanges(): void {
  toast.info(
    translate(
      'workflow.setup.settings.runRuleChanges',
      'Some rule changes were applied; check the rules again before applying.'
    )
  )
}

function noteDroppedRuleEdits(count: number): void {
  if (count > 0) {
    toast.info(
      translate(
        'workflow.setup.settings.droppedRuleEdits',
        '{{count}} rule edit(s) were not carried over because their file changed on disk. Check the Rules list and redo them if needed.',
        { count }
      )
    )
  }
}

export type WorkspaceSettingsReload =
  | { kind: 'reloaded' }
  /** Settings changed both here and in the file; nothing changed yet, the member picks `prefer`. */
  | { kind: 'conflicts'; conflicts: WorkspaceSettingsChange[] }
  /** The file now describes another workspace type; nothing changed, only Discard applies. */
  | { kind: 'incompatible' }

/**
 * Reload after `.workspace/instructions.md` changed on disk: the new file becomes the baseline and the member's
 * changes are merged three-way on top. Without `prefer`, overlapping changes are reported, not resolved.
 */
export type WorkspaceSettingsConflictChoice = {
  prefer: 'mine' | 'theirs'
  /** The draft and file the shown conflict list came from: a choice never covers changes made after it. */
  draft: WorkspaceSetupSession['draft']
  instructionsSignature: string
}

export function reloadWorkspaceSettings(
  workspaceKey: string,
  fresh: WorkspaceSettingsBaseline,
  choice?: WorkspaceSettingsConflictChoice
): WorkspaceSettingsReload {
  const session = settingsSession(workspaceKey)
  const baseline = session?.settingsBaseline
  if (!session || !baseline || session.apply) {
    return { kind: 'reloaded' }
  }
  // Either input changed since the list was shown: list again instead of deciding unseen settings.
  const prefer =
    choice &&
    choice.draft === session.draft &&
    choice.instructionsSignature === fresh.instructionsSignature
      ? choice.prefer
      : undefined
  const rebased = rebaseWorkspaceSettingsDraft(
    baseline.draft,
    session.draft,
    fresh.draft,
    prefer ?? 'mine',
    changedSettingsFiles(baseline, fresh)
  )
  if (rebased.kind === 'incompatible') {
    return rebased
  }
  if (rebased.conflicts.length > 0 && !prefer) {
    return { kind: 'conflicts', conflicts: rebased.conflicts }
  }
  noteDroppedRuleEdits(rebased.droppedRuleEdits)
  store().transitionWorkspaceSetupSession(
    workspaceKey,
    session,
    workspaceSettingsChanges(fresh.draft, rebased.draft).length === 0
      ? null
      : { ...session, draft: rebased.draft, settingsBaseline: fresh }
  )
  return { kind: 'reloaded' }
}

/**
 * Back to editing after a run stopped (3.11), from the settings page or from a guided rerun the settings page handed
 * over: the run goes, the edits stay with the settings page. What the run wrote is now in the file, so the edits are
 * re-based on it; when that needs a choice, the old baseline stays and the page asks (Reload).
 */
export async function returnToWorkspaceSettings(workspaceKey: string): Promise<boolean> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  const owned = session?.mode === 'settings' || Boolean(session?.handover)
  if (
    !session?.apply ||
    !owned ||
    !root ||
    session.apply.state === 'running' ||
    isWorkspaceSetupApplyRunning(workspaceKey)
  ) {
    return false
  }
  const fresh = await readWorkspaceSettingsSeed(root).catch(() => null)
  if (selectWorkspaceSetupSession(workspaceKey) !== session) {
    return false
  }
  const stopped: WorkspaceSetupSession = {
    ...session,
    mode: 'settings',
    apply: null,
    handover: null,
    wizard: createWorkspaceSetupSession(session.rootPath, session.draft, 'settings').wizard
  }
  const baseline = session.settingsBaseline
  const touched = filesTouchedByRun(session.apply)
  const withTouched = baseline ? { ...baseline, touchedFiles: touched } : null
  const rebased =
    fresh && withTouched
      ? rebaseWorkspaceSettingsDraft(
          withTouched.draft,
          session.draft,
          fresh.draft,
          'mine',
          changedSettingsFiles(withTouched, fresh)
        )
      : null
  const clean =
    fresh &&
    rebased?.kind === 'merged' &&
    rebased.conflicts.every((conflict) => conflict.kind === 'rules')
  if (clean && (rebased.droppedRuleEdits > 0 || touched.some((file) => file !== 'instructions'))) {
    noteRunRuleChanges()
  }
  store().transitionWorkspaceSetupSession(
    workspaceKey,
    session,
    clean
      ? { ...stopped, draft: rebased.draft, settingsBaseline: fresh }
      : { ...stopped, ...(withTouched ? { settingsBaseline: withTouched } : {}) }
  )
  dropIfUnchanged(workspaceKey)
  return true
}

/** Recovery (file gone or invalid): the edits, and a stopped run with them, are dropped; never while one runs. */
export function dropWorkspaceSettings(workspaceKey: string): boolean {
  const session = settingsSession(workspaceKey)
  if (
    !session ||
    session.apply?.state === 'running' ||
    isWorkspaceSetupApplyRunning(workspaceKey)
  ) {
    return false
  }
  bump(workspaceKey)
  return store().transitionWorkspaceSetupSession(workspaceKey, session, null)
}
