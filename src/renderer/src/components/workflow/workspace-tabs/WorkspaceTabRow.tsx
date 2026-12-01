import React, { useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronsRight, Plus, TriangleAlert } from 'lucide-react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { RightSidebarToggle } from '@/app-shell/chrome/RightSidebarToggle'
import { HostRowIcon } from '@/components/host-picker/host-row-icon'
import { selectEphemeralVmWorkspaceRuntime } from '@/store/slices/ephemeral-vm/ephemeral-vm-lifecycle'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { hasCustomTitleBar } from '@/app-shell/chrome/app-window-chrome'
import { WorkspaceTab } from './WorkspaceTab'
import { useWorkspaceTabViews } from './use-workspace-tab-views'
import { useWorkspaceTabShortcuts } from './use-workspace-tab-shortcuts'
import { splitOverflowingTabs } from './workspace-tab-overflow'
import { activateWorkspaceTab } from './workspace-tab-activation'
import { closeWorkspaceTabNow, selectWorkspaceRunningWorktreeIds } from './workspace-tab-close'
import { CloseWorkspaceTabDialog } from './CloseWorkspaceTabDialog'
import { AddRemoteWorkspaceDialog } from './AddRemoteWorkspaceDialog'
import {
  pickLocalFolderAndAddWorkspace,
  workspaceFolderPickHost
} from './add-workspace-from-folder'

const NO_DRAG: React.CSSProperties & { WebkitAppRegion: 'no-drag' } = { WebkitAppRegion: 'no-drag' }
// `.titlebar` pins 36px and a bottom border; follow the header height so Linux tiling's compact chrome keeps the
// row aligned, and let the body frame's top border be the row's lower edge.
const ROW_STYLE: React.CSSProperties = {
  height: 'var(--app-header-height)',
  minHeight: 'var(--app-header-height)',
  borderBottom: 'none'
}
// The + button (size-7) with its gap, and the row's padding (pl-3.5 pr-1.5).
const ADD_BUTTON_SPACE = 28 + 4 + 14 + 6

type CloseRequest = {
  repoId: string
  name: string
  suspendsVm: boolean
  hostId: ExecutionHostId | null
}

