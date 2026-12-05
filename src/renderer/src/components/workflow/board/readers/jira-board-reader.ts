import type { JiraIssue } from '../../../../../../shared/jira/jira-types'
import type {
  WorkspaceBoardItem,
  WorkspaceBoardItemType,
  WorkspaceBoardStatusCategory
} from '../../../../../../shared/work-source/workspace-board-item'
import { BOARD_PAGE_SIZE, boardErrorOf, type BoardScopeFactory } from '../board-read-types'

const FILTER_PREFIX = 'Filter: '
const MAX_READ = 500

const CATEGORIES: Record<string, WorkspaceBoardStatusCategory> = {
  new: 'todo',
  indeterminate: 'in-progress',
  done: 'done'
}

function typeOf(issue: JiraIssue): WorkspaceBoardItemType {
  const name = issue.issueType.name.toLowerCase()
  if (name === 'epic') {
    return 'feature'
  }
  if (name === 'bug') {
    return 'bug'
  }
  if (name === 'story') {
    return 'story'
  }
  return name === 'task' || issue.issueType.subtask ? 'task' : 'other'
}

export function mapJiraIssue(issue: JiraIssue, viewerAccountId: string | null): WorkspaceBoardItem {
  return {
    provider: 'jira',
    key: issue.key,
    displayId: issue.key,
    title: issue.title,
    url: issue.url,
    type: typeOf(issue),
    status: {
      name: issue.status.name,
      category: CATEGORIES[issue.status.categoryKey] ?? 'todo'
    },
    parent: issue.parent ? { key: issue.parent.key, title: issue.parent.title } : null,
    assignee: issue.assignee
      ? {
          login: issue.assignee.email ?? issue.assignee.displayName,
          name: issue.assignee.displayName,
          mine: viewerAccountId !== null && issue.assignee.accountId === viewerAccountId
        }
      : null,
    repository: null,
    group: issue.project.key,
    updatedAt: issue.updatedAt,
    scopes: []
  }
}

const quote = (value: string): string => `"${value.replace(/["\\]/g, '')}"`

export function jiraScopeQuery(scope: { project?: string; board?: string }): string {
  const parts: string[] = []
  if (scope.project) {
    parts.push(`project = ${quote(scope.project)}`)
  }
  const filter = scope.board?.startsWith(FILTER_PREFIX)
    ? scope.board.slice(FILTER_PREFIX.length)
    : null
  if (filter) {
    parts.push(`filter = ${quote(filter)}`)
  }
  const where = parts.join(' AND ')
  // A saved filter may carry its own ORDER BY, which cannot be followed by another.
  return filter ? where : `${where} ORDER BY updated DESC`
}

export const jiraBoardReader: BoardScopeFactory = (ctx, scope) => {
  let viewer: Promise<string | null> | null = null
  return {
    async read(offset) {
      try {
        viewer ??= window.api.jira
          .testConnection({ siteId: ctx.accountId })
          .then((result) => (result.ok ? result.viewer.accountId : null))
          .catch(() => null)
        const [issues, viewerAccountId] = await Promise.all([
          window.api.jira.searchIssues({
            jql: jiraScopeQuery(scope),
            limit: Math.min(offset + BOARD_PAGE_SIZE + 1, MAX_READ),
            siteId: ctx.accountId
          }),
          viewer
        ])
        const page = issues.slice(offset, offset + BOARD_PAGE_SIZE)
        return {
          items: page.map((issue) => mapJiraIssue(issue, viewerAccountId)),
          nextOffset: issues.length > offset + BOARD_PAGE_SIZE ? offset + BOARD_PAGE_SIZE : null
        }
      } catch (error) {
        throw boardErrorOf(error)
      }
    }
  }
}
