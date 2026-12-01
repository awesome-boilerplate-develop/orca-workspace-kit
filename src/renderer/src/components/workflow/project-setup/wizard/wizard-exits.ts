import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import {
  closeWorkspaceSetupApply,
  dismissWorkspaceSetupApply,
  setWorkspaceSetupApplyBackground
} from '../engine/workspace-setup-apply-runner'
import { cancelWorkspaceSetup, workspaceSetupRerunChanged } from '../engine/workspace-setup-start'
import { returnToWorkspaceSettings } from '../engine/workspace-settings-session'

/** The ways out of the wizard: Done or Close after Apply, Run in background, Finish later / Esc, rerun Close. */
export function wizardExits(args: {
  view: WorkflowWorkspaceView
  session: Pick<WorkspaceSetupSession, 'apply' | 'draft' | 'handover'>
  rerun: boolean
  onFinished: () => void
  /** A changed rerun asks before discarding. */
  confirmDiscard: () => void
}): {
  finishRun: (close: boolean) => void
  runInBackground: () => void
  leave: () => void
} {
  const { view, session, rerun, onFinished } = args
  const key = view.root.key
  const run = session.apply
  const runInBackground = (): void => {
    // Synchronous: a run that ends before this view unmounts is already a background run (toast, banner).
    setWorkspaceSetupApplyBackground(key, true)
    view.showItem('overview')
  }
  return {
    finishRun: (close) => {
      if (close && session.handover) {
        // A rerun the settings page handed over gives its edits back there, never drops them.
        void returnToWorkspaceSettings(key)
      } else if (close) {
        closeWorkspaceSetupApply(key)
      } else {
        dismissWorkspaceSetupApply(key)
      }
      view.reload()
      onFinished()
    },
    runInBackground,
    // Finish later (and Esc) pause with the answers kept; a rerun closes, silently when nothing changed.
    leave: () => {
      if (run?.state === 'running') {
        runInBackground()
        return
      }
      if (rerun && !run) {
        if (workspaceSetupRerunChanged(key, session.draft)) {
          args.confirmDiscard()
        } else {
          onFinished()
          void cancelWorkspaceSetup(key).catch(() => undefined)
        }
        return
      }
      view.showItem('overview')
    }
  }
}
