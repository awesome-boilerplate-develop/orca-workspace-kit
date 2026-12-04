import type { WorkspaceSetupSectionContext } from '../sections/setup-section-props'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkSourceContext } from './work-source-provider'

/** What an adapter needs of this workspace: the registered root repo and the remotes of its repositories. */
export function workSourceContextOf(context: WorkspaceSetupSectionContext): WorkSourceContext {
  const remotes = [
    ...includedDraftRepos(context.draft).flatMap((repo) =>
      repo.remoteUrl ? [repo.remoteUrl] : []
    ),
    ...(context.facts?.git.remoteUrl ? [context.facts.git.remoteUrl] : [])
  ]
  return {
    repoPath: context.root.repo.path,
    repoId: context.root.repo.id,
    remotes: [...new Set(remotes)]
  }
}
