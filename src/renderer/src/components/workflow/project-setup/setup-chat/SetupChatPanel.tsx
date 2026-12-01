import type React from 'react'
import { useState } from 'react'
import { ChevronDown, ChevronUp, Loader2, MessageSquare } from 'lucide-react'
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
import {
  confirmQueuedRulesDelivered,
  resetQueuedRulesAfterDismiss,
  sendQueuedSetupChatRules
} from '../setup-session/workspace-setup-chat-queued-rules'
import { confirmSetupAnswersPasted } from '../setup-session/workspace-setup-chat-answers'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { openAgentSignIn, SIGN_IN_AWARE_AGENTS } from '../sections/workspace-setup-agent-sign-in'
import { setupChatPhaseText, setupChatRefusalCopy } from './setup-chat-status'
import type { WizardSetupChat } from './use-setup-chat-lifecycle'
import { SetupChatRefusal } from './SetupChatRefusal'
import { SetupChatDescribe } from './SetupChatDescribe'
import { scannedRepos } from '../wizard/StartStep'

/** Claude Code and Codex run in Orca's native chat; any other agent runs its terminal UI, not verified here yet. */
function untested(surface: 'chat' | 'terminal' | null, agent: TuiAgent | null): boolean {
  return surface ? surface === 'terminal' : agent !== null && !SIGN_IN_AWARE_AGENTS.has(agent)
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
  onGoTo,
  onOpenTerminal
}: {
  workspaceKey: string
  chat: WizardSetupChat
  session: WorkspaceSetupSession
  /** Whose sign-in to open; null (SSH, WSL) signs in from a terminal at the root. */
  accountsHost: RuntimeClientTarget | null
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
  onGoTo,
  onOpenTerminal
}: {
  workspaceKey: string
  stepId: 'start' | 'rules'
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  tabId: string | null
  accountsHost: RuntimeClientTarget | null
  onGoTo: (stepId: WorkspaceSetupStepId) => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [busy, setBusy] = useState<Busy>(null)
  // Rules keeps the table in front: its chat opens on Show chat (3.5).
  const [collapsed, setCollapsed] = useState(stepId === 'rules')
  const chosen = session.draft.agent.agentId
  const chosenAgent = chosen && isTuiAgent(chosen) ? chosen : null
  const recorded = view.chat?.agent ?? null
  const agent = recorded && isTuiAgent(recorded) ? recorded : chosenAgent
  const agentLabel = agent ? getAgentLabel(agent) : t('workflow.setup.start.theAi', 'the setup AI')
  const unavailable = workspaceSetupChatAvailability(workspaceKey)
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
      if (stepId === 'rules' && !view.chat?.rulesStarted) {
        return (session.pendingChatMessages ?? []).length > 0
          ? sendQueuedSetupChatRules(workspaceKey, { explicit: true })
          : sendWorkspaceSetupChat(workspaceKey, { kind: 'organize-rules' })
      }
      return startWorkspaceSetupChat(workspaceKey)
    })
  // Start's chat begins only on Describe with … (3.2); the text stays in the session until a launch takes it.
  const describe = (): void => run('start', () => startWorkspaceSetupChat(workspaceKey))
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
  const folded = collapsed && stepId === 'rules'
  const showSurface = tabId !== null && refusal?.reason !== 'unsupported-host' && !folded
  const rulesStatus =
    stepId === 'rules' && view.chat && !refusal
      ? working
        ? t('workflow.setup.chat.rulesUpdating', '{{agent}} is updating rules…', {
            agent: agentLabel
          })
        : view.phase === 'idle' || view.phase === 'needs-input'
          ? t('workflow.setup.chat.waitingForYou', 'Waiting for you')
          : null
      : null

  return (
    <section
      aria-label={t('workflow.setup.chat.region', 'Setup chat')}
      data-setup-chat={stepId}
      className={cn(
        'flex min-h-0 shrink-0 flex-col border-t border-border bg-chat-pane @6xl:w-[44%] @6xl:border-t-0 @6xl:border-l',
        // Start's plan and questions sit in the step above; Rules keeps more room for its table.
        showSurface && stepId === 'start' ? 'h-[48%] min-h-72 @6xl:h-auto' : '',
        showSurface && stepId === 'rules' ? 'h-[42%] min-h-64 @6xl:h-auto' : '',
        folded ? '@6xl:w-80' : ''
      )}
    >
      {/* Shrinks and scrolls before the surface does: the pane overlays only the surface's own rectangle. */}
      <div
        className={cn(
          'flex flex-col gap-2 px-8 py-3 @6xl:px-4',
          showSurface ? 'min-h-0 shrink overflow-y-auto scrollbar-sleek' : ''
        )}
        data-setup-chat-header
      >
        <div className="flex flex-wrap items-center gap-2">
          <MessageSquare className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 text-sm">
            {t('workflow.setup.chat.title', 'Setup chat with {{agent}}', { agent: agentLabel })}
          </span>
          {untested(view.chat?.surface ?? null, agent) ? (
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
          {stepId === 'rules' && tabId !== null ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-expanded={!folded}
              onClick={() => setCollapsed((value) => !value)}
              data-setup-chat-toggle
            >
              {folded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
              {folded
                ? t('workflow.setup.chat.showChat', 'Show chat')
                : t('workflow.setup.chat.hideChat', 'Hide chat')}
            </Button>
          ) : null}
        </div>
        {rulesStatus ? (
          <p
            className="flex items-center gap-2 text-xs text-muted-foreground"
            data-setup-rules-status={working ? 'working' : 'waiting'}
          >
            {working ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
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
            {working ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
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
            value={session.pendingDescription ?? ''}
            agentLabel={agentLabel}
            primary={scannedRepos(session).length === 0}
            busy={busy === 'start'}
            onDescribe={describe}
          />
        ) : null}
        {!view.chat && stepId === 'rules' && !refusal ? (
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.chat.rulesIdleTable',
              'Suggest rules, Organize or Add a rule starts the setup chat. Nothing is written until Apply.'
            )}
          </p>
        ) : null}
      </div>
      {showSurface && tabId ? (
        <div className="min-h-48 flex-1 border-t border-border">
          <OwnedTabSurface tabId={tabId} />
        </div>
      ) : null}
    </section>
  )
}
