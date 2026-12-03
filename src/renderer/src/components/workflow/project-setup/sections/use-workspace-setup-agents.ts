import { useCallback, useMemo } from 'react'
import { useAppStore } from '@/store'
import { getAgentCatalog, type AgentCatalogEntry } from '@/lib/agent-catalog/agent-catalog'
import {
  useDetectedAgents,
  type AgentDetectionTarget
} from '@/lib/agent-session/launch/inventory/useDetectedAgents'
import { CLIENT_PLATFORM } from '@/lib/workspace/creation/new-workspace'
import { getRepoRoutingConnectionId } from '../../../../../../shared/execution-host/execution-host'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgentEnabled } from '../../../../../../shared/agent-launch/catalog/tui-agent-selection'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import {
  agentSignInState,
  useWorkspaceAccountsSnapshot,
  workspaceAccountsTarget,
  type AgentSignInState
} from './workspace-setup-agent-sign-in'
import { useWorkspaceHostPlatform } from './use-workspace-host-platform'
import { useSetupChatSupportOf } from './use-setup-chat-support'
import type { OwnedAgentSessionChatSupport } from '@/lib/agent-session/owned/owned-agent-session-chat-support'

/** Agents Setup offers; Agent Teams is a Claude launch mode, not an AI of its own. */
const NOT_A_SETUP_AI: ReadonlySet<TuiAgent> = new Set(['claude-agent-teams'])

export type WorkspaceSetupAgent = {
  id: TuiAgent
  signIn: AgentSignInState
  /** Detected and not known to be signed out: it can set the workspace up. */
  usable: boolean
  /** Whether the setup chat opens as a native chat with it here, or runs its terminal (messages pasted by hand). */
  chat: OwnedAgentSessionChatSupport
}

/** The agent is known to have no native chat here: its terminal runs and messages are pasted by hand. */
export function setupAgentIsTerminalOnly(
  agents: readonly WorkspaceSetupAgent[] | null,
  agentId: string | null
): boolean {
  return agents?.find((agent) => agent.id === agentId)?.chat === 'terminal'
}

export type WorkspaceSetupAgents = {
  /** Enabled agents found on the root's host, Aurox's default first; null until the first probe answers. */
  agents: WorkspaceSetupAgent[] | null
  orcaDefault: TuiAgent | null
  /** Enabled catalog agents the host lacks, for the install list; empty until the first probe answers. */
  notInstalled: AgentCatalogEntry[]
  checking: boolean
  /** Check again: probes the host's PATH and its sign-in anew. */
  refresh: () => void
  /** The OS agents run on, for install commands; null while unknown. */
  hostPlatform: NodeJS.Platform | null
  /** Whose accounts and settings to open: this app or the paired server; null for SSH and WSL roots. */
  accountsHost: RuntimeClientTarget | null
  /** The host's sign-in answer is in (or there is none to wait for). */
  signInSettled: boolean
  /** Whose Agent settings apply: this app (WSL included) or the paired server; null on SSH, which has none here. */
  agentSettingsHost: RuntimeClientTarget | null
}

/** 3.1: enabled agents detected on the workspace's own host, with the sign-in Orca knows there. */
export function useWorkspaceSetupAgents(
  root: WorkspaceSetupRoot,
  /** The screen showing sign-in is in front: a signed-out agent is re-checked on a timer. */
  recheckSignIn = true
): WorkspaceSetupAgents {
  const connectionId = getRepoRoutingConnectionId(root.repo)
  const target = useMemo<AgentDetectionTarget>(
    () =>
      connectionId
        ? { kind: 'ssh', connectionId }
        : root.runtimeEnvironmentId
          ? {
              kind: 'runtime',
              environmentId: root.runtimeEnvironmentId,
              worktreeId: root.rootWorktreeId
            }
          : { kind: 'local', worktreeId: root.rootWorktreeId },
    [connectionId, root.runtimeEnvironmentId, root.rootWorktreeId]
  )
  const detection = useDetectedAgents(target, 'enabled')
  const hostPlatform = useWorkspaceHostPlatform(root)
  const runsInWsl =
    !connectionId &&
    !root.runtimeEnvironmentId &&
    CLIENT_PLATFORM === 'win32' &&
    hostPlatform === 'linux'
  const runtimeEnvironmentId = root.runtimeEnvironmentId
  const accountsHost = useMemo(
    () =>
      workspaceAccountsTarget({ sshConnectionId: connectionId, runtimeEnvironmentId, runsInWsl }),
    [connectionId, runtimeEnvironmentId, runsInWsl]
  )
  const detectedIds = detection.detectedIds
  const anySignInAware = detectedIds?.some((id) => id === 'claude' || id === 'codex') ?? false
  const agentSettingsHost = useMemo<RuntimeClientTarget | null>(
    () =>
      connectionId
        ? null
        : runtimeEnvironmentId
          ? { kind: 'environment', environmentId: runtimeEnvironmentId }
          : { kind: 'local' },
    [connectionId, runtimeEnvironmentId]
  )
  const accounts = useWorkspaceAccountsSnapshot(anySignInAware ? accountsHost : null, recheckSignIn)
  const defaultSetting = useAppStore((s) => s.settings?.defaultTuiAgent ?? null)
  const orcaDefault = defaultSetting && defaultSetting !== 'blank' ? defaultSetting : null
  const offeredIds = useMemo(
    () => detectedIds?.filter((agent) => !NOT_A_SETUP_AI.has(agent)) ?? null,
    [detectedIds]
  )
  const chatSupport = useSetupChatSupportOf(root.rootWorktreeId, offeredIds)
  const agents = useMemo(() => {
    if (!detectedIds) {
      return null
    }
    const offered = detectedIds.filter((agent) => !NOT_A_SETUP_AI.has(agent))
    const ordered =
      orcaDefault && offered.includes(orcaDefault)
        ? [orcaDefault, ...offered.filter((agent) => agent !== orcaDefault)]
        : offered
    return ordered.map((id) => {
      const signIn = agentSignInState(accounts.snapshot, id)
      return {
        id,
        signIn,
        usable: signIn !== 'signed-out',
        chat: chatSupport.get(id) ?? 'unknown'
      }
    })
  }, [accounts.snapshot, chatSupport, detectedIds, orcaDefault])
  const disabledAgents = useAppStore((s) => s.settings?.disabledTuiAgents)
  const notInstalled = useMemo(() => {
    if (!detectedIds) {
      return []
    }
    return getAgentCatalog().filter(
      (entry) =>
        !NOT_A_SETUP_AI.has(entry.id) &&
        !detectedIds.includes(entry.id) &&
        isTuiAgentEnabled(entry.id, disabledAgents)
    )
  }, [detectedIds, disabledAgents])
  const detectionRefresh = detection.refresh
  const accountsRefresh = accounts.refresh
  const refresh = useCallback(() => {
    void detectionRefresh()
    accountsRefresh()
  }, [accountsRefresh, detectionRefresh])
  return {
    agents,
    orcaDefault,
    notInstalled,
    checking: detection.isLoading || detection.isRefreshing,
    refresh,
    hostPlatform,
    accountsHost,
    agentSettingsHost,
    signInSettled: accounts.settled
  }
}
