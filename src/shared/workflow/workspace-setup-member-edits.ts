// What the member set by hand in Project Setup, kept in the draft so a chat plan merge never overrides it, across
// restarts and Finish later (spec 3.2, 3.5, 3.6). Steps change member-editable fields only through
// `applyMemberDraftEdit`, which records each edit; a plain spread of the draft would be invisible to the merge.
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import type { WorkSourceConnection, WorkSourceFlow } from './workspace-setup-work-source'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import { REPO_WHAT_MAX_CHARS } from '../workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupSkillsDraft } from './workspace-setup-skills-draft'
import { restoreSettingsScope, type SettingsUndoScope } from './workspace-settings-undo'
import {
  MAX_RULE_FILE_CHARS,
  MAX_RULE_TEXT_CHARS,
  MAX_RULE_WHEN_CHARS,
  type WorkspaceSetupDraft,
  type WorkspaceSetupDraftRepo,
  type WorkspaceSetupRepoField,
  type WorkspaceSetupRuleDecision,
  type WorkspaceSetupRuleField,
  type WorkspaceSetupTeamDocsSource
} from './workspace-setup-draft'

export type RepoPatch = Partial<Pick<WorkspaceSetupDraftRepo, WorkspaceSetupRepoField>>
type RulePatch = Partial<Pick<WorkspaceSetupRuleDecision, WorkspaceSetupRuleField>>

/** Every change a setup step makes to a member-editable field. */
export type WorkspaceSetupMemberEdit =
  | { kind: 'repo'; path: string; patch: RepoPatch }
  /** A row the member typed or pasted; it is the member's in full (`source: 'manual'`). */
  | { kind: 'add-repo'; row: Omit<WorkspaceSetupDraftRepo, 'source' | 'memberEdits'> }
  | { kind: 'remove-repo'; path: string }
  | { kind: 'rule'; id: string; patch: RulePatch }
  /** Edit manually's Add (3.5): a rule the member typed straight into the pane; it is the member's in full. */
  | { kind: 'add-rule'; id: string; title: string }
  /** Let … choose the file: the row's place is the agent's again, so its next placement lands. */
  | { kind: 'rule-unpin'; id: string }
  /** The member's `when` for a rule file set, or cleared (null) so the file's rows decide it again (Undo). */
  | { kind: 'rule-file-when'; file: string; when: string | null }
  /** A Rules table file group: renames the file or changes its `when`, for every row in it. */
  | { kind: 'rule-file-group'; file: string; patch: Pick<RulePatch, 'ruleFile' | 'when'> }
  | { kind: 'rules-skipped'; skipped: boolean }
  /** Skills & subagents (3.6b): the step's answers, replaced whole (types, sources, prefixes, Skip step). */
  | { kind: 'skills'; skills: WorkspaceSetupSkillsDraft }
  | {
      kind: 'team-docs'
      team: WorkspaceTeamDocs | null
      teamSource: WorkspaceSetupTeamDocsSource | null
    }
  /** Work Source (3.7): the step's progress, and the connection once the member confirms its scopes (or Skip). */
  | {
      kind: 'work-source'
      workSource: WorkSourceConnection | null
      flow: WorkSourceFlow | null
    }
  /** Choose AI (3.1): the setup AI and whether it becomes the workspace's default agent. */
  | { kind: 'agent'; agent: WorkspaceSetupDraft['agent'] }
  /** Agent Instructions (3.8): the member approves or declines the `@AGENTS.md` import. */
  | { kind: 'claude-import'; add: boolean }
  /** Repositories (3.3): clone URLs typed or pasted but not added yet. */
  | { kind: 'pending-clone-urls'; text: string }
  /** Start / Repository (3.2): Prompt and File language. */
  | { kind: 'language'; language: NonNullable<WorkspaceSetupDraft['language']> }
  /** Update mode (3.11): one step or Docs block goes back to the saved values (`saved`); nothing else changes. */
  | { kind: 'restore-saved'; scope: SettingsUndoScope; saved: WorkspaceSetupDraft }

function withFields<F extends string>(current: readonly F[] | undefined, added: readonly F[]): F[] {
  return [...new Set([...(current ?? []), ...added])]
}

