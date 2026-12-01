import type React from 'react'
import { Check, Lock } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import { workspaceSetupStepLabel } from '@/store/slices/ui/ui-slice-workspace-setup-actions'

/**
 * Spec 3: the wizard's left rail. Steps reached open on click; later ones are locked; a skipped optional step reads
 * Skipped (amber). While Apply runs every step is locked.
 */
export function WizardStepRail({
  name,
  path,
  steps,
  currentStepId,
  reachedStepIds,
  skippedStepIds,
  locked,
  onSelect
}: {
  name: string
  path: string
  steps: readonly WorkspaceSetupStepId[]
  currentStepId: WorkspaceSetupStepId
  reachedStepIds: readonly WorkspaceSetupStepId[]
  skippedStepIds: readonly WorkspaceSetupStepId[]
  locked: boolean
  onSelect: (stepId: WorkspaceSetupStepId) => void
}): React.JSX.Element {
  const t = useTranslate()
  const furthest = Math.max(...reachedStepIds.map((id) => steps.indexOf(id)))
  return (
    <nav
      aria-label={t('workflow.setup.rail.label', 'Setup steps')}
      className="flex w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r border-border px-3 py-5 scrollbar-sleek"
    >
      <div className="flex min-w-0 flex-col gap-0.5 px-2">
        <span className="truncate text-sm font-semibold">{name}</span>
        <span className="font-mono text-2xs break-all text-muted-foreground select-text">
          {path}
        </span>
      </div>
      <ol className="flex flex-col gap-0.5">
        {steps.map((stepId, index) => {
          const current = stepId === currentStepId
          const reached = reachedStepIds.includes(stepId)
          const skipped = skippedStepIds.includes(stepId)
          const done = reached && !current && index < furthest
          const open = reached && !current && !locked
          const label = workspaceSetupStepLabel(stepId)
          const marker = done ? (
            <Check className="size-3.5" aria-hidden />
          ) : !reached ? (
            <Lock className="size-3" aria-hidden />
          ) : (
            <span aria-hidden>{index + 1}</span>
          )
          return (
            <li key={stepId}>
              <button
                type="button"
                data-setup-step={stepId}
                data-current={current || undefined}
                aria-current={current ? 'step' : undefined}
                // The current step stays focusable so its aria-current is announced; locked ones are disabled.
                disabled={!open && !current}
                onClick={() => {
                  if (open) {
                    onSelect(stepId)
                  }
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  current && 'bg-accent font-medium text-accent-foreground',
                  open && 'cursor-pointer hover:bg-accent/60',
                  !reached && 'text-muted-foreground',
                  !open && !current && 'cursor-default'
                )}
              >
                <span
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-2xs tabular-nums',
                    current && 'border-foreground/60'
                  )}
                >
                  {marker}
                </span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {skipped ? (
                  <Badge variant="warning">{t('workflow.setup.rail.skipped', 'Skipped')}</Badge>
                ) : null}
                {!reached ? (
                  <span className="sr-only">{t('workflow.setup.rail.locked', 'locked')}</span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
