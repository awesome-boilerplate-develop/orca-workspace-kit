import type React from 'react'
import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { WorkflowCard, WorkflowPage } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { WorkspaceInstructionsNote } from '../workspace-kit/WorkspaceKitStatus'
import { SetupProgressBanner } from '../overview/SetupProgressBanner'
import { guidedSetupAllowed } from '../../../../../shared/workflow/workspace-setup-state'
import { ProjectSetupSettingsPage } from './ProjectSetupSettingsPage'
import { useWorkspaceSetupWizardPresence } from './engine/use-workspace-setup-wizard-presence'

/** Where the guided setup will run; Phase 1 step 5 replaces this screen with the wizard. */
function GuidedSetupPlaceholder({
  view,
  onClose
}: {
  view: WorkflowWorkspaceView
  onClose: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  useWorkspaceSetupWizardPresence(view.root.key)
  return (
    <WorkflowPage
      testId="project-setup-guided"
      title={t('workflow.menu.projectSetup', 'Project Setup')}
      subtitle={view.root.name}
      action={
        onClose ? (
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            {t('workflow.setup.close', 'Close')}
          </Button>
        ) : null
      }
    >
      <WorkflowCard title={t('workflow.setup.guidedTitle', 'Guided setup')}>
        <p className="text-sm text-muted-foreground">
          {t(
            'workflow.setup.guidedLater',
            'Guided setup arrives in a later build. It will choose an AI, list the repositories, rules and docs, then write .workspace/instructions.md once you apply.'
          )}
        </p>
      </WorkflowCard>
    </WorkflowPage>
  )
}

/** An existing instructions file Orca can't use right now: repair or retry, never a fresh setup over it. */
function SetupBlockedPage({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  return (
    <WorkflowPage
      testId="project-setup-blocked"
      title={t('workflow.menu.projectSetup', 'Project Setup')}
      subtitle={view.root.name}
    >
      <SetupProgressBanner progress={view.setupState.progress} />
      <WorkflowCard title={t('workflow.setup.blockedTitle', 'Setup state unknown')}>
        <WorkspaceInstructionsNote view={view} />
      </WorkflowCard>
    </WorkflowPage>
  )
}

/** Project Setup picks its mode from the setup state (add-workspace spec 3 and 3.11). */
export function ProjectSetupPage({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const [guidedAgain, setGuidedAgain] = useState(false)
  const { kind } = view.setupState
  const instructions = view.snapshot?.instructions
  if (kind === 'checking') {
    return (
      <WorkflowPage
        testId="project-setup-checking"
        title={t('workflow.menu.projectSetup', 'Project Setup')}
        subtitle={view.root.name}
      />
    )
  }
  // A file Orca cannot read or parse wins over any run: repair or retry, progress shown read-only.
  if (kind === 'invalid' || kind === 'unavailable') {
    return <SetupBlockedPage view={view} />
  }
  if (guidedSetupAllowed(view.setupState, guidedAgain)) {
    return (
      <GuidedSetupPlaceholder
        view={view}
        onClose={guidedAgain && !view.setupState.progress ? () => setGuidedAgain(false) : null}
      />
    )
  }
  return instructions?.status === 'ready' ? (
    <ProjectSetupSettingsPage
      view={view}
      config={instructions.config}
      onRunGuidedSetup={() => setGuidedAgain(true)}
    />
  ) : (
    <GuidedSetupPlaceholder view={view} onClose={null} />
  )
}
