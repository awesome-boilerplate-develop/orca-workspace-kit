// Undo for the Rules pane (3.5): each × or manual change pushes the member edits that reverse it. In memory per
// workspace; what Undo applies is itself a member edit, so it survives later merges and restarts like any other.
import type { WorkspaceSetupRuleDecision } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'

const MAX_UNDO = 50
const stacks = new Map<string, WorkspaceSetupMemberEdit[][]>()
const listeners = new Set<() => void>()

export function pushRulesUndo(key: string, inverse: WorkspaceSetupMemberEdit[]): void {
  const stack = [...(stacks.get(key) ?? []), inverse].slice(-MAX_UNDO)
  stacks.set(key, stack)
  listeners.forEach((listener) => listener())
}

export function popRulesUndo(key: string): WorkspaceSetupMemberEdit[] | null {
  const stack = stacks.get(key) ?? []
  const last = stack.at(-1) ?? null
  stacks.set(key, stack.slice(0, -1))
  listeners.forEach((listener) => listener())
  return last
}

export function rulesUndoDepth(key: string): number {
  return stacks.get(key)?.length ?? 0
}

export function subscribeRulesUndo(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The edit that puts a row's text and place back as they are now. */
export function restoreRuleEdit(row: WorkspaceSetupRuleDecision): WorkspaceSetupMemberEdit {
  return {
    kind: 'rule',
    id: row.id,
    patch: {
      title: row.title,
      action: row.action,
      ruleFile: row.ruleFile,
      ...(row.when !== undefined ? { when: row.when } : {}),
      removed: row.removed === true,
      included: row.included !== false
    }
  }
}
