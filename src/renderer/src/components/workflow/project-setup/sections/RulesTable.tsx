import type React from 'react'
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import {
  freshRuleFileName,
  groupKindOf,
  ruleTableGroups,
  type RuleTableGroup
} from './rule-table-groups'
import { OriginBadge, RuleFileName, RuleFileWhen, useFreshIds } from './RulesTableFields'
import {
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR
} from '../../../../../../shared/workspace-kit/workspace-managed-blocks'

/**
 * 3.5 Rules table: exactly what Apply writes, grouped by destination. Each row has its tick (written or left out), its
 * origin, its destination and Remove; a rule file group edits its name and `when` line. Every change is the member's
 * (a later rule plan keeps it). Rows the last plan added or moved are pointed out for a moment.
 */
export function RulesTable({
  rules,
  kind,
  agentLabel,
  onEdit,
  existingRuleFiles,
  highlights
}: {
  rules: WorkspaceSetupDraft['rules']
  kind: WorkspaceSetupDraft['kind']
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  /** Rule files already in `.workspace/rules/` (name and `when`), offered as destinations. */
  existingRuleFiles: readonly { file: string; when: string | null }[]
  highlights?: { ids: string[]; at: number } | null
}): React.JSX.Element {
  const t = useTranslate()
  const groups = ruleTableGroups(rules, kind)
  const fresh = useFreshIds(highlights)
  const tableRef = useRef<HTMLDivElement & HTMLParagraphElement>(null)
  // After a move or Remove the row's controls remount elsewhere: focus follows to the moved row, or the next control.
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const selector = focusNext.current
    if (!selector) {
      return undefined
    }
    focusNext.current = null
    const frame = requestAnimationFrame(() => {
      const target =
        tableRef.current?.querySelector<HTMLElement>(selector) ??
        tableRef.current?.parentElement?.querySelector<HTMLElement>(
          '[data-setup-organize], [data-setup-add-rule] input'
        )
      target?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [rules])
  const orderedIds = groups.flatMap((group) => group.rows.map((row) => row.id))
  const rowSelector = (id: string, control: string): string =>
    `[data-setup-rule="${CSS.escape(id)}"] ${control}`
  const fileGroups = groups.filter((group) => group.kind === 'file' && group.file)
  // The member's `when` for a file wins over the one already on disk and over any agent row's.
  const fileWhen = new Map<string, string>()
  for (const rule of existingRuleFiles) {
    if (rule.when) {
      fileWhen.set(foldWorkspacePath(rule.file), rule.when)
    }
  }
  for (const group of fileGroups) {
    if (group.file && group.when) {
      fileWhen.set(foldWorkspacePath(group.file), group.when)
    }
  }
  for (const [file, when] of Object.entries(rules.fileWhen ?? {})) {
    fileWhen.set(file, when)
  }
  const fileNames = [
    ...new Map(
      [...fileGroups.map((group) => group.file ?? ''), ...existingRuleFiles.map((r) => r.file)]
        .filter(Boolean)
        .map((file) => [foldWorkspacePath(file), file] as const)
    ).values()
  ].sort((a, b) => a.localeCompare(b))

  if (groups.length === 0) {
    return (
      <p
        ref={tableRef}
        className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
        data-setup-rules-empty
      >
        {t('workflow.setup.rules.noRules', 'No rules yet')}
      </p>
    )
  }

  const groupTitle = (group: RuleTableGroup): { label: string; where?: string } => {
    switch (group.kind) {
      case 'always':
        return {
          label: t('workflow.setup.rules.groupAlwaysLabel', 'Always'),
          where: WORKSPACE_INSTRUCTIONS_PATH
        }
      case 'file':
        return {
          label: t('workflow.setup.rules.groupFile', 'Rule file'),
          where: `${WORKSPACE_RULES_DIR}/`
        }
      case 'doc-link':
        return {
          label: t('workflow.setup.rules.groupDocsLabel', 'Doc links'),
          where: WORKSPACE_INSTRUCTIONS_PATH
        }
      case 'agents-md':
        return { label: t('workflow.setup.rules.groupAgentsMd', 'Keep in AGENTS.md') }
      case 'skill':
        return {
          label: t('workflow.setup.rules.groupSkillLabel', 'Merge into skill'),
          where: t('workflow.setup.rules.skillNotWritten', 'not written by setup yet')
        }
    }
  }

  const canonicalFile = (file: string): string =>
    fileNames.find((name) => foldWorkspacePath(name) === foldWorkspacePath(file)) ?? file
  const setDestination = (row: WorkspaceSetupRuleDecision, value: string): void => {
    focusNext.current = rowSelector(row.id, '[data-setup-rule-destination]')
    if (value.startsWith('file:')) {
      const file = canonicalFile(value.slice('file:'.length))
      onEdit({
        kind: 'rule',
        id: row.id,
        patch: {
          action: 'move-to-rules',
          ruleFile: file,
          when: fileWhen.get(foldWorkspacePath(file)) ?? ''
        }
      })
      return
    }
    if (value === 'new-file') {
      onEdit({
        kind: 'rule',
        id: row.id,
        patch: { action: 'move-to-rules', ruleFile: freshRuleFileName(fileNames), when: '' }
      })
      return
    }
    if (value === 'always' || value === 'keep' || value === 'doc-link' || value === 'merge-skill') {
      onEdit({ kind: 'rule', id: row.id, patch: { action: value, ruleFile: null } })
    }
  }

  const destinationOf = (row: WorkspaceSetupRuleDecision): string => {
    const groupKind = groupKindOf(row, kind)
    if (groupKind === 'file') {
      return `file:${canonicalFile(row.ruleFile ?? '')}`
    }
    return groupKind === 'agents-md' ? 'keep' : groupKind === 'skill' ? 'merge-skill' : groupKind
  }

  return (
    <div ref={tableRef} className="flex flex-col gap-3" data-setup-rules-table>
      {groups.map((group) => {
        const suggestions = group.rows.filter((row) => row.origin === 'suggested')
        const allSuggestionsOn = suggestions.every((row) => row.included !== false)
        return (
          <section
            key={group.key}
            className="rounded-lg border border-border"
            data-setup-rule-group={group.kind}
            data-setup-rule-file={group.file}
          >
            <header className="flex flex-col gap-2 border-b border-border px-4 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {groupTitle(group).label}
                </h3>
                {group.kind === 'file' ? (
                  <RuleFileName
                    file={group.file ?? ''}
                    onRename={(next) =>
                      onEdit({
                        kind: 'rule-file-group',
                        file: group.file ?? '',
                        patch: { ruleFile: next }
                      })
                    }
                  />
                ) : groupTitle(group).where ? (
                  <span className="font-mono text-xs text-muted-foreground">
                    {groupTitle(group).where}
                  </span>
                ) : null}
                <span className="flex-1" />
                {suggestions.length > 0 ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    data-setup-rule-select-suggestions
                    onClick={() =>
                      suggestions.forEach((row) =>
                        onEdit({
                          kind: 'rule',
                          id: row.id,
                          patch: { included: !allSuggestionsOn }
                        })
                      )
                    }
                  >
                    {allSuggestionsOn
                      ? t('workflow.setup.rules.clearSuggestions', 'Leave out suggestions')
                      : t('workflow.setup.rules.selectSuggestions', 'Select all suggestions')}
                  </Button>
                ) : null}
              </div>
              {group.kind === 'file' ? (
                <RuleFileWhen
                  file={group.file ?? ''}
                  when={group.when ?? ''}
                  onWhen={(next) =>
                    onEdit({
                      kind: 'rule-file-group',
                      file: group.file ?? '',
                      patch: { when: next }
                    })
                  }
                />
              ) : null}
            </header>
            <ul className="divide-y divide-border">
              {group.rows.map((row) => (
                <li
                  key={row.id}
                  data-setup-rule={row.id}
                  data-setup-rule-included={row.included !== false}
                  data-setup-rule-new={fresh.has(row.id) ? true : undefined}
                  className={cn(
                    'flex flex-wrap items-center gap-3 px-4 py-2 transition-colors duration-700',
                    fresh.has(row.id) ? 'bg-accent' : ''
                  )}
                >
                  <Checkbox
                    checked={row.included !== false}
                    aria-label={t('workflow.setup.rules.includeRule', 'Write “{{rule}}”', {
                      rule: row.title
                    })}
                    onCheckedChange={(checked) =>
                      onEdit({ kind: 'rule', id: row.id, patch: { included: checked === true } })
                    }
                  />
                  <span
                    className={cn(
                      'min-w-0 flex-1 text-sm',
                      row.included === false ? 'text-muted-foreground' : ''
                    )}
                  >
                    {row.title}
                  </span>
                  <OriginBadge origin={row.origin} agentLabel={agentLabel} />
                  <Select
                    value={destinationOf(row)}
                    onValueChange={(value) => setDestination(row, value)}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-48"
                      data-setup-rule-destination
                      aria-label={t('workflow.setup.rules.actionFor', 'Where “{{rule}}” goes', {
                        rule: row.title
                      })}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">
                        {t('workflow.setup.rules.destAlways', 'Always')}
                      </SelectItem>
                      {kind === 'multi-repo' && row.origin === 'agents-md' ? (
                        <SelectItem value="keep">
                          {t('workflow.setup.rules.keep', 'Keep in AGENTS.md')}
                        </SelectItem>
                      ) : null}
                      {fileNames.map((file) => (
                        <SelectItem key={file} value={`file:${file}`}>
                          {file}
                        </SelectItem>
                      ))}
                      {row.action === 'move-to-rules' &&
                      !fileNames.some(
                        (file) => foldWorkspacePath(file) === foldWorkspacePath(row.ruleFile ?? '')
                      ) ? (
                        <SelectItem value={`file:${row.ruleFile ?? ''}`}>
                          {row.ruleFile ?? ''}
                        </SelectItem>
                      ) : null}
                      <SelectItem value="new-file">
                        {t('workflow.setup.rules.destNewFile', 'New rule file…')}
                      </SelectItem>
                      <SelectItem value="doc-link">
                        {t('workflow.setup.rules.docLink', 'Doc link')}
                      </SelectItem>
                      {kind === 'multi-repo' ? (
                        <SelectItem value="merge-skill">
                          {t('workflow.setup.rules.mergeSkill', 'Merge into skill')}
                        </SelectItem>
                      ) : null}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={t('workflow.setup.rules.removeRule', 'Remove “{{rule}}”', {
                      rule: row.title
                    })}
                    onClick={() => {
                      const at = orderedIds.indexOf(row.id)
                      const next = orderedIds[at + 1] ?? orderedIds[at - 1]
                      // The last row gone: the next control after the table (Suggest / Organize, or Add a rule).
                      focusNext.current = next
                        ? rowSelector(next, '[data-setup-rule-remove]')
                        : '[data-setup-rule-none]'
                      onEdit({
                        kind: 'rule',
                        id: row.id,
                        patch: { removed: true, included: false }
                      })
                    }}
                    data-setup-rule-remove
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
