import {
  isPathInsideOrEqual,
  normalizeRuntimePathForComparison
} from '../file-access/cross-platform-path'
import { getRepoExecutionHostId, type ExecutionHostId } from '../execution-host/execution-host'
import type { Repo } from '../repository/repo-types'
import type { ProjectGroup } from '../project/groups/project-group-types'

type MigrationRepo = Pick<Repo, 'id' | 'path' | 'connectionId' | 'executionHostId' | 'hiddenAt'> &
  Partial<Pick<Repo, 'projectGroupId'>>
type MigrationGroup = Pick<
  ProjectGroup,
  'id' | 'name' | 'parentPath' | 'connectionId' | 'executionHostId'
>

/** One tab the migration opens: an existing repo, or a ProjectGroup root still to register as a `folder` repo. */
export type WorkspaceTabsMigrationTab =
  | { kind: 'repo'; repoId: string }
  | {
      kind: 'group-root'
      groupId: string
      path: string
      name: string
      hostId: ExecutionHostId
      connectionId: string | null
    }

type Candidate = {
  tab: WorkspaceTabsMigrationTab
  hostId: ExecutionHostId
  path: string
  pathKey: string
  /** Position in the old sidebar: a repo's catalog index; a group root takes its first member's. */
  order: number
}

function isStrictlyInside(root: Candidate, candidate: Candidate): boolean {
  return (
    root.hostId === candidate.hostId &&
    root.pathKey !== candidate.pathKey &&
    isPathInsideOrEqual(root.path, candidate.path)
  )
}

/**
 * D16: every visible repo not inside another workspace's folder becomes a tab, and every ProjectGroup with a
 * `parentPath` becomes a multi-repo workspace rooted there. Folder workspaces are not repos, so they never appear.
 * Pure: the caller registers group roots and persists the result; nothing here touches disk.
 */
export function planWorkspaceTabsMigration(args: {
  repos: readonly MigrationRepo[]
  projectGroups: readonly MigrationGroup[]
}): WorkspaceTabsMigrationTab[] {
  const candidates: Candidate[] = []
  const repoKeys = new Set<string>()
  args.repos.forEach((repo, index) => {
    if (repo.hiddenAt) {
      return
    }
    const hostId = getRepoExecutionHostId(repo)
    const pathKey = normalizeRuntimePathForComparison(repo.path)
    const key = `${hostId}\0${pathKey}`
    if (repoKeys.has(key)) {
      return
    }
    repoKeys.add(key)
    candidates.push({
      tab: { kind: 'repo', repoId: repo.id },
      hostId,
      path: repo.path,
      pathKey,
      order: index
    })
  })
  for (const group of args.projectGroups) {
    if (!group.parentPath) {
      continue
    }
    const hostId = getRepoExecutionHostId(group)
    const pathKey = normalizeRuntimePathForComparison(group.parentPath)
    const key = `${hostId}\0${pathKey}`
    // A repo already registered at the root is that workspace; no folder repo is added.
    if (repoKeys.has(key)) {
      continue
    }
    repoKeys.add(key)
    const firstMember = args.repos.findIndex(
      (repo) =>
        repo.projectGroupId === group.id ||
        (getRepoExecutionHostId(repo) === hostId &&
          isPathInsideOrEqual(group.parentPath!, repo.path))
    )
    candidates.push({
      tab: {
        kind: 'group-root',
        groupId: group.id,
        path: group.parentPath,
        name: group.name,
        hostId,
        connectionId: group.connectionId ?? null
      },
      hostId,
      path: group.parentPath,
      pathKey,
      order: firstMember === -1 ? args.repos.length : firstMember - 0.5
    })
  }
  return candidates
    .filter((candidate) => !candidates.some((root) => isStrictlyInside(root, candidate)))
    .sort((a, b) => a.order - b.order)
    .map((candidate) => candidate.tab)
}

type GroupRootTab = Extract<WorkspaceTabsMigrationTab, { kind: 'group-root' }>

/**
 * D16's no-loss loop: plan, resolve each group root to a Repo (`null` = cannot be had), and replan without the
 * groups that failed so their member repos become tabs. Outcomes are keyed by host and group, since mirrored hosts
 * can share group ids. Returns the tab repo ids in plan order.
 */
export async function resolveWorkspaceTabsMigration(args: {
  repos: readonly MigrationRepo[]
  projectGroups: readonly MigrationGroup[]
  resolveGroupRoot: (tab: GroupRootTab) => Promise<string | null>
}): Promise<string[]> {
  const groupKey = (group: { groupId: string; hostId: string }) =>
    `${group.hostId}\0${group.groupId}`
  const outcomes = new Map<string, string | null>()
  let plan: WorkspaceTabsMigrationTab[] = []
  for (let round = 0; round <= args.projectGroups.length; round += 1) {
    plan = planWorkspaceTabsMigration({
      repos: args.repos,
      projectGroups: args.projectGroups.filter(
        (group) =>
          outcomes.get(groupKey({ groupId: group.id, hostId: getRepoExecutionHostId(group) })) !==
          null
      )
    })
    let failed = false
    for (const tab of plan) {
      if (tab.kind === 'group-root' && !outcomes.has(groupKey(tab))) {
        const repoId = await args.resolveGroupRoot(tab)
        outcomes.set(groupKey(tab), repoId)
        failed ||= repoId === null
      }
    }
    if (!failed) {
      break
    }
  }
  return plan.flatMap((tab) =>
    tab.kind === 'repo' ? [tab.repoId] : (outcomes.get(groupKey(tab)) ?? [])
  )
}
