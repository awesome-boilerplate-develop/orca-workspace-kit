import type { MarkedBlockSpec } from './marked-block'
import { assertWorkspaceRelativePath } from './workspace-relative-path'

export const WORKSPACE_INSTRUCTIONS_PATH = '.workspace/instructions.md'

export const AGENTS_MD_INSTRUCTION =
  "**Before doing anything else:** if `.workspace/instructions.md` exists, read it first. It lists this workspace's repositories, rules and personal docs, and its rules override general habits."

/** Secret and personal-file patterns every multi-repo workspace root ignores (spec section 4). */
export const WORKSPACE_GITIGNORE_PATTERNS = [
  '.env',
  '.env.*',
  '!.env.example',
  '*.local.*',
  '.claude/settings.local.json'
] as const

/** Single-repo workspaces keep Orca's folders out of the team repo via `.git/info/exclude` (3.4b). */
export const LOCAL_EXCLUDE_PATTERNS = ['/.workspace/', '/.personal-docs/'] as const

export const MANAGED_BLOCK_LABEL = 'managed by Orca'

/** The one-line pointer at the top of the root `AGENTS.md` (D9). */
export function agentsMdBlock(): MarkedBlockSpec {
  return {
    syntax: 'html-comment',
    label: MANAGED_BLOCK_LABEL,
    lines: ['', AGENTS_MD_INSTRUCTION],
    placement: 'top'
  }
}

/** Only for the 3.8 exception: a Claude memory file that does not import `AGENTS.md` yet. */
export function claudeAgentsImportBlock(): MarkedBlockSpec {
  return {
    syntax: 'html-comment',
    label: MANAGED_BLOCK_LABEL,
    lines: ['@AGENTS.md'],
    placement: 'top'
  }
}

export function workspaceGitignoreBlock(repoPaths: readonly string[]): MarkedBlockSpec {
  const repoLines = repoPaths.map(
    (path) => `/${escapeGitignorePattern(assertWorkspaceRelativePath(path))}/`
  )
  return {
    syntax: 'hash-comment',
    label: MANAGED_BLOCK_LABEL,
    lines: [...repoLines, ...WORKSPACE_GITIGNORE_PATTERNS],
    placement: 'bottom'
  }
}

export function localExcludeBlock(): MarkedBlockSpec {
  return {
    syntax: 'hash-comment',
    label: MANAGED_BLOCK_LABEL,
    lines: [...LOCAL_EXCLUDE_PATTERNS],
    placement: 'bottom'
  }
}

// Repo names are literal; glob characters must not widen what git ignores.
function escapeGitignorePattern(path: string): string {
  return path.replace(/[*?[\]]/g, (character) => `\\${character}`)
}
