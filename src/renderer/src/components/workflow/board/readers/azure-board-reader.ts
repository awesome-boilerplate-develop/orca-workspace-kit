import type { AzureDevOpsWorkItem } from '../../../../../../shared/work-source/azure-devops-boards-types'
import type {
  WorkspaceBoardItem,
  WorkspaceBoardItemType,
  WorkspaceBoardStatusCategory
} from '../../../../../../shared/work-source/workspace-board-item'
import { statusCategoryOfName } from '../board-status-category'
import { azureScopeOf } from '../../project-setup/work-source/providers/azure-work-source'
import {
  BOARD_PAGE_SIZE,
  BoardReadError,
  boardErrorOf,
  type BoardReadContext,
  type BoardScopeFactory
} from '../board-read-types'

const CATEGORIES: Record<string, WorkspaceBoardStatusCategory> = {
  Proposed: 'todo',
  InProgress: 'in-progress',
  Resolved: 'in-progress',
  Completed: 'done',
  Removed: 'done'
}

function typeOf(type: string): WorkspaceBoardItemType {
  const name = type.toLowerCase()
  if (name === 'feature' || name === 'epic') {
    return 'feature'
  }
  if (name === 'bug' || name === 'issue') {
    return name === 'bug' ? 'bug' : 'task'
  }
  if (name === 'task') {
    return 'task'
  }
  return name.includes('story') || name.includes('backlog item') || name === 'requirement'
    ? 'story'
    : 'other'
}

function isViewer(
  ctx: BoardReadContext,
  assignee: NonNullable<AzureDevOpsWorkItem['assignee']>
): boolean {
  const me = (ctx.connection.account ?? '').toLowerCase()
  return (
    me !== '' && [assignee.email, assignee.displayName].some((value) => value?.toLowerCase() === me)
  )
}

export function mapAzureWorkItem(
  ctx: BoardReadContext,
  item: AzureDevOpsWorkItem
): WorkspaceBoardItem {
  const category = item.stateCategory
    ? (CATEGORIES[item.stateCategory] ?? statusCategoryOfName(item.state))
    : statusCategoryOfName(item.state)
  return {
    provider: 'azure-devops',
    key: String(item.id),
    displayId: `#${item.id}`,
    title: item.title,
    url: item.url,
    type: typeOf(item.type),
    status: { name: item.state, category },
    parent:
      item.parentId !== null && item.parentTitle
        ? { key: String(item.parentId), title: item.parentTitle }
        : null,
    assignee: item.assignee
      ? {
          login: item.assignee.email ?? item.assignee.displayName,
          name: item.assignee.displayName,
          mine: isViewer(ctx, item.assignee)
        }
      : null,
    repository: null,
    group: item.areaPath || null,
    updatedAt: item.changedDate || null,
    scopes: []
  }
}

export const azureBoardReader: BoardScopeFactory = (ctx, scope) => ({
  async read(offset) {
    try {
      const resolved = await azureScopeOf(ctx.accountId, scope)
      if (!resolved) {
        throw new BoardReadError('failed', 'This scope has no project.')
      }
      const result = await window.api.azureDevOpsBoards.readWorkItems({
        accountId: ctx.accountId,
        scopes: [resolved],
        offset,
        limit: BOARD_PAGE_SIZE
      })
      if (!result.ok) {
        throw new BoardReadError(
          result.reason === 'unauthorized' ||
            result.reason === 'forbidden' ||
            result.reason === 'pat-required' ||
            result.reason === 'pat-unreadable' ||
            result.reason === 'az-not-signed-in' ||
            result.reason === 'account-not-found'
            ? 'expired'
            : 'failed',
          result.message
        )
      }
      return {
        items: result.page.items.map((item) => mapAzureWorkItem(ctx, item)),
        nextOffset: result.page.nextOffset
      }
    } catch (error) {
      throw boardErrorOf(error)
    }
  }
})
