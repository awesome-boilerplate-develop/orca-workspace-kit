import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { isRecord } from '../../../shared/agent-status/child-work/agent-status-child-work-value-guards'
import { forkHomeDataPath } from '../../../shared/app-lifecycle/identity/fork-profile-paths'
import { credentialFileExists, inCredentialFileOrder } from '../../credentials/credential-file-io'
import { writeEncryptedCredential } from '../../credentials/integration-credential-file'
import { createIntegrationTokenFileCache } from '../../credentials/integration-token-file-cache'
import type {
  AzureDevOpsAccount,
  AzureDevOpsAccountUser,
  AzureDevOpsAuthMethod,
  AzureDevOpsHosting
} from '../../../shared/work-source/azure-devops-boards-types'
import { azureDevOpsAccountUrlKey } from './account-url'

type StoredAccount = Omit<AzureDevOpsAccount, 'signedIn'>

type AccountFile = { version: 1; accounts: StoredAccount[] }

export type AccountToSave = {
  hosting: AzureDevOpsHosting
  url: string
  organization: string | null
  auth: AzureDevOpsAuthMethod
  user: AzureDevOpsAccountUser
  pat?: string
  tenantId?: string
  tenantName?: string
}

const tokenFileCache = createIntegrationTokenFileCache({
  service: 'Azure DevOps',
  filePath: tokenPath
})

function dataDir(): string {
  return forkHomeDataPath(homedir())
}

function accountFilePath(): string {
  return join(dataDir(), 'azure-devops-accounts.json')
}

function tokenDir(): string {
  return join(dataDir(), 'azure-devops-tokens')
}

function tokenPath(accountId: string): string {
  return join(tokenDir(), `${Buffer.from(accountId).toString('base64url')}.enc`)
}

function inRegistryOrder<T>(run: () => Promise<T>): Promise<T> {
  return inCredentialFileOrder(`${accountFilePath()}.registry`, run)
}

function isStoredAccount(value: unknown): value is StoredAccount {
  if (!value || typeof value !== 'object') {
    return false
  }
  const record: Record<string, unknown> = { ...value }
  const user = record.user
  return (
    typeof record.id === 'string' &&
    (record.hosting === 'services' || record.hosting === 'server') &&
    typeof record.url === 'string' &&
    (record.auth === 'azure-cli' || record.auth === 'pat') &&
    typeof record.addedAt === 'number' &&
    isRecord(user) &&
    typeof user.id === 'string' &&
    typeof user.displayName === 'string'
  )
}

async function readAccountFile(): Promise<AccountFile> {
  if (!(await credentialFileExists(accountFilePath()))) {
    return { version: 1, accounts: [] }
  }
  try {
    const parsed: { accounts?: unknown } = JSON.parse(await readFile(accountFilePath(), 'utf-8'))
    const accounts = Array.isArray(parsed.accounts) ? parsed.accounts.filter(isStoredAccount) : []
    return { version: 1, accounts }
  } catch {
    return { version: 1, accounts: [] }
  }
}

async function writeAccountFile(file: AccountFile): Promise<void> {
  await mkdir(dataDir(), { recursive: true })
  await writeFile(accountFilePath(), JSON.stringify(file, null, 2), {
    encoding: 'utf-8',
    mode: 0o600
  })
}

async function toPublicAccount(stored: StoredAccount): Promise<AzureDevOpsAccount> {
  const signedIn = stored.auth === 'azure-cli' ? true : await tokenFileCache.has(stored.id)
  return { ...stored, signedIn }
}

export async function listAzureDevOpsAccounts(): Promise<AzureDevOpsAccount[]> {
  const { accounts } = await inRegistryOrder(readAccountFile)
  return Promise.all(accounts.map(toPublicAccount))
}

export async function getAzureDevOpsAccount(id: string): Promise<AzureDevOpsAccount | null> {
  const { accounts } = await inRegistryOrder(readAccountFile)
  const stored = accounts.find((account) => account.id === id)
  return stored ? toPublicAccount(stored) : null
}

/** Same url, auth and user replaces the saved account (a re-sign-in) and keeps its id. */
export async function saveAzureDevOpsAccount(input: AccountToSave): Promise<AzureDevOpsAccount> {
  const { pat, ...fields } = input
  const stored = await inRegistryOrder(async () => {
    const file = await readAccountFile()
    const key = azureDevOpsAccountUrlKey(fields.url)
    const existing = file.accounts.find(
      (account) =>
        azureDevOpsAccountUrlKey(account.url) === key &&
        account.auth === fields.auth &&
        account.user.id === fields.user.id
    )
    const next: StoredAccount = {
      ...fields,
      // A re-sign-in keeps the directory it already knew.
      tenantId: fields.tenantId ?? existing?.tenantId,
      tenantName: fields.tenantName ?? existing?.tenantName,
      id: existing?.id ?? randomUUID(),
      addedAt: existing?.addedAt ?? Date.now()
    }
    if (fields.auth === 'pat') {
      if (!pat) {
        throw new Error('A personal access token is required.')
      }
      await mkdir(tokenDir(), { recursive: true })
      await writeEncryptedCredential('Azure DevOps', tokenPath(next.id), pat)
      tokenFileCache.forget(next.id)
    }
    await writeAccountFile({
      version: 1,
      accounts: [...file.accounts.filter((account) => account.id !== next.id), next]
    })
    return next
  })
  return toPublicAccount(stored)
}

/** Records the directory found on first use of an account saved before tenants were kept. */
export async function setAzureDevOpsAccountTenant(
  id: string,
  tenant: { tenantId: string; tenantName?: string }
): Promise<void> {
  await inRegistryOrder(async () => {
    const file = await readAccountFile()
    await writeAccountFile({
      version: 1,
      accounts: file.accounts.map((account) =>
        account.id === id ? { ...account, ...tenant } : account
      )
    })
  })
}

export async function removeAzureDevOpsAccount(id: string): Promise<void> {
  await inRegistryOrder(async () => {
    const file = await readAccountFile()
    await writeAccountFile({
      version: 1,
      accounts: file.accounts.filter((account) => account.id !== id)
    })
    tokenFileCache.forget(id)
    await unlink(tokenPath(id)).catch(() => {})
  })
}

/** Main-process only: the one place a stored PAT is read back. */
export function readAzureDevOpsPat(accountId: string): Promise<string | null> {
  return tokenFileCache.read(accountId)
}
