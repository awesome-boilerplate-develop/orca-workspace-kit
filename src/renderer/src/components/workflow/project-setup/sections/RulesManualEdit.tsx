import type React from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { FileText } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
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
import { RuleFileName, RuleFileWhen, useRulesFieldText } from './RulesTableFields'
import { AddRuleRow, CustomFileForm, DocLinkForm, rulesPath } from './RulesManualForms'

/** Where a row goes, as the destination select names it. */
export type RuleDestination =
  | { kind: 'always' | 'keep' | 'merge-skill' }
  | { kind: 'doc-link'; path: string }
  | { kind: 'file'; file: string; when: string }
  | { kind: 'agent' }

const AGENT_VALUE = '__agent'
const CUSTOM_VALUE = '__custom'
const DOC_VALUE = 'doc-link'
const INSTRUCTIONS_FILE = 'instructions.md'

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

const SPOKEN_RULE_CHARS = 60

/** The start of a rule's text, enough for a screen reader to tell the rows' selects apart. */
function spokenRuleName(title: string): string {
  const text = title.trim()
  return text.length > SPOKEN_RULE_CHARS ? `${text.slice(0, SPOKEN_RULE_CHARS).trimEnd()}…` : text
}

/** The chip's tone: every task = positive, a rules/ file = the pane's accent, a doc link or kept row = neutral. */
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

