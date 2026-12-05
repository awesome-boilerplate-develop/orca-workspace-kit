import type { GitLabWorkItem } from '../../../../../../shared/gitlab/gitlab-types'
import type { WorkspaceBoardItem } from '../../../../../../shared/work-source/workspace-board-item'
import {
  BOARD_PAGE_SIZE,
  BoardReadError,
  boardErrorOf,
  type BoardReadContext,
  type BoardScopeFactory
} from '../board-read-types'

const READ_LIMIT = 100

function typeOf(labels: readonly string[]): WorkspaceBoardItem['type'] {
  const words = labels.map((label) => label.toLowerCase())
  if (words.includes('bug')) {
    return 'bug'
  }
  if (words.includes('feature') || words.includes('epic')) {
    return 'feature'
  }
  if (words.includes('story')) {
    return 'story'
  }
  return words.includes('task') ? 'task' : 'other'
}

export function mapGitLabIssue(issue: GitLabWorkItem, projectPath: string): WorkspaceBoardItem {
  const closed = issue.state === 'closed'
  return {
    provider: 'gitlab',
    key: `${projectPath}#${issue.number}`,
    displayId: `#${issue.number}`,
    title: issue.title,
    url: issue.url,
    type: typeOf(issue.labels),
    status: closed ? { name: 'Closed', category: 'done' } : { name: 'Open', category: 'todo' },
    parent: null,
    assignee: null,
    repository: projectPath,
    group: null,
    updatedAt: issue.updatedAt || null,
    scopes: []
  }
}

/** The workspace's checkouts that live in the scope: the project itself, or every project under a group. */
async function reposInScope(
  ctx: BoardReadContext,
  scopePath: string
): Promise<{ id: string; path: string; project: string }[]> {
  const wanted = scopePath.toLowerCase()
  const found: { id: string; path: string; project: string }[] = []
  for (const repo of ctx.repos) {
    const ref = await window.api.gl
      .projectSlug({ repoPath: repo.path, repoId: repo.id })
      .catch(() => null)
    const path = ref?.path.toLowerCase()
    if (ref && path && (path === wanted || path.startsWith(`${wanted}/`))) {
      found.push({ ...repo, project: ref.path })
    }
  }
  return found
}

export const gitlabBoardReader: BoardScopeFactory = (ctx, scope) => {
  let rows: WorkspaceBoardItem[] | null = null
  return {
    async read(offset) {
      try {
        if (offset === 0 || rows === null) {
          const repos = await reposInScope(ctx, scope.project ?? '')
          if (repos.length === 0) {
            throw new BoardReadError(
              'failed',
              `${scope.project ?? 'This scope'} has no repository in this workspace.`
            )
          }
          const reads = await Promise.all(
            repos.map(async (repo) => {
              const result = await window.api.gl.listIssues({
                repoPath: repo.path,
                repoId: repo.id,
                state: 'all',
                limit: READ_LIMIT
              })
              if (result.error && result.items.length === 0) {
                throw new BoardReadError(
                  result.error.type === 'permission_denied' ? 'expired' : 'failed',
                  result.error.message
                )
              }
              return result.items.map((issue) => mapGitLabIssue(issue, repo.project))
            })
          )
          rows = reads.flat()
        }
        const items = rows.slice(offset, offset + BOARD_PAGE_SIZE)
        const next = offset + items.length
        return { items, nextOffset: next < rows.length ? next : null }
      } catch (error) {
        throw boardErrorOf(error)
      }
    }
  }
}
