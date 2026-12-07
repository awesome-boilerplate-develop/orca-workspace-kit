import type React from 'react'
import { useCallback, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import {
  setupChatMemberCopy,
  type SetupChatMemberCopyKey
} from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import { sendWorkspaceSetupChat } from '../setup-session/workspace-setup-chat'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { sendMemberRules } from '../setup-session/workspace-setup-chat-queued-rules'
import { readWorkspaceSetupDrafts } from '../setup-session/workspace-setup-draft-reader'
import { SetupChatDraftState } from './SetupChatDraftState'
import { SetupChatComposer } from './SetupChatComposer'
import { contextFor, hasLiveSession } from '../setup-session/workspace-setup-chat-context'
import { useRulesTeamDocsSources } from '../setup-session/rules-team-docs-sources'

/**
 * Suggest rules from team docs (3.5): into a Rules chat already sorting rules, Aurox's request with the sources as
 * they are now; otherwise the chip's words start the rules prompt, which lists the same sources.
 */
function sendTeamDocsChip(workspaceKey: string, memberWords: string): Promise<boolean> {
  const context = contextFor(workspaceKey)
  const running =
    context !== null &&
    hasLiveSession(workspaceKey, context.root) &&
    context.session.chat?.rulesStarted === true
  return running
    ? sendWorkspaceSetupChat(workspaceKey, { kind: 'team-docs-rules', memberWords }).then(
        (result) => result.ok || result.refusal.reason === 'manual-delivery'
      )
    : sendRulesChatMessage(workspaceKey, memberWords)
}

/** Sends the member's words in the Rules chat (starting it with the rules prompt when none runs). */
export function sendRulesChatMessage(workspaceKey: string, text: string): Promise<boolean> {
  // A terminal agent's message is handed to the member to paste (the chat panel shows it): that counts as sent.
  return sendMemberRules(workspaceKey, [text]).then(
    (result) => result.ok || result.refusal.reason === 'manual-delivery'
  )
}

/**
 * The Rules chat's tools under the transcript (3.5): a rule plan's problems with Ask … to fix, the prompt chips in the
 * Prompt language, and Orca's chat composer before the chat starts (its first message starts it with the picked
 * model). Once a session runs, its own composer or terminal is the only input. Questions are asked in the chat itself.
 */
export function RulesChatTools({
  workspaceKey,
  session,
  view,
  agent,
  agentLabel,
  organize,
  composer
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  agent: TuiAgent | null
  agentLabel: string
  /** Multi-repo with an AGENTS.md: Organize my AGENTS.md is offered first. */
  organize: boolean
  /** Shows the pre-launch composer: true only while no session surface is on screen. */
  composer: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const [sending, setSending] = useState(false)
  const [fixing, setFixing] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const language = workspaceSetupResolvedLanguage(session.draft).prompt
  const read = view.drafts['rule-plan']
  const launchRead = read && view.chat && read.pin.launchId === view.chat.launchId ? read : null
  const working = view.phase === 'working' || view.phase === 'starting'
  const readable = useRulesTeamDocsSources(workspaceKey, session.draft).some(
    (source) => source.status === 'readable'
  )
  const chips: SetupChatMemberCopyKey[] = [
    ...(readable ? (['suggestFromTeamDocs'] as const) : []),
    ...(organize ? (['organizeAgentsMd'] as const) : []),
    'suggestRules',
    'addNoPushMain',
    'addConventionalCommits'
  ]
  const sendMessage = useCallback(
    (text: string) => sendRulesChatMessage(workspaceKey, text),
    [workspaceKey]
  )
  const send = (key: SetupChatMemberCopyKey): void => {
    setSending(true)
    const words = setupChatMemberCopy(language, key)
    void (
      key === 'suggestFromTeamDocs'
        ? sendTeamDocsChip(workspaceKey, words)
        : sendRulesChatMessage(workspaceKey, words)
    ).finally(() => setSending(false))
  }
  const fix = (): void => {
    setFixing(true)
    void sendWorkspaceSetupChat(workspaceKey, { kind: 'fix', draft: 'rule-plan' }).finally(() =>
      setFixing(false)
    )
  }
  const retry = (): void => {
    setRetrying(true)
    void readWorkspaceSetupDrafts(workspaceKey)
      .catch(() => null)
      .finally(() => setRetrying(false))
  }
  return (
    <div className="flex flex-col gap-2" data-setup-rules-chat>
      {launchRead && launchRead.status !== 'valid' ? (
        <SetupChatDraftState
          stepId="rules"
          read={launchRead}
          ready={false}
          reviewed={false}
          agentLabel={agentLabel}
          busy={fixing ? 'fix' : retrying ? 'retry' : null}
          onReview={() => undefined}
          onFix={fix}
          onRetry={retry}
        />
      ) : null}
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label={t('workflow.setup.rules.promptChips', 'Prompts')}
        data-setup-rules-chips
      >
        {chips.map((key) => (
          <Button
            key={key}
            type="button"
            size="xs"
            variant="outline"
            disabled={sending || working}
            onClick={() => send(key)}
            data-setup-rules-chip={key}
          >
            {setupChatMemberCopy(language, key)}
          </Button>
        ))}
      </div>
      {composer ? (
        <SetupChatComposer
          workspaceKey={workspaceKey}
          session={session}
          agent={agent}
          purpose="rules"
          busy={sending || working}
          onSend={sendMessage}
        />
      ) : null}
    </div>
  )
}
