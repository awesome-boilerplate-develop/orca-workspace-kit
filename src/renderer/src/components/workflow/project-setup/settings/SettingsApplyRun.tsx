import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsGroupHeader } from '@/components/settings/section-layout/SettingsGroup'
import type { WorkspaceSetupApplyRun } from '../../../../../../shared/workflow/workspace-setup-session'
import {
  retryWorkspaceSetupApply,
  skipWorkspaceSetupTask
} from '../engine/workspace-setup-apply-runner'
import { ApplyRunView } from '../wizard/ApplyRunView'

/** Apply changes on screen: the wizard's run view over only the rows that write. */
export function SettingsApplyRun({
  workspaceKey,
  run,
  shown,
  owner,
  onOpenTerminal
}: {
  workspaceKey: string
  run: WorkspaceSetupApplyRun
  shown: boolean
  owner: string
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <section className="space-y-3" data-settings-block="apply-run">
      <SettingsGroupHeader title={t('workflow.setup.settings.applyingTitle', 'Applying changes')} />
      <ApplyRunView
        workspaceKey={workspaceKey}
        run={run}
        onScreen={shown}
        owner={owner}
        onRetry={(taskId) => void retryWorkspaceSetupApply(workspaceKey, taskId)}
        onSkip={(taskId) => void skipWorkspaceSetupTask(workspaceKey, taskId)}
        onOpenTerminal={onOpenTerminal}
      />
    </section>
  )
}
