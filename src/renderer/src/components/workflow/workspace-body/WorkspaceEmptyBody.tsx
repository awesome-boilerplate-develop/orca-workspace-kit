import { useEffect } from 'react'
import { useAppStore } from '@/store'
import {
  selectActiveWorkspaceTabRepoId,
  selectLoadedWorkspaceTabRepoIds
} from '../workspace-tabs/workspace-tab-membership'
import { NoWorkspacesState } from './NoWorkspacesState'
import { EmptyWorkspaceState } from './EmptyWorkspaceState'

/**
 * The framed body when no checkout is shown. Closing a workspace's last tab deselects the checkout but keeps its repo
 * selected, so the tab stays active and this shows that workspace (State B); with no tabs at all, State A.
 */
export function WorkspaceEmptyBody(): React.JSX.Element {
  const activeKey = useAppStore(selectActiveWorkspaceTabRepoId)
  const firstTab = useAppStore((s) => selectLoadedWorkspaceTabRepoIds(s)[0] ?? null)
  // Tabs but none selected (the selected repo was removed, or belongs to no tab): select the first one, without
  // activating a checkout, so the body always belongs to a tab. A startup fallback must not wake sessions.
  useEffect(() => {
    if (!activeKey && firstTab) {
      useAppStore.getState().setActiveRepo(firstTab)
    }
  }, [activeKey, firstTab])
  const workspaceKey = activeKey ?? firstTab
  return workspaceKey ? (
    <EmptyWorkspaceState key={workspaceKey} workspaceKey={workspaceKey} />
  ) : (
    <NoWorkspacesState />
  )
}
