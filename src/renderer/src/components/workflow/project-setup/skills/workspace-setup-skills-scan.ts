// What the repos hold for the Skills & subagents step (3.6b), read on the host that owns the root. Kept per workspace
// outside the saved session: it is a fact of the disk, read again on each visit to the step.
import { translate } from '@/i18n/i18n'
import { useEffect, useSyncExternalStore } from 'react'
import type { WorkspaceSetupSkillsScan } from '../../../../../../shared/workflow/workspace-setup-skills-types'
import {
  callWorkspaceSetupHostOp,
  resolveWorkspaceSetupRoot,
  workspaceSetupHostSupport
} from '../engine/workspace-setup-root'

export type SkillsScanState =
  | { status: 'idle' | 'scanning' }
  | { status: 'ready'; scan: WorkspaceSetupSkillsScan }
  | { status: 'failed'; message: string }

const IDLE: SkillsScanState = { status: 'idle' }
const states = new Map<string, SkillsScanState>()
const listeners = new Set<() => void>()
const latest = new Map<string, object>()

function set(workspaceKey: string, state: SkillsScanState): void {
  states.set(workspaceKey, state)
  listeners.forEach((listener) => listener())
}

export function readSkillsScan(workspaceKey: string): WorkspaceSetupSkillsScan | null {
  const state = states.get(workspaceKey)
  return state?.status === 'ready' ? state.scan : null
}

/** Scans the included repos' `.claude/` folders; a newer scan replaces an older one that is still running. */
export async function scanWorkspaceSkillsFor(
  workspaceKey: string,
  repos: readonly string[]
): Promise<void> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root || !workspaceSetupHostSupport(root).supported) {
    set(workspaceKey, {
      status: 'failed',
      message: translate('workflow.setup.skills.hostCannotScan', 'This host cannot be scanned.')
    })
    return
  }
  const token = {}
  latest.set(workspaceKey, token)
  set(workspaceKey, { status: 'scanning' })
  try {
    const scan = await callWorkspaceSetupHostOp(root, { op: 'skills-scan', repos: [...repos] })
    if (latest.get(workspaceKey) === token) {
      set(workspaceKey, { status: 'ready', scan })
    }
  } catch (error) {
    if (latest.get(workspaceKey) === token) {
      set(workspaceKey, {
        status: 'failed',
        message: error instanceof Error ? error.message : String(error)
      })
    }
  }
}

/** The scan for this workspace, started when the step is on screen and again when the repo set changes. */
export function useSkillsScan(
  workspaceKey: string,
  repos: readonly string[],
  active: boolean
): SkillsScanState {
  const state = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => states.get(workspaceKey) ?? IDLE
  )
  const reposKey = repos.join('\0')
  useEffect(() => {
    if (active && reposKey !== '') {
      void scanWorkspaceSkillsFor(workspaceKey, reposKey.split('\0'))
    }
  }, [active, reposKey, workspaceKey])
  return state
}
