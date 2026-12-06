import type React from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { WorkSourceFailureCommand } from './WorkSourceFailureCommand'
import type {
  WorkSourceAccountOption,
  WorkSourceContext,
  WorkSourceFieldNotice,
  WorkSourceFormField,
  WorkSourceProvider
} from './work-source-provider'

function initialValues(
  provider: WorkSourceProvider,
  remoteHost: string | null,
  hint: Record<string, string>
): Record<string, string> {
  const form = provider.addForm
  if (form.kind === 'cli') {
    return { host: remoteHost ?? form.hostInitial }
  }
  return Object.fromEntries(
    form.fields.map((field) => [field.key, hint[field.key] ?? field.initial ?? ''])
  )
}

const NOTICE_SETTLE_MS = 400
// Keystrokes settle after a pause; paste, drop and autofill apply at once.
const TYPING_INPUT_TYPES: ReadonlySet<string> = new Set([
  'insertText',
  'deleteContentBackward',
  'deleteContentForward'
])

type FieldError = { message: string; command?: string }

function FieldNotice({
  notice,
  onApply
}: {
  notice: WorkSourceFieldNotice
  onApply: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-theme-accent/30 bg-theme-accent/10 px-3 py-2 text-xs">
      <p className="min-w-[16rem] flex-1">
        <span className="font-medium">{notice.title}</span> {notice.detail}
      </p>
      <Button type="button" size="xs" variant="outline" onClick={onApply}>
        {notice.actionLabel}
      </Button>
    </div>
  )
}

