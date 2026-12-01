// A tab a feature owns (e.g. Project Setup's agent session): a real tab record, kept out of every tab strip.

import type { ExecutionHostId } from '../../execution-host/execution-host'

/** One owner holds at most one live session; the host keeps same-key workspaces on two hosts apart. */
export type TabOwner = {
  kind: 'workflow-setup'
  workspaceKey: string
  executionHostId?: ExecutionHostId
}

const OWNED_TAB_GROUP_PREFIX = 'owned-tab:'

/** The group id an owned tab carries: no group record has it, and its pane anchors to the owner's surface. */
export function ownedTabGroupId(tabId: string): string {
  return `${OWNED_TAB_GROUP_PREFIX}${tabId}`
}

export function isOwnedTabGroupId(groupId: string | null | undefined): boolean {
  return typeof groupId === 'string' && groupId.startsWith(OWNED_TAB_GROUP_PREFIX)
}

export function isOwnedTab(tab: { ownedBy?: TabOwner }): boolean {
  return tab.ownedBy !== undefined
}

export function isSameTabOwner(a: TabOwner | undefined, b: TabOwner): boolean {
  return (
    a?.kind === b.kind &&
    a.workspaceKey === b.workspaceKey &&
    (a.executionHostId ?? null) === (b.executionHostId ?? null)
  )
}

export function tabOwnerKey(owner: TabOwner): string {
  return JSON.stringify([owner.kind, owner.workspaceKey, owner.executionHostId ?? null])
}
