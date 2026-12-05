import type React from 'react'
import { useCallback, useEffect } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { workflowTabExecutionHostId } from '../../../../../shared/workflow/workflow-tab-id'
import { resolveWorkflowMenuItemId, type WorkflowMenuItemId } from '../menu/workflow-menu-catalog'
import { workflowMenuItemLabels } from '../menu/workflow-menu-labels'
import {
  selectWorkflowWorkspaceRoot,
  workflowWorkspaceKeyForWorktree
} from '../menu/active-workflow-workspace'
import { WorkspaceBoardPage } from '../board/WorkspaceBoardPage'
import { WorkflowOverview } from '../overview/WorkflowOverview'
import { ProjectDocsPage } from '../project-docs/ProjectDocsPage'
import { ProjectSetupPage } from '../project-setup/ProjectSetupPage'
import { SetupRightPanelGuard } from '../project-setup/SetupRightPanelGuard'
import {
  useWorkspaceKitSnapshot,
  useWorkspaceSetupState
} from '../workspace-kit/use-workspace-kit-snapshot'
import { WorkflowPage } from './WorkflowPage'
import { selectWorkflowItem, syncWorkflowTabLabel } from './workflow-tab-open'
import type { WorkflowWorkspaceView } from './workflow-workspace-view'

/** The workflow tab's body: the screen of the menu item its workspace has selected. */
export function WorkflowTabContent({
  fileId,
  worktreeId
}: {
  fileId: string
  worktreeId: string
}): React.JSX.Element {
  const t = useTranslate()
  // The tab's stamped owner is its host (translated at the pairing boundary); an unstamped tab follows the selected twin.
  const executionHostId =
    useAppStore((s) =>
      workflowTabExecutionHostId(
        s.unifiedTabsByWorktree[worktreeId]?.find((tab) => tab.entityId === fileId) ?? {
          entityId: fileId
        }
      )
    ) ?? undefined
  // The stamped host picks the twin first, so the owner tab is resolved on the host this tab shows.
  const workspaceKey = useAppStore((s) =>
    workflowWorkspaceKeyForWorktree(s, worktreeId, executionHostId)
  )
  const root = useAppStore(
    useShallow((s) => selectWorkflowWorkspaceRoot(s, workspaceKey, executionHostId))
  )
  const sessionReady = useAppStore((s) => s.workspaceSessionReady)
  const storedItemId = useAppStore((s) => s.workflowMenuByWorkspace[workspaceKey])
  // Board resolves even after a Disconnect: the screen then shows its no-board state.
  const itemId = resolveWorkflowMenuItemId(storedItemId, undefined, { boardConnected: true })
  const label = workflowMenuItemLabels(t)[itemId]
  useEffect(() => {
    syncWorkflowTabLabel(fileId, label)
  }, [fileId, label])

  const { snapshot, reloading, reload } = useWorkspaceKitSnapshot(root)
  const setupState = useWorkspaceSetupState(workspaceKey, snapshot, reload)
  const showItem = useCallback(
    (next: WorkflowMenuItemId) => void selectWorkflowItem(workspaceKey, next, executionHostId),
    [executionHostId, workspaceKey]
  )
  if (!root) {
    return (
      <WorkflowPage
        testId="unavailable"
        title={label}
        subtitle={
          sessionReady
            ? t(
                'workflow.tab.noWorkspace',
                'This tab belongs to a workspace Aurox no longer lists.'
              )
            : undefined
        }
      />
    )
  }
  const view: WorkflowWorkspaceView = {
    tabWorktreeId: worktreeId,
    root,
    snapshot,
    reloading,
    setupState,
    reload,
    showItem
  }
  if (itemId === 'project-setup') {
    return (
      <SetupRightPanelGuard>
        <ProjectSetupPage key={`${root.executionHostId}\0${workspaceKey}`} view={view} />
      </SetupRightPanelGuard>
    )
  }
  if (itemId === 'board') {
    return <WorkspaceBoardPage view={view} />
  }
  if (itemId === 'project-docs') {
    return <ProjectDocsPage view={view} />
  }
  return <WorkflowOverview view={view} />
}
