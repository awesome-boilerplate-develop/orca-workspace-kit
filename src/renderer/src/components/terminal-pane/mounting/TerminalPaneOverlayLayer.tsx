import { memo, useCallback, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { Tab, TabGroup } from '../../../../../shared/workspace-layout/tab-groups/tab-types'
import type { TerminalTab } from '../../../../../shared/workspace-layout/terminal-tab-types'
import { useAppStore } from '../../../store/index'
import { useWindowBackdropActive } from '@/app-shell/appearance/window-backdrop'
import {
  findActivityTerminalPortal,
  type ActivityTerminalPortalTarget
} from '../../activity/terminal-portal/activity-terminal-portal'
import type { HiddenTerminalPrewarm } from '../controller/terminal-pane-types'
import { shouldMountBackgroundWorktreeTab } from '../../terminal/workspace-mounting/background-terminal-worktree-mount'
import { useNativeChatToggleShortcut } from '../../native-chat/pane/routing/use-native-chat-toggle-shortcut'
import { RetainedPaneHost } from '../../tab-group/retained-pane/RetainedPaneHost'
import { TerminalOverlaySlot } from './TerminalOverlaySlot'
import { captureWorkspaceEmptiedReaction } from '../../../lib/workspace/tabs/close/workspace-emptied-reaction'
import { TerminalRestoringPlaceholder } from './TerminalRestoringPlaceholder'
import { useTerminalTabColdParking } from '../parking/lifecycle/use-terminal-tab-cold-parking'
import { isOwnedTab } from '../../../../../shared/workspace-layout/tab-groups/tab-owner'
import {
  useAttachedOwnedTabIds,
  useFocusedOwnedTabIds
} from '@/lib/workspace/tabs/owned/owned-tab-surface-attachments'

type TerminalOverlayAssignment = {
  unifiedTabId: string
  groupId: string
  isActiveInGroup: boolean
  /** Shown by its owner's surface (anchored there), never by a group. */
  owned?: true
}

const EMPTY_TERMINAL_TABS: readonly TerminalTab[] = []
const EMPTY_UNIFIED_TABS: readonly Tab[] = []
const EMPTY_GROUPS: readonly TabGroup[] = []
const EMPTY_ACTIVITY_PORTALS: ActivityTerminalPortalTarget[] = []

const TerminalPaneOverlayLayer = memo(function TerminalPaneOverlayLayer({
  worktreeId,
  worktreePath,
  isWorktreeActive,
  coldParkTerminalPanes = false,
  isForceParked = false,
  shouldMeasureHiddenWorktree = false,
  hiddenTerminalPrewarm = null,
  activityTerminalPortals = EMPTY_ACTIVITY_PORTALS,
  backgroundMountTabIds = null,
  activationDeferredMountTabIds = null,
  ownsNativeChatToggleShortcut = true
}: {
  worktreeId: string
  worktreePath: string
  isWorktreeActive: boolean
  coldParkTerminalPanes?: boolean
  /** Retention-budget force-park keeps eviction-exempt tabs mounted. */
  isForceParked?: boolean
  shouldMeasureHiddenWorktree?: boolean
  /** Hover intent: lay out (and later render) group-visible terminals while hidden. */
  hiddenTerminalPrewarm?: HiddenTerminalPrewarm | null
  activityTerminalPortals?: ActivityTerminalPortalTarget[]
  /** Targeted mounts connect only these terminal tabs. */
  backgroundMountTabIds?: ReadonlySet<string> | null
  /** Cold-activation deferred tabs receive immediate parked watcher coverage. */
  activationDeferredMountTabIds?: ReadonlySet<string> | null
  /** Grant global keyboard chords to one workspace even when another overlay workspace remains visible. */
  ownsNativeChatToggleShortcut?: boolean
}): React.JSX.Element | null {
  const { terminalTabs, unifiedTabs, groups, activeGroupId } = useAppStore(
    useShallow((state) => ({
      terminalTabs: state.tabsByWorktree[worktreeId] ?? EMPTY_TERMINAL_TABS,
      unifiedTabs: state.unifiedTabsByWorktree[worktreeId] ?? EMPTY_UNIFIED_TABS,
      groups: state.groupsByWorktree[worktreeId] ?? EMPTY_GROUPS,
      activeGroupId: state.activeGroupIdByWorktree[worktreeId]
    }))
  )
  const focusGroup = useAppStore((state) => state.focusGroup)
  const attachedOwnedTabIds = useAttachedOwnedTabIds()
  const focusedOwnedTabIds = useFocusedOwnedTabIds()
  const consumeSuppressedPtyExit = useAppStore((state) => state.consumeSuppressedPtyExit)

  useNativeChatToggleShortcut(worktreeId, isWorktreeActive && ownsNativeChatToggleShortcut)

  const captureEmptiedReaction = useCallback(
    () => captureWorkspaceEmptiedReaction(worktreeId),
    [worktreeId]
  )

  const backdropActive = useWindowBackdropActive()
  const focusOwningGroup = useCallback(
    (groupId: string) => focusGroup(worktreeId, groupId),
    [focusGroup, worktreeId]
  )

  const groupActiveTabById = useMemo(() => {
    const lookup: Record<string, string | null | undefined> = {}
    for (const group of groups) {
      lookup[group.id] = group.activeTabId
    }
    return lookup
  }, [groups])

  const assignments = useMemo(() => {
    const entries = new Map<string, TerminalOverlayAssignment>()
    for (const tab of unifiedTabs) {
      if (tab.contentType !== 'terminal') {
        continue
      }
      const owned = isOwnedTab(tab)
      entries.set(tab.entityId, {
        unifiedTabId: tab.id,
        groupId: tab.groupId,
        isActiveInGroup: owned
          ? attachedOwnedTabIds.has(tab.id)
          : groupActiveTabById[tab.groupId] === tab.id,
        ...(owned ? { owned: true as const } : {})
      })
    }
    return entries
  }, [attachedOwnedTabIds, groupActiveTabById, unifiedTabs])

  const activeTerminalTabId = useMemo(() => {
    if (!activeGroupId) {
      return null
    }
    for (const [terminalTabId, assignment] of assignments) {
      if (assignment.groupId === activeGroupId && assignment.isActiveInGroup) {
        return terminalTabId
      }
    }
    return null
  }, [activeGroupId, assignments])

  const parkedTerminalTabIds = useTerminalTabColdParking({
    worktreeId,
    terminalTabs,
    assignments,
    isWorktreeActive,
    activeTerminalTabId,
    coldParkTerminalPanes,
    isForceParked,
    shouldMeasureHiddenWorktree,
    activityTerminalPortals,
    activationDeferredMountTabIds
  })

  if (!worktreePath) {
    return null
  }

  return (
    <>
      {terminalTabs.map((terminalTab) => {
        const assignment = assignments.get(terminalTab.id)
        const isVisible = Boolean(isWorktreeActive && assignment?.isActiveInGroup)
        if (!shouldMountBackgroundWorktreeTab(backgroundMountTabIds, terminalTab.id)) {
          // Only startup holds remain visible here; other visible deferred tabs are admitted in this render.
          return isVisible ? (
            <RetainedPaneHost
              key={terminalTab.id}
              groupId={assignment?.groupId}
              isVisible
              onFocusOwningGroup={focusOwningGroup}
            >
              <TerminalRestoringPlaceholder />
            </RetainedPaneHost>
          ) : null
        }
        // An owned terminal is active only while the user acts in it or its owner asks.
        const isActive = Boolean(
          isVisible &&
          (assignment?.owned
            ? focusedOwnedTabIds.has(assignment.unifiedTabId)
            : assignment?.groupId === activeGroupId)
        )
        // Its pane stays in the owner's surface: Activity never borrows it.
        const activityTerminalPortal = assignment?.owned
          ? null
          : findActivityTerminalPortal(activityTerminalPortals, {
              worktreeId,
              tabId: terminalTab.id
            })
        if (parkedTerminalTabIds.has(terminalTab.id)) {
          return null
        }
        return (
          <TerminalOverlaySlot
            key={terminalTab.id}
            terminalTabId={terminalTab.id}
            terminalGeneration={terminalTab.generation}
            worktreeId={worktreeId}
            worktreePath={worktreePath}
            startupCwd={terminalTab.startupCwd}
            groupId={assignment?.groupId}
            isWorktreeActive={isWorktreeActive}
            isVisible={isVisible}
            isActive={isActive}
            hiddenPrewarm={assignment?.isActiveInGroup === true ? hiddenTerminalPrewarm : null}
            // Why not over a backdrop: group dimming also fades terminal and chat text.
            dimmed={
              !assignment?.owned && groups.length > 1 && isVisible && !isActive && !backdropActive
            }
            owned={assignment?.owned === true}
            activityTerminalPortal={activityTerminalPortal}
            onFocusOwningGroup={focusOwningGroup}
            consumeSuppressedPtyExit={consumeSuppressedPtyExit}
            captureEmptiedReaction={captureEmptiedReaction}
          />
        )
      })}
    </>
  )
})

export default TerminalPaneOverlayLayer
