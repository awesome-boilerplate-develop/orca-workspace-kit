import type { AppState } from '@/store/types'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'

/** Key of the workspace the workflow menu acts on: today the active worktree's repo id, else the active repo. */
// Phase 1 step 2 hooks in here: map child repos and folder workspaces to their owning workspace tab.
export function selectActiveWorkflowWorkspaceKey(
  state: Pick<AppState, 'activeWorktreeId' | 'activeRepoId'>
): string | null {
  return state.activeWorktreeId
    ? getRepoIdFromWorktreeId(state.activeWorktreeId)
    : state.activeRepoId
}
