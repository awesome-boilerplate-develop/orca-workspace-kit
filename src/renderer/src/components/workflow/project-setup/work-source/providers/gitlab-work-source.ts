import { translate } from '@/i18n/i18n'
import {
  parseRemoteLocation,
  workSourceProviderOfHost
} from '../../../../../../../shared/workflow/workspace-setup-work-source-remotes'
import { failure, type WorkSourceProvider } from '../work-source-provider'

export const gitlabWorkSource: WorkSourceProvider = {
  id: 'gitlab',
  name: 'GitLab',
  accountNoun: 'account',
  addForm: {
    kind: 'cli',
    title: translate('workflow.setup.workSource.gitlabAdd', 'Add GitLab account'),
    command: (host) => `glab auth login --hostname ${host}`,
    hostLabel: translate('workflow.setup.workSource.gitlabHost', 'GitLab host'),
    hostInitial: 'gitlab.com',
    testLabel: translate('workflow.setup.workSource.checkSignIns', 'Check sign-ins'),
    hint: translate(
      'workflow.setup.workSource.gitlabCliHint',
      'Aurox signs in through the GitLab CLI (glab). Self-hosted GitLab works too.'
    )
  },
  levels: [
    {
      key: 'project',
      label: translate('workflow.setup.workSource.gitlabProject', 'GitLab project or group')
    }
  ],
  async listAccounts() {
    try {
      const diagnostic = await window.api.gl.diagnoseAuth()
      if (!diagnostic.glabAvailable) {
        return { ok: true, value: [] }
      }
      const viewer = await window.api.gl.viewer()
      return {
        ok: true,
        value: diagnostic.hosts.map((host) => ({
          id: host,
          label: host,
          detail: translate('workflow.setup.workSource.glabCli', 'GitLab CLI'),
          host,
          url: `https://${host}`,
          ...(viewer && host === diagnostic.activeHost ? { account: viewer.username } : {}),
          auth: 'cli' as const
        }))
      }
    } catch (error) {
      return failure(error, 'Could not read the GitLab CLI sign-ins.')
    }
  },
  async testNew(values) {
    const host = (values.host ?? 'gitlab.com').trim()
    try {
      const diagnostic = await window.api.gl.diagnoseAuth()
      if (!diagnostic.glabAvailable) {
        return failure(
          null,
          translate(
            'workflow.setup.workSource.glabMissing',
            'glab is not installed. Install it, then sign in.'
          )
        )
      }
      return diagnostic.hosts.includes(host)
        ? { ok: true, value: { who: host } }
        : failure(
            null,
            translate(
              'workflow.setup.workSource.glabNoHost',
              'glab has no sign-in on {{host}} yet. Run the command in a terminal, then check again.',
              { host }
            )
          )
    } catch (error) {
      return failure(error, 'glab could not be checked.')
    }
  },
  async saveNew(values, ctx) {
    const host = (values.host ?? 'gitlab.com').trim()
    const listed = await gitlabWorkSource.listAccounts(ctx)
    if (!listed.ok) {
      return listed
    }
    const found = listed.value.find((account) => account.id === host)
    return found ? { ok: true, value: found } : failure(null, 'glab has no sign-in on this host.')
  },
  async verify() {
    try {
      const viewer = await window.api.gl.viewer()
      return viewer
        ? { ok: true, value: { summary: `@${viewer.username}` } }
        : failure(
            null,
            translate(
              'workflow.setup.workSource.glabSignedOut',
              'The GitLab CLI is signed out. Sign in again with glab.'
            )
          )
    } catch (error) {
      return failure(error, 'GitLab could not be reached.')
    }
  },
  async listOptions(account, _level, _parents, ctx) {
    const paths = new Set<string>()
    for (const remote of ctx.remotes) {
      const location = parseRemoteLocation(remote)
      if (location?.host === account.id && workSourceProviderOfHost(location.host) === 'gitlab') {
        paths.add(location.path)
      }
    }
    return { ok: true, value: [...paths].map((path) => ({ value: path, label: path })) }
  },
  boardUrl: (account, scope) =>
    account.url && scope.project ? `${account.url.replace(/\/+$/, '')}/${scope.project}` : null,
  async countReadable() {
    return null
  }
}
