import type React from 'react'
import { useId, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { MAX_SETUP_CHAT_MESSAGE_CHARS } from '../../../../../../shared/workflow/workspace-setup-session'

/**
 * 3.5 "add a rule": the member's words go to the setup chat, which places the rule (AGENTS.md, the instructions or
 * a rule file); nothing here writes a file. On the settings page `onSubmit` opens Rules with the text queued for the
 * chat; on the Rules step it sends the text into the running chat.
 */
export function AddRuleField({
  hint,
  label,
  placeholder,
  onSubmit
}: {
  /** Unused by the field itself; callers name the agent in `hint`. */
  agentLabel?: string
  /** What submitting does; defaults to the settings page's hand-over to Rules. */
  hint?: string
  label?: string
  placeholder?: string
  /** Resolves true once the text was handed over; the field keeps it otherwise. */
  onSubmit: (text: string) => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const errorId = useId()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submit = (): void => {
    const rule = text.trim()
    if (rule === '') {
      setError(t('workflow.setup.addRule.contentMissing', 'Write the rule first.'))
      return
    }
    if (rule.length > MAX_SETUP_CHAT_MESSAGE_CHARS) {
      setError(
        t('workflow.setup.addRule.overLimit', 'A rule holds at most {{max}} characters.', {
          max: MAX_SETUP_CHAT_MESSAGE_CHARS
        })
      )
      return
    }
    setError(null)
    void onSubmit(rule).then((handedOver) => {
      if (handedOver) {
        setText('')
      }
    })
  }
  return (
    <div className="flex flex-col gap-1.5" data-setup-add-rule>
      <Label htmlFor={id}>{label ?? t('workflow.setup.addRule.label', 'Add a rule')}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          className="min-w-0 flex-1"
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              submit()
            }
          }}
          placeholder={
            placeholder ??
            t(
              'workflow.setup.addRule.placeholder',
              'e.g. Run pnpm lint in the repository you changed'
            )
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={submit}
          data-setup-add-rule-submit
        >
          <Sparkles aria-hidden />
          {t('workflow.setup.addRule.add', 'Add')}
        </Button>
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {hint ??
            t(
              'workflow.setup.addRule.hint',
              'Opens the Rules step with your words queued for the setup chat, which decides where the rule goes.'
            )}
        </span>
      </div>
    </div>
  )
}
