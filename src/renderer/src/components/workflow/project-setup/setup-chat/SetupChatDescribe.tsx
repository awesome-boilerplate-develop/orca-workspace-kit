import type React from 'react'
import { useId, useState } from 'react'
import { Loader2, MessageSquare } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { MAX_SETUP_CHAT_MESSAGE_CHARS } from '../../../../../../shared/workflow/workspace-setup-session'
import { editPendingDescription } from '../setup-session/workspace-setup-session-patch'

/**
 * Start before any chat (3.2): what the chat is for, the member's description and Describe with …. Nothing starts
 * the agent but this. `primary` (an empty folder): describing is the way forward, so the button is the step's primary.
 */
export function SetupChatDescribe({
  workspaceKey,
  value,
  agentLabel,
  primary,
  busy,
  onDescribe
}: {
  workspaceKey: string
  /** The session's pending description: kept across Retry, sign-in, Change AI and leaving the step. */
  value: string
  agentLabel: string
  primary: boolean
  busy: boolean
  /** Starts the chat with the session's pending description (empty: the agent asks). */
  onDescribe: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const errorId = useId()
  const [error, setError] = useState<string | null>(null)
  const describe = (): void => {
    if (value.trim().length > MAX_SETUP_CHAT_MESSAGE_CHARS) {
      setError(
        t('workflow.setup.chat.describeOverLimit', 'Keep it under {{max}} characters.', {
          max: MAX_SETUP_CHAT_MESSAGE_CHARS
        })
      )
      return
    }
    setError(null)
    onDescribe()
  }
  return (
    <div className="flex flex-col gap-2" data-setup-describe={primary ? 'primary' : 'optional'}>
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.chat.describeLead',
          'Tell {{agent}} which repositories to clone, their roles, and where team docs live — or continue and fill the table yourself.',
          { agent: agentLabel }
        )}
      </label>
      <Textarea
        id={id}
        rows={3}
        // An empty folder has nothing to continue with: the description is where the member starts.
        autoFocus={primary}
        disabled={busy}
        maxLength={MAX_SETUP_CHAT_MESSAGE_CHARS}
        placeholder={t(
          'workflow.setup.chat.describePlaceholder',
          'e.g. Clone github.com/acme/api (backend) and github.com/acme/web (frontend); team docs are in api/docs'
        )}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={(event) => {
          setError(null)
          editPendingDescription(workspaceKey, event.target.value)
        }}
        onKeyDown={(event) => {
          // Enter sends, Shift+Enter adds a line (3.2).
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            describe()
          }
        }}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={primary ? 'default' : 'outline'}
          disabled={busy}
          onClick={describe}
          data-setup-describe-start
        >
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <MessageSquare aria-hidden />}
          {t('workflow.setup.chat.describeWith', 'Describe with {{agent}}', { agent: agentLabel })}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t(
            'workflow.setup.chat.describeHint',
            'Starts {{agent}} at the workspace root. Nothing is cloned or written until you apply.',
            { agent: agentLabel }
          )}
        </span>
      </div>
    </div>
  )
}
