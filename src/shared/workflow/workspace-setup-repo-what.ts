import {
  REPO_STACK_MAX_CHARS,
  REPO_WHAT_MAX_CHARS
} from '../workspace-kit/workspace-instructions-config'
import { oneLine } from '../workspace-kit/workspace-one-line'
import { workspaceCloneUrlError } from '../workspace-kit/workspace-relative-path'
import type { WorkspaceSetupDraftRepo } from './workspace-setup-draft'

/** The one-line description a row writes: line breaks folded, cut to the limit; undefined when empty. */
export function repoWhatText(what: string | undefined): string | undefined {
  const text = what === undefined ? '' : oneLine(what).slice(0, REPO_WHAT_MAX_CHARS).trim()
  return text === '' ? undefined : text
}

/** The remote a row records: its clone URL, else the origin found on disk; undefined when none Aurox can write. */
export function repoRemoteUrl(repo: WorkspaceSetupDraftRepo): string | undefined {
  const url = repo.clone?.url ?? repo.remoteUrl
  return url && workspaceCloneUrlError(url) === null ? url : undefined
}

/** The stack a row writes: the saved or planned one, else what the scan detected; undefined when none. */
export function repoStackText(
  repo: Pick<WorkspaceSetupDraftRepo, 'stack' | 'detectedStack'>
): string | undefined {
  const text = (value: string | undefined): string =>
    value === undefined ? '' : oneLine(value).slice(0, REPO_STACK_MAX_CHARS).trim()
  return text(repo.stack) || text(repo.detectedStack) || undefined
}

/** The description, stack and remote a multi-repo row writes to the config; each only when there is one. */
export function repoConfigFacts(repo: WorkspaceSetupDraftRepo): {
  what?: string
  stack?: string
  remote?: string
} {
  const what = repoWhatText(repo.what)
  const stack = repoStackText(repo)
  const remote = repoRemoteUrl(repo)
  return {
    ...(what ? { what } : {}),
    ...(stack ? { stack } : {}),
    ...(remote ? { remote } : {})
  }
}
