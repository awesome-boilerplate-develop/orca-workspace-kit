import { isWindowsAbsolutePathLike } from '../file-access/cross-platform-path'

// Escape rules plus Windows constructs that redirect a write on any host: `:` (drive, alternate
// data stream) and a trailing `.` or space (Windows trims it). Other Windows name limits are not checked.
export function workspaceRelativePathError(value: string): string | null {
  if (value.includes('\\')) {
    return 'path must use / separators'
  }
  if (hasControlCharacter(value)) {
    return 'path contains a control character'
  }
  if (value.includes(':')) {
    return 'path must not contain ":"'
  }
  for (const segment of value.split('/')) {
    if (segment === '' || segment === '.' || segment === '..') {
      return 'path must be relative to the workspace root, without empty, . or .. segments'
    }
    if (segment.endsWith('.') || segment.endsWith(' ')) {
      return 'path segments must not end with "." or a space'
    }
  }
  return null
}

export class UnsafeWorkspacePathError extends Error {
  constructor(
    readonly path: string,
    readonly reason: string
  ) {
    super(`Unsafe workspace path "${path}": ${reason}`)
    this.name = 'UnsafeWorkspacePathError'
  }
}

export function assertWorkspaceRelativePath(value: string): string {
  const error = workspaceRelativePathError(value)
  if (error) {
    throw new UnsafeWorkspacePathError(value, error)
  }
  return value
}

/** Team docs may live outside the root (spec 3.6), so this one path is absolute instead. */
export function externalFolderPathError(value: string): string | null {
  if (hasControlCharacter(value)) {
    return 'path contains a control character'
  }
  // A URL (`smb://…`) is not absolute, so it is refused here; `user@` in a folder name is fine.
  if (!value.startsWith('/') && !isWindowsAbsolutePathLike(value)) {
    return 'path must be an absolute folder path'
  }
  const server = /^(?:\/\/|\\\\)([^/\\]*)/.exec(value)?.[1]
  if (server?.includes('@')) {
    return 'network path must not carry a user name or password'
  }
  return null
}

/** Strict rule for links and board URLs: http(s), no user name or password (P9). */
export function workspaceUrlError(value: string): string | null {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return 'not a valid URL'
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return 'URL must use http or https'
  }
  if (url.username !== '' || url.password !== '') {
    return 'URL must not contain credentials'
  }
  return null
}

/** Team docs clone URL: http(s) without any user info, or ssh / `user@host:path` with a user name only. */
export function workspaceCloneUrlError(value: string): string | null {
  if (/^[^\s/@:]+@[^\s/@:]+:[^\s/][^\s]*$/.test(value)) {
    return null
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return 'not a valid clone URL'
  }
  if (url.protocol === 'ssh:') {
    return url.password === '' ? null : 'clone URL must not contain a password'
  }
  // A token can sit in the user-name slot of an https URL; Step 5 strips user info before saving.
  return workspaceUrlError(value)
}

function hasControlCharacter(value: string): boolean {
  return [...value].some((character) => character.charCodeAt(0) < 0x20)
}
