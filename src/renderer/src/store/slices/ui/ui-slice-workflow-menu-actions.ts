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
      })
  }
}
