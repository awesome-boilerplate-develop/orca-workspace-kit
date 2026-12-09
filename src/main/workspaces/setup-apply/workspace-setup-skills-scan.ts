// `skills-scan` (spec 3.6b): what each listed repo holds in `.claude/skills` and `.claude/agents`, what the root's
// `.claude/` has, and other tools' folders. Read-only; works on the host that owns the root.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  SKILLS_MAX_ITEMS,
  type WorkspaceSetupSkillFound,
  type WorkspaceSetupSkillsScan
} from '../../../shared/workflow/workspace-setup-skills-types'
import {
  CLAUDE_AGENTS_DIR,
  CLAUDE_SKILLS_DIR,
  repoSkillItemPath,
  type SkillItemKind
} from '../../../shared/workspace-kit/skill-link-paths'
import { lstatOrNull, resolveContainedPath } from './workspace-setup-containment'
import { gitText } from './workspace-setup-host-reads'
import type { GitRuntimeOptions } from '../../git/command-runner/git-runtime-options'
import {
  findSecretInSkillItem,
  readRepoSkillItem,
  repoClaudeFolder,
  resolveRepoFolder,
  skillItemShownBase,
  skillItemSignature
} from './workspace-setup-skill-files'

const OTHER_TOOL_FOLDERS = [
  '.github/skills',
  '.github/agents',
  '.github/prompts',
  '.cursor/rules',
  '.agents/skills',
  '.codex/skills',
  '.opencode/agent',
  '.gemini/commands'
]
const LOCKFILES = ['skills-lock.json', '.claude/skills-lock.json']
const MAX_LOCKFILE_BYTES = 256 * 1024
const MAX_AGENT_DEPTH = 4

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Names in a skills lockfile: every object key and every `name` / `skill` string, at any depth. */
function lockfileNames(text: string): Set<string> {
  const names = new Set<string>()
  try {
    const visit = (value: unknown, depth: number): void => {
      if (depth > 6 || value === null || typeof value !== 'object') {
        return
      }
      for (const [key, child] of Object.entries(value)) {
        names.add(key)
        if ((key === 'name' || key === 'skill') && typeof child === 'string') {
          names.add(child)
        }
        visit(child, depth + 1)
      }
    }
    visit(JSON.parse(text), 0)
  } catch {
    // An unreadable lockfile marks nothing installed.
  }
  return names
}

async function installedNames(repoAbsolute: string): Promise<Set<string>> {
  const names = new Set<string>()
  for (const lockfile of LOCKFILES) {
    const path = join(repoAbsolute, ...lockfile.split('/'))
    const stats = await lstatOrNull(path)
    if (stats?.isFile() && stats.size <= MAX_LOCKFILE_BYTES) {
      for (const name of lockfileNames(await readFile(path, 'utf8'))) {
        names.add(name)
      }
    }
  }
  return names
}

/** A subagent's `name` frontmatter field, or null. */
function agentFrontmatterName(text: string): string | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  const line = match ? /^name:\s*(.+?)\s*$/m.exec(match[1])?.[1] : undefined
  return line ? line.replace(/^["']|["']$/g, '') : null
}

async function agentNames(folder: string, prefix = '', depth = 0): Promise<string[]> {
  const names: string[] = []
  for (const entry of (await readdir(folder, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name)
  )) {
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      names.push(`${prefix}${entry.name.slice(0, -3)}`)
    } else if (entry.isDirectory() && depth < MAX_AGENT_DEPTH) {
      names.push(
        ...(await agentNames(join(folder, entry.name), `${prefix}${entry.name}/`, depth + 1))
      )
    }
  }
  return names
}

async function skillNames(folder: string): Promise<string[]> {
  const names: string[] = []
  for (const entry of (await readdir(folder, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name)
  )) {
    // A link in the repo's own skills folder is listed too: it is read as a link, never followed.
    if (entry.isDirectory() || entry.isSymbolicLink()) {
      names.push(entry.name)
    }
  }
  return names
}

