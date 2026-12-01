import type React from 'react'
import { Check, Copy, Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { useClipboardTextCopyFeedback } from '@/hooks/clipboard/use-clipboard-text-copy-feedback'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import type { SetupChatRefusalCopy } from './setup-chat-status'

/** The text Orca would not type into a terminal it could not prove was the agent's, for the member to paste. */
function UndeliveredText({ text }: { text: string }): React.JSX.Element {
  const t = useTranslate()
  const { copyText, status } = useClipboardTextCopyFeedback(text)
  return (
    <div className="flex flex-col gap-1.5" data-setup-chat-undelivered>
      <pre className="max-h-28 overflow-auto rounded-md border border-border bg-background px-2 py-1.5 font-mono text-xs whitespace-pre-wrap select-text scrollbar-sleek">
        {text}
      </pre>
      <div>
        <Button type="button" size="xs" variant="outline" onClick={() => void copyText()}>
          {status === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span className="w-20 text-left">
            {status === 'copied'
              ? t('workflow.setup.ai.copied', 'Copied')
              : t('workflow.setup.chat.copyMessage', 'Copy message')}
          </span>
        </Button>
      </div>
    </div>
  )
}

/**
 * A blocking reason for the setup chat (role="alert", 3.10) with its way forward: Sign in, Retry, Choose AI,
 * Dismiss, or for text Orca did not deliver, Copy message and I've pasted it.
 */
export function SetupChatRefusal({
  refusal,
  copy,
  agentLabel,
  busy,
  retrying,
  onSignIn,
  onRetry,
  onChooseAi,
  onDismiss,
  onPasted
}: {
  refusal: WorkspaceSetupChatRefusal
  copy: SetupChatRefusalCopy
  agentLabel: string
  /** Another chat action is running: Retry waits. */
  busy: boolean
  retrying: boolean
  onSignIn: () => void
  onRetry: () => void
  onChooseAi: () => void
  onDismiss: () => void
  onPasted: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const undelivered = refusal.reason === 'manual-delivery' ? (refusal.undelivered ?? null) : null
  return (
    <div
      role="alert"
      data-setup-chat-refusal={refusal.reason}
      className="flex flex-col gap-2 rounded-lg border border-status-warning-border bg-status-warning-background px-3 py-2 text-sm"
    >
      <p className="text-status-warning-text">{copy.text}</p>
      <p className="text-xs text-muted-foreground">{copy.hint}</p>
      {undelivered ? <UndeliveredText text={undelivered} /> : null}
      <div className="flex flex-wrap gap-2">
        {copy.signIn ? (
          <Button type="button" size="xs" variant="outline" onClick={onSignIn}>
            {t('workflow.setup.ai.signIn', 'Sign in…')}
          </Button>
        ) : null}
        {undelivered ? (
          <Button type="button" size="xs" variant="outline" onClick={onPasted}>
            {t('workflow.setup.chat.pasted', 'I’ve pasted it')}
          </Button>
        ) : null}
        {copy.retry ? (
          <Button type="button" size="xs" variant="outline" disabled={busy} onClick={onRetry}>
            {retrying ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {copy.restart
              ? t('workflow.setup.chat.restartAgent', 'Restart {{agent}}', { agent: agentLabel })
              : t('workflow.workspace.retry', 'Retry')}
          </Button>
        ) : null}
        {copy.chooseAi ? (
          <Button type="button" size="xs" variant="outline" onClick={onChooseAi}>
            {t('workflow.setup.step.chooseAi', 'Choose AI')}
          </Button>
        ) : null}
        {copy.dismiss ? (
          <Button type="button" size="xs" variant="ghost" onClick={onDismiss}>
            {t('workflow.setup.chat.dismiss', 'Dismiss')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
