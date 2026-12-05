import type {
  AzureDevOpsAccount,
  AzureDevOpsBoardLevel,
  AzureDevOpsCredentialInput,
  AzureDevOpsProject,
  AzureDevOpsRemoteDetection,
  AzureDevOpsScope,
  AzureDevOpsTeam,
  AzureDevOpsVerified,
  AzureDevOpsWorkItemCount,
  AzureDevOpsWorkItemPage
} from '../../../shared/work-source/azure-devops-boards-types'
import { azureDevOpsAccountUrlKey, detectAzureDevOpsFromRemote } from './account-url'
import {
  getAzureDevOpsAccount,
  readAzureDevOpsPat,
  listAzureDevOpsAccounts,
  removeAzureDevOpsAccount,
  saveAzureDevOpsAccount,
  setAzureDevOpsAccountTenant
} from './account-store'
import { verifyAzureDevOpsCredential } from './account-verification'
import { AzureDevOpsFailureError } from './boards-failure'
import { createAccountRequester } from './boards-request'
import { CredentialDecryptionError } from '../../credentials/integration-credential-file'
import {
  listAzureDevOpsBoardLevelsWith,
  listAzureDevOpsProjectsWith,
  listAzureDevOpsTeamsWith
} from './scope-lists'
import {
  countAzureDevOpsWorkItems,
  readAzureDevOpsWorkItems,
  WORK_ITEM_PAGE_DEFAULT,
  WORK_ITEM_PAGE_MAX
} from './work-item-read'

async function requireAccount(accountId: string): Promise<AzureDevOpsAccount> {
  const account = await getAzureDevOpsAccount(accountId)
  if (!account) {
    throw new AzureDevOpsFailureError('account-not-found', 'This saved account no longer exists.')
  }
  return account
}

function withoutCredential({
  credential: _credential,
  ...verified
}: AzureDevOpsVerified & { credential: unknown }): AzureDevOpsVerified {
  return verified
}

export async function testAzureDevOpsConnection(
  input: AzureDevOpsCredentialInput
): Promise<AzureDevOpsVerified> {
  return withoutCredential(await verifyAzureDevOpsCredential(input))
}

/** Verifies, then saves the account to the machine list; the same url, auth and user replaces it. */
export async function addAzureDevOpsAccount(
  input: AzureDevOpsCredentialInput
): Promise<{ account: AzureDevOpsAccount; verified: AzureDevOpsVerified }> {
  const verified = await verifyAzureDevOpsCredential(input)
  const account = await saveAzureDevOpsAccount({
    hosting: verified.hosting,
    url: verified.url,
    organization: verified.organization,
    auth: input.auth,
    user: verified.user,
    pat: input.auth === 'pat' ? input.pat?.trim() : undefined,
    tenantId: verified.tenantId,
    tenantName: verified.tenantName
  })
  return { account, verified: withoutCredential(verified) }
}

/** Checks a saved account still reads work items ("Continue with this account"). */
export async function verifyAzureDevOpsAccount(accountId: string): Promise<AzureDevOpsVerified> {
  const account = await requireAccount(accountId)
  const pat = account.auth === 'pat' ? await readSavedPat(account) : undefined
  const verified = withoutCredential(
    await verifyAzureDevOpsCredential({
      hosting: account.hosting,
      url: account.url,
      auth: account.auth,
      pat,
      tenantId: account.tenantId
    })
  )
  if (account.auth === 'azure-cli' && !account.tenantId && verified.tenantId) {
    await setAzureDevOpsAccountTenant(account.id, {
      tenantId: verified.tenantId,
      tenantName: verified.tenantName
    })
  }
  return verified
}

async function readSavedPat(account: AzureDevOpsAccount): Promise<string | undefined> {
  try {
    return (await readAzureDevOpsPat(account.id)) ?? undefined
  } catch (error) {
    if (error instanceof CredentialDecryptionError) {
      throw new AzureDevOpsFailureError('pat-unreadable', error.message)
    }
    throw error
  }
}

/** New PAT (or a fresh az login) for a saved account; it must still be the same person. */
export async function resignInAzureDevOpsAccount(
  accountId: string,
  pat?: string
): Promise<{ account: AzureDevOpsAccount; verified: AzureDevOpsVerified }> {
  const account = await requireAccount(accountId)
  const verified = await verifyAzureDevOpsCredential({
    hosting: account.hosting,
    url: account.url,
    auth: account.auth,
    pat,
    tenantId: account.tenantId
  })
  if (verified.user.id !== account.user.id) {
    throw new AzureDevOpsFailureError(
      'unauthorized',
      `This sign-in belongs to ${verified.user.displayName}, not ${account.user.displayName}. Add it as another account instead.`
    )
  }
  const saved = await saveAzureDevOpsAccount({
    hosting: account.hosting,
    url: account.url,
    organization: account.organization,
    auth: account.auth,
    user: verified.user,
    pat: account.auth === 'pat' ? pat?.trim() : undefined,
    tenantId: verified.tenantId,
    tenantName: verified.tenantName
  })
  return { account: saved, verified: withoutCredential(verified) }
}

export { listAzureDevOpsAccounts, removeAzureDevOpsAccount }

export async function detectAzureDevOpsRemote(
  remoteUrl: string
): Promise<AzureDevOpsRemoteDetection | null> {
  const detected = detectAzureDevOpsFromRemote(remoteUrl)
  if (!detected) {
    return null
  }
  const key = azureDevOpsAccountUrlKey(detected.url)
  const accounts = await listAzureDevOpsAccounts()
  return {
    ...detected,
    matchingAccountIds: accounts
      .filter((account) => azureDevOpsAccountUrlKey(account.url) === key)
      .map((account) => account.id)
  }
}

export async function listAzureDevOpsProjects(accountId: string): Promise<AzureDevOpsProject[]> {
  return listAzureDevOpsProjectsWith(createAccountRequester(await requireAccount(accountId)))
}

export async function listAzureDevOpsTeams(
  accountId: string,
  project: string
): Promise<AzureDevOpsTeam[]> {
  return listAzureDevOpsTeamsWith(createAccountRequester(await requireAccount(accountId)), project)
}

export async function listAzureDevOpsBoardLevels(
  accountId: string,
  project: string,
  team: string
): Promise<AzureDevOpsBoardLevel[]> {
  return listAzureDevOpsBoardLevelsWith(
    createAccountRequester(await requireAccount(accountId)),
    project,
    team
  )
}

export async function readAzureDevOpsScopeWorkItems(
  accountId: string,
  scopes: AzureDevOpsScope[],
  offset = 0,
  limit = WORK_ITEM_PAGE_DEFAULT
): Promise<AzureDevOpsWorkItemPage> {
  const account = await requireAccount(accountId)
  return readAzureDevOpsWorkItems(
    createAccountRequester(account),
    account.url,
    scopes,
    Math.max(0, Math.floor(offset)),
    Math.min(WORK_ITEM_PAGE_MAX, Math.max(1, Math.floor(limit)))
  )
}

export async function countAzureDevOpsScopeWorkItems(
  accountId: string,
  scopes: AzureDevOpsScope[]
): Promise<AzureDevOpsWorkItemCount> {
  return countAzureDevOpsWorkItems(createAccountRequester(await requireAccount(accountId)), scopes)
}
