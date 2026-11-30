import type { Repo } from '../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../shared/worktree/types'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { isFolderRepo } from '../../../../../shared/repository/repo-kind'
import { isWorktreeRetiredByRemoval } from '../../../../../shared/worktree/removal/removal-visibility'
import {
  childCheckoutUnderLinkedRoot,
  type WorkspaceRepos
} from '@/components/workflow/menu/workspace-child-repos'
import type { SourceControlScope } from '../source-control/panel/worktree-scope'
import type { ParentPrChecksRow } from '../hosted-review/folder-checks/parent-pr-checks-row-types'
import { PARENT_PR_CHECKS_GROUP_ORDER } from '../hosted-review/folder-checks/parent-pr-checks-row-types'

export type WorkspaceRepoCard = SourceControlScope & { isRoot: boolean }

function checkoutOf(
  worktrees: readonly Worktree[] | undefined,
  host: ExecutionHostId,
  pick: (worktree: Worktree) => boolean
): Worktree | null {
  return (
    worktrees?.find(
      (worktree) =>
        (!worktree.hostId || worktree.hostId === host) &&
        !isWorktreeRetiredByRemoval(worktree) &&
        pick(worktree)
    ) ?? null
  )
}

/**
 * One card per Git repo of a multi-repo workspace (spec 1.11), root first (when Git), then child repos A–Z. Each card
 * shows, and commits to, the checkout the user is in when it is that repo's (a linked worktree included); under a
 * linked root checkout, the child's listed checkout at the same place; else the repo's main checkout. A repo Orca
 * has not listed a checkout for (not cloned yet) has no card.
 */
export function workspaceRepoCards(
  workspace: WorkspaceRepos,
  worktreesByRepo: Readonly<Record<string, readonly Worktree[] | undefined>>,
  activeWorktreeId: string
): WorkspaceRepoCard[] {
  const placementWorkspaceId = activeWorktreeId
  const host = workspace.root.executionHostId
  const cards: WorkspaceRepoCard[] = []
  const add = (repo: Repo, worktree: Worktree | null, isRoot: boolean): void => {
    if (worktree) {
      cards.push({
        worktreeId: worktree.id,
        repoId: repo.id,
        executionHostId: host,
        worktree,
        attachedAt: 0,
        repo,
        placementWorkspaceId,
        isRoot
      })
    }
  }
  const rootRepo = workspace.root.repo
  const rootCheckout = rootRepo
    ? checkoutOf(
        worktreesByRepo[rootRepo.id],
        host,
        (worktree) => worktree.id === workspace.launchWorktreeId
      )
    : null
  if (rootRepo && !isFolderRepo(rootRepo)) {
    add(rootRepo, rootCheckout, true)
  }
  for (const repo of workspace.childRepos) {
    if (!isFolderRepo(repo)) {
      const worktrees = worktreesByRepo[repo.id]
      const underLinkedRoot = childCheckoutUnderLinkedRoot(
        workspace,
        repo,
        worktrees,
        rootCheckout?.path
      )
      add(
        repo,
        checkoutOf(worktrees, host, (worktree) => worktree.id === activeWorktreeId) ??
          checkoutOf(worktrees, host, (worktree) => worktree.id === underLinkedRoot?.id) ??
          checkoutOf(worktrees, host, (worktree) => worktree.isMainWorktree),
        false
      )
    }
  }
  return cards
}

/** Root first, then repos with changes, then clean ones; cards keep their A–Z order inside each group. */
export function orderWorkspaceRepoCards(
  cards: readonly WorkspaceRepoCard[],
  hasChanges: (card: WorkspaceRepoCard) => boolean
): WorkspaceRepoCard[] {
  const rank = (card: WorkspaceRepoCard): number => (card.isRoot ? 0 : hasChanges(card) ? 1 : 2)
  return cards.toSorted((left, right) => rank(left) - rank(right))
}

/** A card: the repo has a pull request (its checks may still be loading or failing to load). */
export function workspaceRepoHasReview(row: ParentPrChecksRow): boolean {
  return row.reviewLabel !== null && row.status !== 'noReview'
}

/** Checks cards: only repos with a pull request, failing first, then Orca's group order; A–Z stays inside a group. */
export function arrangeWorkspaceRepoChecks(
  rows: readonly ParentPrChecksRow[]
): ParentPrChecksRow[] {
  const groupRank = (row: ParentPrChecksRow): number =>
    PARENT_PR_CHECKS_GROUP_ORDER.indexOf(row.group)
  return rows
    .filter(workspaceRepoHasReview)
    .toSorted((left, right) => groupRank(left) - groupRank(right))
}

const UNAVAILABLE = new Set<ParentPrChecksRow['status']>([
  'unavailable',
  'refreshError',
  'unsupported',
  'linkedDetailsUnavailable'
])

/**
 * Repos without a card: `withoutReview` counts those the provider said have none (a pushed branch without a PR
 * included); `unavailable` counts lookups that failed or cannot run, which are not "without a pull request".
 */
export function countWorkspaceReposWithoutCard(rows: readonly ParentPrChecksRow[]): {
  withoutReview: number
  unavailable: number
} {
  const rest = rows.filter((row) => !workspaceRepoHasReview(row))
  return {
    withoutReview: rest.filter((row) => row.status === 'noReview').length,
    unavailable: rest.filter((row) => UNAVAILABLE.has(row.status)).length
  }
}
