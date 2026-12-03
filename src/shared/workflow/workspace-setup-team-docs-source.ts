// 3.6 team docs form: what a typed repository URL means (a repo the workspace already has, or a clone) and the
// docs entry each answer writes. Pure, so the Docs step and its checks agree.
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../workspace-kit/workspace-instructions-config'
import { sameCloneOrigin } from '../workspace-kit/workspace-relative-path'
import { parseBrowseUrl, splitBrowseRef } from './workspace-setup-browse-url'
import { cloneFolderName } from './workspace-setup-clone-paste'
import { draftTeamDocsEntries } from './workspace-setup-draft-checks'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import { includedDraftRepos } from './workspace-setup-draft'

type RepoTeamDocs = Extract<WorkspaceTeamDocs, { repo: string }>

/** A repo the workspace has (or will have after Apply) and where its origin points; null when unknown. */
export type TeamDocsRepoCandidate = { path: string; remoteUrl: string | null }

/** 'url': a repository entered by URL (or an existing repo); 'folder': a local folder, inside the root or not. */
export type TeamDocsFormMode = 'url' | 'folder'

export function teamDocsFormMode(docs: WorkspaceTeamDocs): TeamDocsFormMode {
  return 'repo' in docs ? 'url' : 'folder'
}

/**
 * The repos a pasted URL is compared with: each included repo by its origin (a repo still to be cloned by its clone
 * URL); a single-repo workspace has only the root, whose origin the host reports separately.
 */
export function teamDocsRepoCandidates(
  draft: WorkspaceSetupDraft,
  rootRemoteUrl: string | null
): TeamDocsRepoCandidate[] {
  if (draft.kind === 'single-repo') {
    return [{ path: WORKSPACE_ROOT_REPO_PATH, remoteUrl: rootRemoteUrl }]
  }
  return includedDraftRepos(draft).map((repo) => ({
    path: repo.path,
    remoteUrl: repo.clone?.url ?? repo.remoteUrl
  }))
}

/**
 * The repo whose origin is this URL: host compared case-insensitively, `.git` and a trailing slash ignored, and an
 * https and an ssh spelling of one repository count as the same.
 */
export function findRepoByRemoteUrl(
  url: string,
  repos: readonly TeamDocsRepoCandidate[]
): string | null {
  if (url.trim() === '') {
    return null
  }
  return (
    repos.find((repo) => repo.remoteUrl !== null && sameCloneOrigin(repo.remoteUrl, url))?.path ??
    null
  )
}

/** The URL a repository entry shows: what was typed, else (a legacy entry) the repo's own origin when known. */
export function teamDocsUrlText(
  docs: RepoTeamDocs,
  repos: readonly TeamDocsRepoCandidate[]
): string {
  return docs.url ?? repos.find((repo) => repo.path === docs.repo)?.remoteUrl ?? ''
}

/**
 * The entry after the member types `url`: a match names that repo (nothing to clone); otherwise the folder follows
 * the URL's repo name until the member names it, and a cleared URL clears a folder that followed it. A branch-page
 * link (when `readLink`; a keystroke keeps the raw text) keeps only its repository URL and fills Branch (and Folder, when the link has one) from its path.
 */
export function teamDocsAfterUrlEdit(
  previous: RepoTeamDocs,
  url: string,
  repos: readonly TeamDocsRepoCandidate[],
  readLink = true
): RepoTeamDocs {
  const link = readLink ? parseBrowseUrl(url) : null
  const typed = link ? link.repoUrl : url.trim()
  const before = teamDocsUrlText(previous, repos)
  const followed =
    previous.repo === '' ||
    findRepoByRemoteUrl(before, repos) === previous.repo ||
    previous.repo === cloneFolderName(before)
  const matched = findRepoByRemoteUrl(typed, repos)
  const repo = matched ?? (followed ? (cloneFolderName(typed) ?? '') : previous.repo)
  const named = link ? splitBrowseRef(link, null) : null
  return {
    ...previous,
    repo,
    url: typed,
    ...(named ? { branch: named.branch, ...(named.folder ? { path: named.folder } : {}) } : {})
  }
}

/** The entry a Local folder form holds once the member picks the Local folder radio. */
export function emptyTeamDocsForMode(mode: TeamDocsFormMode): WorkspaceTeamDocs {
  return mode === 'url' ? { repo: '', url: '' } : { folder: '' }
}

/** What the Docs step holds: whether whole-workspace docs exist and how many repositories have their own. */
export function teamDocsCounts(draft: WorkspaceSetupDraft): { whole: boolean; repos: number } {
  const entries = draftTeamDocsEntries(draft)
  return {
    whole: entries.some((entry) => entry.repoPath === null),
    repos: entries.filter((entry) => entry.repoPath !== null).length
  }
}

/** One entry in words for a summary line: repo folder, folder inside it and branch, or the folder. */
export function teamDocsWhere(docs: WorkspaceTeamDocs): string {
  if ('folder' in docs) {
    return docs.folder
  }
  if ('externalFolder' in docs) {
    return docs.externalFolder
  }
  return [docs.repo === WORKSPACE_ROOT_REPO_PATH ? '' : docs.repo, docs.path, docs.branch]
    .filter(Boolean)
    .join(' · ')
}
