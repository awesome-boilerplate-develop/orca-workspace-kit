// A Rules pane change as one member transaction (3.5): its edits applied, and the edits that put it back for Undo.
import {
  createEmptyWorkspaceSetupDraft,
  type WorkspaceSetupDraft,
  type WorkspaceSetupRuleDecision
} from './workspace-setup-draft'
import { applyMemberDraftEdit, type WorkspaceSetupMemberEdit } from './workspace-setup-member-edits'

type Rules = WorkspaceSetupDraft['rules']

export function applyRuleEdits(
  rules: Rules,
  kind: WorkspaceSetupDraft['kind'],
  edits: readonly WorkspaceSetupMemberEdit[]
): Rules {
  return edits.reduce(applyMemberDraftEdit, { ...createEmptyWorkspaceSetupDraft(kind), rules })
    .rules
}

const sameRow = (a: WorkspaceSetupRuleDecision, b: WorkspaceSetupRuleDecision): boolean =>
  a.title === b.title &&
  a.action === b.action &&
  a.ruleFile === b.ruleFile &&
  (a.when ?? '') === (b.when ?? '') &&
  (a.removed === true) === (b.removed === true) &&
  (a.included !== false) === (b.included !== false)

/**
 * The member edits that return `after` to `before`: every row the change touched (text, place, removal, inclusion),
 * rows it added removed again, and each file `when` it set or moved put back or cleared.
 */
export function ruleTransactionInverse(before: Rules, after: Rules): WorkspaceSetupMemberEdit[] {
  const earlier = new Map(before.decisions.map((row) => [row.id, row]))
  const edits: WorkspaceSetupMemberEdit[] = []
  for (const row of after.decisions) {
    const was = earlier.get(row.id)
    if (!was) {
      edits.push({ kind: 'rule', id: row.id, patch: { removed: true, included: false } })
    } else if (!sameRow(was, row)) {
      edits.push({
        kind: 'rule',
        id: row.id,
        patch: {
          title: was.title,
          action: was.action,
          ruleFile: was.ruleFile,
          when: was.when ?? '',
          removed: was.removed === true,
          included: was.included !== false
        }
      })
    }
  }
  const keys = new Set([
    ...Object.keys(before.fileWhen ?? {}),
    ...Object.keys(after.fileWhen ?? {})
  ])
  for (const key of keys) {
    const was = before.fileWhen?.[key]
    if (was !== after.fileWhen?.[key]) {
      edits.push({ kind: 'rule-file-when', file: key, when: was ?? null })
    }
  }
  return edits
}
