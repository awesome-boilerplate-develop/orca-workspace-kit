import { useCallback, useState } from 'react'
import type { WorkspaceSetupStepId } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupPlanState } from '../engine/use-workspace-setup-plan'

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
