import {
  activeWorkspaceRowFilterKeys,
  NO_WORKSPACE_ROW_FILTERS,
  type WorkspaceRowFilters
} from '../../../../../../shared/workspace-view/workspace-row-filters'
import { resolveVisibleWorkspaceHostIds } from '../../../../../../shared/workspace-view/workspace-host-visibility'
import type { AppState } from '../../../../store/types'
import {
  selectWorkspaceTabListScope,
  type WorkspaceTabListScope
} from '../listing/workspace-tab-list-scope'
import type {
  ExecutionHostId,
  ExecutionHostScope
} from '../../../../../../shared/execution-host/execution-host'

export type SidebarFilterState = {
  showSleepingWorkspaces: boolean
  filterRepoIds: readonly string[]
  hideDefaultBranchWorkspace: boolean
  hideAutomationGeneratedWorkspaces: boolean
  hideCliCreatedWorkspaces: boolean
  hideDetachedHeadWorkspaces: boolean
  hideWorkspacesFromOtherDevices: boolean
  /** Keeps each project's main workspace out of the "Hide sleeping" sweep; absent means on. */
  alwaysShowDefaultBranchWorkspace?: boolean
  visibleWorkspaceHostIds?: readonly ExecutionHostId[] | null
  workspaceHostScope?: ExecutionHostScope
  /** The workspace tab's host when its repo ids repeat on another host (workspace-tab-list-scope.ts). */
  scopeHostId?: ExecutionHostId
}

export function sidebarWorkspaceRowFilters(state: SidebarFilterState): WorkspaceRowFilters {
  return {
    hideSleepingWorkspaces: !state.showSleepingWorkspaces,
    alwaysShowDefaultBranchWorkspace: state.alwaysShowDefaultBranchWorkspace,
    hideDefaultBranchWorkspace: state.hideDefaultBranchWorkspace,
    hideAutomationGeneratedWorkspaces: state.hideAutomationGeneratedWorkspaces,
    hideCliCreatedWorkspaces: state.hideCliCreatedWorkspaces,
    hideDetachedHeadWorkspaces: state.hideDetachedHeadWorkspaces,
    hideWorkspacesFromOtherDevices: state.hideWorkspacesFromOtherDevices,
    filterRepoIds: state.filterRepoIds,
    visibleHostIds: scopeVisibleHostIds(
      resolveVisibleWorkspaceHostIds(state.visibleWorkspaceHostIds, state.workspaceHostScope),
      state.scopeHostId
    )
  }
}

function scopeVisibleHostIds(
  visibleHostIds: ExecutionHostId[] | null,
  scopeHostId: ExecutionHostId | undefined
): ExecutionHostId[] | null {
  if (!scopeHostId) {
    return visibleHostIds
  }
  return !visibleHostIds || visibleHostIds.includes(scopeHostId) ? [scopeHostId] : []
}

type StoredSidebarFilterState = Pick<AppState, Exclude<keyof SidebarFilterState, 'scopeHostId'>>
export type SidebarListFilterState = StoredSidebarFilterState & {
  scopeHostId?: ExecutionHostId
  /** The workspace tab's one project (workspace-tab-list-scope.ts). */
  projectRepoIds?: readonly string[]
}

const NO_FILTER_REPO_IDS: readonly string[] = []
let cachedSidebarFilterState: StoredSidebarFilterState | undefined

/** The repo filter the user's options apply: ignored (never cleared) while a workspace tab scopes the list. */
function userFilterRepoIds(state: AppState): readonly string[] {
  return selectWorkspaceTabListScope(state) ? NO_FILTER_REPO_IDS : state.filterRepoIds
}

/** The user's sidebar filters, referentially stable while unchanged; badges, Clear filters and reveal read these. */
export function selectSidebarFilterState(state: AppState): StoredSidebarFilterState {
  const filterRepoIds = userFilterRepoIds(state)
  if (
    cachedSidebarFilterState &&
    cachedSidebarFilterState.showSleepingWorkspaces === state.showSleepingWorkspaces &&
    cachedSidebarFilterState.filterRepoIds === filterRepoIds &&
    cachedSidebarFilterState.hideDefaultBranchWorkspace === state.hideDefaultBranchWorkspace &&
    cachedSidebarFilterState.hideAutomationGeneratedWorkspaces ===
      state.hideAutomationGeneratedWorkspaces &&
    cachedSidebarFilterState.hideCliCreatedWorkspaces === state.hideCliCreatedWorkspaces &&
    cachedSidebarFilterState.hideDetachedHeadWorkspaces === state.hideDetachedHeadWorkspaces &&
    cachedSidebarFilterState.hideWorkspacesFromOtherDevices ===
      state.hideWorkspacesFromOtherDevices &&
    cachedSidebarFilterState.alwaysShowDefaultBranchWorkspace ===
      state.alwaysShowDefaultBranchWorkspace &&
    cachedSidebarFilterState.visibleWorkspaceHostIds === state.visibleWorkspaceHostIds &&
    cachedSidebarFilterState.workspaceHostScope === state.workspaceHostScope
  ) {
    return cachedSidebarFilterState
  }
  cachedSidebarFilterState = {
    showSleepingWorkspaces: state.showSleepingWorkspaces,
    filterRepoIds,
    hideDefaultBranchWorkspace: state.hideDefaultBranchWorkspace,
    hideAutomationGeneratedWorkspaces: state.hideAutomationGeneratedWorkspaces,
    hideCliCreatedWorkspaces: state.hideCliCreatedWorkspaces,
    hideDetachedHeadWorkspaces: state.hideDetachedHeadWorkspaces,
    hideWorkspacesFromOtherDevices: state.hideWorkspacesFromOtherDevices,
    alwaysShowDefaultBranchWorkspace: state.alwaysShowDefaultBranchWorkspace,
    visibleWorkspaceHostIds: state.visibleWorkspaceHostIds,
    workspaceHostScope: state.workspaceHostScope
  }
  return cachedSidebarFilterState
}

