import type {
  WorkspaceInstructionsConfig,
  WorkspaceTeamDocs
} from './workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from './workspace-instructions-config'
import { oneLine } from './workspace-one-line'
import {
  assertWorkspaceRelativePath,
  workspaceRelativePathError,
  workspaceUrlError
} from './workspace-relative-path'

export type WorkspaceRuleLink = {
  /** Path under `.workspace/rules/`, e.g. `code-conventions.md`. */
  file: string
  when: string
}

/** `path` is root-relative with `/` separators. */
export type WorkspaceDocTarget = { path: string } | { url: string }

export type WorkspaceDocLink =
  /** A line already in the Docs section; re-emitted byte for byte. */
  | { line: string; target: WorkspaceDocTarget | null }
  /** A link the member just added; Orca renders it. */
  | { target: WorkspaceDocTarget; description: string }

export type WorkspaceInstructionsBodyInput = {
  workspaceName: string
  config: WorkspaceInstructionsConfig
  rules: readonly WorkspaceRuleLink[]
  docLinks: readonly WorkspaceDocLink[]
  /** The Every task section: rules every agent follows on every task (one line each, kept as given). */
  alwaysLines?: readonly string[]
  /** Repo folders holding an `AGENTS.md` (read at Apply); their line ends with the read-first sentence (H3). */
  agentsMdRepos?: readonly string[]
}

export const READ_AGENTS_MD_SENTENCE = 'Read its AGENTS.md first.'

export const PERSONAL_DOCS_LINE =
  'Personal docs: [.personal-docs/](../.personal-docs/) — stories, analysis, plans, NOW.md, evidence'
export const ALWAYS_HEADING = '## Every task'
/** The section's heading before the Rules pane (3.5); read so older files keep their lines. */
export const LEGACY_ALWAYS_HEADING = '## Always'
export const REPOSITORIES_HEADING = '## Repositories'
/** Written once under the heading when any folder repo has a remote; each Path line carries its own `· Remote:`. */
export const CLONE_INTRO_LINE =
  'If a folder is missing, clone its Remote into that path from the workspace root.'
export const SKILLS_HEADING = '## Skills and subagents'
export const SKILLS_PRIORITY_LINE =
  "When working in a repository, use its own skills and subagents first (linked here as `<prefix>-<name>`), then the workspace's, then your global ones."
