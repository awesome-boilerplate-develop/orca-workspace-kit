import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { SavedReadOnlyRule } from '../../../../../../shared/workflow/workspace-setup-read-only-rules'

/** Each row with a key that stays put: where it is, its text, and which repeat of that line it is. */
function keyedRows(rows: readonly SavedReadOnlyRule[]): { key: string; row: SavedReadOnlyRule }[] {
  const seen = new Map<string, number>()
  return rows.map((row) => {
    const base = `${row.place}\u0000${row.file ?? ''}\u0000${row.text}`
    const repeat = seen.get(base) ?? 0
    seen.set(base, repeat + 1)
    return { key: `${base}\u0000${repeat}`, row }
  })
}

/** The saved rules are more than the pane holds, so they stay in their files, unedited; new rules can still be added. */
export function SavedRulesReadOnlyNotice({
  rows,
  overLimit
}: {
  rows?: readonly SavedReadOnlyRule[]
  overLimit: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const why = (row: SavedReadOnlyRule): string => {
    switch (row.reason) {
      case 'multi-line':
      case 'compound':
        return t('workflow.setup.rules.lockedCompound', 'more than one line')
      case 'inline-html':
        return t('workflow.setup.rules.lockedHtml', 'has HTML or a comment')
      case 'task':
        return t('workflow.setup.rules.lockedTask', 'task box')
      case 'case-collision':
        return t('workflow.setup.rules.lockedCollision', 'file name differs only by case')
      case 'unreadable':
        return t('workflow.setup.rules.lockedUnreadable', 'Markdown structure not readable here')
      case 'too-long':
        return t('workflow.setup.rules.lockedLong', 'too long')
      case 'indented':
      case 'over-limit':
      case undefined:
        return ''
    }
  }
  const where = (row: SavedReadOnlyRule): string =>
    row.reason === 'unreadable'
      ? (row.file ?? '')
      : row.place === 'always'
        ? t('workflow.setup.rules.readOnlyEveryTask', 'Every task')
        : row.place === 'docs'
          ? t('workflow.setup.rules.readOnlyDocs', 'Docs')
          : (row.file ?? '')
  return (
    <div
      className="border-b border-theme-accent/20 px-4 py-2 text-xs text-status-warning-text"
      data-setup-rules-readonly
    >
      <p>
        {overLimit
          ? t(
              'workflow.setup.rules.savedReadOnly',
              'This workspace has more saved rules than Aurox can edit here, so they are shown read-only and left as they are. Edit them by hand in .workspace/.'
            )
          : t(
              'workflow.setup.rules.savedLocked',
              'These saved rules are left as they are: Aurox cannot edit them safely here. Edit them by hand in .workspace/.'
            )}
      </p>
      {rows && rows.length > 0 ? (
        <ul
          className="mt-2 max-h-48 space-y-1 overflow-y-auto text-muted-foreground scrollbar-sleek"
          data-setup-rules-readonly-list
        >
          {keyedRows(rows).map(({ key, row }) => (
            <li key={key} className="flex gap-2">
              <span className="shrink-0 text-foreground/70">{where(row)}</span>
              <span className="min-w-0 break-words">{row.text}</span>
              {why(row) ? <span className="shrink-0 text-foreground/50">({why(row)})</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
