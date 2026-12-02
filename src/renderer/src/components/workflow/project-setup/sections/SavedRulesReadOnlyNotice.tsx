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
  rows
}: {
  rows?: readonly SavedReadOnlyRule[]
}): React.JSX.Element {
  const t = useTranslate()
  const where = (row: SavedReadOnlyRule): string =>
    row.place === 'always'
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
        {t(
          'workflow.setup.rules.savedReadOnly',
          'This workspace has more saved rules than Aurox can edit here, so they are shown read-only and left as they are. Edit them by hand in .workspace/.'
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
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
