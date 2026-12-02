import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'

/** The saved rules are more than the pane holds, so they stay in their files, unedited; new rules can still be added. */
export function SavedRulesReadOnlyNotice(): React.JSX.Element {
  const t = useTranslate()
  return (
    <p
      className="border-b border-theme-accent/20 px-4 py-2 text-xs text-status-warning-text"
      data-setup-rules-readonly
    >
      {t(
        'workflow.setup.rules.savedReadOnly',
        'This workspace has more saved rules than Aurox can edit here, so they are shown read-only and left as they are. Edit them by hand in .workspace/.'
      )}
    </p>
  )
}
