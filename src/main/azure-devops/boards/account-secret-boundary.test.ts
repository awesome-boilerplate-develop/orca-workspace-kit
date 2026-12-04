import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setSecretStore } from '../../../shared/secure-storage/secret-store'

const PAT = 'pat-SECRET-0123456789'
let home: string
const savedEnv = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }

function stubAzureDevOps(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL, init?: RequestInit) => {
      const url = new URL(String(input))
      const auth = new Headers(init?.headers).get('authorization')
      if (auth !== `Basic ${Buffer.from(`:${PAT}`).toString('base64')}`) {
        return new Response('', { status: 401 })
      }
      const json = (value: unknown): Response =>
        new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } })
      if (url.pathname.endsWith('/_apis/connectionData')) {
        return json({
          authenticatedUser: {
            id: 'u-1',
            providerDisplayName: 'Ada Lovelace',
            properties: { Account: { $value: 'ada@contoso.com' } }
          }
        })
      }
      if (url.pathname.endsWith('/_apis/projects')) {
        return json({ value: [{ id: 'p-1', name: 'Core' }] })
      }
      return json({ workItems: [] })
    })
  )
}

describe('Azure DevOps saved accounts keep the PAT in the secure store only', () => {
  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'ado-accounts-'))
    process.env.HOME = home
    process.env.USERPROFILE = home
    setSecretStore({
      isEncryptionAvailable: () => true,
      encryptString: (plain) => Buffer.from(`sealed:${Buffer.from(plain).toString('base64')}`),
      decryptString: (cipher) =>
        Buffer.from(cipher.toString().slice('sealed:'.length), 'base64').toString('utf-8'),
      describeProtectionGap: () => null
    })
    stubAzureDevOps()
  })

  afterEach(async () => {
    vi.unstubAllGlobals()
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }
    await rm(home, { recursive: true, force: true })
  })

  it('never writes the token to the account list, the add result, or the token file in clear', async () => {
    const { addAzureDevOpsAccount, listAzureDevOpsAccounts } = await import('./account-service')
    const { readAzureDevOpsPat } = await import('./account-store')
    const added = await addAzureDevOpsAccount({
      hosting: 'services',
      url: 'https://dev.azure.com/contoso/Core/_boards',
      auth: 'pat',
      pat: PAT
    })

    expect(added.account.url).toBe('https://dev.azure.com/contoso')
    expect(added.account.user).toEqual({
      id: 'u-1',
      displayName: 'Ada Lovelace',
      email: 'ada@contoso.com'
    })
    expect(JSON.stringify(added)).not.toContain(PAT)
    expect(JSON.stringify(await listAzureDevOpsAccounts())).not.toContain(PAT)

    const files: string[] = []
    for (const entry of await readdir(home, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) {
        files.push(join(entry.parentPath, entry.name))
      }
    }
    expect(files.some((file) => file.endsWith('azure-devops-accounts.json'))).toBe(true)
    for (const file of files) {
      expect((await readFile(file)).toString('utf-8')).not.toContain(PAT)
    }
    expect(await readAzureDevOpsPat(added.account.id)).toBe(PAT)
  })

  it('removing the account deletes its token', async () => {
    const { addAzureDevOpsAccount, listAzureDevOpsAccounts, removeAzureDevOpsAccount } =
      await import('./account-service')
    const { readAzureDevOpsPat } = await import('./account-store')
    const { account } = await addAzureDevOpsAccount({
      hosting: 'services',
      url: 'contoso',
      auth: 'pat',
      pat: PAT
    })
    await removeAzureDevOpsAccount(account.id)

    expect(await listAzureDevOpsAccounts()).toEqual([])
    expect(await readAzureDevOpsPat(account.id)).toBeNull()
  })

  it('does not save an account whose token the server rejects', async () => {
    const { addAzureDevOpsAccount, listAzureDevOpsAccounts } = await import('./account-service')
    await expect(
      addAzureDevOpsAccount({ hosting: 'services', url: 'contoso', auth: 'pat', pat: 'wrong' })
    ).rejects.toMatchObject({ failure: { reason: 'unauthorized', field: 'credential' } })
    expect(await listAzureDevOpsAccounts()).toEqual([])
  })
})