/** When the item's folder last changed: its newest git commit, else (untracked, no git) the newest file mtime. */
async function itemChangedMs(
  repoAbsolute: string,
  kind: SkillItemKind,
  name: string,
  mtimeMs: number,
  options: GitRuntimeOptions
): Promise<number> {
  const seconds = await gitText(
    repoAbsolute,
    ['log', '-1', '--format=%ct', '--', repoSkillItemPath(kind, name)],
    options
  )
  const committed = seconds !== null && /^\d+$/.test(seconds) ? Number(seconds) * 1000 : null
  return committed ?? mtimeMs
}

async function foundItem(
  repo: string,
  repoAbsolute: string,
  kind: SkillItemKind,
  name: string,
  installed: ReadonlySet<string>,
  options: GitRuntimeOptions
): Promise<WorkspaceSetupSkillFound | null> {
  const item = await readRepoSkillItem(repoAbsolute, kind, name)
  if (!item) {
    return null
  }
  const hasSkillFile = kind === 'agent' || item.files.some((file) => file.relative === 'SKILL.md')
  if (!hasSkillFile && item.problem === null) {
    return null
  }
  const readable = item.problem === null
  const text =
    kind === 'agent' && readable ? await readFile(item.absolute, 'utf8').catch(() => '') : ''
  return {
    repo,
    kind,
    name,
    agentName: kind === 'agent' ? agentFrontmatterName(text) : null,
    signature: readable ? await skillItemSignature(item) : 'unreadable',
    changedMs: await itemChangedMs(repoAbsolute, kind, name, item.mtimeMs, options),
    files: item.files.length,
    bytes: item.bytes,
    installed: installed.has(name),
    secret: readable
      ? await findSecretInSkillItem(item, skillItemShownBase(repo, kind, name))
      : null,
    problem: item.problem
  }
}

async function folderEntryCount(path: string): Promise<number | null> {
  const stats = await lstatOrNull(path)
  return stats?.isDirectory() ? (await readdir(path)).length : null
}

async function rootClaudeNames(root: string): Promise<WorkspaceSetupSkillsScan['root']> {
  const read = async (relative: string, strip: boolean): Promise<string[]> => {
    try {
      const folder = await resolveContainedPath(root, relative)
      return folder.existing?.isDirectory()
        ? (await readdir(folder.absolute)).map((name) =>
            strip && name.toLowerCase().endsWith('.md') ? name.slice(0, -3) : name
          )
        : []
    } catch {
      return []
    }
  }
  return {
    skills: await read(CLAUDE_SKILLS_DIR, false),
    agents: await read(CLAUDE_AGENTS_DIR, true)
  }
}

export async function scanWorkspaceSkills(
  root: string,
  repos: readonly string[],
  options: GitRuntimeOptions = {}
): Promise<WorkspaceSetupSkillsScan> {
  const result: WorkspaceSetupSkillsScan = {
    found: [],
    root: await rootClaudeNames(root),
    otherTools: [],
    problems: [],
    truncated: false
  }
  for (const repo of repos) {
    try {
      const repoAbsolute = await resolveRepoFolder(root, repo)
      const installed = await installedNames(repoAbsolute)
      const skills = await repoClaudeFolder(repoAbsolute, 'skill')
      const agents = await repoClaudeFolder(repoAbsolute, 'agent')
      const wanted: [SkillItemKind, string][] = [
        ...(skills
          ? (await skillNames(skills)).map((name): [SkillItemKind, string] => ['skill', name])
          : []),
        ...(agents
          ? (await agentNames(agents)).map((name): [SkillItemKind, string] => ['agent', name])
          : [])
      ]
      for (const [kind, name] of wanted) {
        if (result.found.length >= SKILLS_MAX_ITEMS) {
          result.truncated = true
          break
        }
        try {
          const found = await foundItem(repo, repoAbsolute, kind, name, installed, options)
          if (found) {
            result.found.push(found)
          }
        } catch (error) {
          result.problems.push({ repo, message: `${kind} ${name}: ${errorText(error)}` })
        }
      }
      for (const folder of OTHER_TOOL_FOLDERS) {
        const entries = await folderEntryCount(join(repoAbsolute, ...folder.split('/')))
        if (entries !== null && entries > 0) {
          result.otherTools.push({ repo, folder, entries })
        }
      }
    } catch (error) {
      result.problems.push({ repo, message: errorText(error) })
    }
  }
  return result
}
