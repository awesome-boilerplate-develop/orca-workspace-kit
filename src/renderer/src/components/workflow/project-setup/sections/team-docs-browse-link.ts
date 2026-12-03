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

/**
 * The URL field's edit handler. A pasted branch-page link fills Branch and Folder at once with the simple split; when
 * the split is ambiguous the repository's real branch names refine it, unless the member changed the entry since.
 */
export function useTeamDocsUrlEdit(
  docs: RepoTeamDocs,
  onChange: (docs: WorkspaceTeamDocs) => void,
  root: WorkspaceSetupRoot,
  candidates: readonly TeamDocsRepoCandidate[]
): (url: string) => void {
  const latest = useRef({ docs, onChange })
  useEffect(() => {
    latest.current = { docs, onChange }
  })
  return (url) => {
    const link = parseBrowseUrl(url)
    const written = teamDocsAfterUrlEdit(docs, url, candidates)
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
          ...(split.folder ? { path: split.folder } : {})
        })
      })
      .catch(() => {})
  }
}
