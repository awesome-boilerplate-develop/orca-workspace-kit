import type React from 'react'
import { useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { AddRuleField } from '../sections/AddRuleField'
import { sendWorkspaceSetupChat } from '../setup-session/workspace-setup-chat'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { RulesQuestions } from './RulesQuestions'
import { sendMemberRules } from '../setup-session/workspace-setup-chat-queued-rules'
import { requestRuleSuggestions } from '../setup-session/workspace-setup-chat-review'
import { SetupChatDraftState } from './SetupChatDraftState'

/**
 * The Rules step's chat actions under the table (3.5): Suggest rules / Organize AGENTS.md with … sends the rules
 * prompt (starting the chat when none runs; Suggest ticks the suggestions it brings), the member's own rule in words,
 * a rule plan's problems with Ask … to fix, and the latest plan's questions with Send answers (never required).
 */
export function RulesChatTools({
  workspaceKey,
  session,
  view,
  agentLabel,
  organize
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  agentLabel: string
  /** Multi-repo with an AGENTS.md: Organize; otherwise the agent suggests starter rules as questions. */
  organize: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const [organizing, setOrganizing] = useState(false)
  const [fixing, setFixing] = useState(false)
  const read = view.drafts['rule-plan']
  const launchRead = read && view.chat && read.pin.launchId === view.chat.launchId ? read : null
  const current =
    read?.status === 'valid' && read.plan && view.chat && read.pin.launchId === view.chat.launchId
      ? read
      : null
  const questions = current?.plan?.questions ?? []
  const runOrganize = (): void => {
    setOrganizing(true)
    // Suggest rules ticks only what the turn it starts brings: this launch (or the one it starts) after this stamp.
    if (!organize) {
      requestRuleSuggestions(workspaceKey, {
        launchId: view.chat?.launchId ?? null,
        turnEndedAt: view.turnEndedAt
      })
    }
    void sendWorkspaceSetupChat(workspaceKey, { kind: 'organize-rules' })
      .then((result) => {
        if (!result.ok && !organize) {
          requestRuleSuggestions(workspaceKey, null)
        }
      })
      .finally(() => setOrganizing(false))
  }
  const fix = (): void => {
    setFixing(true)
    void sendWorkspaceSetupChat(workspaceKey, { kind: 'fix', draft: 'rule-plan' }).finally(() =>
      setFixing(false)
    )
  }
  return (
    <div className="flex flex-col gap-4" data-setup-rules-chat>
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-4 py-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={organizing}
          onClick={runOrganize}
          data-setup-organize
        >
          {organizing ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
          {organize
            ? t('workflow.setup.rules.organizeAgentsMdWith', 'Organize AGENTS.md with {{agent}}', {
                agent: agentLabel
              })
            : t('workflow.setup.rules.suggestRulesWith', 'Suggest rules with {{agent}}', {
                agent: agentLabel
              })}
        </Button>
        <span className="min-w-0 flex-1 text-xs text-muted-foreground">
          {organize
            ? t(
                'workflow.setup.rules.organizeHint',
                '{{agent}} reads AGENTS.md and suggests where each rule belongs, with a few questions.',
                { agent: agentLabel }
              )
            : t(
                'workflow.setup.rules.suggestTickedHint',
                '{{agent}} reads the repositories and suggests starter rules; they arrive ticked.',
                { agent: agentLabel }
              )}
        </span>
      </div>
      <AddRuleField
        agentLabel={agentLabel}
        hint={t(
          'workflow.setup.rules.addRuleTableHint',
          'Sent to {{agent}}, which places the rule in the table. Nothing is written until Apply.',
          { agent: agentLabel }
        )}
        onSubmit={(text) =>
          // A terminal agent's rule is handed to the member to paste (the chat panel shows it): the field clears.
          sendMemberRules(workspaceKey, [text]).then(
            (result) => result.ok || result.refusal.reason === 'manual-delivery'
          )
        }
      />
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
      {current && questions.length > 0 && current.signature ? (
        <RulesQuestions
          key={current.signature}
          workspaceKey={workspaceKey}
          draftKey={`${session.setupId}:${current.pin.launchId}:${current.signature}`}
          expected={{ launchId: current.pin.launchId, signature: current.signature }}
          questions={questions}
          agentLabel={agentLabel}
        />
      ) : null}
    </div>
  )
}
