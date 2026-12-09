// `skills-apply` (spec 3.6b, section 4 "Liên kết skill và subagent"): copies into, and links in, `<root>/.claude/`.
// Its own kind of write, apart from the file writer (which refuses links and anything inside a child repo): every
// placement is checked here, on the host, at the moment it is made.
import {
  copyFile,
  mkdir,
  readFile,
  readlink,
  realpath,
  rm,
  symlink,
  unlink
} from 'node:fs/promises'
import { constants, type Stats } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { relativePathInsideRoot } from '../../../shared/file-access/cross-platform-path'
import {
  rootClaudeFolder,
  rootCopyPath,
  rootLinkPath,
  skillItemNameError,
  type SkillItemKind
} from '../../../shared/workspace-kit/skill-link-paths'
import { skillPrefixProblem } from '../../../shared/workspace-kit/skill-link-prefix'
import {
  skillWorkKey,
  type WorkspaceSetupSkillOutcome,
  type WorkspaceSetupSkillWork,
  type WorkspaceSetupSkillsApplyResult
} from '../../../shared/workflow/workspace-setup-skills-types'
import {
  ensureContainedDirectory,
  lstatOrNull,
  resolveContainedPath
} from './workspace-setup-containment'
import {
  findSecretInSkillItem,
  readRepoSkillItem,
  resolveRepoFolder,
  skillItemShownBase,
  type ReadSkillItem
} from './workspace-setup-skill-files'

/** A subagent link needs rights a Windows user may not have; a copy (kept current by Sync) does not. */
export function skillAgentLinkMode(platform: NodeJS.Platform = process.platform): 'link' | 'copy' {
  return platform === 'win32' ? 'copy' : 'link'
}

const skipped = (key: string, reason: string): WorkspaceSetupSkillOutcome => ({
  key,
  status: 'skipped',
  reason
})

function checkWork(work: WorkspaceSetupSkillWork, repos: readonly string[]): string | null {
  const nameProblem = skillItemNameError(work.kind, work.name)
  if (nameProblem !== null) {
    return `${work.name}: ${nameProblem}`
  }
  const repo = work.action === 'copy' ? work.from : work.repo
  if (!repos.includes(repo)) {
    return `${repo} is not one of this workspace's repositories`
  }
  if (work.action !== 'copy' && skillPrefixProblem(work.prefix) !== null) {
    return `${work.prefix} is not a valid link prefix`
  }
  return null
}

/**
 * Where an item's place in the root's `.claude/` is. The parent folders (`.claude`, `skills|agents`) must be real
 * folders, never links; a missing one is created later, level by level, with the same check.
 */
async function rootPlacement(
  root: string,
  kind: SkillItemKind,
  relativePath: string
): Promise<{ absolute: string; existing: Stats | null }> {
  await resolveContainedPath(root, rootClaudeFolder(kind))
  const absolute = join(root, ...relativePath.split('/'))
  return { absolute, existing: await lstatOrNull(absolute) }
}

async function readItem(
  root: string,
  repo: string,
  kind: SkillItemKind,
  name: string
): Promise<{ item: ReadSkillItem; repoAbsolute: string } | { reason: string }> {
  const repoAbsolute = await resolveRepoFolder(root, repo)
  const item = await readRepoSkillItem(repoAbsolute, kind, name)
  if (!item) {
    return { reason: `${name} is no longer in ${repo}` }
  }
  if (item.problem !== null) {
    return { reason: `${name}: ${item.problem}` }
  }
  return { item, repoAbsolute }
}

async function sameContent(a: string, b: string): Promise<boolean> {
  try {
    return (await readFile(a)).equals(await readFile(b))
  } catch {
    return false
  }
}

async function copyFolder(item: ReadSkillItem, destination: string): Promise<void> {
  await mkdir(destination)
  try {
    for (const file of item.files) {
      const target = join(destination, ...file.relative.split('/'))
      await mkdir(dirname(target), { recursive: true })
      await copyFile(file.absolute, target, constants.COPYFILE_EXCL)
    }
  } catch (error) {
    // The folder was created just now by this copy, so removing it removes only what this copy made.
    await rm(destination, { recursive: true, force: true })
    throw error
  }
}

