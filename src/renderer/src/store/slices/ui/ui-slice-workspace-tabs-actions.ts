import type { PersistedUIState } from '../../../../../shared/orca-profiles/persisted-ui-state-types'
import { normalizeWorkflowIdList } from '../../../../../shared/workflow/workflow-id-list'
import type { UISlice, UISliceSet } from './ui-slice-contract'
import {
  omitWorkflowStateForWorkspaces,
  type WorkflowWorkspaceStateFields
} from './ui-slice-workflow-menu-actions'

type WorkspaceTabsState = Pick<UISlice, 'workflowWorkspaceRepoIds' | 'missingWorkspaceTabRepoId'>

/** Tabs the user opened or closed this session; a migration finishing later never re-adds or re-opens them. */
const userTouchedTabRepoIds = new Set<string>()

function persist(
  workflowWorkspaceRepoIds: readonly string[]
): Pick<UISlice, 'workflowWorkspaceRepoIds'> {
  window.api.ui
    .set({ workflowWorkspaceRepoIds: [...workflowWorkspaceRepoIds] })
    .catch(console.error)
  return { workflowWorkspaceRepoIds }
}

export function hydrateWorkspaceTabsState(
  ui: PersistedUIState
): Pick<
  UISlice,
  'workflowWorkspaceRepoIds' | 'workflowWorkspaceMigratedHostIds' | 'workflowEmptiedRepoIds'
> {
  // Null keeps "never saved" apart from "no tabs": only the former runs the D16 migration.
  return {
    workflowWorkspaceRepoIds: normalizeWorkflowIdList(ui.workflowWorkspaceRepoIds) ?? null,
    workflowWorkspaceMigratedHostIds:
      normalizeWorkflowIdList(ui.workflowWorkspaceMigratedHostIds) ?? null,
    workflowEmptiedRepoIds: normalizeWorkflowIdList(ui.workflowEmptiedRepoIds)?.slice(0, 1) ?? []
  }
}

/** Drops removed repos' tabs and persists the rest; empty when nothing was dropped. */
export function omitWorkspaceTabsForRepos(
  state: WorkspaceTabsState,
  removedRepoIds: readonly string[]
): Partial<WorkspaceTabsState> {
  const removed = new Set(removedRepoIds)
  const tabs = state.workflowWorkspaceRepoIds
  // A removed workspace can no longer show its Folder not found screen.
  const missing =
    state.missingWorkspaceTabRepoId && removed.has(state.missingWorkspaceTabRepoId)
      ? { missingWorkspaceTabRepoId: null }
      : {}
  if (!tabs?.some((repoId) => removed.has(repoId))) {
    return missing
  }
  return { ...persist(tabs.filter((repoId) => !removed.has(repoId))), ...missing }
}

/** A removed repo's workspace tab and menu choice, both keyed by the workspace's repo id. */
export function omitWorkflowUiForRepos(
  state: WorkspaceTabsState & Pick<UISlice, WorkflowWorkspaceStateFields>,
  removedRepoIds: readonly string[]
): Partial<WorkspaceTabsState & Pick<UISlice, WorkflowWorkspaceStateFields>> {
  return {
    ...omitWorkflowStateForWorkspaces(state, removedRepoIds),
    ...omitWorkspaceTabsForRepos(state, removedRepoIds)
  }
}

export function createUiWorkspaceTabsActions(set: UISliceSet): Partial<UISlice> {
  return {
    workflowWorkspaceRepoIds: null,
    workflowWorkspaceMigratedHostIds: null,
    workflowEmptiedRepoIds: [],
    setWorkflowEmptiedRepoId: (repoId) =>
      set((s) => {
        const workflowEmptiedRepoIds = repoId ? [repoId] : []
        if (s.workflowEmptiedRepoIds.join('\n') === workflowEmptiedRepoIds.join('\n')) {
          return s
        }
        window.api.ui.set({ workflowEmptiedRepoIds }).catch(console.error)
        return { workflowEmptiedRepoIds }
      }),
    missingWorkspaceTabRepoId: null,
    mergeMigratedWorkspaceTabs: (hostIds, repoIds) =>
      set((s) => {
        // Merge, never overwrite: tabs opened or closed meanwhile stay as the user left them.
        const tabs = s.workflowWorkspaceRepoIds ?? []
        const hosts = s.workflowWorkspaceMigratedHostIds ?? []
        const live = new Set(s.repos.map((repo) => repo.id))
        const workflowWorkspaceRepoIds = [
          ...tabs,
          ...repoIds.filter(
            (id, index) =>
              live.has(id) &&
              !tabs.includes(id) &&
              !userTouchedTabRepoIds.has(id) &&
              repoIds.indexOf(id) === index
          )
        ]
        const workflowWorkspaceMigratedHostIds = [
          ...hosts,
          ...hostIds.filter((id) => !hosts.includes(id))
        ]
        window.api.ui
          .set({ workflowWorkspaceRepoIds, workflowWorkspaceMigratedHostIds })
          .catch(console.error)
        return { workflowWorkspaceRepoIds, workflowWorkspaceMigratedHostIds }
      }),
    setWorkflowWorkspaceRepoIds: (repoIds) =>
      set(() => persist(normalizeWorkflowIdList(repoIds) ?? [])),
    addWorkflowWorkspaceTab: (repoId) =>
      set((s) => {
        userTouchedTabRepoIds.add(repoId)
        const tabs = s.workflowWorkspaceRepoIds ?? []
        return tabs.includes(repoId) ? s : persist([...tabs, repoId])
      }),
    removeWorkflowWorkspaceTab: (repoId) =>
      set((s) => {
        userTouchedTabRepoIds.add(repoId)
        const tabs = s.workflowWorkspaceRepoIds ?? []
        if (!tabs.includes(repoId)) {
          return s
        }
        return {
          ...persist(tabs.filter((id) => id !== repoId)),
          ...(s.missingWorkspaceTabRepoId === repoId ? { missingWorkspaceTabRepoId: null } : {})
        }
      }),
    moveWorkflowWorkspaceTab: (repoId, toIndex) =>
      set((s) => {
        const tabs = s.workflowWorkspaceRepoIds ?? []
        const from = tabs.indexOf(repoId)
        const to = Math.max(0, Math.min(tabs.length - 1, toIndex))
        if (from === -1 || from === to) {
          return s
        }
        const next = [...tabs]
        next.splice(from, 1)
        next.splice(to, 0, repoId)
        return persist(next)
      }),
    setMissingWorkspaceTabRepoId: (repoId) =>
      set((s) =>
        s.missingWorkspaceTabRepoId === repoId ? s : { missingWorkspaceTabRepoId: repoId }
      )
  }
}