let cachedListFilterState:
  | { base: StoredSidebarFilterState; scope: WorkspaceTabListScope; value: SidebarListFilterState }
  | undefined

/** The filters the list renders with: the user's, narrowed to the active workspace tab's repos and host. */
export function selectSidebarListFilterState(state: AppState): SidebarListFilterState {
  const base = selectSidebarFilterState(state)
  const scope = selectWorkspaceTabListScope(state)
  if (!scope) {
    return base
  }
  if (cachedListFilterState?.base !== base || cachedListFilterState.scope !== scope) {
    cachedListFilterState = {
      base,
      scope,
      value: {
        ...base,
        filterRepoIds: scope.filterRepoIds,
        projectRepoIds: scope.projectRepoIds,
        scopeHostId: scope.hostId
      }
    }
  }
  return cachedListFilterState.value
}

export function sidebarHasActiveFilters(state: SidebarFilterState): boolean {
  return activeWorkspaceRowFilterKeys(sidebarWorkspaceRowFilters(state)).length > 0
}

export type SidebarFilterSetters = Pick<
  AppState,
  | 'setShowSleepingWorkspaces'
  | 'setAlwaysShowDefaultBranchWorkspace'
  | 'setHideDefaultBranchWorkspace'
  | 'setHideAutomationGeneratedWorkspaces'
  | 'setHideCliCreatedWorkspaces'
  | 'setHideDetachedHeadWorkspaces'
  | 'setHideWorkspacesFromOtherDevices'
  | 'setFilterRepoIds'
  | 'setVisibleWorkspaceHostIds'
>

/** How each shared filter returns to its default; a new filter fails to compile until listed. */
const RESET_SIDEBAR_FILTER: Record<
  keyof WorkspaceRowFilters,
  (store: SidebarFilterSetters) => void
> = {
  hideSleepingWorkspaces: (store) =>
    store.setShowSleepingWorkspaces(!NO_WORKSPACE_ROW_FILTERS.hideSleepingWorkspaces),
  alwaysShowDefaultBranchWorkspace: (store) =>
    store.setAlwaysShowDefaultBranchWorkspace(
      NO_WORKSPACE_ROW_FILTERS.alwaysShowDefaultBranchWorkspace !== false
    ),
  hideDefaultBranchWorkspace: (store) =>
    store.setHideDefaultBranchWorkspace(NO_WORKSPACE_ROW_FILTERS.hideDefaultBranchWorkspace),
  hideAutomationGeneratedWorkspaces: (store) =>
    store.setHideAutomationGeneratedWorkspaces(
      NO_WORKSPACE_ROW_FILTERS.hideAutomationGeneratedWorkspaces
    ),
  hideCliCreatedWorkspaces: (store) =>
    store.setHideCliCreatedWorkspaces(NO_WORKSPACE_ROW_FILTERS.hideCliCreatedWorkspaces),
  hideDetachedHeadWorkspaces: (store) =>
    store.setHideDetachedHeadWorkspaces(NO_WORKSPACE_ROW_FILTERS.hideDetachedHeadWorkspaces),
  hideWorkspacesFromOtherDevices: (store) =>
    store.setHideWorkspacesFromOtherDevices(
      NO_WORKSPACE_ROW_FILTERS.hideWorkspacesFromOtherDevices
    ),
  filterRepoIds: (store) => store.setFilterRepoIds([...NO_WORKSPACE_ROW_FILTERS.filterRepoIds]),
  visibleHostIds: (store) => store.setVisibleWorkspaceHostIds(null)
}

/** Reset only active filters so an unfiltered click performs no writes. */
export function clearSidebarFilters(state: SidebarFilterState, store: SidebarFilterSetters): void {
  for (const key of activeWorkspaceRowFilterKeys(sidebarWorkspaceRowFilters(state))) {
    RESET_SIDEBAR_FILTER[key](store)
  }
}
