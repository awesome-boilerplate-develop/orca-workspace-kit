import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import {
  addAzureDevOpsAccount,
  countAzureDevOpsScopeWorkItems,
  detectAzureDevOpsRemote,
  listAzureDevOpsAccounts,
  listAzureDevOpsBoardLevels,
  listAzureDevOpsProjects,
  listAzureDevOpsTeams,
  readAzureDevOpsScopeWorkItems,
  removeAzureDevOpsAccount,
  resignInAzureDevOpsAccount,
  testAzureDevOpsConnection,
  verifyAzureDevOpsAccount
} from '../../azure-devops/boards/account-service'
import {
  AzureDevOpsFailureError,
  toAzureDevOpsResult
} from '../../azure-devops/boards/boards-failure'
import {
  normalizeAccountId,
  normalizeCredentialInput,
  normalizeInteger,
  normalizeName,
  normalizeScopes,
  payloadField
} from './ipc-params'

function badArguments(): never {
  throw new AzureDevOpsFailureError('server-error', 'Invalid arguments.')
}

export function registerAzureDevOpsBoardsHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle('azureDevOpsBoards:listAccounts', () => listAzureDevOpsAccounts())

  ipc.handle('azureDevOpsBoards:detectRemote', async (_event, args: unknown) => {
    const remoteUrl = normalizeName(payloadField(args, 'remoteUrl'))
    return remoteUrl ? detectAzureDevOpsRemote(remoteUrl) : null
  })

  ipc.handle('azureDevOpsBoards:testConnection', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const input = normalizeCredentialInput(args) ?? badArguments()
      return { verified: await testAzureDevOpsConnection(input) }
    })
  )

  ipc.handle('azureDevOpsBoards:addAccount', (_event, args: unknown) =>
    toAzureDevOpsResult(() =>
      addAzureDevOpsAccount(normalizeCredentialInput(args) ?? badArguments())
    )
  )

  ipc.handle('azureDevOpsBoards:verifyAccount', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId'))
      return { verified: await verifyAzureDevOpsAccount(accountId ?? badArguments()) }
    })
  )

  ipc.handle('azureDevOpsBoards:resignIn', (_event, args: unknown) =>
    toAzureDevOpsResult(() => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId')) ?? badArguments()
      const pat = payloadField(args, 'pat')
      return resignInAzureDevOpsAccount(accountId, typeof pat === 'string' ? pat : undefined)
    })
  )

  ipc.handle('azureDevOpsBoards:removeAccount', async (_event, args: unknown) => {
    const accountId = normalizeAccountId(payloadField(args, 'accountId'))
    if (accountId) {
      await removeAzureDevOpsAccount(accountId)
    }
  })

  ipc.handle('azureDevOpsBoards:listProjects', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId'))
      return { projects: await listAzureDevOpsProjects(accountId ?? badArguments()) }
    })
  )

  ipc.handle('azureDevOpsBoards:listTeams', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId'))
      const project = normalizeName(payloadField(args, 'project'))
      return {
        teams: await listAzureDevOpsTeams(accountId ?? badArguments(), project ?? badArguments())
      }
    })
  )

  ipc.handle('azureDevOpsBoards:listBoardLevels', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId'))
      const project = normalizeName(payloadField(args, 'project'))
      const team = normalizeName(payloadField(args, 'team'))
      return {
        levels: await listAzureDevOpsBoardLevels(
          accountId ?? badArguments(),
          project ?? badArguments(),
          team ?? badArguments()
        )
      }
    })
  )

  ipc.handle('azureDevOpsBoards:readWorkItems', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId'))
      const scopes = normalizeScopes(payloadField(args, 'scopes'))
      return {
        page: await readAzureDevOpsScopeWorkItems(
          accountId ?? badArguments(),
          scopes ?? badArguments(),
          normalizeInteger(payloadField(args, 'offset'), 0),
          normalizeInteger(payloadField(args, 'limit'), 50)
        )
      }
    })
  )

  ipc.handle('azureDevOpsBoards:countWorkItems', (_event, args: unknown) =>
    toAzureDevOpsResult(async () => {
      const accountId = normalizeAccountId(payloadField(args, 'accountId'))
      const scopes = normalizeScopes(payloadField(args, 'scopes'))
      return {
        count: await countAzureDevOpsScopeWorkItems(
          accountId ?? badArguments(),
          scopes ?? badArguments()
        )
      }
    })
  )
}
