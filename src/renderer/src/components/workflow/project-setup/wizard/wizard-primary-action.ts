import type { Translate } from '@/i18n/use-translate'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WizardPrimaryAction } from './WizardFooter'

/**
 * The footer's primary button: Continue, Apply on Review, Done once applied, Retry (re-queues skipped steps) when a
 * run needs attention with no failed row; none while a row waits for its own Retry or the run is going.
 */
export function wizardPrimaryAction(
  t: Translate,
  args: {
    run: WorkspaceSetupApplyRun | null
    stepId: WorkspaceSetupStepId
    busy: boolean
    /** Start's Describe with … is the way forward: Continue stays, drawn as outline. */
    quiet?: boolean
    onContinue: () => void
    onApply: () => void
    onDone: () => void
    onRetryRun: () => void
  }
): WizardPrimaryAction {
  const { run } = args
  if (!run) {
    return args.stepId === 'review-apply'
      ? { label: t('workflow.setup.applyButton', 'Apply'), run: args.onApply, busy: args.busy }
      : {
          label: t('workflow.setup.continue', 'Continue'),
          run: args.onContinue,
          busy: args.busy,
          ...(args.quiet ? { quiet: true } : {})
        }
  }
  if (run.state === 'done') {
    return { label: t('workflow.setup.done', 'Done'), run: args.onDone }
  }
  if (run.state === 'needs-attention' && !run.tasks.some((task) => task.status === 'failed')) {
    return {
      label: run.tasks.some((task) => task.status === 'skipped')
        ? t('workflow.setup.run.retrySkipped', 'Retry skipped steps')
        : t('workflow.setup.run.retry', 'Retry'),
      run: args.onRetryRun
    }
  }
  return null
}
