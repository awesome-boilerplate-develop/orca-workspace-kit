import type React from 'react'
import { Check, Lock } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SidebarToggleIcon } from '@/components/icons/SidebarToggleIcon'
import { keepPaneFocusPressProps } from '@/lib/overlay-interaction/focus-keeping-press'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { partiallySetUpParts, type RailStepParts } from './rail-step-parts'
import { StepPartsRing } from './StepPartsRing'
import { workspaceSetupStepLabel } from '@/store/slices/ui/ui-slice-workspace-setup-actions'

/**
 * Spec 3: the wizard's left rail. Steps reached open on click; later ones are locked; a skipped optional step reads
 * Skipped (amber); a done step with only some parts set up (Docs without team docs) keeps its check and shows a
 * partial ring instead. A rerun of a saved setup (`unlocked`) opens every step with a check, so the member can jump to any.
 * While Apply runs every step is locked. Collapsed, it shrinks to the markers (the step's name moves
 * into a tooltip) and gives its width to the content.
 */
export function WizardStepRail({
  name,
  path,
  steps,
  currentStepId,
  reachedStepIds,
  changedStepIds,
  rail,
  locked,
  collapsed,
  onToggleCollapsed,
  onSelect
}: {
  name: string
  path: string
  steps: readonly WorkspaceSetupStepId[]
  currentStepId: WorkspaceSetupStepId
  reachedStepIds: readonly WorkspaceSetupStepId[]
  /** Update mode: steps with unsaved changes, marked with a dot. */
  changedStepIds: ReadonlySet<string>
  /** `unlocked`: a rerun, every step open; `skippedStepIds`: steps marked Skipped; `parts`: what a step sets up. */
  rail: {
    unlocked: boolean
    skippedStepIds: readonly WorkspaceSetupStepId[]
    parts: RailStepParts
  }
  locked: boolean
  collapsed: boolean
  onToggleCollapsed: () => void
  onSelect: (stepId: WorkspaceSetupStepId) => void
}): React.JSX.Element {
  const t = useTranslate()
  const { unlocked, skippedStepIds, parts } = rail
  const toggleLabel = collapsed
    ? t('workflow.setup.rail.expand', 'Show setup steps')
    : t('workflow.setup.rail.collapse', 'Hide setup steps')
  const furthest = Math.max(...reachedStepIds.map((id) => steps.indexOf(id)))
  return (
    <nav
      aria-label={t('workflow.setup.rail.label', 'Setup steps')}
      data-setup-rail={collapsed ? 'collapsed' : 'expanded'}
      className={cn(
        'flex shrink-0 flex-col gap-4 overflow-y-auto border-r border-border py-5 scrollbar-sleek',
        collapsed ? 'w-14 items-center px-2' : 'w-60 px-3'
      )}
    >
      <div className={cn('flex min-w-0 items-start gap-1', collapsed ? 'justify-center' : 'px-2')}>
        {collapsed ? null : (
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-semibold">{name}</span>
            <span className="font-mono text-2xs break-all text-muted-foreground select-text">
              {path}
            </span>
          </div>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              data-setup-rail-toggle=""
              className="sidebar-toggle shrink-0"
              onClick={onToggleCollapsed}
              {...keepPaneFocusPressProps}
              aria-expanded={!collapsed}
              aria-label={toggleLabel}
            >
              <SidebarToggleIcon side="left" size={16} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={6}>
            {toggleLabel}
          </TooltipContent>
        </Tooltip>
      </div>
      <ol className="flex flex-col gap-0.5">
        {steps.map((stepId, index) => {
          const current = stepId === currentStepId
          // A step before the furthest reached one is open: a session saved before Docs moved ahead of Rules (D18).
          const reached = unlocked || index < furthest || reachedStepIds.includes(stepId)
          const skipped = skippedStepIds.includes(stepId)
          const done = unlocked ? !current : reached && !current && index < furthest
          const open = reached && !current && !locked
          const label = workspaceSetupStepLabel(stepId)
          const partial = done && !skipped ? partiallySetUpParts(parts[stepId]) : null
          const skippedParts = partial?.parts.filter((part) => !part.setUp) ?? []
          const partialSummary = partial
            ? t('workflow.setup.rail.partialStep', '{{step}} · {{done}} of {{total}} set up', {
                step: label,
                done: partial.setUpCount,
                total: partial.parts.length
              })
            : null
          const changed = changedStepIds.has(stepId)
          const changedLabel = t('workflow.setup.undo.changed', 'Changed')
          const baseName = !reached
            ? t('workflow.setup.rail.lockedStep', '{{step}} (locked)', { step: label })
            : skipped
              ? t('workflow.setup.rail.skippedStep', '{{step}} · Skipped', { step: label })
              : label
          const collapsedName = changed ? `${baseName} · ${changedLabel}` : baseName
          const partialLabel = partial
            ? t(
                'workflow.setup.rail.partialStepLabel',
                '{{step}}, {{done}} of {{total}} set up: {{skipped}} skipped',
                {
                  step: label,
                  done: partial.setUpCount,
                  total: partial.parts.length,
                  skipped: skippedParts.map((part) => part.label).join(', ')
                }
              )
            : null
          const partsBreakdown = partial ? (
            <span className="flex flex-col gap-0.5">
              {collapsed ? <span>{partialSummary}</span> : null}
              {partial.parts.map((part) => (
                <span key={part.label} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className={cn(
                      'size-1.5 rounded-full',
                      part.setUp ? 'bg-status-success' : 'bg-status-warning'
                    )}
                  />
                  {part.setUp
                    ? t('workflow.setup.rail.partSetUp', '{{part}} · set up', { part: part.label })
                    : t('workflow.setup.rail.partSkipped', '{{part}} · skipped', {
                        part: part.label
                      })}
                </span>
              ))}
            </span>
          ) : null
          const marker = done ? (
            <Check className="size-3.5" aria-hidden />
          ) : !reached ? (
            <Lock className="size-3" aria-hidden />
          ) : (
            <span aria-hidden>{index + 1}</span>
          )
          const button = (
            <button
              type="button"
              data-setup-step={stepId}
              data-current={current || undefined}
              aria-current={current ? 'step' : undefined}
              // A collapsed rail shows no name, so the button carries it; the lock is announced either way.
              aria-label={
                partialLabel
                  ? changed
                    ? `${partialLabel} · ${changedLabel}`
                    : partialLabel
                  : collapsed
                    ? collapsedName
                    : undefined
              }
              // The current step stays focusable so its aria-current is announced; locked ones are disabled.
              disabled={!open && !current}
              onClick={() => {
                if (open) {
                  onSelect(stepId)
                }
              }}
              className={cn(
                'flex items-center rounded-md text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                collapsed ? 'size-9 justify-center' : 'w-full gap-2.5 px-2 py-1.5',
                current && 'bg-accent font-medium text-accent-foreground',
                open && 'cursor-pointer hover:bg-accent/60',
                !reached && 'text-muted-foreground',
                !open && !current && 'cursor-default'
              )}
            >
              <span
                className={cn(
                  'relative flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-2xs tabular-nums',
                  current && 'border-foreground/60'
                )}
              >
                {marker}
                {collapsed && partial ? (
                  <StepPartsRing
                    setUpCount={partial.setUpCount}
                    total={partial.parts.length}
                    mini
                  />
                ) : null}
                {collapsed && changed ? (
                  <span
                    aria-hidden
                    className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-theme-accent ring-2 ring-background"
                  />
                ) : null}
                {collapsed && skipped ? (
                  <span
                    aria-hidden
                    className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-status-warning-text ring-2 ring-background"
                  />
                ) : null}
              </span>
              {collapsed ? null : (
                <>
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {changed ? (
                    <>
                      <span
                        aria-hidden
                        className="size-1.5 shrink-0 rounded-full bg-theme-accent"
                      />
                      <span className="sr-only">{changedLabel}</span>
                    </>
                  ) : null}
                  {skipped ? (
                    <Badge variant="warning">{t('workflow.setup.rail.skipped', 'Skipped')}</Badge>
                  ) : null}
                  {partial ? (
                    <StepPartsRing setUpCount={partial.setUpCount} total={partial.parts.length} />
                  ) : null}
                  {!reached ? (
                    <span className="sr-only">{t('workflow.setup.rail.locked', 'locked')}</span>
                  ) : null}
                </>
              )}
            </button>
          )
          return (
            <li key={stepId}>
              {collapsed || partsBreakdown ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* A disabled button swallows hover; the wrapper keeps the tooltip reachable. */}
                    <span className={collapsed ? 'inline-flex' : 'flex'}>{button}</span>
                  </TooltipTrigger>
                  <TooltipContent side="right" sideOffset={6}>
                    {partsBreakdown ?? (reached ? collapsedName : label)}
                  </TooltipContent>
                </Tooltip>
              ) : (
                button
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
