import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { WorkflowCard, WorkflowPage } from '../../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { WorkspaceInstructionsNote } from '../../workspace-kit/WorkspaceKitStatus'
import { dropWorkspaceSettings } from '../engine/workspace-settings-session'

/**
 * Unsaved settings edits whose `.workspace/instructions.md` is now missing, invalid or unreadable: they cannot be
 * applied to it, and the guided setup never adopts them. The member repairs the file (the edits come back) or
 * discards them.
 */
export function SettingsRecoveryPage({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const key = view.root.key
  const running = useAppStore((s) => s.workspaceSetupByWorkspace[key]?.apply?.state === 'running')
  return (
    <WorkflowPage
      testId="project-setup-settings-recovery"
      density="settings"
      title={t('workflow.menu.projectSetup', 'Project Setup')}
      subtitle={view.root.name}
    >
      <WorkflowCard title={t('workflow.setup.settings.recoveryTitle', 'Unsaved settings on hold')}>
        <p className="text-sm">
          {t(
            'workflow.setup.settings.recoveryLead',
            'You have unsaved setting changes, but the settings file can no longer be used. Repair or restore it to keep editing, or discard the changes.'
          )}
        </p>
        <WorkspaceInstructionsNote view={view} />
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={running}
            onClick={() => dropWorkspaceSettings(key)}
          >
            {t('workflow.setup.settings.discardChanges', 'Discard unsaved changes')}
          </Button>
        </div>
      </WorkflowCard>
    </WorkflowPage>
  )
}
