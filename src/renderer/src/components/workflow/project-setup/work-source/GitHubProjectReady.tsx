import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkSourceChosenAccount } from '../../../../../../shared/workflow/workspace-setup-work-source'
import { githubProjectRefOf } from '../../../../../../shared/workflow/workspace-setup-work-source-github'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { githubHostOf } from './GitHubProjectStage'
import { useGitHubProjectOfScope } from './use-github-project-of-scope'

/** 3.7 step 3 for GitHub: the one Project this workspace reads, with account, item count and Change. */
export function GitHubProjectReady({
  account,
  scopes,
  onChange
}: {
  account: WorkSourceChosenAccount
  scopes: readonly WorkSourceScope[]
  onChange: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const { project, loading } = useGitHubProjectOfScope(githubHostOf(account), scopes[0])
  const ref = scopes[0] ? githubProjectRefOf(scopes[0]) : null
  const fallback = ref?.kind === 'number' ? `${ref.owner} · #${ref.number}` : '—'
  if (!ref || ref.kind === 'repository') {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-sm text-status-warning-text">
          {t(
            'workflow.setup.workSource.githubChooseProject',
            'Choose a GitHub Project in Project Setup. This workspace was saved with a repository only.'
          )}
        </p>
        <div>
          <Button type="button" size="xs" variant="outline" onClick={onChange}>
            {t('workflow.setup.workSource.githubChooseButton', 'Choose a project')}
          </Button>
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <div
        role="status"
        aria-busy={loading || undefined}
        className="flex flex-col gap-2 rounded-lg border border-status-success/40 bg-status-success/10 p-3"
      >
        <span className="text-sm font-medium">
          {project
            ? t('workflow.setup.workSource.githubReads', 'This workspace reads {{title}}', {
                title: project.title
              })
            : t('workflow.setup.workSource.readsScope', 'This workspace reads this scope')}
        </span>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">
            {t('workflow.setup.workSource.account', 'Account')}
          </dt>
          <dd className="min-w-0 break-words">
            {t('workflow.setup.workSource.githubAccount', 'GitHub · {{account}}', {
              account: account.label
            })}
          </dd>
          <dt className="text-muted-foreground">
            {t('workflow.setup.workSource.githubProjectRow', 'Project')}
          </dt>
          <dd className="min-w-0 break-words">
            {project ? `${project.owner} · #${project.number} ${project.title}` : fallback}
          </dd>
          {project?.itemCount !== undefined ? (
            <>
              <dt className="text-muted-foreground">
                {t('workflow.setup.workSource.githubItemsRow', 'Items')}
              </dt>
              <dd>{project.itemCount}</dd>
            </>
          ) : null}
        </dl>
        {project ? (
          <div>
            <Button
              type="button"
              size="inlineText"
              variant="link-underlined"
              onClick={() => openAppHttpLink(project.url, { destination: 'system' })}
            >
              {t('workflow.setup.workSource.githubOpen', 'Open on GitHub ↗')}
            </Button>
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.workSource.readOnly', 'Read only.')}{' '}
          {t('workflow.setup.workSource.savedOnApply', 'Saved for this workspace when you apply.')}
        </p>
      </div>
      <div>
        <Button type="button" size="xs" variant="outline" onClick={onChange}>
          {t('workflow.setup.workSource.change', 'Change')}
        </Button>
      </div>
    </div>
  )
}
