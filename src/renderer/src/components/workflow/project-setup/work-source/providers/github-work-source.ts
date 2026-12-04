import { translate } from '@/i18n/i18n'
import type { GhAuthAccount } from '../../../../../../../shared/github/accounts/auth-types'
import {
  parseRemoteLocation,
  workSourceProviderOfHost
} from '../../../../../../../shared/workflow/workspace-setup-work-source-remotes'
import {
  failure,
  type WorkSourceAccountOption,
  type WorkSourceContext,
  type WorkSourceProvider
} from '../work-source-provider'

const accountId = (account: Pick<GhAuthAccount, 'host' | 'user'>): string =>
  `${account.host}|${account.user}`

function accountOf(account: GhAuthAccount): WorkSourceAccountOption {
  return {
    id: accountId(account),
    label: `@${account.user}`,
    detail: `${account.host} · ${translate('workflow.setup.workSource.ghCli', 'GitHub CLI')}`,
    host: account.host,
    url: `https://${account.host}`,
    account: account.user,
    auth: 'cli'
  }
}

async function listGhAccounts(ctx: WorkSourceContext): Promise<GhAuthAccount[]> {
  const inventory = await window.api.gh.listBindableAccounts({
    repoPath: ctx.repoPath,
    repoId: ctx.repoId,
    refreshCapability: true
  })
  return inventory.accounts
}

function hostOf(account: { id: string }): string {
  return account.id.split('|')[0] ?? ''
}

function userOf(account: { id: string }): string {
  return account.id.split('|')[1] ?? ''
}

export const githubWorkSource: WorkSourceProvider = {
  id: 'github',
  name: 'GitHub',
  accountNoun: 'account',
  addForm: {
    kind: 'cli',
    title: translate('workflow.setup.workSource.githubAdd', 'Add GitHub account'),
    command: (host) => `gh auth login --hostname ${host}`,
    hostLabel: translate('workflow.setup.workSource.githubHost', 'GitHub host'),
    hostInitial: 'github.com',
    testLabel: translate('workflow.setup.workSource.checkSignIns', 'Check sign-ins'),
    hint: translate(
      'workflow.setup.workSource.githubCliHint',
      'Aurox uses the accounts of the GitHub CLI. Sign in with gh in a terminal; GitHub Enterprise hosts work too.'
    )
  },
  levels: [
    {
      key: 'project',
      label: translate('workflow.setup.workSource.githubRepo', 'GitHub repository')
    },
    {
      key: 'board',
      label: translate('workflow.setup.workSource.githubProject', 'GitHub Project'),
      whole: translate('workflow.setup.workSource.noProject', 'None (repository issues)')
    }
  ],
  async listAccounts(ctx) {
    try {
      return { ok: true, value: (await listGhAccounts(ctx)).map(accountOf) }
    } catch (error) {
      return failure(error, 'Could not read the GitHub CLI accounts.')
    }
  },
  async testNew(values, ctx) {
    try {
      const host = (values.host ?? 'github.com').trim()
      const found = (await listGhAccounts(ctx)).filter((account) => account.host === host)
      return found.length > 0
        ? { ok: true, value: { who: found.map((account) => `@${account.user}`).join(', ') } }
        : {
            ok: false,
            error: translate(
              'workflow.setup.workSource.ghNoAccount',
              'gh has no account on {{host}} yet. Run the command in a terminal, then check again.',
              { host }
            )
          }
    } catch (error) {
      return failure(error, 'gh is not installed.')
    }
  },
  async saveNew(values, ctx) {
    const host = (values.host ?? 'github.com').trim()
    const accounts = (await listGhAccounts(ctx)).filter((account) => account.host === host)
    const chosen = accounts.find((account) => account.active) ?? accounts.at(0)
    return chosen
      ? { ok: true, value: accountOf(chosen) }
      : failure(null, 'gh has no account on this host.')
  },
  async verify(account, ctx) {
    try {
      const result = await window.api.gh.validateAccountBinding({
        repoPath: ctx.repoPath,
        repoId: ctx.repoId,
        host: hostOf(account),
        user: userOf(account)
      })
      return result.ok
        ? { ok: true, value: {} }
        : failure(result.message, 'This GitHub CLI account cannot be used. Sign in again with gh.')
    } catch (error) {
      return failure(error, 'gh is not installed.')
    }
  },
  async listOptions(account, level, parents, ctx) {
    try {
      if (level === 'project') {
        const slugs = new Set<string>()
        for (const remote of new Set<string>(ctx.remotes)) {
          const location = parseRemoteLocation(remote)
          if (
            location?.host === hostOf(account) &&
            workSourceProviderOfHost(location.host) === 'github'
          ) {
            slugs.add(location.path.split('/').slice(0, 2).join('/'))
          }
        }
        return { ok: true, value: [...slugs].map((slug) => ({ value: slug, label: slug })) }
      }
      const result = await window.api.gh.listAccessibleProjects({ host: hostOf(account) })
      if (!result.ok) {
        return failure(result.error.message, 'GitHub Projects could not be listed.')
      }
      const owner = parents.project?.split('/')[0]
      return {
        ok: true,
        value: result.projects
          .filter((project) => !owner || project.owner.toLowerCase() === owner.toLowerCase())
          .map((project) => ({
            value: `${project.owner}/${project.title}`,
            label: project.title
          }))
      }
    } catch (error) {
      return failure(error, 'GitHub could not be reached.')
    }
  },
  async countReadable() {
    return null
  }
}
