import type React from 'react'
import { Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsRow } from '@/components/settings/form-controls/SettingsFormControls'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { RULES_DIR, type WorkspaceRuleSummary } from '../../workspace-kit/workspace-kit-snapshot'
import { RetryButton, WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import { WorkspaceRootFileButton } from '../WorkspaceRootFileButton'
import { AddRuleField } from '../sections/AddRuleField'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { RulesTable } from '../sections/RulesTable'

function RuleDescription({ rule }: { rule: WorkspaceRuleSummary }): React.JSX.Element {
  const t = useTranslate()
  switch (rule.problem) {
    case null:
      return <span>{rule.when}</span>
    case 'no-when':
      return <span>{t('workflow.setup.ruleNoWhen', 'No "when" line in this rule file.')}</span>
    case 'binary':
      return (
        <WarningText inline>
          {t('workflow.setup.ruleBinary', 'Not a text file, so agents cannot read it as a rule.')}
        </WarningText>
      )
    case 'vanished':
      return (
        <WarningText inline>
          {t('workflow.setup.ruleVanished', 'This file is gone. Retry to read the rules again.')}
        </WarningText>
      )
    case 'unreadable':
      return (
        <WarningText inline>
          {t('workflow.setup.ruleUnreadable', "Couldn't read this file from the host.")}
        </WarningText>
      )
  }
}

/**
 * Rules on the settings page (3.11): the rule files agents read, each with its `when` line and Open; rule files the
 * guided setup added and Apply has yet to write; the add-rule field and Organize, which both need the AI and open the
 * wizard's Rules step (Organize only for multi-repo, as 3.5).
 */
export function SettingsRulesGroup({
  view,
  value,
  context,
  agentLabel,
  onEdit,
  onOrganize,
  onAddRule
}: {
  view: WorkflowWorkspaceView
  value: WorkspaceSetupDraft['rules']
  context: WorkspaceSetupSectionContext
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onOrganize: (() => void) | null
  onAddRule: (text: string) => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  const read = view.snapshot?.rules
  const existing = read?.status === 'ready' ? read.rules : []
  const existingFiles = new Set(existing.map((rule) => foldWorkspacePath(rule.file)))
  const added = value.files.filter((rule) => !existingFiles.has(foldWorkspacePath(rule.file)))
  const problemsFor = (file: string): string[] =>
    context.showErrors
      ? context.problems
          .filter((problem) => problem.field === `rules.${file}`)
          .map((problem) => problem.message)
      : []
  return (
    <SettingsGroup
      title={t('workflow.workspace.rules', 'Rules')}
      description={t(
        'workflow.setup.settings.rulesHint',
        'Topic rules live in .workspace/rules/ and load when their “when” line matches.'
      )}
      action={
        onOrganize ? (
          <Button type="button" size="sm" variant="ghost" onClick={onOrganize}>
            <Sparkles aria-hidden />
            {t('workflow.setup.settings.organize', 'Organize with {{agent}}', {
              agent: agentLabel
            })}
          </Button>
        ) : null
      }
    >
      {read?.status === 'unavailable' ? (
        <SettingsRow
          label={t('workflow.setup.rulesUnavailable', "Couldn't read the rules")}
          description={<WarningText inline>{read.message}</WarningText>}
          control={<RetryButton view={view} />}
        />
      ) : null}
      {existing.map((rule) => (
        <SettingsRow
          key={rule.file}
          label={<span className="font-mono text-xs">{`${RULES_DIR}/${rule.file}`}</span>}
          description={<RuleDescription rule={rule} />}
          control={
            rule.problem === 'unreadable' || rule.problem === 'vanished' ? (
              <RetryButton view={view} />
            ) : (
              <WorkspaceRootFileButton
                view={view}
                relativePath={`${RULES_DIR}/${rule.file}`}
                label={rule.file}
              />
            )
          }
        />
      ))}
      {added.map((rule) => (
        <SettingsRow
          key={rule.file}
          label={<span className="font-mono text-xs">{`${RULES_DIR}/${rule.file}`}</span>}
          labelAccessory={
            <Badge variant="secondary">{t('workflow.setup.settings.newRule', 'New')}</Badge>
          }
          description={[rule.when, ...problemsFor(rule.file)].join(' · ')}
          control={null}
        />
      ))}
      {existing.length === 0 && added.length === 0 && read?.status !== 'unavailable' ? (
        <SettingsRow label={t('workflow.setup.noRules', 'No topic rules')} control={null} />
      ) : null}
      {value.decisions.some((row) => !row.removed) ? (
        // The wizard's table, for rules a guided run placed and Apply has yet to write.
        <div data-settings-row="" className="py-3" data-settings-block="rules-table">
          <RulesTable
            rules={value}
            kind={context.draft.kind}
            agentLabel={agentLabel}
            onEdit={onEdit}
            existingRuleFiles={existing.map((rule) => ({ file: rule.file, when: rule.when }))}
          />
        </div>
      ) : null}
      {/* A row of the group (rules between rows, the settings row padding) holding a multi-line field. */}
      <div data-settings-row="" className="py-3">
        <AddRuleField agentLabel={agentLabel} onSubmit={onAddRule} />
      </div>
    </SettingsGroup>
  )
}
