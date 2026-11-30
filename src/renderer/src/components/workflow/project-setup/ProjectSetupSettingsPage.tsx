import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import { SettingsRow } from '@/components/settings/form-controls/SettingsFormControls'
import type { WorkspaceInstructionsConfig } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import { WorkflowPage } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { repoIsPresent, teamDocsSummary } from '../workspace-kit/workspace-kit-summary'
import {
  PERSONAL_DOCS_DIR,
  RULES_DIR,
  type WorkspaceRuleSummary
} from '../workspace-kit/workspace-kit-snapshot'
import { revealPersonalDocs } from '../workspace-kit/workspace-root-actions'
import {
  RetryButton,
  useDefaultAgentSummary,
  usePersonalDocsBlockedReason,
  WarningText
} from '../workspace-kit/WorkspaceKitStatus'
import { ProjectSetupGitGroup } from './ProjectSetupGitGroup'
import { WorkspaceRootFileButton } from './WorkspaceRootFileButton'

const AGENTS_FILE = 'AGENTS.md'

function RepositoriesGroup({
  view,
  config
}: {
  view: WorkflowWorkspaceView
  config: WorkspaceInstructionsConfig
}): React.JSX.Element {
  const t = useTranslate()
  const single = config.kind === 'single-repo'
  const presence = view.snapshot?.repoPresence ?? {}
  return (
    <SettingsGroup
      title={
        single
          ? t('workflow.setup.repository', 'Repository')
          : t('workflow.workspace.repositories', 'Repositories')
      }
      description={t('workflow.setup.rolesHint', 'Roles tell agents what each repository is for.')}
    >
      {config.repos.length === 0 ? (
        <SettingsRow
          label={t('workflow.workspace.noRepos', 'No repositories listed yet.')}
          control={null}
        />
      ) : (
        config.repos.map((repo) => (
          <SettingsRow
            key={repo.path}
            label={
              <span className="font-mono text-xs">
                {repo.path === WORKSPACE_ROOT_REPO_PATH
                  ? t('workflow.workspace.rootRepo', 'This repository')
                  : repo.path}
              </span>
            }
            labelAccessory={
              repoIsPresent(repo.path, presence) ? null : (
                <Badge variant="warning">{t('workflow.workspace.notCloned', 'not cloned')}</Badge>
              )
            }
            control={
              <span className="flex flex-wrap justify-end gap-1">
                {repo.roles.length === 0 ? (
                  <span className="text-sm">{t('workflow.workspace.noRole', 'No role')}</span>
                ) : (
                  repo.roles.map((role) => (
                    <Badge key={role} variant="outline">
                      {role}
                    </Badge>
                  ))
                )}
              </span>
            }
          />
        ))
      )}
    </SettingsGroup>
  )
}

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

function RulesGroup({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const rules = view.snapshot?.rules
  return (
    <SettingsGroup title={t('workflow.workspace.rules', 'Rules')}>
      {rules?.status === 'unavailable' ? (
        <SettingsRow
          label={t('workflow.setup.rulesUnavailable', "Couldn't read the rules")}
          description={<WarningText inline>{rules.message}</WarningText>}
          control={<RetryButton view={view} />}
        />
      ) : (rules?.rules.length ?? 0) === 0 ? (
        <SettingsRow
          label={t('workflow.setup.noRules', 'No topic rules')}
          description={t(
            'workflow.setup.noRulesHint',
            'Rules live in .workspace/rules/ and tell agents what to do in a given situation.'
          )}
          control={null}
        />
      ) : (
        rules?.rules.map((rule) => (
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
        ))
      )}
    </SettingsGroup>
  )
}

/** Project Setup after setup (add-workspace spec 3.11), read-only here; editing and Apply changes come with the wizard. */
export function ProjectSetupSettingsPage({
  view,
  config,
  onRunGuidedSetup
}: {
  view: WorkflowWorkspaceView
  config: WorkspaceInstructionsConfig
  onRunGuidedSetup: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const agent = useDefaultAgentSummary(view, config.defaultAgent)
  const docsBlocked = usePersonalDocsBlockedReason(view)
  const team = teamDocsSummary(config)
  return (
    <WorkflowPage
      testId="project-setup-settings"
      title={t('workflow.menu.projectSetup', 'Project Setup')}
      subtitle={t(
        'workflow.setup.settingsSubtitle',
        '{{name}} is set up. These values come from {{file}}.',
        { name: view.root.name, file: WORKSPACE_INSTRUCTIONS_PATH }
      )}
      action={
        <Button type="button" size="sm" variant="outline" onClick={onRunGuidedSetup}>
          {t('workflow.setup.runAgain', 'Run guided setup again')}
        </Button>
      }
    >
      <div className="flex flex-col gap-6 pb-4">
        <SettingsGroup title={t('workflow.setup.agent', 'Agent')}>
          <SettingsRow
            label={t('workflow.workspace.defaultAgent', 'Default agent')}
            description={t(
              'workflow.setup.defaultAgentHint',
              'The agent Orca opens at the workspace root.'
            )}
            control={<span className="text-sm">{agent}</span>}
          />
        </SettingsGroup>
        <RepositoriesGroup view={view} config={config} />
        <ProjectSetupGitGroup view={view} config={config} />
        <RulesGroup view={view} />
        <SettingsGroup title={t('workflow.setup.docs', 'Docs')}>
          <SettingsRow
            label={t('workflow.setup.personalDocs', 'Personal docs')}
            description={docsBlocked ?? `${PERSONAL_DOCS_DIR}/`}
            control={
              view.snapshot?.personalDocs === 'unavailable' ? (
                <RetryButton view={view} />
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={docsBlocked !== null}
                  onClick={() => revealPersonalDocs(view.root)}
                >
                  {t('workflow.setup.openInExplorer', 'Open in Explorer')}
                </Button>
              )
            }
          />
          <SettingsRow
            label={t('workflow.workspace.teamDocs', 'Team docs')}
            description={
              team
                ? t('workflow.setup.teamDocsUsed', 'Read only · {{location}}', { location: team })
                : t('workflow.setup.teamDocsSkipped', 'Skipped. Agents use personal docs only.')
            }
            control={null}
          />
        </SettingsGroup>
        <SettingsGroup title={t('workflow.setup.agentInstructions', 'Agent Instructions')}>
          <SettingsRow
            label={<span className="font-mono text-xs">{AGENTS_FILE}</span>}
            description={t(
              'workflow.setup.agentsMdHint',
              'Setup puts a one-line Orca block at the top that points agents to the workspace instructions.'
            )}
            control={
              <WorkspaceRootFileButton view={view} relativePath={AGENTS_FILE} label={AGENTS_FILE} />
            }
          />
          <SettingsRow
            label={<span className="font-mono text-xs">{WORKSPACE_INSTRUCTIONS_PATH}</span>}
            description={t(
              'workflow.setup.instructionsHint',
              'Settings in the front matter, generated guidance for agents below it.'
            )}
            control={
              <WorkspaceRootFileButton
                view={view}
                relativePath={WORKSPACE_INSTRUCTIONS_PATH}
                label={WORKSPACE_INSTRUCTIONS_PATH}
              />
            }
          />
        </SettingsGroup>
      </div>
    </WorkflowPage>
  )
}
