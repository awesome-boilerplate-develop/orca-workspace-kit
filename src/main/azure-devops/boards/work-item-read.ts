import { isRecord } from '../../../shared/agent-status/child-work/agent-status-child-work-value-guards'
import type {
  AzureDevOpsBoardLevel,
  AzureDevOpsScope,
  AzureDevOpsWorkItem,
  AzureDevOpsWorkItemCount,
  AzureDevOpsWorkItemPage
} from '../../../shared/work-source/azure-devops-boards-types'
import type { AccountRequester } from './boards-request'
import { AzureDevOpsFailureError } from './boards-failure'
import { listAzureDevOpsBoardLevelsWith } from './scope-lists'

export const WORK_ITEM_PAGE_MAX = 200
export const WIQL_RESULT_LIMIT = 19_999
export const WORK_ITEM_PAGE_DEFAULT = 50

const FIELDS = [
  'System.Id',
  'System.Title',
  'System.WorkItemType',
  'System.State',
  'System.AssignedTo',
  'System.Parent',
  'System.AreaPath',
  'System.IterationPath',
  'System.TeamProject',
  'System.ChangedDate'
]

const quote = (value: string): string => `'${value.replaceAll("'", "''")}'`

type TeamFieldValues = {
  defaultValue?: string
  values?: { value: string; includeChildren?: boolean }[]
}

async function areaClause(
  request: AccountRequester,
  project: string,
  team: string
): Promise<string> {
  const settings = await request<TeamFieldValues>(
    `/${encodeURIComponent(project)}/${encodeURIComponent(team)}/_apis/work/teamsettings/teamfieldvalues`
  )
  const values = settings.values?.length
    ? settings.values
    : settings.defaultValue
      ? [{ value: settings.defaultValue, includeChildren: true }]
      : []
  if (values.length === 0) {
    throw new AzureDevOpsFailureError('not-found', 'This team has no area paths.')
  }
  const parts = values.map(({ value, includeChildren }) =>
    includeChildren
      ? `[System.AreaPath] UNDER ${quote(value)}`
      : `[System.AreaPath] = ${quote(value)}`
  )
  return `(${parts.join(' OR ')})`
}

async function boardLevel(
  request: AccountRequester,
  scope: AzureDevOpsScope
): Promise<AzureDevOpsBoardLevel> {
  const levels = await listAzureDevOpsBoardLevelsWith(request, scope.project, scope.team ?? '')
  const level = levels.find((candidate) => candidate.id === scope.boardId)
  if (!level || level.workItemTypes.length === 0) {
    throw new AzureDevOpsFailureError('not-found', 'That board level no longer exists.')
  }
  return level
}

async function scopeCondition(request: AccountRequester, scope: AzureDevOpsScope): Promise<string> {
  const conditions = [`[System.TeamProject] = ${quote(scope.project)}`]
  if (scope.team) {
    conditions.push(await areaClause(request, scope.project, scope.team))
    if (scope.boardId) {
      const level = await boardLevel(request, scope)
      conditions.push(`[System.WorkItemType] IN (${level.workItemTypes.map(quote).join(', ')})`)
    }
  }
  return `(${conditions.join(' AND ')})`
}

async function queryIds(request: AccountRequester, conditions: string[]): Promise<number[]> {
  const result = await request<{ workItems?: { id: number }[] }>('/_apis/wit/wiql', {
    method: 'POST',
    // Without $top an over-limit result is an error; the service rejects $top at the 20,000 cap itself.
    searchParams: { $top: WIQL_RESULT_LIMIT },
    body: {
      query: `SELECT [System.Id] FROM WorkItems WHERE ${conditions.join(' OR ')} ORDER BY [System.ChangedDate] DESC`
    }
  })
  return (result.workItems ?? []).map((item) => item.id)
}

async function idsForScopes(
  request: AccountRequester,
  scopes: AzureDevOpsScope[]
): Promise<number[]> {
  const conditions = await Promise.all(scopes.map((scope) => scopeCondition(request, scope)))
  return queryIds(request, conditions)
}

function readAssignee(value: unknown): AzureDevOpsWorkItem['assignee'] {
  if (typeof value === 'string' && value) {
    // Older servers send "Name <email>".
    const match = value.match(/^(.*?)\s*<([^>]*)>$/)
    return { displayName: match ? match[1] : value, email: match ? match[2] || null : null }
  }
  if (isRecord(value) && typeof value.displayName === 'string' && value.displayName) {
    return {
      displayName: value.displayName,
      email: typeof value.uniqueName === 'string' ? value.uniqueName : null
    }
  }
  return null
}

type WorkItemPayload = { id: number; fields?: Record<string, unknown> }

function mapWorkItem(baseUrl: string, payload: WorkItemPayload): AzureDevOpsWorkItem {
  const fields = payload.fields ?? {}
  const text = (name: string): string => {
    const value = fields[name]
    return typeof value === 'string' ? value : ''
  }
  const project = text('System.TeamProject')
  const parent = fields['System.Parent']
  return {
    id: payload.id,
    title: text('System.Title'),
    type: text('System.WorkItemType'),
    state: text('System.State'),
    assignee: readAssignee(fields['System.AssignedTo']),
    parentId: typeof parent === 'number' ? parent : null,
    areaPath: text('System.AreaPath'),
    iterationPath: text('System.IterationPath'),
    project,
    url: `${baseUrl}/${encodeURIComponent(project)}/_workitems/edit/${payload.id}`,
    changedDate: text('System.ChangedDate')
  }
}

export async function readAzureDevOpsWorkItems(
  request: AccountRequester,
  baseUrl: string,
  scopes: AzureDevOpsScope[],
  offset: number,
  limit: number
): Promise<AzureDevOpsWorkItemPage> {
  const ids = await idsForScopes(request, scopes)
  const pageIds = ids.slice(offset, offset + limit)
  if (pageIds.length === 0) {
    return {
      items: [],
      total: ids.length,
      capped: ids.length >= WIQL_RESULT_LIMIT,
      nextOffset: null
    }
  }
  const result = await request<{ value?: (WorkItemPayload | null)[] }>('/_apis/wit/workitems', {
    searchParams: { ids: pageIds.join(','), fields: FIELDS.join(',') }
  })
  const byId = new Map(
    (result.value ?? [])
      .filter((item): item is WorkItemPayload => item !== null)
      .map((item) => [item.id, item])
  )
  const items = pageIds.flatMap((id) => {
    const payload = byId.get(id)
    return payload ? [mapWorkItem(baseUrl, payload)] : []
  })
  const next = offset + pageIds.length
  return {
    items,
    total: ids.length,
    capped: ids.length >= WIQL_RESULT_LIMIT,
    nextOffset: next < ids.length ? next : null
  }
}

export async function countAzureDevOpsWorkItems(
  request: AccountRequester,
  scopes: AzureDevOpsScope[]
): Promise<AzureDevOpsWorkItemCount> {
  const perScopeIds: number[][] = []
  for (const scope of scopes) {
    perScopeIds.push(await idsForScopes(request, [scope]))
  }
  return {
    total: new Set(perScopeIds.flat()).size,
    perScope: perScopeIds.map((ids) => ids.length),
    capped: perScopeIds.some((ids) => ids.length >= WIQL_RESULT_LIMIT)
  }
}
