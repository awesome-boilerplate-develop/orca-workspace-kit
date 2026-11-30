/** Ordered workspace tab repo ids (spec T2/T3); kept on this machine only, never in the workspace's files. */
export type WorkflowWorkspaceRepoIds = string[]

const MAX_WORKSPACE_TABS = 500

/** A deduped list of non-empty ids (tabs, migrated hosts). Undefined stays undefined: an absent tab list triggers D16. */
export function normalizeWorkflowIdList(value: unknown): WorkflowWorkspaceRepoIds | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  const seen = new Set<string>()
  for (const id of value) {
    if (typeof id === 'string' && id.length > 0 && !seen.has(id)) {
      seen.add(id)
      if (seen.size >= MAX_WORKSPACE_TABS) {
        break
      }
    }
  }
  return [...seen]
}
