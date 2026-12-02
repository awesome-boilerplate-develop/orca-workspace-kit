import { toast } from 'sonner'
import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import { joinPath } from '@/lib/path'
import { activateAndRevealWorkspaceWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import { launchAgentInNewTabWithOutcome } from '@/lib/agent-session/launch/new-tab/launch-agent-in-new-tab'
import { captureAgentTabLaunchContext } from '@/lib/agent-session/launch/pane/agent-tab-launch-context'
import { resolveDefaultAgentForWorktreeNewTab } from '@/lib/agent-session/launch/shortcuts/agent-tab-shortcuts'
import { readNewAgentTabDefault } from '@/components/terminal/keyboard-shortcuts/terminal-agent-tab-shortcut'
import { statRuntimePath } from '@/runtime/files/metadata/runtime-file-metadata-client'
import { detectLanguage } from '../../../../../shared/editor-language/editor-language-detect'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'
import { PERSONAL_DOCS_DIR } from './workspace-kit-snapshot'
import { isRootActive, rootOwnerStamp, workspaceRootFileContext } from './workspace-root-scope'

/** Root actions act in the root checkout on its host; switch there first from a linked worktree or a twin. */
function activateRoot(root: WorkflowWorkspaceRoot): boolean {
  if (isRootActive(root)) {
    return true
  }
  const outcome = activateAndRevealWorkspaceWithOutcome(root.rootWorktreeId, {
    executionHostId: root.executionHostId
  })
  return !('refused' in outcome)
}

/** Shows `.personal-docs/` open in the right sidebar Explorer of the workspace root. */
export function revealPersonalDocs(root: WorkflowWorkspaceRoot): void {
  if (!activateRoot(root)) {
    return
  }
  const store = useAppStore.getState()
  const folder = joinPath(root.rootPath, PERSONAL_DOCS_DIR)
  // A reveal only selects its target; the folder itself must be expanded to show the docs.
  if (!store.expandedDirs[root.rootWorktreeId]?.has(folder)) {
    store.toggleDir(root.rootWorktreeId, folder)
  }
  store.revealInExplorer(root.rootWorktreeId, folder)
}

/** Project Docs from the menu: reveal the folder when it is one; otherwise the screen explains, nothing is created. */
export async function revealPersonalDocsWhenPresent(
  root: WorkflowWorkspaceRoot,
  isCurrent: () => boolean
): Promise<void> {
  const context = workspaceRootFileContext(root)
  if (!context) {
    return
  }
  const isFolder = await statRuntimePath(context, joinPath(root.rootPath, PERSONAL_DOCS_DIR)).then(
    (stat) => stat.isDirectory,
    () => false
  )
  // A reveal after the user moved on would pull them back to this root.
  if (isFolder && isCurrent()) {
    revealPersonalDocs(root)
  }
}

/** Opens a root file (e.g. `.workspace/instructions.md`) in the tab group the user is looking at. */
export function openWorkspaceRootFile(
  root: WorkflowWorkspaceRoot,
  placementWorkspaceId: string,
  relativePath: string
): void {
  const filePath = joinPath(root.rootPath, relativePath)
  useAppStore.getState().openFile(
    {
      filePath,
      relativePath,
      worktreeId: root.rootWorktreeId,
      language: detectLanguage(filePath),
      mode: 'edit',
      // The root's host, never a same-id twin's.
      ...rootOwnerStamp(root)
    },
    { preview: false, placementWorkspaceId }
  )
}

/** The configured agent when it names one Orca knows; `inherit` (or anything else) uses Orca's New Agent default. */
export function configuredWorkspaceAgent(defaultAgent: string | null): TuiAgent | null {
  return defaultAgent && isTuiAgent(defaultAgent) ? defaultAgent : null
}

/** Opens the workspace's default agent in a new tab at the workspace root (spec D2). */
export function openDefaultAgentAtRoot(
  root: WorkflowWorkspaceRoot,
  defaultAgent: string | null
): void {
  if (!activateRoot(root)) {
    return
  }
  const worktreeId = root.rootWorktreeId
  const context = captureAgentTabLaunchContext(worktreeId)
  const launch = (agent: TuiAgent): void => {
    launchAgentInNewTabWithOutcome({
      requestId: createNonSecureContextUuid(),
      focusIntent: context.focusIntent,
      agent,
      worktreeId,
      groupId: context.groupId,
      // The workflow screens open from the sidebar menu.
      launchSource: 'sidebar'
    })
  }
  const agent =
    configuredWorkspaceAgent(defaultAgent) ??
    readNewAgentTabDefault(useAppStore.getState(), worktreeId)
  if (agent) {
    launch(agent)
    return
  }
  void resolveDefaultAgentForWorktreeNewTab(useAppStore.getState, worktreeId).then((settled) => {
    if (settled && isRootActive(root)) {
      launch(settled)
      return
    }
    context.focusIntent.cancel()
    if (!settled) {
      toast.message(
        translate(
          'auto.components.Terminal.5b2c1a9e44',
          'No agent CLI detected — install one or pick a default agent in Settings.'
        )
      )
    }
  })
}
