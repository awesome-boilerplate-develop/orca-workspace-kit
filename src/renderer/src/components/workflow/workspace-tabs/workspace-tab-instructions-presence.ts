import { useEffect } from 'react'
import { useAppStore } from '@/store'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import { resolveWorkspaceSetupRoot } from '../project-setup/engine/workspace-setup-root'
import { workspaceSetupPathExists } from '../project-setup/engine/workspace-setup-path-presence'

/** Focus re-probes are skipped this soon after one: each costs a request per tab on a remote host. */
const MIN_PROBE_INTERVAL_MS = 10_000
const lastProbeAt = new Map<string, number>()

async function probeInstructions(repoId: string): Promise<void> {
  const root = resolveWorkspaceSetupRoot(repoId)
  if (!root) {
    return
  }
  lastProbeAt.set(repoId, Date.now())
  try {
    const present = await workspaceSetupPathExists(root, WORKSPACE_INSTRUCTIONS_PATH)
    useAppStore.getState().setWorkspaceInstructionsPresence(repoId, present)
  } catch {
    // The host could not answer: keep the last known state; unknown is never "not set up".
  }
}

/** Whether each tab's root has `.workspace/instructions.md`: the "Setup" label (D16) and the D9 prompt line. */
export function useWorkspaceTabInstructionsPresence(repos: readonly Repo[]): void {
  useEffect(() => {
    const probe = (): void => {
      const now = Date.now()
      for (const repo of repos) {
        if (now - (lastProbeAt.get(repo.id) ?? 0) >= MIN_PROBE_INTERVAL_MS) {
          void probeInstructions(repo.id)
        }
      }
    }
    probe()
    window.addEventListener('focus', probe)
    return () => window.removeEventListener('focus', probe)
  }, [repos])
}
