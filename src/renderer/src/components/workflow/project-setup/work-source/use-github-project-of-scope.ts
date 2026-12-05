import { useEffect, useState } from 'react'
import type { GitHubProjectSummary } from '../../../../../../shared/github/projects/project-types'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import { githubProjectOfScope, listGitHubProjects } from './github-project-lookup'

/** The Project a saved GitHub scope names, looked up once per scope; null while loading or when not readable. */
export function useGitHubProjectOfScope(
  host: string,
  scope: WorkSourceScope | undefined
): { project: GitHubProjectSummary | null; loading: boolean } {
  const key = `${host}|${scope?.project ?? ''}|${scope?.board ?? ''}`
  const [found, setFound] = useState<{ key: string; project: GitHubProjectSummary | null } | null>(
    null
  )
  useEffect(() => {
    let stale = false
    void listGitHubProjects(host).then((listing) => {
      if (!stale) {
        setFound({
          key,
          project: listing.ok ? githubProjectOfScope(listing.projects, scope) : null
        })
      }
    })
    return () => {
      stale = true
    }
    // The scope's text is the key; the object is a new one per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, key])
  return found?.key === key
    ? { project: found.project, loading: false }
    : { project: null, loading: true }
}
