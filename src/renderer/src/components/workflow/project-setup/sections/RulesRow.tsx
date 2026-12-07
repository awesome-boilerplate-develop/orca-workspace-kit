import type React from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { FileText, X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  MAX_RULE_TEXT_CHARS,
  type WorkspaceSetupDraft,
  type WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import { groupKindOf } from './rule-table-groups'
import { focusRuleDestination } from './rules-pane-focus'
import { useRulesFieldText } from './RulesTableFields'
import { CustomFileForm, DocLinkForm, rulesPath } from './RulesFileForms'
import { AfterApplyPill, RuleDocMarkLines, type RuleDocMark } from './RuleDocMarks'

/** Where a row goes, as the file pill names it. */
export type RuleDestination =
  | { kind: 'always' | 'keep' | 'merge-skill' }
  | { kind: 'doc-link'; path: string }
  | { kind: 'file'; file: string; when: string }
  | { kind: 'agent' }

const AGENT_VALUE = '__agent'
const CUSTOM_VALUE = '__custom'
const DOC_VALUE = 'doc-link'
const INSTRUCTIONS_FILE = 'instructions.md'
const SPOKEN_RULE_CHARS = 60

function destinationValue(
  row: WorkspaceSetupRuleDecision,
  kind: WorkspaceSetupDraft['kind'],
  canonical: (file: string) => string
): string {
  const group = groupKindOf(row, kind)
  switch (group) {
    case 'file':
      return `file:${canonical(row.ruleFile ?? '')}`
    case 'agents-md':
      return 'keep'
    case 'skill':
      return 'merge-skill'
    case 'always':
    case 'doc-link':
      return group
  }
}

/** The start of a rule's text, enough for a screen reader to tell the rows' controls apart. */
function spokenRuleName(title: string): string {
  const text = title.trim()
  return text.length > SPOKEN_RULE_CHARS ? `${text.slice(0, SPOKEN_RULE_CHARS).trimEnd()}…` : text
}

/** The pill's tone: every task = positive, a rules/ file = the pane's accent, a doc link or kept row = neutral. */
function destinationTone(
  open: 'custom' | 'doc' | null,
  current: string
): 'accent' | 'positive' | 'neutral' {
  if (open === 'doc') {
    return 'neutral'
  }
  if (open === 'custom' || current.startsWith('file:')) {
    return 'accent'
  }
  return current === 'always' ? 'positive' : 'neutral'
}

function growToContent(element: HTMLTextAreaElement | null): void {
  if (element) {
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }
}

const oneLineText = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim()

/**
 * A rule's text as a borderless field that grows with its lines. Enter saves (Shift+Enter breaks the line), Esc puts
 * the saved text back, and saving nothing removes the rule. A save also lands when the field loses focus.
 */
function RuleTextField({
  row,
  onText,
  onRemove
}: {
  row: WorkspaceSetupRuleDecision
  onText: (text: string) => void
  onRemove: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const field = useRulesFieldText(row.title, `rule-text:${row.id}`)
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => growToContent(ref.current), [field.text])
  const commit = (): void => {
    const next = oneLineText(field.text)
    if (next === '') {
      onRemove()
    } else if (next !== row.title) {
      onText(next)
    } else {
      field.reset()
    }
  }
  return (
    <Textarea
      ref={ref}
      rows={1}
      value={field.text}
      maxLength={MAX_RULE_TEXT_CHARS}
      variant="inline"
      aria-label={t('workflow.setup.rules.ruleText', 'Rule text')}
      onChange={(event) => field.setText(event.target.value)}
      onBlur={() => commit()}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) {
          return
        }
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault()
          commit()
        } else if (event.key === 'Escape') {
          event.stopPropagation()
          field.reset()
        }
      }}
      data-setup-rule-text
    />
  )
}

const ROW_CLASS =
  'group flex flex-col gap-1 rounded-md border border-transparent px-2 py-1.5 hover:border-border focus-within:border-theme-accent focus-within:bg-background motion-safe:transition-colors motion-safe:duration-700'

