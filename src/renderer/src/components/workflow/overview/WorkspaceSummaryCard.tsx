import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { WorkflowCard } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { openSettingsTopic } from '../project-setup/settings/settings-topic-memory'
import { workSourceSummary } from '../../../../../shared/workflow/workspace-setup-work-source'
import { groupReposByRole, teamDocsSummary } from '../workspace-kit/workspace-kit-summary'
import {
  RetryButton,
  useDefaultAgentSummary,
  WarningText,
  WorkspaceGitText,
  WorkspaceInstructionsNote
} from '../workspace-kit/WorkspaceKitStatus'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm">{children}</dd>
    </>
  )
}

/** Repositories grouped by role; a declared repo whose folder the host reports missing is marked not cloned. */
function WorkspaceRepoGroups({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element | null {
  const t = useTranslate()
  const instructions = view.snapshot?.instructions
  if (instructions?.status !== 'ready') {
    return null
  }
  const groups = groupReposByRole(instructions.config, view.snapshot?.repoPresence ?? {})
  if (groups.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {t('workflow.workspace.noRepos', 'No repositories listed yet.')}
      </p>
    )
  }
  return (
    <div className="space-y-2.5">
      {groups.map((group) => (
        <div key={group.role ?? ''} className="space-y-1">
          <h3 className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {group.role ?? t('workflow.workspace.noRole', 'No role')}
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {group.repos.map((repo) => (
              <li key={repo.path} className="flex items-center gap-1.5">
                <Badge variant="outline">
                  <span className="font-mono">
                    {repo.path === WORKSPACE_ROOT_REPO_PATH
                      ? t('workflow.workspace.rootRepo', 'This repository')
                      : repo.path}
                  </span>
                </Badge>
                {repo.present ? null : (
                  <Badge variant="warning">{t('workflow.workspace.notCloned', 'not cloned')}</Badge>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function RulesValue({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const rules = view.snapshot?.rules
  if (rules?.status === 'unavailable') {
    return (
      <span className="text-status-warning-text">
        {t('workflow.workspace.rulesUnavailable', "Couldn't read the rules folder")}
      </span>
    )
  }
  const list = rules?.rules ?? []
  if (list.length === 0) {
    return <span className="text-muted-foreground">{t('workflow.workspace.noRules', 'None')}</span>
  }
  return (
    <span className="break-words">
      {t('workflow.workspace.ruleCount', '{{count}} topic rules', { count: list.length })}
      <span className="text-muted-foreground">
        {' · '}
        {list.map((rule) => rule.file.replace(/\.md$/i, '')).join(', ')}
      </span>
    </span>
  )
}

function SetUpFields({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element | null {
  const t = useTranslate()
  const instructions = view.snapshot?.instructions
  const config = instructions?.status === 'ready' ? instructions.config : null
  const agent = useDefaultAgentSummary(view, config?.defaultAgent ?? null)
  if (!config) {
    return null
  }
  const team = teamDocsSummary(config)
  const repoDocs = config.repos.filter((repo) => repo.docs).length
  return (
    <>
      <Field label={t('workflow.workspace.defaultAgent', 'Default agent')}>{agent}</Field>
      <Field label={t('workflow.workspace.rules', 'Rules')}>
        <RulesValue view={view} />
      </Field>
      <Field label={t('workflow.workspace.teamDocs', 'Team knowledge')}>
        {team ? <span className="break-all font-mono text-xs">{team}</span> : null}
        {repoDocs > 0 ? (
          <span className="block text-xs text-muted-foreground">
            {t('workflow.workspace.repoDocs', '{{count}} repositories have their own knowledge', {
              count: repoDocs,
              defaultValue_one: '{{count}} repository has its own knowledge'
            })}
          </span>
        ) : null}
        {!team && repoDocs === 0 ? (
          <span className="text-muted-foreground">
            {t('workflow.workspace.skipped', 'Skipped')}
          </span>
        ) : null}
      </Field>
      {config.workSource ? (
        <Field label={t('workflow.workspace.board', 'Board')}>
          <span className="break-words">{workSourceSummary(config.workSource)}</span>{' '}
          <Button
            type="button"
            size="inlineText"
            variant="link-underlined"
            onClick={() => view.showItem('board')}
          >
            {t('workflow.board.openBoard', 'Open board')}
          </Button>{' '}
          <Button
            type="button"
            size="inlineText"
            variant="link-underlined"
            onClick={() => {
              openSettingsTopic(view.root.key, 'work-source')
              view.showItem('project-setup')
            }}
          >
            {t('workflow.setup.workSource.changeBoard', 'Change board')}
          </Button>
        </Field>
      ) : null}
    </>
  )
}

/** The Overview's Workspace card (sidebar spec section 4): what this workspace is made of. */
export function WorkspaceSummaryCard({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const ready = view.snapshot?.instructions.status === 'ready'
  const rulesUnavailable = view.snapshot?.rules.status === 'unavailable'
  return (
    <WorkflowCard
      title={t('workflow.workspace.title', 'Workspace')}
      action={
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => view.showItem('project-setup')}
        >
          {t('workflow.menu.projectSetup', 'Project Setup')}
        </Button>
      }
    >
      <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] items-baseline gap-x-4 gap-y-2.5">
        <Field label={t('workflow.workspace.root', 'Root')}>
          <span className="select-text break-all font-mono text-xs">{view.root.rootPath}</span>
        </Field>
        <Field label={t('workflow.workspace.git', 'Git')}>
          <WorkspaceGitText view={view} />
        </Field>
        <SetUpFields view={view} />
      </dl>
      {ready && rulesUnavailable ? (
        <div className="space-y-2">
          <WarningText>
            {t(
              'workflow.workspace.partialRead',
              "Some workspace files couldn't be read from the host."
            )}
          </WarningText>
          <RetryButton view={view} />
        </div>
      ) : null}
      {ready ? (
        <div className="space-y-1.5 border-t border-border pt-3">
          <h3 className="text-xs font-medium text-muted-foreground">
            {t('workflow.workspace.repositories', 'Repositories')}
          </h3>
          <WorkspaceRepoGroups view={view} />
        </div>
      ) : (
        <WorkspaceInstructionsNote view={view} />
      )}
    </WorkflowCard>
  )
}
