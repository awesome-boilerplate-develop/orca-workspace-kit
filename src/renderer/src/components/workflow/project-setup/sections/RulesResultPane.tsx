import type React from 'react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import { ruleTableGroups, type RuleTableGroup } from './rule-table-groups'
import { useFreshIds } from './RulesTableFields'
import { RulesManualEdit, type RuleDestination } from './RulesManualEdit'
import {
  popRulesUndo,
  pushRulesUndo,
  restoreRuleEdit,
  rulesUndoDepth,
  subscribeRulesUndo
} from './rules-pane-undo'

const FLASH_MS = 900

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
 * 3.5 "Will be written on Apply": exactly the rows Apply writes, grouped by what the agent does with them (Every task,
 * When <when>, Reference docs; multi-repo Keep in AGENTS.md / Merge into skill), each row its text, ✦ when the agent
 * suggested it, and × to remove. Undo reverses the last × or manual change; Edit manually changes text and file.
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
  manualByDefault = false,
  className
}: {
  /** Whose Undo stack this pane uses (the workspace). */
  undoKey: string
  rules: WorkspaceSetupDraft['rules']
  kind: WorkspaceSetupDraft['kind']
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  /** Rule files already in `.workspace/rules/` (name and `when`), offered as destinations. */
  existingRuleFiles: readonly { file: string; when: string | null }[]
  highlights?: { ids: string[]; at: number } | null
  /** ✦ Let … choose the file: asks the agent to place the rule; null when no agent can take it here. */
  onPlaceRule: ((text: string) => void) | null
  /** A terminal agent: the manual editor starts open (3.5). */
  manualByDefault?: boolean
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  // The member's toggle wins; until then a terminal agent's pane opens with the editor.
  const [manualChoice, setManual] = useState<boolean | null>(null)
  const manual = manualChoice ?? manualByDefault
  const undoDepth = useSyncExternalStore(subscribeRulesUndo, () => rulesUndoDepth(undoKey))
  const groups = ruleTableGroups(rules, kind)
  const rows = groups.flatMap((group) => group.rows)
  const fresh = useFreshIds(highlights)
  const signature = rows
    .map((row) => `${row.id}\u0000${row.title}\u0000${row.action}\u0000${row.ruleFile}`)
    .join('\u0001')
  const flash = useChangeFlash(signature)
  const fileGroups = groups.filter((group) => group.kind === 'file' && group.file)
  const fileCount = fileGroups.length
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

  const edit = (inverse: WorkspaceSetupMemberEdit[], edits: WorkspaceSetupMemberEdit[]): void => {
    pushRulesUndo(undoKey, inverse)
    edits.forEach(onEdit)
  }
  const remove = (row: WorkspaceSetupRuleDecision): void =>
    edit(
      [restoreRuleEdit(row)],
      [{ kind: 'rule', id: row.id, patch: { removed: true, included: false } }]
    )
  const undo = (): void => {
    popRulesUndo(undoKey)?.forEach(onEdit)
  }
  const moveTo = (row: WorkspaceSetupRuleDecision, destination: RuleDestination): void => {
    if (destination.kind === 'agent') {
      onPlaceRule?.(row.title)
      return
    }
    if (destination.kind === 'file') {
      const known = whenFor(destination.file)
      edit(
        [restoreRuleEdit(row)],
        [
          {
            kind: 'rule',
            id: row.id,
            patch: {
              action: 'move-to-rules',
              ruleFile: destination.file,
              when: destination.when || known
            }
          },
          // A new file's `when` is the member's: no agent row for that file overrides it.
          ...(destination.when && destination.when !== known
            ? [
                {
                  kind: 'rule-file-group' as const,
                  file: destination.file,
                  patch: { when: destination.when }
                }
              ]
            : [])
        ]
      )
      return
    }
    edit(
      [restoreRuleEdit(row)],
      [{ kind: 'rule', id: row.id, patch: { action: destination.kind, ruleFile: null } }]
    )
  }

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
            {
              file: group.file
            }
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
          sub: t('workflow.setup.rules.paneAgentsMdSub', 'Stays in AGENTS.md · not moved')
        }
      case 'skill':
        return {
          label: t('workflow.setup.rules.groupSkillLabel', 'Merge into skill'),
          sub: t('workflow.setup.rules.skillNotWritten', 'not written by setup yet')
        }
    }
  }

  return (
    <section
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
          {rows.length > 0 ? (
            <span className="text-xs text-muted-foreground tabular-nums" data-setup-rules-count>
              {t('workflow.setup.rules.paneCount', '{{rules}} · {{files}}', {
                rules: t('workflow.setup.rules.paneRules', '{{count}} rules', {
                  count: rows.length,
                  defaultValue_one: '{{count}} rule'
                }),
                files: t('workflow.setup.rules.paneFiles', '{{count}} files', {
                  count: fileCount,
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
      <div
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3 scrollbar-sleek"
        aria-live="polite"
      >
        {groups.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground" data-setup-rules-empty>
            {t(
              'workflow.setup.rules.paneEmpty',
              'No rules yet. Tell {{agent}} what agents should always do, or ask it to suggest rules for this repo.',
              { agent: agentLabel }
            )}
          </p>
        ) : (
          groups.map((group) => {
            const title = groupTitle(group)
            return (
              <div
                key={group.key}
                className="flex flex-col gap-1"
                data-setup-rule-group={group.kind}
                data-setup-rule-file={group.file}
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{title.label}</span>
                  <span className="font-mono text-2xs text-muted-foreground">{title.sub}</span>
                </div>
                <ul className="flex flex-col">
                  {group.rows.map((row) => (
                    <li
                      key={row.id}
                      data-setup-rule={row.id}
                      data-setup-rule-new={fresh.has(row.id) ? true : undefined}
                      className={cn(
                        'group flex items-start gap-2 rounded-md px-2 py-1 hover:bg-accent motion-safe:transition-colors motion-safe:duration-700',
                        fresh.has(row.id) ? 'bg-accent' : ''
                      )}
                    >
                      <span className="min-w-0 flex-1 text-sm break-words">{row.title}</span>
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
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        className="-my-0.5 shrink-0"
                        aria-label={t('workflow.setup.rules.removeRule', 'Remove “{{rule}}”', {
                          rule: row.title
                        })}
                        onClick={() => remove(row)}
                        data-setup-rule-remove
                      >
                        <X aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })
        )}
        {manual ? (
          <RulesManualEdit
            rows={rows}
            kind={kind}
            agentLabel={agentLabel}
            fileNames={fileNames}
            fileGroups={fileGroups.map((group) => ({
              file: group.file ?? '',
              when: whenFor(group.file ?? '')
            }))}
            canPlace={onPlaceRule !== null}
            onText={(row, title) =>
              edit([restoreRuleEdit(row)], [{ kind: 'rule', id: row.id, patch: { title } }])
            }
            onDestination={moveTo}
            onRenameFile={(file, next) =>
              onEdit({ kind: 'rule-file-group', file, patch: { ruleFile: next } })
            }
            onFileWhen={(file, when) => onEdit({ kind: 'rule-file-group', file, patch: { when } })}
          />
        ) : null}
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-theme-accent/20 px-4 py-2">
        <span className="min-w-40 flex-1 text-xs text-muted-foreground">
          {t('workflow.setup.rules.paneLegend', '✦ suggested by {{agent}} · × removes', {
            agent: agentLabel
          })}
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
          aria-expanded={manual}
          onClick={() => setManual(!manual)}
          data-setup-rules-manual-toggle
        >
          {manual
            ? t('workflow.setup.rules.hideManual', 'Hide manual edit')
            : t('workflow.setup.rules.editManually', 'Edit manually')}
        </Button>
      </footer>
    </section>
  )
}
