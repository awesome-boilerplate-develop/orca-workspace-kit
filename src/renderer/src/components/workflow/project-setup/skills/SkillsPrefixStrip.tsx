import type React from 'react'
import { useId } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Input } from '@/components/ui/input'
import { skillPrefixProblem } from '../../../../../../shared/workspace-kit/skill-link-prefix'
import { prefixExample, type SkillRow } from './skills-view-model'

/** The repo's link prefix, editable at the top of its group; the example shows how a linked item is named. */
export function SkillsPrefixStrip({
  prefix,
  rows,
  taken,
  onChange
}: {
  prefix: string
  rows: readonly SkillRow[]
  /** The prefixes of the other repos: a prefix is one repo's. */
  taken: readonly string[]
  onChange: (prefix: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const example = prefixExample(prefix || '?', rows)
  const problem = skillPrefixProblem(prefix)
  const clash = taken.includes(prefix)
  const error =
    problem === 'characters'
      ? t('workflow.setup.skills.prefixCharacters', 'Use a-z and 0-9 only.')
      : problem === 'too-short'
        ? t('workflow.setup.skills.prefixShort', 'Use at least 3 characters.')
        : problem === 'too-long'
          ? t('workflow.setup.skills.prefixLong', 'Use at most 14 characters.')
          : clash
            ? t('workflow.setup.skills.prefixTaken', 'Another repository uses this prefix.')
            : null
  return (
    <div
      className="mx-3 mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm"
      data-setup-skill-prefix
    >
      <label htmlFor={id} className="font-semibold">
        {t('workflow.setup.skills.linkPrefix', 'Link prefix')}
      </label>
      <span className="inline-flex items-center gap-1">
        <Input
          id={id}
          value={prefix}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          variant="code"
          className="h-7 w-32"
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          spellCheck={false}
        />
        <span className="font-mono text-muted-foreground">-</span>
      </span>
      {example ? (
        <span className="text-xs text-muted-foreground">
          {t('workflow.setup.skills.prefixExample', 'Repo-specific items are linked as {{name}}', {
            name: example.text
          })}
        </span>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
