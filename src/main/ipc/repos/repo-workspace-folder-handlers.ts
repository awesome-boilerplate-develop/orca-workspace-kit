import { type BrowserWindow, ipcMain } from 'electron'
import { isAbsolute } from 'node:path'
import { realpath, stat } from 'node:fs/promises'
import type { Store } from '../../persistence/loading-store/store'
import type { Repo } from '../../../shared/repository/repo-types'
import { isFolderRepo } from '../../../shared/repository/repo-kind'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../shared/execution-host/execution-host'
import {
  isPathInsideOrEqual,
  normalizeRuntimePathForComparison
} from '../../../shared/file-access/cross-platform-path'
import {
  getRepoIdFromWorktreeId,
  getRepoMainWorktreeId,
  splitWorktreeId
} from '../../../shared/worktree/id'
import {
  getWorktreeIdFromHostIdentity,
  isWorktreeHostIdentity
} from '../../../shared/worktree/host-qualified-identity'
import { parsePtySessionId } from '../../../shared/terminal/pty/lifecycle/pty-session-id-format'
import type {
  RepoRelocateResult,
  WorkspaceFolderInspection
} from '../../../shared/repository/repo-relocation'
import { awaitWindowsHostGitEnvironmentReady } from '../../git/command-runner/host-routing/windows-host-git-environment'
import {
  inspectGitFolderAsync,
  listGitWorktreePathsAsync
} from '../../git/repositories/discovery/repo-folder-inspection'
import { findProjectAtSameRealPath } from '../../workspaces/catalog/project-realpath-identity'
import { hostWorktreeTargetForRepo } from '../../persistence/host-qualified-worktree-meta'
import { prepareLocalWorktreeRootForRepo } from '../../workspaces/creation/worktree-root-preparation'
import { invalidateAuthorizedRootsCache } from '../worktrees/removal/registered-worktree-roots-cache'
import { getLocalPtyProvider } from '../pty/provider/registry'
import { notifyReposChanged } from './repos-changed-notification'
import {
  assertWslMoveProjectWritable,
  isWslMoveSourceHost
} from '../../persistence/moving-wsl-projects/quiescence/wsl-move-scope-guard'

type WorkspaceFolderStore = Pick<
  Store,
  | 'getRepos'
  | 'updateRepo'
  | 'getSettings'
  | 'getProjects'
  | 'getAllWorktreeMeta'
  | 'migrateWorktreeIdentity'
>

type NotifyWorktreeRenamed = (repoId: string, oldWorktreeId: string, newWorktreeId: string) => void

/** Only a missing entry is gone; a permission error or an unmounted volume is unknown, never "missing". */
async function statKind(path: string): Promise<'directory' | 'other' | 'missing' | 'unavailable'> {
  try {
    return (await stat(path)).isDirectory() ? 'directory' : 'other'
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unavailable'
  }
}

function samePath(a: string, b: string): boolean {
  return normalizeRuntimePathForComparison(a) === normalizeRuntimePathForComparison(b)
}

/** Same folder on disk: equal spelling, or the same real path (Git reports macOS /var as /private/var). */
async function isSameFolder(a: string, b: string): Promise<boolean> {
  if (samePath(a, b)) {
    return true
  }
  try {
    const [left, right] = await Promise.all([realpath(a), realpath(b)])
    return samePath(left, right)
  } catch {
    return false
  }
}

function localRepos(store: Pick<Store, 'getRepos'>): Repo[] {
  return store.getRepos().filter((row) => getRepoExecutionHostId(row) === LOCAL_EXECUTION_HOST_ID)
}

type FolderGitState =
  | { kind: 'not-directory' }
  | { kind: 'unavailable'; message: string | null }
  | { kind: 'plain-folder' }
  | { kind: 'inside-git-repo' }
  | { kind: 'git-root'; toplevel: string; linkedWorktree: boolean }

/** One canonical inspection, shared by + and Locate: Git's own answer, never a `.git` marker guess. */
async function inspectFolderGit(path: string): Promise<FolderGitState> {
  if (!isAbsolute(path)) {
    return { kind: 'unavailable', message: null }
  }
  const kind = await statKind(path)
  if (kind === 'unavailable') {
    return { kind: 'unavailable', message: null }
  }
  if (kind !== 'directory') {
    return { kind: 'not-directory' }
  }
  try {
    await awaitWindowsHostGitEnvironmentReady({ cwd: path })
    const git = await inspectGitFolderAsync(path)
    if (git.kind === 'unavailable') {
      return { kind: 'unavailable', message: git.message ?? null }
    }
    if (git.kind === 'not-repo') {
      return { kind: 'plain-folder' }
    }
    return (await isSameFolder(git.toplevel, path))
      ? { kind: 'git-root', toplevel: git.toplevel, linkedWorktree: git.linkedWorktree }
      : { kind: 'inside-git-repo' }
  } catch (error) {
    return { kind: 'unavailable', message: error instanceof Error ? error.message : String(error) }
  }
}

/** + (local): how to register the folder, and the project already registered there (spelling or real path). */
export async function inspectWorkspaceFolder(
  store: Pick<Store, 'getRepos'>,
  path: string
): Promise<WorkspaceFolderInspection> {
  const state = await inspectFolderGit(path)
  if (state.kind === 'not-directory' || state.kind === 'unavailable') {
    return state
  }
  const repos = localRepos(store)
  const existing =
    repos.find((row) => samePath(row.path, path)) ?? (await findProjectAtSameRealPath(repos, path))
  return { kind: state.kind, existingRepoId: existing?.id ?? null }
}

