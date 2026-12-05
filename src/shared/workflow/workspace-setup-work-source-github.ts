// 3.7 GitHub work source: a workspace reads exactly one GitHub Project, saved as `project: <owner>/<number>`.
import type { WorkSourceScope } from '../workspace-kit/workspace-instructions-config'

export type GitHubProjectRef =
  | { kind: 'number'; owner: string; number: number }
  /** Older files: `board: <owner>/<title>`, resolved to the Project by owner and title. */
  | { kind: 'title'; owner: string; title: string }
  /** Older files: a repository only (repository issues); the member must choose a Project. */
  | { kind: 'repository' }

export function githubProjectScope(owner: string, projectNumber: number): WorkSourceScope {
  return { project: `${owner}/${projectNumber}` }
}

export function githubProjectRefOf(scope: WorkSourceScope): GitHubProjectRef | null {
  if (scope.board) {
    const [owner, ...title] = scope.board.split('/')
    return owner && title.length > 0 ? { kind: 'title', owner, title: title.join('/') } : null
  }
  const [owner, number, ...rest] = (scope.project ?? '').split('/')
  if (!owner || !number) {
    return null
  }
  return /^\d+$/.test(number) && rest.length === 0
    ? { kind: 'number', owner, number: Number(number) }
    : { kind: 'repository' }
}

/** Whether the saved GitHub scopes lack a Project the board can read. */
export function githubNeedsProject(scopes: readonly WorkSourceScope[]): boolean {
  const refs = scopes.map(githubProjectRefOf)
  return refs.length === 0 || refs.some((ref) => ref === null || ref.kind === 'repository')
}
