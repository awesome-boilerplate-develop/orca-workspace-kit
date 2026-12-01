import type { WorkspaceSetupApplyRun } from '../../../../../../shared/workflow/workspace-setup-session'
import { retryWorkspaceSetupApply } from '../engine/workspace-setup-apply-runner'
import type { SettingsApplyBarState } from './SettingsApplyBar'

/** What the settings page's bottom bar shows: the edits, the run on screen, or a read that must succeed first. */
export function settingsBarState(args: {
  key: string
  /** The run on screen, its unchanged rows already left out. */
  run: WorkspaceSetupApplyRun | null
  hasSession: boolean
  changeCount: number
  hostBlocked: boolean
  writes: string[] | null
  busy: boolean
  rereadFailed: boolean
  onRereadRetry: () => void
}): SettingsApplyBarState {
  const { run } = args
  if (run?.state === 'running') {
    const finished = run.tasks.filter((task) => task.status === 'done' || task.status === 'skipped')
    return { kind: 'running', done: finished.length, total: run.tasks.length }
  }
  if (run?.state === 'needs-attention') {
    return {
      kind: 'needs-attention',
      retry: run.tasks.some((task) => task.status === 'failed')
        ? null
        : () => void retryWorkspaceSetupApply(args.key, null)
    }
  }
  if (run) {
    return args.rereadFailed ? { kind: 'reread', retry: args.onRereadRetry } : { kind: 'clean' }
  }
  return args.hasSession
    ? {
        kind: 'dirty',
        count: args.changeCount,
        writes: args.hostBlocked ? null : args.writes,
        blocked: args.hostBlocked,
        busy: args.busy
      }
    : { kind: 'clean' }
}
