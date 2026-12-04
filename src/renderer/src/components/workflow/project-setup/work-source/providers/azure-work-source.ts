import { translate } from '@/i18n/i18n'
import type { WorkSourceProvider } from '../work-source-provider'

// The Boards client (part 1) is not wired in yet: the step shows the provider and says so when it is used.
const notWired = {
  ok: false as const,
  error: translate(
    'workflow.setup.workSource.azureSoon',
    'Azure DevOps boards cannot be read in this build yet.'
  )
}

export const azureWorkSource: WorkSourceProvider = {
  id: 'azure-devops',
  name: 'Azure DevOps',
  accountNoun: 'organization',
  addForm: {
    kind: 'fields',
    title: translate('workflow.setup.workSource.azureAdd', 'Add Azure DevOps organization'),
    testLabel: translate('workflow.setup.workSource.testConnection', 'Test connection'),
    fields: [
      {
        key: 'hosting',
        label: translate('workflow.setup.workSource.hosting', 'Hosting'),
        kind: 'choice',
        initial: 'services',
        options: [
          { value: 'services', label: 'Services (cloud)' },
          { value: 'server', label: 'Server (self-hosted)' }
        ]
      },
      {
        key: 'url',
        label: translate('workflow.setup.workSource.orgUrl', 'Organization URL'),
        kind: 'text',
        placeholder: 'https://dev.azure.com/your-organization'
      },
      {
        key: 'auth',
        label: translate('workflow.setup.workSource.signInWith', 'Sign in with'),
        kind: 'choice',
        initial: 'pat',
        showWhen: { key: 'hosting', equals: 'services' },
        options: [
          { value: 'azure-cli', label: 'Azure CLI (az login)' },
          {
            value: 'pat',
            label: translate('workflow.setup.workSource.pat', 'Personal access token')
          }
        ]
      },
      {
        key: 'token',
        label: translate('workflow.setup.workSource.patField', 'Personal access token'),
        kind: 'secret',
        tokenLink:
          'https://learn.microsoft.com/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate',
        hint: translate('workflow.setup.workSource.patHint', 'Needs the Work Items (Read) scope.')
      }
    ]
  },
  levels: [
    {
      key: 'project',
      label: translate('workflow.setup.workSource.azureProject', 'Azure DevOps project')
    },
    {
      key: 'team',
      label: translate('workflow.setup.workSource.azureTeam', 'Team'),
      whole: translate('workflow.setup.workSource.allTeams', 'All teams')
    },
    {
      key: 'board',
      label: translate('workflow.setup.workSource.azureBoard', 'Board'),
      whole: translate('workflow.setup.workSource.allItems', 'All work items')
    }
  ],
  async listAccounts() {
    return { ok: true, value: [] }
  },
  async testNew() {
    return notWired
  },
  async saveNew() {
    return notWired
  },
  async verify() {
    return notWired
  },
  async listOptions() {
    return notWired
  },
  async countReadable() {
    return null
  }
}
