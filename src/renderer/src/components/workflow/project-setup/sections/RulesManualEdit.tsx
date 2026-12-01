import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  MAX_RULE_FILE_CHARS,
  MAX_RULE_TEXT_CHARS,
  MAX_RULE_WHEN_CHARS,
  type WorkspaceSetupDraft,
  type WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  foldWorkspacePath,
  ruleFileError
} from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import { groupKindOf } from './rule-table-groups'
import { RuleFileName, RuleFileWhen } from './RulesTableFields'

/** Where a row goes, as the destination select names it. */
export type RuleDestination =
  | { kind: 'always' | 'keep' | 'doc-link' | 'merge-skill' }
  | { kind: 'file'; file: string; when: string }
  | { kind: 'agent' }

const AGENT_VALUE = '__agent'
const INSTRUCTIONS_FILE = 'instructions.md'
const EXAMPLE_RULE_FILE = 'release.md'
const rulesPath = (file: string): string => `rules/${file}`
const CUSTOM_VALUE = '__custom'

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

/** A rule's text; a change lands on blur or Enter. */
function RuleTextField({
  row,
  onText
}: {
  row: WorkspaceSetupRuleDecision
  onText: (text: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [text, setText] = useState(row.title)
  useEffect(() => setText(row.title), [row.title])
  return (
    <Input
      value={text}
      maxLength={MAX_RULE_TEXT_CHARS}
      density="compact"
      className="min-w-56 flex-1"
      aria-label={t('workflow.setup.rules.ruleText', 'Rule text')}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => text.trim() && text.trim() !== row.title && onText(text.trim())}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      data-setup-rule-text
    />
  )
}

/** Custom file in rules/…: a file name (`.md` added when missing) and its `when` line. */
function CustomFileForm({
  onSave,
  onCancel
}: {
  onSave: (file: string, when: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [name, setName] = useState('')
  const [when, setWhen] = useState('')
  const file = name.trim() && !/\.md$/i.test(name.trim()) ? `${name.trim()}.md` : name.trim()
  const error = file ? ruleFileError(file) : null
  return (
    <div className="flex flex-wrap items-center gap-2 pl-2" data-setup-rule-custom-file>
      <span className="font-mono text-xs text-muted-foreground">{rulesPath('')}</span>
      <Input
        value={name}
        maxLength={MAX_RULE_FILE_CHARS}
        variant="code"
        density="compact"
        className="w-40"
        placeholder={EXAMPLE_RULE_FILE}
        aria-label={t('workflow.setup.rules.fileName', 'Rule file name')}
        aria-invalid={error ? true : undefined}
        onChange={(event) => setName(event.target.value)}
        data-setup-rule-custom-name
      />
      <Input
        value={when}
        maxLength={MAX_RULE_WHEN_CHARS}
        density="compact"
        className="min-w-40 flex-1"
        placeholder={t('workflow.setup.rules.whenPlaceholder', 'When should agents open it?')}
        aria-label={t('workflow.setup.rules.customWhen', 'When agents open the new file')}
        onChange={(event) => setWhen(event.target.value)}
        data-setup-rule-custom-when
      />
      <Button
        type="button"
        size="xs"
        variant="outline"
        disabled={!file || error !== null || !when.trim()}
        onClick={() => onSave(file, when.trim())}
        data-setup-rule-custom-save
      >
        {t('workflow.setup.rules.customSave', 'Move')}
      </Button>
      <Button type="button" size="xs" variant="ghost" onClick={onCancel}>
        {t('workflow.setup.rules.customCancel', 'Cancel')}
      </Button>
      {error ? <p className="w-full text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

/**
 * Edit manually (3.5): each row's text and its destination by file name; Let … choose asks the agent to place it,
 * Custom file makes a new rule file with its `when`. Rule files' names and `when` lines are edited below the rows.
 */
export function RulesManualEdit({
  rows,
  kind,
  agentLabel,
  fileNames,
  fileGroups,
  canPlace,
  onText,
  onDestination,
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
  onText: (row: WorkspaceSetupRuleDecision, text: string) => void
  onDestination: (row: WorkspaceSetupRuleDecision, destination: RuleDestination) => void
  onRenameFile: (file: string, next: string) => void
  onFileWhen: (file: string, when: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [customFor, setCustomFor] = useState<string | null>(null)
  const canonical = (file: string): string =>
    fileNames.find((name) => foldWorkspacePath(name) === foldWorkspacePath(file)) ?? file
  const whenOf = (file: string): string =>
    fileGroups.find((group) => foldWorkspacePath(group.file) === foldWorkspacePath(file))?.when ??
    ''
  const choose = (row: WorkspaceSetupRuleDecision, value: string): void => {
    if (value === CUSTOM_VALUE) {
      setCustomFor(row.id)
      return
    }
    setCustomFor(null)
    if (value === AGENT_VALUE) {
      onDestination(row, { kind: 'agent' })
    } else if (value.startsWith('file:')) {
      const file = canonical(value.slice('file:'.length))
      onDestination(row, { kind: 'file', file, when: whenOf(file) })
    } else if (
      value === 'always' ||
      value === 'keep' ||
      value === 'doc-link' ||
      value === 'merge-skill'
    ) {
      onDestination(row, { kind: value })
    }
  }
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3" data-setup-rules-manual>
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.rules.manualHint',
          'instructions.md = every task · rules/… = opened when its “when” line matches · Link to a doc = points agents to an existing doc, nothing is copied'
        )}
      </p>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.rules.noRules', 'No rules yet')}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => {
            const current = destinationValue(row, kind, canonical)
            return (
              <li key={row.id} className="flex flex-col gap-2" data-setup-rule-manual={row.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <RuleTextField row={row} onText={(text) => onText(row, text)} />
                  <Select
                    value={customFor === row.id ? CUSTOM_VALUE : current}
                    onValueChange={(value) => choose(row, value)}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-52"
                      data-setup-rule-destination
                      aria-label={t('workflow.setup.rules.actionFor', 'Where “{{rule}}” goes', {
                        rule: row.title
                      })}
                    >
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
                      <SelectItem value="doc-link">
                        {t('workflow.setup.rules.destDocLink', 'Link to a doc')}
                      </SelectItem>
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
                </div>
                {customFor === row.id ? (
                  <CustomFileForm
                    onCancel={() => setCustomFor(null)}
                    onSave={(file, when) => {
                      setCustomFor(null)
                      onDestination(row, { kind: 'file', file: canonical(file), when })
                    }}
                  />
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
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
