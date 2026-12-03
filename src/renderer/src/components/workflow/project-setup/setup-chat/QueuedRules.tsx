import type React from 'react'
import { Loader2, Send } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import {
  queuedRulesSend,
  queuedRulesSendInFlight,
  sendQueuedSetupChatRules
} from '../setup-session/workspace-setup-chat-queued-rules'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'

/**
 * Rules the member queued on the settings page (3.11), shown until the setup chat accepts them. A native chat takes
 * them on its own between turns; Send queued rules sends them now (the only way for a terminal agent) and repeats a
 * send whose delivery was not confirmed, with the same batch id so the agent does not add them twice.
 */
export function QueuedRules({
  workspaceKey,
  session,
  view,
  agentLabel
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  agentLabel: string
}): React.JSX.Element | null {
  const t = useTranslate()
  const queue = session.pendingChatMessages ?? []
  if (queue.length === 0) {
    return null
  }
  const record = queuedRulesSend(session)
  // A stored `sending` with no send running here (Orca restarted mid-send) has an unknown outcome.
  const sending = record?.state === 'sending' && queuedRulesSendInFlight(workspaceKey)
  const send = record
    ? { state: record.state === 'sending' && !sending ? ('unconfirmed' as const) : record.state }
    : null
  const terminal = view.chat?.surface === 'terminal'
  const status =
    send?.state === 'unconfirmed'
      ? t(
          'workflow.setup.rules.queuedUnconfirmed',
          'Aurox could not confirm that {{agent}} received these rules. Send them again; {{agent}} is told not to add them twice.',
          { agent: agentLabel }
        )
      : send?.state === 'manual'
        ? t(
            'workflow.setup.rules.queuedManual',
            'Paste these rules into {{agent}} in the terminal below (the chat panel shows the message), then choose I’ve pasted it.',
            { agent: agentLabel }
          )
        : send?.state === 'failed'
          ? t(
              'workflow.setup.rules.queuedFailed',
              'These rules did not reach {{agent}}. Send them again, or paste them yourself.',
              { agent: agentLabel }
            )
          : terminal
            ? capitalizeSentenceStarts(
                t(
                  'workflow.setup.rules.queuedTerminal',
                  '{{agent}} runs in a terminal: send these rules when it is ready for a message.',
                  { agent: agentLabel }
                )
              )
            : t(
                'workflow.setup.rules.queuedAuto',
                'Sent to {{agent}} when the setup chat is ready for a message. Nothing is written until Apply.',
                { agent: agentLabel }
              )
  return (
    <section className="flex flex-col gap-1.5" data-setup-pending-chat={send?.state ?? 'waiting'}>
      <h3 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
        {t('workflow.setup.rules.pendingChat', 'Waiting for the setup chat')}
      </h3>
      <ul className="flex flex-col gap-1 text-sm">
        {queue.map((message) => (
          <li key={message} className="rounded-md bg-muted/40 px-3 py-2 whitespace-pre-wrap">
            {message}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={sending}
          onClick={() => {
            void sendQueuedSetupChatRules(workspaceKey, { explicit: true })
          }}
          data-setup-send-queued
        >
          {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
          {t('workflow.setup.rules.sendQueued', 'Send queued rules')}
        </Button>
        <p
          className={
            send?.state === 'unconfirmed' || send?.state === 'failed' || send?.state === 'manual'
              ? 'min-w-0 flex-1 text-xs text-status-warning-text'
              : 'min-w-0 flex-1 text-xs text-muted-foreground'
          }
          role="status"
        >
          {sending ? t('workflow.setup.rules.queuedSending', 'Sending…') : status}
        </p>
      </div>
    </section>
  )
}
