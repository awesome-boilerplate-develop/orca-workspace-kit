import type { AppState } from '@/store/types'
import type { Tab } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import {
  isSameTabOwner,
  type TabOwner
} from '../../../../../../shared/workspace-layout/tab-groups/tab-owner'

export type OwnedTab = Tab & { ownedBy: TabOwner }

type OwnedTabIndex = {
  byId: ReadonlyMap<string, OwnedTab>
  /** Terminal entity id (pane key tab id) to the owned tab holding it. */
  byTerminalId: ReadonlyMap<string, OwnedTab>
  all: readonly OwnedTab[]
}

// Rebuilt only when the tab map itself changes, so per-write readers (status, surfaces) stay cheap.
const indexes = new WeakMap<AppState['unifiedTabsByWorktree'], OwnedTabIndex>()

function ownedTabIndex(state: Pick<AppState, 'unifiedTabsByWorktree'>): OwnedTabIndex {
  const cached = indexes.get(state.unifiedTabsByWorktree)
  if (cached) {
    return cached
  }
  const all: OwnedTab[] = []
  for (const tabs of Object.values(state.unifiedTabsByWorktree)) {
    for (const tab of tabs) {
      if (tab.ownedBy) {
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: narrowed by the ownedBy check above.
        all.push(tab as OwnedTab)
      }
    }
  }
  const index = {
    byId: new Map(all.map((tab) => [tab.id, tab])),
    byTerminalId: new Map(
      all.flatMap((tab) => (tab.contentType === 'terminal' ? [[tab.entityId, tab] as const] : []))
    ),
    all
  }
  indexes.set(state.unifiedTabsByWorktree, index)
  return index
}

export function findOwnedTab(
  state: Pick<AppState, 'unifiedTabsByWorktree'>,
  tabId: string
): OwnedTab | null {
  return ownedTabIndex(state).byId.get(tabId) ?? null
}

/** The owned tab whose terminal this is (terminal actions take the terminal's own id). */
export function findOwnedTerminalTab(
  state: Pick<AppState, 'unifiedTabsByWorktree'>,
  terminalTabId: string
): OwnedTab | null {
  return ownedTabIndex(state).byTerminalId.get(terminalTabId) ?? null
}

/** The owner's tabs, oldest first; a live owner holds one. */
export function ownedTabsFor(
  state: Pick<AppState, 'unifiedTabsByWorktree'>,
  owner: TabOwner
): OwnedTab[] {
  return ownedTabIndex(state)
    .all.filter((tab) => isSameTabOwner(tab.ownedBy, owner))
    .sort((a, b) => a.createdAt - b.createdAt)
}

/** Terminal rows without owned ones; the same array when none is owned (memoized readers keep it). */
export function withoutOwnedTerminalRows<Row extends { id: string }>(
  state: Pick<AppState, 'unifiedTabsByWorktree'>,
  rows: Row[]
): Row[] {
  const owned = ownedTabIndex(state).byTerminalId
  return owned.size > 0 && rows.some((row) => owned.has(row.id))
    ? rows.filter((row) => !owned.has(row.id))
    : rows
}
