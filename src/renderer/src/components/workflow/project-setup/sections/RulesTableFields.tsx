import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  MAX_RULE_FILE_CHARS,
  MAX_RULE_WHEN_CHARS,
  type WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'

const HIGHLIGHT_MS = 4000

export function OriginBadge({
  origin,
  agentLabel
}: {
  origin: WorkspaceSetupRuleDecision['origin']
  agentLabel: string
}): React.JSX.Element | null {
  const t = useTranslate()
  switch (origin) {
    case 'chat':
      return <Badge variant="secondary">{t('workflow.setup.rules.originYou', 'You')}</Badge>
    case 'agents-md':
      return (
        <Badge variant="outline">
          {t('workflow.setup.rules.originAgentsMd', 'From AGENTS.md')}
        </Badge>
      )
    case 'suggested':
      return (
        <Badge variant="outline">
          {t('workflow.setup.rules.originSuggested', 'Suggested by {{agent}}', {
            agent: agentLabel
          })}
        </Badge>
      )
    case undefined:
      return null
  }
}

const blurOnEnter = (event: React.KeyboardEvent<HTMLInputElement>): void => {
  if (event.key === 'Enter') {
    event.currentTarget.blur()
  }
}

/** A rule file group's name; a change lands on blur or Enter. */
export function RuleFileName({
  file,
  onRename
}: {
  file: string
  onRename: (next: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [name, setName] = useState(file)
  useEffect(() => setName(file), [file])
  return (
    <Input
      value={name}
      maxLength={MAX_RULE_FILE_CHARS}
      onChange={(event) => setName(event.target.value)}
      onBlur={() => name.trim() && name.trim() !== file && onRename(name.trim())}
      onKeyDown={blurOnEnter}
      variant="code"
      density="compact"
      className="w-48"
      aria-label={t('workflow.setup.rules.fileName', 'Rule file name')}
      data-setup-rule-file-name
    />
  )
}

/** A rule file group's `when` line: when agents open the file. A change lands on blur or Enter. */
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
  const [line, setLine] = useState(when)
  useEffect(() => setLine(when), [when])
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="shrink-0">{t('workflow.setup.rules.whenLabel', 'When')}</span>
      <Input
        value={line}
        maxLength={MAX_RULE_WHEN_CHARS}
        onChange={(event) => setLine(event.target.value)}
        onBlur={() => line.trim() !== when && onWhen(line.trim())}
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
