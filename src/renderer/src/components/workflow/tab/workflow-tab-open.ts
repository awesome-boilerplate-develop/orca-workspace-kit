import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import { openWorkspaceEditorItem } from '@/store/slices/editor/tabs/workspace-editor-item'
import { activateAndRevealWorkspaceWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import {
  workflowTabExecutionHostId,
  workflowTabFileId
} from '../../../../../shared/workflow/workflow-tab-id'
import type { WorkflowMenuItemId } from '../menu/workflow-menu-catalog'
import { workflowMenuItemLabels } from '../menu/workflow-menu-labels'
import {
  selectWorkflowWorkspaceRoot,
  workflowWorkspaceKeyForWorktree,
  type WorkflowWorkspaceRoot
} from '../menu/active-workflow-workspace'
import {
  isRootActive,
  probeWorkflowTabSupport,
  rootOwnerStamp
} from '../workspace-kit/workspace-root-scope'
import { revealPersonalDocsWhenPresent } from '../workspace-kit/workspace-root-actions'
import { captureWorkspaceSelection } from '../workspace-tabs/workspace-selection-intent'

/** Keeps the tab title equal to the shown item; the title lives on the view's relativePath. */
export function syncWorkflowTabLabel(fileId: string, label: string): void {
  const state = useAppStore.getState()
  if (state.openFiles.some((file) => file.id === fileId && file.relativePath !== label)) {
    useAppStore.setState((s) => ({
      openFiles: s.openFiles.map((file) =>
        file.id === fileId ? { ...file, relativePath: label } : file
      )
    }))
  }
  for (const tabs of Object.values(state.unifiedTabsByWorktree ?? {})) {
    for (const tab of tabs) {
      if (tab.contentType === 'workflow' && tab.entityId === fileId && tab.label !== label) {
        state.setTabLabel(tab.id, label)
      }
    }
  }
}

/** The tab sits where the user is when that is inside the workspace on the root's host, else in the root checkout. */
function hostWorktreeId(root: WorkflowWorkspaceRoot, atRoot: boolean): string {
  const state = useAppStore.getState()
  const active = state.activeWorktreeId
  return !atRoot &&
    active &&
    workflowWorkspaceKeyForWorktree(state, active, state.activeWorkspaceExecutionHostId) ===
      root.key &&
    (state.activeWorkspaceExecutionHostId ?? root.executionHostId) === root.executionHostId
    ? active
    : root.rootWorktreeId
}

/** The host a workflow file's tab shows, from its tab stamp. */
function workflowFileHost(fileId: string, worktreeId: string): ExecutionHostId | null {
  const tab = useAppStore
    .getState()
    .unifiedTabsByWorktree[worktreeId]?.find((entry) => entry.entityId === fileId)
  return workflowTabExecutionHostId(tab ?? { entityId: fileId })
}

/** Whether the checkout shows the workflow file as a tab now. */
function workflowTabPlaced(worktreeId: string, fileId: string): boolean {
  const state = useAppStore.getState()
  return (
    state.openFiles.some((file) => file.id === fileId) &&
    (state.unifiedTabsByWorktree[worktreeId] ?? []).some((tab) => tab.entityId === fileId)
  )
}

/**
 * An activation that counted on the workflow tab as its surface, when that tab did not open: a checkout still shown
 * with no tabs gets Orca's ordinary seeding instead of staying empty.
 */
export function seedWhenWorkflowSurfaceMissing(
  worktreeId: string,
  executionHostId: ExecutionHostId | undefined
): void {
  const state = useAppStore.getState()
  if (
    state.activeWorktreeId !== worktreeId ||
    (state.unifiedTabsByWorktree[worktreeId]?.length ?? 0) > 0
  ) {
    return
  }
  activateAndRevealWorkspaceWithOutcome(worktreeId, executionHostId ? { executionHostId } : {})
}

/** Opens or focuses the workspace's single workflow tab; false when activation was refused or the tab is not shown. */
function openWorkflowTab(root: WorkflowWorkspaceRoot, label: string, atRoot: boolean): boolean {
  const worktreeId = hostWorktreeId(root, atRoot)
  const placed =
    worktreeId === root.rootWorktreeId
      ? isRootActive(root)
      : useAppStore.getState().activeWorktreeId === worktreeId
  if (!placed) {
    // The workflow tab is the checkout's surface: an empty one gets no Terminal 1 seeded beside it.
    const outcome = activateAndRevealWorkspaceWithOutcome(worktreeId, {
      executionHostId: root.executionHostId,
      providesInitialSurface: true
    })
    if ('refused' in outcome) {
      return false
    }
  }
  const id = workflowTabFileId(worktreeId)
  const state = useAppStore.getState()
  // One per workspace: every other workflow view of it goes, and so does this bucket's when another host owns it.
  for (const file of state.openFiles) {
    if (
      file.mode === 'workflow' &&
      workflowWorkspaceKeyForWorktree(
        state,
        file.worktreeId,
        workflowFileHost(file.id, file.worktreeId)
      ) === root.key &&
      (file.id !== id ||
        (workflowFileHost(file.id, file.worktreeId) ?? root.executionHostId) !==
          root.executionHostId)
    ) {
      state.closeFile(file.id)
    }
  }
  if (useAppStore.getState().openFiles.some((file) => file.id === id)) {
    syncWorkflowTabLabel(id, label)
    openWorkspaceEditorItem(useAppStore.getState(), id, worktreeId, label, 'workflow')
  } else {
    useAppStore.getState().openFile(
      {
        filePath: id,
        relativePath: label,
        worktreeId,
        language: 'plaintext',
        mode: 'workflow',
        // Stamps the tab with the root's host; the id itself names none.
        ...rootOwnerStamp(root)
      },
      { reopenId: id, preview: false }
    )
  }
  if (workflowTabPlaced(worktreeId, id)) {
    return true
  }
  if (!placed) {
    seedWhenWorkflowSurfaceMissing(worktreeId, root.executionHostId)
  }
  return false
}

let latestRequest = 0

/**
 * A click is current while it is the newest one and the user still sits where they clicked: the same checkout and
 * host, and the same selected workspace tab (from an empty workspace body, switching tabs changes only that).
 */
function captureIntent(): () => boolean {
  const request = ++latestRequest
  const selection = captureWorkspaceSelection()
  return () => request === latestRequest && selection()
}

function notifyHostUnavailable(retry: () => void): void {
  toast.error(
    translate(
      'workflow.tab.hostUnavailable',
      'Aurox could not reach this workspace’s host to open the workflow screen.'
    ),
    { action: { label: translate('workflow.workspace.retry', 'Retry'), onClick: retry } }
  )
}

/**
 * A menu choice: show it in the workspace's workflow tab, then remember it; Project Docs also reveals the folder.
 * `executionHostId` pins the host of a screen already showing one. Resolves whether the tab is shown; never rejects.
 */
export async function selectWorkflowItem(
  workspaceKey: string,
  itemId: WorkflowMenuItemId,
  executionHostId?: ExecutionHostId
): Promise<boolean> {
  const retry = () => void selectWorkflowItem(workspaceKey, itemId, executionHostId)
  try {
    const isCurrent = captureIntent()
    const root = selectWorkflowWorkspaceRoot(useAppStore.getState(), workspaceKey, executionHostId)
    if (!root) {
      return false
    }
    const support = await probeWorkflowTabSupport(root)
    // The user moved on while the host answered: this click no longer decides anything.
    if (!isCurrent()) {
      return false
    }
    if (support !== 'supported') {
      if (support === 'unavailable') {
        notifyHostUnavailable(retry)
      } else {
        toast.error(
          translate(
            'workflow.tab.hostTooOld',
            'Aurox on this workspace’s host cannot show workflow screens. Update Aurox there, or check the connection.'
          )
        )
      }
      return false
    }
    // Project Docs reveals at the root, and Project Setup's chat runs there (Step 6B), so both open at the root.
    if (
      !openWorkflowTab(
        root,
        workflowMenuItemLabels(translate)[itemId],
        itemId === 'project-docs' || itemId === 'project-setup'
      )
    ) {
      return false
    }
    useAppStore.getState().setWorkflowMenuSelection(workspaceKey, itemId)
    if (itemId === 'project-docs') {
      await revealPersonalDocsWhenPresent(root, captureIntent())
    }
    return true
  } catch {
    notifyHostUnavailable(retry)
    return false
  }
}
