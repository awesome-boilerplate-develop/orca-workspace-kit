import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { WorkspaceSetupKind } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import { AgentInstructionsSection } from '../sections/AgentInstructionsSection'
import { AgentSection } from '../sections/AgentSection'
import { DocsSection } from '../sections/DocsSection'
import { LocalFilesSection } from '../sections/LocalFilesSection'
import { RepositoriesSection } from '../sections/RepositoriesSection'
import { RepositorySection } from '../sections/RepositorySection'
import { RulesSection } from '../sections/RulesSection'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { WorkspaceGitSection } from '../sections/WorkspaceGitSection'
import type { WorkspaceSetupAgents } from '../sections/use-workspace-setup-agents'
import { ReviewSummary } from './ReviewSummary'
import { StartStep } from './StartStep'

/** One wizard step's content: the shared section editors over the session's draft. */
export function WizardStepBody({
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
      return <StartStep session={session} onRescan={onRescan} onChooseKind={onChooseKind} />
    case 'repositories':
      return (
        <RepositoriesSection
          value={{ repos: draft.repos, pendingCloneUrls: draft.pendingCloneUrls }}
          onEdit={onEdit}
          context={context}
          onRescan={onRescan}
        />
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
          {(session.pendingChatMessages ?? []).length > 0 ? (
            <div className="flex flex-col gap-1.5" data-setup-pending-chat>
              <h3 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
                {t('workflow.setup.rules.pendingChat', 'Waiting for the setup chat')}
              </h3>
              <ul className="flex flex-col gap-1 text-sm">
                {session.pendingChatMessages?.map((message) => (
                  <li
                    key={message}
                    className="rounded-md bg-muted/40 px-3 py-2 whitespace-pre-wrap"
                  >
                    {message}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                {t(
                  'workflow.setup.rules.pendingChatHint',
                  'The setup chat places these rules once it is available here. Nothing is written until Apply.'
                )}
              </p>
            </div>
          ) : null}
          <RulesSection value={draft.rules} onEdit={onEdit} context={context} />
        </div>
      )
    case 'docs':
      return <DocsSection value={draft.docs} onEdit={onEdit} context={context} />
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
