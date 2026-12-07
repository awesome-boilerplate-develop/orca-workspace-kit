import type React from 'react'
import { MessageSquare, Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { GroupUndoAction } from '../sections/SetupUndoControls'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsRow } from '@/components/settings/form-controls/SettingsFormControls'
import { foldWorkspacePath } from '../../../../../../shared/workspace-kit/workspace-repo-folder'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { RULES_DIR, type WorkspaceRuleSummary } from '../../workspace-kit/workspace-kit-snapshot'
import { RetryButton, WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import { WorkspaceRootFileButton } from '../WorkspaceRootFileButton'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { RulesResultPane } from '../sections/RulesResultPane'
import { RulesTwoPanes } from '../sections/RulesTwoPanes'
import { BrokenDocLinksNotice, ruleDocMarks } from '../sections/RuleDocMarks'
import { useRulesTeamDocsSources } from '../setup-session/rules-team-docs-sources'
import { RulesTeamDocsBlock } from '../setup-chat/RulesTeamDocsBlock'
import { useRuleDocCheck } from '../sections/RulesSection'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import {
  setupChatMemberCopy,
  type SetupChatMemberCopyKey
} from '../../../../../../shared/workspace-kit/setup-chat-member-copy'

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
 * guided setup added and Apply has yet to write; then the Rules step's two panes: prompt chips (queued for the chat in
 * the wizard's Rules step) and Open Rules chat, beside what Apply will write.
 */
export function SettingsRulesGroup({
  view,
  draft,
  value,
  context,
  agentLabel,
  onEdit,
  onOrganize,
  onAddRule,
  onOpenRulesChat
}: {
  view: WorkflowWorkspaceView
  draft: WorkspaceSetupDraft
  value: WorkspaceSetupDraft['rules']
  context: WorkspaceSetupSectionContext
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onOrganize: (() => void) | null
  onAddRule: (text: string) => Promise<boolean>
  /** Opens the wizard's Rules step with nothing queued. */
  onOpenRulesChat: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const language = workspaceSetupResolvedLanguage(draft).prompt
  const checkDoc = useRuleDocCheck(context)
  const sources = useRulesTeamDocsSources(view.root.key, context.draft)
  const chips: SetupChatMemberCopyKey[] = [
    ...(sources.some((source) => source.status === 'readable')
      ? (['suggestFromTeamDocs'] as const)
      : []),
    ...(onOrganize ? (['organizeAgentsMd'] as const) : []),
    'suggestRules',
    'addNoPushMain',
    'addConventionalCommits'
  ]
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
        <div className="flex items-center gap-1">
          <GroupUndoAction
            context={context}
            scope={{ kind: 'step', step: 'rules' }}
            what={t('workflow.workspace.rules', 'Rules')}
          />
          {onOrganize ? (
            <Button type="button" size="sm" variant="ghost" onClick={onOrganize}>
              <Sparkles aria-hidden />
              {t('workflow.setup.settings.organize', 'Organize with {{agent}}', {
                agent: agentLabel
              })}
            </Button>
          ) : null}
        </div>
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
      <BrokenDocLinksNotice draft={context.draft} />
      {/* The Rules step's two panes (3.11): AI work opens the wizard's Rules step with the words queued for its chat. */}
      <div data-settings-row="" className="py-3" data-settings-block="rules-panes">
        <RulesTwoPanes
          chat={
            <div className="flex flex-1 flex-col gap-3 rounded-lg border border-border bg-chat-pane px-4 py-3">
              <span className="text-sm font-semibold">
                {t('workflow.setup.chat.rulesTitle', 'Talk to {{agent}}', { agent: agentLabel })}
              </span>
              <RulesTeamDocsBlock sources={sources} agentLabel={agentLabel} />
              <p className="text-xs text-muted-foreground">
                {t(
                  'workflow.setup.settings.rulesChatHint',
                  'Open the Rules chat to talk to {{agent}}, or pick a prompt to queue it there.',
                  { agent: agentLabel }
                )}
              </p>
              <div className="flex flex-wrap gap-1.5" data-setup-rules-chips>
                {chips.map((key) => (
                  <Button
                    key={key}
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void onAddRule(setupChatMemberCopy(language, key))}
                  >
                    {setupChatMemberCopy(language, key)}
                  </Button>
                ))}
              </div>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onOpenRulesChat}
                  data-setup-open-rules-chat
                >
                  <MessageSquare aria-hidden />
                  {t('workflow.setup.settings.openRulesChat', 'Open Rules chat')}
                </Button>
              </div>
            </div>
          }
          result={
            <RulesResultPane
              undoKey={`settings:${view.root.key}`}
              rules={value}
              kind={context.draft.kind}
              agentLabel={agentLabel}
              onEdit={onEdit}
              existingRuleFiles={existing.map((rule) => ({ file: rule.file, when: rule.when }))}
              onPlaceRule={(row) =>
                void onAddRule(
                  setupChatMemberCopy(language, 'placeRule', {
                    rule: row.title,
                    id: row.planIds?.at(-1) ?? row.id
                  })
                )
              }
              checkDoc={checkDoc}
              docMarks={ruleDocMarks(context.draft, sources)}
              className="flex-1"
            />
          }
        />
      </div>
    </SettingsGroup>
  )
}
