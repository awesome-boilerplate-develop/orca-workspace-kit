import type React from 'react'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { patchWorkspaceSetupSession } from '../setup-session/workspace-setup-session-patch'
import { WizardStepRail } from './WizardStepRail'

/** The rail beside the step: open on every step, collapsed only by the member's toggle, kept for this setup. */
export function WizardRailPane({
  view,
  session,
  steps,
  stepId,
  rail,
  changedStepIds,
  onSelect
}: {
  view: WorkflowWorkspaceView
  session: WorkspaceSetupSession
  steps: readonly WorkspaceSetupStepId[]
  stepId: WorkspaceSetupStepId
  rail: React.ComponentProps<typeof WizardStepRail>['rail']
  changedStepIds: ReadonlySet<string>
  onSelect: (stepId: WorkspaceSetupStepId) => void
}): React.JSX.Element {
  const collapsed = session.wizard.railCollapsed === true
  return (
    <div className="hidden @3xl:flex">
      <WizardStepRail
        name={view.root.name}
        path={view.root.rootPath}
        steps={steps}
        currentStepId={stepId}
        reachedStepIds={session.wizard.reachedStepIds}
        changedStepIds={changedStepIds}
        rail={rail}
        locked={session.apply !== null}
        collapsed={collapsed}
        onToggleCollapsed={() =>
          patchWorkspaceSetupSession(view.root.key, session.setupId, (current) => ({
            wizard: { ...current.wizard, railCollapsed: !collapsed }
          }))
        }
        onSelect={onSelect}
      />
    </div>
  )
}
