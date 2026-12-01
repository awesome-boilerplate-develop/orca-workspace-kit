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

/**
 * The Rules step's chat actions (3.5): Organize with … sends the rules prompt to the setup session (starting it when
 * none runs), the latest rule plan's questions with Send answers (answerable before the plan is reviewed), and the
 * member's own rule in words.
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
  const read = view.drafts['rule-plan']
  const current =
    read?.status === 'valid' && read.plan && view.chat && read.pin.launchId === view.chat.launchId
      ? read
      : null
  const questions = current?.plan?.questions ?? []
  const runOrganize = (): void => {
    setOrganizing(true)
    void sendWorkspaceSetupChat(workspaceKey, { kind: 'organize-rules' }).finally(() =>
      setOrganizing(false)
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
            ? t('workflow.setup.rules.organizeWith', 'Organize with {{agent}}', {
                agent: agentLabel
              })
            : t('workflow.setup.rules.suggestWith', 'Suggest starter rules with {{agent}}', {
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
                'workflow.setup.rules.suggestHint',
                '{{agent}} reads the repositories and the setup plan and asks a few questions about starter rules.',
                { agent: agentLabel }
              )}
        </span>
      </div>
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
      <AddRuleField
        agentLabel={agentLabel}
        hint={t(
          'workflow.setup.rules.addRuleHint',
          'Sent to {{agent}} in the setup chat, which decides where the rule goes. Nothing is written until Apply.',
          { agent: agentLabel }
        )}
        onSubmit={(text) =>
          // A terminal agent's rule is handed to the member to paste (the chat panel shows it): the field clears.
          sendMemberRules(workspaceKey, [text]).then(
            (result) => result.ok || result.refusal.reason === 'manual-delivery'
          )
        }
      />
    </div>
  )
}
