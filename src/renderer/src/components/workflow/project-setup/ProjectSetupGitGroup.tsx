import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsRow } from '@/components/settings/form-controls/SettingsFormControls'
import type { WorkspaceInstructionsConfig } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { GITIGNORE_FILE, LOCAL_EXCLUDE_FILE } from '../workspace-kit/workspace-kit-snapshot'
import { RetryButton, WarningText, WorkspaceGitText } from '../workspace-kit/WorkspaceKitStatus'
import { WorkspaceRootFileButton } from './WorkspaceRootFileButton'

/** What the file on disk shows about Orca's ignore block; it reports a read, never assumes setup wrote it. */
function ExclusionStatus({
  view,
  file
}: {
  view: WorkflowWorkspaceView
  file: string
}): React.JSX.Element | null {
  const t = useTranslate()
  switch (view.snapshot?.gitExclusion) {
    case 'present':
      return (
        <span>
          {t('workflow.setup.exclusionPresent', "Orca's block is in {{file}}.", { file })}
        </span>
      )
    case 'missing':
      return (
        <WarningText inline>
          {t('workflow.setup.exclusionMissing', '{{file}} has no Orca block.', { file })}
        </WarningText>
      )
    case 'unavailable':
      return (
        <WarningText inline>
          {t('workflow.setup.exclusionUnavailable', "Couldn't read {{file}} from the host.", {
            file
          })}
        </WarningText>
      )
    case 'not-applicable':
    case undefined:
      return null
  }
}

/** Workspace Git (multi-repo) or Local files (single-repo), read-only (add-workspace spec 3.11). */
export function ProjectSetupGitGroup({
  view,
  config
}: {
  view: WorkflowWorkspaceView
  config: WorkspaceInstructionsConfig
}): React.JSX.Element {
  const t = useTranslate()
  const single = config.kind === 'single-repo'
  const unavailable = view.snapshot?.gitExclusion === 'unavailable'
  const retry = unavailable ? <RetryButton view={view} /> : null
  if (single) {
    return (
      <SettingsGroup title={t('workflow.setup.localFiles', 'Local files')}>
        <SettingsRow
          label={t('workflow.setup.keptOutOfGit', "Kept out of the team's Git")}
          description={
            <>
              {t(
                'workflow.setup.keptOutOfGitHint',
                'Setup lists .workspace/ and .personal-docs/ in {{file}} on this computer.',
                { file: LOCAL_EXCLUDE_FILE }
              )}{' '}
              <ExclusionStatus view={view} file={LOCAL_EXCLUDE_FILE} />
            </>
          }
          control={retry}
        />
      </SettingsGroup>
    )
  }
  return (
    <SettingsGroup title={t('workflow.setup.workspaceGit', 'Workspace Git')}>
      <SettingsRow
        label={t('workflow.setup.gitStatus', 'Status')}
        description={<WorkspaceGitText view={view} />}
        control={null}
      />
      <SettingsRow
        label={GITIGNORE_FILE}
        description={
          <>
            {t(
              'workflow.setup.gitignoreHint',
              'Setup adds an Orca block that ignores child repositories and secret files.'
            )}{' '}
            <ExclusionStatus view={view} file={GITIGNORE_FILE} />
          </>
        }
        control={
          retry ?? (
            <WorkspaceRootFileButton
              view={view}
              relativePath={GITIGNORE_FILE}
              label={GITIGNORE_FILE}
            />
          )
        }
      />
    </SettingsGroup>
  )
}
