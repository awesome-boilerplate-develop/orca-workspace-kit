import type React from 'react'
import { MessageSquare } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { GroupUndoAction } from '../sections/SetupUndoControls'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { RepositoriesResultPane } from '../sections/RepositoriesResultPane'
import { RulesTwoPanes } from '../sections/RulesTwoPanes'

/**
 * Repositories on the settings page (3.3, multi-repo): the step's two panes. The chat lives in the wizard, so the
 * left pane holds a note and Open Repositories chat; the right pane is the step's own preview.
 */
export function SettingsRepositoriesGroup({
  workspaceKey,
  context,
  agentLabel,
  onEdit,
  onRescan,
  onOpenRepositoriesChat
}: {
  workspaceKey: string
  context: WorkspaceSetupSectionContext
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onRescan: () => Promise<WorkspaceScanReport | null>
  onOpenRepositoriesChat: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const title = t('workflow.workspace.repositories', 'Repositories')
  return (
    <SettingsGroup
      title={title}
      description={t(
        'workflow.setup.settings.repositoriesHint',
        'The repositories of this workspace, as .workspace/instructions.md lists them.'
      )}
      action={
        <GroupUndoAction
          context={context}
          scope={{ kind: 'step', step: 'repositories' }}
          what={title}
        />
      }
    >
      <div data-settings-row="" className="py-3" data-settings-block="repositories-panes">
        <RulesTwoPanes
          chat={
            <div className="flex flex-1 flex-col gap-3 rounded-lg border border-border bg-chat-pane px-4 py-3">
              <span className="text-sm font-semibold">
                {t('workflow.setup.chat.rulesTitle', 'Talk to {{agent}}', { agent: agentLabel })}
              </span>
              <p className="text-xs text-muted-foreground">
                {t(
                  'workflow.setup.repos.chatHint',
                  'Ask {{agent}} to describe the repositories, change roles, leave one out, or add one to clone.',
                  { agent: agentLabel }
                )}
              </p>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onOpenRepositoriesChat}
                  data-setup-open-repositories-chat
                >
                  <MessageSquare aria-hidden />
                  {t('workflow.setup.settings.openRepositoriesChat', 'Open Repositories chat')}
                </Button>
              </div>
            </div>
          }
          result={
            <RepositoriesResultPane
              workspaceKey={workspaceKey}
              context={context}
              chatView={null}
              agentLabel={agentLabel}
              onAsk={onOpenRepositoriesChat}
              onEdit={onEdit}
              onRescan={onRescan}
            />
          }
        />
      </div>
    </SettingsGroup>
  )
}
