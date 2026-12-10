import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import { scannedWorkspaceRepo } from './workspace-setup-draft'

/** Rescan (3.2/3.3): adds newly found folders and keeps every row the member or the chat already shaped. */
export function mergeScannedRepos(
  draft: WorkspaceSetupDraft,
  scanned: readonly {
    path: string
    ignoredByRoot: boolean | null
    branch?: string | null
    remoteUrl?: string | null
    lastCommitAt?: number | null
    hasAgentsMd?: boolean
    detectedStack?: string
  }[]
): WorkspaceSetupDraft {
  if (draft.kind === 'single-repo') {
    return draft
  }
  const byPath = new Map(scanned.map((repo) => [repo.path, repo]))
  // A folder found where a clone was planned keeps its clone intent: Apply's admission decides whether that folder
  // is a finished clone of the reviewed URL (reuse) or something else (the row fails), never the scan.
  const repos = draft.repos.map((repo) => {
    const found = byPath.get(repo.path)
    return found
      ? {
          ...repo,
          ignoredByRoot: found.ignoredByRoot,
          onDisk: true,
          ...(found.branch !== undefined ? { branch: found.branch } : {}),
          ...(found.remoteUrl !== undefined ? { remoteUrl: found.remoteUrl } : {}),
          ...(found.lastCommitAt !== undefined ? { lastCommitAt: found.lastCommitAt } : {}),
          ...(found.hasAgentsMd !== undefined ? { hasAgentsMd: found.hasAgentsMd } : {}),
          ...(found.detectedStack !== undefined ? { detectedStack: found.detectedStack } : {})
        }
      : repo
  })
  const known = new Set(repos.map((repo) => repo.path))
  for (const repo of scanned) {
    if (!known.has(repo.path)) {
      repos.push({
        ...scannedWorkspaceRepo(repo.path),
        ignoredByRoot: repo.ignoredByRoot,
        branch: repo.branch ?? null,
        remoteUrl: repo.remoteUrl ?? null,
        ...(repo.lastCommitAt !== undefined ? { lastCommitAt: repo.lastCommitAt } : {}),
        ...(repo.hasAgentsMd !== undefined ? { hasAgentsMd: repo.hasAgentsMd } : {}),
        ...(repo.detectedStack !== undefined ? { detectedStack: repo.detectedStack } : {})
      })
    }
  }
  return { ...draft, repos }
}
