import { useCallback, useState } from 'react'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupPlanState } from '../engine/use-workspace-setup-plan'
import { workspaceSetupPlanSignature } from '../../../../../../shared/workflow/workspace-setup-plan'
import { stepWaitsForHostFacts } from './wizard-step-gate'

/**
 * A press of Continue or Apply made while the host is still read for the latest answers. Apply remembers the
 * signature of the plan on screen at the press: it may run only if the fresh plan is that same plan.
 */
export type QueuedStepAction =
  | { action: 'continue'; stepId: WorkspaceSetupStepId }
  | { action: 'apply'; stepId: WorkspaceSetupStepId; shownSignature: string | null }

/**
 * Holds the press until the pending read ends; `ready` then hands it back for the caller to take (`cancel`) and
 * carry out on the step it was made on. Navigation and leaving call `cancel`.
 */
export function useQueuedStepAction(planStatus: WorkspaceSetupPlanState['status']): {
  queued: QueuedStepAction | null
  ready: QueuedStepAction | null
  queue: (queued: QueuedStepAction) => void
  cancel: () => void
} {
  const [queued, setQueued] = useState<QueuedStepAction | null>(null)
  const cancel = useCallback(() => setQueued(null), [])
  return {
    queued,
    ready: queued && planStatus !== 'pending' ? queued : null,
    queue: setQueued,
    cancel
  }
}

/** Queues a press made while the host is read for a step that needs its facts; false when it can run now. */
export function queueWhileHostPending(
  plan: Pick<WorkspaceSetupPlanState, 'status' | 'plan'>,
  stepId: WorkspaceSetupStepId,
  action: 'continue' | 'apply',
  queue: (queued: QueuedStepAction) => void
): boolean {
  if (plan.status !== 'pending' || !stepWaitsForHostFacts(stepId)) {
    return false
  }
  queue(
    action === 'apply'
      ? {
          action,
          stepId,
          shownSignature: plan.plan ? workspaceSetupPlanSignature(plan.plan) : null
        }
      : { action, stepId }
  )
  return true
}
