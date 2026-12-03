// Settings page (3.11): what the member changed against the saved settings, which Apply rows those changes call
// for, and how they carry over when `.workspace/instructions.md` changed on disk meanwhile (Reload).
import { isTeamDocsEmpty } from '../workspace-kit/workspace-instructions-config'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import { isDeepEqual } from './canonical-deep-equal'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupDraftRepo,
  WorkspaceSetupRuleFile
} from './workspace-setup-draft'
import { rebaseRulesEdits, rulesSetting } from './workspace-settings-rules'
import { workspaceConfigFromDraft } from './workspace-setup-draft'
import type { WorkspaceSetupApplyTask } from './workspace-setup-plan-types'
import { workspaceSkeletonTaskId } from './workspace-setup-folder-tasks'
import { WORKSPACE_SKELETON_DIRS } from '../workspace-kit/workspace-managed-blocks'

export type WorkspaceSettingsChange =
  | { kind: 'agent' }
  | { kind: 'default-agent' }
  | { kind: 'language' }
  | { kind: 'repo'; path: string }
  | { kind: 'team-docs' }
  /** One repository's own team docs (3.6). */
  | { kind: 'repo-docs'; path: string }
  | { kind: 'rule-file'; file: string }
  /** The Rules pane's rows (saved rules included): any edit, removal, move or new rule. */
  | { kind: 'rules' }
  | { kind: 'claude-import' }
  | { kind: 'pending-clone-urls' }

/** What a repo row contributes to the saved settings and to Apply. */
function repoSetting(row: WorkspaceSetupDraftRepo | undefined): unknown {
  return row?.included ? { roles: [...row.roles].sort(), clone: row.clone } : null
}

function byFolded<T>(items: readonly T[], key: (item: T) => string): Map<string, T> {
  return new Map(items.map((item) => [foldWorkspacePath(key(item)), item]))
}

function findRepo(draft: WorkspaceSetupDraft, path: string): WorkspaceSetupDraftRepo | undefined {
  return draft.repos.find((row) => foldWorkspacePath(row.path) === foldWorkspacePath(path))
}

function findRule(draft: WorkspaceSetupDraft, file: string): WorkspaceSetupRuleFile | undefined {
  return draft.rules.files.find((rule) => foldWorkspacePath(rule.file) === foldWorkspacePath(file))
}

/** The value of one setting in a draft, as the change list and the three-way merge compare it. */
function settingValue(draft: WorkspaceSetupDraft, change: WorkspaceSettingsChange): unknown {
  switch (change.kind) {
    // The values the file holds, not the editor's switches: `setupAgent` may be absent, the default another agent.
    case 'agent':
      return workspaceConfigFromDraft(draft).setupAgent ?? null
    case 'default-agent':
      return workspaceConfigFromDraft(draft).defaultAgent
    case 'language':
      return workspaceConfigFromDraft(draft).language ?? null
    case 'repo':
      return repoSetting(findRepo(draft, change.path))
    case 'team-docs':
      // A blank form is no docs, so opening the Docs step and leaving it is not a change.
      return isTeamDocsEmpty(draft.docs.team) ? null : draft.docs.team
    case 'repo-docs': {
      const row = findRepo(draft, change.path)
      return row?.included && !isTeamDocsEmpty(row.docs) ? row.docs : null
    }
    case 'rule-file':
      return findRule(draft, change.file) ?? null
    case 'rules':
      return rulesSetting(draft)
    case 'claude-import':
      return draft.agentInstructions.addAgentsImport
    case 'pending-clone-urls':
      return draft.pendingCloneUrls.trim()
  }
}

/** One entry per setting the member changed; the bottom bar counts them. */
export function workspaceSettingsChanges(
  base: WorkspaceSetupDraft,
  draft: WorkspaceSetupDraft
): WorkspaceSettingsChange[] {
  const repoPaths = new Map(
    [...byFolded(base.repos, (row) => row.path), ...byFolded(draft.repos, (row) => row.path)].map(
      ([key, row]) => [key, row.path]
    )
  )
  const ruleFiles = new Map(
    [
      ...byFolded(base.rules.files, (rule) => rule.file),
      ...byFolded(draft.rules.files, (rule) => rule.file)
    ].map(([key, rule]) => [key, rule.file])
  )
  const candidates: WorkspaceSettingsChange[] = [
    { kind: 'agent' },
    { kind: 'default-agent' },
    { kind: 'language' },
    ...[...repoPaths.values()].map((path) => ({ kind: 'repo' as const, path })),
    { kind: 'team-docs' },
    ...[...repoPaths.values()].map((path) => ({ kind: 'repo-docs' as const, path })),
    ...[...ruleFiles.values()].map((file) => ({ kind: 'rule-file' as const, file })),
    { kind: 'rules' },
    { kind: 'claude-import' },
    { kind: 'pending-clone-urls' }
  ]
  return candidates.filter(
    (change) => !isDeepEqual(settingValue(base, change), settingValue(draft, change))
  )
}

