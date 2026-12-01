import type React from 'react'
import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import {
  setupChatMemberCopy,
  type SetupChatMemberCopyKey
} from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { AddRuleField } from '../sections/AddRuleField'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import { sendWorkspaceSetupChat } from '../setup-session/workspace-setup-chat'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { sendMemberRules } from '../setup-session/workspace-setup-chat-queued-rules'
import { requestRuleSuggestions } from '../setup-session/workspace-setup-chat-review'
import { SetupChatDraftState } from './SetupChatDraftState'

/** Sends the member's words in the Rules chat (starting it with the rules prompt when none runs). */
export function sendRulesChatMessage(workspaceKey: string, text: string): Promise<boolean> {
  // A terminal agent's message is handed to the member to paste (the chat panel shows it): that counts as sent.
  return sendMemberRules(workspaceKey, [text]).then(
    (result) => result.ok || result.refusal.reason === 'manual-delivery'
  )
}

/**
 * The Rules chat's tools under the transcript (3.5): a rule plan's problems with Ask … to fix, the prompt chips in the
 * Prompt language, and a composer while no native chat composer is on screen (before the chat starts, or a terminal
 * agent). Questions are asked in the chat itself.
 */
export function RulesChatTools({
  workspaceKey,
  session,
  view,
  agentLabel,
  organize,
  composer
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  agentLabel: string
  /** Multi-repo with an AGENTS.md: Organize my AGENTS.md is offered first. */
  organize: boolean
  /** Shows the field for the member's own words (no native composer here). */
  composer: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const [sending, setSending] = useState(false)
  const [fixing, setFixing] = useState(false)
  const language = workspaceSetupResolvedLanguage(session.draft).prompt
  const read = view.drafts['rule-plan']
  const launchRead = read && view.chat && read.pin.launchId === view.chat.launchId ? read : null
  const working = view.phase === 'working' || view.phase === 'starting'
  const chips: SetupChatMemberCopyKey[] = [
    ...(organize ? (['organizeAgentsMd'] as const) : []),
    'suggestRules',
    'addNoPushMain',
    'addConventionalCommits'
  ]
  const send = (key: SetupChatMemberCopyKey): void => {
    setSending(true)
    if (key === 'suggestRules') {
      // The turn this starts reads the plan itself once it ends (a launch started by it counts too).
      requestRuleSuggestions(workspaceKey, {
        launchId: view.chat?.launchId ?? null,
        turnEndedAt: view.turnEndedAt
      })
    }
    void sendRulesChatMessage(workspaceKey, setupChatMemberCopy(language, key))
      .then((sent) => {
        if (!sent && key === 'suggestRules') {
          requestRuleSuggestions(workspaceKey, null)
        }
      })
      .finally(() => setSending(false))
  }
  const fix = (): void => {
    setFixing(true)
    void sendWorkspaceSetupChat(workspaceKey, { kind: 'fix', draft: 'rule-plan' }).finally(() =>
      setFixing(false)
    )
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
          busy={fixing ? 'fix' : null}
          onReview={() => undefined}
          onFix={fix}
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
        <AddRuleField
          label={t('workflow.setup.rules.messageAgent', 'Message {{agent}}', { agent: agentLabel })}
          placeholder={t(
            'workflow.setup.rules.composerPlaceholder',
            'Tell {{agent}} a rule, e.g. “branches are named feat/<name>”',
            { agent: agentLabel }
          )}
          hint={t(
            'workflow.setup.rules.composerHint',
            '{{agent}} places the rule in the right file. Nothing is written until Apply.',
            { agent: agentLabel }
          )}
          onSubmit={(text) => sendRulesChatMessage(workspaceKey, text)}
        />
      ) : null}
    </div>
  )
}
