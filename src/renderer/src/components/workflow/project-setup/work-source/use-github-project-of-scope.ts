import { useEffect, useState } from 'react'
import type { GitHubProjectSummary } from '../../../../../../shared/github/projects/project-types'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { githubProjectOfScope, listGitHubProjects } from './github-project-lookup'

/** The Project a saved GitHub scope names, looked up once per scope; null while loading or when not readable. */
export function useGitHubProjectOfScope(
  host: string,
  scope: WorkSourceScope | undefined
): { project: GitHubProjectSummary | null; loading: boolean } {
  // Primitives, not the scope object, so a new object per render does not reload.
  const project = scope?.project
  const board = scope?.board
  const key = `${host}|${project ?? ''}|${board ?? ''}`
  const [found, setFound] = useState<{ key: string; project: GitHubProjectSummary | null } | null>(
    null
  )
  useEffect(() => {
    let stale = false
    void listGitHubProjects(host).then((listing) => {
      if (!stale) {
        setFound({
          key,
          project: listing.ok ? githubProjectOfScope(listing.projects, { project, board }) : null
        })
      }
    })
    return () => {
      stale = true
    }
  }, [host, key, project, board])
  return found?.key === key
    ? { project: found.project, loading: false }
    : { project: null, loading: true }
}
