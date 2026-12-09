// H3: is a remote repository public or private? Asked of its host the way Aurox is already signed in (no new login).
// Read-only and best effort: a host Aurox does not know, a signed-out host or any error answers null.
import { ghExecFileAsync } from '../../git/command-runner/hosted-cli/gh-exec-file'
import { glabExecFileAsync } from '../../git/command-runner/hosted-cli/glab-exec-file'
import { parseGitHubRemoteIdentity } from '../../github/repositories/github-remote-identity-parsing'
import { parseGitLabProjectRef } from '../../gitlab/projects/project-ref-parser'
import { detectAzureDevOpsRemote } from '../../azure-devops/boards/account-service'
import { getAzureDevOpsAccount } from '../../azure-devops/boards/account-store'
import { createAccountRequester } from '../../azure-devops/boards/boards-request'
import { parseAzureDevOpsRepoRef } from '../../azure-devops/repository-ref'
import { getPublicForgeProviderForHost } from '../../../shared/git/remotes/public-forge-host'
import type { WorkspaceRemoteVisibility } from '../../../shared/workflow/workspace-setup-host-ops'

const LOOKUP_TIMEOUT_MS = 8_000
const MAX_PARALLEL_LOOKUPS = 4

type Visibility = WorkspaceRemoteVisibility | null

async function githubVisibility(remoteUrl: string): Promise<Visibility> {
  const identity = parseGitHubRemoteIdentity(remoteUrl)
  if (!identity) {
    return null
  }
  const { stdout } = await ghExecFileAsync(
    ['api', `repos/${identity.owner}/${identity.repo}`, '--jq', '.private'],
    { host: identity.host, timeout: LOOKUP_TIMEOUT_MS, idempotent: true }
  )
  const answer = stdout.trim()
  return answer === 'true' ? 'private' : answer === 'false' ? 'public' : null
}

async function gitlabVisibility(remoteUrl: string): Promise<Visibility> {
  const ref = parseGitLabProjectRef(remoteUrl)
  if (!ref) {
    return null
  }
  const { stdout } = await glabExecFileAsync(
    ['api', `projects/${encodeURIComponent(ref.path)}`, '--hostname', ref.host],
    { timeout: LOOKUP_TIMEOUT_MS, idempotent: true }
  )
  const parsed: unknown = JSON.parse(stdout)
  const visibility =
    parsed !== null && typeof parsed === 'object' && 'visibility' in parsed
      ? parsed.visibility
      : null
  // GitLab's third level, internal, is visible to every signed-in user of the instance: not public.
  return visibility === 'public'
    ? 'public'
    : visibility === 'private' || visibility === 'internal'
      ? 'private'
      : null
}

async function azureVisibility(remoteUrl: string): Promise<Visibility> {
  const ref = parseAzureDevOpsRepoRef(remoteUrl)
  const detected = ref ? await detectAzureDevOpsRemote(remoteUrl) : null
  const accountId = detected?.matchingAccountIds[0]
  const account = accountId ? await getAzureDevOpsAccount(accountId) : null
  if (!ref || !account) {
    return null
  }
  const repository = await createAccountRequester(account)<{ project?: { visibility?: unknown } }>(
    `/${encodeURIComponent(ref.project)}/_apis/git/repositories/${encodeURIComponent(ref.repository)}`
  )
  const visibility = repository.project?.visibility
  return visibility === 'public' || visibility === 1
    ? 'public'
    : visibility === 'private' || visibility === 0
      ? 'private'
      : null
}

function hostOf(remoteUrl: string): string | null {
  const scp = /^[^@\s/:]+@([^:\s]+):/.exec(remoteUrl.trim())
  if (scp) {
    return scp[1]
  }
  try {
    return new URL(remoteUrl.trim()).host
  } catch {
    return null
  }
}

export async function readRemoteVisibility(remoteUrl: string): Promise<Visibility> {
  const host = hostOf(remoteUrl)
  const provider = host ? getPublicForgeProviderForHost(host) : null
  try {
    if (provider === 'github') {
      return await githubVisibility(remoteUrl)
    }
    if (provider === 'gitlab') {
      return await gitlabVisibility(remoteUrl)
    }
    if (provider === 'azure-devops') {
      return await azureVisibility(remoteUrl)
    }
  } catch {
    return null
  }
  return null
}

/** One answer per distinct URL, a few lookups at a time so a long list never floods the provider CLIs. */
export async function readRemoteVisibilities(
  urls: readonly string[]
): Promise<Record<string, Visibility>> {
  const unique = [...new Set(urls)]
  const answers: Record<string, Visibility> = {}
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < unique.length) {
      const url = unique[next++]
      answers[url] = await readRemoteVisibility(url)
    }
  }
  await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL_LOOKUPS, unique.length) }, worker))
  return answers
}
