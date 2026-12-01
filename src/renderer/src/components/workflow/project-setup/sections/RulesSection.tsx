import type React from 'react'
import { useEffect, useState } from 'react'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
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

export function useExistingRules(
  context: Pick<WorkspaceSetupSectionContext, 'root'>
): WorkspaceRuleSummary[] {
  const [rules, setRules] = useState<WorkspaceRuleSummary[]>([])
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
export function RulesSection({
  workspaceKey,
  value,
  onEdit,
  context,
  agentLabel,
  highlights,
  onPlaceRule,
  manualByDefault
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['rules']> & {
  workspaceKey: string
  agentLabel: string
  highlights?: { ids: string[]; at: number } | null
  onPlaceRule: ((text: string) => void) | null
  manualByDefault: boolean
}): React.JSX.Element {
  const existing = useExistingRules(context)
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.rules)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <RulesResultPane
        undoKey={workspaceKey}
        rules={value}
        kind={context.draft.kind}
        agentLabel={agentLabel}
        onEdit={onEdit}
        existingRuleFiles={existing.map((rule) => ({ file: rule.file, when: rule.when }))}
        highlights={highlights}
        onPlaceRule={onPlaceRule}
        manualByDefault={manualByDefault}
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
