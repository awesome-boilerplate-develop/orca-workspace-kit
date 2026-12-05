import type React from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatUiCoarseRelativeTime } from '@/i18n/relative-time-format'
import { BOARD_ROW_GRID } from './WorkspaceBoardRow'
import { cn } from '@/lib/class-names'

export function BoardBanner({
  tone,
  title,
  detail,
  actionLabel,
  onAction
}: {
  tone: 'error' | 'warning'
  title: string
  detail: string
  actionLabel: string
  onAction: () => void
}): React.JSX.Element {
  return (
    <div
      role="alert"
      className={cn(
        'mx-5 mt-2.5 flex flex-wrap items-center gap-2.5 rounded-lg border px-3 py-2 text-xs',
        tone === 'error'
          ? 'border-destructive/35 bg-destructive/5'
          : 'border-status-warning-border bg-status-warning-background'
      )}
    >
      <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
      <b className="font-medium">{title}</b>
      <span className="min-w-0 break-words text-muted-foreground">{detail}</span>
      <span className="flex-1" />
      <Button type="button" size="xs" variant="outline" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  )
}

/** "showing the list from 4 minutes ago", or that nothing was ever read. */
export function useLastLoadedText(loadedAt: number | null, now: number): string {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  return loadedAt === null
    ? t('workflow.board.nothingLoaded', 'Nothing was loaded yet.')
    : t('workflow.board.showingListFrom', 'Showing the list from {{when}}.', {
        when: formatUiCoarseRelativeTime(loadedAt - now, intlLocale)
      })
}

export function BoardEmpty({
  title,
  detail,
  actionLabel,
  onAction
}: {
  title: string
  detail: string
  actionLabel?: string
  onAction?: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2.5 px-5 py-16 text-center">
      <b className="text-sm font-medium">{title}</b>
      <p className="max-w-[52ch] text-xs text-muted-foreground">{detail}</p>
      {actionLabel && onAction ? (
        <Button type="button" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function BoardColumnHeader({ thirdLabel }: { thirdLabel: string }): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      role="row"
      className={cn(
        'grid gap-3 border-b px-5 py-1.5 text-2xs text-muted-foreground',
        BOARD_ROW_GRID
      )}
    >
      <span>{t('workflow.board.column.id', 'ID')}</span>
      <span>{t('workflow.board.column.title', 'Title')}</span>
      <span>{t('workflow.board.column.status', 'Status')}</span>
      <span className="hidden @2xl:block">{thirdLabel}</span>
      <span className="hidden @4xl:block">{t('workflow.board.column.assignee', 'Assignee')}</span>
      <span className="hidden @2xl:block">{t('workflow.board.column.updated', 'Updated')}</span>
      <span />
    </div>
  )
}

export function BoardSkeleton({ thirdLabel }: { thirdLabel: string }): React.JSX.Element {
  return (
    <div aria-busy="true">
      <BoardColumnHeader thirdLabel={thirdLabel} />
      {Array.from({ length: 9 }, (_, index) => (
        <div
          key={index}
          className={cn('grid items-center gap-3 border-b px-5 py-3', BOARD_ROW_GRID)}
        >
          <span className="h-3.5 w-8 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
          <span
            className="h-3.5 animate-pulse rounded-sm bg-muted motion-reduce:animate-none"
            style={{ width: `${50 + ((index * 37) % 40)}%` }}
          />
          <span className="h-3.5 w-16 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
          <span className="hidden h-3.5 animate-pulse rounded-sm bg-muted @2xl:block motion-reduce:animate-none" />
          <span className="hidden h-3.5 animate-pulse rounded-sm bg-muted @4xl:block motion-reduce:animate-none" />
          <span className="hidden h-3.5 animate-pulse rounded-sm bg-muted @2xl:block motion-reduce:animate-none" />
          <span />
        </div>
      ))}
    </div>
  )
}
