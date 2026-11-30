import type { WorkspaceSetupState } from '../../../../../shared/workflow/workspace-setup-state'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'
import type { WorkflowMenuItemId } from '../menu/workflow-menu-catalog'
import type { WorkspaceKitSnapshot } from '../workspace-kit/workspace-kit-snapshot'

/** Everything a workflow screen needs about the workspace its tab belongs to. */
export type WorkflowWorkspaceView = {
  /** The worktree whose tab group shows this tab; files and root actions use `root` instead. */
  tabWorktreeId: string
  root: WorkflowWorkspaceRoot
  /** Null while the first read of the workspace files runs. */
  snapshot: WorkspaceKitSnapshot | null
  reloading: boolean
  setupState: WorkspaceSetupState
  reload: () => void
  /** Shows another menu item in this tab, as the sidebar menu does. */
  showItem: (itemId: WorkflowMenuItemId) => void
}
