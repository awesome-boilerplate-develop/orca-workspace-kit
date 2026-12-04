import { isRecord } from '../../../shared/agent-status/child-work/agent-status-child-work-value-guards'
import type {
  AzureDevOpsCredentialInput,
  AzureDevOpsScope
} from '../../../shared/work-source/azure-devops-boards-types'

const MAX_SCOPES = 50

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/** Reads one property of an untrusted IPC payload. */
export function payloadField(args: unknown, name: string): unknown {
  return isRecord(args) ? args[name] : undefined
}

export function normalizeAccountId(value: unknown): string | null {
  return text(value)
}

export function normalizeCredentialInput(value: unknown): AzureDevOpsCredentialInput | null {
  if (!isRecord(value)) {
    return null
  }
  const url = typeof value.url === 'string' ? value.url : null
  if (
    url === null ||
    (value.hosting !== 'services' && value.hosting !== 'server') ||
    (value.auth !== 'azure-cli' && value.auth !== 'pat') ||
    (value.pat !== undefined && typeof value.pat !== 'string')
  ) {
    return null
  }
  return { hosting: value.hosting, url, auth: value.auth, pat: value.pat }
}

export function normalizeScopes(value: unknown): AzureDevOpsScope[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_SCOPES) {
    return null
  }
  const scopes: AzureDevOpsScope[] = []
  for (const item of value) {
    if (!isRecord(item)) {
      return null
    }
    const project = text(item.project)
    const team = item.team === undefined ? undefined : text(item.team)
    const boardId = item.boardId === undefined ? undefined : text(item.boardId)
    // A board level belongs to a team, so it cannot stand alone.
    if (!project || team === null || boardId === null || (boardId && !team)) {
      return null
    }
    scopes.push({ project, ...(team ? { team } : {}), ...(boardId ? { boardId } : {}) })
  }
  return scopes
}

export function normalizeInteger(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export { text as normalizeName }
