import {
  REPOSITORIES_HEADING,
  repositoryLineParts
} from '../../../../../../shared/workspace-kit/workspace-instructions-body'
import {
  includedDraftRepos,
  workspaceConfigFromDraft,
  type WorkspaceSetupDraft
} from '../../../../../../shared/workflow/workspace-setup-draft'

export type RepositoryPreviewLine = {
  path: string
  prefix: string
  what: string
  /** The sub-bullets as written (`  - …`). */
  details: string[]
  /** The member typed the description: the agent never overwrites it. */
  yours: boolean
}

/** The `## Repositories` section of `.workspace/instructions.md` as Apply will write it, line by line. */
export function repositoryPreviewLines(draft: WorkspaceSetupDraft): RepositoryPreviewLine[] {
  const rows = includedDraftRepos(draft)
  return workspaceConfigFromDraft(draft).repos.map((repo, index) => {
    const row = rows[index]
    const parts = repositoryLineParts(repo, row?.hasAgentsMd === true)
    return {
      path: repo.path,
      ...parts,
      yours: row !== undefined && parts.what !== '' && (row.memberEdits ?? []).includes('what')
    }
  })
}

export function repositoryPreviewSource(lines: readonly RepositoryPreviewLine[]): string {
  const bullets = lines.flatMap((line) => [
    `${line.prefix}${line.what ? `: ${line.what}` : ''}`,
    ...line.details
  ])
  return [REPOSITORIES_HEADING, '', ...(bullets.length > 0 ? bullets : ['- None yet.'])].join('\n')
}

/** Included repositories with no description: the pane offers to ask the agent for them. */
export function undescribedRepositoryCount(lines: readonly RepositoryPreviewLine[]): number {
  return lines.filter((line) => line.what === '').length
}
