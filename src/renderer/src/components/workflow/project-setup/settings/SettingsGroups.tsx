import { SettingsSkillsGroup } from './SettingsSkillsGroup'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsRow } from '@/components/settings/form-controls/SettingsFormControls'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { PERSONAL_DOCS_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { revealPersonalDocs } from '../../workspace-kit/workspace-root-actions'
import { RetryButton, usePersonalDocsBlockedReason } from '../../workspace-kit/WorkspaceKitStatus'
import { AgentInstructionsSection } from '../sections/AgentInstructionsSection'
import { AgentSection } from '../sections/AgentSection'
import { DocsSection } from '../sections/DocsSection'
import { RepositorySection } from '../sections/RepositorySection'
import { GroupUndoAction } from '../sections/SetupUndoControls'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import type { WorkspaceSetupAgents } from '../sections/use-workspace-setup-agents'
import { SettingsEditorBlock } from './SettingsEditorBlock'
import { SettingsGitGroup } from './SettingsGitGroup'
import { SettingsRepositoriesGroup } from './SettingsRepositoriesGroup'
import { SettingsRulesGroup } from './SettingsRulesGroup'
import { SettingsWorkSourceGroup } from './SettingsWorkSourceGroup'
import { LanguageSection, languageLeadText } from '../sections/LanguageSection'
import { SettingsTopicColumns } from './SettingsTopicColumns'
import type { SettingsTopic } from './settings-topic-tabs'

function PersonalDocsRow({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const blocked = usePersonalDocsBlockedReason(view)
  return (
    <SettingsRow
      label={t('workflow.setup.docsStep.personal', 'Personal docs')}
      description={
        blocked ?? (
          <>
            <span className="font-mono">{PERSONAL_DOCS_DIR}/</span>{' '}
            {t(
              'workflow.setup.docsStep.personalLead',
              'Stories, analysis, plans, NOW.md and evidence. Kept on this machine, out of the team’s Git.'
            )}
          </>
        )
      }
      control={
        view.snapshot?.personalDocs === 'unavailable' ? (
          <RetryButton view={view} />
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={blocked !== null}
            onClick={() => revealPersonalDocs(view.root)}
          >
            {t('workflow.setup.openInExplorer', 'Open in Explorer')}
          </Button>
        )
      }
    />
  )
}

/** One topic's blocks (3.11), each the wizard's own editor over the settings draft. Work Source is its own group. */
export function SettingsGroups({
  topic,
  view,
  setupId,
  context,
  agents,
  onEdit,
  onRescan,
  onOpenTerminal,
  openWizard,
  agentInstructions,
  onAgentInstructionsEdit
}: {
  topic: SettingsTopic
  view: WorkflowWorkspaceView
  /** The settings session's id (null before the first edit). */
  setupId: string | null
  context: WorkspaceSetupSectionContext
  agents: WorkspaceSetupAgents
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onRescan: () => Promise<WorkspaceScanReport | null>
  onOpenTerminal: () => void
  openWizard: (
    stepId: 'repositories' | 'rules' | 'skills' | 'work-source',
    chatMessage?: string
  ) => Promise<boolean>
  /** Shown with the host's Claude check even though the page records none until the member chooses. */
  agentInstructions: WorkspaceSetupDraft['agentInstructions']
  onAgentInstructionsEdit: (edit: WorkspaceSetupMemberEdit) => void
}): React.JSX.Element {
  const t = useTranslate()
  const { draft } = context
  const single = draft.kind === 'single-repo'
  const setupAgent = draft.agent.agentId
  const agentLabel =
    setupAgent && isTuiAgent(setupAgent)
      ? getAgentLabel(setupAgent)
      : t('workflow.setup.settings.ai', 'AI')
  const reposTitle = single
    ? t('workflow.setup.repository', 'Repository')
    : t('workflow.workspace.repositories', 'Repositories')
  switch (topic) {
    case 'agent':
      return (
        <SettingsTopicColumns>
          <SettingsGroup
            title={t('workflow.setup.agent', 'Agent')}
            action={
              <GroupUndoAction
                context={context}
                scope={{ kind: 'step', step: 'settings-agent' }}
                what={t('workflow.setup.agent', 'Agent')}
              />
            }
            description={t(
              'workflow.setup.settings.agentHint',
              'The Setup AI runs setup chats and rule questions. The switch also makes it this workspace’s default agent.'
            )}
          >
            <AgentSection
              value={draft.agent}
              onEdit={onEdit}
              context={context}
              agents={agents}
              onOpenTerminal={onOpenTerminal}
              layout="select"
            />
          </SettingsGroup>
          <SettingsGroup
            title={t('workflow.setup.language.title', 'Language')}
            description={languageLeadText(t, agentLabel)}
          >
            <div data-settings-row="" className="py-3" data-settings-block="language">
              <LanguageSection
                draft={draft}
                onEdit={onEdit}
                agentLabel={agentLabel}
                framed={false}
                hideHeading
              />
            </div>
          </SettingsGroup>
        </SettingsTopicColumns>
      )
    case 'repositories':
      return single ? (
        <SettingsEditorBlock
          block="repositories"
          title={reposTitle}
          action={
            <GroupUndoAction
              context={context}
              scope={{ kind: 'step', step: 'repository' }}
              what={reposTitle}
            />
          }
        >
          <RepositorySection value={draft.repos} onEdit={onEdit} context={context} />
        </SettingsEditorBlock>
      ) : (
        <SettingsRepositoriesGroup
          workspaceKey={view.root.key}
          context={context}
          agentLabel={agentLabel}
          onEdit={onEdit}
          onRescan={onRescan}
          onOpenRepositoriesChat={() => void openWizard('repositories')}
        />
      )
    case 'git':
      return (
        <SettingsGitGroup
          value={draft.workspaceGit}
          onEdit={onEdit}
          context={context}
          onOpenTerminal={onOpenTerminal}
        />
      )
    case 'rules':
      return (
        <SettingsRulesGroup
          view={view}
          draft={draft}
          value={draft.rules}
          context={context}
          agentLabel={agentLabel}
          onEdit={onEdit}
          onOrganize={single ? null : () => void openWizard('rules')}
          onAddRule={(text) => openWizard('rules', text)}
          onOpenRulesChat={() => void openWizard('rules')}
        />
      )
    case 'docs':
      return (
        <SettingsGroup
          title={t('workflow.setup.docs', 'Knowledge')}
          action={
            <GroupUndoAction
              context={context}
              scope={{ kind: 'step', step: 'docs' }}
              what={t('workflow.setup.docs', 'Knowledge')}
            />
          }
        >
          <PersonalDocsRow view={view} />
          {/* A row of the group holding the team docs editor (several fields). */}
          <div data-settings-row="" className="py-3" data-settings-block="docs">
            <DocsSection
              value={draft.docs}
              onEdit={onEdit}
              context={context}
              showPersonalDocs={false}
              columns
            />
          </div>
        </SettingsGroup>
      )
    case 'skills':
      return (
        <SettingsSkillsGroup
          workspaceKey={view.root.key}
          setupId={setupId ?? ''}
          value={draft.skills}
          context={context}
          agentLabel={agentLabel}
          onEdit={onEdit}
          onOpenSkillsChat={() => void openWizard('skills')}
        />
      )
    case 'work-source':
      return <SettingsWorkSourceGroup context={context} onEdit={onEdit} openWizard={openWizard} />
    case 'agent-instructions':
      return (
        <SettingsEditorBlock
          block="agent-instructions"
          title={t('workflow.setup.agentInstructions', 'Agent Instructions')}
          action={
            <GroupUndoAction
              context={context}
              scope={{ kind: 'step', step: 'agent-instructions' }}
              what={t('workflow.setup.agentInstructions', 'Agent Instructions')}
            />
          }
          description={t(
            'workflow.setup.settings.instructionsHintTabs',
            '.workspace/instructions.md is regenerated from the settings in the other tabs when you apply.'
          )}
        >
          <AgentInstructionsSection
            value={agentInstructions}
            onEdit={onAgentInstructionsEdit}
            context={context}
            columns
          />
        </SettingsEditorBlock>
      )
  }
}
