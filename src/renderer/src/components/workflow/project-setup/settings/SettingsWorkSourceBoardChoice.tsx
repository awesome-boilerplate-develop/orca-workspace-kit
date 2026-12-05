import type React from 'react'
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  workSourceScopeText,
  type WorkSourceChosenAccount,
  type WorkSourceConnection
} from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceContext, WorkSourceProvider } from '../work-source/work-source-provider'

/** Item count per saved board, filled in as each loads; absent when the provider cannot count. */
function useBoardCounts(
  provider: WorkSourceProvider,
  account: WorkSourceChosenAccount | null,
  scopes: readonly WorkSourceScope[],
  ctx: WorkSourceContext
): Record<number, number> {
  const [counts, setCounts] = useState<Record<number, number>>({})
  const latest = useRef({ scopes, ctx })
  useLayoutEffect(() => {
    latest.current = { scopes, ctx }
  })
  const key = JSON.stringify([account?.id, scopes])
  useEffect(() => {
    setCounts({})
    if (!account) {
      return
    }
    let stale = false
    latest.current.scopes.forEach((scope, index) => {
      void provider.countReadable(account, scope, latest.current.ctx).then((total) => {
        if (!stale && total !== null) {
          setCounts((current) => ({ ...current, [index]: total }))
        }
      })
    })
    return () => {
      stale = true
    }
  }, [provider, account, key])
  return counts
}

/** An older file saved several boards: the member keeps one, and Apply writes only that scope. */
export function SettingsWorkSourceBoardChoice({
  provider,
  workSource,
  boards,
  account,
  ctx,
  onChoose
}: {
  provider: WorkSourceProvider
  /** The draft's connection: its first scope is the chosen board. */
  workSource: WorkSourceConnection
  /** The boards the saved file holds. */
  boards: readonly WorkSourceScope[]
  /** The saved account the connection names, once found on this computer. */
  account: WorkSourceChosenAccount | null
  ctx: WorkSourceContext
  onChoose: (scope: WorkSourceScope) => void
}): React.JSX.Element {
  const t = useTranslate()
  const name = useId()
  const counts = useBoardCounts(provider, account, boards, ctx)
  const chosen = workSource.scopes.length === 1 ? workSource.scopes[0] : boards[0]
  const picked = Math.max(
    0,
    boards.findIndex((scope) => workSourceScopeText(scope) === workSourceScopeText(chosen))
  )
  // Opening the tab makes the first board a pending change; Discard returns to the saved file.
  const onChooseEvent = useEffectEvent(onChoose)
  const opened = useRef(false)
  const pending = workSource.scopes.length > 1
  useEffect(() => {
    if (!opened.current && pending) {
      opened.current = true
      onChooseEvent(boards[0])
    }
  }, [pending, boards])
  return (
    <div
      role="group"
      aria-label={t('workflow.setup.workSource.manyBoardsGroup', 'Saved boards')}
      className="col-span-full flex flex-col gap-2 rounded-lg border border-status-warning-border bg-status-warning-background p-3 text-sm"
      data-work-source-many-boards=""
    >
      <p className="flex flex-wrap items-center gap-2 font-medium">
        <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
        {t(
          'workflow.setup.workSource.manyBoardsTitle',
          'This workspace was saved with {{count}} boards',
          { count: boards.length }
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.workSource.manyBoardsDetail',
          'A workspace reads one board now. Choose the one to keep; Apply changes writes only that board.'
        )}
      </p>
      <div role="radiogroup" className="flex flex-col gap-1.5">
        {boards.map((scope, index) => (
          <label
            key={workSourceScopeText(scope)}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2',
              index === picked && 'border-foreground/60 bg-accent'
            )}
          >
            <input
              type="radio"
              name={name}
              checked={index === picked}
              onChange={() => onChoose(scope)}
            />
            <span className="min-w-0 flex-1 break-words">{workSourceScopeText(scope)}</span>
            {index === 0 ? (
              <span className="text-xs text-muted-foreground">
                {t('workflow.setup.workSource.firstBoard', 'First saved')}
              </span>
            ) : null}
            {counts[index] !== undefined ? (
              <span className="text-xs text-muted-foreground">
                {t('workflow.setup.workSource.boardItems', '{{count}} items', {
                  count: counts[index]
                })}
              </span>
            ) : null}
          </label>
        ))}
      </div>
    </div>
  )
}