async function copyItem(
  root: string,
  work: Extract<WorkspaceSetupSkillWork, { action: 'copy' }>,
  dryRun: boolean
): Promise<WorkspaceSetupSkillOutcome> {
  const key = skillWorkKey(work)
  const place = rootCopyPath(work.kind, work.name)
  const target = await rootPlacement(root, work.kind, place)
  if (target.existing) {
    // The root keeps what an earlier setup copied; anything else there is not ours to overwrite.
    return work.alreadyCopied
      ? { key, status: 'unchanged' }
      : skipped(
          key,
          `${work.name}: a ${target.existing.isDirectory() ? 'folder' : 'file'} with this name already exists in the root`
        )
  }
  const read = await readItem(root, work.from, work.kind, work.name)
  if ('reason' in read) {
    return skipped(key, read.reason)
  }
  const secret = await findSecretInSkillItem(
    read.item,
    skillItemShownBase(work.from, work.kind, work.name)
  )
  if (secret) {
    return skipped(key, `Looks like a secret in ${secret.file}:${secret.line}`)
  }
  if (dryRun) {
    return { key, status: 'pending' }
  }
  await ensureContainedDirectory(root, rootClaudeFolder(work.kind))
  const again = await rootPlacement(root, work.kind, place)
  if (again.existing) {
    return skipped(key, `${work.name}: this name appeared in the root meanwhile`)
  }
  await (work.kind === 'skill'
    ? copyFolder(read.item, again.absolute)
    : copyFile(read.item.absolute, again.absolute, constants.COPYFILE_EXCL))
  return { key, status: 'written' }
}

/** The target a link at `linkPath` should have: relative where the OS allows, absolute for a Windows junction. */
function linkTarget(linkPath: string, source: string, junction: boolean): string {
  return junction ? source : relative(dirname(linkPath), source)
}

async function linkPointsTo(linkPath: string, source: string): Promise<boolean> {
  try {
    const stored = await readlink(linkPath)
    if (resolve(dirname(linkPath), stored) === source) {
      return true
    }
    return relativePathInsideRoot(await realpath(source), await realpath(linkPath)) === ''
  } catch {
    return false
  }
}

async function linkItem(
  root: string,
  work: Extract<WorkspaceSetupSkillWork, { action: 'link' }>,
  dryRun: boolean,
  mode: 'link' | 'copy'
): Promise<WorkspaceSetupSkillOutcome> {
  const key = skillWorkKey(work)
  const place = rootLinkPath(work.kind, work.prefix, work.name)
  const entry = await rootPlacement(root, work.kind, place)
  const read = await readItem(root, work.repo, work.kind, work.name)
  if ('reason' in read) {
    return skipped(key, read.reason)
  }
  const copies = work.kind === 'agent' && mode === 'copy'
  const label = `${work.prefix}-${work.name.replace(/\//g, '-')}`
  if (entry.existing) {
    const same = entry.existing.isSymbolicLink()
      ? !copies && (await linkPointsTo(entry.absolute, read.item.absolute))
      : copies && entry.existing.isFile() && (await sameContent(entry.absolute, read.item.absolute))
    return same
      ? { key, status: 'unchanged' }
      : skipped(
          key,
          `${label}: ${
            entry.existing.isSymbolicLink()
              ? 'a link with this name already points elsewhere'
              : `a ${entry.existing.isDirectory() ? 'folder' : 'file'} with this name already exists in the root`
          }`
        )
  }
  if (dryRun) {
    return { key, status: 'pending' }
  }
  await ensureContainedDirectory(root, rootClaudeFolder(work.kind))
  const again = await rootPlacement(root, work.kind, place)
  if (again.existing) {
    return skipped(key, `${label}: this name appeared in the root meanwhile`)
  }
  if (copies) {
    await copyFile(read.item.absolute, again.absolute, constants.COPYFILE_EXCL)
    return { key, status: 'written' }
  }
  const junction = process.platform === 'win32' && work.kind === 'skill'
  await symlink(
    linkTarget(again.absolute, read.item.absolute, junction),
    again.absolute,
    work.kind === 'skill' ? (junction ? 'junction' : 'dir') : 'file'
  )
  if (!(await linkPointsTo(again.absolute, read.item.absolute))) {
    await unlink(again.absolute).catch(() => undefined)
    return skipped(key, `${label}: the link did not resolve to ${work.name}`)
  }
  return { key, status: 'written' }
}

