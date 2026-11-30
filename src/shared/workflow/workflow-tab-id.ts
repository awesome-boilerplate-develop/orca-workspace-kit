import { normalizeExecutionHostId, type ExecutionHostId } from '../execution-host/execution-host'

// An id must not name a host: `runtime:<environmentId>` is this desktop's alone and would cross to a paired server.
const LEGACY_HOST_MARKER = '::workflow@'

/** The workflow view's file and tab id: one per worktree tab bucket, like the Git Graph. */
export function workflowTabFileId(worktreeId: string): string {
  return `${worktreeId}::workflow`
}

/** The host a workflow tab shows: its stamped owner (translated at the pairing boundary), else the one an older id named. */
export function workflowTabExecutionHostId(tab: {
  entityId: string
  executionHostId?: ExecutionHostId | null
}): ExecutionHostId | null {
  if (tab.executionHostId) {
    return tab.executionHostId
  }
  const at = tab.entityId.lastIndexOf(LEGACY_HOST_MARKER)
  return at === -1
    ? null
    : normalizeExecutionHostId(tab.entityId.slice(at + LEGACY_HOST_MARKER.length))
}
