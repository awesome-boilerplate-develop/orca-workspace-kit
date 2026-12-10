// Host-side reads for Project Setup: lossless text, path states and Git answers, all inside the root.
import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { isUtf8 } from 'node:buffer'
import { gitExecFileAsync } from '../../git/command-runner/git-exec-file'
import {
  gitOptionsForWorktree,
  type GitRuntimeOptions
} from '../../git/command-runner/git-runtime-options'
import { normalizeRuntimePathForComparison } from '../../../shared/file-access/cross-platform-path'
import {
  detectRepoStack,
  REPO_STACK_TEXT_FILES
} from '../../../shared/workflow/workspace-setup-repo-stack'
import { sanitizeSetupUrl } from '../../../shared/workflow/workspace-setup-url'
import type {
  WorkspaceSetupRepoFact,
  WorkspaceSetupFolderState,
  WorkspaceSetupHostFile,
  WorkspaceSetupPathState
} from '../../../shared/workflow/workspace-setup-host-ops'
import {
  hasGitEntry,
  resolveContainedPath,
  WorkspaceSetupRefusal
} from './workspace-setup-containment'

export async function gitText(
  cwd: string,
  args: string[],
  options: GitRuntimeOptions
): Promise<string | null> {
  try {
    const { stdout } = await gitExecFileAsync(args, gitOptionsForWorktree(cwd, options))
    return stdout.trim() || null
  } catch {
    return null
  }
}
/** The checked-out branch name; a detached HEAD (`HEAD`) and an unborn branch are unknown, not a branch. */
export async function readCurrentBranch(
  cwd: string,
  options: GitRuntimeOptions
): Promise<string | null> {
  const name = await gitText(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'], options)
  return name === 'HEAD' ? null : name
}
export async function readPathStates(
  root: string,
  paths: readonly string[]
): Promise<Record<string, WorkspaceSetupPathState>> {
  const states: Record<string, WorkspaceSetupPathState> = {}
  for (const relative of paths) {
    states[relative] = await pathState(root, relative)
  }
  return states
}
/** The origin URL with any password removed; null without an origin. */
export async function readOriginUrl(
  cwd: string,
  options: GitRuntimeOptions
): Promise<string | null> {
  const url = await gitText(cwd, ['config', '--get', 'remote.origin.url'], options)
  return url ? sanitizeSetupUrl(url) : null
}
/** Unix seconds of the newest commit as epoch ms; null for a repo without commits. */
async function readLastCommitAt(cwd: string, options: GitRuntimeOptions): Promise<number | null> {
  const seconds = Number(await gitText(cwd, ['log', '-1', '--format=%ct'], options))
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null
}

/** Whether the repo folder holds a regular `AGENTS.md` of its own (a link or folder of that name does not count). */
export async function repoHasAgentsMd(root: string, relative: string): Promise<boolean> {
  try {
    const { absolute } = await resolveContainedPath(root, relative, { targetMayBeRepo: true })
    return (await lstat(join(absolute, 'AGENTS.md'))).isFile()
  } catch {
    return false
  }
}

const MAX_STACK_FILE_BYTES = 512 * 1024

/** The 2–3 main frameworks from the repo root's `package.json` and common config files; undefined when none. */
export async function readRepoStack(root: string, relative: string): Promise<string | undefined> {
  try {
    const { absolute } = await resolveContainedPath(root, relative, { targetMayBeRepo: true })
    const names = await readdir(absolute)
    const wanted = [
      ...REPO_STACK_TEXT_FILES.filter((name) => names.includes(name)),
      ...names.filter((name) => name.endsWith('.csproj')).slice(0, 1)
    ]
    const texts: Record<string, string> = {}
    for (const name of wanted) {
      const file = join(absolute, name)
      const info = await lstat(file)
      if (info.isFile() && info.size <= MAX_STACK_FILE_BYTES) {
        texts[name] = await readFile(file, 'utf8')
      }
    }
    return detectRepoStack({ names, texts })
  } catch {
    return undefined
  }
}

/**
 * One read per repo folder, in parallel; a path that is not a repo on disk reads as unknown. `remotes` adds the
 * origin URL (one more Git call per repo) and answers `{ branch, remoteUrl }` instead of the bare branch; `details`
 * adds the last commit time and whether the repo has an `AGENTS.md` (H3).
 */
export async function readRepoBranches(
  root: string,
  paths: readonly string[],
  options: GitRuntimeOptions,
  remotes = false,
  details = false
): Promise<Record<string, string | null | WorkspaceSetupRepoFact>> {
  const withRemotes = remotes || details
  const entries = await Promise.all(
    paths.map(async (relative) => {
      if ((await pathState(root, relative)) !== 'git-repo') {
        return [relative, withRemotes ? { branch: null, remoteUrl: null } : null] as const
      }
      const { absolute } = await resolveContainedPath(root, relative, { targetMayBeRepo: true })
      if (!withRemotes) {
        return [relative, await readCurrentBranch(absolute, options)] as const
      }
      const [branch, remoteUrl, lastCommitAt, hasAgentsMd, detectedStack] = await Promise.all([
        readCurrentBranch(absolute, options),
        readOriginUrl(absolute, options),
        details ? readLastCommitAt(absolute, options) : undefined,
        details ? repoHasAgentsMd(root, relative) : undefined,
        details ? readRepoStack(root, relative) : undefined
      ])
      return [
        relative,
        {
          branch,
          remoteUrl,
          ...(details
            ? {
                lastCommitAt: lastCommitAt ?? null,
                hasAgentsMd,
                ...(detectedStack !== undefined ? { detectedStack } : {})
              }
            : {})
        }
      ] as const
    })
  )
  return Object.fromEntries(entries)
}
export async function samePath(left: string, right: string): Promise<boolean> {
  const real = async (path: string) => realpath(path).catch(() => path)
  return (
    normalizeRuntimePathForComparison(await real(left)) ===
    normalizeRuntimePathForComparison(await real(right))
  )
}
/** Setup files are small text files; anything larger is not one Orca manages. */
export const MAX_SETUP_TEXT_BYTES = 1024 * 1024

/** A bounded read of a regular file as lossless UTF-8. */
export async function readLosslessText(path: string): Promise<string> {
  const stats = await stat(path)
  if (!stats.isFile()) {
    throw new WorkspaceSetupRefusal('not a regular file')
  }
  if (stats.size > MAX_SETUP_TEXT_BYTES) {
    throw new WorkspaceSetupRefusal('larger than 1 MB; setup does not rewrite it')
  }
  const bytes = await readFile(path)
  if (!isUtf8(bytes)) {
    throw new WorkspaceSetupRefusal('not UTF-8 text; setup will not rewrite it')
  }
  return bytes.toString('utf8')
}
export async function readSetupFile(
  root: string,
  relative: string
): Promise<WorkspaceSetupHostFile> {
  try {
    const target = await resolveContainedPath(root, relative)
    if (!target.existing) {
      return { text: null, problem: null }
    }
    if (!target.existing.isFile()) {
      return { text: null, problem: `${relative} is not a regular file` }
    }
    return { text: await readLosslessText(target.absolute), problem: null }
  } catch (error) {
    if (error instanceof WorkspaceSetupRefusal) {
      return {
        text: null,
        problem: error.message.startsWith(relative)
          ? error.message
          : `${relative}: ${error.message}`
      }
    }
    throw error
  }
}
export async function pathState(root: string, relative: string): Promise<WorkspaceSetupPathState> {
  try {
    const target = await resolveContainedPath(root, relative, { targetMayBeRepo: true })
    if (!target.existing) {
      return 'missing'
    }
    if (!target.existing.isDirectory()) {
      return 'file'
    }
    return (await hasGitEntry(target.absolute)) ? 'git-repo' : 'directory'
  } catch (error) {
    if (error instanceof WorkspaceSetupRefusal) {
      return 'blocked'
    }
    throw error
  }
}

/** {@link pathState} that also tells an empty folder from one holding entries. */
export async function folderState(
  root: string,
  relative: string
): Promise<WorkspaceSetupFolderState> {
  const state = await pathState(root, relative)
  if (state !== 'directory') {
    return state
  }
  const { absolute } = await resolveContainedPath(root, relative)
  return (await readdir(absolute)).length === 0 ? 'empty-directory' : 'directory'
}
