// 3.6 team docs entries of a draft: the whole workspace's, then each included repository's (multi-repo).
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import { isTeamDocsEmpty } from '../workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import { includedDraftRepos } from './workspace-setup-draft'

/** The `docs.team` field prefix of the whole-workspace docs; a repository's docs use {@link repoDocsField}. */
export const TEAM_DOCS_FIELD = 'docs.team'
export const repoDocsField = (path: string): string => `docs.repos.${path}`

/** Every team docs entry of the draft with the problem-field prefix it reports under; blank forms are no entry. */
export function draftTeamDocsEntries(
  draft: WorkspaceSetupDraft
): { field: string; docs: WorkspaceTeamDocs; repoPath: string | null }[] {
  const whole = draft.docs.team
  return [
    ...(whole && !isTeamDocsEmpty(whole)
      ? [{ field: TEAM_DOCS_FIELD, docs: whole, repoPath: null }]
      : []),
    ...(draft.kind === 'multi-repo'
      ? includedDraftRepos(draft).flatMap((repo) =>
          repo.docs && !isTeamDocsEmpty(repo.docs)
            ? [{ field: repoDocsField(repo.path), docs: repo.docs, repoPath: repo.path }]
            : []
        )
      : [])
  ]
}
