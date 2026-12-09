// The setup agent's two draft artifacts on the root's host (spec 3.12, D5): a capped read of one opened file, and
// cleanup that deletes a draft only while its content is still the version attributed to the agent.
import { constants } from 'node:fs'
import { open, rmdir, unlink } from 'node:fs/promises'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import { WORKSPACE_SETUP_DRAFT_DIR } from '../../../shared/workspace-kit/workspace-managed-blocks'
import {
  SETUP_DRAFT_FILE_NAMES,
  SETUP_DRAFT_FOLDER_MESSAGE,
  SETUP_DRAFT_MAX_BYTES,
  setupDraftSignature,
  setupDraftStillClaimed,
  type SetupDraftClaim,
  type SetupDraftFileName,
  type SetupDraftHostRead
} from '../../../shared/workflow/workspace-setup-chat-drafts'
import { resolveContainedPath, WorkspaceSetupRefusal } from './workspace-setup-containment'

function errorCode(error: unknown): string | null {
  return error instanceof Error && 'code' in error && typeof error.code === 'string'
    ? error.code
    : null
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** UTF-8 text, or null for bytes that are not (invalid sequences or NUL). */
function decodeText(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return text.includes('\0') ? null : text
  } catch {
    return null
  }
}

/**
 * Opens the draft once (never through a link), checks its size on that handle, and reads at most the cap plus one
 * byte, so an oversized or growing file is never transferred whole. Content and identity come from the same file.
 */
export async function readSetupDraftOnHost(
  root: string,
  name: SetupDraftFileName
): Promise<SetupDraftHostRead> {
  let absolute: string
  try {
    const target = await resolveContainedPath(root, `${WORKSPACE_SETUP_DRAFT_DIR}/${name}`)
    if (!target.existing) {
      return { status: 'missing' }
    }
    if (!target.existing.isFile()) {
      return { status: 'unreadable', message: SETUP_DRAFT_FOLDER_MESSAGE }
    }
    absolute = target.absolute
  } catch (error) {
    return { status: 'unreadable', message: errorText(error) }
  }
  let handle: Awaited<ReturnType<typeof open>>
  try {
    // O_NOFOLLOW is absent on Windows (0): containment already refused links there.
    handle = await open(absolute, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  } catch (error) {
    return errorCode(error) === 'ENOENT'
      ? { status: 'missing' }
      : { status: 'unreadable', message: errorText(error) }
  }
  try {
    const stats = await handle.stat()
    if (!stats.isFile()) {
      return { status: 'unreadable', message: SETUP_DRAFT_FOLDER_MESSAGE }
    }
    if (stats.size > SETUP_DRAFT_MAX_BYTES) {
      return { status: 'too-large' }
    }
    const buffer = Buffer.alloc(SETUP_DRAFT_MAX_BYTES + 1)
    let total = 0
    while (total < buffer.length) {
      const { bytesRead } = await handle.read(buffer, total, buffer.length - total, total)
      if (bytesRead === 0) {
        break
      }
      total += bytesRead
    }
    if (total > SETUP_DRAFT_MAX_BYTES) {
      return { status: 'too-large' }
    }
    const text = decodeText(buffer.subarray(0, total))
    return {
      status: 'read',
      text,
      signature: setupDraftSignature(text, getDiskBaselineSignature),
      identity: `${stats.dev}:${stats.ino}`
    }
  } catch (error) {
    return { status: 'unreadable', message: errorText(error) }
  } finally {
    await handle.close()
  }
}

export async function readSetupDraftsOnHost(
  root: string
): Promise<Record<SetupDraftFileName, SetupDraftHostRead>> {
  const [setupPlan, rulePlan, skillPlan] = await Promise.all(
    SETUP_DRAFT_FILE_NAMES.map((name) => readSetupDraftOnHost(root, name))
  )
  return { 'setup-plan.json': setupPlan, 'rule-plan.json': rulePlan, 'skill-plan.json': skillPlan }
}

/**
 * D5 cleanup: deletes each claimed draft only while its content hash is still the agent's version, checked on the
 * host right before the unlink, then removes `.workspace/setup/` if nothing else is left. A replaced or unreadable
 * draft is kept and named. Never recursive. The check-then-unlink window is outside Phase 1's single-member model.
 */
export async function removeSetupDrafts(
  root: string,
  claims: readonly SetupDraftClaim[]
): Promise<{ removed: string[]; kept: string[]; leftover: boolean }> {
  const folder = await resolveContainedPath(root, WORKSPACE_SETUP_DRAFT_DIR)
  if (!folder.existing) {
    return { removed: [], kept: [], leftover: false }
  }
  if (!folder.existing.isDirectory()) {
    throw new WorkspaceSetupRefusal(`${WORKSPACE_SETUP_DRAFT_DIR} is not a folder.`)
  }
  const removed: string[] = []
  const kept: string[] = []
  for (const claim of claims) {
    const read = await readSetupDraftOnHost(root, claim.name)
    if (read.status === 'missing') {
      continue
    }
    if (read.status === 'read' && setupDraftStillClaimed(claim, read.signature)) {
      const target = await resolveContainedPath(root, `${WORKSPACE_SETUP_DRAFT_DIR}/${claim.name}`)
      await unlink(target.absolute)
      removed.push(claim.name)
    } else {
      kept.push(claim.name)
    }
  }
  try {
    await rmdir(folder.absolute)
    return { removed, kept, leftover: false }
  } catch (error) {
    const code = errorCode(error)
    if (code === 'ENOTEMPTY' || code === 'EEXIST') {
      return { removed, kept, leftover: true }
    }
    throw error
  }
}