/** One rule: its text, the file it is saved to, ✦ when the agent suggested it, and × to remove it. */
export function RulesRow({
  row,
  kind,
  agentLabel,
  fileNames,
  whenOf,
  canPlace,
  checkDoc,
  fresh,
  docMark,
  onText,
  onRemove,
  onDestination
}: {
  row: WorkspaceSetupRuleDecision
  kind: WorkspaceSetupDraft['kind']
  agentLabel: string
  fileNames: readonly string[]
  whenOf: (file: string) => string
  /** An agent can take a placement request (a session can start); hides Let … choose otherwise. */
  canPlace: boolean
  /** Whether a workspace-relative path is an existing file; null hides Link to a doc. */
  checkDoc: ((path: string) => Promise<boolean>) | null
  fresh: boolean
  /** Team docs marks (3.5): the suggestion's source doc, an after-Apply link, a broken link. */
  docMark: RuleDocMark | null
  onText: (row: WorkspaceSetupRuleDecision, text: string) => void
  onRemove: (row: WorkspaceSetupRuleDecision) => void
  onDestination: (row: WorkspaceSetupRuleDecision, destination: RuleDestination) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [form, setForm] = useState<'custom' | 'doc' | null>(null)
  const canonical = (file: string): string =>
    fileNames.find((name) => foldWorkspacePath(name) === foldWorkspacePath(file)) ?? file
  const current = destinationValue(row, kind, canonical)
  const tone = destinationTone(form, current)
  const rowRef = useRef<HTMLLIElement>(null)
  const place = (destination: RuleDestination): void => {
    const pane = rowRef.current?.closest('[data-setup-rules-pane]') ?? null
    onDestination(row, destination)
    focusRuleDestination(row.id, pane)
  }
  const choose = (value: string): void => {
    if (value === CUSTOM_VALUE || value === DOC_VALUE) {
      setForm(value === CUSTOM_VALUE ? 'custom' : 'doc')
      return
    }
    setForm(null)
    if (value === AGENT_VALUE) {
      place({ kind: 'agent' })
    } else if (value.startsWith('file:')) {
      const file = canonical(value.slice('file:'.length))
      place({ kind: 'file', file, when: whenOf(file) })
    } else if (value === 'always' || value === 'keep' || value === 'merge-skill') {
      place({ kind: value })
    }
  }
  return (
    <li
      ref={rowRef}
      className={cn(
        ROW_CLASS,
        fresh ? 'bg-accent' : '',
        docMark?.broken ? 'border-status-warning-border bg-status-warning-background' : ''
      )}
      data-setup-rule={row.id}
      data-setup-rule-new={fresh ? true : undefined}
      data-setup-rule-broken={docMark?.broken ? true : undefined}
    >
      <RuleTextField
        row={row}
        onText={(text) => onText(row, text)}
        onRemove={() => onRemove(row)}
      />
      {docMark ? <RuleDocMarkLines mark={docMark} row={row} onRemove={onRemove} /> : null}
      <div className="flex min-w-0 items-center gap-2">
        <Select
          value={form === 'custom' ? CUSTOM_VALUE : form === 'doc' ? DOC_VALUE : current}
          onValueChange={choose}
        >
          <SelectTrigger
            size="sm"
            pill={tone}
            className="min-w-0 max-w-full"
            data-setup-rule-destination
            data-setup-rule-tone={tone}
            aria-label={t('workflow.setup.rules.savedToFileFor', 'Saved to file for: {{rule}}', {
              rule: spokenRuleName(row.title)
            })}
          >
            <FileText className="text-current" aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="always">{INSTRUCTIONS_FILE}</SelectItem>
            {fileNames.map((file) => (
              <SelectItem key={file} value={`file:${file}`}>
                {rulesPath(file)}
              </SelectItem>
            ))}
            {current.startsWith('file:') && !fileNames.includes(current.slice(5)) ? (
              <SelectItem value={current}>{rulesPath(current.slice(5))}</SelectItem>
            ) : null}
            {checkDoc || current === DOC_VALUE ? (
              <SelectItem value={DOC_VALUE}>
                {t('workflow.setup.rules.destDocLink', 'Link to a doc')}
              </SelectItem>
            ) : null}
            {kind === 'multi-repo' && row.origin === 'agents-md' ? (
              <SelectItem value="keep">
                {t('workflow.setup.rules.keep', 'Keep in AGENTS.md')}
              </SelectItem>
            ) : null}
            {kind === 'multi-repo' ? (
              <SelectItem value="merge-skill">
                {t('workflow.setup.rules.mergeSkill', 'Merge into skill')}
              </SelectItem>
            ) : null}
            <SelectSeparator />
            {canPlace ? (
              <SelectItem value={AGENT_VALUE}>
                {t('workflow.setup.rules.destAgent', '✦ Let {{agent}} choose the file', {
                  agent: agentLabel
                })}
              </SelectItem>
            ) : null}
            <SelectItem value={CUSTOM_VALUE}>
              {t('workflow.setup.rules.destCustom', 'Custom file in rules/…')}
            </SelectItem>
          </SelectContent>
        </Select>
        {row.origin === 'suggested' ? (
          <span
            className="shrink-0 text-xs text-muted-foreground"
            title={t('workflow.setup.rules.suggestedBy', 'Suggested by {{agent}}', {
              agent: agentLabel
            })}
            data-setup-rule-suggested
          >
            ✦
          </span>
        ) : null}
        {docMark?.afterApply ? <AfterApplyPill /> : null}
        <RemoveRuleButton row={row} onRemove={onRemove} />
      </div>
      {form === 'custom' ? (
        <CustomFileForm
          rowId={row.id}
          onCancel={() => setForm(null)}
          onSave={(file, when) => {
            setForm(null)
            place({ kind: 'file', file: canonical(file), when })
          }}
        />
      ) : null}
      {form === 'doc' && checkDoc ? (
        <DocLinkForm
          rowId={row.id}
          checkDoc={checkDoc}
          onCancel={() => setForm(null)}
          onSave={(path) => {
            setForm(null)
            place({ kind: 'doc-link', path })
          }}
        />
      ) : null}
    </li>
  )
}

export function RemoveRuleButton({
  row,
  onRemove,
  className
}: {
  row: WorkspaceSetupRuleDecision
  onRemove: (row: WorkspaceSetupRuleDecision) => void
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Button
      type="button"
      size="icon-xs"
      variant="ghost"
      className={cn('ml-auto shrink-0', className)}
      aria-label={t('workflow.setup.rules.removeRule', 'Remove rule: {{rule}}', {
        rule: row.title
      })}
      onClick={() => onRemove(row)}
      data-setup-rule-remove
    >
      <X aria-hidden />
    </Button>
  )
}

/**
 * + Add rule: an empty Every task row the member types into. Enter or leaving the field with text adds the rule;
 * Esc or leaving it empty drops the row, so the table never holds an empty rule.
 */
export function NewRuleRow({
  onAdd,
  onDiscard
}: {
  /** `keyboard`: the rule was added with Enter, so focus should follow it. */
  onAdd: (text: string, keyboard: boolean) => void
  onDiscard: (keyboard: boolean) => void
}): React.JSX.Element {
  const t = useTranslate()
  const field = useRulesFieldText('', 'add-rule')
  const ref = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false)
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  useLayoutEffect(() => growToContent(ref.current), [field.text])
  const finish = (keep: boolean, keyboard = false): void => {
    if (done.current) {
      return
    }
    done.current = true
    const text = oneLineText(field.text)
    if (keep && text !== '') {
      onAdd(text, keyboard)
    } else {
      onDiscard(keyboard)
    }
  }
  return (
    <li className={ROW_CLASS} data-setup-rule-draft>
      <Textarea
        ref={ref}
        rows={1}
        value={field.text}
        maxLength={MAX_RULE_TEXT_CHARS}
        variant="inline"
        placeholder={t('workflow.setup.rules.newRulePlaceholder', 'Write the rule…')}
        aria-label={t('workflow.setup.rules.newRule', 'New rule')}
        onChange={(event) => field.setText(event.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) {
            return
          }
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            finish(true, true)
          } else if (event.key === 'Escape') {
            event.stopPropagation()
            finish(false, true)
          }
        }}
        data-setup-rule-text
      />
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-status-success-border bg-status-success-background py-0.5 pr-2.5 pl-2.5 font-mono text-xs font-semibold text-status-success">
          <FileText className="size-3.5" aria-hidden />
          {INSTRUCTIONS_FILE}
        </span>
      </div>
    </li>
  )
}
