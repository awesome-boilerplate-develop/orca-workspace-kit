import { useAppStore } from '@/store'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import { isAgentSessionHandleProvider } from '../../../../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle'
import { readHostStructuredAgents } from '@/runtime/native-chat/agent-catalogs/host-structured-agents'
import { HOST_ANSWER_WAIT_MS } from '../launch/new-tab/launch-agent-in-new-tab-host-agents'
import {
  resolveAgentLaunchHost,
  routeHostStatuses,
  worktreeLaunchWorkspace
} from '../launch/routing/agent-launch-route-input'
import {
  awaitStructuredRouteHostAnswer,
  structuredAgentSessionLaunchFeasible
} from '../launch/routing/agent-session-launch-plan'
import type { OwnedAgentSessionSurface } from './owned-agent-session'

/**
 * Whether `agent` has a structured chat on the checkout's host (registered agent, host capabilities, runtime rules).
 * The member's saved Chat | CLI default is deliberately not read: the owner always asks for the chat when it exists.
 */
export function ownedAgentSessionChatSupported(agent: TuiAgent, worktreeId: string): boolean {
  const state = useAppStore.getState()
  return structuredAgentSessionLaunchFeasible(state, {
    agent,
    workspace: worktreeLaunchWorkspace(worktreeId),
    settings: state.settings
  })
}

/** `unknown`: the host has not listed its registered agents yet, so a chat may still turn out to exist. */
export type OwnedAgentSessionChatSupport = 'chat' | 'terminal' | 'unknown'

export function ownedAgentSessionChatSupport(
  agent: TuiAgent,
  worktreeId: string
): OwnedAgentSessionChatSupport {
  if (ownedAgentSessionChatSupported(agent, worktreeId)) {
    return 'chat'
  }
  const state = useAppStore.getState()
  const { executionHostId } = resolveAgentLaunchHost(state, worktreeLaunchWorkspace(worktreeId))
  return !isAgentSessionHandleProvider(agent) &&
    readHostStructuredAgents(executionHostId, routeHostStatuses({})) === undefined
    ? 'unknown'
    : 'terminal'
}

/** The surface a launch of `agent` gets here: native chat where the agent has one, else its terminal UI. */
export function ownedAgentSessionDefaultSurface(
  agent: TuiAgent,
  worktreeId: string
): OwnedAgentSessionSurface {
  return ownedAgentSessionChatSupported(agent, worktreeId) ? 'chat' : 'terminal'
}

/** Registered agents and local capabilities may still be loading at the first launch; ask them before deciding. */
export async function defaultOwnedSurfaceAfterHostAnswer(
  agent: TuiAgent,
  worktreeId: string
): Promise<OwnedAgentSessionSurface> {
  await awaitStructuredRouteHostAnswer(
    useAppStore.getState(),
    { agent, workspace: worktreeLaunchWorkspace(worktreeId) },
    HOST_ANSWER_WAIT_MS
  )
  return ownedAgentSessionDefaultSurface(agent, worktreeId)
}
