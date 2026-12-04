import type React from 'react'
import { Check } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { WorkSourceStage } from '../../../../../../shared/workflow/workspace-setup-work-source'

const STAGES: readonly WorkSourceStage[] = ['account', 'scope', 'ready']

/** 3.7: Account → Board → Ready. */
export function WorkSourceStepper({ stage }: { stage: WorkSourceStage }): React.JSX.Element {
  const t = useTranslate()
  const labels: Record<WorkSourceStage, string> = {
    account: t('workflow.setup.workSource.stepAccount', 'Account'),
    scope: t('workflow.setup.workSource.stepBoard', 'Board'),
    ready: t('workflow.setup.workSource.stepReady', 'Ready')
  }
  const current = STAGES.indexOf(stage)
  return (
    <ol
      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
      aria-label={t('workflow.setup.workSource.progress', 'Connect board progress')}
    >
      {STAGES.map((id, index) => {
        const done = index < current
        return (
          <li
            key={id}
            aria-current={index === current ? 'step' : undefined}
            className={cn(
              'flex items-center gap-1.5',
              index === current ? 'font-medium text-foreground' : 'text-muted-foreground'
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-5 items-center justify-center rounded-full border border-border text-2xs',
                done && 'border-status-success bg-status-success/15 text-status-success',
                index === current && 'border-foreground'
              )}
            >
              {done ? <Check className="size-3" /> : index + 1}
            </span>
            {labels[id]}
          </li>
        )
      })}
    </ol>
  )
}
