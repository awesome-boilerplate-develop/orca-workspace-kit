// A link copied from a Git host's branch page (…/tree/<branch>/<folder>) names a repository, a branch and a folder.
// Pure: the branch/folder split needs the repository's real branch names, which the caller may supply.
import { sanitizeSetupUrl } from './workspace-setup-url'

export type BrowseUrl = {
  /** The repository URL without the branch page part. */
  repoUrl: string
  /** Everything after the page keyword, decoded: the branch and the folder (or file) path run together. */
  segments: string[]
  /** A file page: the last segment is a file, so the folder stops before it. */
  file: boolean
}

export type BrowseSplit = { branch: string; folder: string | null }

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

/** GitHub `tree|blob`, GitLab `-/tree|blob`, Gitea `src/branch`, Bitbucket `src`; null for any other URL. */
export function parseBrowseUrl(raw: string): BrowseUrl | null {
  let url: URL
  try {
    url = new URL(sanitizeSetupUrl(raw))
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null
  }
  const parts = url.pathname.split('/').filter((part) => part !== '')
  const found = pageStart(parts)
  if (!found) {
    return null
  }
  const decoded = parts.slice(found.refAt).map(decodeSegment)
  if (decoded.some((part) => part === null || part === '')) {
    return null
  }
  return {
    repoUrl: `${url.protocol}//${url.host}/${parts.slice(0, found.repoEnd).join('/')}`,
    segments: decoded.filter((part): part is string => part !== null),
    file: found.file
  }
}

function pageStart(parts: string[]): { repoEnd: number; refAt: number; file: boolean } | null {
  const dash = parts.indexOf('-')
  if (dash >= 2 && (parts[dash + 1] === 'tree' || parts[dash + 1] === 'blob')) {
    return parts.length > dash + 2
      ? { repoEnd: dash, refAt: dash + 2, file: parts[dash + 1] === 'blob' }
      : null
  }
  if (parts.length < 4) {
    return null
  }
  if (parts[2] === 'tree' || parts[2] === 'blob') {
    return { repoEnd: 2, refAt: 3, file: parts[2] === 'blob' }
  }
  if (parts[2] === 'src' && parts[3] === 'branch') {
    return parts.length > 4 ? { repoEnd: 2, refAt: 4, file: false } : null
  }
  return parts[2] === 'src' ? { repoEnd: 2, refAt: 3, file: false } : null
}

/**
 * Branch and folder of a link. With the repository's branch names the longest one that prefixes the path wins;
 * without them (or when none matches) the first segment is the branch and the rest the folder.
 */
export function splitBrowseRef(
  link: Pick<BrowseUrl, 'segments' | 'file'>,
  branches: readonly string[] | null
): BrowseSplit {
  const room = link.segments.length - (link.file ? 1 : 0)
  const known = new Set(branches ?? [])
  let take = Math.min(1, link.segments.length)
  for (let count = room; count >= 1; count--) {
    if (known.has(link.segments.slice(0, count).join('/'))) {
      take = count
      break
    }
  }
  const folder = link.segments.slice(take, link.file ? -1 : undefined).join('/')
  return {
    branch: link.segments.slice(0, take).join('/'),
    folder: folder === '' ? null : folder
  }
}

/** Whether more than one split is possible, so the host's branch names could change the answer. */
export function browseSplitIsAmbiguous(link: Pick<BrowseUrl, 'segments' | 'file'>): boolean {
  return link.segments.length - (link.file ? 1 : 0) > 1
}
