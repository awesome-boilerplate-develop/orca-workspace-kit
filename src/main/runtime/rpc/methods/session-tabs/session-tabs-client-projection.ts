import type { RuntimeMobileSessionTabsResult } from '../../../../../shared/remote-runtime/session-graph/runtime-session-contracts'
import { projectSessionTabAgentStatus } from './session-tab-agent-status-projection'
import {
  projectSessionTabBrowserPlacements,
  type ClientHostedPageHosts
} from './session-tab-browser-placement-projection'
import { projectSessionTabFileHosts } from './session-tab-file-host-projection'
import type { WorkspaceSessionState } from '../../../../../shared/workspace-session/workspace-session-state-types'
import { withoutOwnedSessionTabs } from '../../../../../shared/remote-runtime/session-graph/owned-session-tab-projection'
import { ownedSessionTabKeysFor } from '../../../session-tabs/owned/owned-session-tab-registry'

type SessionTabsClientHosts = ClientHostedPageHosts & {
  /** The saved window session; owned tabs (Project Setup's agent) are read from it. */
  getWorkspaceSessionForWorktree?: (worktreeId: string) => WorkspaceSessionState | null | undefined
}

/** Paired phones and desktops (a paired device) never get owned rows; this machine's own window and CLI do. */
function withoutOwnedTabsForRemoteClient(
  snapshot: RuntimeMobileSessionTabsResult,
  pairedDeviceId: string | undefined,
  hosts: SessionTabsClientHosts
): RuntimeMobileSessionTabsResult {
  if (pairedDeviceId === undefined) {
    return snapshot
  }
  return withoutOwnedSessionTabs(
    snapshot,
    ownedSessionTabKeysFor(
      hosts.getWorkspaceSessionForWorktree?.(snapshot.worktree),
      snapshot.worktree
    )
  )
}

export function projectSessionTabsForClient(
  raw: RuntimeMobileSessionTabsResult,
  clientKind: 'mobile' | 'runtime' | undefined,
  clientCapabilities: Parameters<typeof projectSessionTabAgentStatus>[2],
  hosts: SessionTabsClientHosts,
  pairedDeviceId: string | undefined
): RuntimeMobileSessionTabsResult {
  const snapshot = withoutOwnedTabsForRemoteClient(raw, pairedDeviceId, hosts)
  // Phones draw no agent message cards, so they never pay for sender identity.
  const { agentSenderAssociations: _desktopOnly, ...phone } = snapshot
  return projectSessionTabBrowserPlacements(
    projectSessionTabFileHosts(
      projectSessionTabAgentStatus(
        clientKind === 'mobile' ? phone : snapshot,
        clientKind,
        clientCapabilities
      ),
      clientKind
    ),
    clientCapabilities,
    hosts
  )
}

/** Desktops show chat status from the status feed, never from tabs[].chatStatus; its freshness
 *  stamps alone would turn version-only frames into full desktop reconciles. Phones keep it. */
export function projectSessionTabsForInventoryStream(
  snapshot: RuntimeMobileSessionTabsResult,
  clientKind: 'mobile' | 'runtime' | undefined,
  clientCapabilities: Parameters<typeof projectSessionTabAgentStatus>[2],
  hosts: SessionTabsClientHosts,
  pairedDeviceId: string | undefined
): RuntimeMobileSessionTabsResult {
  const projected = projectSessionTabsForClient(
    snapshot,
    clientKind,
    clientCapabilities,
    hosts,
    pairedDeviceId
  )
  if (
    clientKind === 'mobile' ||
    !projected.tabs.some((tab) => tab.type === 'agent-session' && tab.chatStatus)
  ) {
    return projected
  }
  return {
    ...projected,
    tabs: projected.tabs.map((tab) => {
      if (tab.type !== 'agent-session' || !tab.chatStatus) {
        return tab
      }
      const { chatStatus: _phoneOnly, ...desktop } = tab
      return desktop
    })
  }
}
