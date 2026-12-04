import { ipcRenderer } from 'electron'
import type { AzureDevOpsBoardsApi } from './azure-devops-boards-api'

export const azureDevOpsBoardsApi: AzureDevOpsBoardsApi = {
  listAccounts: () => ipcRenderer.invoke('azureDevOpsBoards:listAccounts'),
  detectRemote: (args) => ipcRenderer.invoke('azureDevOpsBoards:detectRemote', args),
  testConnection: (args) => ipcRenderer.invoke('azureDevOpsBoards:testConnection', args),
  addAccount: (args) => ipcRenderer.invoke('azureDevOpsBoards:addAccount', args),
  verifyAccount: (args) => ipcRenderer.invoke('azureDevOpsBoards:verifyAccount', args),
  resignIn: (args) => ipcRenderer.invoke('azureDevOpsBoards:resignIn', args),
  removeAccount: (args) => ipcRenderer.invoke('azureDevOpsBoards:removeAccount', args),
  listProjects: (args) => ipcRenderer.invoke('azureDevOpsBoards:listProjects', args),
  listTeams: (args) => ipcRenderer.invoke('azureDevOpsBoards:listTeams', args),
  listBoardLevels: (args) => ipcRenderer.invoke('azureDevOpsBoards:listBoardLevels', args),
  readWorkItems: (args) => ipcRenderer.invoke('azureDevOpsBoards:readWorkItems', args),
  countWorkItems: (args) => ipcRenderer.invoke('azureDevOpsBoards:countWorkItems', args)
}
