// 3.7 Detected: which Work Source a repository remote points at (the member still chooses).
import type { WorkSourceProviderId } from '../workspace-kit/workspace-instructions-config'

export type RemoteLocation = { host: string; path: string }

/** Host and path of an https, ssh or scp-style remote; null when it is none of them. */
export function parseRemoteLocation(remote: string): RemoteLocation | null {
  const text = remote.trim()
  const scp = /^(?:[^\s/@:]+@)?([^\s/@:]+):(?!\/\/)([^\s]*)$/.exec(text)
  if (scp && !/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    return { host: scp[1].toLowerCase(), path: scp[2].replace(/\.git$/, '').replace(/^\/+/, '') }
  }
  try {
    const url = new URL(text)
    return {
      host: url.hostname.toLowerCase(),
      path: url.pathname.replace(/\.git$/, '').replace(/^\/+|\/+$/g, '')
    }
  } catch {
    return null
  }
}

export function workSourceProviderOfHost(host: string): WorkSourceProviderId | null {
  if (
    host === 'dev.azure.com' ||
    host.endsWith('.visualstudio.com') ||
    host === 'ssh.dev.azure.com'
  ) {
    return 'azure-devops'
  }
  if (host === 'github.com' || host.startsWith('github.')) {
    return 'github'
  }
  return host === 'gitlab.com' || host.startsWith('gitlab.') ? 'gitlab' : null
}

export type DetectedWorkSource = {
  provider: WorkSourceProviderId
  /** The repositories whose remotes pointed at it, and one of the remotes for the reason line. */
  repos: string[]
  remote: string
}

/** The first provider the repo remotes point at, in repo order, with every repo that agrees. */
export function detectWorkSource(
  repos: readonly { name: string; remoteUrl: string | null }[]
): DetectedWorkSource | null {
  let found: DetectedWorkSource | null = null
  for (const repo of repos) {
    const location = repo.remoteUrl ? parseRemoteLocation(repo.remoteUrl) : null
    const provider = location ? workSourceProviderOfHost(location.host) : null
    if (!location || !provider) {
      continue
    }
    if (!found) {
      found = { provider, repos: [repo.name], remote: `${location.host}/${location.path}` }
    } else if (found.provider === provider) {
      found.repos.push(repo.name)
    }
  }
  return found
}
