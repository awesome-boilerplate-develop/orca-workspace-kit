import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { getRepoRoutingConnectionId } from '../../../../../../shared/execution-host/execution-host'
import { getRuntimeGitIgnoredPaths } from '@/runtime/source-control/git/runtime-git-status-client'
import { isGitRepoKind } from '../../../../../../shared/repository/repo-kind'
import type { NestedRepoScanResult } from '../../../../../../shared/project/groups/project-group-types'
import type { WorkspaceSetupKind } from '../../../../../../shared/workflow/workspace-setup-draft'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { GITIGNORE_FILE } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import {
  reportOfNestedScan,
  scanErrorCodeOf,
  WORKSPACE_SCAN_REPO_CAP,
  type WorkspaceScanReport
} from '../../../../../../shared/workflow/workspace-setup-scan-report'
import { classifyIgnoredRepos } from '../../../../../../shared/workflow/workspace-setup-ignore-lines'
import { readWorkspaceRootText } from '../../workspace-kit/workspace-kit-snapshot'
import type { WorkspaceSetupRepoFact } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import {
  callWorkspaceSetupHostOp,
  workspaceRelativeSetupPath,
  workspaceSetupHostSupport,
  type WorkspaceSetupRoot
} from './workspace-setup-root'

/**
 * A folder found by the scan, root-relative; `ignoredByRoot` only when the root is a Git repo that answered.
 * `branch`: its checked-out branch; null when detached or unborn, absent when the host could not say.
 * `remoteUrl`: its sanitized origin; null without one, absent when the host could not say (an older Aurox).
 */
export type ScannedWorkspaceRepo = {
  path: string
  ignoredByRoot: boolean | null
  branch?: string | null
  remoteUrl?: string | null
  /** Epoch ms of its newest commit; null without commits, absent when the host could not say (H3). */
  lastCommitAt?: number | null
  /** The folder holds an `AGENTS.md`; absent when the host could not say (H3). */
  hasAgentsMd?: boolean
  detectedStack?: string
}

/** What the host knows of a repo folder; a field is absent when the host cannot answer it. */
export type WorkspaceRepoGitFacts = {
  branch?: string | null
  remoteUrl?: string | null
  lastCommitAt?: number | null
  hasAgentsMd?: boolean
  detectedStack?: string
}

export type WorkspaceRepoScan =
  /** `report` is set when the scan stopped (repo cap, timeout), hit the depth limit, or could not read some folders. */
  | {
      ok: true
      repos: ScannedWorkspaceRepo[]
      truncated: boolean
      report: WorkspaceScanReport | null
    }
  /** The host could not scan (unreadable root, SSH, offline): unknown, never "no repos". */
  | { ok: false; message: string; report: Extract<WorkspaceScanReport, { kind: 'failed' }> }

/** Quick scan at + time; the Repositories step rescans to the deepest level (3.3, P3). */
export const QUICK_SCAN_DEPTH = 3
export const FULL_SCAN_DEPTH = 8

/** F8: nested repos at any depth, below a Git root and inside folders the root ignores. */
export async function scanWorkspaceRepos(
  root: WorkspaceSetupRoot,
  depth: number = FULL_SCAN_DEPTH
): Promise<WorkspaceRepoScan> {
  let scan: NestedRepoScanResult | null
  let failure: unknown = null
  try {
    scan = await useAppStore
      .getState()
      .scanNestedRepos(root.rootPath, getRepoRoutingConnectionId(root.repo) ?? undefined, {
        runtimeEnvironmentId: root.runtimeEnvironmentId,
        onError: (error) => (failure = error),
        // One past the cap tells "exactly the cap" from "more than the cap".
        options: {
          includeGitRoot: true,
          includeIgnoredRepos: true,
          maxDepth: depth,
          maxRepos: WORKSPACE_SCAN_REPO_CAP + 1
        }
      })
  } catch (error) {
    scan = null
    failure = error
    console.error('Workspace repo scan failed:', error)
  }
  const relativeOf = (path: string): string | null => {
    const relative = workspaceRelativeSetupPath(root, path)
    return relative && relative !== WORKSPACE_ROOT_REPO_PATH ? relative : null
  }
  const report = scan ? reportOfNestedScan(scan, relativeOf) : null
  if (!scan || report?.kind === 'failed') {
    const failed =
      report?.kind === 'failed'
        ? report
        : {
            kind: 'failed' as const,
            code: scanErrorCodeOf(failure),
            raw: failure instanceof Error ? failure.message : String(failure ?? 'No answer')
          }
    return {
      ok: false,
      message: translate(
        'workflow.setup.scanFailed',
        'Aurox could not scan this folder for repositories.'
      ),
      report: failed
    }
  }
  const paths = scan.repos.slice(0, WORKSPACE_SCAN_REPO_CAP).flatMap((candidate) => {
    const relative = workspaceRelativeSetupPath(root, candidate.path)
    return relative && relative !== WORKSPACE_ROOT_REPO_PATH ? [relative] : []
  })
  const [ignored, facts] = await Promise.all([
    withIgnoredByRoot(root, paths),
    readRepoGitFacts(root, paths)
  ])
  return {
    ok: true,
    repos: ignored.map((repo) => (facts ? { ...repo, ...gitFactsOf(facts, repo.path) } : repo)),
    truncated: report !== null,
    report
  }
}

