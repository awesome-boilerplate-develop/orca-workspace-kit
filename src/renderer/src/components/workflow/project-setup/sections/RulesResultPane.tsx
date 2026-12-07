import type React from 'react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Plus } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import { ruleTableGroups, type GroupKind, type RuleTableGroup } from './rule-table-groups'
import { useFreshIds } from './RulesTableFields'
import { NewRuleRow, RemoveRuleButton, RulesRow } from './RulesRow'
import { SavedRulesReadOnlyNotice } from './SavedRulesReadOnlyNotice'
import { focusAddRule, focusRuleText } from './rules-pane-focus'
import { rulesUndoDepth, subscribeRulesUndo } from './rules-pane-undo'
import { useRulesPaneActions } from './use-rules-pane-actions'
import type { RuleDocMark } from './RuleDocMarks'

const FLASH_MS = 900
/** Groups whose rows Apply does not write (they stay in AGENTS.md, or wait for skill support). */
const NOT_WRITTEN: ReadonlySet<GroupKind> = new Set(['agents-md', 'skill'])

function useReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** A short accent flash whenever the written rows change after the first render (none with reduced motion). */
function useChangeFlash(signature: string): boolean {
  const reduced = useReducedMotion()
  const first = useRef(signature)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (reduced || signature === first.current) {
      return undefined
    }
    first.current = signature
    setFlash(true)
    const timer = setTimeout(() => setFlash(false), FLASH_MS)
    return () => clearTimeout(timer)
  }, [reduced, signature])
  return flash
}

/**
 * 3.5 "Will be written on Apply": the rows Apply writes, grouped by what the agent does with them (Every task,
 * When <when>, Reference docs), each editable in place: its text, the file it is saved to, ✦ when the agent suggested
 * it, and ×. Rows kept in AGENTS.md or bound for a skill show dimmed as not written; rows waiting for the member
 * (suggestions nobody asked for, possible repeats of a rule the member changed) show under Waiting for you with Add
 * and ×. Undo reverses the last member change in full; + Add rule starts an empty Every task row.
 */
