import { readdir } from 'node:fs/promises'
import {
  GITKEEP_FILE,
  PERSONAL_DOCS_DIR
} from '../../../shared/workspace-kit/workspace-managed-blocks'
import {
  ensureContainedDirectory,
  resolveContainedPath,
  WorkspaceSetupRefusal,
  writeManagedTextFile
} from './workspace-setup-containment'

/** `.personal-docs/` exists already (a plain folder or the member's own repo) or is created; a file there refuses. */
export async function ensurePersonalDocs(root: string): Promise<{ created: boolean }> {
  const target = await resolveContainedPath(root, PERSONAL_DOCS_DIR, { targetMayBeRepo: true })
  if (target.existing) {
    if (!target.existing.isDirectory()) {
      throw new WorkspaceSetupRefusal(`${PERSONAL_DOCS_DIR} exists and is not a folder.`)
    }
    return { created: false }
  }
  return { created: await ensureContainedDirectory(root, PERSONAL_DOCS_DIR) }
}

/**
 * A skeleton folder is created when missing; while it holds nothing it gets an empty `.gitkeep`, created exclusively
 * (never overwritten). A folder that already has entries is left as it is, and a `.gitkeep` is never removed.
 */
export async function ensureSkeletonFolder(
  root: string,
  relative: string
): Promise<{ created: boolean }> {
  const createdFolder = await ensureContainedDirectory(root, relative)
  const folder = await resolveContainedPath(root, relative)
  if ((await readdir(folder.absolute)).length > 0) {
    return { created: createdFolder }
  }
  const keep = `${relative}/${GITKEEP_FILE}`
  const target = await resolveContainedPath(root, keep)
  const written = await writeManagedTextFile(target.absolute, keep, null, '')
  return { created: createdFolder || written.status === 'written' }
}
