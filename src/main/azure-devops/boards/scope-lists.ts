import type {
  AzureDevOpsBoardLevel,
  AzureDevOpsProject,
  AzureDevOpsTeam
} from '../../../shared/work-source/azure-devops-boards-types'
import type { AccountRequester } from './boards-request'

const PAGE_SIZE = 200
const MAX_PAGES = 25

type Listed<T> = { value?: T[] }

async function pagedList<T>(
  request: AccountRequester,
  path: string,
  extra: Record<string, string | number> = {}
): Promise<T[]> {
  const all: T[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await request<Listed<T>>(path, {
      searchParams: { ...extra, $top: PAGE_SIZE, $skip: page * PAGE_SIZE }
    })
    const items = result.value ?? []
    all.push(...items)
    if (items.length < PAGE_SIZE) {
      break
    }
  }
  return all
}

const byName = (a: { name: string }, b: { name: string }): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })

export async function listAzureDevOpsProjectsWith(
  request: AccountRequester
): Promise<AzureDevOpsProject[]> {
  const projects = await pagedList<{ id: string; name: string }>(request, '/_apis/projects')
  return projects.map(({ id, name }) => ({ id, name })).sort(byName)
}

export async function listAzureDevOpsTeamsWith(
  request: AccountRequester,
  project: string
): Promise<AzureDevOpsTeam[]> {
  const path = `/_apis/projects/${encodeURIComponent(project)}/teams`
  const [teams, mine] = await Promise.all([
    pagedList<{ id: string; name: string }>(request, path),
    // Membership only orders the list; an old Server may reject it.
    pagedList<{ id: string }>(request, path, { $mine: 'true' }).catch(() => [])
  ])
  const memberIds = new Set(mine.map((team) => team.id))
  return teams
    .map(({ id, name }) => ({ id, name, isMember: memberIds.has(id) }))
    .sort((a, b) => Number(b.isMember) - Number(a.isMember) || byName(a, b))
}

type BacklogLevelPayload = {
  id: string
  name: string
  rank?: number
  type?: string
  isHidden?: boolean
  workItemTypes?: { name: string }[]
}

export async function listAzureDevOpsBoardLevelsWith(
  request: AccountRequester,
  project: string,
  team: string
): Promise<AzureDevOpsBoardLevel[]> {
  const result = await request<Listed<BacklogLevelPayload>>(
    `/${encodeURIComponent(project)}/${encodeURIComponent(team)}/_apis/work/backlogs`
  )
  return (result.value ?? [])
    .filter(
      (level) => !level.isHidden && (level.type === 'requirement' || level.type === 'portfolio')
    )
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((level) => ({
      id: level.id,
      name: level.name,
      kind: level.type === 'requirement' ? 'requirement' : 'portfolio',
      workItemTypes: (level.workItemTypes ?? []).map((type) => type.name),
      isDefault: level.type === 'requirement'
    }))
}