/** No change against the saved settings, and no repository left ticked in Docs with a blank form (which is no change). */
export function settingsDraftMatchesSaved(
  saved: WorkspaceSetupDraft,
  draft: WorkspaceSetupDraft
): boolean {
  return (
    workspaceSettingsChanges(saved, draft).length === 0 &&
    !draft.repos.some(
      (row) => row.docs !== undefined && findRepo(saved, row.path)?.docs === undefined
    )
  )
}

/** Whether a repo row joined or left the workspace, or its clone intent changed (not just its roles). */
function membershipChanged(
  scope: WorkspaceSetupDraft,
  draft: WorkspaceSetupDraft,
  path: string
): boolean {
  const project = (row: WorkspaceSetupDraftRepo | undefined): unknown =>
    row?.included ? { clone: row.clone } : null
  return !isDeepEqual(project(findRepo(scope, path)), project(findRepo(draft, path)))
}

/**
 * The Apply rows each change calls for; every saved-setting change rewrites the instructions. A repo's clone,
 * registration and ignore line follow only its membership: a role edit touches the instructions alone.
 */
const INSTRUCTION_ROWS = ['instructions', 'instructions-cleanup']

/** Stands for every team docs clone row (`clone-team-docs`, `clone-team-docs:<folder>`). */
const TEAM_DOCS_CLONE_ROWS = 'clone-team-docs*'

function rowsFor(
  change: WorkspaceSettingsChange,
  scope: WorkspaceSetupDraft,
  draft: WorkspaceSetupDraft
): string[] {
  switch (change.kind) {
    case 'repo':
      return membershipChanged(scope, draft, change.path)
        ? [...INSTRUCTION_ROWS, `clone:${change.path}`, 'register-repos', 'gitignore']
        : INSTRUCTION_ROWS
    case 'team-docs':
    case 'repo-docs':
      return [
        ...INSTRUCTION_ROWS,
        TEAM_DOCS_CLONE_ROWS,
        'register-repos',
        'gitignore',
        'info-exclude'
      ]
    case 'rule-file':
      return [...INSTRUCTION_ROWS, `rule:${change.file}`, `rule-remove:${change.file}`]
    case 'rules':
      return [
        ...INSTRUCTION_ROWS,
        ...draft.rules.decisions.flatMap((row) =>
          [row.ruleFile, row.saved?.file].flatMap((file) =>
            file ? [`rule:${file}`, `rule-remove:${file}`] : []
          )
        )
      ]
    case 'claude-import':
      return ['claude-import']
    case 'pending-clone-urls':
      return []
    case 'agent':
    case 'default-agent':
    case 'language':
      return INSTRUCTION_ROWS
  }
}

/**
 * Settings Apply writes only what the member's changes call for (3.11): every other row reads as unchanged, so a
 * role edit never repairs drift elsewhere (a removed AGENTS.md block, `.gitignore`, `.personal-docs/`). The folder
 * skeleton is the exception: its missing items are always created (they never overwrite anything).
 */
export function scopeToSettingsChanges(
  tasks: WorkspaceSetupApplyTask[],
  scope: WorkspaceSetupDraft,
  draft: WorkspaceSetupDraft
): WorkspaceSetupApplyTask[] {
  const allowed = new Set([
    ...WORKSPACE_SKELETON_DIRS.map(workspaceSkeletonTaskId),
    ...workspaceSettingsChanges(scope, draft).flatMap((change) => rowsFor(change, scope, draft))
  ])
  const cloneRows = allowed.has(TEAM_DOCS_CLONE_ROWS)
  return tasks.map((task) =>
    allowed.has(task.id) || (cloneRows && task.id.startsWith('clone-team-docs'))
      ? task
      : { ...task, changed: false }
  )
}

