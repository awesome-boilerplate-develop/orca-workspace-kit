import type { GitHubProjectRow } from '../../../../../../shared/github/projects/project-types'
import type { GitHubWorkItem } from '../../../../../../shared/github/work-items/work-item-types'
import type {
  WorkspaceBoardItem,
  WorkspaceBoardItemType
} from '../../../../../../shared/work-source/workspace-board-item'
import { statusCategoryOfName } from '../board-status-category'
import {
  BOARD_PAGE_SIZE,
  BoardReadError,
  boardErrorOf,
  type BoardReadContext,
  type BoardScopeFactory,
  type BoardScopeReader
} from '../board-read-types'

const ISSUE_URL = /([^/]+\/[^/]+)\/issues\/(\d+)/

function hostOf(ctx: BoardReadContext): string {
  try {
    return new URL(ctx.connection.url ?? '').host || 'github.com'
  } catch {
    return 'github.com'
  }
}

const apiHost = (host: string): string | undefined => (host === 'github.com' ? undefined : host)

const TYPE_WORDS: readonly (readonly [WorkspaceBoardItemType, readonly string[]])[] = [
  ['feature', ['feature', 'epic']],
  ['bug', ['bug', 'defect']],
  ['story', ['story', 'user story', 'enhancement']],
  ['task', ['task', 'chore']]
]

function typeOf(
  issueType: string | null | undefined,
  labels: readonly string[]
): WorkspaceBoardItemType {
  const words = [issueType ?? '', ...labels].map((word) => word.toLowerCase())
  return (
    TYPE_WORDS.find(([, matches]) => words.some((word) => matches.includes(word)))?.[0] ?? 'other'
  )
}

function viewerIs(ctx: BoardReadContext, login: string): boolean {
  return login.toLowerCase() === (ctx.connection.account ?? '').toLowerCase()
}

export function mapGitHubProjectRow(
  ctx: BoardReadContext,
  row: GitHubProjectRow,
  statusFieldId: string | null
): WorkspaceBoardItem | null {
  const { content } = row
  if (row.itemType !== 'ISSUE' || content.number === null || !content.repository) {
    return null
  }
  const value = statusFieldId ? row.fieldValuesByFieldId[statusFieldId] : undefined
  const statusName =
    value?.kind === 'single-select'
      ? value.name
      : content.state?.toLowerCase() === 'closed'
        ? 'Closed'
        : 'Open'
  const parent = content.parentIssue
  const parentRepo = parent?.url.match(ISSUE_URL)?.[1]
  const assignee = content.assignees[0]
  return {
    provider: 'github',
    key: `${content.repository}#${content.number}`,
    displayId: `#${content.number}`,
    title: content.title,
    url: content.url ?? '',
    type: typeOf(
      content.issueType?.name,
      content.labels.map((label) => label.name)
    ),
    status: { name: statusName, category: statusCategoryOfName(statusName) },
    parent:
      parent && parentRepo ? { key: `${parentRepo}#${parent.number}`, title: parent.title } : null,
    assignee: assignee
      ? { login: assignee.login, name: assignee.name, mine: viewerIs(ctx, assignee.login) }
      : null,
    repository: content.repository,
    group: null,
    updatedAt: row.updatedAt,
    scopes: []
  }
}

