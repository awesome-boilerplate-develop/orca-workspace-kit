import type { PRCheckDetail } from '../../../../../../shared/github/checks/check-types'
import type { GitHubRepositoryIdentity } from '../../../../../../shared/github/repositories/repository-identity'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { isFolderRepo } from '../../../../../../shared/repository/repo-kind'
import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import { getWorktreeGitIdentityDisplay } from '../../../../../../shared/worktree/row-display/git-identity-display'
import { compareWorktreeDisplayName } from '../../../../../../shared/worktree/display-name-order'
import { getParentPrChecksRefreshIdentity } from './parent-pr-checks-rows'
import { useAppStore } from '@/store/index'
import { getHostedReviewCacheKey } from '@/store/slices/hosted-review/hosted-review-cache-identity'
import type { ParentPrChecksRefreshOutcome } from './parent-pr-checks-row-types'

type FetchHostedReview = (
  repoPath: string,
  branch: string,
  options: {
    force?: boolean
    repoId?: string
    staleWhileRevalidate?: boolean
    linkedGitHubPR?: number | null
    linkedGitLabMR?: number | null
    linkedBitbucketPR?: number | null
    linkedAzureDevOpsPR?: number | null
    linkedGiteaPR?: number | null
    currentHeadOid?: string | null
    repoOwnerExecutionHostId?: string
  }
) => Promise<HostedReviewInfo | null>

type FetchPRChecks = (
  repoPath: string,
  prNumber: number,
  branch?: string,
  headSha?: string,
  prRepo?: GitHubRepositoryIdentity | null,
  options?: { repoId?: string; force?: boolean; repoOwnerExecutionHostId?: string }
) => Promise<PRCheckDetail[]>

export type ParentPrChecksRefreshCandidate = {
  identity: string
  worktree: Worktree
  repo: Repo
  branch: string
  linkedReview: boolean
  knownReview: boolean
  /** Set when the repo was resolved per host: fetches go to that host's twin only. */
  ownerExecutionHostId?: ExecutionHostId
}

export type RunLimitedParentPrChecksRefreshesArgs = {
  candidates: readonly ParentPrChecksRefreshCandidate[]
  concurrency?: number
  force?: boolean
  fetchHostedReviewForBranch: FetchHostedReview
  fetchPRChecks?: FetchPRChecks
  onOutcome?: (identity: string, outcome: ParentPrChecksRefreshOutcome) => void
  /** After a lookup resolved empty: whether the store recorded that as the provider's answer (no review). */
  isConfirmedMiss?: (candidate: ParentPrChecksRefreshCandidate) => boolean
}

export function getParentPrChecksRefreshCandidates({
  worktrees,
  repos,
  knownReviewIdentities = new Set(),
  repoForWorktree
}: {
  worktrees: readonly Worktree[]
  repos: readonly Repo[]
  knownReviewIdentities?: ReadonlySet<string>
  repoForWorktree?: (worktree: Worktree) => Repo | null
}): ParentPrChecksRefreshCandidate[] {
  const repoById = new Map(repos.map((repo) => [repo.id, repo]))
  return worktrees
    .map((worktree) => {
      const repo = repoForWorktree ? repoForWorktree(worktree) : repoById.get(worktree.repoId)
      const branch = getBranchName(worktree)
      if (!repo || isFolderRepo(repo) || worktree.isBare || !branch) {
        return null
      }
      const identity = getParentPrChecksRefreshIdentity(worktree, repo, branch)
      return {
        identity,
        worktree,
        repo,
        branch,
        linkedReview: hasLinkedReview(worktree),
        knownReview: knownReviewIdentities.has(identity),
        ...(repoForWorktree ? { ownerExecutionHostId: getRepoExecutionHostId(repo) } : {})
      }
    })
    .filter((candidate): candidate is ParentPrChecksRefreshCandidate => candidate !== null)
    .sort(compareRefreshCandidates)
}

/**
 * Whether a lookup that resolved empty was the provider's answer: the store caches a successful lookup (`data: null`
 * for no review) and keeps the last review on errors, which reject instead.
 */
export function isStoredHostedReviewMiss(candidate: ParentPrChecksRefreshCandidate): boolean {
  const state = useAppStore.getState()
  const key = getHostedReviewCacheKey(
    candidate.repo.path,
    candidate.branch,
    state.settings,
    candidate.repo.id,
    candidate.repo.connectionId,
    candidate.repo.executionHostId,
    true
  )
  return state.hostedReviewCache[key]?.data === null
}

