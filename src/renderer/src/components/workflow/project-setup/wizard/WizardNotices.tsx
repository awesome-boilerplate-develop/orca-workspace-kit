import type React from 'react'
import { useEffect, useRef } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { motionSafeScrollBehavior } from '@/hooks/theme/usePrefersReducedMotion'
import { WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import type { WizardAlert } from './wizard-step-gate'

/**
 * The top of a step: a host that cannot apply (SSH), a failed host read with Retry, and the D19 alert. The alert is
 * re-created on each attempt so screen readers announce it again, and scrolled into view for sighted members.
 */
export function WizardNotices({
  hostProblem,
  readError,
  onRetryRead,
  alert,
  attempt
}: {
  hostProblem: string | null
  readError: string | null
  onRetryRead: () => void
  alert: WizardAlert | null
  attempt: number
}): React.JSX.Element {
  const t = useTranslate()
  const alertRef = useRef<HTMLDivElement>(null)
  const shown = alert !== null
  useEffect(() => {
    if (shown && attempt > 0) {
      alertRef.current?.scrollIntoView({ block: 'nearest', behavior: motionSafeScrollBehavior() })
    }
  }, [attempt, shown])
  return (
    <>
      {hostProblem ? (
        <div className="rounded-lg border border-status-warning-border bg-status-warning-background px-4 py-3">
          <WarningText>{hostProblem}</WarningText>
        </div>
      ) : null}
      {readError ? (
        <div className="flex flex-wrap items-center gap-2">
          <WarningText>
            {t('workflow.setup.readFailed', 'Aurox could not read this workspace: {{error}}', {
              error: readError
            })}
          </WarningText>
          <Button type="button" size="xs" variant="outline" onClick={onRetryRead}>
            {t('workflow.workspace.retry', 'Retry')}
          </Button>
        </div>
      ) : null}
      {alert ? (
        <div
          ref={alertRef}
          key={attempt}
          role="alert"
          data-setup-alert
          className="scroll-mt-4 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
        >
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {alert.text}
            {alert.actions?.map((action) => (
              <Button
                key={action.label}
                type="button"
                size="xs"
                variant="outline"
                onClick={action.run}
                data-setup-alert-action
              >
                {action.label}
              </Button>
            ))}
          </p>
          {alert.details.length > 0 ? (
            <ul className="mt-1.5 list-disc pl-5 text-xs">
              {alert.details.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
