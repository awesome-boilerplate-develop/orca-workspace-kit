import type { Stats } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { workspaceRelativePathError } from '../../../shared/workspace-kit/workspace-relative-path'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import { writeLocalTextFileWithDiskPrecondition } from '../../filesystem/local-file-io/local-disk-write-precondition'

/** A setup mutation the host refuses before touching the disk; the message is shown on the Apply row. */
export class WorkspaceSetupRefusal extends Error {}

function errnoCode(error: unknown): string | undefined {
  return error instanceof Error && 'code' in error && typeof error.code === 'string'
    ? error.code
    : undefined
}

export async function lstatOrNull(path: string): Promise<Stats | null> {
  try {
    return await lstat(path)
  } catch (error) {
    if (errnoCode(error) === 'ENOENT') {
      return null
    }
    throw error
  }
}

/** A folder with its own `.git` entry (directory or gitfile) is a repository boundary. */
export async function hasGitEntry(directory: string): Promise<boolean> {
  return (await lstatOrNull(join(directory, '.git'))) !== null
}

/** The selected root on its host, canonical; it must be a directory. */
export async function canonicalWorkspaceRoot(rootPath: string): Promise<string> {
  const real = await realpath(rootPath)
  if (!(await stat(real)).isDirectory()) {
    throw new WorkspaceSetupRefusal(`${rootPath} is not a folder.`)
  }
  return real
}

export type ContainedPath = {
  absolute: string
  /** lstat of the target; null when it does not exist yet. */
  existing: Stats | null
}

/**
 * Walks the root → target chain on disk with lstat, at mutation time: no link or junction anywhere on the way
 * (nothing can redirect a write out of the root), no `.git` segment (any case), and no ancestor that is a child
 * repository (D3: setup never writes into a child repo, even one the draft does not list).
 */
export async function resolveContainedPath(
  root: string,
  relative: string,
  options: { targetMayBeRepo?: boolean } = {}
): Promise<ContainedPath> {
  const error = workspaceRelativePathError(relative)
  if (error) {
    throw new WorkspaceSetupRefusal(`${relative}: ${error}`)
  }
  const segments = relative.split('/')
  // Every segment, before any disk access: a `.git` after a missing folder is refused too.
  if (segments.some((segment) => segment.toLowerCase() === '.git')) {
    throw new WorkspaceSetupRefusal(`${relative}: setup never writes inside .git.`)
  }
  let current = root
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index]
    const shown = segments.slice(0, index + 1).join('/')
    const next = join(current, segment)
    const stats = await lstatOrNull(next)
    if (!stats) {
      return { absolute: join(root, ...segments), existing: null }
    }
    if (stats.isSymbolicLink()) {
      throw new WorkspaceSetupRefusal(`${shown} is a link; setup does not follow links.`)
    }
    const last = index === segments.length - 1
    if (!last && !stats.isDirectory()) {
      throw new WorkspaceSetupRefusal(`${shown} is not a folder.`)
    }
    if (stats.isDirectory() && (await hasGitEntry(next)) && (!last || !options.targetMayBeRepo)) {
      throw new WorkspaceSetupRefusal(`${shown} is a repository; setup never writes inside it.`)
    }
    if (last) {
      return { absolute: next, existing: stats }
    }
    current = next
  }
  return { absolute: join(root, ...segments), existing: null }
}

/** Creates the missing folders of `relative` one level at a time, re-checking each level as it goes. */
export async function ensureContainedDirectory(root: string, relative: string): Promise<boolean> {
  const segments = relative.split('/')
  let created = false
  for (let index = 1; index <= segments.length; index++) {
    const partial = segments.slice(0, index).join('/')
    const target = await resolveContainedPath(root, partial)
    if (target.existing) {
      if (!target.existing.isDirectory()) {
        throw new WorkspaceSetupRefusal(`${partial} is not a folder.`)
      }
      continue
    }
    try {
      await mkdir(target.absolute)
      created = true
    } catch (error) {
      if (errnoCode(error) !== 'EEXIST') {
        throw error
      }
      // Created meanwhile: it must pass the same checks as any existing level.
      const again = await resolveContainedPath(root, partial)
      if (!again.existing?.isDirectory()) {
        throw new WorkspaceSetupRefusal(`${partial} is not a folder.`)
      }
    }
  }
  return created
}

