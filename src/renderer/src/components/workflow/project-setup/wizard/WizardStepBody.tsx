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
import { RulesSection, type RuleOrigins } from '../sections/RulesSection'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import { AGENTS_MD_FILE } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { acceptWorkspaceSetupPlanNote } from '../setup-session/workspace-setup-chat-review'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { RulesChatTools } from '../setup-chat/RulesChatTools'
import { QueuedRules } from '../setup-chat/QueuedRules'
import { SetupPlanNotes } from '../setup-chat/SetupPlanNotes'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { WorkspaceGitSection } from '../sections/WorkspaceGitSection'
import type { WorkspaceSetupAgents } from '../sections/use-workspace-setup-agents'
import { ReviewSummary } from './ReviewSummary'
import { StartStep } from './StartStep'

/** The table's origin badges come from the rule plan the member last reviewed, never from a newer unreviewed file. */
function ruleOrigins(view: WorkspaceSetupChatView): RuleOrigins | undefined {
  const reviewed = view.reviewedRuleOrigins
  return reviewed ? new Map(Object.entries(reviewed.byId)) : undefined
}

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
  onRescan: () => Promise<string | null>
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
          onChooseKind={onChooseKind}
          onAcceptNote={acceptNote}
          onGoTo={onGoTo}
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
          />
        </div>
      )
    case 'repository':
      return <RepositorySection value={draft.repos} onEdit={onEdit} context={context} />
    case 'workspace-git':
      return <WorkspaceGitSection value={draft.workspaceGit} onEdit={onEdit} context={context} />
    case 'local-files':
      return <LocalFilesSection value={draft.workspaceGit} onEdit={onEdit} context={context} />
    case 'rules':
      return (
        <div className="flex flex-col gap-4">
          {session.wizard.skippedStepIds.includes('rules') ? (
            <p className="text-sm text-status-warning-text">
              {t(
                'workflow.setup.rules.skippedNote',
                'Skipped: no rules are added. Agents follow AGENTS.md and the instructions as they are.'
              )}
            </p>
          ) : null}
          <QueuedRules
            workspaceKey={workspaceKey}
            session={session}
            view={chatView}
            agentLabel={agentLabel}
          />
          <RulesSection
            value={draft.rules}
            onEdit={onEdit}
            context={context}
            origins={ruleOrigins(chatView)}
            chatTools={
              <RulesChatTools
                workspaceKey={workspaceKey}
                session={session}
                view={chatView}
                agentLabel={agentLabel}
                organize={
                  draft.kind === 'multi-repo' && context.facts?.files[AGENTS_MD_FILE]?.text != null
                }
              />
            }
          />
        </div>
      )
    case 'docs':
      return (
        <div className="flex flex-col gap-4">
          <SetupPlanNotes notes={notes} only="team-docs" onAccept={acceptNote} />
          <DocsSection value={draft.docs} onEdit={onEdit} context={context} />
        </div>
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
          onEdit={onEdit}
        />
      )
  }
}
