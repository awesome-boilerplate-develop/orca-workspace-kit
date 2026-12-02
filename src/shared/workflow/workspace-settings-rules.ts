// Settings page (3.11): the Rules pane's rows as a saved setting, and how the member's rule edits carry over when the
// files changed on disk meanwhile (Reload).
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import { isDeepEqual } from './canonical-deep-equal'
import type { WorkspaceSetupDraft, WorkspaceSetupRuleDecision } from './workspace-setup-draft'

/** What the Rules pane's rows write: every row's text, place and state (their ids and agent notes do not count). */
export function rulesSetting(draft: WorkspaceSetupDraft): unknown {
  return {
    skipped: draft.rules.skipped,
    rows: draft.rules.decisions.map((row) => ({
      title: row.title,
      action: row.action,
      ruleFile: row.ruleFile === null ? null : foldWorkspacePath(row.ruleFile),
      when: row.when ?? '',
      removed: row.removed === true,
      included: row.included !== false,
      saved: row.saved ?? null
    }))
  }
}

const anchorKey = (row: WorkspaceSetupRuleDecision): string | null =>
  row.saved
    ? [
        row.saved.place,
        foldWorkspacePath(row.saved.file ?? ''),
        row.saved.line,
        row.saved.nth
      ].join('\u0000')
    : null

const sameRow = (a: WorkspaceSetupRuleDecision, b: WorkspaceSetupRuleDecision): boolean =>
  isDeepEqual(
    [a.title, a.action, a.ruleFile, a.when ?? '', a.removed === true, a.included !== false],
    [b.title, b.action, b.ruleFile, b.when ?? '', b.removed === true, b.included !== false]
  )

/** The key `changed` holds for a saved row's file: the instructions for Every task and Docs lines, else the folded file name. */
export function savedFileKey(anchor: NonNullable<WorkspaceSetupRuleDecision['saved']>): string {
  return anchor.place === 'rule' ? foldWorkspacePath(anchor.file ?? '') : 'instructions'
}

const lineKey = (row: WorkspaceSetupRuleDecision): string | null =>
  row.saved
    ? [row.saved.place, foldWorkspacePath(row.saved.file ?? ''), row.saved.line].join('\u0000')
    : null

const countOf = (rules: WorkspaceSetupDraft['rules'], key: string | null): number =>
  rules.decisions.filter((row) => lineKey(row) === key).length

/**
 * Whether the member's edit of a saved rule can follow its line into a file that changed on disk meanwhile. Only a
 * text edit of a line that is the same rule once in the old and the new file qualifies: removing or moving a rule, or an
 * edit of a line the file repeats, could land on another copy (say, one an earlier run just moved in).
 */
function followsChangedFile(
  edit: WorkspaceSetupRuleDecision,
  before: WorkspaceSetupRuleDecision | undefined,
  base: WorkspaceSetupDraft['rules'],
  theirs: WorkspaceSetupDraft['rules']
): boolean {
  const key = lineKey(edit)
  return (
    before !== undefined &&
    edit.removed !== true &&
    edit.action === before.action &&
    edit.ruleFile === before.ruleFile &&
    countOf(base, key) === 1 &&
    countOf(theirs, key) === 1
  )
}

/**
 * The member's rule edits on top of the file's current rules: a saved rule is found again by its line; one whose line
 * is gone from the file drops its edit, and rules the member added stay. `changed`: files (see {@link savedFileKey})
 * that differ on disk from what the edits started from; edits there that cannot follow safely are dropped, and counted.
 */
export function rebaseRulesEdits(
  base: WorkspaceSetupDraft['rules'],
  mine: WorkspaceSetupDraft['rules'],
  theirs: WorkspaceSetupDraft['rules'],
  changed: ReadonlySet<string> = new Set()
): { rules: WorkspaceSetupDraft['rules']; dropped: number } {
  const byKey = (rules: WorkspaceSetupDraft['rules']) =>
    new Map(
      rules.decisions.flatMap((row) => (anchorKey(row) ? [[anchorKey(row), row] as const] : []))
    )
  const was = byKey(base)
  const mineByKey = byKey(mine)
  let dropped = 0
  const decisions = theirs.decisions.map((row) => {
    const key = anchorKey(row)
    const edit = key ? mineByKey.get(key) : undefined
    const before = key ? was.get(key) : undefined
    if (!edit || (before && sameRow(edit, before))) {
      return row
    }
    if (
      row.saved &&
      changed.has(savedFileKey(row.saved)) &&
      !followsChangedFile(edit, before, base, theirs)
    ) {
      dropped += 1
      return row
    }
    const { title, action, ruleFile, when, removed, included, memberEdits } = edit
    return {
      ...row,
      title,
      action,
      ruleFile,
      ...(when !== undefined ? { when } : {}),
      ...(removed ? { removed } : {}),
      ...(included !== undefined ? { included } : {}),
      ...(memberEdits ? { memberEdits } : {})
    }
  })
  return {
    rules: {
      ...theirs,
      skipped: mine.skipped,
      fileWhen: mine.fileWhen,
      decisions: [...decisions, ...mine.decisions.filter((row) => !row.saved)]
    },
    dropped
  }
}
