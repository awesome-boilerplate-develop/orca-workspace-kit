import { toast } from 'sonner'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'

import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { translate } from '@/i18n/i18n'
import { selectFloatingWorkspacePanelVisible } from '@/store/workspaces/floating/floating-workspace-panel-selector'
import { useAppStore } from '../../../store/index'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../../shared/workspace/identity/floating-workspace-id'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import {
  captureAgentTabLaunchContext,
  type AgentTabLaunchContext
} from '../../../lib/agent-session/launch/pane/agent-tab-launch-context'
import type { TerminalAgentTabShortcut } from './terminal-agent-tab-shortcut'
import {
  workspaceAgentDestination,
  workspaceLaunchTarget,
  workspaceRootAvailable
} from '@/components/workflow/menu/workspace-root-launch'
import type { WorkspaceRepos } from '@/components/workflow/menu/workspace-child-repos'

/** A launch from a workspace's empty body: its launch target and the click's own intent (no checkout is shown). */
export type EmptyWorkspaceLaunch = { target: WorkspaceRepos; isCurrent: () => boolean }

function launchAgentTab(
  worktreeId: string,
  agent: TuiAgent,
  { groupId, focusIntent }: AgentTabLaunchContext,
  emptyWorkspace?: EmptyWorkspaceLaunch
): void {
  // Inside a workspace tab an agent opens where the + menu's would (D2), shown only once it opened there.
  const workspace = emptyWorkspace?.target ?? workspaceLaunchTarget(worktreeId)
  const fromWorktreeId = emptyWorkspace ? null : worktreeId
  const elsewhere = workspace && workspace.launchWorktreeId !== fromWorktreeId ? workspace : null
  if (elsewhere && !workspaceRootAvailable(elsewhere)) {
    focusIntent.cancel()
    return
  }
  const destination = elsewhere
    ? workspaceAgentDestination(elsewhere, fromWorktreeId, emptyWorkspace?.isCurrent)
    : null
  const outcome = launchAgentInNewTabWithOutcome({
    requestId: createNonSecureContextUuid(),
    focusIntent,
    agent,
    worktreeId: elsewhere?.launchWorktreeId ?? worktreeId,
    ...(elsewhere ? {} : { groupId }),
    ...(destination
      ? {
          workspaceExecutionHostId: destination.workspaceExecutionHostId,
          beforeSurfaceOpen: destination.beforeSurfaceOpen
        }
      : {}),
    launchSource: 'shortcut'
  })
  destination?.onLaunched?.(outcome)
}

/** Launch a resolved new-agent-tab shortcut in the pane it was pressed in, waiting on detection if needed. */
export function launchAgentTabShortcut(
  worktreeId: string,
  { agent, pendingAgent }: Pick<TerminalAgentTabShortcut, 'agent' | 'pendingAgent'>,
  isTargetCurrent: () => boolean,
  /** A launch from this workspace's empty body: into its launch checkout, which `worktreeId` names. */
  emptyWorkspace?: EmptyWorkspaceLaunch
): void {
  const context = captureAgentTabLaunchContext(worktreeId)
  if (agent) {
    launchAgentTab(worktreeId, agent, context, emptyWorkspace)
    return
  }
  void pendingAgent?.then((settledAgent) => {
    // Why: a slow host probe must not open a tab in a pane (or on a host) the user has since left.
    const targetCurrent = isTargetCurrent()
    if (settledAgent && targetCurrent) {
      launchAgentTab(worktreeId, settledAgent, context, emptyWorkspace)
      return
    }
    context.focusIntent.cancel()
    if (targetCurrent) {
      toast.message(
        translate(
          'auto.components.Terminal.5b2c1a9e44',
          'No agent CLI detected — install one or pick a default agent in Settings.'
        )
      )
    }
  })
}

export function launchFloatingWorkspaceAgentShortcut(
  shortcut: Pick<TerminalAgentTabShortcut, 'agent' | 'pendingAgent'>
): void {
  launchAgentTabShortcut(FLOATING_TERMINAL_WORKTREE_ID, shortcut, () =>
    selectFloatingWorkspacePanelVisible(useAppStore.getState())
  )
}