/** A Repositories step edit: applies `patch` and marks those fields as the member's. */
export function editDraftRepo(
  row: WorkspaceSetupDraftRepo,
  patch: RepoPatch
): WorkspaceSetupDraftRepo {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: RepoPatch keys are WorkspaceSetupRepoField.
  const fields = Object.keys(patch) as WorkspaceSetupRepoField[]
  // Typing keeps spaces as typed; only line breaks and the length limit are enforced while editing.
  const what =
    patch.what === undefined
      ? {}
      : {
          what: patch.what.replace(/[\r\n\u0085\u2028\u2029]+/g, ' ').slice(0, REPO_WHAT_MAX_CHARS)
        }
  return { ...row, ...patch, ...what, memberEdits: withFields(row.memberEdits, fields) }
}

/**
 * Suggest with <agent> (H3): lines for repos that still have no description. A typed line is never replaced; a row the
 * member cleared again counts as empty and is filled.
 */
export function withSuggestedRepoWhat(
  draft: WorkspaceSetupDraft,
  suggestions: Readonly<Record<string, string>>
): WorkspaceSetupDraft {
  return {
    ...draft,
    repos: draft.repos.map((row) => {
      const suggested = suggestions[row.path]?.trim()
      return row.included && !row.what?.trim() && suggested
        ? {
            ...row,
            what: suggested.slice(0, REPO_WHAT_MAX_CHARS),
            whatFrom: 'chat' as const,
            memberEdits: (row.memberEdits ?? []).filter((field) => field !== 'what')
          }
        : row
    })
  }
}

export function isMemberRepoField(
  row: WorkspaceSetupDraftRepo,
  field: WorkspaceSetupRepoField
): boolean {
  return row.source === 'manual' || (row.memberEdits ?? []).includes(field)
}

/** What the member typed, cut to the rule plan's limits so an oversized field never reaches the session. */
function clampRulePatch(patch: RulePatch): RulePatch {
  return {
    ...patch,
    ...(patch.title !== undefined ? { title: patch.title.slice(0, MAX_RULE_TEXT_CHARS) } : {}),
    ...(patch.when !== undefined ? { when: patch.when.slice(0, MAX_RULE_WHEN_CHARS) } : {}),
    ...(typeof patch.ruleFile === 'string'
      ? { ruleFile: patch.ruleFile.slice(0, MAX_RULE_FILE_CHARS) }
      : {})
  }
}

/** A Rules table edit: applies `patch` and marks the row as the member's decision. */
export function editRuleDecision(
  decision: WorkspaceSetupRuleDecision,
  patch: RulePatch
): WorkspaceSetupRuleDecision {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: RulePatch keys are WorkspaceSetupRuleField.
  const fields = Object.keys(patch) as WorkspaceSetupRuleField[]
  return {
    ...decision,
    ...clampRulePatch(patch),
    memberEdits: withFields(decision.memberEdits, fields)
  }
}

/**
 * A rule file group's rename or `when` (3.5): every row in the file follows, and the file's `when` is kept as the
 * member's so a later agent row for the same file never overrides it.
 */
function editRuleFileGroup(
  rules: WorkspaceSetupDraft['rules'],
  file: string,
  patch: Pick<RulePatch, 'ruleFile' | 'when'>
): WorkspaceSetupDraft['rules'] {
  const clamped = clampRulePatch(patch)
  const key = foldWorkspacePath(file)
  const nextName = typeof clamped.ruleFile === 'string' ? clamped.ruleFile : file
  const nextKey = foldWorkspacePath(nextName)
  const fileWhen = { ...rules.fileWhen }
  const kept = clamped.when ?? fileWhen[key]
  delete fileWhen[key]
  if (kept !== undefined) {
    fileWhen[nextKey] = kept
  }
  return {
    ...rules,
    fileWhen,
    decisions: rules.decisions.map((row) =>
      row.action === 'move-to-rules' &&
      row.ruleFile !== null &&
      foldWorkspacePath(row.ruleFile) === key
        ? editRuleDecision(row, clamped)
        : row
    )
  }
}

/** A Docs step choice, Skip (`team: null`) included. */
export function chooseTeamDocs(
  docs: WorkspaceSetupDraft['docs'],
  team: WorkspaceTeamDocs | null,
  teamSource: WorkspaceSetupTeamDocsSource | null
): WorkspaceSetupDraft['docs'] {
  return { ...docs, team, teamSource, teamChosenByMember: true, teamFromConfig: false }
}

