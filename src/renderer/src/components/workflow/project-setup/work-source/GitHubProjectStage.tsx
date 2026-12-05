import type React from 'react'
import { useEffect, useEffectEvent, useId, useMemo, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import type { GitHubProjectSummary } from '../../../../../../shared/github/projects/project-types'
import type { WorkSourceChosenAccount } from '../../../../../../shared/workflow/workspace-setup-work-source'
import { githubProjectScope } from '../../../../../../shared/workflow/workspace-setup-work-source-github'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import {
  READ_PROJECT_REFRESH_COMMAND,
  githubProjectOfScope,
  githubProjectValue,
  groupGitHubProjects,
  listGitHubProjects,
  workspaceRepositorySlugs,
  type GitHubProjectListing
} from './github-project-lookup'
import type { WorkSourceContext } from './work-source-provider'

export function githubHostOf(account: WorkSourceChosenAccount): string {
  try {
    return new URL(account.url ?? '').host || 'github.com'
  } catch {
    return 'github.com'
  }
}

export function GitHubProjectFacts({
  project
}: {
  project: GitHubProjectSummary
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {project.itemCount !== undefined ? (
        <span>
          {t('workflow.setup.workSource.githubItems', '{{n}} items', {
            n: project.itemCount
          })}
        </span>
      ) : null}
      {project.linkedRepositories && project.linkedRepositories.length > 0 ? (
        <span className="min-w-0 break-words">
          {t('workflow.setup.workSource.githubLinkedRepos', 'Linked repositories: {{repos}}', {
            repos: project.linkedRepositories.map((repo) => repo.split('/').at(-1)).join(', ')
          })}
        </span>
      ) : null}
      <Button
        type="button"
        size="inlineText"
        variant="link-underlined"
        onClick={() => openAppHttpLink(project.url, { destination: 'system' })}
      >
        {t('workflow.setup.workSource.githubOpen', 'Open on GitHub ↗')}
      </Button>
    </div>
  )
}

/** 3.7 step 2 for GitHub: one required field, the GitHub Project this workspace reads. */
export function GitHubProjectStage({
  account,
  ctx,
  scopes,
  onScopes,
  onComplete,
  onChangeAccount,
  onConfirm
}: {
  account: WorkSourceChosenAccount
  ctx: WorkSourceContext
  scopes: readonly WorkSourceScope[]
  onScopes: (scopes: WorkSourceScope[]) => void
  onComplete: (complete: boolean) => void
  onChangeAccount: () => void
  onConfirm: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const fieldId = useId()
  const errorId = useId()
  const host = githubHostOf(account)
  const [listing, setListing] = useState<GitHubProjectListing | null>(null)
  const [attempt, setAttempt] = useState(0)
  // The remotes list is a new array per render; its contents are the key.
  const remotesKey = ctx.remotes.join('\n')
  const slugs = useMemo(
    () => workspaceRepositorySlugs(remotesKey ? remotesKey.split('\n') : [], host),
    [remotesKey, host]
  )
  useEffect(() => {
    let stale = false
    setListing(null)
    void listGitHubProjects(host).then((result) => {
      if (!stale) {
        setListing(result)
      }
    })
    return () => {
      stale = true
    }
  }, [host, account.id, attempt])

  const projects = listing?.ok ? listing.projects : null
  const groups = useMemo(
    () => (projects ? groupGitHubProjects(projects, slugs) : null),
    [projects, slugs]
  )
  const chosen = projects ? githubProjectOfScope(projects, scopes[0]) : null
  const preferred = groups?.linked[0] ?? (projects?.length === 1 ? projects[0] : null)
  const selected = chosen ?? preferred
  const syncScope = useEffectEvent(() => {
    if (!projects) {
      onComplete(false)
      return
    }
    // Complete is reported only once the rows hold the choice: the section writes from the rows it rendered.
    if (selected) {
      const scope = githubProjectScope(selected.owner, selected.number)
      if (scopes.length !== 1 || scopes[0].project !== scope.project || scopes[0].board) {
        onScopes([scope])
        return
      }
    } else if (scopes.length > 0) {
      onScopes([])
      return
    }
    onComplete(selected !== null)
  })
  const scopesKey = JSON.stringify(scopes)
  useEffect(() => {
    syncScope()
  }, [projects, selected?.id, scopesKey])

  const owned = (project: GitHubProjectSummary): string =>
    `${project.title} · ${project.owner} #${project.number}`
  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-sm font-medium">
        {t(
          'workflow.setup.workSource.githubChoose',
          'Choose the GitHub Project this workspace reads'
        )}
      </h3>
      <span className="text-xs text-muted-foreground">
        {t('workflow.setup.workSource.githubAccount', 'GitHub · {{account}}', {
          account: account.label
        })}
      </span>
      <span className="flex-1" />
      <Button type="button" size="xs" variant="ghost" onClick={onChangeAccount}>
        {t('workflow.setup.workSource.changeAccount', 'Change account')}
      </Button>
    </div>
  )
  const checkAgain = (
    <Button type="button" size="xs" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
      {t('workflow.setup.workSource.checkAgain', 'Check again')}
    </Button>
  )

  if (listing?.ok && listing.projects.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {header}
        <div className="flex max-w-xl flex-col gap-2 rounded-lg border border-dashed border-border p-3.5">
          <b className="text-sm font-medium">
            {t(
              'workflow.setup.workSource.githubNoneTitle',
              'No GitHub Project for {{account}} yet',
              {
                account: account.label
              }
            )}
          </b>
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.workSource.githubNoneDetail',
              'Aurox reads a GitHub Project as this workspace’s board. Create one for your organization, add its issues, then check again. Or choose Skip and connect later.'
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() =>
                openAppHttpLink(`https://${host}/${account.account ?? ''}?tab=projects`, {
                  destination: 'system'
                })
              }
            >
              {t('workflow.setup.workSource.githubCreate', 'Create a project ↗')}
            </Button>
            {checkAgain}
          </div>
        </div>
      </div>
    )
  }

  const failed = listing && !listing.ok ? listing : null
  return (
    <div className="flex flex-col gap-3">
      {header}
      <div className="flex max-w-xl min-w-0 flex-col gap-1.5">
        <Label htmlFor={fieldId}>
          {t('workflow.setup.workSource.githubProject', 'GitHub Project')}
        </Label>
        {listing === null ? (
          <>
            <div
              aria-busy="true"
              aria-label={t('workflow.setup.workSource.githubLoading', 'Loading projects')}
              className="h-8 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
            />
            <p className="text-xs text-muted-foreground">
              {t(
                'workflow.setup.workSource.githubLoadingHint',
                'Loading the projects {{account}} can read…',
                {
                  account: account.label
                }
              )}
            </p>
          </>
        ) : (
          <Select
            value={selected ? githubProjectValue(selected) : ''}
            disabled={failed !== null}
            onValueChange={(next) => {
              const project = projects?.find((entry) => githubProjectValue(entry) === next)
              if (project) {
                onScopes([githubProjectScope(project.owner, project.number)])
              }
            }}
          >
            <SelectTrigger
              id={fieldId}
              size="sm"
              className="w-full min-w-0"
              aria-invalid={failed ? true : undefined}
              aria-describedby={failed ? errorId : undefined}
            >
              <SelectValue
                placeholder={t('workflow.setup.workSource.githubPick', 'Choose a project…')}
              />
            </SelectTrigger>
            <SelectContent>
              {groups && groups.linked.length > 0 ? (
                <SelectGroup>
                  <SelectLabel>
                    {t('workflow.setup.workSource.githubLinked', 'Linked to this workspace')}
                  </SelectLabel>
                  {groups.linked.map((project) => (
                    <SelectItem key={project.id} value={githubProjectValue(project)}>
                      {owned(project)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ) : null}
              {groups?.owners.map((group) => (
                <SelectGroup key={group.owner}>
                  <SelectLabel>{group.owner}</SelectLabel>
                  {group.projects.map((project) => (
                    <SelectItem key={project.id} value={githubProjectValue(project)}>
                      {project.title} · #{project.number}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        )}
        {failed ? (
          <p
            id={errorId}
            role="alert"
            className="flex flex-wrap items-center gap-2 text-xs text-destructive"
          >
            {failed.reason === 'scope-missing' ? (
              <>
                {t(
                  'workflow.setup.workSource.githubScopeMissing',
                  'The GitHub CLI token cannot read projects. Run'
                )}
                <code className="rounded-sm bg-muted px-1.5 py-px font-mono text-foreground">
                  {READ_PROJECT_REFRESH_COMMAND(host)}
                </code>
                {t(
                  'workflow.setup.workSource.githubScopeMissingAfter',
                  'in a terminal, then check again.'
                )}
              </>
            ) : (
              failed.message
            )}
            {checkAgain}
          </p>
        ) : listing ? (
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.setup.workSource.githubLinkedHint',
              'Projects linked to this workspace’s repositories come first.'
            )}
          </p>
        ) : null}
      </div>
      {selected ? <GitHubProjectFacts project={selected} /> : null}
      <div>
        <Button type="button" disabled={!selected} onClick={onConfirm}>
          {t('workflow.setup.workSource.githubUse', 'Use this project for this workspace')}
        </Button>
      </div>
    </div>
  )
}
