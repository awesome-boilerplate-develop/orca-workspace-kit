import { isAbsolute } from 'node:path'
import { realpath, stat } from 'node:fs/promises'
import type { Store } from '../../persistence/loading-store/store'
import type { Repo } from '../../../shared/repository/repo-types'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../shared/execution-host/execution-host'
import { normalizeRuntimePathForComparison } from '../../../shared/file-access/cross-platform-path'
import type { WorkspaceFolderInspection } from '../../../shared/repository/repo-relocation'
import { awaitWindowsHostGitEnvironmentReady } from '../../git/command-runner/host-routing/windows-host-git-environment'
import { inspectGitFolderAsync } from '../../git/repositories/discovery/repo-folder-inspection'
import { findProjectAtSameRealPath } from './project-realpath-identity'

/** Only a missing entry is gone; a permission error or an unmounted volume is unknown, never "missing". */
export async function statKind(
  path: string
): Promise<'directory' | 'other' | 'missing' | 'unavailable'> {
  try {
    return (await stat(path)).isDirectory() ? 'directory' : 'other'
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unavailable'
  }
}

export function samePath(a: string, b: string): boolean {
  return normalizeRuntimePathForComparison(a) === normalizeRuntimePathForComparison(b)
}

/** Same folder on disk: equal spelling, or the same real path (Git reports macOS /var as /private/var). */
export async function isSameFolder(a: string, b: string): Promise<boolean> {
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

export function localRepos(store: Pick<Store, 'getRepos'>): Repo[] {
  return store.getRepos().filter((row) => getRepoExecutionHostId(row) === LOCAL_EXECUTION_HOST_ID)
}

export type FolderGitState =
  | { kind: 'not-directory' }
  | { kind: 'unavailable'; message: string | null }
  | { kind: 'plain-folder' }
  | { kind: 'inside-git-repo' }
  | { kind: 'git-root'; toplevel: string; linkedWorktree: boolean }

/** One canonical inspection, shared by + and Locate: Git's own answer, never a `.git` marker guess. */
export async function inspectFolderGit(path: string): Promise<FolderGitState> {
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
