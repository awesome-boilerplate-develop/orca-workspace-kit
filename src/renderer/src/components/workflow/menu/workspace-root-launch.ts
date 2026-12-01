import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { selectWorktreesByRepo } from '@/store/workspaces/catalog/workspace-record-fields'
import { translate } from '@/i18n/i18n'
import { activateAndRevealWorktreeWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import { createNewTerminalTab } from '@/components/terminal/tab-lifecycle/terminal-tab-create'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { isWorktreeRetiredByRemoval } from '../../../../../shared/worktree/removal/removal-visibility'
import { settleAgentTabLaunch } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab-host-agents'
import type { QuickLaunchAgentMenuItemsProps } from '@/components/agent/launch-menu/use-tab-agent-menu-launch'
import { captureWorkspaceSelection } from '../workspace-tabs/workspace-selection-intent'
import {
  childCheckoutUnderLinkedRoot,
  selectWorkspaceReposForWorktree,
  type WorkspaceRepos
} from './workspace-child-repos'

/** Where a launch from `worktreeId` goes (D2): null outside a workspace tab, where Orca's own target stands. */
export function workspaceLaunchTarget(worktreeId: string | null): WorkspaceRepos | null {
  return selectWorkspaceReposForWorktree(useAppStore.getState(), worktreeId)
}

/** The launch checkout's path when Orca lists it; says so and returns null when it cannot take a launch. */
function launchCheckoutPath(target: WorkspaceRepos): string | null {
  const checkout = useAppStore
    .getState()
    .getKnownWorktreeById(target.launchWorktreeId, target.root.executionHostId)
  if (checkout && !isWorktreeRetiredByRemoval(checkout)) {
    return checkout.path
  }
  toast.error(
    translate('workflow.workspaceRepos.rootUnavailable', '{{name}} is not available right now.', {
      name: target.root.name
    })
  )
  return null
}

export function workspaceRootAvailable(target: WorkspaceRepos): boolean {
  return launchCheckoutPath(target) !== null
}

/**
 * Shows the launch checkout once a launch landed there, unless the user has moved on meanwhile (a slow host must
 * not pull them back). The new tab is its surface, so none is seeded. False when the checkout could not be shown.
 * A null `fromWorktreeId` is a launch from the workspace's empty body, where no checkout is shown: it reveals only
 * under the click's own `isCurrent` (workspace and host scoped), never on a bare null match.
 */
export function showWorkspaceRoot(
  target: WorkspaceRepos,
  fromWorktreeId: string | null,
  isCurrent?: () => boolean
): boolean {
  if (
    target.launchWorktreeId === fromWorktreeId ||
    useAppStore.getState().activeWorktreeId !== fromWorktreeId ||
    (isCurrent ? !isCurrent() : fromWorktreeId === null)
  ) {
    return true
  }
  return !(
    'refused' in
    activateAndRevealWorktreeWithOutcome(target.launchWorktreeId, {
      executionHostId: target.root.executionHostId,
      providesInitialSurface: true
    })
  )
}

/**
 * An agent launch into the launch checkout: its owner host explicitly, a local surface shown just before it opens
 * (refused if the checkout cannot be shown), a host-published one only once it settled as opened.
 */
export function workspaceAgentDestination(
  target: WorkspaceRepos,
  fromWorktreeId: string | null,
  isCurrent?: () => boolean
): NonNullable<QuickLaunchAgentMenuItemsProps['destination']> {
  return {
    workspaceExecutionHostId: target.root.executionHostId,
    beforeSurfaceOpen: (surface) =>
      surface.kind === 'local-terminal'
        ? showWorkspaceRoot(target, fromWorktreeId, isCurrent)
        : true,
    onLaunched: (result) => {
      if (!result || 'refused' in result || result.surface.kind === 'local-terminal') {
        return
      }
      void settleAgentTabLaunch(result).then((settled) => {
        if (settled.kind === 'terminal' || settled.kind === 'structured') {
          showWorkspaceRoot(target, fromWorktreeId, isCurrent)
        }
      })
    }
  }
}

/**
 * A child repo's folder in the launch checkout: its registered path from the main checkout; from a linked one, the
 * child's listed checkout at the same place, else the registered path (never the linked checkout's root).
 */
function childRepoFolder(target: WorkspaceRepos, checkoutPath: string, repo: Repo): string {
  const checkouts = selectWorktreesByRepo(useAppStore.getState())[repo.id]
  return childCheckoutUnderLinkedRoot(target, repo, checkouts, checkoutPath)?.path ?? repo.path
}

/**
 * A terminal in the launch checkout (D2); `childRepo` starts it in that repo's folder instead. Shown once it settles,
 * only while the user is still where they clicked. Settles `onSettled` with whether it started.
 */
export function openWorkspaceTerminal(
  target: WorkspaceRepos,
  fromWorktreeId: string | null,
  options: {
    groupId?: string
    childRepo?: Repo
    shell?: string
    onSettled?: (started: boolean) => void
  } = {}
): void {
  const isCurrent = captureWorkspaceSelection()
  const checkoutPath = launchCheckoutPath(target)
  if (checkoutPath === null) {
    options.onSettled?.(false)
    return
  }
  createNewTerminalTab(target.launchWorktreeId, options.shell, {
    ...(options.childRepo
      ? { startupCwd: childRepoFolder(target, checkoutPath, options.childRepo) }
      : {}),
    // The menu's group belongs to the checkout it sits on; another checkout uses its own active group.
    ...(options.groupId && target.launchWorktreeId === fromWorktreeId
      ? { groupId: options.groupId }
      : {}),
    onSettled: (started) => {
      options.onSettled?.(started)
      if (started) {
        showWorkspaceRoot(target, fromWorktreeId, isCurrent)
        return
      }
      toast.error(
        translate(
          'workflow.workspaceRepos.terminalFailed',
          'Could not open a terminal in {{name}}.',
          {
            name: target.root.name
          }
        )
      )
    }
  })
}
