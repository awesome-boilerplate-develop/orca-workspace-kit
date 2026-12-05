import { translate } from '@/i18n/i18n'
import type {
  AzureDevOpsAccount,
  AzureDevOpsCredentialInput,
  AzureDevOpsFailure,
  AzureDevOpsScope
} from '../../../../../../../shared/work-source/azure-devops-boards-types'
import type { WorkSourceScope } from '../../../../../../../shared/workspace-kit/workspace-instructions-config'
import {
  failure,
  type WorkSourceAccountOption,
  type WorkSourceFailure,
  type WorkSourceProvider
} from '../work-source-provider'

const api = (): typeof window.api.azureDevOpsBoards => window.api.azureDevOpsBoards

/** The form field each failure sits under, per the Boards client's `field`. */
const FIELD_KEYS: Record<AzureDevOpsFailure['field'], string> = {
  url: 'url',
  credential: 'token',
  'azure-cli': 'auth',
  scope: 'token',
  general: 'url'
}

function fail(error: AzureDevOpsFailure): WorkSourceFailure {
  return { ok: false, error: error.message, field: FIELD_KEYS[error.field] }
}

function accountOf(account: AzureDevOpsAccount): WorkSourceAccountOption {
  const who = account.user.email ?? account.user.displayName
  return {
    id: account.id,
    label: account.organization ?? new URL(account.url).host,
    detail: `${account.url.replace(/^https?:\/\//, '')} · ${who} · ${
      account.auth === 'azure-cli' ? 'Azure CLI' : 'PAT'
    }`,
    host: new URL(account.url).host,
    url: account.url,
    account: who,
    hosting: account.hosting,
    auth: account.auth,
    ...(account.signedIn ? {} : { expired: true })
  }
}

function credentialOf(values: Record<string, string>): AzureDevOpsCredentialInput {
  const server = values.hosting === 'server'
  const auth = server ? 'pat' : values.auth === 'azure-cli' ? 'azure-cli' : 'pat'
  return {
    hosting: server ? 'server' : 'services',
    url: values.url.trim(),
    auth,
    ...(auth === 'pat' ? { pat: values.token.trim() } : {})
  }
}

const projectsReadable = (count: number): string =>
  translate('workflow.setup.workSource.projectsReadable', '{{count}} projects readable', { count })

