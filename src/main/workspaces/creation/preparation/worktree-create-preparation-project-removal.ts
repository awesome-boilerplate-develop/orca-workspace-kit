import { worktreePreparationGit } from '../../../git/worktrees/creation/worktree-create-git-executor'
import type { AddWorktreeOptions } from '../../../git/worktrees/worktree-operation-options'
import type { Repo } from '../../../../shared/repository/repo-types'
import { isFolderRepo } from '../../../../shared/repository/repo-kind'
import { getRepoRoutingConnectionId } from '../../../../shared/execution-host/execution-host'
import { getLocalProjectWorktreeGitOptions } from '../../execution-host/project-runtime-git-options'
import type { ProjectRuntimeResolutionStore } from '../../execution-host/local-project-runtime-resolution'
import { discardRepoPreparations } from './worktree-create-preparation-pool'
import { preparationPathKey } from './worktree-create-preparation-claim'
import { preparationHostKey } from './worktree-preparation-discard-retry'
import { startStalePreparationCleanup } from './worktree-create-preparation-stale-cleanup'
import { blockedWslDistroForPath } from '../../../wsl/filesystem/wsl-unc-access-gate'
import { listWorktreeGraphSharedStrict } from '../../../git/worktrees/catalog/worktree-scan-cache'
import { isWorktreeCreatePreparation } from '../../../../shared/worktree/creation/create-preparation'
import { markPreparationPreserved } from './worktree-preparation-preserve-marker'

/** Removal is the last point Orca knows this repo, so reclaim its armed and crash-left checkouts now. */
export function releaseWorktreeCreatePreparationsForRepo(
  store: ProjectRuntimeResolutionStore,
  repo: Repo
): void {
  if (getRepoRoutingConnectionId(repo) || isFolderRepo(repo)) {
    return
  }
  const repoPathKey = preparationPathKey(repo.path)
  discardRepoPreparations(repoPathKey)
  let options: AddWorktreeOptions
  try {
    options = getLocalProjectWorktreeGitOptions(store, repo)
  } catch {
    // A runtime needing repair cannot run Git, and must not block forgetting its project.
    return
  }
  void worktreePreparationGit.run(async () => {
    // Background reclaim must not boot a stopped WSL distro (E9).
    if (await blockedWslDistroForPath(repo.path, options.wslDistro)) {
      return
    }
    await startStalePreparationCleanup(
      preparationHostKey(repoPathKey, options.wslDistro ?? ''),
      repo.path,
      options
    )
  })
}

/**
 * Deregister-only removal: fences new claims, forgets armed checkouts without discarding them and marks every
 * prepared checkout of the repo preserved (pool and crash-left alike) so no later stale cleanup reclaims it. Runs on
 * the preparation executor, ahead of any later preparation's stale scan.
 */
export async function preserveWorktreeCreatePreparationsForRepo(
  store: ProjectRuntimeResolutionStore,
  repo: Repo
): Promise<void> {
  if (getRepoRoutingConnectionId(repo) || isFolderRepo(repo)) {
    return
  }
  const kept = discardRepoPreparations(preparationPathKey(repo.path), true)
  let options: AddWorktreeOptions | null = null
  try {
    options = getLocalProjectWorktreeGitOptions(store, repo)
  } catch {
    // A runtime needing repair cannot run Git; its stale cleanup cannot run either.
  }
  await worktreePreparationGit.run(async () => {
    // Never boot a stopped WSL distro (E9); its preparations stay unreachable to cleanup too.
    if (!options || (await blockedWslDistroForPath(repo.path, options.wslDistro))) {
      return
    }
    // A moved or deleted folder lists nothing; only the forgotten pool entries are marked then.
    const onDisk = await listWorktreeGraphSharedStrict(repo.path, options)
      .then((worktrees) => worktrees.filter(isWorktreeCreatePreparation).map((w) => w.path))
      .catch(() => [])
    await Promise.all([...new Set([...kept, ...onDisk])].map(markPreparationPreserved))
  })
}
