import { useMemo } from 'react'
import { useAppStore } from '@/store'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { TabOwner } from '../../../../../../shared/workspace-layout/tab-groups/tab-owner'
import {
  disposeOwnedAgentSession,
  launchOwnedAgentSession,
  ownedAgentSessionTabId,
  type OwnedAgentSessionLaunch,
  type OwnedAgentSessionStop,
  type OwnedAgentSessionSurface
} from '@/lib/agent-session/owned/owned-agent-session'
import { registerOwnedTabRevealer } from '@/lib/workspace/tabs/owned/owned-tab-reveal'
import { selectWorkflowWorkspaceRoot } from '../../menu/active-workflow-workspace'
import { selectWorkflowItem } from '../../tab/workflow-tab-open'

/** The setup session's owner: the workspace on its host, the same across restarts and agents. */
export function workspaceSetupSessionOwner(
  workspaceKey: string,
  executionHostId?: ExecutionHostId
): TabOwner {
  const root = selectWorkflowWorkspaceRoot(useAppStore.getState(), workspaceKey, executionHostId)
  const host = root?.executionHostId ?? executionHostId
  return { kind: 'workflow-setup', workspaceKey, ...(host ? { executionHostId: host } : {}) }
}

/**
 * Project Setup's agent, started at the workspace root and hidden from every tab strip. Launching
 * again replaces the workspace's previous setup session (Change AI); see launchOwnedAgentSession.
 */
export async function launchWorkspaceSetupSession(args: {
  workspaceKey: string
  executionHostId?: ExecutionHostId
  agent: TuiAgent
  prompt?: string
  surface?: OwnedAgentSessionSurface
}): Promise<OwnedAgentSessionLaunch> {
  const root = selectWorkflowWorkspaceRoot(
    useAppStore.getState(),
    args.workspaceKey,
    args.executionHostId
  )
  if (!root) {
    return { ok: false, reason: 'cancelled' }
  }
  return launchOwnedAgentSession({
    owner: workspaceSetupSessionOwner(args.workspaceKey, root.executionHostId),
    worktreeId: root.rootWorktreeId,
    workspaceExecutionHostId: root.executionHostId,
    agent: args.agent,
    ...(args.prompt ? { prompt: args.prompt } : {}),
    ...(args.surface ? { surface: args.surface } : {})
  })
}

/** Cancel: stops the workspace's setup session and waits for the stop to be confirmed. */
export function disposeWorkspaceSetupSession(
  workspaceKey: string,
  executionHostId?: ExecutionHostId
): Promise<OwnedAgentSessionStop> {
  return disposeOwnedAgentSession(workspaceSetupSessionOwner(workspaceKey, executionHostId))
}

/** The workspace's live setup session tab (a render handle for OwnedTabSurface), or null. */
export function useWorkspaceSetupSessionTabId(
  workspaceKey: string,
  executionHostId?: ExecutionHostId
): string | null {
  const host = useAppStore(
    (state) =>
      selectWorkflowWorkspaceRoot(state, workspaceKey, executionHostId)?.executionHostId ??
      executionHostId
  )
  const owner = useMemo<TabOwner>(
    () => ({ kind: 'workflow-setup', workspaceKey, ...(host ? { executionHostId: host } : {}) }),
    [host, workspaceKey]
  )
  return useAppStore((state) => ownedAgentSessionTabId(state, owner))
}

// "Go to this session" (attention rows, notifications) opens Project Setup on the session's host.
registerOwnedTabRevealer('workflow-setup', (tab) => {
  void selectWorkflowItem(
    tab.ownedBy.workspaceKey,
    'project-setup',
    tab.ownedBy.executionHostId ?? tab.executionHostId
  )
})
