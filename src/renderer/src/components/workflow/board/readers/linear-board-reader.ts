import type { LinearIssue } from '../../../../../../shared/linear/issue-types'
import { LINEAR_ISSUE_LIST_MAX } from '../../../../../../shared/linear/issue-read-limits'
import type {
  WorkspaceBoardItem,
  WorkspaceBoardStatusCategory
} from '../../../../../../shared/work-source/workspace-board-item'
import {
  BOARD_PAGE_SIZE,
  BoardReadError,
  boardErrorOf,
  type BoardScopeFactory
} from '../board-read-types'

const CATEGORIES: Record<string, WorkspaceBoardStatusCategory> = {
  triage: 'todo',
  backlog: 'todo',
  unstarted: 'todo',
  started: 'in-progress',
  completed: 'done',
  canceled: 'done'
}

export function mapLinearIssues(
  issues: readonly LinearIssue[],
  viewerName: string | null
): WorkspaceBoardItem[] {
  const parentOf = new Map<string, LinearIssue>()
  for (const issue of issues) {
    for (const child of issue.subIssues ?? []) {
      parentOf.set(child.id, issue)
    }
  }
  return issues.map((issue) => {
    const parent = parentOf.get(issue.id)
    const hasChildren = (issue.subIssues?.length ?? 0) > 0
    return {
      provider: 'linear',
      key: issue.identifier,
      displayId: issue.identifier,
      title: issue.title,
      url: issue.url,
      type: issue.labels.some((label) => label.toLowerCase() === 'bug')
        ? 'bug'
        : hasChildren
          ? 'feature'
          : parent
            ? 'story'
            : 'other',
      status: { name: issue.state.name, category: CATEGORIES[issue.state.type] ?? 'todo' },
      parent: parent ? { key: parent.identifier, title: parent.title } : null,
      assignee: issue.assignee
        ? {
            login: issue.assignee.displayName,
            name: issue.assignee.displayName,
            mine: viewerName !== null && issue.assignee.displayName === viewerName
          }
        : null,
      repository: null,
      group: issue.team.name,
      updatedAt: issue.updatedAt,
      scopes: []
    }
  })
}

/** Linear's list takes no team or project filter, so the workspace's issues are read once and cut to the scope. */
export const linearBoardReader: BoardScopeFactory = (ctx, scope) => {
  let rows: WorkspaceBoardItem[] | null = null
  return {
    async read(offset) {
      try {
        if (offset === 0 || rows === null) {
          const [result, viewer] = await Promise.all([
            window.api.linear.listIssues({
              filter: 'all',
              limit: LINEAR_ISSUE_LIST_MAX,
              workspaceId: ctx.accountId
            }),
            window.api.linear
              .testConnection({ workspaceId: ctx.accountId })
              .then((tested) => (tested.ok ? tested.viewer.displayName : null))
              .catch(() => null)
          ])
          const failed = result.errors?.[0]
          if (failed && result.items.length === 0) {
            throw new BoardReadError(failed.type === 'auth' ? 'expired' : 'failed', failed.message)
          }
          const inScope = result.items.filter(
            (issue) =>
              (!scope.team || issue.team.key === scope.team || issue.team.name === scope.team) &&
              (!scope.project || issue.project?.name === scope.project)
          )
          rows = mapLinearIssues(inScope, viewer)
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
