import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { TriangleAlert, X } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { HostRowIcon } from '@/components/host-picker/host-row-icon'
import { Badge } from '@/components/ui/badge'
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

export const WorkspaceTab = React.memo(function WorkspaceTab({
  tab,
  focusable,
  tabElementId,
  onActivate,
  onClose,
  onFocusTab,
  onKeyDown
}: {
  tab: WorkspaceTabView
  /** The roving tab stop: the only tab (and close button) reachable with Tab. */
  focusable: boolean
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
        'group/workspace-tab relative flex h-7 min-w-24 max-w-52 flex-[0_1_13rem] items-center rounded-md transition-colors',
        tab.active
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
        isDragging && 'z-10 opacity-80'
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
              'flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pr-6 pl-2.5 text-left text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              tab.missing && 'opacity-60'
            )}
          >
            <span className="min-w-0 truncate">{name}</span>
            {tab.label.parentFolder ? (
              <span className="shrink-[2] truncate font-normal text-muted-foreground">
                · {tab.label.parentFolder}
              </span>
            ) : null}
            {tab.setupBadge ? (
              <Badge variant="secondary" className="shrink-0">
                {tab.setupBadge === 'setup'
                  ? t('workflow.workspaceTabs.setupBadge', 'Setup')
                  : tab.setupBadge === 'applying'
                    ? t('workflow.workspaceTabs.applyingBadge', 'Applying…')
                    : t('workflow.workspaceTabs.settingUpBadge', 'Setting up')}
              </Badge>
            ) : null}
            {tab.hostLabel ? (
              <span className="flex min-w-0 shrink-[3] items-center gap-1 text-xs font-normal text-muted-foreground">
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
        className={cn(
          'absolute right-1 flex size-5 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          tab.active
            ? 'opacity-100'
            : 'opacity-0 group-hover/workspace-tab:opacity-100 group-focus-within/workspace-tab:opacity-100'
        )}
      >
        <X className="size-3" />
      </button>
    </div>
  )
})
