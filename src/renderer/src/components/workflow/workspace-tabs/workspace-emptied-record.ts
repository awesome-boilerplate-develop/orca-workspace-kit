import { useAppStore } from '@/store'

/**
 * Remembers the repo whose checkout the user left by closing its last tab, so restart shows that workspace's empty
 * body instead of reopening the checkout (the session's fallback skips it). Any later activation clears it; a
 * checkout left with tabs (sleep, switching) is not recorded, so its recovery stays as it was.
 */
export function installWorkspaceEmptiedRecord(): () => void {
  return useAppStore.subscribe((state, prev) => {
    if (state.activeWorktreeId === prev.activeWorktreeId) {
      return
    }
    if (state.activeWorktreeId) {
      if (state.workflowEmptiedRepoIds.length > 0) {
        state.setWorkflowEmptiedRepoId(null)
      }
      return
    }
    const left = prev.activeWorktreeId
    if (left && state.activeRepoId && (state.unifiedTabsByWorktree[left]?.length ?? 0) === 0) {
      state.setWorkflowEmptiedRepoId(state.activeRepoId)
    }
  })
}
