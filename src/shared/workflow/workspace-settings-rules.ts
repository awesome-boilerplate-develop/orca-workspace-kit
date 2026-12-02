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

/**
 * The member's rule edits on top of the file's current rules: a saved rule is found again by its line; one whose line
 * is gone from the file drops its edit, and rules the member added stay.
 */
export function rebasedRules(
  base: WorkspaceSetupDraft['rules'],
  mine: WorkspaceSetupDraft['rules'],
  theirs: WorkspaceSetupDraft['rules']
): WorkspaceSetupDraft['rules'] {
  const byKey = (rules: WorkspaceSetupDraft['rules']) =>
    new Map(
      rules.decisions.flatMap((row) => (anchorKey(row) ? [[anchorKey(row), row] as const] : []))
    )
  const was = byKey(base)
  const mineByKey = byKey(mine)
  const decisions = theirs.decisions.map((row) => {
    const key = anchorKey(row)
    const edit = key ? mineByKey.get(key) : undefined
    const before = key ? was.get(key) : undefined
    if (!edit || (before && sameRow(edit, before))) {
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
    ...theirs,
    skipped: mine.skipped,
    fileWhen: mine.fileWhen,
    decisions: [...decisions, ...mine.decisions.filter((row) => !row.saved)]
  }
}
