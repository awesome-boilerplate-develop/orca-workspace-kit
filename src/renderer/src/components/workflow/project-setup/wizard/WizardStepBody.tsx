import { keepWorkspaceSetupScanCap } from '../engine/workspace-setup-start'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import type React from 'react'
import { MessageSquare } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupKind } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import {
  WORKSPACE_SETUP_STEPS,
  type WorkspaceSetupSession,
  type WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import { AgentInstructionsSection } from '../sections/AgentInstructionsSection'
import { AgentSection } from '../sections/AgentSection'
import { DocsSection } from '../sections/DocsSection'
import { LocalFilesSection } from '../sections/LocalFilesSection'
import { RepositoriesSection } from '../sections/RepositoriesSection'
import { RepositorySection } from '../sections/RepositorySection'
import { RulesSection } from '../sections/RulesSection'
import { SkillsSection } from '../skills/SkillsSection'
import { LanguageSection } from '../sections/LanguageSection'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import { acceptWorkspaceSetupPlanNote } from '../setup-session/workspace-setup-chat-review'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { sendRulesChatMessage } from '../setup-chat/RulesChatTools'
import { workspaceSetupChatAvailability } from '../setup-session/workspace-setup-chat'
import { setupChatMemberCopy } from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import { SetupPlanNotes } from '../setup-chat/SetupPlanNotes'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { WorkSourceSection } from '../work-source/WorkSourceSection'
import { WorkspaceGitSection } from '../sections/WorkspaceGitSection'
import type { WorkspaceSetupAgents } from '../sections/use-workspace-setup-agents'
import { ReviewSummary } from './ReviewSummary'
import { StartStep } from './StartStep'

/** One wizard step's content: the shared section editors over the session's draft. */
export function WizardStepBody({
  workspaceKey,
  chatView,
  stepId,
  session,
  context,
  agents,
  planPending,
  onEdit,
  onGoTo,
  onRescan,
  onChooseFolder,
  onChooseKind,
  onOpenTerminal
}: {
  workspaceKey: string
  /** The setup chat (Step 6D): Start's merge notes, the Rules step's chat tools and table origins. */
  chatView: WorkspaceSetupChatView
  stepId: WorkspaceSetupStepId
  session: WorkspaceSetupSession
  context: WorkspaceSetupSectionContext
  agents: WorkspaceSetupAgents
  /** The host is still being read for the current answers (previews may lag). */
  planPending: boolean
  /** Every member change, applied through `editWorkspaceSetupDraft`. */
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onGoTo: (stepId: WorkspaceSetupStepId) => void
  onRescan: () => Promise<WorkspaceScanReport | null>
  onChooseFolder: () => void
  onChooseKind: (kind: WorkspaceSetupKind) => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const { draft } = session
  const notes = session.chat?.setupPlanNotes ?? []
  const acceptNote = (index: number): void => {
    acceptWorkspaceSetupPlanNote(workspaceKey, index)
  }
  const agentId = chatView.chat?.agent ?? draft.agent.agentId
  const agentLabel =
    agentId && isTuiAgent(agentId)
      ? getAgentLabel(agentId)
      : t('workflow.setup.start.theAi', 'the setup AI')
  switch (stepId) {
    case 'choose-ai':
      return (
        <AgentSection
          value={draft.agent}
          onEdit={onEdit}
          context={context}
          agents={agents}
          onOpenTerminal={onOpenTerminal}
        />
      )
    case 'start':
      return (
        <StartStep
          workspaceKey={workspaceKey}
          session={session}
          chatView={chatView}
          agentLabel={agentLabel}
          onRescan={onRescan}
          onChooseFolder={onChooseFolder}
          onChooseKind={onChooseKind}
          onAcceptNote={acceptNote}
          onGoTo={onGoTo}
          onEdit={onEdit}
        />
      )
    case 'repositories':
      return (
        <div className="flex flex-col gap-4">
          {session.chat === null && WORKSPACE_SETUP_STEPS[draft.kind].includes('start') ? (
            <p className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
              {t('workflow.setup.repos.describeShortcut', 'Rather describe the workspace?')}
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => onGoTo('start')}
                data-setup-describe-shortcut
              >
                <MessageSquare aria-hidden />
                {t('workflow.setup.chat.describeWith', 'Describe with {{agent}}', {
                  agent: agentLabel
                })}
              </Button>
            </p>
          ) : null}
          <SetupPlanNotes notes={notes} onAccept={acceptNote} />
          <RepositoriesSection
            value={{ repos: draft.repos, pendingCloneUrls: draft.pendingCloneUrls }}
            onEdit={onEdit}
            context={context}
            onRescan={onRescan}
            onChooseFolder={onChooseFolder}
            onKeepCap={() => keepWorkspaceSetupScanCap(workspaceKey)}
          />
        </div>
      )
    case 'repository':
      return (
        <div className="flex flex-col gap-4">
          <LanguageSection draft={draft} onEdit={onEdit} agentLabel={agentLabel} />
          <RepositorySection value={draft.repos} onEdit={onEdit} context={context} />
        </div>
      )
    case 'workspace-git':
      return <WorkspaceGitSection value={draft.workspaceGit} onEdit={onEdit} context={context} />
    case 'local-files':
      return <LocalFilesSection value={draft.workspaceGit} onEdit={onEdit} context={context} />
    case 'rules':
      return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {session.wizard.skippedStepIds.includes('rules') ? (
            <p className="text-sm text-status-warning-text">
              {t(
                'workflow.setup.rules.skippedNote',
                'Skipped: no rules are added. Agents follow AGENTS.md and the instructions as they are.'
              )}
            </p>
          ) : null}
          <RulesSection
            undoKey={session.setupId}
            value={draft.rules}
            onEdit={onEdit}
            context={context}
            agentLabel={agentLabel}
            highlights={chatView.ruleHighlights}
            onPlaceRule={
              workspaceSetupChatAvailability(workspaceKey) === null
                ? (row) =>
                    // The id the agent knows the row by, so its answer moves this row and adds none.
                    void sendRulesChatMessage(
                      workspaceKey,
                      setupChatMemberCopy(
                        workspaceSetupResolvedLanguage(draft).prompt,
                        'placeRule',
                        { rule: row.title, id: row.planIds?.at(-1) ?? row.id }
                      )
                    )
                : null
            }
          />
        </div>
      )
    case 'skills':
      return (
        <SkillsSection
          workspaceKey={workspaceKey}
          setupId={session.setupId}
          value={draft.skills}
          onEdit={onEdit}
          context={context}
          chatView={chatView}
          agentLabel={agentLabel}
        />
      )
    case 'docs':
      return (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground" data-setup-docs-lead>
            {t(
              'workflow.setup.docsStep.lead',
              'Where agents read your team’s knowledge. Rules come next, and {{agent}} can read this knowledge to suggest rules from it.',
              { agent: agentLabel }
            )}
          </p>
          <SetupPlanNotes notes={notes} only="team-docs" onAccept={acceptNote} />
          <DocsSection value={draft.docs} onEdit={onEdit} context={context} />
        </div>
      )
    case 'work-source':
      return (
        <WorkSourceSection
          value={{ workSource: draft.workSource, flow: draft.workSourceFlow }}
          onEdit={onEdit}
          context={context}
          onOpenTerminal={onOpenTerminal}
        />
      )
    case 'agent-instructions':
      return (
        <AgentInstructionsSection
          value={draft.agentInstructions}
          onEdit={onEdit}
          context={context}
        />
      )
    case 'review-apply':
      return (
        <ReviewSummary
          draft={draft}
          skippedStepIds={session.wizard.skippedStepIds}
          plan={context.plan}
          pending={planPending}
          onChange={onGoTo}
        />
      )
  }
}
