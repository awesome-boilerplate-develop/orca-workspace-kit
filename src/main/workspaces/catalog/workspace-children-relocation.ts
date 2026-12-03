import { join } from 'node:path'
import type { Repo } from '../../../shared/repository/repo-types'
import { isFolderRepo } from '../../../shared/repository/repo-kind'
import { getRepoMainWorktreeId } from '../../../shared/worktree/id'
import { LOCAL_EXECUTION_HOST_ID } from '../../../shared/execution-host/execution-host'
import { relativePathInsideRoot } from '../../../shared/file-access/cross-platform-path'
import type {
  RelocateChild,
  RelocateChildProblem
} from '../../../shared/repository/repo-relocation'
import { listGitWorktreePathsAsync } from '../../git/repositories/discovery/repo-folder-inspection'
import type { Store } from '../../persistence/loading-store/store'
import { hostWorktreeTargetForRepo } from '../../persistence/host-qualified-worktree-meta'
import { probeGitRemoteIdentity } from './repo-git-remote-identity'
import { inspectFolderGit, localRepos, samePath, statKind } from './workspace-folder-inspection'

type ChildStore = Pick<Store, 'getRepos'>
type MoveStore = Pick<Store, 'updateRepo' | 'migrateWorktreeIdentity'>

export type PlannedChild = RelocateChild & { repo: Repo; newPath: string }

/** Registered local repos strictly inside the workspace root, e.g. the children Project Setup registered. */
export function registeredChildRepos(store: ChildStore, root: Repo): Repo[] {
  return localRepos(store).filter(
    (row) =>
      row.id !== root.id &&
      !samePath(row.path, root.path) &&
      relativePathInsideRoot(root.path, row.path) !== null
  )
}

/** The child's path under the new root: same relative path, joined with this OS's separator. */
export function rebaseChildPath(
  oldRoot: string,
  newRoot: string,
  childPath: string
): string | null {
  const relative = relativePathInsideRoot(oldRoot, childPath)
  if (relative === null) {
    return null
  }
  return join(newRoot, ...relative.split(/[\\/]+/).filter(Boolean))
}

/**
 * Is the folder in the new place the same Git repository? The old folder is gone, so compare what was stored: the
 * remote's canonical key. A repo that never had a remote can only be checked for being a Git root.
 */
async function sameRepositoryAsStored(
  repo: Repo,
  newPath: string
): Promise<boolean | 'unavailable'> {
  const stored = repo.gitRemoteIdentity?.canonicalKey
  if (!stored) {
    return true
  }
  const probe = await probeGitRemoteIdentity(newPath, LOCAL_EXECUTION_HOST_ID, { hostGit: true })
  if (probe.status === 'unavailable') {
    return 'unavailable'
  }
  return probe.status === 'resolved' && probe.identity.canonicalKey === stored
}

async function childProblem(
  repo: Repo,
  newPath: string
): Promise<RelocateChildProblem | null | 'unavailable'> {
  if (isFolderRepo(repo)) {
    return (await statKind(newPath)) === 'directory' ? null : 'missing'
  }
  const inspection = await inspectFolderGit(newPath)
  if (inspection.kind === 'unavailable') {
    return 'unavailable'
  }
  if (inspection.kind === 'not-directory') {
    return 'missing'
  }
  if (inspection.kind !== 'git-root' || inspection.linkedWorktree) {
    return 'not-a-repository'
  }
  const sameRepository = await sameRepositoryAsStored(repo, newPath)
  if (sameRepository === 'unavailable') {
    return 'unavailable'
  }
  if (!sameRepository) {
    return 'different-repository'
  }
  const worktrees = await listGitWorktreePathsAsync(newPath)
  if (worktrees === null) {
    return 'unavailable'
  }
  // Linked worktrees keep pointing at the old admin directory; moving would break them silently.
  if (worktrees.length > 1) {
    return 'has-linked-worktrees'
  }
  return null
}

/** Checks every child at the same relative path under the new root. Writes nothing. */
export async function planChildRelocation(
  store: ChildStore,
  root: Repo,
  newRootPath: string
): Promise<PlannedChild[] | 'unavailable'> {
  const planned: PlannedChild[] = []
  for (const repo of registeredChildRepos(store, root)) {
    const newPath = rebaseChildPath(root.path, newRootPath, repo.path)
    if (newPath === null) {
      continue
    }
    const problem = await childProblem(repo, newPath)
    if (problem === 'unavailable') {
      return 'unavailable'
    }
    planned.push({
      repoId: repo.id,
      name: repo.displayName,
      relativePath: relativePathInsideRoot(root.path, repo.path) ?? '',
      problem,
      repo,
      newPath
    })
  }
  return planned
}

type RepoMove = { repo: Repo; newPath: string }

/**
 * Re-points every repo to its new path and re-keys its root worktree. All or nothing: if any repo cannot be
 * updated, the ones already moved are put back and nothing is reported as moved.
 */
export function applyRepoMoves(
  store: MoveStore,
  moves: RepoMove[],
  notifyRenamed: (repoId: string, oldWorktreeId: string, newWorktreeId: string) => void
): Repo[] | null {
  const done: { before: Repo; after: Repo }[] = []
  for (const move of moves) {
    const after = store.updateRepo(move.repo, { path: move.newPath })
    if (!after) {
      for (const { before, after: moved } of done.toReversed()) {
        store.updateRepo(moved, { path: before.path })
      }
      return null
    }
    done.push({ before: move.repo, after })
  }
  for (const { before, after } of done) {
    const oldId = getRepoMainWorktreeId(before)
    const newId = getRepoMainWorktreeId(after)
    store.migrateWorktreeIdentity(hostWorktreeTargetForRepo(oldId, after), newId)
    notifyRenamed(after.id, oldId, newId)
  }
  return done.map(({ after }) => after)
}
