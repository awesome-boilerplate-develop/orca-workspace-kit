import { rmdir, unlink } from 'node:fs/promises'
import type { GitRuntimeOptions } from '../../git/command-runner/git-runtime-options'
import { inspectGitFolderAsync } from '../../git/repositories/discovery/repo-folder-inspection'
import {
  inspectInfoExcludeLayout,
  upsertGitInfoExcludeBlock
} from '../../git/repositories/workspace-git-setup'
import { checkClaudeAgentsImport } from '../../../shared/workspace-kit/claude-agents-import'
import { applyWorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import type { WorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import {
  CLAUDE_MEMORY_FILES,
  PERSONAL_DOCS_DIR,
  WORKSPACE_SETUP_DRAFT_DIR
} from '../../../shared/workspace-kit/workspace-managed-blocks'
import type {
  WorkspaceSetupCloneAdmission,
  WorkspaceSetupEditResult,
  WorkspaceSetupHostFacts,
  WorkspaceSetupHostFile,
  WorkspaceSetupHostOp,
  WorkspaceSetupHostOpResult,
  WorkspaceSetupPathState,
  WorkspaceSetupWriteExpectation
} from '../../../shared/workflow/workspace-setup-host-ops'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import { claudeCheckInput } from '../../../shared/workflow/workspace-setup-host-ops'
import { sanitizeSetupUrl } from '../../../shared/workflow/workspace-setup-url'
import {
  canonicalWorkspaceRoot,
  ensureContainedDirectory,
  resolveContainedPath,
  WorkspaceSetupRefusal,
  writeManagedTextFile
} from './workspace-setup-containment'
import {
  gitText,
  pathState,
  readLosslessText,
  readSetupFile,
  samePath
} from './workspace-setup-host-reads'
import { admitClone } from './workspace-setup-clone-admission'
import { claudeFiles, claudeVersion } from './workspace-setup-claude-files'
import { assertWorkspaceSetupOpAllowed } from './workspace-setup-host-allowlist'

async function inspect(
  root: string,
  op: Extract<WorkspaceSetupHostOp, { op: 'inspect' }>,
  options: GitRuntimeOptions
): Promise<WorkspaceSetupHostFacts> {
  const git = await inspectGitFolderAsync(root)
  const isRoot = git.kind === 'repo' && (await samePath(git.toplevel, root))
  const gitFacts: WorkspaceSetupHostFacts['git'] =
    git.kind === 'unavailable'
      ? {
          state: 'unavailable',
          parentRoot: null,
          branch: null,
          remoteUrl: null,
          message: git.message ?? null
        }
      : git.kind === 'not-repo'
        ? { state: 'none', parentRoot: null, branch: null, remoteUrl: null, message: null }
        : isRoot
          ? {
              state: 'root',
              parentRoot: null,
              branch: await gitText(root, ['rev-parse', '--abbrev-ref', 'HEAD'], options),
              remoteUrl: await gitText(
                root,
                ['config', '--get', 'remote.origin.url'],
                options
              ).then((url) => (url ? sanitizeSetupUrl(url) : null)),
              message: null
            }
          : {
              state: 'inside-parent',
              parentRoot: git.toplevel,
              branch: null,
              remoteUrl: null,
              message: null
            }
  const exclude = isRoot
    ? await inspectInfoExcludeLayout(root, options)
    : ({ state: 'not-applicable', path: null, text: null } as const)
  const files: Record<string, WorkspaceSetupHostFile> = {}
  for (const relative of op.files) {
    files[relative] = await readSetupFile(root, relative)
  }
  const paths: Record<string, WorkspaceSetupPathState> = {}
  for (const relative of op.paths) {
    paths[relative] = await pathState(root, relative)
  }
  const clones: Record<string, WorkspaceSetupCloneAdmission> = {}
  for (const request of op.clones) {
    clones[request.path] = await admitClone(root, request, options)
  }
  const [claude, version] = await Promise.all([claudeFiles(root), claudeVersion()])
  return {
    rootPath: root,
    git: gitFacts,
    exclude,
    files,
    paths,
    clones,
    claude: { files: claude, version }
  }
}

/** Read → edit Orca's part → compare-and-write: a member's save in between becomes a retryable conflict. */
async function editFile(
  root: string,
  relative: string,
  edit: WorkspaceFileEdit,
  expect: WorkspaceSetupWriteExpectation | undefined
): Promise<WorkspaceSetupEditResult> {
  const target = await resolveContainedPath(root, relative)
  if (target.existing && !target.existing.isFile()) {
    throw new WorkspaceSetupRefusal(`${relative} is not a regular file.`)
  }
  const existing = target.existing ? await readLosslessText(target.absolute) : null
  const result = applyWorkspaceFileEdit(existing, edit)
  // The file already holds exactly what this op writes (say, a run interrupted after its write landed): done, and
  // nothing is overwritten, so no expectation needs to hold.
  if (result.ok && !result.changed) {
    return { status: 'unchanged' }
  }
  // Checked against the same read the compare-and-write below starts from.
  if (expect?.kind === 'absent' && existing !== null) {
    return { status: 'conflict', reason: 'exists' }
  }
  if (
    expect?.kind === 'signature' &&
    (existing === null || getDiskBaselineSignature(existing) !== expect.signature)
  ) {
    return { status: 'conflict', reason: 'baseline' }
  }
  if (!result.ok) {
    throw new WorkspaceSetupRefusal(
      `${relative}: ${result.error}${result.detail ? ` (${result.detail})` : ''}`
    )
  }
  const parent = relative.includes('/') ? relative.slice(0, relative.lastIndexOf('/')) : null
  if (parent) {
    await ensureContainedDirectory(root, parent)
  }
  // Re-walk after creating folders: nothing may have been swapped for a link meanwhile.
  const again = await resolveContainedPath(root, relative)
  const written = await writeManagedTextFile(again.absolute, relative, existing, result.text)
  // Exclusive create lost a race: the file appeared after the read, still never overwritten.
  return expect?.kind === 'absent' && written.status === 'conflict'
    ? { status: 'conflict', reason: 'exists' }
    : written
}

/**
 * 3.8 at Apply: the checker runs again on the files as they are now. It must still pick the file Review showed, and
 * that file must be the same one (identity), else the member reviews again.
 */
async function claudeImport(
  root: string,
  op: Extract<WorkspaceSetupHostOp, { op: 'claude-import' }>
): Promise<WorkspaceSetupEditResult> {
  if (!CLAUDE_MEMORY_FILES.some((name) => name === op.fileName)) {
    throw new WorkspaceSetupRefusal(`${op.fileName} is not a Claude memory file.`)
  }
  const files = (await claudeFiles(root)).filter((file) => file.location === 'root')
  const check = checkClaudeAgentsImport(claudeCheckInput(files))
  if (check.status !== 'needs-import') {
    return { status: 'not-needed' }
  }
  const approved = files.find((file) => file.fileName === op.fileName)
  if (check.target !== op.fileName || !approved || approved.identity !== op.identity) {
    throw new WorkspaceSetupRefusal(
      `Claude's memory files changed since Review (${check.target} needs the import now); review setup again.`
    )
  }
  if (approved.resolvesToAgentsMd) {
    return { status: 'not-needed' }
  }
  return editFile(root, op.fileName, op.edit, undefined)
}

/**
 * D5 cleanup: deletes only the named, session-owned draft files, then removes `.workspace/setup/` if nothing else is
 * left. Never recursive: a checkout or any other file there survives.
 */
/** `.personal-docs/` exists already (a plain folder or the member's own repo) or is created; a file there refuses. */
async function ensurePersonalDocs(root: string): Promise<{ created: boolean }> {
  const target = await resolveContainedPath(root, PERSONAL_DOCS_DIR, { targetMayBeRepo: true })
  if (target.existing) {
    if (!target.existing.isDirectory()) {
      throw new WorkspaceSetupRefusal(`${PERSONAL_DOCS_DIR} exists and is not a folder.`)
    }
    return { created: false }
  }
  return { created: await ensureContainedDirectory(root, PERSONAL_DOCS_DIR) }
}

async function removeSetupDrafts(
  root: string,
  files: readonly string[]
): Promise<{ removed: string[]; leftover: boolean }> {
  const folder = await resolveContainedPath(root, WORKSPACE_SETUP_DRAFT_DIR)
  if (!folder.existing) {
    return { removed: [], leftover: false }
  }
  if (!folder.existing.isDirectory()) {
    throw new WorkspaceSetupRefusal(`${WORKSPACE_SETUP_DRAFT_DIR} is not a folder.`)
  }
  const removed: string[] = []
  for (const name of files) {
    const target = await resolveContainedPath(root, `${WORKSPACE_SETUP_DRAFT_DIR}/${name}`)
    // A link entry is removed itself (unlink never follows it); folders and other kinds stay.
    if (target.existing && (target.existing.isFile() || target.existing.isSymbolicLink())) {
      await unlink(target.absolute)
      removed.push(name)
    }
  }
  try {
    await rmdir(folder.absolute)
    return { removed, leftover: false }
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error.code === 'ENOTEMPTY' || error.code === 'EEXIST')
    ) {
      return { removed, leftover: true }
    }
    throw error
  }
}