function projectReader(ctx: BoardReadContext, owner: string, title: string): BoardScopeReader {
  const host = hostOf(ctx)
  let rows: WorkspaceBoardItem[] | null = null
  const load = async (): Promise<WorkspaceBoardItem[]> => {
    const listed = await window.api.gh.listAccessibleProjects({ host: apiHost(host) })
    if (!listed.ok) {
      throw new BoardReadError(
        listed.error.type === 'auth_required' || listed.error.type === 'scope_missing'
          ? 'expired'
          : 'failed',
        listed.error.message
      )
    }
    const project = listed.projects.find(
      (candidate) =>
        candidate.owner.toLowerCase() === owner.toLowerCase() && candidate.title === title
    )
    if (!project) {
      throw new BoardReadError('failed', `GitHub Project "${owner}/${title}" was not found.`)
    }
    // An empty query clears the saved view's filter, so Done items are read too.
    const table = await window.api.gh.getProjectViewTable({
      owner: project.owner,
      ownerType: project.ownerType,
      projectNumber: project.number,
      host: apiHost(host),
      queryOverride: ''
    })
    if (!table.ok) {
      throw new BoardReadError(
        table.error.type === 'auth_required' || table.error.type === 'scope_missing'
          ? 'expired'
          : 'failed',
        table.error.message
      )
    }
    const statusField = table.data.selectedView.fields.find(
      (field) => field.kind === 'single-select' && field.name.toLowerCase() === 'status'
    )
    return table.data.rows.flatMap((row) => {
      const item = mapGitHubProjectRow(ctx, row, statusField?.id ?? null)
      return item ? [item] : []
    })
  }
  return {
    async read(offset) {
      try {
        if (offset === 0 || rows === null) {
          rows = await load()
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

function issueOf(
  ctx: BoardReadContext,
  item: Omit<GitHubWorkItem, 'repoId'>,
  repo: string
): WorkspaceBoardItem {
  const assignee = item.assignees?.[0]
  const closed = item.state === 'closed'
  return {
    provider: 'github',
    key: `${repo}#${item.number}`,
    displayId: `#${item.number}`,
    title: item.title,
    url: item.url,
    type: typeOf(null, item.labels),
    status: closed ? { name: 'Closed', category: 'done' } : { name: 'Open', category: 'todo' },
    parent: null,
    assignee: assignee
      ? { login: assignee.login, name: assignee.name, mine: viewerIs(ctx, assignee.login) }
      : null,
    repository: repo,
    group: null,
    updatedAt: item.updatedAt,
    scopes: []
  }
}

/** The scope's repository must be one of the workspace's own: the issue client reads through a registered checkout. */
async function registeredRepoFor(
  ctx: BoardReadContext,
  slug: string
): Promise<{ id: string; path: string }> {
  for (const repo of ctx.repos) {
    const found = await window.api.gh
      .repoSlug({ repoPath: repo.path, repoId: repo.id })
      .catch(() => null)
    if (found && `${found.owner}/${found.repo}`.toLowerCase() === slug.toLowerCase()) {
      return repo
    }
  }
  throw new BoardReadError('failed', `${slug} is not one of this workspace's repositories.`)
}

function issuesReader(ctx: BoardReadContext, slug: string): BoardScopeReader {
  return {
    async read(offset) {
      try {
        const repo = await registeredRepoFor(ctx, slug)
        const page = Math.floor(offset / BOARD_PAGE_SIZE) + 1
        const result = await window.api.gh.listWorkItems({
          repoPath: repo.path,
          repoId: repo.id,
          limit: BOARD_PAGE_SIZE,
          page,
          query: 'is:issue',
          noCache: offset === 0
        })
        const failed = result.errors?.issues
        if (failed && result.items.length === 0) {
          throw new BoardReadError(
            failed.type === 'permission_denied' ? 'expired' : 'failed',
            failed.message
          )
        }
        const items = result.items
          .filter((item) => item.type === 'issue')
          .map((item) => issueOf(ctx, item, slug))
        return {
          items,
          nextOffset: result.items.length >= BOARD_PAGE_SIZE ? offset + BOARD_PAGE_SIZE : null
        }
      } catch (error) {
        throw boardErrorOf(error)
      }
    }
  }
}

export const githubBoardReader: BoardScopeFactory = (ctx, scope) => {
  const slug = scope.project ?? ''
  if (scope.board) {
    const [owner, ...rest] = scope.board.split('/')
    return projectReader(ctx, owner, rest.join('/'))
  }
  return issuesReader(ctx, slug)
}
