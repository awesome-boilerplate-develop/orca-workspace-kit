import type { GitRuntimeOptions } from '../../git/command-runner/git-runtime-options'
import { inspectGitFolderAsync } from '../../git/repositories/discovery/repo-folder-inspection'
import {
  inspectInfoExcludeLayout,
  upsertGitInfoExcludeBlock
} from '../../git/repositories/workspace-git-setup'
import { checkClaudeAgentsImport } from '../../../shared/workspace-kit/claude-agents-import'
import { applyWorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import type { WorkspaceFileEdit } from '../../../shared/workspace-kit/workspace-file-edit'
import { readdir } from 'node:fs/promises'
import type { LiveRuleRequirement } from '../../../shared/workspace-kit/workspace-live-rule-requirement'
import { holdsLiveRule } from '../../../shared/workspace-kit/workspace-live-rule-requirement'
import {
  CLAUDE_MEMORY_FILES,
  GITKEEP_FILE,
  PERSONAL_DOCS_DIR
} from '../../../shared/workspace-kit/workspace-managed-blocks'
import type {
  WorkspaceSetupCloneAdmission,
  WorkspaceSetupEditResult,
  WorkspaceSetupFolderState,
  WorkspaceSetupHostFacts,
  WorkspaceSetupHostFile,
  WorkspaceSetupHostOp,
  WorkspaceSetupHostOpResult,
  WorkspaceSetupPathState,
  WorkspaceSetupWriteExpectation
} from '../../../shared/workflow/workspace-setup-host-ops'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import { claudeCheckInput } from '../../../shared/workflow/workspace-setup-host-ops'
import {
  canonicalWorkspaceRoot,
  ensureContainedDirectory,
  deleteManagedTextFile,
  resolveContainedPath,
  WorkspaceSetupRefusal,
  writeManagedTextFile
} from './workspace-setup-containment'
import {
  folderState,
  pathState,
  readCurrentBranch,
  readOriginUrl,
  readPathStates,
  readRepoBranches,
  readLosslessText,
  readSetupFile,
  samePath
} from './workspace-setup-host-reads'
import { admitClone } from './workspace-setup-clone-admission'
import { readSetupDraftsOnHost, removeSetupDrafts } from './workspace-setup-draft-files'
import { claudeFiles, claudeVersion } from './workspace-setup-claude-files'
import { assertWorkspaceSetupOpAllowed } from './workspace-setup-host-allowlist'
import { readRemoteBranches } from './workspace-setup-remote-branches'
import { runWorkspaceSkillsOp } from './workspace-setup-skills-ops'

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
              branch: await readCurrentBranch(root, options),
              remoteUrl: await readOriginUrl(root, options),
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
  const folders: Record<string, WorkspaceSetupFolderState> = {}
  for (const relative of op.folders ?? []) {
    folders[relative] = await folderState(root, relative)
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
    folders,
    clones,
    claude: { files: claude, version },
    appendRuleLines: true,
    ruleLineEdits: true,
    skillsApply: true
  }
}

/** Each moved rule's new place is read now and must still hold the rule as a live line (never a fence, comment or HTML block). */
async function requirementsHold(
  root: string,
  requires: readonly LiveRuleRequirement[]
): Promise<boolean> {
  for (const need of requires) {
    const target = await resolveContainedPath(root, need.path)
    if (!target.existing?.isFile()) {
      return false
    }
    if (!holdsLiveRule(await readLosslessText(target.absolute), need.place, need.text)) {
      return false
    }
  }
  return true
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
  if (edit.type === 'splice-file' && existing === null) {
    // Gone already (a retry after the delete landed) is done; lines to add have no file to go to.
    return edit.splices.every((splice) => splice.text === '')
      ? { status: 'unchanged' }
      : { status: 'conflict', reason: 'missing' }
  }
  // A retry after the write landed: the file is the planned result, so its ranges are not applied a second time.
  if (
    existing !== null &&
    expect?.kind === 'signature' &&
    expect.landed !== undefined &&
    getDiskBaselineSignature(existing) === expect.landed
  ) {
    return { status: 'unchanged' }
  }
  if (edit.type === 'splice-file' && !(await requirementsHold(root, edit.requires ?? []))) {
    return { status: 'conflict', reason: 'destination' }
  }
  const result = applyWorkspaceFileEdit(existing, edit)
  // Checked even for a no-op edit: a file changed since Review is never reported as done.
  if (
    expect?.kind === 'signature' &&
    (existing === null || getDiskBaselineSignature(existing) !== expect.signature)
  ) {
    return { status: 'conflict', reason: 'baseline' }
  }
  // The file already holds exactly what this op writes (say, a run interrupted after its write landed): done, and
  // nothing is overwritten, so no other expectation needs to hold.
  if (result.ok && !result.changed) {
    return { status: 'unchanged' }
  }
  // Checked against the same read the compare-and-write below starts from.
  if (expect?.kind === 'absent' && existing !== null) {
    return { status: 'conflict', reason: 'exists' }
  }
  if (!result.ok) {
    throw new WorkspaceSetupRefusal(
      `${relative}: ${result.error}${result.detail ? ` (${result.detail})` : ''}`
    )
  }
  if (result.deleted && existing !== null) {
    // Deleting a member's file is only ever done against the exact text the member's edits started from.
    if (expect?.kind !== 'signature') {
      throw new WorkspaceSetupRefusal(
        `${relative}: setup deletes a rule file only from a known state.`
      )
    }
    const again = await resolveContainedPath(root, relative)
    return deleteManagedTextFile(again.absolute, relative, existing)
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

/**
 * A skeleton folder is created when missing; while it holds nothing it gets an empty `.gitkeep`, created exclusively
 * (never overwritten). A folder that already has entries is left as it is, and a `.gitkeep` is never removed.
 */
async function ensureSkeletonFolder(root: string, relative: string): Promise<{ created: boolean }> {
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
      case 'path-states':
        return readPathStates(root, request.paths)
      case 'repo-branches':
        return readRepoBranches(root, request.paths, options, request.remotes === true)
      case 'remote-branches':
        return readRemoteBranches(root, request.url, request.repo, options)
      case 'edit-file':
        return editFile(root, request.path, request.edit, request.expect)
      case 'ensure-dir':
        return request.gitkeep ? ensureSkeletonFolder(root, request.path) : ensurePersonalDocs(root)
      case 'clone-admission':
        return admitClone(root, request, options)
      case 'info-exclude':
        return upsertGitInfoExcludeBlock(root, request.patterns, options)
      case 'claude-import':
        return claudeImport(root, request)
      case 'append-rule-lines':
        return editFile(
          root,
          request.path,
          {
            type: 'rule-file',
            rule: { when: request.when, content: request.content, addLines: true }
          },
          request.expect
        )
      case 'remove-setup-drafts':
        return removeSetupDrafts(root, request.files)
      case 'read-setup-drafts':
        return readSetupDraftsOnHost(root)
      case 'skills-scan':
      case 'skills-apply':
        return runWorkspaceSkillsOp(root, request, options)
    }
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the switch returns the result type of `op.op`, which is K.
  return (await run()) as WorkspaceSetupHostOpResult[K]
}
