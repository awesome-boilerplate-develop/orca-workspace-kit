import type React from 'react'
import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SettingsGroup } from '@/components/settings/section-layout/SettingsGroup'
import {
  WORK_SOURCE_PROVIDER_NAMES,
  type WorkSourceChosenAccount,
  type WorkSourceConnection,
  workSourceFlowOf,
  workSourceScopeText
} from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { TWO_COLUMN_CLASS } from './settings-topic-columns'
import { GroupUndoAction } from '../sections/SetupUndoControls'
import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { workSourceContextOf } from '../work-source/work-source-context'
import { workSourceProvider } from '../work-source/work-source-providers'
import { githubProjectRefOf } from '../../../../../../shared/workflow/workspace-setup-work-source-github'
import { githubHostOf } from '../work-source/GitHubProjectStage'
import { useGitHubProjectOfScope } from '../work-source/use-github-project-of-scope'
import { SettingsWorkSourceBoardChoice } from './SettingsWorkSourceBoardChoice'
import { selectWorkflowItem } from '../../tab/workflow-tab-open'

type Sign = 'checking' | 'ok' | 'expired'

/** The saved sign-in still works; checked once when the block opens, never blocking the page. */
function useSavedSignIn(context: WorkspaceSetupSectionContext): {
  sign: Sign
  account: WorkSourceChosenAccount | null
} {
  const { workSource } = context.draft
  const latest = useRef({ workSource, ctx: workSourceContextOf(context) })
  useLayoutEffect(() => {
    latest.current = { workSource, ctx: workSourceContextOf(context) }
  })
  const [sign, setSign] = useState<Sign>('checking')
  const [account, setAccount] = useState<WorkSourceChosenAccount | null>(null)
  const key = workSource ? `${workSource.provider}|${workSource.url}|${workSource.account}` : ''
  useEffect(() => {
    const { workSource, ctx } = latest.current
    const flow = workSourceFlowOf(workSource)
    if (!workSource || !flow?.account) {
      return
    }
    let stale = false
    setSign('checking')
    // The account's id is what the adapter keys on; match the saved one by its url and account.
    void workSourceProvider(workSource.provider)
      .listAccounts(ctx)
      .then(async (listed) => {
        const found = listed.ok
          ? listed.value.find(
              (account) =>
                (account.url ?? '') === (workSource.url ?? '') &&
                (account.account ?? '') === (workSource.account ?? '')
            )
          : undefined
        const result = found
          ? await workSourceProvider(workSource.provider).verify(found, ctx)
          : null
        if (!stale) {
          setSign(result?.ok ? 'ok' : 'expired')
          setAccount(found ?? null)
        }
      })
    return () => {
      stale = true
    }
  }, [key])
  return { sign, account }
}

