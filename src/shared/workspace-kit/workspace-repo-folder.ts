// Where a repo or clone may live under the root. Comparisons are case-folded and NFC-normalized: a pure check cannot
// know the host's file system, and macOS/Windows fold case while APFS/HFS+ treat NFC and NFD spellings as one name.
import { WORKSPACE_ROOT_REPO_PATH } from './workspace-instructions-config'
import {
  AGENTS_MD_FILE,
  CLAUDE_MEMORY_FILES,
  GITIGNORE_FILE,
  PERSONAL_DOCS_DIR,
  WORKSPACE_DIR
} from './workspace-managed-blocks'
import {
  hasGitSegment,
  isWindowsShortNameOf,
  workspaceRelativePathError
} from './workspace-relative-path'

/** Root entries Orca owns; no repo or clone may live there, or setup would write into it. */
const RESERVED_ROOT_ENTRIES = [
  WORKSPACE_DIR,
  PERSONAL_DOCS_DIR,
  AGENTS_MD_FILE,
  GITIGNORE_FILE,
  '.git',
  ...CLAUDE_MEMORY_FILES
].map((entry) => entry.toLowerCase())

export const foldWorkspacePath = (path: string): string => path.normalize('NFC').toLowerCase()

function isInsideOrEqual(parent: string, path: string): boolean {
  const folded = foldWorkspacePath(path)
  const base = foldWorkspacePath(parent)
  return folded === base || folded.startsWith(`${base}/`)
}

/** Why a folder cannot hold a repo or clone: an unsafe path, a `.git` segment, Orca's own entries, or an overlap. */
export function workspaceRepoFolderError(path: string, taken: readonly string[]): string | null {
  if (path === WORKSPACE_ROOT_REPO_PATH) {
    return 'a multi-repo workspace lists its repos by folder'
  }
  const error = workspaceRelativePathError(path)
  if (error) {
    return error
  }
  if (hasGitSegment(path)) {
    return 'nothing may live inside .git'
  }
  const top = path.split('/')[0]
  const reserved = RESERVED_ROOT_ENTRIES.find(
    (entry) =>
      isInsideOrEqual(entry, path) ||
      isInsideOrEqual(path, entry) ||
      isWindowsShortNameOf(top, entry)
  )
  if (reserved) {
    return `${reserved} is Aurox's`
  }
  const overlap = taken.find(
    (other) => isInsideOrEqual(other, path) || isInsideOrEqual(path, other)
  )
  return overlap ? `overlaps ${overlap}` : null
}

/** A rule file name under `.workspace/rules/`: one level, `.md`, and a safe relative name. */
export function ruleFileError(file: string): string | null {
  if (file.includes('/')) {
    return 'rule files sit directly in .workspace/rules/'
  }
  if (!file.toLowerCase().endsWith('.md')) {
    return 'rule files end in .md'
  }
  return workspaceRelativePathError(file)
}
