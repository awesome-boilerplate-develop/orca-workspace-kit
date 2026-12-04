import type React from 'react'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { Plus, X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { parseRemoteLocation } from '../../../../../../shared/workflow/workspace-setup-work-source-remotes'
import {
  MAX_WORK_SOURCE_SCOPES,
  type WorkSourceChosenAccount
} from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type {
  WorkSourceContext,
  WorkSourceLevel,
  WorkSourceOption,
  WorkSourceProvider
} from './work-source-provider'

type FieldStatus = 'loading' | 'error' | 'ready'

const WHOLE = '__whole__'

/** The option a repository remote points at, so the project field starts on it (3.7). */
function remoteMatch(
  options: readonly WorkSourceOption[],
  ctx: WorkSourceContext,
  project: string | undefined
): string | null {
  const paths = [
    ...(project ? [project] : []),
    ...ctx.remotes.flatMap((remote) => parseRemoteLocation(remote)?.path ?? [])
  ]
  return (
    options.find((option) =>
      paths.some((path) => path === option.value || path.split('/').includes(option.value))
    )?.value ?? null
  )
}

function ScopeField({
  provider,
  account,
  ctx,
  level,
  parents,
  value,
  disabled,
  hint,
  hintProject,
  earlier,
  isLast,
  onChange,
  onStatus
}: {
  provider: WorkSourceProvider
  account: WorkSourceChosenAccount
  ctx: WorkSourceContext
  level: WorkSourceLevel
  parents: WorkSourceScope
  value: string
  disabled: boolean
  hint: string | undefined
  hintProject: string | undefined
  /** The scopes above this row; a new row starts on a choice they do not use. */
  earlier: readonly WorkSourceScope[]
  isLast: boolean
  onChange: (value: string) => void
  onStatus: (status: FieldStatus) => void
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const errorId = useId()
  const [options, setOptions] = useState<WorkSourceOption[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const chosen = useRef(false)
  const latest = useRef({
    onChange,
    onStatus,
    value,
    ctx,
    hintProject,
    account,
    level,
    parents,
    earlier,
    isLast
  })
  useLayoutEffect(() => {
    latest.current = {
      onChange,
      onStatus,
      value,
      ctx,
      hintProject,
      account,
      level,
      parents,
      earlier,
      isLast
    }
  })
  const parentKey = JSON.stringify(parents)
  useEffect(() => {
    if (disabled) {
      setOptions(null)
      setError(null)
      latest.current.onStatus('ready')
      return
    }
    let stale = false
    setOptions(null)
    setError(null)
    latest.current.onStatus('loading')
    const { account: current, level: field, parents: upper } = latest.current
    void provider.listOptions(current, field.key, upper, latest.current.ctx).then((result) => {
      if (stale) {
        return
      }
      if (!result.ok) {
        setError(result.error)
        latest.current.onStatus('error')
        return
      }
      setOptions(result.value)
      latest.current.onStatus('ready')
      const known = result.value.some((option) => option.value === latest.current.value)
      if (!known && latest.current.value !== '') {
        latest.current.onChange('')
      }
      // The member's own pick stands; else a single choice, the option the provider prefers (the member's team, the
      // requirement board) or the repository remote's project.
      if (!chosen.current && (!known || latest.current.value === '')) {
        const used = latest.current.earlier
          .filter((row) =>
            Object.entries(upper).every(
              ([key, was]) =>
                (Object.entries(row).find(([name]) => name === key)?.[1] ?? '') === was
            )
          )
          .map((row) => row[field.key] ?? '')
        const fresh = result.value.filter((option) => !used.includes(option.value))
        // A last field with every choice used stays empty for the member; an earlier one goes deeper.
        const choices = fresh.length > 0 || latest.current.isLast ? fresh : result.value
        const only = !field.whole && choices.length === 1 ? choices[0].value : null
        const picked =
          only ??
          choices.find((option) => option.preselect)?.value ??
          (field.whole
            ? null
            : remoteMatch(choices, latest.current.ctx, latest.current.hintProject)) ??
          (latest.current.earlier.length > 0 && !field.whole ? (choices[0]?.value ?? null) : null)
        if (picked) {
          latest.current.onChange(picked)
        }
      }
    })
    return () => {
      stale = true
    }
  }, [provider, account.id, level.key, parentKey, disabled, attempt])
  const loading = !disabled && options === null && error === null
  const entries: WorkSourceOption[] = [
    ...(level.whole ? [{ value: WHOLE, label: level.whole }] : []),
    ...(options ?? [])
  ]
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{level.label}</Label>
      <Select
        value={value === '' && level.whole ? WHOLE : value}
        disabled={disabled || loading || error !== null}
        onValueChange={(next) => {
          chosen.current = true
          onChange(next === WHOLE ? '' : next)
        }}
      >
        <SelectTrigger
          id={id}
          size="sm"
          className="w-full min-w-0"
          aria-busy={loading || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        >
          <SelectValue
            placeholder={
              loading
                ? t('workflow.setup.workSource.loading', 'Loading…')
                : t('workflow.setup.workSource.choose', 'Choose…')
            }
          />
        </SelectTrigger>
        <SelectContent>
          {disabled && level.whole ? (
            <SelectItem value={WHOLE}>
              {t('workflow.setup.workSource.wholeProjectLocked', 'Whole project')}
            </SelectItem>
          ) : (
            entries.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex flex-wrap items-center gap-2 text-xs text-destructive"
        >
          {error}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            {t('workflow.setup.workSource.retry', 'Retry')}
          </Button>
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

/** 3.7 step 2: one row per scope (several scopes, one account); Use scopes needs every field loaded. */
export function WorkSourceScopeStage({
  provider,
  account,
  ctx,
  hintProject,
  scopes,
  onScopes,
  onComplete,
  onChangeAccount,
  onConfirm
}: {
  provider: WorkSourceProvider
  account: WorkSourceChosenAccount
  ctx: WorkSourceContext
  hintProject: string | undefined
  scopes: readonly WorkSourceScope[]
  onScopes: (scopes: WorkSourceScope[]) => void
  /** The rows hold a full, loaded choice: the step can continue without pressing Use. */
  onComplete: (complete: boolean) => void
  onChangeAccount: () => void
  onConfirm: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [statuses, setStatuses] = useState<Record<string, FieldStatus>>({})
  const rows = scopes.length > 0 ? scopes : [{}]
  const report = useCallback((key: string, status: FieldStatus): void => {
    setStatuses((current) => (current[key] === status ? current : { ...current, [key]: status }))
  }, [])
  const setField = (row: number, key: keyof WorkSourceScope, value: string): void => {
    onScopes(rows.map((scope, index) => (index === row ? { ...scope, [key]: value } : scope)))
  }
  const levelDisabled = (scope: WorkSourceScope, at: number): boolean =>
    provider.levels.slice(0, at).some((level) => level.whole && !scope[level.key])
  const requiredMissing = rows.some((scope) =>
    provider.levels.some(
      (level, at) => !level.whole && !levelDisabled(scope, at) && !scope[level.key]
    )
  )
  // An optional level left on its whole choice does not need its list, so a failed list there is only a hint.
  const pending = rows.some((scope, row) =>
    provider.levels.some((level) => {
      const status = statuses[`${row}:${level.key}`]
      return status !== 'ready' && !(status === 'error' && level.whole && !scope[level.key])
    })
  )
  const many = rows.length > 1
  const complete = !pending && !requiredMissing
  const rowsKey = JSON.stringify(rows)
  const reportComplete = useEffectEvent(onComplete)
  useEffect(() => {
    reportComplete(complete)
  }, [complete, rowsKey])
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">
          {t('workflow.setup.workSource.chooseRead', 'Choose what this workspace reads')}
        </h3>
        <span className="text-xs text-muted-foreground">
          {provider.name} · {account.label}
        </span>
        <span className="flex-1" />
        <Button type="button" size="xs" variant="ghost" onClick={onChangeAccount}>
          {t('workflow.setup.workSource.changeAccount', 'Change account')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.workSource.boardHint',
          'Where your team tracks work in {{provider}}, separate from the repositories in this workspace. Lists load from your account; leave a narrower field on its first choice to read the whole project.',
          { provider: provider.name }
        )}
      </p>
      <div className="flex flex-col gap-3">
        {rows.map((scope, row) => (
          <div
            key={row}
            className="flex flex-col gap-2 rounded-lg border border-border p-3"
            data-work-source-scope={row}
          >
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {t('workflow.setup.workSource.scopeN', 'Scope {{n}}', { n: row + 1 })}
              </span>
              <span className="flex-1" />
              {many ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t('workflow.setup.workSource.removeScope', 'Remove scope {{n}}', {
                    n: row + 1
                  })}
                  onClick={() => onScopes(rows.filter((_, index) => index !== row))}
                >
                  <X aria-hidden />
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 @lg:grid-cols-2">
              {provider.levels.map((level, at) => {
                const parents = Object.fromEntries(
                  provider.levels
                    .slice(0, at)
                    .map((earlier) => [earlier.key, scope[earlier.key] ?? ''])
                )
                return (
                  <ScopeField
                    key={level.key}
                    provider={provider}
                    account={account}
                    ctx={ctx}
                    level={level}
                    parents={parents}
                    value={scope[level.key] ?? ''}
                    disabled={levelDisabled(scope, at)}
                    hint={level.hint}
                    hintProject={level.key === 'project' ? hintProject : undefined}
                    earlier={rows.slice(0, row)}
                    isLast={at === provider.levels.length - 1}
                    onChange={(value) => setField(row, level.key, value)}
                    onStatus={(status) => report(`${row}:${level.key}`, status)}
                  />
                )
              })}
            </div>
          </div>
        ))}
        {rows.length < MAX_WORK_SOURCE_SCOPES ? (
          <Button
            type="button"
            variant="outline"
            className="justify-start"
            onClick={() => onScopes([...rows, {}])}
          >
            <Plus aria-hidden />
            {t('workflow.setup.workSource.addScope', 'Add another team or project')}
          </Button>
        ) : null}
      </div>
      <div>
        <Button type="button" disabled={pending || requiredMissing} onClick={onConfirm}>
          {pending ? <LoadingSpinner /> : null}
          {many
            ? t('workflow.setup.workSource.useScopes', 'Use these scopes for this workspace')
            : t('workflow.setup.workSource.useScope', 'Use this scope for this workspace')}
        </Button>
      </div>
    </div>
  )
}
