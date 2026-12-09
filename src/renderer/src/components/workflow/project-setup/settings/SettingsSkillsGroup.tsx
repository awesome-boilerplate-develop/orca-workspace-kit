import type React from 'react'
import { MessageSquare } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { GroupUndoAction } from '../sections/SetupUndoControls'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { RulesTwoPanes } from '../sections/RulesTwoPanes'
import { SkillsSection } from '../skills/SkillsSection'

/**
 * Skills & subagents on the settings page (3.11): the Skills step's list and Apply line beside a short note and Open
 * Skills chat, which opens the wizard's step (the chat lives there). Copied subagents are re-copied by Apply when
 * their repository's file changed.
 */
export function SettingsSkillsGroup({
  workspaceKey,
  setupId,
  value,
  context,
  agentLabel,
  onEdit,
  onOpenSkillsChat
}: {
  workspaceKey: string
  setupId: string
  value: WorkspaceSetupDraft['skills']
  context: WorkspaceSetupSectionContext
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onOpenSkillsChat: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <SettingsGroup
      title={t('workflow.setup.step.skills', 'Skills & subagents')}
      description={t(
        'workflow.setup.settings.skillsHint',
        'Skills and subagents of the repositories, linked or copied into the workspace root’s .claude folder.'
      )}
      action={
        <GroupUndoAction
          context={context}
          scope={{ kind: 'step', step: 'skills' }}
          what={t('workflow.setup.step.skills', 'Skills & subagents')}
        />
      }
    >
      <div data-settings-row="" className="py-3" data-settings-block="skills-panes">
        <RulesTwoPanes
          chat={
            <div className="flex flex-1 flex-col gap-3 rounded-lg border border-border bg-chat-pane px-4 py-3">
              <span className="text-sm font-semibold">
                {t('workflow.setup.chat.rulesTitle', 'Talk to {{agent}}', { agent: agentLabel })}
              </span>
              <p className="text-xs text-muted-foreground">
                {t(
                  'workflow.setup.settings.skillsChatHint',
                  'Open the Skills chat to tell {{agent}} what to add or change. The list on the right updates.',
                  { agent: agentLabel }
                )}
              </p>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onOpenSkillsChat}
                  data-setup-open-skills-chat
                >
                  <MessageSquare aria-hidden />
                  {t('workflow.setup.settings.openSkillsChat', 'Open Skills chat')}
                </Button>
              </div>
            </div>
          }
          result={
            <SkillsSection
              workspaceKey={workspaceKey}
              setupId={setupId}
              value={value}
              onEdit={onEdit}
              context={context}
              chatView={null}
              agentLabel={agentLabel}
            />
          }
        />
      </div>
    </SettingsGroup>
  )
}
