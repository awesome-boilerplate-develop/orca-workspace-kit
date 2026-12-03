import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import type {
  RepoRelocateError,
  RelocateChild
} from '../../../../../shared/repository/repo-relocation'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID
} from '../../../../../shared/execution-host/execution-host'
import { getRepoMainWorktreeId } from '../../../../../shared/worktree/id'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import { selectWorkspaceRunningWorktreeIds } from './workspace-removal-plan'
import { findWorkspaceTabRepo } from './workspace-tab-membership'
import { refreshRepoPathStatus } from './workspace-tab-path-status'
import { activateWorkspaceTab } from './workspace-tab-activation'

/** Locate re-points a project in this computer's catalog; SSH, paired-server and web workspaces cannot yet. */
export function canRelocateWorkspaceFolder(repo: {
  connectionId?: string | null
  executionHostId?: string | null
}): boolean {
  return !isPairedWebClientWindow() && getRepoExecutionHostId(repo) === LOCAL_EXECUTION_HOST_ID
}

const RELOCATE_ERROR_COPY: Record<RepoRelocateError, () => string> = {
  'not-local': () =>
    translate(
      'workflow.workspaceTabs.locateNotLocal',
      'Locate works for workspaces on this computer only.'
    ),
  'not-absolute': () =>
    translate('workflow.workspaceTabs.locateNotDirectory', 'That path is not a folder.'),
  'not-directory': () =>
    translate('workflow.workspaceTabs.locateNotDirectory', 'That path is not a folder.'),
  'old-path-exists': () =>
    translate(
      'workflow.workspaceTabs.locateOldPathExists',
      'The workspace folder is back at its old path. Open its tab again.'
    ),
  'not-git-repository': () =>
    translate(
      'workflow.workspaceTabs.locateNotGit',
      'This workspace is a Git repository, but that folder is not one.'
    ),
  'not-git-root': () =>
    translate(
      'workflow.workspaceTabs.locateNotGitRoot',
      'That folder is inside a Git repository. Pick the repository’s top folder.'
    ),
  'linked-worktree': () =>
    translate(
      'workflow.workspaceTabs.locateLinkedWorktree',
      'That folder is a linked worktree of another checkout. Pick the moved repository itself.'
    ),
  'already-registered': () =>
    translate(
      'workflow.workspaceTabs.locateTaken',
      'Another workspace or project already uses that folder.'
    ),
  'old-path-unavailable': () =>
    translate(
      'workflow.workspaceTabs.locateOldPathUnavailable',
      'Aurox cannot check the old folder (no permission, or its drive is not mounted). Fix that and try again.'
    ),
  'live-sessions': () =>
    translate(
      'workflow.workspaceTabs.locateLiveSessions',
      'Close the running sessions in this workspace first.'
    ),
  'has-linked-worktrees': () =>
    translate(
      'workflow.workspaceTabs.locateHasLinkedWorktrees',
      'This repository has linked worktrees that still point at the old folder. Remove them, then Locate again.'
    ),
  'git-unavailable': () =>
    translate(
      'workflow.workspaceTabs.locateGitUnavailable',
      'Git could not check that folder. Try again.'
    ),
  'has-registered-children': () =>
    translate(
      'workflow.workspaceTabs.locateHasChildren',
      'This workspace has repositories registered under the old path; remove and re-add it with +.'
    )
}

/** Resolves once the rename event has re-keyed the root and the repo's rows list it, or after a timeout. */
function waitForRootRow(repoId: string, rootWorktreeId: string, timeoutMs = 10_000): Promise<void> {
  const listed = (): boolean =>
    (selectWorktreesByRepo(useAppStore.getState())[repoId] ?? []).some(
      (worktree) => worktree.id === rootWorktreeId
    )
  if (listed()) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    let unsubscribe = (): void => {}
    const timer = setTimeout(() => {
      unsubscribe()
      resolve()
    }, timeoutMs)
    unsubscribe = useAppStore.subscribe(() => {
      if (listed()) {
        clearTimeout(timer)
        unsubscribe()
        resolve()
      }
    })
  })
}

/**
 * Locate… (spec H3). One main operation validates the folder and, only if it passes, moves the path and the root
 * worktree's persisted identity together, then sends the rename event the renderer re-keys from.
 */
export async function locateWorkspaceFolder(
  repoId: string,
  confirmChildren: (plan: { path: string; children: RelocateChild[] }) => Promise<boolean>
): Promise<boolean> {
  const repo = findWorkspaceTabRepo(useAppStore.getState().repos, repoId)
  if (!repo || !canRelocateWorkspaceFolder(repo)) {
    toast.error(RELOCATE_ERROR_COPY['not-local']())
    return false
  }
  // Locate never stops anything: a workspace with running terminals, agents or chats is refused up front (main
  // checks its PTY inventory again before it changes anything).
  if (selectWorkspaceRunningWorktreeIds(useAppStore.getState(), repoId).length > 0) {
    toast.error(translate('workflow.workspaceTabs.locateFailed', 'Could not use that folder'), {
      description: RELOCATE_ERROR_COPY['live-sessions']()
    })
    return false
  }
  const path = await window.api.repos.pickFolder()
  if (!path) {
    return false
  }
  let result = await window.api.repos.relocate({ repoId, path }).catch(() => null)
  const childIds = result && 'plan' in result ? result.plan.children.map((c) => c.repoId) : []
  if (result && 'plan' in result) {
    // Registered child repos move with the root only after the user agrees and every one was found.
    const move =
      (await confirmChildren(result.plan)) && result.plan.children.every((child) => !child.problem)
    if (!move) {
      return false
    }
    result = await window.api.repos.relocate({ repoId, path, moveChildren: true }).catch(() => null)
    if (result && 'plan' in result) {
      toast.error(translate('workflow.workspaceTabs.locateFailed', 'Could not use that folder'))
      return false
    }
  }
  if (!result || 'plan' in result || !('repo' in result)) {
    toast.error(translate('workflow.workspaceTabs.locateFailed', 'Could not use that folder'), {
      description:
        result && 'error' in result
          ? (result.message ?? RELOCATE_ERROR_COPY[result.error]())
          : undefined
    })
    return false
  }
  // The folder may be another checkout of the project; its hooks must be trusted again before they run.
  const movedIds = [repoId, ...childIds]
  for (const id of movedIds) {
    useAppStore.getState().clearOrcaHookTrustForRepo(id)
  }
  await useAppStore.getState().fetchRepos({ runtimeEnvironmentId: null })
  await refreshRepoPathStatus(result.repo)
  const rootId = getRepoMainWorktreeId(result.repo)
  await waitForRootRow(repoId, rootId)
  // A root with no tabs opens on its workflow screen rather than a seeded Terminal 1.
  const empty = !(useAppStore.getState().unifiedTabsByWorktree[rootId]?.length ?? 0)
  await activateWorkspaceTab(repoId, empty ? { workflowItem: 'overview' } : {})
  return true
}
