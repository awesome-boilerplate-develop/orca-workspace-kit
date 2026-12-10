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
import { stopOwnedAgentSessionTurn } from '@/lib/agent-session/owned/owned-agent-session-stop-turn'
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

/** Presses the Stop of the setup chat's native view (the composer's own); false when that view is not mounted. */
export function stopWorkspaceSetupChatTurn(workspaceKey: string): boolean {
  return stopOwnedAgentSessionTurn(workspaceSetupSessionOwner(workspaceKey))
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
  chatSessionOptions?: Readonly<Record<string, string>> | undefined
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
    // Setup writes `.workspace/instructions.md`; it may not exist yet (D9 does not apply).
    withoutWorkspaceInstructionsLine: true,
    ...(args.surface ? { surface: args.surface } : {}),
    ...(args.chatSessionOptions ? { chatSessionOptions: args.chatSessionOptions } : {})
  })
}

/** Cancel: stops the workspace's setup session and waits for the stop to be confirmed. */
export function disposeWorkspaceSetupSession(
  workspaceKey: string,
  executionHostId?: ExecutionHostId
): Promise<OwnedAgentSessionStop> {
  return disposeOwnedAgentSession(workspaceSetupSessionOwner(workspaceKey, executionHostId))
}

/**
 * Cancel and after Apply: stops the session with proof (6B) and forgets the chat's live view; the engine then deletes
 * the agent's drafts. An unconfirmed stop is recorded as the chat's refusal and the session stays owned for a retry.
 */
export async function disposeWorkspaceSetupChat(
  workspaceKey: string,
  executionHostId?: ExecutionHostId
): Promise<OwnedAgentSessionStop> {
  const stopped = await disposeWorkspaceSetupSession(workspaceKey, executionHostId)
  useAppStore
    .getState()
    .setWorkspaceSetupChatLive(workspaceKey, (live) =>
      stopped.ok
        ? null
        : { ...live, refusal: { action: 'stop', reason: 'unconfirmed', message: stopped.message } }
    )
  return stopped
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
