import type { AppState } from '@/store/types'

/** The tab's setup label (D16 "Setup" for a migrated workspace not set up yet, "Setting up" during the wizard). */
export type WorkspaceTabSetupBadge = 'setup' | 'setting-up'

/**
 * Step 5 hook: decide from the workspace's setup state (`.workspace/instructions.md` and the guided-setup
 * progress) once Project Setup's wizard ships. Until then no tab shows a setup label.
 */
export function selectWorkspaceTabSetupBadge(
  _state: AppState,
  _repoId: string
): WorkspaceTabSetupBadge | null {
  return null
}
