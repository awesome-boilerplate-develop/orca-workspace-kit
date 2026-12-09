import { REPO_WHAT_MAX_CHARS } from '../workspace-kit/workspace-instructions-config'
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