export function applyMemberDraftEdit(
  draft: WorkspaceSetupDraft,
  edit: WorkspaceSetupMemberEdit
): WorkspaceSetupDraft {
  const samePath = (row: WorkspaceSetupDraftRepo, path: string) =>
    foldWorkspacePath(row.path) === foldWorkspacePath(path)
  switch (edit.kind) {
    case 'repo':
      return {
        ...draft,
        repos: draft.repos.map((row) =>
          samePath(row, edit.path) ? editDraftRepo(row, edit.patch) : row
        )
      }
    case 'add-repo':
      return {
        ...draft,
        repos: [...draft.repos, { ...edit.row, source: 'manual', memberEdits: [] }]
      }
    case 'remove-repo':
      return { ...draft, repos: draft.repos.filter((row) => !samePath(row, edit.path)) }
    case 'rule':
      return {
        ...draft,
        rules: {
          ...draft.rules,
          decisions: draft.rules.decisions.map((row) =>
            row.id === edit.id ? editRuleDecision(row, edit.patch) : row
          )
        }
      }
    case 'rule-file-group':
      return { ...draft, rules: editRuleFileGroup(draft.rules, edit.file, edit.patch) }
    case 'add-rule':
      return {
        ...draft,
        rules: {
          ...draft.rules,
          decisions: [
            ...draft.rules.decisions,
            {
              id: edit.id,
              title: edit.title.slice(0, MAX_RULE_TEXT_CHARS),
              action: 'always',
              ruleFile: null,
              origin: 'chat',
              memberEdits: ['title', 'action', 'included']
            }
          ]
        }
      }
    case 'rule-unpin':
      return {
        ...draft,
        rules: {
          ...draft.rules,
          decisions: draft.rules.decisions.map((row) =>
            row.id === edit.id
              ? {
                  ...row,
                  memberEdits: (row.memberEdits ?? []).filter(
                    (field) => field !== 'action' && field !== 'ruleFile' && field !== 'when'
                  )
                }
              : row
          )
        }
      }
    case 'rule-file-when': {
      const fileWhen = { ...draft.rules.fileWhen }
      const key = foldWorkspacePath(edit.file)
      if (edit.when === null) {
        delete fileWhen[key]
      } else {
        fileWhen[key] = edit.when.slice(0, MAX_RULE_WHEN_CHARS)
      }
      return { ...draft, rules: { ...draft.rules, fileWhen } }
    }
    case 'skills':
      return { ...draft, skills: edit.skills }
    case 'rules-skipped':
      return { ...draft, rules: { ...draft.rules, skipped: edit.skipped } }
    case 'team-docs':
      return { ...draft, docs: chooseTeamDocs(draft.docs, edit.team, edit.teamSource) }
    case 'work-source':
      return { ...draft, workSource: edit.workSource, workSourceFlow: edit.flow }
    case 'agent':
      // Picking another AI records it; the switch alone leaves a file without `setupAgent` as it is.
      return {
        ...draft,
        agent:
          edit.agent.agentId === draft.agent.agentId
            ? edit.agent
            : { ...edit.agent, recordSetupAgent: true }
      }
    case 'claude-import':
      return {
        ...draft,
        agentInstructions: {
          ...draft.agentInstructions,
          addAgentsImport: edit.add,
          importChosenByMember: true
        }
      }
    case 'pending-clone-urls':
      return { ...draft, pendingCloneUrls: edit.text }
    case 'language':
      return { ...draft, language: edit.language }
    case 'restore-saved':
      return restoreSettingsScope(draft, edit.saved, edit.scope)
  }
}

/**
 * Drafts saved before the markers existed had no chat. In a guided setup every choice in them was the member's: an
 * unticked row, scanned roles other than the default, and any team docs. On the settings page they were the saved
 * config, which a plan may only suggest changes to.
 */
export function withDerivedMemberEdits(
  draft: WorkspaceSetupDraft,
  mode: 'guided' | 'settings'
): WorkspaceSetupDraft {
  const guided = mode === 'guided'
  return {
    ...draft,
    repos: draft.repos.map((row) => {
      const onDisk = row.onDisk ?? row.source === 'scan'
      if (row.memberEdits !== undefined) {
        return { ...row, onDisk }
      }
      const memberEdits: WorkspaceSetupRepoField[] = [
        ...(row.included ? [] : ['included' as const]),
        ...(guided && row.source === 'scan' && row.roles.join() !== 'implementation'
          ? ['roles' as const]
          : [])
      ]
      return {
        ...row,
        onDisk,
        memberEdits,
        fromConfig: row.fromConfig ?? (!guided && row.source === 'scan')
      }
    }),
    docs: {
      ...draft.docs,
      teamChosenByMember: draft.docs.teamChosenByMember ?? (guided && draft.docs.team !== null),
      teamFromConfig: draft.docs.teamFromConfig ?? !guided
    }
  }
}
