import type React from 'react'
import { useEffect, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { basename, dirname, joinPath } from '@/lib/path'
import { readRuntimeDirectory } from '@/runtime/files/reads/runtime-directory-read'
import { runtimePathsExist } from '@/runtime/files/metadata/runtime-path-existence-batch'
import type { WorkspaceSetupDraftRepo } from '../../../../../../shared/workflow/workspace-setup-draft'
import { workspaceRoleCatalog } from '../../../../../../shared/workflow/workspace-setup-draft'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'
import { RepoRoleChips } from './RepoRoleChips'

/** Sibling folders checked for `.git` at most; enough to say "there are others". */
const MAX_SIBLINGS = 64

/** 3.3b: Git repositories next to the root, so the member can pick the parent as a multi-repo workspace instead. */
function useSiblingRepoCount(root: WorkspaceSetupRoot): number {
  const [count, setCount] = useState(0)
  const rootPath = root.rootPath
  const files = root.files
  useEffect(() => {
    let current = true
    const parent = dirname(rootPath)
    if (!parent || parent === rootPath) {
      return
    }
    void readRuntimeDirectory(files, parent)
      .then(async (entries) => {
        const siblings = entries
          .filter((entry) => entry.isDirectory && entry.name !== basename(rootPath))
          .slice(0, MAX_SIBLINGS)
          .map((entry) => joinPath(joinPath(parent, entry.name), '.git'))
        const found = await runtimePathsExist(files, siblings)
        if (current) {
          setCount(found.filter((result) => 'exists' in result && result.exists).length)
        }
      })
      // The parent may sit outside what this host lets Orca read; the hint is then left out.
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [files, rootPath])
  return count
}

/** 3.3b Repository (single-repo): the root repo's branch, remote and roles; no repos are added here. */
export function RepositorySection({
  value,
  onEdit,
  context
}: WorkspaceSetupSectionProps<WorkspaceSetupDraftRepo[]>): React.JSX.Element {
  const t = useTranslate()
  const siblings = useSiblingRepoCount(context.root)
  const repo = value.find((row) => row.path === WORKSPACE_ROOT_REPO_PATH) ?? null
  const git = context.facts?.git
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.repository)
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.repo.lead',
          'This folder is a single Git repository, so it is the whole workspace. Its roles tell agents what to do here.'
        )}
      </p>
      <div className="flex flex-col gap-3 rounded-lg border border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{t('workflow.setup.repo.gitBadge', 'Git')}</Badge>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{context.root.name}</span>
          <span className="font-mono text-xs text-muted-foreground">
            {git?.branch ?? t('workflow.setup.repo.noBranch', 'no branch')}
          </span>
        </div>
        <p className="font-mono text-xs wrap-anywhere text-muted-foreground">
          {git?.remoteUrl ??
            t('workflow.setup.repo.noRemote', 'No remote: this history exists only on this disk.')}
        </p>
        {repo ? (
          <RepoRoleChips
            repoLabel={context.root.name}
            roles={repo.roles}
            catalog={workspaceRoleCatalog(context.draft)}
            onChange={(roles) => onEdit({ kind: 'repo', path: repo.path, patch: { roles } })}
          />
        ) : null}
      </div>
      {problems.length > 0 ? (
        <ul className="text-xs text-destructive">
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
      {siblings > 0 ? (
        <p className="text-xs text-muted-foreground">
          {t(
            'workflow.setup.repo.siblings',
            '{{count}} other repositories sit next to this one. To work across them, add the parent folder as a multi-repo workspace with +.',
            { count: siblings }
          )}
        </p>
      ) : null}
    </div>
  )
}