/** A link is Aurox's when it points into one of the listed repos' `.claude/skills|agents`; only then is it removed. */
async function pointsIntoRepoClaude(
  root: string,
  linkPath: string,
  work: Extract<WorkspaceSetupSkillWork, { action: 'unlink' }>
): Promise<boolean> {
  const repoAbsolute = await resolveRepoFolder(root, work.repo)
  const folder = join(repoAbsolute, ...rootClaudeFolder(work.kind).split('/'))
  const stored = resolve(dirname(linkPath), await readlink(linkPath))
  return relativePathInsideRoot(folder, stored) !== null
}

async function removeLink(
  root: string,
  work: Extract<WorkspaceSetupSkillWork, { action: 'unlink' }>,
  dryRun: boolean,
  mode: 'link' | 'copy'
): Promise<WorkspaceSetupSkillOutcome> {
  const key = skillWorkKey(work)
  const place = rootLinkPath(work.kind, work.prefix, work.name)
  const entry = await rootPlacement(root, work.kind, place)
  if (!entry.existing) {
    return { key, status: 'unchanged' }
  }
  const label = `${work.prefix}-${work.name.replace(/\//g, '-')}`
  if (entry.existing.isSymbolicLink()) {
    if (!(await pointsIntoRepoClaude(root, entry.absolute, work))) {
      return skipped(key, `${label}: not a link Aurox made, left as it is`)
    }
  } else {
    // A subagent copied where links need rights (Windows) goes only while it is still the repo's file.
    const read = await readItem(root, work.repo, work.kind, work.name).catch(() => null)
    const same =
      mode === 'copy' &&
      work.kind === 'agent' &&
      entry.existing.isFile() &&
      read !== null &&
      !('reason' in read) &&
      (await sameContent(entry.absolute, read.item.absolute))
    if (!same) {
      return skipped(key, `${label}: not a link Aurox made, left as it is`)
    }
  }
  if (dryRun) {
    return { key, status: 'pending' }
  }
  await unlink(entry.absolute).catch(async (error: unknown) => {
    // A Windows junction is a folder to unlink; removing the link entry never touches its target.
    if (work.kind === 'skill' && process.platform === 'win32') {
      await rm(entry.absolute, { recursive: false, force: false })
      return
    }
    throw error
  })
  return { key, status: 'written' }
}

/** Runs the items in order; one item that cannot be done is skipped with its reason and never stops the others. */
export async function applyWorkspaceSkills(
  root: string,
  repos: readonly string[],
  items: readonly WorkspaceSetupSkillWork[],
  dryRun: boolean,
  mode: 'link' | 'copy' = skillAgentLinkMode()
): Promise<WorkspaceSetupSkillsApplyResult> {
  const outcomes: WorkspaceSetupSkillOutcome[] = []
  for (const work of items) {
    const key = skillWorkKey(work)
    const problem = checkWork(work, repos)
    if (problem !== null) {
      outcomes.push(skipped(key, problem))
      continue
    }
    try {
      outcomes.push(
        work.action === 'copy'
          ? await copyItem(root, work, dryRun)
          : work.action === 'link'
            ? await linkItem(root, work, dryRun, mode)
            : await removeLink(root, work, dryRun, mode)
      )
    } catch (error) {
      outcomes.push(skipped(key, error instanceof Error ? error.message : String(error)))
    }
  }
  return { agentLinkMode: mode, outcomes }
}
