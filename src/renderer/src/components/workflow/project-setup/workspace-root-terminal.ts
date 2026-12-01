import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { selectWorkspaceReposForWorktree } from '../menu/workspace-child-repos'
import { openWorkspaceTerminal } from '../menu/workspace-root-launch'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'

/**
 * Open terminal at root (3.1 install guide, 3.9 failed rows): a terminal in the root checkout on its host, through
 * the workspace menu's own path (D2), so sign-in or environment fixes happen where Apply runs.
 */
export function openTerminalAtWorkspaceRoot(
  root: WorkflowWorkspaceRoot,
  fromWorktreeId: string
): void {
  const target = selectWorkspaceReposForWorktree(
    useAppStore.getState(),
    root.rootWorktreeId,
    root.executionHostId
  )
  if (!target) {
    toast.error(
      translate(
        'workflow.workspaceRepos.terminalFailed',
        'Could not open a terminal in {{name}}.',
        {
          name: root.name
        }
      )
    )
    return
  }
  openWorkspaceTerminal(target, fromWorktreeId)
}
