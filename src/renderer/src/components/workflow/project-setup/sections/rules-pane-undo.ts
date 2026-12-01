// Undo for the Rules pane (3.5): each member change pushes the edits that reverse the whole of it. In memory per
// setup (a new setup starts empty); what Undo applies is itself a member edit, so it survives later merges.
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
