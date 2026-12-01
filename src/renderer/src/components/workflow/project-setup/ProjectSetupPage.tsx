import type React from 'react'
import { useCallback, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { WorkflowCard, WorkflowPage } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { WorkspaceInstructionsNote } from '../workspace-kit/WorkspaceKitStatus'
import { SetupProgressBanner } from '../overview/SetupProgressBanner'
import { guidedSetupAllowed } from '../../../../../shared/workflow/workspace-setup-state'
import { ProjectSetupSettingsPage } from './ProjectSetupSettingsPage'
import { GuidedSetupWizard } from './wizard/GuidedSetupWizard'
import { SettingsRecoveryPage } from './settings/SettingsRecoveryPage'
import { normalizeRuntimePathForComparison } from '../../../../../shared/file-access/cross-platform-path'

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
  const finishGuided = useCallback(() => setGuidedAgain(false), [])
  // A settings session belongs to the settings page whatever the file now reads (3.11); it never lands in the wizard.
  const settingsSession = useAppStore((s) => {
    const session = s.workspaceSetupByWorkspace[view.root.key]
    return (
      session?.mode === 'settings' &&
      normalizeRuntimePathForComparison(session.rootPath) ===
        normalizeRuntimePathForComparison(view.root.rootPath)
    )
  })
  // A finished guided run stays on screen until Done, even once the file reads as set up.
  const runOnScreen = useAppStore((s) => {
    const session = s.workspaceSetupByWorkspace[view.root.key]
    return session?.mode === 'guided' && session.apply?.state === 'done'
  })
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
  if (settingsSession) {
    return instructions?.status === 'ready' ? (
      <ProjectSetupSettingsPage
        view={view}
        config={instructions.config}
        onOpenGuidedSetup={() => setGuidedAgain(true)}
      />
    ) : (
      <SettingsRecoveryPage view={view} />
    )
  }
  // A file Orca cannot read or parse wins over any run: repair or retry, progress shown read-only.
  if (kind === 'invalid' || kind === 'unavailable') {
    return <SetupBlockedPage view={view} />
  }
  if (guidedSetupAllowed(view.setupState, guidedAgain) || runOnScreen) {
    return (
      <GuidedSetupWizard
        view={view}
        // On a set-up workspace the guided setup is always a rerun: asked for now, or paused earlier and resumed.
        start={kind === 'not-set-up' ? 'fresh' : 'rerun'}
        onFinished={finishGuided}
      />
    )
  }
  return instructions?.status === 'ready' ? (
    <ProjectSetupSettingsPage
      view={view}
      config={instructions.config}
      onOpenGuidedSetup={() => setGuidedAgain(true)}
    />
  ) : (
    <GuidedSetupWizard view={view} start={null} onFinished={finishGuided} />
  )
}
