// Owned tabs (Project Setup's agent) belong to this desktop's owner surface: phones and paired
// desktops never receive them, so they can neither show, select nor close them.

import type { Tab } from '../../workspace-layout/tab-groups/tab-types'
import { visibleGroupTree } from '../../workspace-layout/client-views/workspace-layout-client-visibility'
import type { RuntimeMobileSessionTabsResult } from './runtime-session-contracts'
import { chatPaneKeySessionId } from '../../agent-session/view/chat-pane-address'
import { parsePaneKey } from '../../workspace-layout/stable-pane-id'
import type { AgentSenderPublication } from '../../orchestration/mailbox/agent-sender-associations'

export type OwnedSessionTabKeys = {
  /** Chat session ids (an owned agent-session tab's entity). */
  sessionIds: ReadonlySet<string>
  /** Terminal tab ids (an owned terminal tab's entity). */
  terminalTabIds: ReadonlySet<string>
}

export function ownedSessionTabKeys(tabs: readonly Tab[] | undefined): OwnedSessionTabKeys | null {
  const owned = (tabs ?? []).filter((tab) => tab.ownedBy)
  if (owned.length === 0) {
    return null
  }
  return {
    sessionIds: new Set(
      owned.flatMap((tab) => (tab.contentType === 'agent-session' ? [tab.entityId] : []))
    ),
    terminalTabIds: new Set(
      owned.flatMap((tab) => (tab.contentType === 'terminal' ? [tab.entityId] : []))
    )
  }
}

function isOwnedPane(owned: OwnedSessionTabKeys, paneKey: string, sessionId?: string): boolean {
  const chatSessionId = chatPaneKeySessionId(paneKey) ?? sessionId
  return (
    (chatSessionId !== undefined && owned.sessionIds.has(chatSessionId)) ||
    owned.terminalTabIds.has(parsePaneKey(paneKey)?.tabId ?? '')
  )
}

/** Sender identities (message cards) of owned panes stay off remote desktops with their tabs. */
function withoutOwnedSenders(
  senders: AgentSenderPublication | undefined,
  owned: OwnedSessionTabKeys
): AgentSenderPublication | undefined {
  if (!senders) {
    return senders
  }
  const keep = (row: { paneKey: string; sessionId?: string }) =>
    !isOwnedPane(owned, row.paneKey, row.sessionId)
  return senders.associations.every(keep) && senders.attachments.every(keep)
    ? senders
    : {
        ...senders,
        associations: senders.associations.filter(keep),
        attachments: senders.attachments.filter(keep)
      }
}

/** The result without owned rows, and without every group, selection, order and sender naming them. */
export function withoutOwnedSessionTabs<T extends RuntimeMobileSessionTabsResult>(
  result: T,
  owned: OwnedSessionTabKeys | null
): T {
  if (!owned) {
    return result
  }
  const hidden = new Set(
    result.tabs.flatMap((tab) =>
      (tab.type === 'agent-session' && owned.sessionIds.has(tab.sessionId)) ||
      (tab.type === 'terminal' && owned.terminalTabIds.has(tab.parentTabId))
        ? [tab.id]
        : []
    )
  )
  const senders = withoutOwnedSenders(result.agentSenderAssociations, owned)
  if (hidden.size === 0) {
    return senders === result.agentSenderAssociations
      ? result
      : { ...result, agentSenderAssociations: senders }
  }
  const shown = (id: string | null | undefined) => (id && !hidden.has(id) ? id : null)
  const groups = result.tabGroups
    ?.map((group) => ({
      ...group,
      activeTabId: shown(group.activeTabId),
      tabOrder: group.tabOrder.filter((id) => !hidden.has(id)),
      ...(group.recentTabIds
        ? { recentTabIds: group.recentTabIds.filter((id) => !hidden.has(id)) }
        : {})
    }))
    .filter(
      (group, index) => group.tabOrder.length > 0 || !result.tabGroups![index]!.tabOrder.length
    )
  const activeHidden = result.activeTabId !== null && hidden.has(result.activeTabId)
  return {
    ...result,
    ...(senders ? { agentSenderAssociations: senders } : {}),
    tabs: result.tabs.filter((tab) => !hidden.has(tab.id)),
    ...(groups ? { tabGroups: groups } : {}),
    ...(groups && result.tabGroupLayout
      ? {
          tabGroupLayout:
            visibleGroupTree(result.tabGroupLayout, new Set(groups.map((group) => group.id))) ??
            null
        }
      : {}),
    ...(activeHidden ? { activeTabId: null, activeTabType: null } : {}),
    ...(groups && result.activeGroupId && !groups.some((group) => group.id === result.activeGroupId)
      ? { activeGroupId: groups[0]?.id ?? null }
      : {})
  }
}