export type ManagedWriteResult =
  | { status: 'written' }
  | { status: 'conflict'; reason: 'changed' | 'missing' | 'not-utf8' }

/**
 * Publishes a managed file: an absent target is created exclusively (`wx`, so a file that appeared meanwhile is a
 * conflict), an existing one is compare-and-written against the text just read. A file with other hard links is
 * refused: writing in place would change every alias, some possibly outside the root.
 */
export async function writeManagedTextFile(
  absolute: string,
  shown: string,
  existing: string | null,
  text: string
): Promise<ManagedWriteResult> {
  if (existing === null) {
    try {
      await writeFile(absolute, text, { encoding: 'utf8', flag: 'wx' })
      return { status: 'written' }
    } catch (error) {
      if (errnoCode(error) === 'EEXIST') {
        return { status: 'conflict', reason: 'changed' }
      }
      throw error
    }
  }
  const stats = await lstatOrNull(absolute)
  if (!stats) {
    return { status: 'conflict', reason: 'missing' }
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new WorkspaceSetupRefusal(`${shown} is not a regular file; setup does not follow links.`)
  }
  if (stats.nlink > 1) {
    throw new WorkspaceSetupRefusal(
      `${shown} has other hard links; setup does not write through them. Replace it with a plain copy, then Retry.`
    )
  }
  const written = await writeLocalTextFileWithDiskPrecondition(absolute, text, {
    expectedSignature: getDiskBaselineSignature(existing),
    requireLosslessUtf8: true
  })
  return written.ok ? { status: 'written' } : { status: 'conflict', reason: written.diskConflict }
}

/**
 * Deletes a managed file only while it is still the text just read. The entry is first renamed aside (atomic, in its own
 * folder), then checked there: the same file as seen, a plain single-link file, the same text. Anything else is put back
 * and reported, so a save that landed after the read is never lost to the unlink. Links and non-files are refused like a
 * write would.
 */
export async function deleteManagedTextFile(
  absolute: string,
  shown: string,
  existing: string
): Promise<ManagedWriteResult> {
  const before = await lstatOrNull(absolute)
  if (!before) {
    return { status: 'conflict', reason: 'missing' }
  }
  if (before.isSymbolicLink() || !before.isFile()) {
    throw new WorkspaceSetupRefusal(`${shown} is not a regular file; setup does not follow links.`)
  }
  if (before.nlink > 1) {
    throw new WorkspaceSetupRefusal(
      `${shown} has other hard links; setup does not delete through them.`
    )
  }
  const aside = join(dirname(absolute), `.${basename(absolute)}.${randomUUID()}.orca-delete`)
  try {
    await rename(absolute, aside)
  } catch (error) {
    if (errnoCode(error) === 'ENOENT') {
      return { status: 'conflict', reason: 'missing' }
    }
    throw error
  }
  const moved = await lstatOrNull(aside)
  const sameFile =
    moved !== null &&
    moved.isFile() &&
    !moved.isSymbolicLink() &&
    moved.nlink === 1 &&
    (before.ino === 0 || (moved.ino === before.ino && moved.dev === before.dev))
  const unchanged =
    sameFile &&
    getDiskBaselineSignature(await readFile(aside, 'utf8')) === getDiskBaselineSignature(existing)
  if (!unchanged) {
    await putBack(aside, absolute, shown)
    return { status: 'conflict', reason: 'changed' }
  }
  await unlink(aside)
  return { status: 'written' }
}

async function putBack(aside: string, absolute: string, shown: string): Promise<void> {
  if ((await lstatOrNull(absolute)) === null) {
    await rename(aside, absolute)
    return
  }
  throw new WorkspaceSetupRefusal(
    `${shown} changed while it was being deleted and a new file took its place; the earlier one is kept next to it as ${basename(aside)}.`
  )
}
