import type React from 'react'
import { useEffect, useState } from 'react'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { joinPath } from '@/lib/path'
import { runtimePathsExist } from '@/runtime/files/metadata/runtime-path-existence-batch'
import {
  readWorkspaceRules,
  type WorkspaceRuleSummary
} from '../../workspace-kit/workspace-kit-snapshot'
import type {
  WorkspaceSetupSectionContext,
  WorkspaceSetupSectionProps
} from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { RulesResultPane } from './RulesResultPane'
import { BrokenDocLinksNotice, ruleDocMarks } from './RuleDocMarks'
import { useRulesTeamDocsSources } from '../setup-session/rules-team-docs-sources'
import { brokenTeamDocLinks } from '../../../../../../shared/workflow/workspace-setup-rules-team-docs'

/** The rule files saved in `.workspace/rules/`; null until the first read answers (or when it cannot). */
export function useSavedRuleFiles(
  context: Pick<WorkspaceSetupSectionContext, 'root'>
): WorkspaceRuleSummary[] | null {
  const [rules, setRules] = useState<WorkspaceRuleSummary[] | null>(null)
  const rootPath = context.root.rootPath
  const files = context.root.files
  useEffect(() => {
    let current = true
    void readWorkspaceRules(files, rootPath).then(
      (read) => current && setRules(read.status === 'ready' ? read.rules : []),
      () => undefined
    )
    return () => {
      current = false
    }
  }, [files, rootPath])
  return rules
}

/**
 * 3.5 Rules, the result pane: exactly what Apply writes (RulesResultPane). The chat that fills it sits beside it in
 * the setup chat panel; the pane follows each valid rule plan at the agent's turn end, and the member's edits win.
 */
/** Link to a doc: whether `path` (from the root) is an existing file on the workspace's host. */
export function useRuleDocCheck(context: Pick<WorkspaceSetupSectionContext, 'root'>) {
  const { files, rootPath } = context.root
  return (path: string): Promise<boolean> =>
    runtimePathsExist(files, [joinPath(rootPath, path)]).then(
      ([result]) => result !== undefined && 'exists' in result && result.exists,
      () => false
    )
}

export function RulesSection({
  undoKey,
  value,
  onEdit,
  context,
  agentLabel,
  highlights,
  onPlaceRule
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['rules']> & {
  /** The setup's Undo history (its setup id). */
  undoKey: string
  agentLabel: string
  highlights?: { ids: string[]; at: number } | null
  onPlaceRule: ((row: WorkspaceSetupRuleDecision) => void) | null
}): React.JSX.Element {
  const existing = useSavedRuleFiles(context) ?? []
  const checkDoc = useRuleDocCheck(context)
  const sources = useRulesTeamDocsSources(context.root.key, context.draft)
  // Broken doc links have their own status line and row note; the list below keeps the other problems.
  const broken = new Set(brokenTeamDocLinks(context.draft).map((row) => `rules.${row.id}`))
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.rules).filter(
    (problem) => !broken.has(problem.field)
  )
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <BrokenDocLinksNotice draft={context.draft} />
      <RulesResultPane
        undoKey={undoKey}
        rules={value}
        kind={context.draft.kind}
        agentLabel={agentLabel}
        onEdit={onEdit}
        existingRuleFiles={existing.map((rule) => ({ file: rule.file, when: rule.when }))}
        highlights={highlights}
        onPlaceRule={onPlaceRule}
        checkDoc={checkDoc}
        docMarks={ruleDocMarks(context.draft, sources)}
        className="flex-1"
      />
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive" data-setup-rules-problems>
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
