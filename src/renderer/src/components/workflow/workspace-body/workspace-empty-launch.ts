import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { resolveTerminalAgentTabShortcut } from '@/components/terminal/keyboard-shortcuts/terminal-agent-tab-shortcut'
import { launchAgentTabShortcut } from '@/components/terminal/keyboard-shortcuts/agent-tab-shortcut-launch'
import { selectWorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'
import { selectWorkspaceReposForWorktree, type WorkspaceRepos } from '../menu/workspace-child-repos'
import { openWorkspaceTerminal } from '../menu/workspace-root-launch'
import { captureWorkspaceSelection } from '../workspace-tabs/workspace-selection-intent'

/** The workspace's launch target (D2) from its empty body, where no checkout is shown; says so when there is none. */
function emptyWorkspaceTarget(workspaceKey: string): WorkspaceRepos | null {
  const state = useAppStore.getState()
  const root = selectWorkflowWorkspaceRoot(state, workspaceKey)
  if (!root) {
    return null
  }
  const target = selectWorkspaceReposForWorktree(state, root.rootWorktreeId, root.executionHostId)
  if (!target) {
    toast.error(
      translate('workflow.workspaceRepos.rootUnavailable', '{{name}} is not available right now.', {
        name: root.name
      })
    )
  }
  return target
}

/** New terminal at root from the empty body: the + menu's own path, shown once it opened. Settles when it did. */
export function openTerminalFromEmptyWorkspace(workspaceKey: string): Promise<void> {
  const target = emptyWorkspaceTarget(workspaceKey)
  if (!target) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    openWorkspaceTerminal(target, null, { onSettled: () => resolve() })
  })
}

/**
 * New agent at root from the empty body: the default agent, launched as the New Agent shortcut would (D2) and shown
 * only while the user stays on this workspace. Settles once the agent is chosen (a host may take a while to answer).
 */
export function launchAgentFromEmptyWorkspace(workspaceKey: string): Promise<void> {
  const isCurrent = captureWorkspaceSelection()
  const target = emptyWorkspaceTarget(workspaceKey)
  if (!target) {
    return Promise.resolve()
  }
  const worktreeId = target.launchWorktreeId
  const shortcut = resolveTerminalAgentTabShortcut({
    activeWorktreeId: worktreeId,
    keybindings: useAppStore.getState().keybindings,
    matchShortcut: (actionId) => actionId === 'tab.newAgent'
  })
  launchAgentTabShortcut(worktreeId, shortcut, isCurrent, { target, isCurrent })
  return (shortcut.pendingAgent ?? Promise.resolve()).then(
    () => undefined,
    () => undefined
  )
}
