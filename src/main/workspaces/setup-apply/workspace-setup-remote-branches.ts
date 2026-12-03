// Branch names of a repository for the branch/folder split of a pasted branch-page link (3.6). Read-only.
import { gitExecFileAsync } from '../../git/command-runner/git-exec-file'
import {
  gitOptionsForWorktree,
  type GitRuntimeOptions
} from '../../git/command-runner/git-runtime-options'
import { promptGuardGitEnv } from '../../git/command-runner/git-environment/git-process-env'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../shared/workspace-kit/workspace-instructions-config'
import { workspaceCloneUrlError } from '../../../shared/workspace-kit/workspace-relative-path'
import { sanitizeSetupUrl } from '../../../shared/workflow/workspace-setup-url'
import { hasGitEntry, resolveContainedPath } from './workspace-setup-containment'
import { gitText, pathState } from './workspace-setup-host-reads'

const LS_REMOTE_TIMEOUT_MS = 10_000
const LOCAL_PREFIXES = ['refs/heads/', 'refs/remotes/origin/']

async function localBranchNames(
  root: string,
  repo: string,
  options: GitRuntimeOptions
): Promise<string[] | null> {
  let cwd = root
  if (repo !== WORKSPACE_ROOT_REPO_PATH) {
    if ((await pathState(root, repo)) !== 'git-repo') {
      return null
    }
    cwd = (await resolveContainedPath(root, repo, { targetMayBeRepo: true })).absolute
  } else if (!(await hasGitEntry(root))) {
    return null
  }
  const text = await gitText(
    cwd,
    ['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes/origin'],
    options
  )
  const names = (text ?? '').split('\n').flatMap((ref) => {
    const prefix = LOCAL_PREFIXES.find((candidate) => ref.startsWith(candidate))
    const name = prefix ? ref.slice(prefix.length) : ''
    return name && name !== 'HEAD' ? [name] : []
  })
  return names.length > 0 ? names : null
}

async function listRemoteBranches(
  root: string,
  url: string,
  options: GitRuntimeOptions
): Promise<string[] | null> {
  const clean = sanitizeSetupUrl(url)
  if (workspaceCloneUrlError(clean)) {
    return null
  }
  try {
    const { stdout } = await gitExecFileAsync(['ls-remote', '--heads', '--', clean], {
      ...gitOptionsForWorktree(root, options),
      env: promptGuardGitEnv(),
      timeout: LS_REMOTE_TIMEOUT_MS
    })
    const names = stdout
      .split('\n')
      .map((line) => (line.split('\t')[1]?.trim() ?? '').replace(/^refs\/heads\//, ''))
      .filter((name) => name !== '')
    return names.length > 0 ? [...new Set(names)] : null
  } catch {
    // Offline, private without auth or a timeout: the caller keeps its simple guess; the error may echo the URL.
    return null
  }
}

export async function readRemoteBranches(
  root: string,
  url: string,
  repo: string | undefined,
  options: GitRuntimeOptions
): Promise<{ branches: string[] | null }> {
  const local = repo === undefined ? null : await localBranchNames(root, repo, options)
  return { branches: local ?? (await listRemoteBranches(root, url, options)) }
}
