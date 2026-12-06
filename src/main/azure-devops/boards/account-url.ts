import { isAzureDevOpsOrganizationName } from '../../../shared/git/remotes/azure-devops-organization-name'
import type {
  AzureDevOpsHosting,
  AzureDevOpsRemoteDetection
} from '../../../shared/work-source/azure-devops-boards-types'
import { isAzureDevOpsServicesHost } from '../../../shared/work-source/azure-devops-hosting-of-url'
import { parseAzureDevOpsRepoRef, type AzureDevOpsRepoRef } from '../repository-ref'

export type NormalizedAccountUrl = {
  hosting: AzureDevOpsHosting
  url: string
  organization: string | null
}

const WEB_AREA_SEGMENT = /^_/

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function servicesUrl(organization: string): NormalizedAccountUrl | null {
  if (!isAzureDevOpsOrganizationName(organization)) {
    return null
  }
  return {
    hosting: 'services',
    url: `https://dev.azure.com/${encodeURIComponent(organization)}`,
    organization
  }
}

/** Accepts an org name, dev.azure.com/<org>[/...], <org>.visualstudio.com[/...] or a Server collection URL. */
export function normalizeAzureDevOpsAccountUrl(
  input: string,
  hosting?: AzureDevOpsHosting
): NormalizedAccountUrl | null {
  const trimmed = input.trim()
  if (!trimmed) {
    return null
  }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    if (hosting === 'server') {
      return null
    }
    return servicesUrl(trimmed)
  }
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    return null
  }
  const host = url.hostname.toLowerCase()
  const segments = url.pathname.split('/').filter(Boolean).map(decodeSegment)
  if (isAzureDevOpsServicesHost(host)) {
    if (hosting === 'server') {
      return null
    }
    return servicesUrl(
      host === 'dev.azure.com' ? (segments[0] ?? '') : host.slice(0, -'.visualstudio.com'.length)
    )
  }
  if (hosting === 'services') {
    return null
  }
  const collection: string[] = []
  for (const segment of segments) {
    if (WEB_AREA_SEGMENT.test(segment)) {
      break
    }
    collection.push(segment)
  }
  if (collection.length === 0) {
    return null
  }
  const path = collection.map(encodeURIComponent).join('/')
  return { hosting: 'server', url: `${url.origin}/${path}`, organization: null }
}

/** Account URL a repo remote belongs to: org for Services, the collection for Server. */
export function accountUrlFromRepoRef(ref: AzureDevOpsRepoRef): NormalizedAccountUrl | null {
  if (ref.organization) {
    return servicesUrl(ref.organization)
  }
  const api = new URL(ref.apiBaseUrl)
  const segments = api.pathname.split('/').filter(Boolean)
  // apiBaseUrl is <collection>/<project>; dropping the project leaves the collection.
  const collection = segments.slice(0, -1)
  if (collection.length === 0) {
    return null
  }
  return { hosting: 'server', url: `${api.origin}/${collection.join('/')}`, organization: null }
}

export function detectAzureDevOpsFromRemote(
  remoteUrl: string
): Omit<AzureDevOpsRemoteDetection, 'matchingAccountIds'> | null {
  const ref = parseAzureDevOpsRepoRef(remoteUrl)
  const account = ref ? accountUrlFromRepoRef(ref) : null
  if (!ref || !account) {
    return null
  }
  return { ...account, project: ref.project }
}

export function azureDevOpsAccountUrlKey(url: string): string {
  return url.replace(/\/+$/, '').toLowerCase()
}
