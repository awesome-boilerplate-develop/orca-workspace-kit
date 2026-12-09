import type { MarkedBlockSpec } from './marked-block'
import { AGENTS_BLOCK_WORDING, IGNORE_BLOCK_WORDING } from './marked-block-wording'
import { skillPrefixIgnoreLines } from './skill-link-paths'
import { assertWorkspaceRelativePath } from './workspace-relative-path'

export const WORKSPACE_DIR = '.workspace'
export const WORKSPACE_INSTRUCTIONS_PATH = '.workspace/instructions.md'
export const WORKSPACE_RULES_DIR = '.workspace/rules'
/** The setup agent's draft files (3.12): the only thing written before Apply, removed after it or on Cancel (D5). */
export const WORKSPACE_SETUP_DRAFT_DIR = '.workspace/setup'
export const PERSONAL_DOCS_DIR = '.personal-docs'
export const PERSONAL_DOCS_STORIES_DIR = '.personal-docs/stories'
/** Folders Apply always creates; one left empty gets an empty `.gitkeep` so the root repo tracks the same layout. */
export const WORKSPACE_SKELETON_DIRS = [WORKSPACE_RULES_DIR, PERSONAL_DOCS_STORIES_DIR] as const
export const GITKEEP_FILE = '.gitkeep'
export const AGENTS_MD_FILE = 'AGENTS.md'
export const GITIGNORE_FILE = '.gitignore'
export const LOCAL_EXCLUDE_FILE = '.git/info/exclude'
export const CLAUDE_MEMORY_FILES = ['CLAUDE.md', 'CLAUDE.local.md'] as const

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

/** The one-line pointer at the top of the root `AGENTS.md` (D9). */
export function agentsMdBlock(): MarkedBlockSpec {
  return {
    syntax: 'html-comment',
    ...AGENTS_BLOCK_WORDING,
    lines: ['', AGENTS_MD_INSTRUCTION],
    placement: 'top'
  }
}

/** Only for the 3.8 exception: a Claude memory file that does not import `AGENTS.md` yet. */
export function claudeAgentsImportBlock(): MarkedBlockSpec {
  return {
    syntax: 'html-comment',
    ...AGENTS_BLOCK_WORDING,
    lines: ['@AGENTS.md'],
    placement: 'top'
  }
}

/** `skillPrefixes`: the Link prefixes of repos with repo-specific skills (3.6b); their links stay out of the root's Git. */
export function workspaceGitignoreBlock(
  repoPaths: readonly string[],
  skillPrefixes: readonly string[] = []
): MarkedBlockSpec {
  const repoLines = repoPaths.map(
    (path) => `/${escapeGitignorePattern(assertWorkspaceRelativePath(path))}/`
  )
  return {
    syntax: 'hash-comment',
    ...IGNORE_BLOCK_WORDING,
    lines: [
      ...repoLines,
      ...WORKSPACE_GITIGNORE_PATTERNS,
      ...skillPrefixIgnoreLines(skillPrefixes)
    ],
    placement: 'bottom'
  }
}

/** `cloneFolders`: team docs cloned into the root (3.6); the repository's own Git must never list them. */
export function localExcludeBlock(cloneFolders: readonly string[] = []): MarkedBlockSpec {
  return {
    syntax: 'hash-comment',
    ...IGNORE_BLOCK_WORDING,
    lines: [
      ...LOCAL_EXCLUDE_PATTERNS,
      ...cloneFolders.map((path) => `/${assertWorkspaceRelativePath(path)}/`)
    ],
    placement: 'bottom'
  }
}

// Repo names are literal; glob characters must not widen what git ignores.
function escapeGitignorePattern(path: string): string {
  return path.replace(/[*?[\]]/g, (character) => `\\${character}`)
}
