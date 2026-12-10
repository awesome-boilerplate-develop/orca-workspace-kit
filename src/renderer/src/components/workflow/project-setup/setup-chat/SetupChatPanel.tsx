import type React from 'react'
import { useState } from 'react'
import { MessageSquare } from 'lucide-react'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { OwnedTabSurface } from '@/components/tab-group/owned-tab/OwnedTabSurface'
import { getAgentLabel } from '@/lib/agent-catalog/agent-catalog'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import { isTuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import {
  changeWorkspaceSetupChatAgent,
  sendWorkspaceSetupChat,
  startWorkspaceSetupChat,
  workspaceSetupChatAvailability
} from '../setup-session/workspace-setup-chat'
import { clearRefusal } from '../setup-session/workspace-setup-chat-context'
import { editPendingChatText } from '../setup-session/workspace-setup-session-patch'
import {
  confirmQueuedRulesDelivered,
  resetQueuedRulesAfterDismiss,
  sendQueuedSetupChatRules
} from '../setup-session/workspace-setup-chat-queued-rules'
import { confirmSetupAnswersPasted } from '../setup-session/workspace-setup-chat-answers'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import {
  setupAgentIsTerminalOnly,
  type WorkspaceSetupAgent
} from '../sections/use-workspace-setup-agents'
import { openAgentSignIn, SIGN_IN_AWARE_AGENTS } from '../sections/workspace-setup-agent-sign-in'
import { setupChatPhaseText, setupChatRefusalCopy } from './setup-chat-status'
import type { WizardSetupChat } from './use-setup-chat-lifecycle'
import { SetupChatRefusal } from './SetupChatRefusal'
import { SetupChatDescribe } from './SetupChatDescribe'
import { scannedRepos } from '../wizard/StartStep'
import { RulesChatTools } from './RulesChatTools'
import { SkillsChatTools } from './SkillsChatTools'
import { RepositoriesChatTools } from './RepositoriesChatTools'
import { QueuedRules } from './QueuedRules'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'
import { useRulesTeamDocsSources } from '../setup-session/rules-team-docs-sources'
import { RulesTeamDocsBlock } from './RulesTeamDocsBlock'

/** A chat the agent has runs in Orca's native chat; one without runs its terminal UI, not verified here yet. */
function untested(
  surface: 'chat' | 'terminal' | null,
  agent: TuiAgent | null,
  agents: readonly WorkspaceSetupAgent[] | null
): boolean {
  if (surface) {
    return surface === 'terminal'
  }
  return setupAgentIsTerminalOnly(agents, agent)
}

type Busy = 'retry' | 'start' | null

/**
 * The setup chat inside Project Setup (3.2 Start, 3.5 Rules, 3.12): the hidden session's own chat or terminal pane,
 * with what the session is doing, the plan's state and each refusal's way forward. Lives outside the step's scroll
 * area (the pane overlays this rectangle). Leaving the step only hides the pane (D17): the agent keeps running.
 */
export function SetupChatPanel({
  workspaceKey,
  chat,
  session,
  accountsHost,
  agents,
  organize,
  onGoTo,
  onOpenTerminal
}: {
  workspaceKey: string
  chat: WizardSetupChat
  session: WorkspaceSetupSession
  /** Whose sign-in to open; null (SSH, WSL) signs in from a terminal at the root. */
  accountsHost: RuntimeClientTarget | null
  /** The detected agents, for whether the chosen one has a native chat here. */
  agents: readonly WorkspaceSetupAgent[] | null
  /** Rules: a multi-repo AGENTS.md to organize (its chip comes first). */
  organize: boolean
  onGoTo: (stepId: WorkspaceSetupStepId) => void
  onOpenTerminal: () => void
}): React.JSX.Element | null {
  return chat.step ? (
    <ChatPanel
      workspaceKey={workspaceKey}
      stepId={chat.step}
      session={session}
      view={chat.view}
      tabId={chat.tabId}
      accountsHost={accountsHost}
      agents={agents}
      organize={organize}
      onGoTo={onGoTo}
      onOpenTerminal={onOpenTerminal}
    />
  ) : null
}

function ChatPanel({
  workspaceKey,
  stepId,
  session,
  view,
  tabId,
  accountsHost,
  agents,
  organize,
  onGoTo,
  onOpenTerminal
}: {
  workspaceKey: string
  stepId: 'start' | 'repositories' | 'rules' | 'skills'
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  tabId: string | null
  accountsHost: RuntimeClientTarget | null
  agents: readonly WorkspaceSetupAgent[] | null
  organize: boolean
  onGoTo: (stepId: WorkspaceSetupStepId) => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [busy, setBusy] = useState<Busy>(null)
  const rules = stepId === 'rules'
  const skills = stepId === 'skills'
  const repositories = stepId === 'repositories'
  const paned = rules || skills || repositories
  const chosen = session.draft.agent.agentId
  const chosenAgent = chosen && isTuiAgent(chosen) ? chosen : null
  const recorded = view.chat?.agent ?? null
  const agent = recorded && isTuiAgent(recorded) ? recorded : chosenAgent
  const agentLabel = agent ? getAgentLabel(agent) : t('workflow.setup.start.theAi', 'the setup AI')
  const unavailable = workspaceSetupChatAvailability(workspaceKey)
  const teamDocsSources = useRulesTeamDocsSources(workspaceKey, session.draft)
  const refusal = unavailable ?? view.refusal

  const run = (kind: Exclude<Busy, null>, action: () => Promise<unknown>): void => {
    setBusy(kind)
    void action().finally(() => setBusy(null))
  }
  const manualFor = refusal?.manualFor ?? null
  const retry = (): void =>
    run('retry', () => {
      if (refusal?.reason === 'manual-delivery') {
        // The terminal agent may have exited to its shell: start it again (its new prompt is shown to paste).
        return startWorkspaceSetupChat(workspaceKey, { restart: true })
      }
      if (refusal?.action === 'change-ai' && chosenAgent) {
        return changeWorkspaceSetupChatAgent(workspaceKey, chosenAgent)
      }
      if (stepId === 'skills' && !view.chat?.skillsStarted) {
        return sendWorkspaceSetupChat(workspaceKey, { kind: 'start-skills' })
      }
      if (stepId === 'rules' && !view.chat?.rulesStarted) {
        return (session.pendingChatMessages ?? []).length > 0
          ? sendQueuedSetupChatRules(workspaceKey, { explicit: true })
          : sendWorkspaceSetupChat(workspaceKey, { kind: 'organize-rules' })
      }
      return startWorkspaceSetupChat(workspaceKey)
    })
  // Start's chat begins only with the composer's first message (3.2); the text stays in the session until a launch takes it.
  const describe = (text: string): Promise<boolean> => {
    editPendingChatText(workspaceKey, 'pendingDescription', text)
    setBusy('start')
    return startWorkspaceSetupChat(workspaceKey)
      .then((result) => result.ok || result.refusal.reason === 'manual-delivery')
      .finally(() => setBusy(null))
  }
  const dismiss = (): void => {
    clearRefusal(workspaceKey)
    resetQueuedRulesAfterDismiss(workspaceKey)
  }
  const pasted = (): void => {
    if (manualFor?.kind === 'queue') {
      confirmQueuedRulesDelivered(workspaceKey, manualFor.batchKey)
    } else if (manualFor?.kind === 'answers') {
      confirmSetupAnswersPasted(workspaceKey, manualFor.key)
    }
    clearRefusal(workspaceKey)
  }
  const signIn = (): void => {
    if (agent && accountsHost && (agent === 'claude' || agent === 'codex')) {
      openAgentSignIn(agent, accountsHost)
      return
    }
    onOpenTerminal()
  }

  const phaseText = refusal ? null : setupChatPhaseText(t, view, agentLabel)
  const idle = !view.chat && stepId === 'start' && unavailable === null
  const pendingStart = !refusal && !view.chat && busy === 'start'
  const working =
    pendingStart ||
    view.phase === 'working' ||
    (view.phase === 'starting' && view.chat?.surface !== 'terminal')
  const copy = refusal
    ? setupChatRefusalCopy(
        t,
        refusal,
        agentLabel,
        agent !== null && SIGN_IN_AWARE_AGENTS.has(agent)
      )
    : null
  const showSurface = tabId !== null && refusal?.reason !== 'unsupported-host'
  const rulesStatus =
    paned && view.chat && !refusal
      ? working
        ? capitalizeSentenceStarts(
            skills || repositories
              ? t('workflow.setup.chat.skillsUpdating', '{{agent}} is updating the list…', {
                  agent: agentLabel
                })
              : t('workflow.setup.chat.rulesUpdating', '{{agent}} is updating rules…', {
                  agent: agentLabel
                })
          )
        : view.phase === 'idle' || view.phase === 'needs-input'
          ? t('workflow.setup.chat.waitingForYou', 'Waiting for you')
          : null
      : null

  return (
    <section
      aria-label={t('workflow.setup.chat.region', 'Setup chat')}
      data-setup-chat={stepId}
      className={cn(
        'flex min-h-0 flex-col bg-chat-pane',
        paned
          ? // Rules (3.5), Skills & subagents (3.6b): the left of two equal panes, below the result pane on narrow widths.
            'min-h-0 flex-1 overflow-hidden rounded-lg border border-border'
          : 'shrink-0 border-t border-border @6xl:w-[44%] @6xl:border-t-0 @6xl:border-l',
        // Start's plan and questions sit in the step above.
        showSurface && stepId === 'start' ? 'h-[48%] min-h-72 @6xl:h-auto' : ''
      )}
    >
      {/* Shrinks and scrolls before the surface does: the pane overlays only the surface's own rectangle. */}
      <div
        className={cn(
          'flex flex-col gap-2 py-3',
          paned ? 'px-4' : 'px-8 @6xl:px-4',
          showSurface ? 'min-h-0 shrink overflow-y-auto scrollbar-sleek' : ''
        )}
        data-setup-chat-header
      >
        <div className="flex flex-wrap items-center gap-2">
          <MessageSquare className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className={cn('min-w-0 text-sm', paned ? 'font-semibold' : '')}>
            {paned
              ? t('workflow.setup.chat.rulesTitle', 'Talk to {{agent}}', { agent: agentLabel })
              : t('workflow.setup.chat.title', 'Setup chat with {{agent}}', { agent: agentLabel })}
          </span>
          {untested(view.chat?.surface ?? null, agent, agents) ? (
            <Badge variant="warning" data-setup-chat-untested>
              {t('workflow.setup.chat.untested', 'Untested')}
            </Badge>
          ) : null}
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {t('workflow.setup.chat.atRoot', 'runs at the workspace root')}
          </span>
          <Button type="button" size="sm" variant="ghost" onClick={() => onGoTo('choose-ai')}>
            {t('workflow.setup.chat.changeAi', 'Change AI')}
          </Button>
        </div>
        {rules ? <RulesTeamDocsBlock sources={teamDocsSources} agentLabel={agentLabel} /> : null}
        {rulesStatus ? (
          <p
            className="flex items-center gap-2 text-xs text-muted-foreground"
            data-setup-rules-status={working ? 'working' : 'waiting'}
          >
            {working ? <LoadingSpinner className="size-3.5" /> : null}
            {rulesStatus}
          </p>
        ) : null}
        {copy && refusal ? (
          <SetupChatRefusal
            refusal={refusal}
            copy={copy}
            agentLabel={agentLabel}
            busy={busy !== null}
            retrying={busy === 'retry'}
            onSignIn={signIn}
            onRetry={retry}
            onChooseAi={() => onGoTo('choose-ai')}
            onDismiss={dismiss}
            onPasted={pasted}
          />
        ) : null}
        {(phaseText || pendingStart) && !rulesStatus ? (
          <p
            className="flex items-center gap-2 text-xs text-muted-foreground"
            data-setup-chat-phase={view.chat ? view.phase : 'requested'}
          >
            {working ? <LoadingSpinner className="size-3.5" /> : null}
            {phaseText ??
              t('workflow.setup.chat.starting', 'Starting {{agent}}…', { agent: agentLabel })}
            {view.phase === 'gone' && view.chat ? (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={busy !== null}
                onClick={retry}
              >
                {t('workflow.setup.chat.startAgain', 'Start again')}
              </Button>
            ) : null}
          </p>
        ) : null}
        {idle ? (
          <SetupChatDescribe
            workspaceKey={workspaceKey}
            session={session}
            agent={agent}
            agentLabel={agentLabel}
            primary={scannedRepos(session).length === 0}
            busy={busy === 'start'}
            onDescribe={describe}
          />
        ) : null}
        {rules ? (
          <p className="text-xs text-muted-foreground">
            {capitalizeSentenceStarts(
              t(
                'workflow.setup.chat.rulesLead',
                'Say a rule in your own words, or ask for suggestions. {{agent}} places it in the right file.',
                { agent: agentLabel }
              )
            )}
          </p>
        ) : null}
        {rules ? (
          <QueuedRules
            workspaceKey={workspaceKey}
            session={session}
            view={view}
            agentLabel={agentLabel}
          />
        ) : null}
      </div>
      {showSurface && tabId ? (
        <div className="min-h-48 flex-1 border-t border-border">
          <OwnedTabSurface tabId={tabId} />
        </div>
      ) : paned ? (
        <div className="flex-1" />
      ) : null}
      {repositories ? (
        <div className="border-t border-border px-4 py-3">
          <RepositoriesChatTools
            workspaceKey={workspaceKey}
            session={session}
            view={view}
            agentLabel={agentLabel}
            agent={agent}
            composer={!showSurface}
          />
        </div>
      ) : null}
      {skills ? (
        <div className="border-t border-border px-4 py-3">
          <SkillsChatTools
            workspaceKey={workspaceKey}
            session={session}
            view={view}
            agentLabel={agentLabel}
            agent={agent}
            composer={!showSurface}
          />
        </div>
      ) : null}
      {rules ? (
        <div className="border-t border-border px-4 py-3">
          <RulesChatTools
            workspaceKey={workspaceKey}
            session={session}
            view={view}
            agentLabel={agentLabel}
            organize={organize}
            agent={agent}
            composer={!showSurface}
          />
        </div>
      ) : null}
    </section>
  )
}
