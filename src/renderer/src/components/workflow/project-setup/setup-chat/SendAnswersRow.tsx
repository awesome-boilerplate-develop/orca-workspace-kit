import type React from 'react'
import { Loader2, Send } from 'lucide-react'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupChatAnswers } from '../../../../../../shared/workflow/workspace-setup-session'

/** Answers for a plan revision the agent has since rewritten: nothing was sent. */
export function planChangedText(t: Translate): string {
  return t(
    'workflow.setup.chat.planChangedAnswers',
    'The plan changed before your answers were sent — review the new questions.'
  )
}

/**
 * Send answers with the batch's send state (sending, sent, pasted by hand, unconfirmed) and the member's error. The
 * error's id is the caller's, so the fields it is about can point at it (3.10).
 */
export function SendAnswersRow({
  state,
  canSend,
  error,
  errorId,
  sentText,
  agentLabel,
  onSend
}: {
  state: WorkspaceSetupChatAnswers['state']
  canSend: boolean
  error: string | null
  errorId: string
  /** What happens after a confirmed send, for this plan. */
  sentText: string
  agentLabel: string
  onSend: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={!canSend}
        aria-describedby={error ? errorId : undefined}
        onClick={onSend}
        data-setup-send-answers
      >
        {state === 'sending' ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <Send aria-hidden />
        )}
        {t('workflow.setup.rules.sendAnswers', 'Send answers')}
      </Button>
      <span
        className={
          state === 'unconfirmed'
            ? 'min-w-0 flex-1 text-xs text-status-warning-text'
            : 'min-w-0 flex-1 text-xs text-muted-foreground'
        }
        role="status"
        data-setup-answers-state={state}
      >
        {state === 'sent'
          ? sentText
          : state === 'manual'
            ? t(
                'workflow.setup.rules.answersManual',
                'Paste the answers into {{agent}} in the terminal below, then choose I’ve pasted it.',
                { agent: agentLabel }
              )
            : state === 'unconfirmed'
              ? t(
                  'workflow.setup.rules.answersUnconfirmed',
                  'Aurox could not confirm that {{agent}} received these answers. Send them again if they did not arrive.',
                  { agent: agentLabel }
                )
              : ''}
      </span>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
