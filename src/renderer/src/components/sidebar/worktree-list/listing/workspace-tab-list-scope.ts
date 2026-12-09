import { useMemo } from 'react'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import { workspaceMemberRepos } from '@/components/workflow/menu/active-workflow-workspace'
import { selectActiveWorkspaceTabRepoId } from '@/components/workflow/workspace-tabs/workspace-tab-membership'

/**
 * The worktree list of the active workspace tab (sidebar spec S7): the tab's root repo as one Orca project, on its host.
 * Not a filter: the saved repo filter is ignored while a tab is active and never written, and Clear filters skips it.
 */
export type WorkspaceTabListScope = {
  tabRepoId: string
  /** Member repo ids, plus a sentinel so hiding every member never widens the list to all projects.
   *  Child repos pass only so their lineage children can nest under a root card (projectRepoIds). */
  filterRepoIds: readonly string[]
  /** The one project the list shows; other member repos' rows list only as lineage children of its rows. */
  projectRepoIds: readonly string[]
  /** Set only when a member repo id also lives on another host, so the list never mixes host twins. */
  hostId: ExecutionHostId | undefined
  /** Project groups holding the root repo, with their ancestors; other groups would render as empty headers. */
  projectGroupIds: ReadonlySet<string>
}

// Never a repo id: repo ids are paths or uuids, not NUL-prefixed.
const NO_LISTED_REPO_ID = '\0workspace-tab-scope'

type ScopeState = Pick<
  AppState,
  | 'repos'
  | 'workflowWorkspaceRepoIds'
  | 'projectGroups'
  | 'activeWorktreeId'
  | 'activeRepoId'
  | 'activeWorkspaceExecutionHostId'
  | 'missingWorkspaceTabRepoId'
>

let cachedInputs: unknown[] | null = null
let cachedScope: WorkspaceTabListScope | null = null

function hasHostTwin(repos: readonly Repo[], members: readonly Repo[]): boolean {
  const memberIds = new Set(members.map((repo) => repo.id))
  const hostsById = new Map<string, ExecutionHostId>()
  for (const repo of repos) {
    if (!memberIds.has(repo.id)) {
      continue
    }
    const host = getRepoExecutionHostId(repo)
    const seen = hostsById.get(repo.id)
    if (seen !== undefined && seen !== host) {
      return true
    }
    hostsById.set(repo.id, host)
  }
  return false
}

function memberProjectGroupIds(
  members: readonly Repo[],
  projectGroups: readonly ProjectGroup[]
): Set<string> {
  const byId = new Map(projectGroups.map((group) => [group.id, group]))
  const ids = new Set<string>()
  for (const repo of members) {
    let groupId = repo.projectGroupId ?? null
    while (groupId && !ids.has(groupId)) {
      ids.add(groupId)
      groupId = byId.get(groupId)?.parentGroupId ?? null
    }
  }
  return ids
}

/** Null when no workspace tab is active: then nothing is scoped (and the sidebar shows no list). */
export function selectWorkspaceTabListScope(state: ScopeState): WorkspaceTabListScope | null {
  const tabRepoId = selectActiveWorkspaceTabRepoId(state)
  const tabHost = state.activeWorktreeId ? state.activeWorkspaceExecutionHostId : null
  const inputs = [
    tabRepoId,
    tabHost,
    state.repos,
    state.workflowWorkspaceRepoIds,
    state.projectGroups
  ]
  if (cachedInputs && inputs.every((input, index) => input === cachedInputs?.[index])) {
    return cachedScope
  }
  cachedInputs = inputs
  if (tabRepoId === null) {
    cachedScope = null
    return null
  }
  const members = workspaceMemberRepos(state, tabRepoId, tabHost)
  const root = members.find((repo) => repo.id === tabRepoId)
  cachedScope = {
    tabRepoId,
    filterRepoIds: [...members.map((repo) => repo.id), NO_LISTED_REPO_ID],
    projectRepoIds: [tabRepoId],
    hostId: root && hasHostTwin(state.repos, members) ? getRepoExecutionHostId(root) : undefined,
    projectGroupIds: memberProjectGroupIds(root ? [root] : [], state.projectGroups ?? [])
  }
  return cachedScope
}

/** The list shows one project, so it never groups (spec S7); the saved grouping stays for Orca's other views. */
export function selectSidebarListGroupBy(
  state: ScopeState & Pick<AppState, 'groupBy'>
): AppState['groupBy'] {
  return selectWorkspaceTabListScope(state) ? 'none' : state.groupBy
}

/** The project groups the scoped list may render; unscoped, all of them. */
export function projectGroupsInListScope<T extends Pick<ProjectGroup, 'id'>>(
  scope: WorkspaceTabListScope | null,
  projectGroups: readonly T[]
): readonly T[] {
  return scope
    ? projectGroups.filter((group) => scope.projectGroupIds.has(group.id))
    : projectGroups
}

const NO_FOLDER_WORKSPACES: readonly never[] = []

/** Legacy `folder:` workspaces belong to no workspace tab, so a scoped list shows none. */
export function folderWorkspacesInListScope<T>(
  scope: WorkspaceTabListScope | null,
  folderWorkspaces: readonly T[]
): readonly T[] {
  return scope ? NO_FOLDER_WORKSPACES : folderWorkspaces
}

/** The catalog the scoped list plans rows from: only the tab's project groups, no legacy folder workspaces. */
export function useWorkspaceTabListCatalog<G extends Pick<ProjectGroup, 'id'>, F>(
  projectGroups: readonly G[],
  folderWorkspaces: readonly F[]
): { projectGroups: readonly G[]; folderWorkspaces: readonly F[] } {
  const scope = useAppStore(selectWorkspaceTabListScope)
  return useMemo(
    () => ({
      projectGroups: projectGroupsInListScope(scope, projectGroups),
      folderWorkspaces: folderWorkspacesInListScope(scope, folderWorkspaces)
    }),
    [scope, projectGroups, folderWorkspaces]
  )
}
