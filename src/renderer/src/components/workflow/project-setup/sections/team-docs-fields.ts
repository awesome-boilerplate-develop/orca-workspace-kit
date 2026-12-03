// 3.6 team docs: field errors from the shared draft checks and the absolute-path test of the folder field.
import { isWindowsAbsolutePathLike } from '../../../../../../shared/file-access/cross-platform-path'
import {
  repoDocsField,
  TEAM_DOCS_FIELD
} from '../../../../../../shared/workflow/workspace-setup-draft-checks'
import type { WorkspaceSetupSectionContext } from './setup-section-props'
import { fieldProblem } from './setup-section-props'

const TEAM_DOCS_FIELDS = ['repo', 'url', 'branch', 'path', 'folder'] as const
export type TeamDocsField = (typeof TEAM_DOCS_FIELDS)[number]

export type TeamDocsFieldErrors = Partial<Record<TeamDocsField, string>>

export function isAbsoluteFolderInput(value: string): boolean {
  return value.startsWith('/') || isWindowsAbsolutePathLike(value)
}

/**
 * The shared draft checks' problems of one docs entry (`docs.team.<field>`, or a repository's
 * `docs.repos.<path>.<field>`), by field, once errors are shown.
 */
export function teamDocsFieldErrors(
  context: Pick<WorkspaceSetupSectionContext, 'problems' | 'showErrors'>,
  repoPath: string | null = null
): TeamDocsFieldErrors {
  const prefix = repoPath === null ? TEAM_DOCS_FIELD : repoDocsField(repoPath)
  const errors: TeamDocsFieldErrors = {}
  for (const field of TEAM_DOCS_FIELDS) {
    const message = fieldProblem(context, `${prefix}.${field}`)
    if (message) {
      errors[field] = message
    }
  }
  return errors
}
