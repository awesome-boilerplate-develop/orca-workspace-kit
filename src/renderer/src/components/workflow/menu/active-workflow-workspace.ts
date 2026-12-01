import type { AppState } from '@/store/types'
import { findIndexedRepoOwnerForHost } from '@/lib/workspace/ownership/repo-owner-index'
import { selectFolderWorkspaces } from '@/store/workspaces/catalog/workspace-record-fields'
import { getRepoIdFromWorktreeId, getRepoMainWorktreeId } from '../../../../../shared/worktree/id'
import {
  isPathInsideOrEqual,
  normalizeRuntimePathForComparison
} from '../../../../../shared/file-access/cross-platform-path'
import { parseWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { getFolderWorkspaceWorktreeHostId } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../../shared/repository/repo-types'

/** What mapping a worktree to its workspace may read: the repo catalog and the workspace tab list. */
export type WorkflowWorkspaceKeyState = Pick<AppState, 'repos' | 'workflowWorkspaceRepoIds'>

const NO_TABS: readonly string[] = []

function tabIds(state: WorkflowWorkspaceKeyState): readonly string[] {
  return state.workflowWorkspaceRepoIds ?? NO_TABS
}

function repoRow(
  repos: readonly Repo[],
  repoId: string,
  executionHostId: ExecutionHostId | null | undefined
): Repo | null {
  return executionHostId
    ? findIndexedRepoOwnerForHost(repos, repoId, executionHostId)
    : (repos.find((entry) => entry.id === repoId) ?? null)
}

/**
 * The workspace tab that owns a repo (D14): its own tab, else the innermost tab on the same host whose folder holds
 * it. Null when no tab owns it. The one owner rule behind identity, activation, close, attention and Step 3.
 */
export function workspaceTabOwnerForRepo(
  state: WorkflowWorkspaceKeyState,
  repoId: string,
  executionHostId?: ExecutionHostId | null
): string | null {
  const tabs = tabIds(state)
  if (tabs.includes(repoId)) {
    return repoId
  }
  const repo = repoRow(state.repos, repoId, executionHostId)
  if (!repo || tabs.length === 0) {
    return null
  }
  const host = getRepoExecutionHostId(repo)
  let owner: Repo | null = null
  let ownerDepth = -1
  for (const tabId of tabs) {
    const tabRepo = findIndexedRepoOwnerForHost(state.repos, tabId, host)
    if (!tabRepo || !isPathInsideOrEqual(tabRepo.path, repo.path)) {
      continue
    }
    const depth = normalizeRuntimePathForComparison(tabRepo.path).length
    if (depth > ownerDepth) {
      owner = tabRepo
      ownerDepth = depth
    }
  }
  return owner?.id ?? null
}

/** The repos a tab owns on its host: itself plus registered child repos no inner tab claims. */
export function workspaceMemberRepos(
  state: WorkflowWorkspaceKeyState,
  tabRepoId: string,
  executionHostId?: ExecutionHostId | null
): Repo[] {
  const root = repoRow(state.repos, tabRepoId, executionHostId)
  if (!root) {
    return []
  }
  const host = getRepoExecutionHostId(root)
  return state.repos.filter(
    (repo) =>
      getRepoExecutionHostId(repo) === host &&
      (repo.id === root.id || workspaceTabOwnerForRepo(state, repo.id, host) === root.id)
  )
}

/**
 * The workspace a worktree belongs to: the owning workspace tab, else its own repo id (an untabbed repo keeps a
 * usable key). A legacy folder workspace's `folder:` key is its own. Never null.
 */
export function workflowWorkspaceKeyForWorktree(
  state: WorkflowWorkspaceKeyState,
  worktreeId: string,
  executionHostId?: ExecutionHostId | null
): string {
  const repoId = getRepoIdFromWorktreeId(worktreeId)
  if (parseWorkspaceKey(worktreeId)?.type === 'folder') {
    return repoId
  }
  return workspaceTabOwnerForRepo(state, repoId, executionHostId) ?? repoId
}

/**
 * The workspace tab the workflow menu acts on: the tab owning the active worktree, else (no worktree) the one owning
 * the active repo. Null when no workspace tab is active, which hides the menu. A missing folder's tab is only a UI
 * selection, never a usable workflow root, so the menu has no workspace while its Folder not found screen shows.
 */
export function selectActiveWorkflowWorkspaceKey(
  state: Pick<
    AppState,
    | 'activeWorktreeId'
    | 'activeRepoId'
    | 'activeWorkspaceExecutionHostId'
    | 'missingWorkspaceTabRepoId'
  > &
    WorkflowWorkspaceKeyState
): string | null {
  if (state.activeWorktreeId) {
    if (parseWorkspaceKey(state.activeWorktreeId)?.type === 'folder') {
      return null
    }
    return workspaceTabOwnerForRepo(
      state,
      getRepoIdFromWorktreeId(state.activeWorktreeId),
      state.activeWorkspaceExecutionHostId
    )
  }
  if (state.missingWorkspaceTabRepoId || !state.activeRepoId) {
    return null
  }
  return workspaceTabOwnerForRepo(state, state.activeRepoId)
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
  | 'repos'
  | 'workflowWorkspaceRepoIds'
  | 'folderWorkspaces'
  | 'activeWorktreeId'
  | 'activeWorkspaceExecutionHostId'
>

/** The host the user picked when they are inside this workspace; worktree ids repeat across hosts. */
function selectedHost(state: WorkflowRootState, key: string): ExecutionHostId | null {
  return state.activeWorktreeId &&
    workflowWorkspaceKeyForWorktree(
      state,
      state.activeWorktreeId,
      state.activeWorkspaceExecutionHostId
    ) === key &&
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
