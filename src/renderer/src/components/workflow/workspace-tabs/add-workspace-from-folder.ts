import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { defaultCreationHost } from '@/runtime/hosts/selection/default-creation-host'
import { worktreeRefreshOptions } from '@/components/sidebar/project-admission/host-selection/add-repo-runtime-owner'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { isGitRepoKind } from '../../../../../shared/repository/repo-kind'
import {
  normalizeRuntimePathForComparison,
  resolveRuntimePath
} from '../../../../../shared/file-access/cross-platform-path'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID,
  toRuntimeExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { activateWorkspaceTab } from './workspace-tab-activation'

/** A folder picked for the + button, on the host that will own the new workspace. */
export type WorkspaceFolderPick = { path: string; runtimeEnvironmentId: string | null }

/** Where + picks from: this computer's folder dialog, or a paired server's folder browser. */
export function workspaceFolderPickHost(): { runtimeEnvironmentId: string | null } {
  const target = defaultCreationHost(useAppStore.getState().settings)
  return { runtimeEnvironmentId: target.kind === 'environment' ? target.environmentId : null }
}

type FolderKind = 'git' | 'folder' | { existingRepoId: string } | { error: string }

/**
 * F3: only a Git root registers as `git`; a subfolder of a checkout or a plain folder registers as `folder`.
 * Locally Git answers on the host (`rev-parse`, canonical top-level compare, no marker guessing), and a folder
 * already registered under another spelling (symlink) is reused. A paired server has no such endpoint, so its
 * `.git` marker decides. An unavailable answer is an error and nothing is registered, never a plain folder.
 */
async function workspaceFolderKind(pick: WorkspaceFolderPick): Promise<FolderKind> {
  const unknown = (detail?: string): FolderKind => ({
    error:
      detail ??
      translate(
        'workflow.workspaceTabs.addUnknown',
        'Orca could not check whether this folder is a Git repository. Try again.'
      )
  })
  if (!pick.runtimeEnvironmentId) {
    const inspection = await window.api.repos.inspectFolder({ path: pick.path }).catch(() => null)
    if (!inspection) {
      return unknown()
    }
    switch (inspection.kind) {
      case 'git-root':
      case 'inside-git-repo':
      case 'plain-folder':
        if (inspection.existingRepoId) {
          return { existingRepoId: inspection.existingRepoId }
        }
        return inspection.kind === 'git-root' ? 'git' : 'folder'
      case 'not-directory':
        return unknown(
          translate('workflow.workspaceTabs.locateNotDirectory', 'That path is not a folder.')
        )
      case 'unavailable':
        return unknown(inspection.message ?? undefined)
    }
  }
  const status = await useAppStore
    .getState()
    .fetchFolderWorkspacePathStatus(
      { scope: 'path', path: resolveRuntimePath(pick.path, '.git'), connectionId: null },
      { runtimeEnvironmentId: pick.runtimeEnvironmentId, force: true }
    )
  if (status?.exists === true || status?.reason === 'not-directory') {
    return 'git'
  }
  return status?.reason === 'missing' ? 'folder' : unknown()
}

function findRegisteredRepo(pick: WorkspaceFolderPick): Repo | undefined {
  const hostId = pick.runtimeEnvironmentId
    ? toRuntimeExecutionHostId(pick.runtimeEnvironmentId)
    : LOCAL_EXECUTION_HOST_ID
  const key = normalizeRuntimePathForComparison(pick.path)
  return useAppStore
    .getState()
    .repos.find(
      (repo) =>
        getRepoExecutionHostId(repo) === hostId &&
        normalizeRuntimePathForComparison(repo.path) === key
    )
}

/**
 * The + entry point: reopen a registered project's tab as it is (its settings and hook trust stay, matched by
 * spelling or real path), else register the folder (F3) and open its tab. Step 5 extends this one function (workspace type detection, Project Setup).
 */
export async function addWorkspaceFromFolder(pick: WorkspaceFolderPick): Promise<Repo | null> {
  let repo = findRegisteredRepo(pick) ?? null
  if (!repo) {
    const kind = await workspaceFolderKind(pick)
    if (typeof kind !== 'string' && 'error' in kind) {
      toast.error(translate('workflow.workspaceTabs.addFailed', 'Could not add the workspace'), {
        description: kind.error
      })
      return null
    }
    repo =
      typeof kind === 'string'
        ? // Reopening keeps the project as it was: a host-side dedupe must not reset its hook trust.
          await useAppStore.getState().addRepoPath(pick.path, kind, {
            runtimeEnvironmentId: pick.runtimeEnvironmentId,
            keepHookTrustWhenRegistered: true
          })
        : (useAppStore.getState().repos.find((row) => row.id === kind.existingRepoId) ?? null)
    if (!repo) {
      return null
    }
    if (typeof kind === 'string' && isGitRepoKind(repo)) {
      await useAppStore
        .getState()
        .fetchWorktrees(repo.id, worktreeRefreshOptions(pick.runtimeEnvironmentId))
    }
  }
  useAppStore.getState().addWorkflowWorkspaceTab(repo.id)
  await activateWorkspaceTab(repo.id)
  return repo
}

/** Local + flow: the OS folder dialog, then {@link addWorkspaceFromFolder}. */
export async function pickLocalFolderAndAddWorkspace(): Promise<Repo | null> {
  const path = await window.api.repos.pickFolder()
  return path ? addWorkspaceFromFolder({ path, runtimeEnvironmentId: null }) : null
}
