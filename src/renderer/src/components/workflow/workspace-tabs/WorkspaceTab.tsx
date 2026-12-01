import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { HostRowIcon } from '@/components/host-picker/host-row-icon'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { WorkspaceTabLabel } from './workspace-tab-membership'
import type { WorkspaceTabSetupBadge } from './workspace-tab-setup-badge'

export type WorkspaceTabView = {
  repoId: string
  path: string
  label: WorkspaceTabLabel
  hostId: ExecutionHostId
  /** A paired server or SSH host's name; null on this computer. */
  hostLabel: string | null
  active: boolean
  missing: boolean
  needsAttention: boolean
  /** Step 5 fills this through selectWorkspaceTabSetupBadge. */
  setupBadge: WorkspaceTabSetupBadge | null
}

/** A workspace tab in Orca's tab-strip style; the active one opens into the framed body below the row. */
export const WorkspaceTab = React.memo(function WorkspaceTab({
  tab,
  focusable,
  showSeparator,
  tabElementId,
  onActivate,
  onClose,
  onFocusTab,
  onKeyDown
}: {
  tab: WorkspaceTabView
  /** The roving tab stop: the only tab (and close button) reachable with Tab. */
  focusable: boolean
  /** Hairline after an inactive tab, hidden next to the active one like Orca's strip borders. */
  showSeparator: boolean
  tabElementId: string
  onActivate: (repoId: string) => void
  onClose: (repoId: string) => void
  onFocusTab: (repoId: string) => void
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>, repoId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.repoId
  })
  const name = tab.label.name
  const style: React.CSSProperties & { WebkitAppRegion: 'no-drag' } = {
    // Tabs only move along the row.
    transform: transform ? `translate3d(${transform.x}px, 0, 0)` : undefined,
    transition,
    WebkitAppRegion: 'no-drag'
  }
  const missingLabel = t('workflow.workspaceTabs.folderMissing', 'Folder not found')
  const attentionLabel = t('workflow.workspaceTabs.attention', 'An agent is waiting for you')
  return (
    <div
      ref={setNodeRef}
      style={style}
      role="presentation"
      data-workspace-tab={tab.repoId}
      data-current={tab.active ? 'true' : undefined}
      className={cn(
        'group/workspace-tab relative flex h-full min-w-36 max-w-60 flex-[0_1_15rem] items-center text-xs select-none',
        // z-10 lifts the active tab over the frame's top border so the tab opens into the body.
        tab.active
          ? 'z-10 rounded-t-md border-x border-t border-border bg-tab-bar text-tab-active-foreground'
          : 'text-tab-inactive-foreground hover:text-tab-active-foreground',
        showSeparator &&
          "after:pointer-events-none after:absolute after:inset-y-2 after:right-0 after:w-px after:bg-border after:content-['']",
        isDragging && 'z-20 opacity-80'
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            // Spread first: dnd-kit's attributes would otherwise turn the tab into a "sortable" button.
            {...attributes}
            {...listeners}
            id={tabElementId}
            type="button"
            role="tab"
            aria-selected={tab.active}
            aria-roledescription={undefined}
            aria-describedby={undefined}
            aria-pressed={undefined}
            tabIndex={focusable ? 0 : -1}
            onClick={() => onActivate(tab.repoId)}
            onFocus={() => onFocusTab(tab.repoId)}
            onKeyDown={(event) => onKeyDown(event, tab.repoId)}
            className={cn(
              'flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-t-md pr-6 pl-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              tab.missing && 'opacity-60'
            )}
          >
            <span className="min-w-0 truncate">{name}</span>
            {tab.label.parentFolder ? (
              <span className="shrink-[2] truncate text-muted-foreground">
                · {tab.label.parentFolder}
              </span>
            ) : null}
            {tab.setupBadge ? (
              <span className="shrink-0 text-2xs text-muted-foreground">
                {tab.setupBadge === 'setup'
                  ? t('workflow.workspaceTabs.setupBadge', 'Setup')
                  : tab.setupBadge === 'applying'
                    ? t('workflow.workspaceTabs.applyingBadge', 'Applying…')
                    : t('workflow.workspaceTabs.settingUpBadge', 'Setting up')}
              </span>
            ) : null}
            {tab.hostLabel ? (
              <span className="flex min-w-0 shrink-[3] items-center gap-1 text-muted-foreground">
                <HostRowIcon hostId={tab.hostId} className="size-3 shrink-0" />
                <span className="truncate">{tab.hostLabel}</span>
              </span>
            ) : null}
            {/* After the name in the DOM so the tab's accessible name starts with the workspace; shown first. */}
            {tab.missing ? (
              <TriangleAlert
                role="img"
                className="order-first size-3.5 shrink-0 text-status-warning"
                aria-label={missingLabel}
              />
            ) : null}
            {tab.needsAttention && !tab.active ? (
              <span
                role="img"
                aria-label={attentionLabel}
                className="order-first size-1.5 shrink-0 rounded-full bg-agent-question"
              />
            ) : null}
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6} className="max-w-96">
          <div className="font-mono text-xs break-all">{tab.path}</div>
          {tab.missing ? <div className="text-muted-foreground">{missingLabel}</div> : null}
        </TooltipContent>
      </Tooltip>
      <button
        type="button"
        tabIndex={focusable ? 0 : -1}
        aria-label={t('workflow.workspaceTabs.close', 'Close {{name}}', { name })}
        data-workspace-tab-close=""
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          onClose(tab.repoId)
        }}
        // Matches SortableTabCloseButton: always shown on the active tab, on hover or focus otherwise.
        className={cn(
          'absolute right-1.5 flex size-4 items-center justify-center rounded-sm outline-none hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          tab.active
            ? 'text-muted-foreground'
            : 'text-transparent group-focus-within/workspace-tab:text-muted-foreground group-hover/workspace-tab:text-muted-foreground'
        )}
      >
        <X className="size-3" />
      </button>
    </div>
  )
})