export async function azureScopeOf(
  accountId: string,
  scope: WorkSourceScope
): Promise<AzureDevOpsScope | null> {
  if (!scope.project) {
    return null
  }
  if (!scope.team) {
    return { project: scope.project }
  }
  if (!scope.board) {
    return { project: scope.project, team: scope.team }
  }
  const levels = await api().listBoardLevels({
    accountId,
    project: scope.project,
    team: scope.team
  })
  const board = levels.ok ? levels.levels.find((level) => level.name === scope.board) : undefined
  return { project: scope.project, team: scope.team, ...(board ? { boardId: board.id } : {}) }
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
          {
            value: 'services',
            label: translate('workflow.setup.workSource.azureServices', 'Services (cloud)')
          },
          {
            value: 'server',
            label: translate('workflow.setup.workSource.azureServer', 'Server (self-hosted)')
          }
        ]
      },
      {
        key: 'url',
        label: translate('workflow.setup.workSource.orgUrl', 'Organization or collection URL'),
        kind: 'text',
        placeholder: translate(
          'workflow.setup.workSource.azureUrlExample',
          'https://dev.azure.com/your-organization'
        )
      },
      {
        key: 'auth',
        label: translate('workflow.setup.workSource.signInWith', 'Sign in with'),
        kind: 'choice',
        initial: 'azure-cli',
        showWhen: [{ key: 'hosting', equals: 'services' }],
        hint: translate(
          'workflow.setup.workSource.azureCliHint',
          'Azure CLI uses the account az is signed in with. For several companies on one computer, a token per organization is simpler.'
        ),
        options: [
          {
            value: 'azure-cli',
            label: translate('workflow.setup.workSource.azureCli', 'Azure CLI (az login)')
          },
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
        showWhen: [
          { key: 'auth', equals: 'pat' },
          { key: 'hosting', equals: 'server' }
        ],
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
      hint: translate('workflow.setup.workSource.teamsFirst', 'Teams you belong to come first'),
      whole: translate('workflow.setup.workSource.allTeams', 'All teams')
    },
    {
      key: 'board',
      label: translate('workflow.setup.workSource.azureBoard', 'Board'),
      whole: translate('workflow.setup.workSource.allItems', 'All work items')
    }
  ],
  async remoteHint(ctx) {
    for (const remoteUrl of ctx.remotes) {
      const found = await api().detectRemote({ remoteUrl })
      if (found) {
        return {
          formValues: { hosting: found.hosting, url: found.url },
          accountIds: found.matchingAccountIds,
          project: found.project
        }
      }
    }
    return null
  },
  async listAccounts() {
    try {
      return { ok: true, value: (await api().listAccounts()).map(accountOf) }
    } catch (error) {
      return failure(error, 'Could not read the saved Azure DevOps accounts.')
    }
  },
  async testNew(values) {
    try {
      const result = await api().testConnection(credentialOf(values))
      if (!result.ok) {
        return fail(result)
      }
      const { user, projectCount } = result.verified
      return {
        ok: true,
        value: { who: `${user.email ?? user.displayName} · ${projectsReadable(projectCount)}` }
      }
    } catch (error) {
      return failure(error, 'Azure DevOps could not be reached.', 'url')
    }
  },
  async saveNew(values) {
    try {
      const result = await api().addAccount(credentialOf(values))
      return result.ok ? { ok: true, value: accountOf(result.account) } : fail(result)
    } catch (error) {
      return failure(error, 'Azure DevOps could not be reached.', 'url')
    }
  },
  async verify(account) {
    try {
      const result = await api().verifyAccount({ accountId: account.id })
      return result.ok
        ? { ok: true, value: { summary: projectsReadable(result.verified.projectCount) } }
        : { ok: false, error: result.message }
    } catch (error) {
      return failure(error, 'Azure DevOps could not be reached.')
    }
  },
  async listOptions(account, level, parents) {
    try {
      if (level === 'project') {
        const result = await api().listProjects({ accountId: account.id })
        return result.ok
          ? {
              ok: true,
              value: result.projects.map((project) => ({
                value: project.name,
                label: project.name
              }))
            }
          : { ok: false, error: result.message }
      }
      if (!parents.project) {
        return { ok: true, value: [] }
      }
      if (level === 'team') {
        const result = await api().listTeams({ accountId: account.id, project: parents.project })
        if (!result.ok) {
          return { ok: false, error: result.message }
        }
        const firstMember = result.teams.find((team) => team.isMember)
        return {
          ok: true,
          value: result.teams.map((team) => ({
            value: team.name,
            label: team.name,
            ...(team === firstMember ? { preselect: true } : {})
          }))
        }
      }
      if (!parents.team) {
        return { ok: true, value: [] }
      }
      const result = await api().listBoardLevels({
        accountId: account.id,
        project: parents.project,
        team: parents.team
      })
      return result.ok
        ? {
            ok: true,
            value: result.levels.map((entry) => ({
              value: entry.name,
              label: entry.name,
              ...(entry.isDefault ? { preselect: true } : {})
            }))
          }
        : { ok: false, error: result.message }
    } catch (error) {
      return failure(error, 'Azure DevOps could not be reached.')
    }
  },
  async countReadable(account, scope) {
    try {
      const resolved = await azureScopeOf(account.id, scope)
      if (!resolved) {
        return null
      }
      const result = await api().countWorkItems({ accountId: account.id, scopes: [resolved] })
      return result.ok ? result.count.total : null
    } catch {
      return null
    }
  }
}
