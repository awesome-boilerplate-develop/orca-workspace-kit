import { Buffer } from 'node:buffer'
import {
  AZURE_DEVOPS_MAX_REQUEST_ATTEMPTS,
  azureDevOpsApiVersionForOrigin,
  recordAzureDevOpsApiVersionRejection
} from '../azure-devops-api-request'
import { cancelUnreadResponseBody } from '../../lib/unread-response-body'
import { CredentialDecryptionError } from '../../credentials/integration-credential-file'
import type { AzureDevOpsAccount } from '../../../shared/work-source/azure-devops-boards-types'
import {
  clearAzureCliAccessToken,
  getAzureCliAccessToken,
  readAzureCliSignedInUser
} from './azure-cli-token'
import { readAzureDevOpsPat } from './account-store'
import { resolveAzureCliTenant } from './azure-account-tenant'
import { AzureDevOpsFailureError } from './boards-failure'

const REQUEST_TIMEOUT_MS = 20_000

export type BoardsCredential = { kind: 'pat'; pat: string } | { kind: 'bearer'; token: string }

export type BoardsRequestOptions = {
  method?: 'GET' | 'POST'
  searchParams?: Record<string, string | number>
  body?: unknown
}

export class AzureDevOpsHttpError extends Error {
  constructor(
    readonly kind: 'network' | 'http' | 'not-json',
    readonly status: number | null,
    readonly detail: string
  ) {
    super(`Azure DevOps request failed (${kind}${status === null ? '' : ` ${status}`})`)
  }
}

function authorization(credential: BoardsCredential): string {
  return credential.kind === 'bearer'
    ? `Bearer ${credential.token}`
    : `Basic ${Buffer.from(`:${credential.pat}`).toString('base64')}`
}

function buildUrl(
  baseUrl: string,
  path: string,
  params: BoardsRequestOptions['searchParams']
): URL {
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`)
  for (const [key, value] of Object.entries(params ?? {})) {
    url.searchParams.set(key, String(value))
  }
  url.searchParams.set('api-version', azureDevOpsApiVersionForOrigin(url.origin))
  return url
}

/** Typed-error counterpart of requestAzureDevOpsJsonAtBase, sharing its API version negotiation. */
export async function requestBoardsJson<T>(
  baseUrl: string,
  path: string,
  credential: BoardsCredential,
  options: BoardsRequestOptions = {}
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const url = buildUrl(baseUrl, path, options.searchParams)
    let response: Response
    try {
      response = await fetch(url, {
        method: options.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: authorization(credential),
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' })
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        // Services answers a bad PAT with a sign-in redirect; surface it as an auth failure.
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      })
    } catch (error) {
      throw new AzureDevOpsHttpError('network', null, error instanceof Error ? error.name : '')
    }
    if (response.status >= 300 && response.status < 400) {
      await cancelUnreadResponseBody(response)
      throw new AzureDevOpsHttpError('http', 401, 'redirect')
    }
    if (response.ok) {
      const text = await response.text()
      try {
        const parsed: T = JSON.parse(text)
        return parsed
      } catch {
        throw new AzureDevOpsHttpError('not-json', response.status, '')
      }
    }
    const body = await response.text().catch(() => '')
    if (
      attempt < AZURE_DEVOPS_MAX_REQUEST_ATTEMPTS &&
      recordAzureDevOpsApiVersionRejection(url, response.status, body)
    ) {
      continue
    }
    throw new AzureDevOpsHttpError('http', response.status, body.slice(0, 2000))
  }
}

export type AccountRequester = <T>(path: string, options?: BoardsRequestOptions) => Promise<T>

async function accountCredential(
  account: AzureDevOpsAccount,
  tenantId: string | null,
  forceRefresh: boolean
): Promise<BoardsCredential> {
  if (account.auth === 'azure-cli') {
    const result = await getAzureCliAccessToken(tenantId, forceRefresh)
    if (!result.ok) {
      throw new AzureDevOpsFailureError(result.reason, result.message, {
        tenantId: result.tenantId
      })
    }
    return { kind: 'bearer', token: result.accessToken }
  }
  let pat: string | null
  try {
    pat = await readAzureDevOpsPat(account.id)
  } catch (error) {
    if (error instanceof CredentialDecryptionError) {
      throw new AzureDevOpsFailureError('pat-unreadable', error.message)
    }
    throw error
  }
  if (!pat) {
    throw new AzureDevOpsFailureError(
      'pat-required',
      'The saved token is missing. Sign in again with a personal access token.'
    )
  }
  return { kind: 'pat', pat }
}

export async function failureFromHttpError(
  error: unknown,
  account: Pick<AzureDevOpsAccount, 'hosting' | 'auth'>
): Promise<AzureDevOpsFailureError> {
  if (!(error instanceof AzureDevOpsHttpError)) {
    return new AzureDevOpsFailureError('server-error', 'Azure DevOps request failed unexpectedly.')
  }
  if (error.kind === 'network') {
    return new AzureDevOpsFailureError(
      'unreachable',
      'Could not reach Azure DevOps. Check the URL, network and proxy.'
    )
  }
  const unauthorized =
    error.status === 401 || (error.kind === 'not-json' && account.hosting === 'services')
  if (unauthorized) {
    if (account.auth === 'azure-cli') {
      const signedInAs = (await readAzureCliSignedInUser()) ?? undefined
      return new AzureDevOpsFailureError(
        'az-no-access',
        signedInAs
          ? `Azure CLI is signed in as ${signedInAs}, which has no access to this organization.`
          : 'The Azure CLI account has no access to this organization.',
        { signedInAs }
      )
    }
    return new AzureDevOpsFailureError(
      'unauthorized',
      'Azure DevOps rejected the token. It may be wrong, expired or for another organization.'
    )
  }
  if (error.kind === 'not-json') {
    return new AzureDevOpsFailureError(
      'not-azure-devops',
      'This URL did not answer like an Azure DevOps Server collection. Check the collection URL.'
    )
  }
  if (error.status === 403) {
    return new AzureDevOpsFailureError(
      'forbidden',
      'This account is not allowed to read here. Check its permissions.'
    )
  }
  if (error.status === 404) {
    return new AzureDevOpsFailureError('not-found', 'Azure DevOps could not find that resource.')
  }
  return new AzureDevOpsFailureError(
    'server-error',
    `Azure DevOps returned an error${error.status === null ? '' : ` (HTTP ${error.status})`}.`
  )
}

/** Requests for a saved account; an Azure CLI 401 refreshes the token once before it counts. */
export function createAccountRequester(account: AzureDevOpsAccount): AccountRequester {
  let tenant: Promise<string | null> | null = null
  return async <T>(path: string, options?: BoardsRequestOptions): Promise<T> => {
    tenant ??= account.auth === 'azure-cli' ? resolveAzureCliTenant(account) : Promise.resolve(null)
    const tenantId = await tenant
    for (let refreshed = false; ; refreshed = true) {
      const credential = await accountCredential(account, tenantId, refreshed)
      try {
        return await requestBoardsJson<T>(account.url, path, credential, options)
      } catch (error) {
        const isFirstAzureDenied =
          !refreshed &&
          account.auth === 'azure-cli' &&
          error instanceof AzureDevOpsHttpError &&
          error.status === 401
        if (isFirstAzureDenied) {
          clearAzureCliAccessToken(tenantId)
          continue
        }
        throw await failureFromHttpError(error, account)
      }
    }
  }
}
