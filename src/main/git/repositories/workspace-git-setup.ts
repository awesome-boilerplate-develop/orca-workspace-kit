import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { isUtf8 } from 'node:buffer'
import { gitExecFileAsync } from '../command-runner/git-exec-file'
import {
  gitOptionsForWorktree,
  type GitRuntimeOptions
} from '../command-runner/git-runtime-options'
import { normalizeRuntimePathForComparison } from '../../../shared/file-access/cross-platform-path'
import { upsertMarkedBlock } from '../../../shared/workspace-kit/marked-block'
import { MANAGED_BLOCK_LABEL } from '../../../shared/workspace-kit/workspace-managed-blocks'
import { workspaceRelativePathError } from '../../../shared/workspace-kit/workspace-relative-path'
import type {
  WorkspaceSetupEditResult,
  WorkspaceSetupHostFacts
} from '../../../shared/workflow/workspace-setup-host-ops'
import { inspectGitFolderAsync } from './discovery/repo-folder-inspection'
import { normalizeGitRepoRootForInputPath, readGitPathOutput } from './discovery/repo-detection'
import {
  ensureContainedDirectory,
  lstatOrNull,
  WorkspaceSetupRefusal,
  writeManagedTextFile
} from '../../workspaces/setup-apply/workspace-setup-containment'

export type WorkspaceGitInitResult = { initialized: boolean }

async function samePath(left: string, right: string): Promise<boolean> {
  const real = async (path: string) => realpath(path).catch(() => path)
  return (
    normalizeRuntimePathForComparison(await real(left)) ===
    normalizeRuntimePathForComparison(await real(right))
  )
}

/**
 * F4 / 3.4: `git init` a workspace root that is not a Git root yet. Local, no remote, never a commit. A root inside
 * another checkout is refused: a nested repository there would hide the root from its parent's history.
 */
export async function initWorkspaceGitRepository(
  path: string,
  options: GitRuntimeOptions = {}
): Promise<WorkspaceGitInitResult> {
  const inspection = await inspectGitFolderAsync(path)
  if (inspection.kind === 'unavailable') {
    throw new Error(inspection.message ?? 'Git could not inspect this folder.')
  }
  if (inspection.kind === 'repo') {
    if (await samePath(inspection.toplevel, path)) {
      return { initialized: false }
    }
    throw new WorkspaceSetupRefusal(
      `This folder is inside the repository at ${inspection.toplevel}; setup does not create a repository inside another one.`
    )
  }
  await gitExecFileAsync(['init'], gitOptionsForWorktree(path, options))
  return { initialized: true }
}

/** Only root-anchored folder patterns (`/name/`); renderer input must not inject other ignore lines. */
export function infoExcludePatternError(pattern: string): string | null {
  if (!pattern.startsWith('/') || !pattern.endsWith('/') || pattern.length < 3) {
    return `exclude pattern must look like /folder/: ${pattern}`
  }
  const error = workspaceRelativePathError(pattern.slice(1, -1))
  return error ? `${pattern}: ${error}` : null
}

async function gitPath(root: string, args: string[], options: GitRuntimeOptions): Promise<string> {
  const { stdout } = await gitExecFileAsync(args, gitOptionsForWorktree(root, options))
  const reported = normalizeGitRepoRootForInputPath(root, readGitPathOutput(stdout))
  return isAbsolute(reported) ? reported : resolve(root, reported)
}

/**
 * 3.4b layout proof: the root's metadata must be its own `<root>/.git` folder (git dir and common dir alike), and
 * `info/` and `info/exclude` must not be links. A linked worktree or separate git dir is `external` and refused.
 */
export async function inspectInfoExcludeLayout(
  root: string,
  options: GitRuntimeOptions = {}
): Promise<WorkspaceSetupHostFacts['exclude']> {
  const own = join(root, '.git')
  const ownStats = await lstatOrNull(own)
  if (!ownStats?.isDirectory()) {
    return { state: 'external', path: null, text: null }
  }
  const gitDir = await gitPath(root, ['rev-parse', '--absolute-git-dir'], options)
  const commonDir = await gitPath(root, ['rev-parse', '--git-common-dir'], options)
  if (!(await samePath(gitDir, own)) || !(await samePath(commonDir, own))) {
    return { state: 'external', path: null, text: null }
  }
  const info = join(own, 'info')
  const exclude = join(info, 'exclude')
  const [infoStats, excludeStats] = await Promise.all([lstatOrNull(info), lstatOrNull(exclude)])
  if (infoStats?.isSymbolicLink() || excludeStats?.isSymbolicLink()) {
    return { state: 'symlink', path: exclude, text: null }
  }
  if (excludeStats && !excludeStats.isFile()) {
    return { state: 'symlink', path: exclude, text: null }
  }
  let text: string | null = null
  if (excludeStats) {
    const bytes = await readFile(exclude)
    if (!isUtf8(bytes)) {
      throw new WorkspaceSetupRefusal(
        '.git/info/exclude is not UTF-8 text; setup will not rewrite it.'
      )
    }
    text = bytes.toString('utf8')
  }
  return { state: 'own', path: exclude, text }
}

/** F4 / 3.4b: Orca's block in the root repo's own `.git/info/exclude`, compare-and-write, idempotent. */
export async function upsertGitInfoExcludeBlock(
  root: string,
  patterns: readonly string[],
  options: GitRuntimeOptions = {}
): Promise<WorkspaceSetupEditResult> {
  const invalid = patterns.map(infoExcludePatternError).find((error) => error !== null)
  if (invalid) {
    throw new WorkspaceSetupRefusal(invalid)
  }
  const layout = await inspectInfoExcludeLayout(root, options)
  if (layout.state !== 'own' || !layout.path) {
    throw new WorkspaceSetupRefusal(
      layout.state === 'symlink'
        ? '.git/info/exclude is a link; setup does not write through links.'
        : "This repository's Git metadata is outside its folder (a linked worktree or separate git dir); setup does not write there."
    )
  }
  const result = upsertMarkedBlock(layout.text, {
    syntax: 'hash-comment',
    label: MANAGED_BLOCK_LABEL,
    lines: patterns,
    placement: 'bottom'
  })
  if (!result.ok) {
    throw new WorkspaceSetupRefusal(`.git/info/exclude: ${result.error}`)
  }
  if (!result.changed) {
    return { status: 'unchanged' }
  }
  // `.git` itself is checked above; only `info/` may be missing in a fresh repository.
  const created = await lstatOrNull(join(root, '.git', 'info'))
  if (!created) {
    await ensureContainedDirectory(join(root, '.git'), 'info')
  }
  return writeManagedTextFile(layout.path, '.git/info/exclude', layout.text, result.text)
}
