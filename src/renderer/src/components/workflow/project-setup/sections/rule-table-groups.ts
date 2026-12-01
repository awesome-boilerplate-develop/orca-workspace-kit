// The Rules pane by destination (3.5): the rows Apply writes, in the order it writes them.
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import {
  isWrittenRule,
  ruleFileWhen
} from '../../../../../../shared/workflow/workspace-setup-rule-outputs'

export type GroupKind = 'always' | 'file' | 'doc-link' | 'agents-md' | 'skill'

export type RuleTableGroup = {
  key: string
  kind: GroupKind
  /** `file` groups: the rule file and its `when` line (empty when none is set yet). */
  file?: string
  when?: string
  rows: WorkspaceSetupRuleDecision[]
}

/** `keep` stays in AGENTS.md only for a multi-repo rule already there; otherwise it is the Every task section. */
export function groupKindOf(
  decision: WorkspaceSetupRuleDecision,
  kind: WorkspaceSetupDraft['kind']
): GroupKind {
  switch (decision.action) {
    case 'keep':
      return kind === 'multi-repo' && decision.origin === 'agents-md' ? 'agents-md' : 'always'
    case 'always':
      return 'always'
    case 'move-to-rules':
      return 'file'
    case 'doc-link':
      return 'doc-link'
    case 'merge-skill':
      return 'skill'
  }
}

/** By destination, in the order Apply writes it: Every task, each rule file, doc links, then multi-repo rows. */
export function ruleTableGroups(
  rules: WorkspaceSetupDraft['rules'],
  kind: WorkspaceSetupDraft['kind']
): RuleTableGroup[] {
  const byKey = new Map<string, RuleTableGroup>()
  for (const row of rules.decisions) {
    if (!isWrittenRule(row)) {
      continue
    }
    const groupKind = groupKindOf(row, kind)
    const key = groupKind === 'file' ? `file:${foldWorkspacePath(row.ruleFile ?? '')}` : groupKind
    const group = byKey.get(key) ?? {
      key,
      kind: groupKind,
      ...(groupKind === 'file' ? { file: row.ruleFile ?? '', when: '' } : {}),
      rows: []
    }
    if (groupKind === 'file' && group.when === '') {
      group.when = ruleFileWhen(rules, row.ruleFile ?? '') ?? ''
    }
    group.rows.push(row)
    byKey.set(key, group)
  }
  const order: GroupKind[] = ['always', 'file', 'doc-link', 'agents-md', 'skill']
  return [...byKey.values()].sort((a, b) => {
    const rank = order.indexOf(a.kind) - order.indexOf(b.kind)
    return rank !== 0 ? rank : (a.file ?? '').localeCompare(b.file ?? '')
  })
}
