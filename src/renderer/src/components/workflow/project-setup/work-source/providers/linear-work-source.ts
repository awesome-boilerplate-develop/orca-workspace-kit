import { translate } from '@/i18n/i18n'
import type { LinearWorkspace } from '../../../../../../../shared/linear/workspace-types'
import {
  failure,
  type WorkSourceAccountOption,
  type WorkSourceProvider
} from '../work-source-provider'

function accountOf(workspace: LinearWorkspace, expired: boolean): WorkSourceAccountOption {
  const key = workspace.organizationUrlKey
  return {
    id: workspace.id,
    label: workspace.organizationName,
    detail: `${workspace.displayName} · ${translate('workflow.setup.workSource.linearKey', 'Linear workspace · API key')}`,
    url: key ? `https://linear.app/${key}` : undefined,
    account: key ?? workspace.organizationName,
    auth: 'api-key',
    ...(expired ? { expired: true } : {})
  }
}

async function savedWorkspaces(): Promise<{ list: LinearWorkspace[]; credentialError?: string }> {
  const status = await window.api.linear.status()
  return { list: status.workspaces ?? [], credentialError: status.credentialError }
}

export const linearWorkSource: WorkSourceProvider = {
  id: 'linear',
  name: 'Linear',
  accountNoun: 'workspace',
  addForm: {
    kind: 'fields',
    title: translate('workflow.setup.workSource.linearAdd', 'Add Linear workspace'),
    testLabel: translate('workflow.setup.workSource.testKey', 'Test key'),
    fields: [
      {
        key: 'apiKey',
        label: translate('workflow.setup.workSource.apiKeyField', 'API key'),
        kind: 'secret',
        tokenLink: 'https://linear.app/settings/account/security',
        hint: translate('workflow.setup.workSource.linearHint', 'One key per Linear workspace.')
      }
    ]
  },
  levels: [
    { key: 'team', label: translate('workflow.setup.workSource.linearTeam', 'Linear team') },
    {
      key: 'project',
      label: translate('workflow.setup.workSource.linearProject', 'Linear project'),
      whole: translate('workflow.setup.workSource.allProjects', 'All projects')
    }
  ],
  async listAccounts() {
    try {
      const { list, credentialError } = await savedWorkspaces()
      return {
        ok: true,
        value: list.map((entry) => accountOf(entry, credentialError !== undefined))
      }
    } catch (error) {
      return failure(error, 'Could not read the saved Linear workspaces.')
    }
  },
  // Linear has no check that keeps nothing: signing in saves the workspace on this computer.
  async testNew(values) {
    try {
      const result = await window.api.linear.connect({ apiKey: values.apiKey.trim() })
      return result.ok
        ? {
            ok: true,
            value: { who: `${result.viewer.displayName} · ${result.viewer.organizationName}` }
          }
        : { ok: false, error: result.error }
    } catch (error) {
      return failure(error, 'Linear could not be reached.')
    }
  },
  async saveNew(values) {
    const tested = await linearWorkSource.testNew(values, { repoPath: '', repoId: '', remotes: [] })
    if (!tested.ok) {
      return tested
    }
    const { list } = await savedWorkspaces()
    const workspace = list.at(-1)
    return workspace
      ? { ok: true, value: accountOf(workspace, false) }
      : failure(null, 'The workspace was not saved.')
  },
  async verify(account) {
    try {
      const result = await window.api.linear.testConnection({ workspaceId: account.id })
      return result.ok ? { ok: true, value: {} } : { ok: false, error: result.error }
    } catch (error) {
      return failure(error, 'Linear could not be reached.')
    }
  },
  async listOptions(account, level) {
    try {
      if (level === 'team') {
        const teams = await window.api.linear.listTeams({ workspaceId: account.id })
        return { ok: true, value: teams.map((team) => ({ value: team.key, label: team.name })) }
      }
      const { items } = await window.api.linear.listProjects({
        workspaceId: account.id,
        limit: 100
      })
      return {
        ok: true,
        value: items.map((project) => ({ value: project.name, label: project.name }))
      }
    } catch (error) {
      return failure(error, 'Linear could not be reached.')
    }
  },
  boardUrl: (account, scope) =>
    account.url && scope.team
      ? `${account.url.replace(/\/+$/, '')}/team/${encodeURIComponent(scope.team)}/active`
      : null,
  async countReadable() {
    return null
  }
}
