// Review & Apply's Apply (3.9): runs the plan on screen, or says why not (D19 alert at the top of the step).
import { translate } from '@/i18n/i18n'
import { workspaceSetupPlanSignature } from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupPlanState } from '../engine/use-workspace-setup-plan'
import { startWorkspaceSetupApply } from '../engine/workspace-setup-apply-runner'
import { isWorkspaceSetupViewOnScreen } from '../engine/workspace-setup-apply-state'
import type { WizardAlert } from './wizard-step-gate'

/**
 * `started`, or the refusal to show (null: the step's own blocker says it). `shownSignature`: the plan on screen
 * when a queued press was made; Apply runs only that plan. The runner never rejects.
 */
export async function startReviewedApply(
  workspaceKey: string,
  args: {
    plan: Pick<WorkspaceSetupPlanState, 'plan' | 'reload'>
    blocker: string | null
    owner: string
    shownSignature?: string | null
  }
): Promise<'started' | { refusal: WizardAlert | null }> {
  if (args.blocker || !args.plan.plan) {
    return { refusal: null }
  }
  const reviewed = workspaceSetupPlanSignature(args.plan.plan)
  if (args.shownSignature !== undefined && args.shownSignature !== reviewed) {
    return {
      refusal: {
        text: translate(
          'workflow.setup.apply.changedSinceReview',
          'Setup changed since you reviewed it. Check the updated list below, then Apply again.'
        ),
        details: []
      }
    }
  }
  const result = await startWorkspaceSetupApply(workspaceKey, {
    foreground: () => isWorkspaceSetupViewOnScreen(args.owner),
    owner: args.owner,
    reviewedSignature: reviewed
  })
  if (result.ok) {
    return 'started'
  }
  if ('problems' in result) {
    return {
      refusal: {
        text: translate('workflow.setup.applyFailed', 'Apply could not start:'),
        details: result.problems.map((problem) => problem.message)
      }
    }
  }
  if (result.stale) {
    args.plan.reload()
  }
  return { refusal: { text: result.message, details: [] } }
}
