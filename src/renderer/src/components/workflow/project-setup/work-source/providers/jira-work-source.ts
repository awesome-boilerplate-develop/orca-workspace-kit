import { translate } from '@/i18n/i18n'
import type { JiraSite } from '../../../../../../../shared/jira/jira-types'
import {
  failure,
  type WorkSourceAccountOption,
  type WorkSourceProvider
} from '../work-source-provider'

function siteHost(siteUrl: string): string {
  try {
    return new URL(siteUrl).host
  } catch {
    return siteUrl
  }
}

function accountOf(site: JiraSite, expired: boolean): WorkSourceAccountOption {
  const server = site.authType === 'server'
  const host = siteHost(site.siteUrl)
  const who = site.email || site.displayName
  return {
    id: site.id,
    label: host,
    detail: server
      ? `${translate('workflow.setup.workSource.selfHosted', 'self-hosted')} · PAT`
      : `${who} · ${translate('workflow.setup.workSource.apiToken', 'API token')}`,
    host,
    url: site.siteUrl,
    account: who,
    hosting: server ? 'self-hosted' : 'cloud',
    auth: server ? 'pat' : 'api-token',
    ...(expired ? { expired: true } : {})
  }
}

async function savedSites(): Promise<{ sites: JiraSite[]; credentialError?: string }> {
  const status = await window.api.jira.status()
  return { sites: status.sites ?? [], credentialError: status.credentialError }
}

function connectArgs(
  values: Record<string, string>
): Parameters<typeof window.api.jira.connect>[0] {
  const server = values.hosting === 'self-hosted'
  return {
    siteUrl: values.siteUrl.trim(),
    email: server ? '' : values.email.trim(),
    apiToken: values.token.trim(),
    authType: server ? 'server' : 'cloud'
  }
}

export const jiraWorkSource: WorkSourceProvider = {
  id: 'jira',
  name: 'Jira',
  accountNoun: 'site',
  addForm: {
    kind: 'fields',
    title: translate('workflow.setup.workSource.jiraAdd', 'Add Jira site'),
    testLabel: translate('workflow.setup.workSource.testConnection', 'Test connection'),
    fields: [
      {
        key: 'hosting',
        label: translate('workflow.setup.workSource.hosting', 'Hosting'),
        kind: 'choice',
        initial: 'cloud',
        options: [
          { value: 'cloud', label: translate('workflow.setup.workSource.jiraCloud', 'Jira Cloud') },
          {
            value: 'self-hosted',
            label: translate('workflow.setup.workSource.jiraServer', 'Self-hosted')
          }
        ]
      },
      {
        key: 'siteUrl',
        label: translate('workflow.setup.workSource.siteUrl', 'Site URL'),
        kind: 'text',
        placeholder: translate(
          'workflow.setup.workSource.jiraUrlExample',
          'https://acme.atlassian.net'
        )
      },
      {
        key: 'email',
        label: translate('workflow.setup.workSource.email', 'Email'),
        kind: 'text',
        half: true,
        showWhen: [{ key: 'hosting', equals: 'cloud' }]
      },
      {
        key: 'token',
        label: translate('workflow.setup.workSource.apiTokenField', 'API token'),
        kind: 'secret',
        half: true,
        tokenLink: 'https://id.atlassian.com/manage-profile/security/api-tokens',
        hint: translate(
          'workflow.setup.workSource.jiraTokenHint',
          'Self-hosted Jira: use the server URL and a personal access token instead.'
        )
      }
    ]
  },
  levels: [
    { key: 'project', label: translate('workflow.setup.workSource.jiraProject', 'Jira project') },
    {
      key: 'board',
      label: translate('workflow.setup.workSource.jiraBoard', 'Board or filter'),
      whole: translate('workflow.setup.workSource.wholeProject', 'Whole project')
    }
  ],
  async listAccounts() {
    try {
      const { sites, credentialError } = await savedSites()
      return {
        ok: true,
        value: sites.map((site) => accountOf(site, credentialError !== undefined))
      }
    } catch (error) {
      return failure(error, 'Could not read the saved Jira sites.')
    }
  },
  // Jira has no check that keeps nothing: signing in saves the site on this computer.
  async testNew(values) {
    try {
      const result = await window.api.jira.connect(connectArgs(values))
      return result.ok
        ? { ok: true, value: { who: result.viewer.email ?? result.viewer.displayName } }
        : { ok: false, error: result.error }
    } catch (error) {
      return failure(error, 'Jira could not be reached.')
    }
  },
  async saveNew(values) {
    const result = await jiraWorkSource.testNew(values, { repoPath: '', repoId: '', remotes: [] })
    if (!result.ok) {
      return result
    }
    const { sites } = await savedSites()
    const url = values.siteUrl.trim().replace(/\/+$/, '')
    const site = sites.find((entry) => entry.siteUrl.replace(/\/+$/, '') === url) ?? sites.at(-1)
    return site
      ? { ok: true, value: accountOf(site, false) }
      : failure(null, 'The site was not saved.')
  },
  async verify(account) {
    try {
      const result = await window.api.jira.testConnection({ siteId: account.id })
      if (!result.ok) {
        return { ok: false, error: result.error }
      }
      const projects = await window.api.jira.listProjects({ siteId: account.id })
      return {
        ok: true,
        value: {
          summary: translate(
            'workflow.setup.workSource.projectsReadable',
            '{{count}} projects readable',
            {
              count: projects.length
            }
          )
        }
      }
    } catch (error) {
      return failure(error, 'Jira could not be reached.')
    }
  },
  async listOptions(account, level) {
    try {
      if (level === 'project') {
        const projects = await window.api.jira.listProjects({ siteId: account.id })
        return {
          ok: true,
          value: projects.map((project) => ({
            value: project.key,
            label: `${project.key} · ${project.name}`
          }))
        }
      }
      const siteId = account.id
      const { filters } = await window.api.jira.listFavouriteFilters({ siteId })
      return {
        ok: true,
        value: filters.map((filter) => ({
          value: `Filter: ${filter.name}`,
          label: translate('workflow.setup.workSource.jiraFilter', 'Filter: {{name}}', {
            name: filter.name
          })
        }))
      }
    } catch (error) {
      return failure(error, 'Jira could not be reached.')
    }
  },
  boardUrl: (account, scope) =>
    account.url && scope.project
      ? `${account.url.replace(/\/+$/, '')}/browse/${encodeURIComponent(scope.project)}`
      : null,
  async countReadable(account, scope) {
    if (!scope.project) {
      return null
    }
    try {
      const issues = await window.api.jira.searchIssues({
        jql: `project = "${scope.project.replace(/"/g, '')}"`,
        limit: 100,
        siteId: account.id
      })
      return issues.length
    } catch {
      return null
    }
  }
}
