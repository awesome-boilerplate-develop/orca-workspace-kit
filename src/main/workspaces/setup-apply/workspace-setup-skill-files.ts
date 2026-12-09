// Reading a repo's skills and subagents on the host (spec 3.6b): never through a link, never past the caps.
import { createHash } from 'node:crypto'
import { readdir, readFile, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { relativePathInsideRoot } from '../../../shared/file-access/cross-platform-path'
import {
  findSecretLine,
  decodeScannableText
} from '../../../shared/workspace-kit/skill-secret-scan'
import {
  CLAUDE_AGENTS_DIR,
  CLAUDE_SKILLS_DIR,
  repoSkillItemPath,
  skillItemNameError,
  type SkillItemKind
} from '../../../shared/workspace-kit/skill-link-paths'
import {
  SKILL_COPY_MAX_BYTES,
  SKILL_COPY_MAX_FILES
} from '../../../shared/workflow/workspace-setup-skills-types'
import {
  hasGitEntry,
  lstatOrNull,
  resolveContainedPath,
  WorkspaceSetupRefusal
} from './workspace-setup-containment'

const MAX_SCANNED_FILE_BYTES = 1024 * 1024

export type SkillItemFile = { relative: string; absolute: string; size: number; mtimeMs: number }

export type ReadSkillItem = {
  absolute: string
  files: SkillItemFile[]
  bytes: number
  /** Newest file mtime: only the fallback when git has no commit for the item. */
  mtimeMs: number
  /** Why it cannot be copied; the files list is then incomplete. */
  problem: string | null
}

/** The repo's folder under the root: a real folder with its own `.git`, reached without a link. */
export async function resolveRepoFolder(root: string, repo: string): Promise<string> {
  const target = await resolveContainedPath(root, repo, { targetMayBeRepo: true })
  if (!target.existing?.isDirectory() || !(await hasGitEntry(target.absolute))) {
    throw new WorkspaceSetupRefusal(`${repo} is not a repository in this workspace.`)
  }
  return target.absolute
}

/** `<repo>/.claude/<skills|agents>` as a real folder, or null when the repo has none (a link there is not followed). */
export async function repoClaudeFolder(
  repoAbsolute: string,
  kind: SkillItemKind
): Promise<string | null> {
  let current = repoAbsolute
  for (const segment of (kind === 'skill' ? CLAUDE_SKILLS_DIR : CLAUDE_AGENTS_DIR).split('/')) {
    current = join(current, segment)
    const stats = await lstatOrNull(current)
    if (!stats) {
      return null
    }
    if (stats.isSymbolicLink() || !stats.isDirectory()) {
      return null
    }
  }
  return current
}

/** Every file of a skill folder (links and anything over the caps stop the read with a problem). */
async function walkSkillFolder(folder: string): Promise<ReadSkillItem> {
  const files: SkillItemFile[] = []
  let bytes = 0
  let mtimeMs = 0
  let problem: string | null = null
  const visit = async (dir: string, relative: string): Promise<void> => {
    for (const entry of (await readdir(dir)).sort()) {
      if (problem !== null) {
        return
      }
      const absolute = join(dir, entry)
      const shown = relative === '' ? entry : `${relative}/${entry}`
      const stats = await lstatOrNull(absolute)
      if (!stats) {
        continue
      }
      if (stats.isSymbolicLink()) {
        problem = `${shown} is a link`
      } else if (stats.isDirectory()) {
        await visit(absolute, shown)
      } else if (stats.isFile()) {
        files.push({ relative: shown, absolute, size: stats.size, mtimeMs: stats.mtimeMs })
        bytes += stats.size
        mtimeMs = Math.max(mtimeMs, stats.mtimeMs)
        if (files.length > SKILL_COPY_MAX_FILES || bytes > SKILL_COPY_MAX_BYTES) {
          problem = 'too large to copy'
        }
      } else {
        problem = `${shown} is not a regular file`
      }
    }
  }
  await visit(folder, '')
  return { absolute: folder, files, bytes, mtimeMs, problem }
}

/**
 * The repo's item as it is on disk, read without following links: a skill folder, or a subagent file. The item's real
 * place must sit inside the repo's own `.claude/skills|agents` (an item that is itself a link out is refused).
 */
export async function readRepoSkillItem(
  repoAbsolute: string,
  kind: SkillItemKind,
  name: string
): Promise<ReadSkillItem | null> {
  const nameProblem = skillItemNameError(kind, name)
  if (nameProblem !== null) {
    throw new WorkspaceSetupRefusal(`${name}: ${nameProblem}`)
  }
  const folder = await repoClaudeFolder(repoAbsolute, kind)
  if (folder === null) {
    return null
  }
  const absolute = join(folder, ...repoSkillItemPath(kind, name).split('/').slice(2))
  const stats = await lstatOrNull(absolute)
  if (!stats) {
    return null
  }
  const inside = async (): Promise<boolean> =>
    relativePathInsideRoot(await realpath(folder), await realpath(absolute)) !== null
  if (stats.isSymbolicLink() || !(await inside())) {
    return { absolute, files: [], bytes: 0, mtimeMs: 0, problem: 'is a link' }
  }
  if (kind === 'agent') {
    return stats.isFile()
      ? {
          absolute,
          files: [{ relative: `${name}.md`, absolute, size: stats.size, mtimeMs: stats.mtimeMs }],
          bytes: stats.size,
          mtimeMs: stats.mtimeMs,
          problem: null
        }
      : null
  }
  return stats.isDirectory() ? walkSkillFolder(absolute) : null
}

/** CRLF to LF in text files, so a Windows and a Unix checkout of one skill hash alike; binary files stay as read. */
export function normalizeLineEndings(bytes: Buffer): Buffer {
  return bytes.includes(0)
    ? bytes
    : Buffer.from(bytes.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')
}

/** SHA-256 over the item's file names and bytes (CRLF as LF): equal items in two repos hash alike. */
export async function skillItemSignature(item: ReadSkillItem): Promise<string> {
  const hash = createHash('sha256')
  for (const file of item.files) {
    hash
      .update(file.relative)
      .update('\0')
      .update(normalizeLineEndings(await readFile(file.absolute)))
      .update('\0')
  }
  return hash.digest('hex').slice(0, 32)
}

/** The first secret-looking line of the item's text files; `shownBase` is the folder its file names are shown under. */
export async function findSecretInSkillItem(
  item: ReadSkillItem,
  shownBase: string
): Promise<{ file: string; line: number } | null> {
  for (const file of item.files) {
    if (file.size > MAX_SCANNED_FILE_BYTES) {
      continue
    }
    const text = decodeScannableText(await readFile(file.absolute))
    const line = text === null ? null : findSecretLine(text)
    if (line !== null) {
      return { file: `${shownBase}/${file.relative}`, line }
    }
  }
  return null
}

/** Where an item's files are shown, relative to the root: `<repo>/.claude/skills/<name>` or `<repo>/.claude/agents`. */
export function skillItemShownBase(repo: string, kind: SkillItemKind, name: string): string {
  return kind === 'skill' ? `${repo}/${CLAUDE_SKILLS_DIR}/${name}` : `${repo}/${CLAUDE_AGENTS_DIR}`
}
