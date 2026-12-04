import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'

export const AZURE_DEVOPS_BOARDS_IPC_CHANNELS = [
  'azureDevOpsBoards:listAccounts',
  'azureDevOpsBoards:detectRemote',
  'azureDevOpsBoards:testConnection',
  'azureDevOpsBoards:addAccount',
  'azureDevOpsBoards:verifyAccount',
  'azureDevOpsBoards:resignIn',
  'azureDevOpsBoards:removeAccount',
  'azureDevOpsBoards:listProjects',
  'azureDevOpsBoards:listTeams',
  'azureDevOpsBoards:listBoardLevels',
  'azureDevOpsBoards:readWorkItems',
  'azureDevOpsBoards:countWorkItems'
] as const

export function registerLazyAzureDevOpsBoardsHandlers(): void {
  registerLazyIpcHandleGroup(AZURE_DEVOPS_BOARDS_IPC_CHANNELS, async (ipc) => {
    const { registerAzureDevOpsBoardsHandlers } = await import('./register-handlers')
    registerAzureDevOpsBoardsHandlers(ipc)
  })
}
