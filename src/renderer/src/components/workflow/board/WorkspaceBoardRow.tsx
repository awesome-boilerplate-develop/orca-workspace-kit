import type React from 'react'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiCoarseRelativeTime } from '@/i18n/relative-time-format'
import type {
  WorkspaceBoardItem,
  WorkspaceBoardStatusCategory
} from '../../../../../shared/work-source/workspace-board-item'
import { featureProgress } from '../../../../../shared/work-source/workspace-board-view'

/** Wide: every column. Narrow keeps ID, Title, Status and Open. */
export const BOARD_ROW_GRID =
  'grid-cols-[44px_minmax(0,1fr)_104px_56px] @2xl:grid-cols-[56px_minmax(0,1fr)_112px_120px_96px_56px] @4xl:grid-cols-[56px_minmax(0,1fr)_112px_140px_104px_84px_56px]'

const STATUS_DOT: Record<WorkspaceBoardStatusCategory, string> = {
  todo: 'bg-muted-foreground/60',
  'in-progress': 'bg-workspace-status-progress',
  done: 'bg-status-success'
}

export function StatusDot({
  category
}: {
  category: WorkspaceBoardStatusCategory
}): React.JSX.Element {
  return <span aria-hidden className={cn('size-2 shrink-0 rounded-full', STATUS_DOT[category])} />
}

const TAG_TONE: Partial<Record<WorkspaceBoardItem['type'], string>> = {
  feature: 'text-foreground',
  bug: 'border-destructive/35 text-destructive'
}

export function WorkspaceBoardRow({
  item,
  depth,
  all,
  selected,
  columnValue,
  now,
  onSelect
}: {
  item: WorkspaceBoardItem
  depth: 0 | 1
  all: readonly WorkspaceBoardItem[]
  selected: boolean
  /** The Repository column's text, or the provider's third grouping value. */
  columnValue: string | null
  now: number
  onSelect: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const progress = item.type === 'feature' ? featureProgress(all, item.key) : null
  const typeLabel: Record<WorkspaceBoardItem['type'], string> = {
    feature: t('workflow.board.type.feature', 'feature'),
    story: t('workflow.board.type.story', 'story'),
    bug: t('workflow.board.type.bug', 'bug'),
    task: t('workflow.board.type.task', 'task'),
    other: ''
  }
  return (
    <div
      role="row"
      data-board-row={item.key}
      data-current={selected ? 'true' : undefined}
      onClick={onSelect}
      className={cn(
        'grid items-center gap-3 border-b px-5 py-2 text-[13px]',
        BOARD_ROW_GRID,
        selected ? 'bg-accent' : 'hover:bg-accent/50',
        depth === 1 && 'pl-11'
      )}
    >
      <span className="truncate font-mono text-xs text-muted-foreground">{item.displayId}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="break-words font-medium">{item.title}</span>
        <span className="flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
          {typeLabel[item.type] ? (
            <span className={cn('rounded-sm border px-1.5', TAG_TONE[item.type])}>
              {typeLabel[item.type]}
            </span>
          ) : null}
          {item.parent && depth === 0 ? <span>↳ {item.parent.title}</span> : null}
          {progress && progress.total > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="inline-block h-1 w-20 overflow-hidden rounded-full bg-border"
              >
                <span
                  className="block h-full bg-status-success"
                  style={{ width: `${(progress.done / progress.total) * 100}%` }}
                />
              </span>
              {t('workflow.board.featureProgress', '{{done}}/{{total}} done', progress)}
            </span>
          ) : null}
        </span>
      </span>
      <span className="inline-flex min-w-0 items-center gap-1.5 text-xs">
        <StatusDot category={item.status.category} />
        <span className="truncate">{item.status.name}</span>
      </span>
      <span className="hidden truncate font-mono text-2xs text-muted-foreground @2xl:block">
        {columnValue ?? '—'}
      </span>
      <span className="hidden truncate text-xs text-muted-foreground @2xl:block">
        {item.assignee ? `@${item.assignee.login}` : '—'}
      </span>
      <span className="hidden whitespace-nowrap text-xs text-muted-foreground @4xl:block">
        {item.updatedAt
          ? formatUiCoarseRelativeTime(new Date(item.updatedAt).getTime() - now, intlLocale)
          : '—'}
      </span>
      <span className="flex justify-end">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={!item.url}
          aria-label={t('workflow.board.openItem', 'Open {{id}}', { id: item.displayId })}
          onClick={(event) => {
            event.stopPropagation()
            openAppHttpLink(item.url, { destination: 'system', event })
          }}
        >
          {t('workflow.board.open', 'Open')}
        </Button>
      </span>
    </div>
  )
}
