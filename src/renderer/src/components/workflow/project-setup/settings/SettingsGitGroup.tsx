import type React from 'react'
import { SquareTerminal } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import { LocalFilesSection } from '../sections/LocalFilesSection'
import type { WorkspaceSetupSectionProps } from '../sections/setup-section-props'
import { WorkspaceGitSection } from '../sections/WorkspaceGitSection'
import { SettingsEditorBlock } from './SettingsEditorBlock'

const ADD_REMOTE_COMMAND = 'git remote add origin <url>'

/**
 * Workspace Git (multi-repo) or Local files (single-repo) on the settings page: the wizard's editors show the Git
 * state and Orca's block as Apply would leave it. Orca has no remote editor, so Add remote points to the terminal.
 */
export function SettingsGitGroup({
  value,
  onEdit,
  context,
  onOpenTerminal
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['workspaceGit']> & {
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const git = context.facts?.git ?? null
  if (context.draft.kind === 'single-repo') {
    return (
      <SettingsEditorBlock
        block="local-files"
        title={t('workflow.setup.localFiles', 'Local files')}
      >
        <LocalFilesSection value={value} onEdit={onEdit} context={context} />
      </SettingsEditorBlock>
    )
  }
  const noRemote = git?.state === 'root' && !git.remoteUrl
  return (
    <SettingsEditorBlock
      block="workspace-git"
      title={t('workflow.setup.workspaceGit', 'Workspace Git')}
      action={
        noRemote ? (
          <Button type="button" size="sm" variant="ghost" onClick={onOpenTerminal}>
            <SquareTerminal aria-hidden />
            {t('workflow.setup.settings.addRemote', 'Add remote…')}
          </Button>
        ) : null
      }
    >
      <WorkspaceGitSection value={value} onEdit={onEdit} context={context} />
      {noRemote ? (
        <p className="text-xs text-muted-foreground">
          {t(
            'workflow.setup.settings.addRemoteHint',
            'Aurox does not add remotes yet. Add remote opens a terminal at the root; run:'
          )}{' '}
          <code className="font-mono">{ADD_REMOTE_COMMAND}</code>
        </p>
      ) : null}
    </SettingsEditorBlock>
  )
}
