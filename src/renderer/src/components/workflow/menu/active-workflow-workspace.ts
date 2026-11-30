import type { AppState } from '@/store/types'
import { findIndexedRepoOwnerForHost } from '@/lib/workspace/ownership/repo-owner-index'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import { getRepoIdFromWorktreeId, getRepoMainWorktreeId } from '../../../../../shared/worktree/id'
import { parseWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { getFolderWorkspaceWorktreeHostId } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../shared/repository/repo-types'

/** What mapping a worktree to its workspace may read; Step 2 widens this with the workspace tab list. */
export type WorkflowWorkspaceKeyState = Pick<AppState, 'repos'>

/** The workspace a worktree belongs to: its repo id today (a folder workspace's `folder:` key is its own). */
// Phase 1 step 2 hooks in here: map registered child repos to the workspace tab that owns them.
export function workflowWorkspaceKeyForWorktree(
  _state: WorkflowWorkspaceKeyState,
  worktreeId: string
): string {
  return getRepoIdFromWorktreeId(worktreeId)
}

/** Key of the workspace the workflow menu acts on: today the active worktree's repo id, else the active repo. */
export function selectActiveWorkflowWorkspaceKey(
  state: Pick<AppState, 'activeWorktreeId' | 'activeRepoId'> & WorkflowWorkspaceKeyState
): string | null {
  return state.activeWorktreeId
    ? workflowWorkspaceKeyForWorktree(state, state.activeWorktreeId)
    : state.activeRepoId
}

/** Where a workspace's files live and who serves them; every workflow read and root action uses this. */
export type WorkflowWorkspaceRoot = {
  key: string
  name: string
  /** The root checkout, never a linked worktree: `.workspace/` and `.personal-docs/` live only there. */
  rootWorktreeId: string
  rootPath: string
  executionHostId: ExecutionHostId
  /** Null for a folder workspace, which has no Repo record. */
  repo: Repo | null
}

type WorkflowRootState = Pick<
  AppState,
  'repos' | 'folderWorkspaces' | 'activeWorktreeId' | 'activeWorkspaceExecutionHostId'
>

/** The host the user picked when they are inside this workspace; worktree ids repeat across hosts. */
function selectedHost(state: WorkflowRootState, key: string): ExecutionHostId | null {
  return state.activeWorktreeId &&
    workflowWorkspaceKeyForWorktree(state, state.activeWorktreeId) === key &&
    state.activeWorkspaceExecutionHostId
    ? state.activeWorkspaceExecutionHostId
    : null
}

/** The workspace's root on one host; `executionHostId` pins a host, else the selected twin or the record's owner. */
export function selectWorkflowWorkspaceRoot(
  state: WorkflowRootState,
  key: string,
  executionHostId?: ExecutionHostId
): WorkflowWorkspaceRoot | null {
  const host = executionHostId ?? selectedHost(state, key)
  const scope = parseWorkspaceKey(key)
  if (scope?.type === 'folder') {
    const folder = selectFolderWorkspaces(state)?.find(
      (entry) => entry.id === scope.folderWorkspaceId
    )
    if (!folder) {
      return null
    }
    return {
      key,
      name: folder.name,
      rootWorktreeId: key,
      rootPath: folder.folderPath,
      executionHostId: host ?? getFolderWorkspaceWorktreeHostId(folder),
      repo: null
    }
  }
  const repo = host
    ? findIndexedRepoOwnerForHost(state.repos, key, host)
    : (state.repos.find((entry) => entry.id === key) ?? null)
  if (!repo) {
    return null
  }
  return {
    key,
    name: repo.displayName,
    rootWorktreeId: getRepoMainWorktreeId(repo),
    rootPath: repo.path,
    executionHostId: host ?? getRepoExecutionHostId(repo),
    repo
  }
}