/** Runs one setup op against a registered root on this host; `expectedRootPath` pins the root Review used. */
export async function runWorkspaceSetupHostOp<K extends WorkspaceSetupHostOp['op']>(
  rootPath: string,
  expectedRootPath: string,
  op: Extract<WorkspaceSetupHostOp, { op: K }>,
  options: GitRuntimeOptions = {}
): Promise<WorkspaceSetupHostOpResult[K]> {
  if (!(await samePath(rootPath, expectedRootPath))) {
    throw new WorkspaceSetupRefusal(
      'This workspace moved since setup was reviewed; review it again.'
    )
  }
  assertWorkspaceSetupOpAllowed(op)
  const root = await canonicalWorkspaceRoot(rootPath)
  const run = async (): Promise<WorkspaceSetupHostOpResult[WorkspaceSetupHostOp['op']]> => {
    const request: WorkspaceSetupHostOp = op
    switch (request.op) {
      case 'inspect':
        return inspect(root, request, options)
      case 'path-states': {
        const states: Record<string, WorkspaceSetupPathState> = {}
        for (const relative of request.paths) {
          states[relative] = await pathState(root, relative)
        }
        return states
      }
      case 'edit-file':
        return editFile(root, request.path, request.edit, request.expect)
      case 'ensure-dir':
        return ensurePersonalDocs(root)
      case 'clone-admission':
        return admitClone(root, request, options)
      case 'info-exclude':
        return upsertGitInfoExcludeBlock(root, request.patterns, options)
      case 'claude-import':
        return claudeImport(root, request)
      case 'remove-setup-drafts':
        return removeSetupDrafts(root, request.files)
    }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the switch returns the result type of `op.op`, which is K.
  return (await run()) as WorkspaceSetupHostOpResult[K]
}
