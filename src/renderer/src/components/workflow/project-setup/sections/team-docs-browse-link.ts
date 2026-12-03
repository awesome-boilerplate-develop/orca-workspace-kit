import { useEffect, useRef } from 'react'
import {
  browseSplitIsAmbiguous,
  parseBrowseUrl,
  splitBrowseRef
} from '../../../../../../shared/workflow/workspace-setup-browse-url'
import {
  findRepoByRemoteUrl,
  teamDocsAfterUrlEdit,
  type TeamDocsRepoCandidate
} from '../../../../../../shared/workflow/workspace-setup-team-docs-source'
import type { WorkspaceTeamDocs } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import {
  callWorkspaceSetupHostOp,
  workspaceSetupHostSupport,
  type WorkspaceSetupRoot
} from '../engine/workspace-setup-root'

type RepoTeamDocs = Extract<WorkspaceTeamDocs, { repo: string }>

const sameSplit = (left: RepoTeamDocs, right: RepoTeamDocs): boolean =>
  left.url === right.url && left.branch === right.branch && left.path === right.path

/** The new value is the old one with one character added or removed: typing, not a paste or drop. */
function isKeystroke(previous: string, next: string): boolean {
  const [long, short] = previous.length >= next.length ? [previous, next] : [next, previous]
  if (long.length - short.length !== 1) {
    return false
  }
  let at = 0
  while (at < short.length && short[at] === long[at]) {
    at++
  }
  return short.slice(at) === long.slice(at + 1)
}

/**
 * The URL field's edit handlers. A pasted branch-page link fills Branch and Folder at once with the simple split; when
 * the split is ambiguous the repository's real branch names refine it, unless the member changed the entry since.
 */
export function useTeamDocsUrlEdit(
  docs: RepoTeamDocs,
  onChange: (docs: WorkspaceTeamDocs) => void,
  root: WorkspaceSetupRoot,
  candidates: readonly TeamDocsRepoCandidate[]
): { onChange: (url: string) => void; onBlur: () => void } {
  const latest = useRef({ docs, onChange })
  useEffect(() => {
    latest.current = { docs, onChange }
  })
  const apply = (url: string, readLink: boolean): void => {
    const link = readLink ? parseBrowseUrl(url) : null
    const written = teamDocsAfterUrlEdit(docs, url, candidates, readLink)
    onChange(written)
    if (!link || !browseSplitIsAmbiguous(link) || !workspaceSetupHostSupport(root).supported) {
      return
    }
    void callWorkspaceSetupHostOp(root, {
      op: 'remote-branches',
      url: link.repoUrl,
      repo: findRepoByRemoteUrl(link.repoUrl, candidates) ?? undefined
    })
      .then(({ branches }) => {
        const current = latest.current.docs
        if (!branches || !sameSplit(current, written)) {
          return
        }
        const split = splitBrowseRef(link, branches)
        latest.current.onChange({
          ...current,
          branch: split.branch,
          // The simple guess may have taken part of the branch for a folder; a link without one restores the old folder.
          path: split.folder ?? docs.path
        })
      })
      .catch(() => {})
  }
  return {
    onChange: (url) => apply(url, !isKeystroke(docs.url ?? '', url)),
    onBlur: () => {
      const typed = docs.url ?? ''
      if (parseBrowseUrl(typed)) {
        apply(typed, true)
      }
    }
  }
}