function FieldControl({
  field,
  value,
  error,
  checking,
  notice,
  onChange,
  onSettle,
  onApplyNotice,
  onCheckAgain
}: {
  field: WorkSourceFormField
  value: string
  error: FieldError | undefined
  checking: boolean
  notice: WorkSourceFieldNotice | null
  onChange: (value: string, typing: boolean) => void
  onSettle: () => void
  onApplyNotice: () => void
  onCheckAgain: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const hintId = useId()
  const errorId = useId()
  if (field.kind === 'choice') {
    return (
      <div data-field={field.key} className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
        <Label id={id}>{field.label}</Label>
        <ToggleGroup
          type="single"
          variant="segmented-pill"
          aria-labelledby={id}
          value={value}
          onValueChange={(next) => next && onChange(next, false)}
        >
          {field.options?.map((option) => (
            <ToggleGroupItem key={option.value} value={option.value}>
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {error ? (
          <p role="alert" className="flex flex-col gap-2 text-xs text-destructive">
            {error.message}
            {error.command ? (
              <WorkSourceFailureCommand
                command={error.command}
                checking={checking}
                onCheckAgain={onCheckAgain}
              />
            ) : null}
          </p>
        ) : field.hint ? (
          <p className="text-xs text-muted-foreground">{field.hint}</p>
        ) : null}
      </div>
    )
  }
  return (
    <div
      data-field={field.key}
      className={
        field.half ? 'flex min-w-0 flex-col gap-1.5' : 'flex min-w-0 flex-col gap-1.5 sm:col-span-2'
      }
    >
      <div className="flex items-center gap-2">
        <Label htmlFor={id}>{field.label}</Label>
        {field.tokenLink ? (
          <a
            className="inline-flex items-center gap-0.5 text-xs text-theme-accent hover:underline"
            href={field.tokenLink}
            target="_blank"
            rel="noreferrer"
          >
            {t('workflow.setup.workSource.createToken', 'Create token')}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        ) : null}
      </div>
      <Input
        id={id}
        type={field.kind === 'secret' ? 'password' : 'text'}
        value={value}
        placeholder={field.placeholder}
        spellCheck={false}
        autoComplete="off"
        variant={field.kind === 'secret' ? 'code' : 'default'}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [error ? errorId : null, field.hint ? hintId : null].filter(Boolean).join(' ') ||
          undefined
        }
        onBlur={onSettle}
        onChange={(event) =>
          onChange(
            event.target.value,
            event.nativeEvent instanceof InputEvent &&
              TYPING_INPUT_TYPES.has(event.nativeEvent.inputType)
          )
        }
      />
      {notice ? <FieldNotice notice={notice} onApply={onApplyNotice} /> : null}
      {error ? (
        <p id={errorId} role="alert" className="flex flex-col gap-2 text-xs text-destructive">
          {error.message}
          {error.command ? (
            <WorkSourceFailureCommand
              command={error.command}
              checking={checking}
              onCheckAgain={onCheckAgain}
            />
          ) : null}
        </p>
      ) : field.hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {field.hint}
        </p>
      ) : null}
    </div>
  )
}

/** 3.7 add-account form: Test connection only checks, Save and use keeps the account for this computer. */
export function WorkSourceAddAccountForm({
  provider,
  ctx,
  remoteHost,
  formHint,
  onBack,
  onSaved,
  onOpenTerminal
}: {
  provider: WorkSourceProvider
  ctx: WorkSourceContext
  remoteHost: string | null
  /** Values the repository remote suggests (the organization URL). */
  formHint: Record<string, string>
  /** Back to the saved accounts; absent when there are none. */
  onBack: (() => void) | null
  onSaved: (account: WorkSourceAccountOption) => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const form = provider.addForm
  const [values, setValues] = useState(() => initialValues(provider, remoteHost, formHint))
  const [busy, setBusy] = useState<'test' | 'save' | null>(null)
  const [who, setWho] = useState<string | null>(null)
  const [switched, setSwitched] = useState<{ message: string; focusKey: string } | null>(null)
  const [error, setError] = useState<{
    message: string
    field?: string
    command?: string
  } | null>(null)
  // Field notices read the values as they were before the keystrokes still being typed.
  const [typing, setTyping] = useState<{ key: string; before: string } | null>(null)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settle = (): void => {
    if (settleTimer.current) {
      clearTimeout(settleTimer.current)
      settleTimer.current = null
    }
    setTyping(null)
  }
  useEffect(
    () => () => {
      if (settleTimer.current) {
        clearTimeout(settleTimer.current)
      }
    },
    []
  )
  const set = (key: string, value: string, isTyping = false): void => {
    if (isTyping && (!typing || typing.key === key)) {
      setTyping(typing ?? { key, before: values[key] ?? '' })
      if (settleTimer.current) {
        clearTimeout(settleTimer.current)
      }
      settleTimer.current = setTimeout(settle, NOTICE_SETTLE_MS)
    } else {
      settle()
    }
    setValues((current) => ({ ...current, [key]: value }))
    setWho(null)
    setSwitched(null)
    setError(null)
  }
  const applyNotice = (notice: WorkSourceFieldNotice): void => {
    settle()
    setValues((current) => ({ ...current, ...notice.apply }))
    setWho(null)
    setError(null)
    setSwitched({ message: notice.announce, focusKey: notice.focusKey })
  }
  useEffect(() => {
    if (!switched) {
      return
    }
    const target = document.querySelector<HTMLElement>(
      `[data-field="${switched.focusKey}"] input, [data-field="${switched.focusKey}"] [data-state="on"]`
    )
    target?.focus()
  }, [switched])
  const test = async (): Promise<void> => {
    setBusy('test')
    setError(null)
    const result = await provider.testNew(values, ctx)
    setBusy(null)
    if (result.ok) {
      setWho(result.value.who)
    } else {
      setError({ message: result.error, field: result.field, command: result.command })
    }
  }
  const save = async (): Promise<void> => {
    setBusy('save')
    setError(null)
    const result = await provider.saveNew(values, ctx)
    setBusy(null)
    if (result.ok) {
      onSaved(result.value)
    } else {
      setError({ message: result.error, field: result.field, command: result.command })
    }
  }
  const visible = (field: WorkSourceFormField): boolean =>
    !field.showWhen || field.showWhen.some((when) => values[when.key] === when.equals)
  const noticeValues = typing ? { ...values, [typing.key]: typing.before } : values
  const notices =
    form.kind === 'fields'
      ? Object.fromEntries(
          form.fields
            .filter(visible)
            .map((field) => [field.key, field.notice?.(noticeValues) ?? null])
        )
      : {}
  const blocked = Object.values(notices).some(Boolean)
  // The error belongs under the secret when the form has one, else under the first field.
  const fieldKeys =
    form.kind === 'fields' ? form.fields.filter(visible).map((field) => field.key) : []
  const mainField =
    form.kind === 'fields'
      ? (form.fields.find((field) => field.kind === 'secret' && visible(field)) ?? form.fields[0])
          .key
      : 'host'
  const errorField = error?.field && fieldKeys.includes(error.field) ? error.field : mainField
  const hostId = useId()
  const hostErrorId = useId()
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">{form.title}</h3>
        <span className="flex-1" />
        {onBack ? (
          <Button type="button" size="xs" variant="ghost" onClick={onBack}>
            {t('workflow.setup.workSource.backToAccounts', 'Back to accounts')}
          </Button>
        ) : null}
      </div>
      {form.kind === 'fields' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {form.fields.filter(visible).map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              error={error && errorField === field.key ? error : undefined}
              checking={busy === 'test'}
              notice={notices[field.key] ?? null}
              onApplyNotice={() => {
                const notice = notices[field.key]
                if (notice) {
                  applyNotice(notice)
                }
              }}
              onChange={(value, isTyping) => set(field.key, value, isTyping)}
              onSettle={settle}
              onCheckAgain={() => void test()}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{form.hint}</p>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={hostId}>{form.hostLabel}</Label>
            <Input
              id={hostId}
              value={values.host ?? ''}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? hostErrorId : undefined}
              onChange={(event) => set('host', event.target.value)}
            />
            {error ? (
              <p id={hostErrorId} role="alert" className="text-xs text-destructive">
                {error.message}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-md border border-border bg-muted/40 px-2 py-1 font-mono text-xs">
              {form.command((values.host ?? '').trim() || form.hostInitial)}
            </code>
            <Button type="button" size="xs" variant="outline" onClick={onOpenTerminal}>
              {t('workflow.setup.workSource.openTerminal', 'Open terminal at root')}
            </Button>
          </div>
        </div>
      )}
      <p role="status" aria-live="polite" className="sr-only">
        {switched?.message}
      </p>
      {who ? (
        <p role="status" className="flex items-center gap-1.5 text-xs text-status-success">
          <Check className="size-3.5" aria-hidden />
          {t('workflow.setup.workSource.connectedAs', 'Connected as {{who}}', { who })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy !== null || blocked}
          onClick={() => void test()}
        >
          {busy === 'test' ? <LoadingSpinner /> : null}
          {busy === 'test' ? t('workflow.setup.workSource.testing', 'Testing…') : form.testLabel}
        </Button>
        <Button
          type="button"
          disabled={busy !== null || blocked || Boolean(error?.command)}
          onClick={() => void save()}
        >
          {busy === 'save' ? <LoadingSpinner /> : null}
          {busy === 'save'
            ? t('workflow.setup.workSource.saving', 'Saving…')
            : t('workflow.setup.workSource.saveUse', 'Save and use for this workspace')}
        </Button>
      </div>
    </div>
  )
}