/** The GitHub Project the saved scope names (its title and number), or the way to choose one. */
function GitHubProjectRows({
  workSource,
  onChoose
}: {
  workSource: WorkSourceConnection
  onChoose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const scope = workSource.scopes[0]
  const ref = scope ? githubProjectRefOf(scope) : null
  const { project } = useGitHubProjectOfScope(
    githubHostOf({ id: '', label: '', url: workSource.url }),
    scope
  )
  if (!ref || ref.kind === 'repository') {
    return (
      <div className="col-span-2 flex flex-wrap items-center gap-2 text-sm text-status-warning-text">
        {t(
          'workflow.setup.workSource.githubChooseProject',
          'Choose a GitHub Project in Project Setup. This workspace was saved with a repository only.'
        )}
        <Button type="button" size="xs" variant="outline" onClick={onChoose}>
          {t('workflow.setup.workSource.githubChooseButton', 'Choose a project')}
        </Button>
      </div>
    )
  }
  const fallback = ref.kind === 'number' ? `${ref.owner} · #${ref.number}` : ref.title
  return (
    <>
      <dt className="text-muted-foreground">
        {t('workflow.setup.workSource.githubProjectRow', 'Project')}
      </dt>
      <dd className="min-w-0 break-words">
        {project ? `${project.owner} · #${project.number} ${project.title}` : fallback}
      </dd>
    </>
  )
}

/** 3.11 Work Source block: the connected account and scopes, Change board, Disconnect, Reconnect. */
export function SettingsWorkSourceGroup({
  context,
  onEdit,
  openWizard
}: {
  context: WorkspaceSetupSectionContext
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  openWizard: (stepId: 'work-source') => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  const { workSource } = context.draft
  const { sign, account } = useSavedSignIn(context)
  const provider = workSource ? workSourceProvider(workSource.provider) : null
  const savedBoards = context.undo?.saved.workSource?.scopes ?? []
  const manyBoards = workSource !== null && savedBoards.length > 1
  const title = t('workflow.setup.step.workSource', 'Work Source')
  return (
    <SettingsGroup
      title={title}
      action={
        <div className="flex flex-wrap items-center gap-1">
          <GroupUndoAction
            context={context}
            scope={{ kind: 'step', step: 'work-source' }}
            what={title}
          />
          {workSource ? (
            <>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  void selectWorkflowItem(context.root.key, 'board', context.root.executionHostId)
                }
              >
                {t('workflow.setup.workSource.openTasks', 'Open Tasks')}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => void openWizard('work-source')}
              >
                {t('workflow.setup.workSource.changeBoard', 'Change board')}
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => onEdit({ kind: 'work-source', workSource: null, flow: null })}
              >
                {t('workflow.setup.workSource.disconnect', 'Disconnect')}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void openWizard('work-source')}
            >
              {t('workflow.setup.workSource.connectBoard', 'Connect board')}
            </Button>
          )}
        </div>
      }
    >
      <div
        data-settings-row=""
        className="flex flex-col gap-2 py-3"
        data-settings-block="work-source"
      >
        {workSource ? (
          <div className={TWO_COLUMN_CLASS}>
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">
                  {WORK_SOURCE_PROVIDER_NAMES[workSource.provider]}
                </span>
                <span className="text-muted-foreground">
                  {workSource.account ?? workSource.url}
                </span>
                <Badge variant="outline">
                  {t('workflow.setup.workSource.readOnlyTag', 'Read only')}
                </Badge>
                {sign === 'expired' ? (
                  <>
                    <Badge variant="warning">
                      {t('workflow.setup.workSource.expired', 'Sign-in expired')}
                    </Badge>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => void openWizard('work-source')}
                    >
                      {t('workflow.setup.workSource.reconnect', 'Reconnect')}
                    </Button>
                  </>
                ) : null}
              </div>
              {workSource.url ? (
                <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">
                    {t('workflow.setup.workSource.url', 'Address')}
                  </dt>
                  <dd className="min-w-0 break-words">{workSource.url}</dd>
                </dl>
              ) : null}
            </div>
            <dl className="grid grid-cols-[max-content_1fr] content-start gap-x-4 gap-y-1 text-sm">
              {workSource.provider === 'github' ? (
                <GitHubProjectRows
                  workSource={workSource}
                  onChoose={() => void openWizard('work-source')}
                />
              ) : null}
              {workSource.provider !== 'github' && workSource.scopes[0] ? (
                <>
                  <dt className="text-muted-foreground">
                    {t('workflow.setup.workSource.board', 'Board')}
                  </dt>
                  <dd className="min-w-0 break-words">
                    {workSourceScopeText(workSource.scopes[0])}
                  </dd>
                </>
              ) : null}
            </dl>
            {manyBoards && provider ? (
              <SettingsWorkSourceBoardChoice
                provider={provider}
                workSource={workSource}
                boards={savedBoards}
                account={account}
                ctx={workSourceContextOf(context)}
                onChoose={(scope) => {
                  const kept = { ...workSource, scopes: [scope] }
                  onEdit({ kind: 'work-source', workSource: kept, flow: workSourceFlowOf(kept) })
                }}
              />
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t(
              'workflow.setup.workSource.none',
              'No board connected. Connect one to read its stories and tasks in Tasks.'
            )}
          </p>
        )}
      </div>
    </SettingsGroup>
  )
}
