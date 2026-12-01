import { useAppStore } from '@/store'
import { selectActiveWorkspaceTabRepoId } from './workspace-tab-membership'

/**
 * Where the user is now, workspace and host scoped: the shown checkout, its host and the selected workspace tab (an
 * empty workspace body has no checkout). The check turns false once any of them changes.
 */
export function captureWorkspaceSelection(): () => boolean {
  const state = useAppStore.getState()
  const worktreeId = state.activeWorktreeId
  const hostId = state.activeWorkspaceExecutionHostId
  const workspaceKey = selectActiveWorkspaceTabRepoId(state)
  return () => {
    const now = useAppStore.getState()
    return (
      now.activeWorktreeId === worktreeId &&
      now.activeWorkspaceExecutionHostId === hostId &&
      selectActiveWorkspaceTabRepoId(now) === workspaceKey
    )
  }
}
