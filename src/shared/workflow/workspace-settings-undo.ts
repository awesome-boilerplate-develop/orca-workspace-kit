// Update mode (3.11): which saved settings belong to which wizard step / settings group / Docs block, and how one of
// them goes back to the saved values. The wizard and the settings page both read this, so they agree on every scope.
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type { WorkspaceSetupDraft, WorkspaceSetupDraftRepo } from './workspace-setup-draft'
import {
  workspaceSettingsChanges,
  type WorkspaceSettingsChange
} from './workspace-settings-changes'

/** A wizard step, or `settings-agent` for the settings page's Agent group (which also holds the language). */
export type SettingsUndoStep =
  | 'choose-ai'
  | 'start'
  | 'repositories'
  | 'repository'
  | 'rules'
  | 'skills'
  | 'docs'
  | 'work-source'
  | 'agent-instructions'
  | 'settings-agent'

export type SettingsUndoScope =
  | { kind: 'step'; step: SettingsUndoStep }
  /** Docs: the whole-workspace block. */
  | { kind: 'docs-whole' }
  /** Docs: one repository's row in Docs per repository. */
  | { kind: 'docs-repo'; path: string }

const STEP_KINDS: Record<SettingsUndoStep, readonly WorkspaceSettingsChange['kind'][]> = {
  'choose-ai': ['agent', 'default-agent'],
  start: ['language'],
  repositories: ['repo', 'pending-clone-urls'],
  repository: ['repo', 'language'],
  rules: ['rules', 'rule-file'],
  skills: ['skills'],
  docs: ['team-docs', 'repo-docs'],
  'work-source': ['work-source'],
  'agent-instructions': ['claude-import'],
  'settings-agent': ['agent', 'default-agent', 'language']
}

const samePath = (a: string, b: string): boolean => foldWorkspacePath(a) === foldWorkspacePath(b)

function findRepo(draft: WorkspaceSetupDraft, path: string): WorkspaceSetupDraftRepo | undefined {
  return draft.repos.find((row) => samePath(row.path, path))
}

/** Docs lists only repositories that are in the workspace; a repo left out elsewhere is that step's change. */
function listedInDocs(draft: WorkspaceSetupDraft, path: string): boolean {
  return findRepo(draft, path)?.included === true
}

function inScope(
  change: WorkspaceSettingsChange,
  draft: WorkspaceSetupDraft,
  scope: SettingsUndoScope
): boolean {
  switch (scope.kind) {
    case 'step':
      return (
        STEP_KINDS[scope.step].includes(change.kind) &&
        (change.kind !== 'repo-docs' || listedInDocs(draft, change.path))
      )
    case 'docs-whole':
      return change.kind === 'team-docs'
    case 'docs-repo':
      return (
        change.kind === 'repo-docs' &&
        samePath(change.path, scope.path) &&
        listedInDocs(draft, change.path)
      )
  }
}

/** The settings of `scope` that differ from the saved ones; the badge, the button and the toast count read this. */
export function settingsUndoChanges(
  saved: WorkspaceSetupDraft,
  draft: WorkspaceSetupDraft,
  scope: SettingsUndoScope
): WorkspaceSettingsChange[] {
  return workspaceSettingsChanges(saved, draft).filter((change) => inScope(change, draft, scope))
}

function withRepo(
  draft: WorkspaceSetupDraft,
  path: string,
  next: (row: WorkspaceSetupDraftRepo | undefined) => WorkspaceSetupDraftRepo | null
): WorkspaceSetupDraft {
  const at = draft.repos.findIndex((row) => samePath(row.path, path))
  const row = next(at === -1 ? undefined : draft.repos[at])
  if (at === -1) {
    return row ? { ...draft, repos: [...draft.repos, row] } : draft
  }
  return {
    ...draft,
    repos: row
      ? draft.repos.map((entry, index) => (index === at ? row : entry))
      : draft.repos.filter((_, index) => index !== at)
  }
}

/** Puts one setting back to its saved value and touches nothing else. */
function restoreChange(
  draft: WorkspaceSetupDraft,
  saved: WorkspaceSetupDraft,
  change: WorkspaceSettingsChange
): WorkspaceSetupDraft {
  switch (change.kind) {
    case 'agent':
    case 'default-agent':
      return { ...draft, agent: saved.agent }
    case 'language': {
      const { language: _current, ...rest } = draft
      return saved.language ? { ...rest, language: saved.language } : rest
    }
    case 'repo':
      // The row's docs are the Docs step's: they stay as they are now.
      return withRepo(draft, change.path, (current) => {
        const was = findRepo(saved, change.path)
        if (!was) {
          return null
        }
        const { docs: _saved, ...rest } = was
        return current?.docs ? { ...rest, docs: current.docs } : rest
      })
    case 'team-docs':
      return { ...draft, docs: { ...saved.docs, links: draft.docs.links } }
    case 'repo-docs':
      return withRepo(draft, change.path, (current) => {
        if (!current) {
          return null
        }
        const was = findRepo(saved, change.path)
        const docs = was?.included ? was.docs : undefined
        const memberEdits = (current.memberEdits ?? []).filter((field) => field !== 'docs')
        const { docs: _current, ...rest } = current
        return {
          ...rest,
          ...(docs ? { docs } : {}),
          memberEdits: was?.memberEdits?.includes('docs') ? [...memberEdits, 'docs'] : memberEdits
        }
      })
    case 'rule-file':
    case 'rules':
      return { ...draft, rules: saved.rules }
    case 'claude-import': {
      const { importChosenByMember: _chosen, ...current } = draft.agentInstructions
      return {
        ...draft,
        agentInstructions: {
          ...current,
          addAgentsImport: saved.agentInstructions.addAgentsImport,
          ...(saved.agentInstructions.importChosenByMember !== undefined
            ? { importChosenByMember: saved.agentInstructions.importChosenByMember }
            : {})
        }
      }
    }
    case 'pending-clone-urls':
      return { ...draft, pendingCloneUrls: saved.pendingCloneUrls }
    case 'work-source':
      return {
        ...draft,
        workSource: saved.workSource,
        workSourceFlow: saved.workSourceFlow ?? null
      }
    case 'skills': {
      const { skills: _current, ...rest } = draft
      return saved.skills ? { ...rest, skills: saved.skills } : rest
    }
  }
}

/** `draft` with `scope` back to the saved values; every other step's fields are the draft's own. */
export function restoreSettingsScope(
  draft: WorkspaceSetupDraft,
  saved: WorkspaceSetupDraft,
  scope: SettingsUndoScope
): WorkspaceSetupDraft {
  return settingsUndoChanges(saved, draft, scope).reduce(
    (current, change) => restoreChange(current, saved, change),
    draft
  )
}

/** The undo step a wizard step carries, or null for a step with no saved settings (Workspace Git, Review). */
const isUndoStep = (id: string): id is SettingsUndoStep => id in STEP_KINDS

export function settingsUndoStepOf(stepId: string): SettingsUndoStep | null {
  return isUndoStep(stepId) && stepId !== 'settings-agent' ? stepId : null
}
