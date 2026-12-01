import type React from 'react'
import { useEffect, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupApplyRunState } from '../../../../../../shared/workflow/workspace-setup-session'

export type WizardPrimaryAction = {
  label: string
  run: () => void
  busy?: boolean
  /** Another action on the step is the way forward (Start's Describe with … in an empty folder): drawn as outline. */
  quiet?: boolean
} | null

/**
 * Back / Skip step / the primary button, or during Apply: Run in background (focused when the run starts, so Esc and
 * the keyboard keep working), Close on Needs attention, and Done or Retry as the primary.
 */
export function WizardFooter({
  primary,
  primaryRef,
  runState,
  onBack,
  onSkip,
  onRunInBackground,
  onCloseRun
}: {
  primary: WizardPrimaryAction
  primaryRef: React.RefObject<HTMLButtonElement | null>
  runState: WorkspaceSetupApplyRunState | null
  onBack: (() => void) | null
  onSkip: (() => void) | null
  onRunInBackground: () => void
  onCloseRun: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const backgroundRef = useRef<HTMLButtonElement>(null)
  const running = runState === 'running'
  useEffect(() => {
    if (running) {
      backgroundRef.current?.focus({ preventScroll: true })
    }
  }, [running])
  return (
    <footer className="border-t border-border px-8 py-3">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2">
        {onBack ? (
          <Button type="button" variant="ghost" onClick={onBack}>
            {t('workflow.setup.back', 'Back')}
          </Button>
        ) : null}
        {runState === 'needs-attention' ? (
          <Button type="button" variant="ghost" onClick={onCloseRun}>
            {t('workflow.setup.close', 'Close')}
          </Button>
        ) : null}
        <div className="flex-1" />
        {running ? (
          <Button ref={backgroundRef} type="button" variant="outline" onClick={onRunInBackground}>
            {t('workflow.setup.runInBackground', 'Run in background')}
          </Button>
        ) : null}
        {onSkip ? (
          <Button type="button" variant="secondary" onClick={onSkip}>
            {t('workflow.setup.skipStep', 'Skip step')}
          </Button>
        ) : null}
        {primary ? (
          <Button
            ref={primaryRef}
            type="button"
            variant={primary.quiet ? 'outline' : 'default'}
            data-setup-primary
            aria-busy={primary.busy || undefined}
            onClick={() => {
              if (!primary.busy) {
                primary.run()
              }
            }}
          >
            {primary.busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {primary.label}
          </Button>
        ) : null}
      </div>
    </footer>
  )
}
