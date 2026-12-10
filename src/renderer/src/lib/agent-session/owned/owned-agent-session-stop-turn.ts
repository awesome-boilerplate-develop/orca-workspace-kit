import { useAppStore } from '@/store'
import { ownedTabsFor } from '@/lib/workspace/tabs/owned/owned-tab-index'
import type { TabOwner } from '../../../../../shared/workspace-layout/tab-groups/tab-owner'

// The chat view registers its own Stop (the composer's), so a strip elsewhere stops the turn the same way.
const stopsBySessionId = new Map<string, () => void>()

export function registerStructuredSessionStop(sessionId: string, stop: (() => void) | null): void {
  if (stop) {
    stopsBySessionId.set(sessionId, stop)
  } else {
    stopsBySessionId.delete(sessionId)
  }
}

/** Presses the Stop of the owner's native chat; false when no chat view is mounted to take it. */
export function stopOwnedAgentSessionTurn(owner: TabOwner): boolean {
  const tab = ownedTabsFor(useAppStore.getState(), owner).at(-1)
  const stop = tab?.contentType === 'agent-session' ? stopsBySessionId.get(tab.entityId) : undefined
  stop?.()
  return stop !== undefined
}
