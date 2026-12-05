import type { GitHubProjectRow } from '../../../../../../shared/github/projects/project-types'
import { githubProjectRefOf } from '../../../../../../shared/workflow/workspace-setup-work-source-github'
import type { GitHubProjectRef } from '../../../../../../shared/workflow/workspace-setup-work-source-github'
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

function projectReader(
  ctx: BoardReadContext,
  ref: Exclude<GitHubProjectRef, { kind: 'repository' }>
): BoardScopeReader {
  const host = hostOf(ctx)
  let rows: WorkspaceBoardItem[] | null = null
  let label: string | undefined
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
        candidate.owner.toLowerCase() === ref.owner.toLowerCase() &&
        (ref.kind === 'number' ? candidate.number === ref.number : candidate.title === ref.title)
    )
    if (!project) {
      throw new BoardReadError(
        'failed',
        `GitHub Project "${ref.owner}/${ref.kind === 'number' ? ref.number : ref.title}" was not found.`
      )
    }
    label = project.title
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
        return { items, nextOffset: next < rows.length ? next : null, label }
      } catch (error) {
        throw boardErrorOf(error)
      }
    }
  }
}

export const githubBoardReader: BoardScopeFactory = (ctx, scope) => {
  const ref = githubProjectRefOf(scope)
  if (!ref || ref.kind === 'repository') {
    return {
      async read() {
        throw new BoardReadError('failed', 'Choose a GitHub Project in Project Setup.')
      }
    }
  }
  return projectReader(ctx, ref)
}
