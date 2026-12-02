import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { WorkspaceRuleSummary } from '../../workspace-kit/workspace-kit-snapshot'

export type SavedRules = {
  /** The instructions' Every task lines as saved. */
  alwaysLines: readonly string[]
  files: readonly WorkspaceRuleSummary[]
}

export function hasSavedRules(saved: SavedRules | null): boolean {
  return saved !== null && (saved.alwaysLines.length > 0 || saved.files.length > 0)
}

const BULLET = /^\s*[-*]\s+/
const ruleFilePath = (file: string): string => `rules/${file}`

/** A rerun's Rules pane: what is already saved, read-only; edits and new rules go in the rows above it. */
export function RulesSavedGroup({ saved }: { saved: SavedRules }): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-col gap-1.5" data-setup-rule-group="saved">
      <div className="flex flex-col">
        <span className="text-sm font-medium">
          {t('workflow.setup.rules.paneSaved', 'Already saved')}
        </span>
        <span className="text-2xs text-muted-foreground">
          {t(
            'workflow.setup.rules.paneSavedSub',
            'Stays as it is unless you change it in the workspace files'
          )}
        </span>
      </div>
      <ul className="flex flex-col text-muted-foreground">
        {saved.alwaysLines.map((line) => (
          <li key={line} className="flex gap-2 px-2 py-1 text-sm break-words" data-setup-rule-saved>
            <span className="min-w-0 flex-1">{line.replace(BULLET, '')}</span>
            <span className="shrink-0 font-mono text-2xs">
              {t('workflow.setup.rules.paneEveryTask', 'Every task')}
            </span>
          </li>
        ))}
        {saved.files.map((rule) => (
          <li
            key={rule.file}
            className="flex gap-2 px-2 py-1 text-sm break-words"
            data-setup-rule-saved
          >
            <span className="min-w-0 flex-1">{rule.when?.trim() || ruleFilePath(rule.file)}</span>
            <span className="shrink-0 font-mono text-2xs">{ruleFilePath(rule.file)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
