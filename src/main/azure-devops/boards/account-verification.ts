import type {
  AzureDevOpsAccountUser,
  AzureDevOpsCredentialInput,
  AzureDevOpsVerified
} from '../../../shared/work-source/azure-devops-boards-types'
import { normalizeAzureDevOpsAccountUrl } from './account-url'
import { getAzureCliAccessToken, readAzureCliDirectoryName } from './azure-cli-token'
import { discoverAzureDevOpsTenant } from './azure-tenant-discovery'
import { AzureDevOpsFailureError } from './boards-failure'
import {
  failureFromHttpError,
  requestBoardsJson,
  type AccountRequester,
  type BoardsCredential
} from './boards-request'
import { listAzureDevOpsProjectsWith } from './scope-lists'

type ConnectionData = {
  authenticatedUser?: {
    id?: string
    providerDisplayName?: string
    customDisplayName?: string
    properties?: { Account?: { $value?: string } }
  }
}

function readUser(data: ConnectionData): AzureDevOpsAccountUser {
  const user = data.authenticatedUser
  const account = user?.properties?.Account?.$value
  const displayName = user?.customDisplayName || user?.providerDisplayName
  if (!user?.id || !displayName) {
    throw new AzureDevOpsFailureError(
      'not-azure-devops',
      'This URL did not return an Azure DevOps account. Check the URL.'
    )
  }
  return { id: user.id, displayName, email: account || null }
}

type VerifiedCredential = {
  credential: BoardsCredential
  tenantId?: string
  tenantName?: string
}

async function credentialForInput(
  input: AzureDevOpsCredentialInput,
  organizationUrl: string
): Promise<VerifiedCredential> {
  if (input.auth === 'pat') {
    const pat = input.pat?.trim()
    if (!pat) {
      throw new AzureDevOpsFailureError('pat-required', 'Enter a personal access token.')
    }
    return { credential: { kind: 'pat', pat } }
  }
  if (input.hosting === 'server') {
    throw new AzureDevOpsFailureError(
      'pat-required',
      'Azure DevOps Server needs a personal access token.'
    )
  }
  const tenantId = input.tenantId ?? (await discoverAzureDevOpsTenant(organizationUrl))
  const token = await getAzureCliAccessToken(tenantId, true)
  if (!token.ok) {
    throw new AzureDevOpsFailureError(token.reason, token.message, { tenantId: token.tenantId })
  }
  const tenantName = tenantId ? await readAzureCliDirectoryName(tenantId) : null
  return {
    credential: { kind: 'bearer', token: token.accessToken },
    ...(tenantId ? { tenantId } : {}),
    ...(tenantName ? { tenantName } : {})
  }
}

/** Reads the signed-in user, lists projects and probes work item read; the PAT never leaves this process. */
export async function verifyAzureDevOpsCredential(
  input: AzureDevOpsCredentialInput
): Promise<AzureDevOpsVerified & { credential: BoardsCredential }> {
  const normalized = normalizeAzureDevOpsAccountUrl(input.url, input.hosting)
  if (!normalized) {
    throw new AzureDevOpsFailureError(
      'invalid-url',
      input.hosting === 'server'
        ? 'Enter the collection URL, like https://host/tfs/DefaultCollection.'
        : 'Enter the organization URL, like https://dev.azure.com/your-org.'
    )
  }
  const { credential, tenantId, tenantName } = await credentialForInput(input, normalized.url)
  const shape = { hosting: normalized.hosting, auth: input.auth }
  const request: AccountRequester = async (path, options) => {
    try {
      return await requestBoardsJson(normalized.url, path, credential, options)
    } catch (error) {
      const failure = await failureFromHttpError(error, shape)
      // No such organization or collection answers 404 at its root.
      throw failure.failure.reason === 'not-found'
        ? new AzureDevOpsFailureError(
            'invalid-url',
            'Azure DevOps has no organization or collection at this URL.'
          )
        : failure
    }
  }
  const user = readUser(await request<ConnectionData>('/_apis/connectionData'))
  const projects = await listAzureDevOpsProjectsWith(request)
  if (projects.length === 0) {
    throw new AzureDevOpsFailureError(
      'no-projects',
      'This account can see no projects. Check its access or the token scope (Project and Team: Read).'
    )
  }
  try {
    await request(`/${encodeURIComponent(projects[0].name)}/_apis/wit/wiql`, {
      method: 'POST',
      searchParams: { $top: 1 },
      body: { query: 'SELECT [System.Id] FROM WorkItems' }
    })
  } catch (error) {
    const reason = error instanceof AzureDevOpsFailureError ? error.failure.reason : null
    throw reason === 'forbidden' || reason === 'unauthorized' ? missingWorkItemsScope() : error
  }
  return {
    hosting: normalized.hosting,
    url: normalized.url,
    organization: normalized.organization,
    user,
    projectCount: projects.length,
    ...(tenantId ? { tenantId } : {}),
    ...(tenantName ? { tenantName } : {}),
    credential
  }
}

function missingWorkItemsScope(): AzureDevOpsFailureError {
  return new AzureDevOpsFailureError(
    'missing-work-items-scope',
    'The token cannot read work items. Add the scope Work Items: Read.'
  )
}
