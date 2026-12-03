// 3.3: clone URLs pasted on Repositories, one per line with an optional branch. The text is part of the draft, so it
// survives Finish later; Add and Continue move the valid lines into "Will clone" rows and keep only the rejected ones.
import { normalizeGitRemoteUrl } from '../git/remotes/git-remote-identity'
import { workspaceCloneUrlError } from '../workspace-kit/workspace-relative-path'
import type { WorkspaceSetupDraft, WorkspaceSetupDraftRepo } from './workspace-setup-draft'
import { sanitizeSetupUrl } from './workspace-setup-url'
import { parseBrowseUrl, splitBrowseRef } from './workspace-setup-browse-url'
import type { WorkspaceSetupMemberEdit } from './workspace-setup-member-edits'

export type PastedCloneLines = {
  rows: WorkspaceSetupDraftRepo[]
  /** The lines that could not become rows, as typed, each with why. */
  rejected: { line: string; message: string }[]
}

/** The folder a clone lands in: the URL's last path segment without `.git`. */
export function cloneFolderName(url: string): string | null {
  const name = normalizeGitRemoteUrl(url)?.split('/').pop()
  return name && name !== '.' && name !== '..' ? name : null
}

/**
 * Pasted text keeps what the member typed except credentials: a password in `scheme://user:pass@` and query or
 * fragment strings are dropped (neither is valid in a clone URL), so a token never reaches the saved draft.
 */
export function stripPastedUrlCredentials(text: string): string {
  return text
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/[^\s/@:]*):[^\s/@]*@/gi, '$1@')
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/[^\s?#]*)[?#][^\s]*/gi, '$1')
}

/** Rows for each valid line; a folder already listed (or pasted twice) is rejected, never renamed. */
export function parsePastedCloneLines(
  text: string,
  takenPaths: readonly string[]
): PastedCloneLines {
  const taken = new Set(takenPaths.map((path) => path.toLowerCase()))
  const rows: WorkspaceSetupDraftRepo[] = []
  const rejected: PastedCloneLines['rejected'] = []
  for (const line of text.split(/\r?\n/)) {
    const [rawUrl, branch, ...rest] = line.trim().split(/\s+/)
    if (!rawUrl) {
      continue
    }
    const link = parseBrowseUrl(rawUrl)
    const url = link ? link.repoUrl : sanitizeSetupUrl(rawUrl)
    const linkBranch = link ? splitBrowseRef(link, null).branch : null
    const urlError =
      rest.length > 0 ? 'one URL and an optional branch per line' : workspaceCloneUrlError(url)
    const folder = urlError ? null : cloneFolderName(url)
    if (urlError || !folder) {
      rejected.push({ line, message: `${rawUrl}: ${urlError ?? 'no repository name in this URL'}` })
      continue
    }
    if (taken.has(folder.toLowerCase())) {
      rejected.push({ line, message: `${rawUrl}: ${folder} is already listed` })
      continue
    }
    taken.add(folder.toLowerCase())
    rows.push({
      path: folder,
      roles: ['implementation'],
      source: 'manual',
      clone: { url, branch: branch ?? linkBranch },
      branch: null,
      remoteUrl: null,
      ignoredByRoot: null,
      included: true
    })
  }
  return { rows, rejected }
}

/**
 * Add (and Continue) as member edits: each valid line becomes an `add-repo` row (the member's in full) and the text
 * keeps only the rejected lines. Empty when nothing was pasted.
 */
export function pastedCloneEdits(
  draft: Pick<WorkspaceSetupDraft, 'repos' | 'pendingCloneUrls'>
): WorkspaceSetupMemberEdit[] {
  if (draft.pendingCloneUrls === '') {
    return []
  }
  const { rows, rejected } = parsePastedCloneLines(
    draft.pendingCloneUrls,
    draft.repos.map((repo) => repo.path)
  )
  return [
    ...rows.map((row): WorkspaceSetupMemberEdit => {
      const { source: _source, memberEdits: _edits, ...fields } = row
      return { kind: 'add-repo', row: fields }
    }),
    { kind: 'pending-clone-urls', text: rejected.map((entry) => entry.line).join('\n') }
  ]
}
