import type { Tab } from '../../../../../../shared/workspace-layout/tab-groups/tab-types'
import type { TabOwner } from '../../../../../../shared/workspace-layout/tab-groups/tab-owner'

type OwnedTabRevealer = (tab: Tab & { ownedBy: TabOwner }) => void

const revealers = new Map<TabOwner['kind'], OwnedTabRevealer>()

/** Where "go to this tab" (attention, notifications, CLI) lands for an owner's tabs. */
export function registerOwnedTabRevealer(
  kind: TabOwner['kind'],
  reveal: OwnedTabRevealer
): () => void {
  revealers.set(kind, reveal)
  return () => {
    if (revealers.get(kind) === reveal) {
      revealers.delete(kind)
    }
  }
}

/** Activation of an owned tab opens its owner's surface instead; it never joins a group. */
export function revealOwnedTab(tab: Tab & { ownedBy: TabOwner }): void {
  const reveal = revealers.get(tab.ownedBy.kind)
  if (!reveal) {
    console.warn('[owned-tab] no owner surface registered to reveal', tab.ownedBy.kind)
    return
  }
  reveal(tab)
}
