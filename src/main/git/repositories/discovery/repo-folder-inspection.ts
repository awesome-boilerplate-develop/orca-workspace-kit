import { resolve } from 'node:path'
import { realpath } from 'node:fs/promises'
import {
  mainCheckoutFromGitDirs,
  normalizeGitRepoRootForInputPath,
  probeGitRepo,
  readGitPathOutput,
  type GitRepoProbe
} from './repo-detection'
import { gitRepoOutput, runGitRepoCommands, type GitRepoCommands } from './repo-detection-command'
import { extractExecError } from '../../command-runner/process-capture/exec-error'

/** What a folder is to Git, with no `.git` marker guessing: Git's own answer, or unavailable. */
export type GitFolderInspection =
  | { kind: 'not-repo' }
  | { kind: 'unavailable'; message?: string }
  | { kind: 'repo'; toplevel: string; linkedWorktree: boolean }

// Git's own answer outside every repository. gitExecFileAsync pins LANGUAGE=en/LC_ALL (untranslatedGitOutputEnv) and
// this probe runs host Git, so the text does not depend on the member's locale.
const NOT_A_GIT_REPOSITORY_RE = /^fatal: not a git repository\b/im

function* inspectGitFolderCommands(
  path: string
): GitRepoCommands<{ probe: GitRepoProbe; toplevel: string | null; notRepo: boolean }> {
  const probe = yield* probeGitRepo(path, true)
  if (probe.result === 'indeterminate' && !probe.ownershipError) {
    // Outside every repo Git exits 128 instead of answering false/false: only that exact refusal is "not a repo";
    // Git missing, a timeout or any other failure stays unavailable.
    try {
      yield* gitRepoOutput(['rev-parse', '--git-dir'], { cwd: path })
    } catch (error) {
      return {
        probe,
        toplevel: null,
        notRepo: NOT_A_GIT_REPOSITORY_RE.test(extractExecError(error).stderr)
      }
    }
    return { probe, toplevel: null, notRepo: false }
  }
  if (probe.result !== 'repo' || !probe.insideWorkTree) {
    return { probe, toplevel: null, notRepo: false }
  }
  try {
    const output = yield* gitRepoOutput(['rev-parse', '--show-toplevel'], { cwd: path })
    return { probe, toplevel: readGitPathOutput(output) || null, notRepo: false }
  } catch {
    return { probe, toplevel: null, notRepo: false }
  }
}

async function canonicalizeGitDirPathAsync(path: string): Promise<string> {
  try {
    return await realpath(path)
  } catch {
    return path
  }
}

/**
 * The registration probe's classification for workspace folders, run fully async (no sync fs on main).
 * Unlike {@link inspectGitRepoForRegistrationAsync} it never falls back to a `.git` marker: an indeterminate Git
 * answer stays `unavailable`, so a caller never mistakes an unanswered probe for a plain folder.
 */
export async function inspectGitFolderAsync(path: string): Promise<GitFolderInspection> {
  const { probe, toplevel, notRepo } = await runGitRepoCommands(inspectGitFolderCommands(path))
  if (probe.ownershipError) {
    return { kind: 'unavailable', message: probe.ownershipError }
  }
  if (probe.result === 'not-repo') {
    return { kind: 'not-repo' }
  }
  if (notRepo) {
    return { kind: 'not-repo' }
  }
  if (probe.result !== 'repo' || !toplevel) {
    return { kind: 'unavailable' }
  }
  const linked =
    probe.gitDir && probe.commonDir
      ? mainCheckoutFromGitDirs(
          await canonicalizeGitDirPathAsync(resolve(path, probe.gitDir)),
          await canonicalizeGitDirPathAsync(resolve(path, probe.commonDir))
        ) !== null
      : false
  return {
    kind: 'repo',
    toplevel: normalizeGitRepoRootForInputPath(path, toplevel),
    linkedWorktree: linked
  }
}

/** Every worktree Git lists for the repo at `path` (main first), from `git worktree list --porcelain`. */
export async function listGitWorktreePathsAsync(path: string): Promise<string[] | null> {
  try {
    const output = await runGitRepoCommands(
      gitRepoOutput(['worktree', 'list', '--porcelain'], { cwd: path })
    )
    return output
      .split('\n')
      .filter((line) => line.startsWith('worktree '))
      .map((line) => line.slice('worktree '.length))
  } catch {
    return null
  }
}
