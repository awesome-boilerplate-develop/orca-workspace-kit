// 3.6 team docs: field errors from the shared draft checks, and the draft shape each source writes.
import { isWindowsAbsolutePathLike } from '../../../../../../shared/file-access/cross-platform-path'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupTeamDocsSource
} from '../../../../../../shared/workflow/workspace-setup-draft'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkspaceTeamDocs } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupSectionContext } from './setup-section-props'
import { fieldProblem } from './setup-section-props'

const TEAM_DOCS_FIELDS = ['repo', 'url', 'branch', 'path', 'folder'] as const
export type TeamDocsField = (typeof TEAM_DOCS_FIELDS)[number]

export type TeamDocsFieldErrors = Partial<Record<TeamDocsField, string>>

export function isAbsoluteFolderInput(value: string): boolean {
  return value.startsWith('/') || isWindowsAbsolutePathLike(value)
}

/** The shared draft checks' `docs.team.<field>` problems, by field, once errors are shown. */
export function teamDocsFieldErrors(
  context: Pick<WorkspaceSetupSectionContext, 'problems' | 'showErrors'>
): TeamDocsFieldErrors {
  const errors: TeamDocsFieldErrors = {}
  for (const field of TEAM_DOCS_FIELDS) {
    const message = fieldProblem(context, `docs.team.${field}`)
    if (message) {
      errors[field] = message
    }
  }
  return errors
}

/** The empty team docs a source starts from; a workspace repo defaults to the first listed repo. */
export function teamDocsForSource(
  source: WorkspaceSetupTeamDocsSource,
  draft: WorkspaceSetupDraft
): WorkspaceTeamDocs {
  switch (source) {
    case 'workspace-repo':
      return {
        repo:
          draft.kind === 'single-repo'
            ? WORKSPACE_ROOT_REPO_PATH
            : (draft.repos.find((repo) => repo.included)?.path ?? '')
      }
    case 'clone-url':
      return { repo: '', url: '' }
    case 'local-folder':
      return { folder: '' }
  }
}