function withSetting(
  next: WorkspaceSetupDraft,
  mine: WorkspaceSetupDraft,
  change: WorkspaceSettingsChange,
  base: WorkspaceSetupDraft,
  changedFiles: ReadonlySet<string>
): WorkspaceSetupDraft {
  switch (change.kind) {
    case 'agent':
      return {
        ...next,
        agent: withDefaultAgent(
          {
            ...next.agent,
            agentId: mine.agent.agentId,
            recordSetupAgent: mine.agent.recordSetupAgent
          },
          workspaceConfigFromDraft(next).defaultAgent
        )
      }
    case 'default-agent':
      return {
        ...next,
        agent: withDefaultAgent(next.agent, workspaceConfigFromDraft(mine).defaultAgent)
      }
    case 'language': {
      const { language: _theirs, ...rest } = next
      return mine.language ? { ...rest, language: mine.language } : rest
    }
    case 'repo': {
      const row = findRepo(mine, change.path)
      const rest = next.repos.filter(
        (entry) => foldWorkspacePath(entry.path) !== foldWorkspacePath(change.path)
      )
      const at = next.repos.findIndex(
        (entry) => foldWorkspacePath(entry.path) === foldWorkspacePath(change.path)
      )
      const repos = !row
        ? rest
        : at === -1
          ? [...rest, row]
          : [...rest.slice(0, at), row, ...rest.slice(at)]
      return { ...next, repos }
    }
    case 'team-docs':
      return { ...next, docs: { ...mine.docs, links: next.docs.links } }
    case 'repo-docs': {
      const docs = findRepo(mine, change.path)?.docs
      return {
        ...next,
        repos: next.repos.map((row) => {
          if (foldWorkspacePath(row.path) !== foldWorkspacePath(change.path)) {
            return row
          }
          const { docs: _theirs, ...rest } = row
          return docs ? { ...rest, docs } : rest
        })
      }
    }
    case 'rule-file': {
      const rule = findRule(mine, change.file)
      const files = next.rules.files.filter(
        (entry) => foldWorkspacePath(entry.file) !== foldWorkspacePath(change.file)
      )
      return { ...next, rules: { ...next.rules, files: rule ? [...files, rule] : files } }
    }
    case 'rules':
      return {
        ...next,
        rules: rebaseRulesEdits(base.rules, mine.rules, next.rules, changedFiles).rules
      }
    case 'claude-import':
      return { ...next, agentInstructions: mine.agentInstructions }
    case 'pending-clone-urls':
      return { ...next, pendingCloneUrls: mine.pendingCloneUrls }
  }
}

/** The agent fields that make the file's `defaultAgent` exactly `defaultAgent`, whatever the setup AI is. */
function withDefaultAgent(
  agent: WorkspaceSetupDraft['agent'],
  defaultAgent: string
): WorkspaceSetupDraft['agent'] {
  const { otherDefaultAgent: _other, ...rest } = agent
  if (defaultAgent === 'inherit') {
    return { ...rest, useAsWorkspaceDefault: false }
  }
  return defaultAgent === agent.agentId
    ? { ...rest, useAsWorkspaceDefault: true }
    : { ...rest, useAsWorkspaceDefault: false, otherDefaultAgent: defaultAgent }
}

export type WorkspaceSettingsRebase =
  /** `conflicts`: settings changed both here and in the file to different values; `prefer` decided them. */
  | {
      kind: 'merged'
      draft: WorkspaceSetupDraft
      conflicts: WorkspaceSettingsChange[]
      /** Saved-rule edits left behind because their file changed on disk and they could not follow it safely. */
      droppedRuleEdits: number
    }
  /** The file now describes another workspace type: the member's rows no longer apply to it. */
  | { kind: 'incompatible' }

/**
 * Reload after an outside edit, a three-way merge per setting: what only the member changed is kept, what only the
 * file changed is taken, and a setting both changed differently is a conflict decided by `prefer` (the caller asks
 * the member first). Nothing the member did not change comes from the old file.
 */
export function rebaseWorkspaceSettingsDraft(
  oldBase: WorkspaceSetupDraft,
  mine: WorkspaceSetupDraft,
  theirs: WorkspaceSetupDraft,
  prefer: 'mine' | 'theirs',
  changedFiles: ReadonlySet<string> = new Set()
): WorkspaceSettingsRebase {
  if (oldBase.kind !== theirs.kind || mine.kind !== theirs.kind) {
    return { kind: 'incompatible' }
  }
  let next = theirs
  const conflicts: WorkspaceSettingsChange[] = []
  let dropped = 0
  for (const change of workspaceSettingsChanges(oldBase, mine)) {
    const base = settingValue(oldBase, change)
    const theirValue = settingValue(theirs, change)
    const conflict =
      !isDeepEqual(theirValue, base) && !isDeepEqual(theirValue, settingValue(mine, change))
    if (conflict) {
      conflicts.push(change)
    }
    if (!conflict || prefer === 'mine') {
      next = withSetting(next, mine, change, oldBase, changedFiles)
      if (change.kind === 'rules') {
        dropped = rebaseRulesEdits(oldBase.rules, mine.rules, theirs.rules, changedFiles).dropped
      }
    }
  }
  return { kind: 'merged', draft: next, conflicts, droppedRuleEdits: dropped }
}
