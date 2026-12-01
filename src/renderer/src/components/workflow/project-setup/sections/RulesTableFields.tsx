import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Input } from '@/components/ui/input'
import {
  MAX_RULE_FILE_CHARS,
  MAX_RULE_WHEN_CHARS
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { ruleFileError } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import { setRulesEditorDirty } from './rules-pane-editing'

const HIGHLIGHT_MS = 4000

export const blurOnEnter = (event: React.KeyboardEvent<HTMLInputElement>): void => {
  if (event.key === 'Enter') {
    event.currentTarget.blur()
  }
}

/**
 * A Rules pane field's text: follows the saved value, except while the member has unsaved text (a merge never
 * resets it); the unsaved state holds rule plan merges (rules-pane-editing).
 */
export function useRulesFieldText(
  value: string,
  dirtyKey: string
): { text: string; setText: (text: string) => void; reset: () => void } {
  const [state, setState] = useState({ base: value, text: value })
  let current = state
  if (state.base !== value) {
    current = { base: value, text: state.text === state.base ? value : state.text }
    setState(current)
  }
  const dirty = current.text !== current.base
  useEffect(() => {
    setRulesEditorDirty(dirtyKey, dirty)
  }, [dirtyKey, dirty])
  useEffect(() => () => setRulesEditorDirty(dirtyKey, false), [dirtyKey])
  return {
    text: current.text,
    setText: (text) => setState((previous) => ({ ...previous, text })),
    reset: () => setState((previous) => ({ ...previous, text: previous.base }))
  }
}

/** A rule file's name; a change lands on blur or Enter (an empty or unchanged name goes back). */
export function RuleFileName({
  file,
  onRename
}: {
  file: string
  onRename: (next: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const field = useRulesFieldText(file, `file-name:${file}`)
  const commit = (): void => {
    const next = field.text.trim()
    if (next && next !== file && !ruleFileError(next)) {
      onRename(next)
    } else {
      field.reset()
    }
  }
  return (
    <Input
      value={field.text}
      maxLength={MAX_RULE_FILE_CHARS}
      onChange={(event) => field.setText(event.target.value)}
      onBlur={commit}
      onKeyDown={blurOnEnter}
      variant="code"
      density="compact"
      className="w-48"
      aria-label={t('workflow.setup.rules.fileName', 'Rule file name')}
      aria-invalid={field.text.trim() && ruleFileError(field.text.trim()) ? true : undefined}
      data-setup-rule-file-name
    />
  )
}

/** A rule file's `when` line: when agents open the file. A change lands on blur or Enter. */
export function RuleFileWhen({
  file,
  when,
  onWhen
}: {
  file: string
  when: string
  onWhen: (next: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const field = useRulesFieldText(when, `file-when:${file}`)
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="shrink-0">{t('workflow.setup.rules.whenLabel', 'When')}</span>
      <Input
        value={field.text}
        maxLength={MAX_RULE_WHEN_CHARS}
        onChange={(event) => field.setText(event.target.value)}
        onBlur={() => (field.text.trim() !== when ? onWhen(field.text.trim()) : field.reset())}
        onKeyDown={blurOnEnter}
        placeholder={t('workflow.setup.rules.whenPlaceholder', 'When should agents open it?')}
        density="compact"
        className="min-w-0 flex-1"
        aria-label={t('workflow.setup.rules.whenLine', 'When agents open {{file}}', { file })}
        data-setup-rule-when
      />
    </label>
  )
}

/** Ids the last merge added or moved, for HIGHLIGHT_MS after it. */
export function useFreshIds(
  highlights: { ids: string[]; at: number } | null | undefined
): Set<string> {
  const [now, setNow] = useState(() => Date.now())
  const until = highlights ? highlights.at + HIGHLIGHT_MS : 0
  useEffect(() => {
    const left = until - Date.now()
    if (left <= 0) {
      return
    }
    setNow(Date.now())
    const timer = setTimeout(() => setNow(Date.now()), left)
    return () => clearTimeout(timer)
  }, [until])
  return highlights && now < until ? new Set(highlights.ids) : new Set()
}
