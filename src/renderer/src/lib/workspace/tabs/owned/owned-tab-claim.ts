import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { TabGroup } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import {
  ownedTabGroupId,
  type TabOwner
} from '../../../../../../shared/workspace-layout/tab-groups/tab-owner'
import { sanitizeRecentTabIds } from '@/store/slices/tabs/tab-selection-history'
import {
  replaceRecordEntries,
  replaceTabBuckets
} from '@/store/record-transitions/keyed-record-transitions'

type ClaimState = Pick<AppState, 'unifiedTabsByWorktree' | 'groupsByWorktree'>

function withoutTab(group: TabGroup, tabId: string): TabGroup {
  if (!group.tabOrder.includes(tabId) && group.activeTabId !== tabId) {
    return group
  }
  const tabOrder = group.tabOrder.filter((id) => id !== tabId)
  const recentTabIds = sanitizeRecentTabIds(
    (group.recentTabIds ?? []).filter((id) => id !== tabId),
    tabOrder
  )
  const activeTabId =
    group.activeTabId === tabId ? (recentTabIds.at(-1) ?? tabOrder[0] ?? null) : group.activeTabId
  return { ...group, tabOrder, recentTabIds, activeTabId }
}

/** Moves a just-created tab out of its group into its owner's keeping; pure, for one store write. */
function ownedTabClaimPatch(
  state: ClaimState,
  worktreeId: string,
  tabId: string,
  owner: TabOwner
): Partial<AppState> | null {
  const tabs = state.unifiedTabsByWorktree[worktreeId] ?? []
  const tab = tabs.find((candidate) => candidate.id === tabId)
  if (!tab) {
    return null
  }
  const claimed = {
    ...tab,
    ownedBy: owner,
    groupId: ownedTabGroupId(tab.id),
    isPreview: false,
    isPinned: false
  }
  const groups = state.groupsByWorktree[worktreeId] ?? []
  // tabBarOrder may keep the id: it is reconciled from every terminal, and navigation skips owned tabs.
  return {
    unifiedTabsByWorktree: replaceTabBuckets(state.unifiedTabsByWorktree, [
      [worktreeId, tabs.map((candidate) => (candidate.id === tabId ? claimed : candidate))]
    ]),
    groupsByWorktree: replaceRecordEntries(state.groupsByWorktree, [
      [worktreeId, groups.map((group) => withoutTab(group, tabId))]
    ])
  }
}

/**
 * Takes a tab the launch funnel just opened (activate: false) out of every strip and order; the
 * group it briefly sat in gets back its previous selection. False when the tab is gone.
 */
export function claimOwnedTab(worktreeId: string, tabId: string, owner: TabOwner): boolean {
  let claimed: { contentType: string; entityId: string } | null = null
  useAppStore.setState((state) => {
    const patch = ownedTabClaimPatch(state, worktreeId, tabId, owner)
    const tab = state.unifiedTabsByWorktree[worktreeId]?.find((candidate) => candidate.id === tabId)
    claimed = patch && tab ? { contentType: tab.contentType, entityId: tab.entityId } : null
    return patch ?? state
  })
  if (claimed) {
    declareOwnedToMain(claimed)
  }
  return claimed !== null
}

/**
 * Tells main in this same task, right behind the launch's create call, so it never publishes
 * the tab to a paired device before knowing it is owned (the saved session covers restarts).
 */
function declareOwnedToMain(tab: { contentType: string; entityId: string }): void {
  const warn = (error: unknown): void =>
    console.warn('[owned-tab] main did not hear of an owned tab', error)
  try {
    void window.api.runtime
      .call({
        method: 'session.tabs.declareOwned',
        params:
          tab.contentType === 'terminal'
            ? { terminalTabIds: [tab.entityId] }
            : { sessionIds: [tab.entityId] }
      })
      .catch(warn)
  } catch (error) {
    // No bridge (a store-only test): the saved session still carries the flag.
    warn(error)
  }
}
