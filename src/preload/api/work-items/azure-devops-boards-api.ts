import type {
  AzureDevOpsAccount,
  AzureDevOpsBoardLevel,
  AzureDevOpsCredentialInput,
  AzureDevOpsProject,
  AzureDevOpsRemoteDetection,
  AzureDevOpsResult,
  AzureDevOpsScope,
  AzureDevOpsTeam,
  AzureDevOpsVerified,
  AzureDevOpsWorkItemCount,
  AzureDevOpsWorkItemPage
} from '../../../shared/work-source/azure-devops-boards-types'

type AccountWithCheck = { account: AzureDevOpsAccount; verified: AzureDevOpsVerified }

export type AzureDevOpsBoardsApi = {
  listAccounts: () => Promise<AzureDevOpsAccount[]>
  detectRemote: (args: { remoteUrl: string }) => Promise<AzureDevOpsRemoteDetection | null>
  testConnection: (
    args: AzureDevOpsCredentialInput
  ) => Promise<AzureDevOpsResult<{ verified: AzureDevOpsVerified }>>
  addAccount: (args: AzureDevOpsCredentialInput) => Promise<AzureDevOpsResult<AccountWithCheck>>
  verifyAccount: (args: {
    accountId: string
  }) => Promise<AzureDevOpsResult<{ verified: AzureDevOpsVerified }>>
  resignIn: (args: {
    accountId: string
    pat?: string
  }) => Promise<AzureDevOpsResult<AccountWithCheck>>
  removeAccount: (args: { accountId: string }) => Promise<void>
  listProjects: (args: {
    accountId: string
  }) => Promise<AzureDevOpsResult<{ projects: AzureDevOpsProject[] }>>
  listTeams: (args: {
    accountId: string
    project: string
  }) => Promise<AzureDevOpsResult<{ teams: AzureDevOpsTeam[] }>>
  listBoardLevels: (args: {
    accountId: string
    project: string
    team: string
  }) => Promise<AzureDevOpsResult<{ levels: AzureDevOpsBoardLevel[] }>>
  readWorkItems: (args: {
    accountId: string
    scopes: AzureDevOpsScope[]
    offset?: number
    limit?: number
  }) => Promise<AzureDevOpsResult<{ page: AzureDevOpsWorkItemPage }>>
  countWorkItems: (args: {
    accountId: string
    scopes: AzureDevOpsScope[]
  }) => Promise<AzureDevOpsResult<{ count: AzureDevOpsWorkItemCount }>>
}
