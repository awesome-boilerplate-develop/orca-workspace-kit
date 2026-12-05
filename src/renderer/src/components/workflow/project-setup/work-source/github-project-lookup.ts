import type { GitHubProjectSummary } from '../../../../../../shared/github/projects/project-types'
import { githubProjectRefOf } from '../../../../../../shared/workflow/workspace-setup-work-source-github'
import { parseRemoteLocation } from '../../../../../../shared/workflow/workspace-setup-work-source-remotes'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'

export type GitHubProjectListing =
  | { ok: true; projects: GitHubProjectSummary[] }
  | { ok: false; reason: 'scope-missing' | 'failed'; message: string }

export const READ_PROJECT_REFRESH_COMMAND = (host: string): string =>
  `gh auth refresh -h ${host} -s read:project`

export async function listGitHubProjects(host: string): Promise<GitHubProjectListing> {
  try {
    const result = await window.api.gh.listAccessibleProjects({
      host: host === 'github.com' ? undefined : host
    })
    if (result.ok) {
      return { ok: true, projects: result.projects }
    }
    return {
      ok: false,
      reason: result.error.type === 'scope_missing' ? 'scope-missing' : 'failed',
      message: result.error.message
    }
  } catch (error) {
    return {
      ok: false,
      reason: 'failed',
      message: error instanceof Error ? error.message : 'GitHub could not be reached.'
    }
  }
}

export const githubProjectValue = (
  project: Pick<GitHubProjectSummary, 'owner' | 'number'>
): string => `${project.owner}/${project.number}`

/** The Project a saved scope names: by owner and number, or (older files) by owner and title. */
export function githubProjectOfScope(
  projects: readonly GitHubProjectSummary[],
  scope: WorkSourceScope | undefined
): GitHubProjectSummary | null {
  const ref = scope ? githubProjectRefOf(scope) : null
  if (!ref || ref.kind === 'repository') {
    return null
  }
  return (
    projects.find(
      (project) =>
        project.owner.toLowerCase() === ref.owner.toLowerCase() &&
        (ref.kind === 'number' ? project.number === ref.number : project.title === ref.title)
    ) ?? null
  )
}

/** `owner/name` slugs of the workspace's GitHub remotes on this host. */
export function workspaceRepositorySlugs(remotes: readonly string[], host: string): Set<string> {
  const slugs = new Set<string>()
  for (const remote of remotes) {
    const location = parseRemoteLocation(remote)
    if (location?.host === host) {
      slugs.add(location.path.split('/').slice(0, 2).join('/').toLowerCase())
    }
  }
  return slugs
}

function linkedCount(project: GitHubProjectSummary, slugs: ReadonlySet<string>): number {
  return (project.linkedRepositories ?? []).filter((repo) => slugs.has(repo.toLowerCase())).length
}

export type GitHubProjectGroup = { owner: string; projects: GitHubProjectSummary[] }

/**
 * Projects linked to the workspace's repositories first (the most repositories matched, then the narrowest
 * Project), then the rest per owner: organizations, then the user.
 */
export function groupGitHubProjects(
  projects: readonly GitHubProjectSummary[],
  slugs: ReadonlySet<string>
): { linked: GitHubProjectSummary[]; owners: GitHubProjectGroup[] } {
  const linked = projects
    .filter((project) => linkedCount(project, slugs) > 0)
    .sort(
      (a, b) =>
        linkedCount(b, slugs) - linkedCount(a, slugs) ||
        (a.linkedRepositories?.length ?? 0) - (b.linkedRepositories?.length ?? 0) ||
        a.number - b.number
    )
  const byOwner = new Map<string, GitHubProjectGroup>()
  for (const project of projects) {
    if (!linked.includes(project)) {
      const group = byOwner.get(project.owner) ?? { owner: project.owner, projects: [] }
      group.projects.push(project)
      byOwner.set(project.owner, group)
    }
  }
  const rank = (group: GitHubProjectGroup): number =>
    group.projects[0]?.ownerType === 'organization' ? 0 : 1
  return { linked, owners: [...byOwner.values()].sort((a, b) => rank(a) - rank(b)) }
}
