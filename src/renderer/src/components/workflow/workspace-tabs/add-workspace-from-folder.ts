import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import { runtimeTargetForOwnerEnvironment } from '@/runtime/rpc/targets/runtime-client-target'
import type { WorkspaceFolderInspection } from '../../../../../shared/repository/repo-relocation'
import { defaultCreationHost } from '@/runtime/hosts/selection/default-creation-host'
import { worktreeRefreshOptions } from '@/components/sidebar/project-admission/host-selection/add-repo-runtime-owner'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { isGitRepoKind } from '../../../../../shared/repository/repo-kind'
import { normalizeRuntimePathForComparison } from '../../../../../shared/file-access/cross-platform-path'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID,
  toRuntimeExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { activateWorkspaceTab, captureWorkspaceNavigation } from './workspace-tab-activation'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import { selectWorkflowItem } from '../tab/workflow-tab-open'
import { resolveWorkspaceSetupRoot } from '../project-setup/engine/workspace-setup-root'
import { workspaceSetupPathExists } from '../project-setup/engine/workspace-setup-path-presence'

/** A folder picked for the + button, on the host that will own the new workspace. */
export type WorkspaceFolderPick = { path: string; runtimeEnvironmentId: string | null }

/** Where + picks from: this computer's folder dialog, or a paired server's folder browser. */
export function workspaceFolderPickHost(): { runtimeEnvironmentId: string | null } {
  const target = defaultCreationHost(useAppStore.getState().settings)
  return { runtimeEnvironmentId: target.kind === 'environment' ? target.environmentId : null }
}

type FolderKind = 'git' | 'folder' | { existingRepoId: string } | { error: string }

/**
 * F3: only a Git root registers as `git`; a subfolder of a checkout or a plain folder registers as `folder`. Git
 * answers on the host that owns the folder (`rev-parse`, canonical top-level compare, no marker guessing), locally
 * or on a paired server, and a folder already registered under another spelling (symlink) is reused. An
 * unavailable answer (or a host too old to answer) is an error and nothing is registered, never a plain folder.
 */
async function workspaceFolderKind(pick: WorkspaceFolderPick): Promise<FolderKind> {
  const unknown = (detail?: string): FolderKind => ({
    error:
      detail ??
      translate(
        'workflow.workspaceTabs.addUnknown',
        'Aurox could not check whether this folder is a Git repository. Try again.'
      )
  })
  let hostTooOld = false
  const inspection = await (
    pick.runtimeEnvironmentId
      ? callRuntimeRpc<WorkspaceFolderInspection>(
          runtimeTargetForOwnerEnvironment(pick.runtimeEnvironmentId),
          'repo.inspectFolder',
          { path: pick.path },
          { timeoutMs: 20_000 }
        )
      : window.api.repos.inspectFolder({ path: pick.path })
  ).catch((error: unknown) => {
    hostTooOld = error instanceof RuntimeRpcCallError && error.code === 'method_not_found'
    return null
  })
  if (!inspection) {
    return unknown(
      hostTooOld
        ? translate(
            'workflow.workspaceTabs.addHostTooOld',
            'Aurox on this host is too old to add workspaces. Update Aurox there.'
          )
        : undefined
    )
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
 * The + entry point: a folder that already has a workspace tab is switched to ("already a workspace"); a registered
 * project is reopened as it is (settings and hook trust stay, matched by spelling or real path); anything else is
 * registered (F3). A workspace that is not set up then gets an empty guided draft and opens Project Setup (spec 2).
 */
export async function addWorkspaceFromFolder(pick: WorkspaceFolderPick): Promise<Repo | null> {
  let repo = findRegisteredRepo(pick) ?? null
  if (repo && (useAppStore.getState().workflowWorkspaceRepoIds ?? []).includes(repo.id)) {
    await activateWorkspaceTab(repo.id)
    toast.info(
      translate('workflow.workspaceTabs.alreadyWorkspace', '{{name}} is already a workspace', {
        name: repo.displayName
      })
    )
    return repo
  }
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
  // The add only shows the workspace while the user stays where they were: a slow host read never pulls them back.
  const isCurrent = captureWorkspaceNavigation()
  // Project Setup is the new workspace's first surface, so activation seeds no Terminal 1 beside it.
  const guided = await prepareGuidedSetup(repo.id)
  if (guided && isCurrent()) {
    openGuidedSetup(repo.id)
  }
  const activated = await activateWorkspaceTab(repo.id, {
    ...(guided ? { workflowItem: 'project-setup' } : {}),
    isCurrent
  })
  // A root Orca could only resolve once activated (worktrees listed by it) is checked now, on the same terms.
  if (activated && guided === null) {
    const stillThere = captureWorkspaceNavigation()
    if ((await prepareGuidedSetup(repo.id)) && stillThere()) {
      openGuidedSetup(repo.id)
      await selectWorkflowItem(repo.id, 'project-setup')
    }
  }
  return repo
}

/** The tab reads "Setting up" at once; the wizard keeps it while it is on screen. */
function openGuidedSetup(workspaceKey: string): void {
  useAppStore.getState().setWorkspaceSetupWizardActive(workspaceKey, true)
}

/**
 * D5/D15: when the workspace is not set up, detect the type and keep an empty draft (nothing written) for Project
 * Setup's guided mode. Null when the root cannot be resolved yet.
 */
async function prepareGuidedSetup(workspaceKey: string): Promise<boolean | null> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root) {
    return null
  }
  const setUp = await workspaceSetupPathExists(root, WORKSPACE_INSTRUCTIONS_PATH).catch(() => null)
  if (setUp !== false) {
    // Set up, or the host could not say: never start a draft over a workspace that may be configured.
    if (setUp) {
      useAppStore.getState().setWorkspaceInstructionsPresence(workspaceKey, true)
    }
    return false
  }
  useAppStore.getState().setWorkspaceInstructionsPresence(workspaceKey, false)
  // On demand: the Setup planner and Markdown parser load only when a workspace needs setup.
  const { ensureGuidedWorkspaceSetup } =
    await import('../project-setup/engine/workspace-setup-start')
  const session = await ensureGuidedWorkspaceSetup(workspaceKey)
  return session !== null
}

/** Local + flow: the OS folder dialog, then {@link addWorkspaceFromFolder}. */
export async function pickLocalFolderAndAddWorkspace(): Promise<Repo | null> {
  const path = await window.api.repos.pickFolder()
  return path ? addWorkspaceFromFolder({ path, runtimeEnvironmentId: null }) : null
}

let remoteFolderPicker: ((runtimeEnvironmentId: string) => void) | null = null

/** The tab row owns the paired-server folder browser; it registers here while mounted. */
export function registerRemoteWorkspaceFolderPicker(
  open: (runtimeEnvironmentId: string) => void
): () => void {
  remoteFolderPicker = open
  return () => {
    if (remoteFolderPicker === open) {
      remoteFolderPicker = null
    }
  }
}

/** Add workspace from anywhere (the + button, its shortcut, the empty body): pick a folder on the creation host. */
export function startAddWorkspace(): void {
  const host = workspaceFolderPickHost()
  if (host.runtimeEnvironmentId) {
    remoteFolderPicker?.(host.runtimeEnvironmentId)
    return
  }
  void pickLocalFolderAndAddWorkspace()
}
