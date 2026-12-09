// The end of an Apply run: completion from the files on the pinned host, then (only then) draft cleanup.
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { readWorkspaceInstructions } from '../../../../../../shared/workspace-kit/workspace-instructions'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupApplyRun } from '../../../../../../shared/workflow/workspace-setup-session'
import { sameWorkspaceConfig } from '../../../../../../shared/workspace-kit/workspace-instructions-owned-keys'
import { selectWorkflowItem } from '../../tab/workflow-tab-open'
import { readWorkspaceRootText } from '../../workspace-kit/workspace-kit-snapshot'
import { removeSessionSetupDrafts, setupDraftsLeftMessage } from './workspace-setup-drafts-cleanup'
import { stopWorkspaceSetupChatForCleanup } from '../setup-session/workspace-setup-chat-stop'
import { runSetupChatExclusive } from '../setup-session/workspace-setup-chat-lock'
import {
  currentRun,
  errorText,
  isWorkspaceSetupRunInBackground,
  pinnedRoot,
  store,
  updateRun,
  workspaceSetupAttentionToastId
} from './workspace-setup-apply-state'

export function stopForAttention(workspaceKey: string, runId: string): void {
  updateRun(workspaceKey, runId, (run) => ({ ...run, state: 'needs-attention' }))
  const run = currentRun(workspaceKey)
  const failed = run?.tasks.find((task) => task.status === 'failed')
  if (
    !run ||
    run.runId !== runId ||
    !failed ||
    !isWorkspaceSetupRunInBackground(workspaceKey, runId)
  ) {
    return
  }
  toast.error(translate('workflow.setup.apply.failedToast', 'Setup needs attention'), {
    id: workspaceSetupAttentionToastId(workspaceKey),
    description: `${failed.label}: ${failed.error ?? ''}`,
    action: {
      label: translate('workflow.setupBanner.openSetup', 'Open setup'),
      onClick: () => void selectWorkflowItem(workspaceKey, 'project-setup')
    }
  })
}
/** What the run intended `.workspace/instructions.md` to hold (its config), from the reviewed instructions row. */
export function intendedConfig(run: WorkspaceSetupApplyRun): unknown {
  const row = run.tasks.find((task) => task.id === 'instructions')
  if (row?.op.type !== 'edit-file') {
    return null
  }
  const { edit } = row.op
  return edit.type === 'instructions'
    ? edit.update.config
    : edit.type === 'splice-file'
      ? (edit.intendedConfig ?? null)
      : null
}
/**
 * Complete only if the pinned root's `.workspace/instructions.md` holds exactly the reviewed config and nothing was
 * skipped. Then, and only then, the session's agent drafts are removed (D5); a failed removal is Needs attention
 * that Retry (`taskId: null`) re-runs. Every effect is fenced to this run still being the session's run.
 */
export async function finish(workspaceKey: string, run: WorkspaceSetupApplyRun): Promise<void> {
  const root = pinnedRoot(workspaceKey, run)
  const still = () => currentRun(workspaceKey)?.runId === run.runId
  let complete = false
  let present: boolean | null = null
  if (root) {
    const read = await readWorkspaceRootText(
      root.files,
      root.rootPath,
      WORKSPACE_INSTRUCTIONS_PATH
    ).catch(() => null)
    const parsed = read?.kind === 'text' ? readWorkspaceInstructions(read.text) : null
    present = read ? read.kind === 'text' : null
    complete = parsed?.ok === true && sameWorkspaceConfig(parsed.config, intendedConfig(run))
  }
  if (!still()) {
    return
  }
  store().setWorkspaceInstructionsPresence(workspaceKey, present)
  const skipped = run.tasks.filter(
    (task) =>
      task.status === 'skipped' || task.itemResults?.some((item) => item.status === 'skipped')
  )
  let attention: string | null = !complete
    ? translate(
        'workflow.setup.apply.notReady',
        '.workspace/instructions.md does not hold the reviewed settings after Apply.'
      )
    : skipped.length > 0
      ? translate('workflow.setup.apply.skippedSteps', 'Skipped: {{steps}}', {
          steps: skipped.map((task) => task.label).join(', ')
        })
      : null
  if (attention === null && root) {
    // The setup agent is done once Apply is: stop it with proof, then remove only the versions it wrote. In the
    // setup lock, so a Change AI or Start in flight finishes first; the run, root and setup are re-checked inside.
    const setupId = store().workspaceSetupByWorkspace[workspaceKey]?.setupId
    const fenced = (): boolean =>
      still() &&
      pinnedRoot(workspaceKey, run) !== null &&
      store().workspaceSetupByWorkspace[workspaceKey]?.setupId === setupId
    const failure = await runSetupChatExclusive(workspaceKey, async () => {
      if (!fenced()) {
        return null
      }
      const stopped = await stopWorkspaceSetupChatForCleanup(workspaceKey, root)
      if (!stopped.ok) {
        return stopped.message
      }
      const session = store().workspaceSetupByWorkspace[workspaceKey]
      if (!fenced() || !session) {
        return null
      }
      try {
        const left = setupDraftsLeftMessage(
          // The drafts this run used, as captured when it started (absent on an older run: none).
          await removeSessionSetupDrafts(root, session, {
            consumed: session.apply?.consumedDrafts ?? []
          })
        )
        if (left && still()) {
          toast.info(left)
        }
        return null
      } catch (error) {
        return errorText(error)
      }
    })
    if (failure !== null) {
      attention = translate(
        'workflow.setup.apply.cleanupFailed',
        'Could not remove the setup drafts: {{error}}',
        { error: failure }
      )
    }
    if (!still()) {
      return
    }
  }
  // On screen the run view shows (and announces) the result; a toast is for a run the member left.
  const background = (): boolean => isWorkspaceSetupRunInBackground(workspaceKey, run.runId)
  if (attention !== null) {
    const message = attention
    updateRun(workspaceKey, run.runId, (current) => ({
      ...current,
      state: 'needs-attention',
      attention: { taskId: skipped[0]?.id ?? null, message }
    }))
    if (background()) {
      toast.warning(translate('workflow.setup.apply.incompleteToast', 'Setup is not complete'), {
        description: message
      })
    }
    return
  }
  updateRun(workspaceKey, run.runId, (current) => ({ ...current, state: 'done', attention: null }))
  const session = store().workspaceSetupByWorkspace[workspaceKey]
  if (session?.apply?.runId === run.runId && background()) {
    toast.success(
      session.mode === 'settings'
        ? translate('workflow.setup.settings.appliedToast', 'Settings applied')
        : translate('workflow.setup.apply.doneToast', 'Workspace set up'),
      { description: root?.name }
    )
    store().transitionWorkspaceSetupSession(workspaceKey, session, null)
  }
}
