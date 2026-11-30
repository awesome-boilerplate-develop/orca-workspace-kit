import type { PersistedUIState } from '../../../../../shared/orca-profiles/persisted-ui-state-types'
import { normalizeWorkflowMenuByWorkspace } from '../../../../../shared/workflow/workflow-menu-by-workspace'
import type { UISlice, UISliceSet } from './ui-slice-contract'

export function hydrateWorkflowMenuState(
  ui: PersistedUIState
): Pick<UISlice, 'workflowMenuByWorkspace'> {
  return { workflowMenuByWorkspace: normalizeWorkflowMenuByWorkspace(ui.workflowMenuByWorkspace) }
}

/** Drops removed workspaces' menu choices and persists the rest; empty when nothing was dropped. */
export function omitWorkflowMenuForWorkspaces(
  state: Pick<UISlice, 'workflowMenuByWorkspace'>,
  removedWorkspaceKeys: readonly string[]
): Partial<Pick<UISlice, 'workflowMenuByWorkspace'>> {
  const removed = removedWorkspaceKeys.filter((key) => key in state.workflowMenuByWorkspace)
  if (removed.length === 0) {
    return {}
  }
  const workflowMenuByWorkspace = { ...state.workflowMenuByWorkspace }
  for (const key of removed) {
    delete workflowMenuByWorkspace[key]
  }
  window.api.ui.set({ workflowMenuByWorkspace }).catch(console.error)
  return { workflowMenuByWorkspace }
}

/** Drops removed workspaces' unfinished-setup progress; it is transient, so nothing is persisted. */
function omitSetupProgressForWorkspaces(
  state: Pick<UISlice, 'workspaceSetupProgressByWorkspace'>,
  removedWorkspaceKeys: readonly string[]
): Partial<Pick<UISlice, 'workspaceSetupProgressByWorkspace'>> {
  const removed = removedWorkspaceKeys.filter(
    (key) => key in state.workspaceSetupProgressByWorkspace
  )
  if (removed.length === 0) {
    return {}
  }
  const workspaceSetupProgressByWorkspace = { ...state.workspaceSetupProgressByWorkspace }
  for (const key of removed) {
    delete workspaceSetupProgressByWorkspace[key]
  }
  return { workspaceSetupProgressByWorkspace }
}

/** Everything the workflow keeps per workspace, dropped when the workspace's repo is removed. */
export function omitWorkflowStateForWorkspaces(
  state: Pick<UISlice, 'workflowMenuByWorkspace' | 'workspaceSetupProgressByWorkspace'>,
  removedWorkspaceKeys: readonly string[]
): Partial<Pick<UISlice, 'workflowMenuByWorkspace' | 'workspaceSetupProgressByWorkspace'>> {
  return {
    ...omitWorkflowMenuForWorkspaces(state, removedWorkspaceKeys),
    ...omitSetupProgressForWorkspaces(state, removedWorkspaceKeys)
  }
}

export function createUiWorkflowMenuActions(set: UISliceSet): Partial<UISlice> {
  return {
    workflowMenuByWorkspace: {},
    setWorkflowMenuSelection: (workspaceKey, itemId) =>
      set((s) => {
        if (s.workflowMenuByWorkspace[workspaceKey] === itemId) {
          return s
        }
        const workflowMenuByWorkspace = { ...s.workflowMenuByWorkspace, [workspaceKey]: itemId }
        window.api.ui.set({ workflowMenuByWorkspace }).catch(console.error)
        return { workflowMenuByWorkspace }
      }),
    workspaceSetupProgressByWorkspace: {},
    setWorkspaceSetupProgress: (workspaceKey, progress) =>
      set((s) => {
        const workspaceSetupProgressByWorkspace = { ...s.workspaceSetupProgressByWorkspace }
        if (progress) {
          workspaceSetupProgressByWorkspace[workspaceKey] = progress
        } else if (workspaceKey in workspaceSetupProgressByWorkspace) {
          delete workspaceSetupProgressByWorkspace[workspaceKey]
        } else {
          return s
        }
        return { workspaceSetupProgressByWorkspace }
      })
  }
}