/** The window's top row in workspace view (spec T1): workspace tabs, », + and the right-panel toggle. */
export function WorkspaceTabRow({
  reserveCollapsedSidebarHeader,
  showRightSidebarToggle
}: {
  reserveCollapsedSidebarHeader: boolean
  showRightSidebarToggle: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const idPrefix = useId()
  const [focusedRepoId, setFocusedRepoId] = useState<string | null>(null)
  const [closeRequest, setCloseRequest] = useState<CloseRequest | null>(null)
  const [remotePickEnvironmentId, setRemotePickEnvironmentId] = useState<string | null>(null)
  const { tabs, activeRepoId } = useWorkspaceTabViews()
  useWorkspaceTabShortcuts()
  const moveTab = useAppStore((s) => s.moveWorkflowWorkspaceTab)
  const rightSidebarOpen = useAppStore((s) => s.rightSidebarOpen)
  const allTabIds = useAppStore((s) => s.workflowWorkspaceRepoIds)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const node = containerRef.current
    if (!node) {
      return undefined
    }
    const observer = new ResizeObserver(() => setWidth(node.getBoundingClientRect().width))
    observer.observe(node)
    setWidth(node.getBoundingClientRect().width)
    return () => observer.disconnect()
  }, [])
  const { visible, overflow } = splitOverflowingTabs(tabs, activeRepoId, width - ADD_BUTTON_SPACE)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const tabElementId = (repoId: string): string => `${idPrefix}-workspace-tab-${repoId}`
  // The tab stop lives on a rendered tab: the focused one, else the active one, else the first.
  const rovingId =
    (
      visible.find((tab) => tab.repoId === focusedRepoId) ??
      visible.find((tab) => tab.active) ??
      visible[0]
    )?.repoId ?? null
  const tablistRef = useRef<HTMLDivElement | null>(null)
  const keyboardInTablist = useRef(false)
  const visibleKey = visible.map((tab) => tab.repoId).join('\n')
  // A resize or close can unmount the focused tab; keep keyboard focus in the tablist on its tab stop.
  useLayoutEffect(() => {
    const list = tablistRef.current
    // Only when focus was lost (fell to body), never pulled from a terminal or field the user moved to.
    if (keyboardInTablist.current && rovingId && list && document.activeElement === document.body) {
      document.getElementById(`${idPrefix}-workspace-tab-${rovingId}`)?.focus()
    }
  }, [idPrefix, rovingId, visibleKey])

  const requestClose = (repoId: string): void => {
    const tab = tabs.find((entry) => entry.repoId === repoId)
    const state = useAppStore.getState()
    // Close stops what the tab shows: its host's sessions, even when a host twin is the active one.
    const running = selectWorkspaceRunningWorktreeIds(state, repoId, tab?.hostId)
    if (running.length === 0) {
      closeWorkspaceTabNow(repoId)
      return
    }
    setCloseRequest({
      repoId,
      name: tab?.label.name ?? '',
      suspendsVm: running.some((id) => selectEphemeralVmWorkspaceRuntime(state, id) !== null),
      hostId: tab?.hostId ?? null
    })
  }
  const activate = (repoId: string): void => void activateWorkspaceTab(repoId)
  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, repoId: string): void => {
    const index = visible.findIndex((tab) => tab.repoId === repoId)
    const focusAt = (next: number): void => {
      const target = visible[(next + visible.length) % visible.length]
      if (target) {
        event.preventDefault()
        document.getElementById(tabElementId(target.repoId))?.focus()
      }
    }
    if (event.key === 'ArrowRight') {
      focusAt(index + 1)
    } else if (event.key === 'ArrowLeft') {
      focusAt(index - 1)
    } else if (event.key === 'Home') {
      focusAt(0)
    } else if (event.key === 'End') {
      focusAt(visible.length - 1)
    } else if (event.key === 'Delete') {
      event.preventDefault()
      requestClose(repoId)
    }
  }
  const onDragEnd = (event: DragEndEvent): void => {
    const overId = event.over ? String(event.over.id) : null
    if (overId && overId !== event.active.id) {
      moveTab(String(event.active.id), (allTabIds ?? []).indexOf(overId))
    }
  }
  const addWorkspace = (): void => {
    const host = workspaceFolderPickHost()
    if (host.runtimeEnvironmentId) {
      setRemotePickEnvironmentId(host.runtimeEnvironmentId)
      return
    }
    void pickLocalFolderAndAddWorkspace()
  }
  const addLabel = t('workflow.workspaceTabs.add', 'Add workspace')
  const moreLabel = t('workflow.workspaceTabs.more', 'More workspaces')

  return (
    <div className="titlebar shrink-0" style={ROW_STYLE} data-workspace-tab-row="">
      {reserveCollapsedSidebarHeader ? (
        <div
          className="h-full shrink-0"
          style={{ ...NO_DRAG, width: 'var(--collapsed-sidebar-header-width)' }}
        />
      ) : null}
      {/* Tabs take Orca's tab-strip geometry: a drag gap above (0 in compact chrome), then the tab row height.
          pl-3.5 keeps the first tab clear of the body frame's rounded corner. */}
      <div
        ref={containerRef}
        className="flex h-full min-w-0 flex-1 items-stretch gap-1 pt-[calc(var(--app-header-height)-var(--workspace-tab-row-height))] pr-1.5 pl-3.5"
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext
            items={visible.map((tab) => tab.repoId)}
            strategy={horizontalListSortingStrategy}
          >
            <div
              ref={tablistRef}
              onFocus={() => {
                keyboardInTablist.current = true
              }}
              onBlur={(event) => {
                // Unmounting the focused tab blurs with no target; only a real move elsewhere ends it.
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                  keyboardInTablist.current = false
                }
              }}
              role="tablist"
              aria-label={t('workflow.workspaceTabs.label', 'Workspaces')}
              aria-orientation="horizontal"
              // Clips a lone tab in a very narrow column instead of covering » and +.
              className="flex min-w-0 items-stretch overflow-hidden"
            >
              {visible.map((tab, index) => (
                <WorkspaceTab
                  key={tab.repoId}
                  tab={tab}
                  focusable={tab.repoId === rovingId}
                  showSeparator={!tab.active && visible[index + 1]?.active === false}
                  tabElementId={tabElementId(tab.repoId)}
                  onActivate={activate}
                  onClose={requestClose}
                  onFocusTab={setFocusedRepoId}
                  onKeyDown={onTabKeyDown}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        {overflow.length > 0 ? (
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost-muted"
                    size="icon-toolbar"
                    aria-label={moreLabel}
                    className="shrink-0 self-center"
                    style={NO_DRAG}
                    data-workspace-tab-overflow=""
                  >
                    <ChevronsRight className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6}>
                {moreLabel}
              </TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="start" className="max-w-80">
              {overflow.map((tab) => (
                <DropdownMenuItem
                  key={tab.repoId}
                  onSelect={() => activate(tab.repoId)}
                  title={tab.path}
                >
                  {tab.missing ? <TriangleAlert className="size-3.5 text-status-warning" /> : null}
                  <span className="flex min-w-0 flex-col">
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate">{tab.label.name}</span>
                      {tab.label.parentFolder ? (
                        <span className="truncate text-muted-foreground">
                          · {tab.label.parentFolder}
                        </span>
                      ) : null}
                      {tab.hostLabel ? (
                        <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
                          <HostRowIcon hostId={tab.hostId} className="size-3 shrink-0" />
                          <span className="truncate">{tab.hostLabel}</span>
                        </span>
                      ) : null}
                    </span>
                    <span className="truncate font-mono text-2xs text-muted-foreground">
                      {tab.path}
                    </span>
                  </span>
                  {tab.needsAttention ? (
                    <span
                      role="img"
                      aria-label={t(
                        'workflow.workspaceTabs.attention',
                        'An agent is waiting for you'
                      )}
                      className="ml-auto size-1.5 shrink-0 rounded-full bg-agent-question"
                    />
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost-muted"
              size="icon-toolbar"
              aria-label={addLabel}
              className="shrink-0 self-center"
              style={NO_DRAG}
              onClick={addWorkspace}
              data-workspace-tab-add=""
            >
              <Plus className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {addLabel}
          </TooltipContent>
        </Tooltip>
      </div>
      {showRightSidebarToggle && !rightSidebarOpen ? <RightSidebarToggle /> : null}
      {/* Window controls overlay this end unless the open right panel's header holds them. */}
      {hasCustomTitleBar && !(showRightSidebarToggle && rightSidebarOpen) ? (
        <div className="window-controls-titlebar-spacer" />
      ) : null}
      <CloseWorkspaceTabDialog request={closeRequest} onDone={() => setCloseRequest(null)} />
      <AddRemoteWorkspaceDialog
        runtimeEnvironmentId={remotePickEnvironmentId}
        onClose={() => setRemotePickEnvironmentId(null)}
      />
    </div>
  )
}
