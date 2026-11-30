// Setup URLs may be pasted with credentials; none may reach the persisted draft, a persisted op, a fact or an error.
import { isAzureDevOpsOrgUser } from '../workspace-kit/workspace-relative-path'

/**
 * The credential-free form to keep: trimmed and parsed once; password, query and fragment dropped; a user name kept
 * only for ssh, `user@host:path`, or the Azure DevOps org form. Unparseable text loses anything that looks like user
 * info or a query (the validator then reports it).
 */
export function sanitizeSetupUrl(raw: string): string {
  const value = raw.trim()
  const scp = /^([^\s/@:]+)(?::[^\s/@]*)?@([^\s/@:]+:[^\s]*)$/.exec(value)
  if (scp && !/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    return `${scp[1]}@${scp[2]}`
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return value.replace(/\/\/[^\s/@]*@/, '//').replace(/[?#].*$/, '')
  }
  url.password = ''
  if (url.protocol !== 'ssh:') {
    url.search = ''
    url.hash = ''
    let keepUser = false
    try {
      keepUser = isAzureDevOpsOrgUser(url)
    } catch {
      keepUser = false
    }
    if (!keepUser) {
      url.username = ''
    }
  }
  return url.href
}

/** Error text from Git or a host can echo the URL: hide user info and query strings of every URL in it. */
export function redactUrlCredentials(text: string): string {
  return text
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1***@')
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/[^\s?#]*)\?[^\s]*/gi, '$1?***')
}

/** Two remotes name the same repository: scheme, user info, a trailing `/` or `.git` and host case aside. */
export function sameCloneOrigin(left: string, right: string): boolean {
  return cloneOriginKey(left) === cloneOriginKey(right)
}

function cloneOriginKey(value: string): string {
  const trimmed = value
    .trim()
    .replace(/\/+$/, '')
    .replace(/\.git$/i, '')
  const scp = /^(?:[^\s/@:]+@)?([^\s/@:]+):(.+)$/.exec(trimmed)
  if (scp && !/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    return `${scp[1].toLowerCase()}/${scp[2].replace(/^\/+/, '')}`
  }
  try {
    const url = new URL(trimmed)
    const port = url.port ? `:${url.port}` : ''
    return `${url.hostname.toLowerCase()}${port}/${url.pathname.replace(/^\/+/, '')}`
  } catch {
    return trimmed
  }
}
