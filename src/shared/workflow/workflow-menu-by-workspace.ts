/** Selected workflow menu item per workspace, by workspace key (the workspace's repo id until workspace tabs land). */
export type WorkflowMenuByWorkspace = Record<string, string>

const MAX_ITEM_ID_LENGTH = 64

/** Drops malformed entries; which item ids exist is the renderer's call, so any short id is kept. */
export function normalizeWorkflowMenuByWorkspace(value: unknown): WorkflowMenuByWorkspace {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }
  const result: WorkflowMenuByWorkspace = {}
  for (const [workspaceKey, itemId] of Object.entries(value)) {
    if (
      workspaceKey &&
      typeof itemId === 'string' &&
      itemId.length > 0 &&
      itemId.length <= MAX_ITEM_ID_LENGTH
    ) {
      result[workspaceKey] = itemId
    }
  }
  return result
}