/** The host's own read of each child repo's branch and origin; null when the host cannot answer (SSH, an older Aurox). */
export async function readRepoGitFacts(
  root: WorkspaceSetupRoot,
  paths: string[]
): Promise<Record<string, string | null | WorkspaceSetupRepoFact> | null> {
  if (paths.length === 0 || !workspaceSetupHostSupport(root).supported) {
    return null
  }
  try {
    return await callWorkspaceSetupHostOp(root, {
      op: 'repo-branches',
      paths,
      remotes: true,
      details: true
    })
  } catch {
    return null
  }
}

/** One repo's answer: a host that predates `remotes` sent the branch alone, so its origin stays unknown. */
export function gitFactsOf(
  answers: Record<string, string | null | WorkspaceSetupRepoFact>,
  path: string
): WorkspaceRepoGitFacts {
  const answer = answers[path] ?? null
  return typeof answer === 'object' && answer !== null
    ? {
        branch: answer.branch,
        remoteUrl: answer.remoteUrl,
        ...(answer.lastCommitAt !== undefined ? { lastCommitAt: answer.lastCommitAt } : {}),
        ...(answer.hasAgentsMd !== undefined ? { hasAgentsMd: answer.hasAgentsMd } : {}),
        ...(answer.detectedStack !== undefined ? { detectedStack: answer.detectedStack } : {})
      }
    : { branch: answer }
}

/** 3.4: which child repos the member's own Git rules ignore; null when Git cannot answer. */
async function withIgnoredByRoot(
  root: WorkspaceSetupRoot,
  paths: string[]
): Promise<ScannedWorkspaceRepo[]> {
  if (paths.length === 0 || !isGitRepoKind(root.repo)) {
    return paths.map((path) => ({ path, ignoredByRoot: null }))
  }
  try {
    // A trailing slash asks about the folder itself, as `git check-ignore` matches directory patterns.
    const ignored = new Set(
      (
        await getRuntimeGitIgnoredPaths(
          {
            target: root.files.target,
            worktreeId: root.rootWorktreeId,
            worktreePath: root.rootPath,
            connectionId: root.files.connectionId
          },
          paths.map((path) => `${path}/`)
        )
      ).map((path) => path.replace(/\/$/, ''))
    )
    const gitignore = await readWorkspaceRootText(root.files, root.rootPath, GITIGNORE_FILE)
    return classifyIgnoredRepos(paths, ignored, gitignore.kind === 'text' ? gitignore.text : null)
  } catch {
    return paths.map((path) => ({ path, ignoredByRoot: null }))
  }
}

export type WorkspaceTypeDetection = {
  kind: WorkspaceSetupKind
  /** The root's own Git state, from the registration check (F3: only a Git root registers as `git`). */
  rootHasGit: boolean
  scan: WorkspaceRepoScan
  /** What the scan could not read, for the Start step; null when it read everything. */
  report: WorkspaceScanReport | null
  /** D15 evidence was complete; otherwise Review blocks until a Rescan or the member's explicit choice. */
  conclusive: boolean
  message: string | null
}

/**
 * D15: a plain root, or a root holding repos, is multi-repo; a Git root with no nested repo is single-repo. A Git
 * root is scanned to full depth because "no nested repo" is the deciding answer, and a failed or truncated scan is
 * inconclusive: the draft starts multi-repo (its Repositories step can Rescan) and the type stays unconfirmed.
 */
export async function detectWorkspaceType(
  root: WorkspaceSetupRoot
): Promise<WorkspaceTypeDetection> {
  const rootHasGit = isGitRepoKind(root.repo)
  const scan = await scanWorkspaceRepos(root, rootHasGit ? FULL_SCAN_DEPTH : QUICK_SCAN_DEPTH)
  const report = scan.report
  const hasNested = scan.ok && scan.repos.length > 0
  if (!rootHasGit || hasNested) {
    return { kind: 'multi-repo', rootHasGit, scan, report, conclusive: true, message: null }
  }
  if (!scan.ok || scan.truncated) {
    return {
      kind: 'multi-repo',
      rootHasGit,
      scan,
      report,
      conclusive: false,
      message: null
    }
  }
  return { kind: 'single-repo', rootHasGit, scan, report: null, conclusive: true, message: null }
}
