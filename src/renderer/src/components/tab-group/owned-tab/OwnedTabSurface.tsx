import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { ownedTabGroupId } from '../../../../../shared/workspace-layout/tab-groups/tab-owner'
import { tabGroupBodyAnchorName } from '../retained-pane/tab-group-body-anchor'
import { registerTabGroupBody } from '../retained-pane/tab-group-body-geometry'
import {
  acquireOwnedTabSurface,
  useOwnedTabSurfaceHolds
} from '@/lib/workspace/tabs/owned/owned-tab-surface-attachments'
import { findOwnedTab } from '@/lib/workspace/tabs/owned/owned-tab-index'

/**
 * Shows an owned tab (native chat or terminal) inside any container. The tab's pane stays mounted
 * by its workspace's overlay layer, with the contexts every pane gets; this element is only the
 * rectangle it anchors to. Unmounting hides the pane and keeps the session, transcript and draft.
 * Placement: in the owned tab's own workspace (which must be the active one), outside any scroll
 * container (the pane overlays this rectangle; it does not scroll with it). If two surfaces mount,
 * the later one draws the tab and the earlier one gets it back when the later one unmounts.
 */
export function OwnedTabSurface({
  tabId,
  className
}: {
  tabId: string
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  const exists = useAppStore((state) => findOwnedTab(state, tabId) !== null)
  const [token, setToken] = useState<symbol | null>(null)
  useLayoutEffect(() => {
    if (!exists) {
      return undefined
    }
    const lease = acquireOwnedTabSurface(tabId)
    setToken(lease.token)
    return () => {
      lease.release()
      setToken(null)
    }
  }, [exists, tabId])
  const holds = useOwnedTabSurfaceHolds(tabId, token)
  const anchorGroupId = ownedTabGroupId(tabId)
  const anchorStyle = useMemo(
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: anchorName is a valid CSS property React's typings predate, as TabGroupPanel's body anchor.
    () => ({ anchorName: tabGroupBodyAnchorName(anchorGroupId) }) as React.CSSProperties,
    [anchorGroupId]
  )
  // Browsers without CSS anchors measure this element instead, as they do a group body.
  const setBodyRef = useCallback(
    (node: HTMLDivElement | null) => (node ? registerTabGroupBody(anchorGroupId, node) : undefined),
    [anchorGroupId]
  )
  if (!exists || !holds) {
    return (
      <div
        className={cn(
          'flex h-full min-h-0 w-full items-center justify-center text-sm text-muted-foreground',
          className
        )}
      >
        {exists
          ? t('workflow.tab.sessionShownElsewhere', 'This conversation is open in another place.')
          : t('workflow.tab.sessionGone', 'This conversation has ended.')}
      </div>
    )
  }
  return (
    <div
      ref={setBodyRef}
      style={anchorStyle}
      className={cn('relative h-full min-h-0 w-full min-w-0', className)}
      data-owned-tab-surface={tabId}
    />
  )
}
