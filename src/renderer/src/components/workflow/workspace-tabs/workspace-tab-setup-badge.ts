import type { AppState } from '@/store/types'

/** The tab's setup label: "Setup" (not set up or paused), "Setting up" (wizard on screen), "Applying…" (3.9). */
export type WorkspaceTabSetupBadge = 'setup' | 'setting-up' | 'applying'

/** From the setup session (draft, wizard, Apply run) and whether the root has `.workspace/instructions.md`. */
export function selectWorkspaceTabSetupBadge(
  state: Pick<
    AppState,
    | 'workspaceSetupByWorkspace'
    | 'workspaceSetupWizardActiveKey'
    | 'workspaceInstructionsPresenceByWorkspace'
  >,
  repoId: string
): WorkspaceTabSetupBadge | null {
  const session = state.workspaceSetupByWorkspace[repoId]
  const run = session?.apply
  if (run?.state === 'running') {
    return 'applying'
  }
  if (run?.state === 'done') {
    return null
  }
  if (state.workspaceSetupWizardActiveKey === repoId) {
    return 'setting-up'
  }
  if (session?.mode === 'guided') {
    return 'setup'
  }
  return state.workspaceInstructionsPresenceByWorkspace[repoId] === false ? 'setup' : null
}
