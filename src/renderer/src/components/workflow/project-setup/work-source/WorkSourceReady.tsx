import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  workSourceScopeText,
  type WorkSourceChosenAccount
} from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceContext, WorkSourceProvider } from './work-source-provider'
import { useBoardReadableCount } from './use-board-readable-count'
import { WorkSourceBoardFacts } from './WorkSourceBoardFacts'

/** 3.7 step 3: the account, the board and its item count, with Change. */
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
  const scope = scopes[0]
  const count = useBoardReadableCount(provider, account, scope, ctx)
  return (
    <div className="flex flex-col gap-3">
      <div
        role="status"
        className="flex flex-col gap-2 rounded-lg border border-status-success/40 bg-status-success/10 p-3"
      >
        <span className="text-sm font-medium">
          {t('workflow.setup.workSource.readsBoard', 'This workspace reads this board')}
        </span>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">
            {t('workflow.setup.workSource.account', 'Account')}
          </dt>
          <dd className="min-w-0 break-words">
            {provider.name} · {account.label}
          </dd>
          <dt className="text-muted-foreground">{t('workflow.setup.workSource.board', 'Board')}</dt>
          <dd className="min-w-0 break-words">{scope ? workSourceScopeText(scope) : '—'}</dd>
          {count !== null ? (
            <>
              <dt className="text-muted-foreground">
                {t('workflow.setup.workSource.items', 'Items')}
              </dt>
              <dd>{count}</dd>
            </>
          ) : null}
        </dl>
        <WorkSourceBoardFacts
          providerName={provider.name}
          count={null}
          url={scope ? (provider.boardUrl?.(account, scope) ?? null) : null}
        />
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.workSource.readOnly', 'Read only.')}{' '}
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
