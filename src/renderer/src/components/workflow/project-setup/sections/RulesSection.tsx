import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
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
import { RulesTable } from './RulesTable'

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
 * 3.5 Rules: what rules are and where they go, the table (exactly what Apply writes), then the chat's actions and
 * questions (`chatTools`). The table follows each valid rule plan at the agent's turn end; the member's edits win.
 */
export function RulesSection({
  value,
  onEdit,
  context,
  chatTools,
  agentLabel,
  highlights
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['rules']> & {
  chatTools?: React.ReactNode
  agentLabel: string
  highlights?: { ids: string[]; at: number } | null
}): React.JSX.Element {
  const t = useTranslate()
  const existing = useExistingRules(context)
  const single = context.draft.kind === 'single-repo'
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.rules)
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {single
          ? t(
              'workflow.setup.rules.leadSingle',
              'Rules tell agents how to work here. Always rules go in the Always section of .workspace/instructions.md; topic rules go in .workspace/rules/ with a “when” line; doc links point to docs. Only ticked rows are written.'
            )
          : t(
              'workflow.setup.rules.leadMulti',
              'Rules tell agents how to work here. Always rules go in the Always section of .workspace/instructions.md; topic rules go in .workspace/rules/ with a “when” line; doc links point to docs; rules already in AGENTS.md can stay there or merge into a skill. Only ticked rows are written.'
            )}
      </p>
      <RulesTable
        rules={value}
        kind={context.draft.kind}
        agentLabel={agentLabel}
        onEdit={onEdit}
        existingRuleFiles={existing.map((rule) => ({ file: rule.file, when: rule.when }))}
        highlights={highlights}
      />
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive" data-setup-rules-problems>
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
      {chatTools}
    </div>
  )
}