export async function runLimitedParentPrChecksRefreshes({
  candidates,
  concurrency = 3,
  force = false,
  fetchHostedReviewForBranch,
  fetchPRChecks,
  onOutcome,
  isConfirmedMiss
}: RunLimitedParentPrChecksRefreshesArgs): Promise<Map<string, ParentPrChecksRefreshOutcome>> {
  const outcomes = new Map<string, ParentPrChecksRefreshOutcome>()
  const queue = [...candidates].sort(compareRefreshCandidates)
  const workerCount = Math.max(1, Math.min(concurrency, queue.length || 1))
  let cursor = 0

  const runWorker = async (): Promise<void> => {
    while (cursor < queue.length) {
      const candidate = queue[cursor]
      cursor += 1
      outcomes.set(candidate.identity, { kind: 'loading' })
      onOutcome?.(candidate.identity, { kind: 'loading' })
      const outcome = await refreshParentPrChecksCandidate(
        candidate,
        fetchHostedReviewForBranch,
        fetchPRChecks,
        force,
        isConfirmedMiss
      )
      outcomes.set(candidate.identity, outcome)
      onOutcome?.(candidate.identity, outcome)
    }
  }

  await Promise.all(Array.from({ length: workerCount }, runWorker))
  return outcomes
}

async function refreshParentPrChecksCandidate(
  candidate: ParentPrChecksRefreshCandidate,
  fetchHostedReviewForBranch: FetchHostedReview,
  fetchPRChecks: FetchPRChecks | undefined,
  force: boolean,
  isConfirmedMiss?: (candidate: ParentPrChecksRefreshCandidate) => boolean
): Promise<ParentPrChecksRefreshOutcome> {
  const owner = candidate.ownerExecutionHostId
    ? { repoOwnerExecutionHostId: candidate.ownerExecutionHostId }
    : {}
  try {
    const review = await fetchHostedReviewForBranch(candidate.repo.path, candidate.branch, {
      force,
      repoId: candidate.repo.id,
      ...owner,
      linkedGitHubPR: candidate.worktree.linkedPR ?? null,
      linkedGitLabMR: candidate.worktree.linkedGitLabMR ?? null,
      linkedBitbucketPR: candidate.worktree.linkedBitbucketPR ?? null,
      linkedAzureDevOpsPR: candidate.worktree.linkedAzureDevOpsPR ?? null,
      linkedGiteaPR: candidate.worktree.linkedGiteaPR ?? null,
      currentHeadOid: candidate.worktree.head ?? null,
      staleWhileRevalidate: true
    })
    if (!review) {
      // This API conflates misses and provider errors as null; keep it neutral unless the caller can tell them apart.
      return isConfirmedMiss?.(candidate) ? { kind: 'no-review' } : { kind: 'unavailable' }
    }
    if (review.provider === 'github') {
      await fetchPRChecks?.(
        candidate.repo.path,
        review.number,
        candidate.branch,
        review.headSha,
        review.githubRepository ?? null,
        { repoId: candidate.repo.id, force, ...owner }
      )
    }
    return { kind: 'found', review }
  } catch (error) {
    return { kind: 'error', error }
  }
}

function compareRefreshCandidates(
  left: ParentPrChecksRefreshCandidate,
  right: ParentPrChecksRefreshCandidate
): number {
  const leftPriority = getRefreshPriority(left)
  const rightPriority = getRefreshPriority(right)
  return (
    leftPriority - rightPriority ||
    (right.worktree.lastActivityAt ?? 0) - (left.worktree.lastActivityAt ?? 0) ||
    compareWorktreeDisplayName(left.worktree, right.worktree)
  )
}

function getRefreshPriority(candidate: ParentPrChecksRefreshCandidate): number {
  if (candidate.linkedReview) {
    return 0
  }
  if (candidate.knownReview) {
    return 1
  }
  return 2
}

function getBranchName(worktree: Worktree): string | null {
  const identity = getWorktreeGitIdentityDisplay(worktree)
  return identity?.kind === 'branch' ? identity.branchName : null
}

function hasLinkedReview(worktree: Worktree): boolean {
  return Boolean(
    worktree.linkedPR ??
    worktree.linkedGitLabMR ??
    worktree.linkedBitbucketPR ??
    worktree.linkedAzureDevOpsPR ??
    worktree.linkedGiteaPR ??
    null
  )
}
