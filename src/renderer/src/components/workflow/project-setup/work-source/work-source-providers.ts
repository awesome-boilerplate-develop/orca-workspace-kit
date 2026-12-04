import type { WorkSourceProviderId } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceProvider } from './work-source-provider'
import { azureWorkSource } from './providers/azure-work-source'
import { githubWorkSource } from './providers/github-work-source'
import { gitlabWorkSource } from './providers/gitlab-work-source'
import { jiraWorkSource } from './providers/jira-work-source'
import { linearWorkSource } from './providers/linear-work-source'

/** Card order of the step. */
export const WORK_SOURCE_PROVIDER_LIST: readonly WorkSourceProvider[] = [
  azureWorkSource,
  jiraWorkSource,
  githubWorkSource,
  gitlabWorkSource,
  linearWorkSource
]

export function workSourceProvider(id: WorkSourceProviderId): WorkSourceProvider {
  const found = WORK_SOURCE_PROVIDER_LIST.find((provider) => provider.id === id)
  if (!found) {
    throw new Error(`Unknown work source provider: ${id}`)
  }
  return found
}
