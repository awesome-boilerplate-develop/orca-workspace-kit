import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleAction
} from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  AGENTS_MD_FILE,
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR
} from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import {
  readWorkspaceRules,
  type WorkspaceRuleSummary
} from '../../workspace-kit/workspace-kit-snapshot'
import type {
  WorkspaceSetupSectionContext,
  WorkspaceSetupSectionProps
} from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'

const RULE_ACTIONS: WorkspaceSetupRuleAction[] = [
  'keep',
  'move-to-rules',
  'doc-link',
  'merge-skill'
]

function useExistingRules(context: WorkspaceSetupSectionContext): WorkspaceRuleSummary[] {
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

/** Where a rule-plan item came from, by decision id (the agent's latest valid rule plan). */
export type RuleOrigins = ReadonlyMap<string, 'agents-md' | 'chat' | 'suggested'>

/**
 * 3.5 Rules: the decision table, editable per row, and the files agents read. The wizard puts the setup chat's
 * Organize, questions and add-rule (`chatTools`) above the table, which takes a rule plan only on Review rule plan.
 */
export function RulesSection({
  value,
  onEdit,
  context,
  chatTools,
  origins
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['rules']> & {
  chatTools?: React.ReactNode
  origins?: RuleOrigins
}): React.JSX.Element {
  const t = useTranslate()
  const existing = useExistingRules(context)
  const single = context.draft.kind === 'single-repo'
  const hasAgentsMd = context.facts?.files[AGENTS_MD_FILE]?.text != null
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.rules)
  const actionLabels: Record<WorkspaceSetupRuleAction, string> = {
    keep: single
      ? t('workflow.setup.rules.keepAlways', 'Always (instructions.md)')
      : t('workflow.setup.rules.keep', 'Keep in AGENTS.md'),
    'move-to-rules': t('workflow.setup.rules.move', 'Move to .workspace/rules/'),
    'doc-link': t('workflow.setup.rules.docLink', 'Doc link'),
    'merge-skill': t('workflow.setup.rules.mergeSkill', 'Merge into skill')
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          {t(
            'workflow.setup.rules.lead',
            'Rules tell agents how to work here. Topic rules live in .workspace/rules/ and load when their “when” line matches.'
          )}
        </p>
        {single || !hasAgentsMd ? (
          <Badge variant="outline">
            {t('workflow.setup.rules.suggestSkip', 'Suggested: skip')}
          </Badge>
        ) : null}
      </div>
      {chatTools}
      {value.decisions.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-setup-rules-empty>
          {t('workflow.setup.rules.noDecisions', 'No rules to sort yet.')}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {value.decisions.map((decision) => (
            <li
              key={decision.id}
              data-setup-rule={decision.id}
              className="flex flex-wrap items-center gap-3 px-4 py-2.5"
            >
              <span className="min-w-0 flex-1 text-sm">{decision.title}</span>
              {origins?.get(decision.id) === 'chat' ? (
                <Badge variant="secondary">{t('workflow.setup.repos.fromChat', 'From chat')}</Badge>
              ) : origins?.get(decision.id) === 'suggested' ? (
                <Badge variant="outline">{t('workflow.setup.rules.suggested', 'Suggested')}</Badge>
              ) : null}
              <Select
                value={decision.action}
                onValueChange={(next) => {
                  const action = RULE_ACTIONS.find((entry) => entry === next)
                  if (action) {
                    onEdit({ kind: 'rule', id: decision.id, patch: { action } })
                  }
                }}
              >
                <SelectTrigger
                  size="sm"
                  className="w-56"
                  aria-label={t('workflow.setup.rules.actionFor', 'Where “{{rule}}” goes', {
                    rule: decision.title
                  })}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RULE_ACTIONS.map((action) => (
                    <SelectItem key={action} value={action}>
                      {actionLabels[action]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive">
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <h3 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
          {t('workflow.setup.rules.filesTitle', 'Files agents read')}
        </h3>
        <ul className="flex flex-col gap-1 text-sm">
          {!single ? (
            <li>
              <span className="font-mono text-xs">{AGENTS_MD_FILE}</span>
              <span className="text-muted-foreground"> · </span>
              {t(
                'workflow.setup.rules.agentsMdReaders',
                'every agent at the root; always-on safety rules'
              )}
            </li>
          ) : null}
          <li>
            <span className="font-mono text-xs">{WORKSPACE_INSTRUCTIONS_PATH}</span>
            <span className="text-muted-foreground"> · </span>
            {t(
              'workflow.setup.rules.instructionsReaders',
              'read first, as AGENTS.md tells every agent'
            )}
          </li>
          {[
            ...existing.map((rule) => rule.file),
            ...(value.skipped ? [] : value.files).map((rule) => rule.file)
          ]
            .filter((file, index, all) => all.indexOf(file) === index)
            .map((file) => (
              <li key={file}>
                <span className="font-mono text-xs">{`${WORKSPACE_RULES_DIR}/${file}`}</span>
                <span className="text-muted-foreground"> · </span>
                {t('workflow.setup.rules.ruleReaders', 'opened when its “when” line matches')}
              </li>
            ))}
        </ul>
      </div>
    </div>
  )
}
