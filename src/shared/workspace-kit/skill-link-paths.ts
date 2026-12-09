// Names and root paths of the skills and subagents Aurox copies or links into `<root>/.claude/` (spec 3.6b, section 4).
export type SkillItemKind = 'skill' | 'agent'

export const CLAUDE_SKILLS_DIR = '.claude/skills'
export const CLAUDE_AGENTS_DIR = '.claude/agents'

const NAME_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const MAX_NAME_SEGMENTS = 4

/**
 * Why `name` cannot be linked or copied. A skill is its folder name. A subagent is its file name without `.md`, with
 * the folders it sits in under `.claude/agents/` (`reviewers/framework`), written with `/`.
 */
export function skillItemNameError(kind: SkillItemKind, name: string): string | null {
  const segments = name.split('/')
  if (kind === 'skill' && segments.length !== 1) {
    return 'a skill name is one folder name'
  }
  if (segments.length > MAX_NAME_SEGMENTS) {
    return 'too many folders'
  }
  for (const segment of segments) {
    if (!NAME_SEGMENT.test(segment) || segment.endsWith('.') || segment.includes('..')) {
      return 'use letters, digits, . _ - only'
    }
  }
  return null
}

/** A subagent file in the root's flat `agents/` folder: nested folders join into the name. */
function flatName(name: string): string {
  return name.replace(/\//g, '-')
}

/** Where the item sits in a repo, relative to the repo. */
export function repoSkillItemPath(kind: SkillItemKind, name: string): string {
  return kind === 'skill' ? `${CLAUDE_SKILLS_DIR}/${name}` : `${CLAUDE_AGENTS_DIR}/${name}.md`
}

/** Where a copy lands in the root, relative to the root. */
export function rootCopyPath(kind: SkillItemKind, name: string): string {
  return kind === 'skill'
    ? `${CLAUDE_SKILLS_DIR}/${name}`
    : `${CLAUDE_AGENTS_DIR}/${flatName(name)}.md`
}

/** Where a link lands in the root, relative to the root: `<prefix>-<name>`. */
export function rootLinkPath(kind: SkillItemKind, prefix: string, name: string): string {
  return kind === 'skill'
    ? `${CLAUDE_SKILLS_DIR}/${prefix}-${name}`
    : `${CLAUDE_AGENTS_DIR}/${prefix}-${flatName(name)}.md`
}

/** The name a skill or subagent is invoked by when linked, shown to the member (`/autotest-generate-test`). */
export function linkedInvocationName(prefix: string, name: string): string {
  return `${prefix}-${flatName(name)}`
}

/** The root `.claude` folder an item's links and copies sit in. */
export function rootClaudeFolder(kind: SkillItemKind): string {
  return kind === 'skill' ? CLAUDE_SKILLS_DIR : CLAUDE_AGENTS_DIR
}

/** `.gitignore` lines of the Aurox block for each prefix that has links (section 4). */
export function skillPrefixIgnoreLines(prefixes: readonly string[]): string[] {
  return [...new Set(prefixes)]
    .sort()
    .flatMap((prefix) => [
      `${CLAUDE_SKILLS_DIR}/${prefix}-*`,
      `${CLAUDE_AGENTS_DIR}/${prefix}-*.md`
    ])
}