export function RulesResultPane({
  undoKey,
  rules,
  kind,
  agentLabel,
  onEdit,
  existingRuleFiles,
  highlights,
  onPlaceRule,
  checkDoc,
  docMarks,
  className
}: {
  /** Whose Undo stack this pane uses (the setup). */
  undoKey: string
  rules: WorkspaceSetupDraft['rules']
  kind: WorkspaceSetupDraft['kind']
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  /** Rule files already in `.workspace/rules/` (name and `when`), offered as destinations. */
  existingRuleFiles: readonly { file: string; when: string | null }[]
  highlights?: { ids: string[]; at: number } | null
  /** ✦ Let … choose the file: asks the agent to place this row; null when no agent can take it here. */
  onPlaceRule: ((row: WorkspaceSetupRuleDecision) => void) | null
  /** Whether a workspace-relative path is an existing file (Link to a doc); null hides that choice. */
  checkDoc: ((path: string) => Promise<boolean>) | null
  /** Team docs marks per row (3.5); absent: none. */
  docMarks?: (row: WorkspaceSetupRuleDecision) => RuleDocMark | null
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  const [adding, setAdding] = useState(false)
  // Rows the member just added or moved flash like the ones an agent merge brings.
  const [touched, setTouched] = useState<{ ids: string[]; at: number } | null>(null)
  const undoDepth = useSyncExternalStore(subscribeRulesUndo, () => rulesUndoDepth(undoKey))
  const groups = ruleTableGroups(rules, kind)
  const rows = groups.flatMap((group) => group.rows)
  const held = rules.decisions.filter((row) => !row.removed && row.included === false)
  const writtenRows = groups
    .filter((group) => !NOT_WRITTEN.has(group.kind))
    .flatMap((group) => group.rows)
  const agentFresh = useFreshIds(highlights)
  const memberFresh = useFreshIds(touched)
  const isFresh = (id: string): boolean => agentFresh.has(id) || memberFresh.has(id)
  const signature = [...rows, ...held]
    .map((row) => `${row.id}\u0000${row.title}\u0000${row.action}\u0000${row.ruleFile}`)
    .join('\u0001')
  const flash = useChangeFlash(signature)
  const fileGroups = groups.filter((group) => group.kind === 'file' && group.file)
  const fileNames = [
    ...new Map(
      [
        ...fileGroups.map((group) => group.file ?? ''),
        ...existingRuleFiles.map((rule) => rule.file)
      ]
        .filter(Boolean)
        .map((file) => [foldWorkspacePath(file), file] as const)
    ).values()
  ].sort((a, b) => a.localeCompare(b))
  const existingWhen = new Map(
    existingRuleFiles.map((rule) => [foldWorkspacePath(rule.file), rule.when ?? ''] as const)
  )
  const whenFor = (file: string): string =>
    rules.fileWhen?.[foldWorkspacePath(file)] ??
    fileGroups.find((group) => foldWorkspacePath(group.file ?? '') === foldWorkspacePath(file))
      ?.when ??
    existingWhen.get(foldWorkspacePath(file)) ??
    ''

  const paneRef = useRef<HTMLElement>(null)
  const { edit, remove, undo, moveTo } = useRulesPaneActions({
    paneRef,
    undoKey,
    rules,
    kind,
    onEdit,
    whenFor,
    onPlaceRule
  })
  const flag = (ids: string[]): void => setTouched({ ids, at: Date.now() })

  const groupTitle = (group: RuleTableGroup): { label: string; sub: string } => {
    switch (group.kind) {
      case 'always':
        return {
          label: t('workflow.setup.rules.paneEveryTask', 'Every task'),
          sub: t(
            'workflow.setup.rules.paneEveryTaskSub',
            'Agents always follow these · written in instructions.md'
          )
        }
      case 'file':
        return {
          label: group.when?.trim() || `rules/${group.file}`,
          sub: t(
            'workflow.setup.rules.paneFileSub',
            'rules/{{file}} · linked from instructions.md',
            { file: group.file }
          )
        }
      case 'doc-link':
        return {
          label: t('workflow.setup.rules.paneDocs', 'Reference docs'),
          sub: t(
            'workflow.setup.rules.paneDocsSub',
            'Links to existing docs (README, docs/…) · agents open them when needed'
          )
        }
      case 'agents-md':
        return {
          label: t('workflow.setup.rules.groupAgentsMd', 'Keep in AGENTS.md'),
          sub: t(
            'workflow.setup.rules.paneAgentsMdKept',
            'Stays in AGENTS.md · not written by setup'
          )
        }
      case 'skill':
        return {
          label: t('workflow.setup.rules.groupSkillLabel', 'Merge into skill'),
          sub: t('workflow.setup.rules.skillNotWritten', 'not written by setup yet')
        }
    }
  }
  const order = [...rows, ...held].map((row) => row.id)
  const removeRow = (row: WorkspaceSetupRuleDecision): void => remove(row, order)
  const suggestedMark = (row: WorkspaceSetupRuleDecision): React.JSX.Element | null =>
    row.origin === 'suggested' ? (
      <span
        className="shrink-0 text-xs text-muted-foreground"
        title={t('workflow.setup.rules.suggestedBy', 'Suggested by {{agent}}', {
          agent: agentLabel
        })}
        data-setup-rule-suggested
      >
        ✦
      </span>
    ) : null
  const newRow = adding ? (
    <NewRuleRow
      key="new-rule"
      onAdd={(title, keyboard) => {
        const id = `member-${createNonSecureContextUuid()}`
        setAdding(false)
        edit([{ kind: 'add-rule', id, title }])
        flag([id])
        if (keyboard) {
          focusRuleText(paneRef.current, id)
        }
      }}
      onDiscard={(keyboard) => {
        setAdding(false)
        if (keyboard) {
          focusAddRule(paneRef.current)
        }
      }}
    />
  ) : null
  const alwaysGroup = groups.find((group) => group.kind === 'always')
  const empty =
    groups.length === 0 &&
    held.length === 0 &&
    !adding &&
    !rules.savedReadOnly &&
    !rules.savedReadOnlyRows?.length

  return (
    <section
      ref={paneRef}
      aria-label={t('workflow.setup.rules.paneTitle', 'Will be written on Apply')}
      data-setup-rules-pane
      data-setup-rules-flash={flash ? true : undefined}
      className={cn(
        'flex min-h-0 flex-col rounded-lg border border-theme-accent/40 bg-theme-accent/5 motion-safe:transition-shadow motion-safe:duration-500',
        flash ? 'ring-2 ring-theme-accent/50' : 'ring-0',
        className
      )}
    >
      <header className="flex flex-col gap-1 border-b border-theme-accent/20 px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-sm font-semibold">
            {t('workflow.setup.rules.paneTitle', 'Will be written on Apply')}
          </h3>
          <span className="flex-1" />
          {rules.skipped ? (
            <span className="text-xs text-status-warning-text" data-setup-rules-count>
              {t('workflow.setup.rules.paneSkipped', 'Step skipped · nothing is written')}
            </span>
          ) : writtenRows.length > 0 ? (
            <span className="text-xs text-muted-foreground tabular-nums" data-setup-rules-count>
              {t('workflow.setup.rules.paneCount', '{{rules}} · {{files}}', {
                rules: t('workflow.setup.rules.paneRules', '{{count}} rules', {
                  count: writtenRows.length,
                  defaultValue_one: '{{count}} rule'
                }),
                files: t('workflow.setup.rules.paneFiles', '{{count}} files', {
                  count: fileGroups.length,
                  defaultValue_one: '{{count}} file'
                })
              })}
            </span>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          {t(
            'workflow.setup.rules.paneLead',
            'Agents start from .workspace/instructions.md: “Every task” rules are written there; topic rules live in rules/ and are linked from it with the situation that opens them.'
          )}
        </p>
      </header>
      {rules.savedReadOnly || rules.savedReadOnlyRows?.length ? (
        <SavedRulesReadOnlyNotice
          rows={rules.savedReadOnlyRows}
          overLimit={rules.savedReadOnly === true}
        />
      ) : null}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 py-3 scrollbar-sleek',
          rules.skipped ? 'opacity-60' : ''
        )}
        aria-live="polite"
      >
        {empty ? (
          <p className="py-6 text-center text-sm text-muted-foreground" data-setup-rules-empty>
            {t(
              'workflow.setup.rules.paneEmpty',
              'No rules yet. Tell {{agent}} what agents should always do, ask it to suggest rules for this repo, or + Add rule.',
              { agent: agentLabel }
            )}
          </p>
        ) : null}
        {adding && !alwaysGroup ? (
          <div className="flex flex-col gap-1" data-setup-rule-group="always">
            <div className="flex flex-col px-2">
              <span className="text-sm font-medium">
                {t('workflow.setup.rules.paneEveryTask', 'Every task')}
              </span>
            </div>
            <ul className="flex flex-col">{newRow}</ul>
          </div>
        ) : null}
        {groups.map((group) => {
          const title = groupTitle(group)
          return (
            <div
              key={group.key}
              className={cn('flex flex-col gap-1', NOT_WRITTEN.has(group.kind) ? 'opacity-70' : '')}
              data-setup-rule-group={group.kind}
              data-setup-rule-file={group.file}
            >
              <div className="flex flex-col px-2">
                <span className="text-sm font-medium">{title.label}</span>
                <span className="font-mono text-2xs text-muted-foreground">{title.sub}</span>
              </div>
              <ul className="flex flex-col">
                {group.rows.map((row) => (
                  <RulesRow
                    key={row.id}
                    row={row}
                    kind={kind}
                    agentLabel={agentLabel}
                    fileNames={fileNames}
                    whenOf={whenFor}
                    canPlace={onPlaceRule !== null}
                    checkDoc={checkDoc}
                    fresh={isFresh(row.id)}
                    docMark={docMarks?.(row) ?? null}
                    onText={(target, title) => {
                      edit([{ kind: 'rule', id: target.id, patch: { title } }])
                      flag([target.id])
                    }}
                    onRemove={removeRow}
                    onDestination={(target, destination) => {
                      moveTo(target, destination)
                      flag([target.id])
                    }}
                  />
                ))}
                {group.kind === 'always' ? newRow : null}
              </ul>
            </div>
          )
        })}
        {held.length > 0 ? (
          <div
            className="flex flex-col gap-1 rounded-md border border-dashed border-border p-2"
            data-setup-rule-group="held"
          >
            <div className="flex flex-col">
              <span className="text-sm font-medium">
                {t('workflow.setup.rules.paneHeld', 'Waiting for you')}
              </span>
              <span className="text-2xs text-muted-foreground">
                {t(
                  'workflow.setup.rules.paneHeldSub',
                  'Not written unless you add them: suggestions you did not ask for, or a possible repeat of a rule you changed'
                )}
              </span>
            </div>
            <ul className="flex flex-col">
              {held.map((row) => (
                <li
                  key={row.id}
                  data-setup-rule={row.id}
                  data-setup-rule-held
                  className="flex items-start gap-2 rounded-md px-2 py-1 text-muted-foreground hover:bg-accent"
                >
                  <span className="min-w-0 flex-1 text-sm break-words">{row.title}</span>
                  {suggestedMark(row)}
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="-my-0.5 shrink-0"
                    aria-label={t('workflow.setup.rules.addHeld', 'Add “{{rule}}”', {
                      rule: row.title
                    })}
                    onClick={() => edit([{ kind: 'rule', id: row.id, patch: { included: true } }])}
                    data-setup-rule-add
                  >
                    <Plus aria-hidden />
                  </Button>
                  <RemoveRuleButton row={row} onRemove={removeRow} className="-my-0.5 ml-0" />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-theme-accent/20 px-4 py-2">
        <span className="min-w-40 flex-1 text-xs text-muted-foreground">
          {t(
            'workflow.setup.rules.paneLegend',
            '✦ suggested by {{agent}} · click a rule to edit · × removes',
            { agent: agentLabel }
          )}
        </span>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={undoDepth === 0}
          onClick={undo}
          data-setup-rules-undo
        >
          {t('workflow.setup.rules.undo', 'Undo')}
        </Button>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={() => setAdding(true)}
          data-setup-rules-add
        >
          {t('workflow.setup.rules.addRule', '+ Add rule')}
        </Button>
      </footer>
    </section>
  )
}