export const RULES_HEADING = '## Rules — open the file when the situation matches'
export const DOCS_HEADING = '## Docs — open when the situation matches'
const SECTION_END_RE = /^#{1,2}[ \t]/
const LINK_START_RE = /^\s*[-*+]\s+\[(?:\\.|[^\]\\])*\]\(/

/** The lines Orca owns inside the generated block of `.workspace/instructions.md`. */
export function renderWorkspaceInstructionsBody(input: WorkspaceInstructionsBodyInput): string[] {
  const lines = ['', `# ${oneLine(input.workspaceName)} workspace`, '', PERSONAL_DOCS_LINE, '']
  // Kept out of the Docs list so no member link can be mistaken for it and dropped.
  if (input.config.docs.team) {
    lines.push(renderTeamDocsLine(input.config.docs.team), '')
  }
  const always = (input.alwaysLines ?? []).filter((line) => line.trim() !== '')
  if (always.length > 0) {
    lines.push(ALWAYS_HEADING, '', ...always, '')
  }
  lines.push(REPOSITORIES_HEADING, '')
  if (repositoriesHaveRemote(input.config.repos)) {
    lines.push(CLONE_INTRO_LINE, '')
  }
  const agentsMd = new Set(input.agentsMdRepos ?? [])
  for (const repo of input.config.repos) {
    lines.push(...renderRepositoryLines(repo, agentsMd.has(repo.path)))
  }
  if (input.config.repos.length === 0) {
    lines.push('- None yet.')
  }
  lines.push('')
  const skills = input.config.skills
  if (skills && (skills.copied.length > 0 || skills.linked.length > 0)) {
    lines.push(SKILLS_HEADING, '', SKILLS_PRIORITY_LINE, '')
  }
  if (input.rules.length > 0) {
    lines.push(RULES_HEADING, '')
    for (const rule of input.rules) {
      const file = assertWorkspaceRelativePath(rule.file)
      lines.push(
        withDescription(
          `- ${markdownLink(`rules/${file}`, `rules/${encodePath(file)}`)}`,
          rule.when
        )
      )
    }
    lines.push('')
  }
  if (input.docLinks.length > 0) {
    lines.push(DOCS_HEADING, '', ...input.docLinks.map(renderDocLink), '')
  }
  return lines
}

type ConfigRepo = WorkspaceInstructionsConfig['repos'][number]

export function repositoriesHaveRemote(repos: readonly ConfigRepo[]): boolean {
  return repos.some((repo) => repo.path !== WORKSPACE_ROOT_REPO_PATH && Boolean(repo.remote))
}

export const READ_AGENTS_MD_LINE = `  - Read its \`AGENTS.md\` first.`

/**
 * One repository entry (H3). A folder repo is a bullet with its description and sub-bullets:
 * ``- **<path>**: <what>`` / ``  - Path: [<path>/](../<path>) · Role: <roles>[ · Stack: <stack>][ · Repo knowledge: <target>]``
 * / ``  - Read its `AGENTS.md` first.``; `· Remote: <remote>` ends the Path line, and the section's clone sentence
 * ({@link CLONE_INTRO_LINE}) sits under the heading.
 * The single-repo `This repository` line is unchanged.
 */
export function renderRepositoryLines(repo: ConfigRepo, hasAgentsMd: boolean): string[] {
  const parts = repositoryLineParts(repo, hasAgentsMd)
  return [`${parts.prefix}${parts.what ? `: ${parts.what}` : ''}`, ...parts.details]
}

/** The entry cut around its description, so a view can edit the description alone. */
export function repositoryLineParts(
  repo: ConfigRepo,
  hasAgentsMd: boolean
): { prefix: string; what: string; details: string[] } {
  if (repo.path === WORKSPACE_ROOT_REPO_PATH) {
    const docs = repo.docs ? ` · repo knowledge: ${teamDocsTarget(repo.docs)}` : ''
    return {
      prefix: `${withDescription('- This repository', repo.roles.join(', '))}${docs}`,
      what: '',
      details: []
    }
  }
  const facts = [
    `Path: ${markdownLink(`${repo.path}/`, `../${encodePath(assertWorkspaceRelativePath(repo.path))}`)}`,
    repo.roles.length > 0 ? `Role: ${repo.roles.join(', ')}` : '',
    repo.stack ? `Stack: ${oneLine(repo.stack)}` : '',
    repo.docs ? `Repo knowledge: ${teamDocsTarget(repo.docs)}` : '',
    repo.remote ? `Remote: ${oneLine(repo.remote)}` : ''
  ].filter(Boolean)
  return {
    prefix: `- **${escapeBold(repo.path)}**`,
    what: repo.what ? oneLine(repo.what) : '',
    details: [`  - ${facts.join(' · ')}`, ...(hasAgentsMd ? [READ_AGENTS_MD_LINE] : [])]
  }
}

/** The entry as files saved before the current format wrote it: pre-H3, the one-line H3 form, and the `Missing?` sub-bullet. */
export function renderLegacyRepositoryLines(repo: ConfigRepo, hasAgentsMd: boolean): string[][] {
  const docs = repo.docs ? ` · repo knowledge: ${teamDocsTarget(repo.docs)}` : ''
  const roles = repo.roles.join(', ')
  const preH3 = `${withDescription(`- ${codeSpan(repo.path)}`, roles)}${docs}`
  const tail = [
    repo.remote ? `Clone from ${oneLine(repo.remote)} if missing.` : '',
    hasAgentsMd ? READ_AGENTS_MD_SENTENCE : ''
  ].filter(Boolean)
  const oneLineH3 = `- ${codeSpan(repo.path)}${repo.what ? ` (${oneLine(repo.what)})` : ''}: ../${repo.path}${roles ? ` — ${roles}` : ''}${docs}.${tail.length > 0 ? ` ${tail.join(' ')}` : ''}`
  const current = renderRepositoryLines({ ...repo, remote: undefined }, hasAgentsMd)
  const missingBullet = repo.remote
    ? [
        ...current.slice(0, 2),
        `  - Missing? From the workspace root: ${codeSpan(`git clone ${oneLine(repo.remote)} ${repo.path}`)}`,
        ...current.slice(2)
      ]
    : current
  return hasAgentsMd ? [[oneLineH3], missingBullet] : [[preH3], [oneLineH3], missingBullet]
}

/** Every non-blank line of one body section, as written. */
function sectionLines(generatedLines: readonly string[], heading: string): string[] {
  const start = generatedLines.indexOf(heading)
  if (start === -1) {
    return []
  }
  const lines: string[] = []
  for (const line of generatedLines.slice(start + 1)) {
    if (SECTION_END_RE.test(line)) {
      break
    }
    if (line.trim() !== '') {
      lines.push(line)
    }
  }
  return lines
}

/** Doc links live only in the body (D11), so every non-blank line of the Docs section comes back. */
export function readWorkspaceDocLinks(generatedLines: readonly string[]): WorkspaceDocLink[] {
  return sectionLines(generatedLines, DOCS_HEADING).map((line) => ({
    line,
    target: parseWorkspaceDocTarget(line)
  }))
}

/**
 * The Every task section lives only in the body, like the Docs section: its lines come back as written. A body with
 * the older "## Always" heading too (a hand migration) gives both sections' lines in file order, each line once, so
 * the next save writes them under the one heading without losing or repeating any.
 */
export function readWorkspaceAlwaysLines(generatedLines: readonly string[]): string[] {
  const lines: string[] = []
  const seen = new Set<string>()
  generatedLines.forEach((line, index) => {
    if (line !== ALWAYS_HEADING && line !== LEGACY_ALWAYS_HEADING) {
      return
    }
    for (const entry of sectionLines(generatedLines.slice(index), line)) {
      if (!seen.has(entry.trim())) {
        seen.add(entry.trim())
        lines.push(entry)
      }
    }
  })
  return lines
}

function renderDocLink(link: WorkspaceDocLink): string {
  if ('line' in link) {
    return link.line
  }
  if ('url' in link.target) {
    const error = workspaceUrlError(link.target.url)
    if (error) {
      throw new Error(`Unsafe doc link "${link.target.url}": ${error}`)
    }
    const url = /[<>]/.test(link.target.url) ? new URL(link.target.url).href : link.target.url
    return withDescription(`- ${markdownLink(url, url)}`, link.description)
  }
  const path = assertWorkspaceRelativePath(link.target.path)
  return withDescription(`- ${markdownLink(path, `../${encodePath(path)}`)}`, link.description)
}

function renderTeamDocsLine(team: WorkspaceTeamDocs): string {
  return `Team knowledge: ${teamDocsTarget(team)}`
}

/** Where team docs are, as the Team knowledge line and a repository's `· repo knowledge:` tail both write it. */
function teamDocsTarget(team: WorkspaceTeamDocs): string {
  if ('externalFolder' in team) {
    return `${codeSpan(team.externalFolder)} — outside the workspace`
  }
  const path =
    'folder' in team
      ? team.folder
      : [team.repo, team.path].filter((part) => part && part !== WORKSPACE_ROOT_REPO_PATH).join('/')
  const branch = 'repo' in team && team.branch ? ` — branch ${oneLine(team.branch)}` : ''
  if (path === '') {
    return `this repository${branch}`
  }
  const link = markdownLink(path, `../${encodePath(assertWorkspaceRelativePath(path))}`)
  return `${link}${branch}`
}

/** A Docs line's link target, as a root-relative path or URL; null when it has none Aurox can follow. */
export function parseWorkspaceDocTarget(line: string): WorkspaceDocTarget | null {
  const start = LINK_START_RE.exec(line)
  const destination = start ? readLinkDestination(line, start[0].length) : null
  if (!destination || destination.startsWith('/')) {
    return null
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(destination)) {
    return workspaceUrlError(destination) ? null : { url: destination }
  }
  // Links are relative to `.workspace/`, where instructions.md lives.
  const segments = ['.workspace']
  for (const segment of decodePath(destination.split('#')[0]).split('/')) {
    if (segment === '..') {
      if (segments.pop() === undefined) {
        return null
      }
    } else if (segment !== '.' && segment !== '') {
      segments.push(segment)
    }
  }
  const path = segments.join('/')
  return workspaceRelativePathError(path) ? null : { path }
}

/** CommonMark link destination: `<…>`, or raw text with balanced parentheses and `\` escapes. */
function readLinkDestination(line: string, from: number): string | null {
  let index = from
  while (line[index] === ' ' || line[index] === '\t') {
    index++
  }
  const angled = line[index] === '<'
  let depth = 0
  let out = ''
  for (index += angled ? 1 : 0; index < line.length; index++) {
    const character = line[index]
    if (character === '\\' && /[!-/:-@[-`{-~]/.test(line[index + 1] ?? '')) {
      out += line[++index]
    } else if (angled) {
      if (character === '>') {
        return out
      }
      if (character === '<') {
        return null
      }
      out += character
    } else if (character === ' ' || character === '\t') {
      break
    } else if (character === ')' && depth === 0) {
      break
    } else {
      depth += character === '(' ? 1 : character === ')' ? -1 : 0
      out += character
    }
  }
  return angled || depth !== 0 ? null : out
}

// Encode only what breaks a Markdown link destination or changes its meaning.
function encodePath(path: string): string {
  return path.replace(
    /[ \t#?%()<>[\]]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`
  )
}

function decodePath(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

function withDescription(item: string, description: string): string {
  const text = oneLine(description)
  return text ? `${item} — ${text}` : item
}

function escapeBold(value: string): string {
  return value.replace(/[\\*`[\]<]/g, (c) => `\\${c}`)
}

function codeSpan(value: string): string {
  return value.includes('`') ? `\`\` ${value} \`\`` : `\`${value}\``
}

function markdownLink(label: string, destination: string): string {
  const safeDestination = /[\s()]/.test(destination) ? `<${destination}>` : destination
  return `[${label.replace(/[[\]\\]/g, (c) => `\\${c}`)}](${safeDestination})`
}
