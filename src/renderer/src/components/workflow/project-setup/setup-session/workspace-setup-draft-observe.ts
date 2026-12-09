// The agent's two draft artifacts as the root's host shows them. Local and paired hosts read each one from a single
// opened file capped at SETUP_DRAFT_MAX_BYTES (setup host op), so an oversized draft is never transferred.
import { joinPath } from '@/lib/path'
import {
  isMissingRuntimePathError,
  statRuntimePath
} from '@/runtime/files/metadata/runtime-file-metadata-client'
import { getDiskBaselineSignature } from '../../../../../../shared/file-write/disk-baseline-signature'
import { WORKSPACE_SETUP_DRAFT_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import {
  SETUP_DRAFT_FILE_NAMES,
  SETUP_DRAFT_FOLDER_MESSAGE,
  SETUP_DRAFT_MAX_BYTES,
  setupDraftSignature,
  type SetupDraftBaseline,
  type SetupDraftFileName,
  type SetupDraftHostRead,
  type SetupDraftObservation
} from '../../../../../../shared/workflow/workspace-setup-chat-drafts'
import { readWorkspaceRootText } from '../../workspace-kit/workspace-kit-snapshot'
import {
  callWorkspaceSetupHostOp,
  WorkspaceSetupHostOutdatedError,
  workspaceSetupHostSupport,
  type WorkspaceSetupRoot
} from '../engine/workspace-setup-root'

export type SetupDraftReads = Record<SetupDraftFileName, SetupDraftHostRead>

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length

/**
 * Hosts without the setup host ops (SSH in Phase 1, an older paired Orca): stat first, so a file known to be over the
 * cap is never transferred; a file that grows between stat and read, or a host that cannot stat, is measured after
 * the transfer. Each file fails on its own.
 */
async function readSetupDraftByFilesRoute(
  root: WorkspaceSetupRoot,
  name: SetupDraftFileName
): Promise<SetupDraftHostRead> {
  const relative = `${WORKSPACE_SETUP_DRAFT_DIR}/${name}`
  let stat: { size: number; isDirectory: boolean } | null = null
  try {
    stat = await statRuntimePath(root.files, joinPath(root.rootPath, relative))
  } catch (error) {
    if (isMissingRuntimePathError(error)) {
      return { status: 'missing' }
    }
  }
  if (stat?.isDirectory) {
    return { status: 'unreadable', message: SETUP_DRAFT_FOLDER_MESSAGE }
  }
  if (stat && stat.size > SETUP_DRAFT_MAX_BYTES) {
    return { status: 'too-large' }
  }
  try {
    const read = await readWorkspaceRootText(root.files, root.rootPath, relative)
    if (read.kind === 'missing') {
      return { status: 'missing' }
    }
    const text = read.kind === 'text' ? read.text : null
    if (text !== null && utf8Bytes(text) > SETUP_DRAFT_MAX_BYTES) {
      return { status: 'too-large' }
    }
    return {
      status: 'read',
      text,
      signature: setupDraftSignature(text, getDiskBaselineSignature),
      identity: ''
    }
  } catch (error) {
    return { status: 'unreadable', message: errorText(error) }
  }
}

async function readSetupDraftsByFilesRoute(root: WorkspaceSetupRoot): Promise<SetupDraftReads> {
  const [setupPlan, rulePlan, skillPlan] = await Promise.all(
    SETUP_DRAFT_FILE_NAMES.map((name) => readSetupDraftByFilesRoute(root, name))
  )
  return { 'setup-plan.json': setupPlan, 'rule-plan.json': rulePlan, 'skill-plan.json': skillPlan }
}

/** Both drafts, each on its own: one bad artifact never hides the other. */
export async function readSetupDrafts(root: WorkspaceSetupRoot): Promise<SetupDraftReads> {
  if (!workspaceSetupHostSupport(root).supported) {
    return readSetupDraftsByFilesRoute(root)
  }
  try {
    return await callWorkspaceSetupHostOp(root, { op: 'read-setup-drafts' })
  } catch (error) {
    if (error instanceof WorkspaceSetupHostOutdatedError) {
      return readSetupDraftsByFilesRoute(root)
    }
    const message = errorText(error)
    return {
      'setup-plan.json': { status: 'unreadable', message },
      'rule-plan.json': { status: 'unreadable', message },
      'skill-plan.json': { status: 'unreadable', message }
    }
  }
}

/** What attribution may trust: anything Orca could not fully read is `unknown`, which claims nothing. */
export function draftObservation(read: SetupDraftHostRead): SetupDraftObservation {
  if (read.status === 'missing') {
    return { status: 'missing' }
  }
  return read.status === 'read'
    ? { status: 'present', signature: read.signature }
    : { status: 'unknown' }
}

/** Both artifacts before the agent first runs; a file Orca cannot read here stays `unknown` (never claimed). */
export async function snapshotSetupDraftBaseline(
  root: WorkspaceSetupRoot
): Promise<SetupDraftBaseline> {
  const reads = await readSetupDrafts(root)
  return {
    'setup-plan.json': draftObservation(reads['setup-plan.json']),
    'rule-plan.json': draftObservation(reads['rule-plan.json']),
    'skill-plan.json': draftObservation(reads['skill-plan.json'])
  }
}
