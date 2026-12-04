import type React from 'react'
import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  uniqueScopes,
  workSourceScopeText,
  type WorkSourceChosenAccount
} from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceContext, WorkSourceProvider } from './work-source-provider'

/** The work items the scopes read, summed; null while counting or when the provider cannot count. */
function useReadableCount(
  provider: WorkSourceProvider,
  account: WorkSourceChosenAccount,
  scopes: readonly WorkSourceScope[],
  ctx: WorkSourceContext
): number | null {
  const [count, setCount] = useState<number | null>(null)
  const key = JSON.stringify([account.id, scopes])
  const latest = useRef({ account, scopes, ctx })
  useLayoutEffect(() => {
    latest.current = { account, scopes, ctx }
  })
  useEffect(() => {
    let stale = false
    const { account: who, scopes: read, ctx: where } = latest.current
    setCount(null)
    void Promise.all(read.map((scope) => provider.countReadable(who, scope, where))).then(
      (counts) => {
        if (!stale && counts.length > 0 && counts.every((entry) => entry !== null)) {
          setCount(counts.reduce<number>((sum, entry) => sum + (entry ?? 0), 0))
        }
      }
    )
    return () => {
      stale = true
    }
  }, [provider, key])
  return count
}

/** 3.7 step 3: what this workspace reads, with the count and Change. */
export function WorkSourceReady({
  provider,
  account,
  scopes,
  ctx,
  onChange
}: {
  provider: WorkSourceProvider
  account: WorkSourceChosenAccount
  scopes: readonly WorkSourceScope[]
  ctx: WorkSourceContext
  onChange: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const read = uniqueScopes([...scopes])
  const count = useReadableCount(provider, account, read, ctx)
  return (
    <div className="flex flex-col gap-3">
      <div
        role="status"
        className="flex flex-col gap-2 rounded-lg border border-status-success/40 bg-status-success/10 p-3"
      >
        <span className="text-sm font-medium">
          {read.length > 1
            ? t('workflow.setup.workSource.readsScopes', 'This workspace reads {{count}} scopes', {
                count: read.length
              })
            : t('workflow.setup.workSource.readsScope', 'This workspace reads this scope')}
        </span>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">
            {t('workflow.setup.workSource.account', 'Account')}
          </dt>
          <dd className="min-w-0 break-words">
            {provider.name} · {account.label}
          </dd>
          {read.map((scope, index) => (
            <div key={workSourceScopeText(scope)} className="contents">
              <dt className="text-muted-foreground">
                {t('workflow.setup.workSource.scopeN', 'Scope {{n}}', { n: index + 1 })}
              </dt>
              <dd className="min-w-0 break-words">{workSourceScopeText(scope)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.workSource.readOnly', 'Read only.')}{' '}
          {count !== null
            ? t('workflow.setup.workSource.countReadable', '{{count}} work items readable.', {
                count
              })
            : ''}{' '}
          {t('workflow.setup.workSource.savedOnApply', 'Saved for this workspace when you apply.')}
        </p>
      </div>
      <div>
        <Button type="button" size="xs" variant="outline" onClick={onChange}>
          {t('workflow.setup.workSource.change', 'Change')}
        </Button>
      </div>
    </div>
  )
}