/** A rule's text, shown in full (it grows with its lines); a change lands on blur or Enter, an empty one goes back. */
function RuleTextField({
  row,
  onText
}: {
  row: WorkspaceSetupRuleDecision
  onText: (text: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const field = useRulesFieldText(row.title, `rule-text:${row.id}`)
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (element) {
      element.style.height = 'auto'
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`
    }
  }, [field.text])
  return (
    <Textarea
      ref={ref}
      rows={1}
      value={field.text}
      maxLength={MAX_RULE_TEXT_CHARS}
      className="min-h-9 resize-none overflow-hidden"
      aria-label={t('workflow.setup.rules.ruleText', 'Rule text')}
      onChange={(event) => field.setText(event.target.value.replace(/\s*\n\s*/g, ' '))}
      onBlur={() =>
        field.text.trim() && field.text.trim() !== row.title
          ? onText(field.text.trim())
          : field.reset()
      }
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
      data-setup-rule-text
    />
  )
}

/**
 * Edit manually (3.5), shown in place of the preview list: each rule's text in full with its file select underneath; Let … choose asks the agent to place it,
 * Custom file makes a new rule file with its `when`, Link to a doc points at an existing document. Add writes a new
 * rule directly (the way forward for a terminal agent). Rule files' names and `when` lines are edited below.
 */
export function RulesManualEdit({
  rows,
  kind,
  agentLabel,
  fileNames,
  fileGroups,
  canPlace,
  checkDoc,
  onText,
  onDestination,
  onAdd,
  onRenameFile,
  onFileWhen
}: {
  rows: readonly WorkspaceSetupRuleDecision[]
  kind: WorkspaceSetupDraft['kind']
  agentLabel: string
  fileNames: readonly string[]
  fileGroups: readonly { file: string; when: string }[]
  /** An agent can take a placement request (a session can start); hides Let … choose otherwise. */
  canPlace: boolean
  /** Whether a workspace-relative path is an existing file; null hides Link to a doc. */
  checkDoc: ((path: string) => Promise<boolean>) | null
  onText: (row: WorkspaceSetupRuleDecision, text: string) => void
  onDestination: (row: WorkspaceSetupRuleDecision, destination: RuleDestination) => void
  onAdd: (text: string) => void
  onRenameFile: (file: string, next: string) => void
  onFileWhen: (file: string, when: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [form, setForm] = useState<{ id: string; kind: 'custom' | 'doc' } | null>(null)
  const canonical = (file: string): string =>
    fileNames.find((name) => foldWorkspacePath(name) === foldWorkspacePath(file)) ?? file
  const whenOf = (file: string): string =>
    fileGroups.find((group) => foldWorkspacePath(group.file) === foldWorkspacePath(file))?.when ??
    ''
  const choose = (row: WorkspaceSetupRuleDecision, value: string): void => {
    if (value === CUSTOM_VALUE || value === DOC_VALUE) {
      setForm({ id: row.id, kind: value === CUSTOM_VALUE ? 'custom' : 'doc' })
      return
    }
    setForm(null)
    if (value === AGENT_VALUE) {
      onDestination(row, { kind: 'agent' })
    } else if (value.startsWith('file:')) {
      const file = canonical(value.slice('file:'.length))
      onDestination(row, { kind: 'file', file, when: whenOf(file) })
    } else if (value === 'always' || value === 'keep' || value === 'merge-skill') {
      onDestination(row, { kind: value })
    }
  }
  return (
    <div className="flex flex-col gap-3" data-setup-rules-manual>
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.rules.manualHint',
          'instructions.md = every task · rules/… = opened when its “when” line matches · Link to a doc = points agents to an existing doc, nothing is copied'
        )}
      </p>
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {rows.map((row) => {
            const current = destinationValue(row, kind, canonical)
            const open = form?.id === row.id ? form.kind : null
            return (
              <li
                key={row.id}
                className="flex flex-col gap-1.5 border-b border-border pb-2 last:border-b-0"
                data-setup-rule-manual={row.id}
              >
                <RuleTextField row={row} onText={(text) => onText(row, text)} />
                <div className="flex items-center gap-2">
                  <span
                    className="shrink-0 text-2xs font-semibold tracking-wider text-muted-foreground uppercase"
                    aria-hidden
                  >
                    {t('workflow.setup.rules.savedTo', 'Saved to')}
                  </span>
                  <Select
                    value={open === 'custom' ? CUSTOM_VALUE : open === 'doc' ? DOC_VALUE : current}
                    onValueChange={(value) => choose(row, value)}
                  >
                    <SelectTrigger
                      size="sm"
                      pill={destinationTone(open, current)}
                      className="min-w-0 max-w-full"
                      data-setup-rule-destination
                      data-setup-rule-tone={destinationTone(open, current)}
                      aria-label={t(
                        'workflow.setup.rules.savedToFileFor',
                        'Saved to file for: {{rule}}',
                        {
                          rule: spokenRuleName(row.title)
                        }
                      )}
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
                      className="ml-auto shrink-0 text-xs text-muted-foreground"
                      title={t('workflow.setup.rules.suggestedBy', 'Suggested by {{agent}}', {
                        agent: agentLabel
                      })}
                      data-setup-rule-suggested
                    >
                      ✦
                    </span>
                  ) : null}
                </div>
                {open === 'custom' ? (
                  <CustomFileForm
                    rowId={row.id}
                    onCancel={() => setForm(null)}
                    onSave={(file, when) => {
                      setForm(null)
                      onDestination(row, { kind: 'file', file: canonical(file), when })
                    }}
                  />
                ) : null}
                {open === 'doc' && checkDoc ? (
                  <DocLinkForm
                    rowId={row.id}
                    checkDoc={checkDoc}
                    onCancel={() => setForm(null)}
                    onSave={(path) => {
                      setForm(null)
                      onDestination(row, { kind: 'doc-link', path })
                    }}
                  />
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      <AddRuleRow onAdd={onAdd} />
      {fileGroups.length > 0 ? (
        <div className="flex flex-col gap-2" data-setup-rules-manual-files>
          <h4 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
            {t('workflow.setup.rules.ruleFiles', 'Rule files')}
          </h4>
          {fileGroups.map((group) => (
            <div key={group.file} className="flex flex-wrap items-center gap-2">
              <RuleFileName file={group.file} onRename={(next) => onRenameFile(group.file, next)} />
              <div className="min-w-48 flex-1">
                <RuleFileWhen
                  file={group.file}
                  when={group.when}
                  onWhen={(when) => onFileWhen(group.file, when)}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