/** Other local projects or Orca-indexed worktrees registered under the old folder. */
function hasRegisteredDescendants(store: WorkspaceFolderStore, repo: Repo): boolean {
  if (
    localRepos(store).some((row) => row.id !== repo.id && isPathInsideOrEqual(repo.path, row.path))
  ) {
    return true
  }
  return Object.keys(store.getAllWorktreeMeta()).some((key) => {
    const parts = splitWorktreeId(
      isWorktreeHostIdentity(key) ? getWorktreeIdFromHostIdentity(key) : key
    )
    return (
      parts?.repoId === repo.id &&
      !samePath(parts.worktreePath, repo.path) &&
      isPathInsideOrEqual(repo.path, parts.worktreePath)
    )
  })
}

/** This host's PTY inventory: any live terminal or terminal agent owned by the repo, or running in its folder. */
async function hasLiveTerminals(repo: Repo): Promise<boolean | null> {
  try {
    const sessions = await getLocalPtyProvider().listProcesses()
    return sessions.some((session) => {
      const owner = parsePtySessionId(session.id).worktreeId
      return (
        (owner !== null && getRepoIdFromWorktreeId(owner) === repo.id) ||
        (Boolean(session.cwd) && isPathInsideOrEqual(repo.path, session.cwd))
      )
    })
  } catch {
    return null
  }
}

/**
 * Locate… (spec H3) as one operation: every check, then the path, the root worktree's persisted identity (sessions,
 * metadata, lineage) and the rename event the renderer re-keys from. A refusal changes nothing, and nothing is
 * stopped: a workspace with running sessions is refused instead.
 */
export async function relocateLocalRepo(
  store: WorkspaceFolderStore,
  args: { repoId: string; path: string },
  notifyRenamed: NotifyWorktreeRenamed
): Promise<RepoRelocateResult> {
  const repo = localRepos(store).find((row) => row.id === args.repoId)
  if (!repo) {
    return { error: 'not-local' }
  }
  if (!isAbsolute(args.path)) {
    return { error: 'not-absolute' }
  }
  const oldPath = await statKind(repo.path)
  if (oldPath === 'unavailable') {
    return { error: 'old-path-unavailable' }
  }
  if (oldPath !== 'missing') {
    return { error: 'old-path-exists' }
  }
  if (hasRegisteredDescendants(store, repo)) {
    return { error: 'has-registered-children' }
  }
  if ((await hasLiveTerminals(repo)) !== false) {
    return { error: 'live-sessions' }
  }
  const inspection = await inspectFolderGit(args.path)
  if (inspection.kind === 'unavailable') {
    return {
      error: 'git-unavailable',
      ...(inspection.message ? { message: inspection.message } : {})
    }
  }
  if (inspection.kind === 'not-directory') {
    return { error: 'not-directory' }
  }
  let nextPath = args.path
  if (!isFolderRepo(repo)) {
    if (inspection.kind === 'plain-folder') {
      return { error: 'not-git-repository' }
    }
    if (inspection.kind === 'inside-git-repo') {
      return { error: 'not-git-root' }
    }
    // A linked worktree belongs to its main checkout's project; it is not this project's folder.
    if (inspection.linkedWorktree) {
      return { error: 'linked-worktree' }
    }
    // Linked worktrees anywhere still point at the old admin directory; moving would break them silently.
    const worktrees = await listGitWorktreePathsAsync(args.path)
    if (worktrees === null) {
      return { error: 'git-unavailable' }
    }
    if (worktrees.length > 1) {
      return { error: 'has-linked-worktrees' }
    }
    nextPath = inspection.toplevel
  }
  const others = localRepos(store).filter((row) => row.id !== repo.id)
  if (
    others.some((row) => samePath(row.path, nextPath)) ||
    (await findProjectAtSameRealPath(others, nextPath))
  ) {
    return { error: 'already-registered' }
  }

  const previousPath = repo.path
  const oldRootId = getRepoMainWorktreeId(repo)
  const updated = store.updateRepo(repo, { path: nextPath })
  if (!updated) {
    return { error: 'not-local' }
  }
  const newRootId = getRepoMainWorktreeId(updated)
  store.migrateWorktreeIdentity(hostWorktreeTargetForRepo(oldRootId, updated), newRootId)
  notifyRenamed(updated.id, oldRootId, newRootId)
  await prepareLocalWorktreeRootForRepo(store, updated)
  return { repo: updated, previousPath }
}

export function registerRepoWorkspaceFolderHandlers(
  mainWindow: BrowserWindow,
  store: Store,
  notifyRenamed: NotifyWorktreeRenamed,
  ipc: Pick<typeof ipcMain, 'handle'> = ipcMain
): void {
  ipc.handle(
    'repos:relocate',
    async (_event, args: { repoId: unknown; path: unknown }): Promise<RepoRelocateResult> => {
      if (typeof args?.repoId !== 'string' || typeof args.path !== 'string' || !args.path) {
        return { error: 'not-absolute' }
      }
      if (isWslMoveSourceHost(LOCAL_EXECUTION_HOST_ID)) {
        assertWslMoveProjectWritable(store, { repoId: args.repoId })
      }
      const result = await relocateLocalRepo(
        store,
        { repoId: args.repoId, path: args.path },
        notifyRenamed
      )
      if ('repo' in result) {
        invalidateAuthorizedRootsCache()
        notifyReposChanged(mainWindow)
      }
      return result
    }
  )
  ipc.handle(
    'repos:inspectFolder',
    (_event, args: { path: unknown }): Promise<WorkspaceFolderInspection> =>
      typeof args?.path === 'string'
        ? inspectWorkspaceFolder(store, args.path)
        : Promise.resolve({ kind: 'unavailable', message: null })
  )
}
