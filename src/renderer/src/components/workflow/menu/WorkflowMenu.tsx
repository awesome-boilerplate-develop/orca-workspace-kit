import React from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowRightLeft,
  ArrowUpDown,
  FileText,
  History,
  Kanban,
  LayoutDashboard,
  ListChecks,
  Settings2,
  SquareKanban,
  type LucideIcon
} from 'lucide-react'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { SidebarSectionHeader } from '@/components/sidebar/SidebarSectionHeader'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME } from '@/components/sidebar/chrome/sidebar-nav-controls'
import {
  resolveWorkflowMenuItemId,
  shippedWorkflowMenuSections,
  type WorkflowMenuGroupId,
  type WorkflowMenuItemId
} from './workflow-menu-catalog'
import { selectActiveWorkflowWorkspaceKey } from './active-workflow-workspace'

const ITEM_ICONS: Record<WorkflowMenuItemId, LucideIcon> = {
  overview: LayoutDashboard,
  board: Kanban,
  'story-plan': ListChecks,
  'local-board': SquareKanban,
  sessions: History,
  handoff: ArrowRightLeft,
  'project-docs': FileText,
  'project-setup': Settings2
}

function useWorkflowMenuLabels(): {
  items: Record<WorkflowMenuItemId, string>
  groups: Record<WorkflowMenuGroupId, string>
} {
  const t = useTranslate()
  return {
    items: {
      overview: t('workflow.menu.overview', 'Overview'),
      board: t('workflow.menu.board', 'Board'),
      'story-plan': t('workflow.menu.storyPlan', 'Story Plan'),
      'local-board': t('workflow.menu.localBoard', 'Local Board'),
      sessions: t('workflow.menu.sessions', 'Sessions'),
      handoff: t('workflow.menu.handoff', 'Handoff'),
      'project-docs': t('workflow.menu.projectDocs', 'Project Docs'),
      'project-setup': t('workflow.menu.projectSetup', 'Project Setup')
    },
    groups: {
      intake: t('workflow.menu.groupIntake', 'Intake'),
      execution: t('workflow.menu.groupExecution', 'Execution')
    }
  }
}

/** Keyboard path for the header drag: swaps the menu and Bots, the same sidebarProjectsFirst flip. */
function WorkflowMenuMoveButton(): React.JSX.Element {
  const t = useTranslate()
  const menuFirst = useAppStore((s) => s.sidebarProjectsFirst)
  const setMenuFirst = useAppStore((s) => s.setSidebarProjectsFirst)
  const buttonRef = React.useRef<HTMLButtonElement>(null)
  const refocusAfterSwapRef = React.useRef(false)
  // Swapping the sections moves this button in the DOM, which drops its focus; put it back.
  React.useLayoutEffect(() => {
    if (refocusAfterSwapRef.current) {
      refocusAfterSwapRef.current = false
      buttonRef.current?.focus()
    }
  }, [menuFirst])
  const label = menuFirst
    ? t('workflow.menu.moveBelowBots', 'Move Workflow below Bots')
    : t('workflow.menu.moveAboveBots', 'Move Workflow above Bots')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={buttonRef}
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          className="text-muted-foreground"
          onClick={() => {
            refocusAfterSwapRef.current = document.activeElement === buttonRef.current
            setMenuFirst(!menuFirst)
          }}
        >
          <ArrowUpDown className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

/** The workflow menu in the left sidebar; remembers the chosen item per workspace. */
export const WorkflowMenu = React.memo(function WorkflowMenu({
  reorderable
}: {
  /** With Bots shown, the header drags (or its move button swaps) the menu and Bots. */
  reorderable: boolean
}): React.JSX.Element {
  const t = useTranslate()
  // Subscribe across this memo boundary so locale changes relabel the menu.
  useTranslation()
  const labels = useWorkflowMenuLabels()
  const workspaceKey = useAppStore(selectActiveWorkflowWorkspaceKey)
  const storedItemId = useAppStore((s) =>
    workspaceKey ? s.workflowMenuByWorkspace[workspaceKey] : undefined
  )
  const setSelection = useAppStore((s) => s.setWorkflowMenuSelection)
  const currentId = workspaceKey ? resolveWorkflowMenuItemId(storedItemId) : null
  const sections = React.useMemo(() => shippedWorkflowMenuSections(), [])
  const groupLabelId = React.useId()
  const menuLabel = t('workflow.menu.title', 'Workflow')

  return (
    <>
      <SidebarSectionHeader
        title={menuLabel}
        sectionId="workflow"
        actions={reorderable ? <WorkflowMenuMoveButton /> : null}
        reorderable={reorderable}
      />
      {/* Own scroller so a short split never lets the rows spill over Bots. */}
      <nav
        aria-label={menuLabel}
        // pt-0.5 keeps the first row's focus ring inside the scroller.
        className="worktree-sidebar-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pt-0.5 pb-2"
        data-workflow-menu=""
      >
        {sections.map((section, index) => {
          const headerId = section.group ? `${groupLabelId}-${section.group}` : undefined
          return (
            <div
              key={`${section.group ?? 'top'}-${index}`}
              role={section.group ? 'group' : undefined}
              aria-labelledby={headerId}
              className={cn('flex flex-col gap-0.5', index > 0 && 'mt-2')}
            >
              {section.group ? (
                <div
                  id={headerId}
                  className="px-2 pt-1 pb-0.5 text-2xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {labels.groups[section.group]}
                </div>
              ) : null}
              {section.items.map((item) => {
                const Icon = ITEM_ICONS[item.id]
                const current = item.id === currentId
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!workspaceKey}
                    data-workflow-menu-item={item.id}
                    data-current={current ? 'true' : undefined}
                    aria-current={current ? 'page' : undefined}
                    onClick={() => {
                      if (workspaceKey) {
                        setSelection(workspaceKey, item.id)
                      }
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] font-medium tracking-tight outline-none transition-colors focus-visible:ring-2 focus-visible:ring-worktree-sidebar-ring disabled:opacity-50',
                      current
                        ? 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
                        : 'text-worktree-sidebar-foreground/60 enabled:hover:bg-worktree-sidebar-accent'
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        !current && SIDEBAR_NAV_DIMMED_ICON_CLASS_NAME
                      )}
                      strokeWidth={current ? 2.25 : 1.75}
                    />
                    <span className="min-w-0 flex-1 truncate">{labels.items[item.id]}</span>
                  </button>
                )
              })}
            </div>
          )
        })}
      </nav>
    </>
  )
})
