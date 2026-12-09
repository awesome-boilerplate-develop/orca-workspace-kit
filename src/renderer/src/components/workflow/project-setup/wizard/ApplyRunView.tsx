import { SkillItemResults } from './SkillItemResults'
import type React from 'react'
import { useEffect, useId, useRef } from 'react'
import { Check, Circle, Loader2, SkipForward, SquareTerminal, X } from 'lucide-react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupApplyTaskState
} from '../../../../../../shared/workflow/workspace-setup-session'
import { INTERRUPTED_APPLY_ERROR } from '../../../../../../shared/workflow/workspace-setup-session'
import { applyErrorMessage } from './apply-error-message'
import { TaskChangeBadge } from '../sections/SetupFilePreview'
import { setWorkspaceSetupRunOnScreen } from '../engine/workspace-setup-apply-state'

const EMPTY_PROGRESS = {}

function StatusIcon({
  status
}: {
  status: WorkspaceSetupApplyTaskState['status']
}): React.JSX.Element {
  switch (status) {
    case 'running':
      return <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
    case 'done':
      return <Check className="size-4" aria-hidden />
    case 'failed':
      return <X className="size-4 text-destructive" aria-hidden />
    case 'skipped':
      return <SkipForward className="size-4 text-status-warning-text" aria-hidden />
    case 'pending':
      return <Circle className="size-3 text-muted-foreground" aria-hidden />
  }
}

function RunRow({
  task,
  phase,
  current,
  focusRef,
  onRetry,
  onSkip,
  onOpenTerminal
}: {
  task: WorkspaceSetupApplyTaskState
  phase: { phase: string; percent: number | null } | undefined
  /** The run stopped on this row: it offers Retry, Open terminal at root and (when optional) Skip. */
  current: boolean
  focusRef: React.Ref<HTMLButtonElement> | undefined
  onRetry: () => void
  onSkip: () => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const statusText: Record<WorkspaceSetupApplyTaskState['status'], string> = {
    pending: t('workflow.setup.run.pending', 'Waiting'),
    running: t('workflow.setup.run.running', 'Running'),
    done: t('workflow.setup.run.done', 'Done'),
    failed: t('workflow.setup.run.failed', 'Failed'),
    skipped: t('workflow.setup.run.skipped', 'Skipped')
  }
  const error =
    task.error === INTERRUPTED_APPLY_ERROR
      ? t('workflow.setup.run.interrupted', 'Aurox quit while this was running.')
      : task.error && applyErrorMessage(task.error, t)
  return (
    <li
      data-setup-run-task={task.id}
      data-status={task.status}
      className="flex flex-col gap-1.5 px-4 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusIcon status={task.status} />
        <span className="sr-only">{statusText[task.status]}</span>
        <TaskChangeBadge task={{ kind: task.kind, changed: true }} />
        <span className="min-w-0 flex-1 font-mono text-xs break-all">{task.label}</span>
        {task.status === 'running' && phase ? (
          <span className="text-xs text-muted-foreground tabular-nums">
            {phase.percent === null ? phase.phase : `${phase.phase} ${phase.percent}%`}
          </span>
        ) : null}
      </div>
      {(task.status === 'failed' || task.status === 'skipped') && error ? (
        <p
          className={`text-xs select-text ${task.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}
        >
          {error}
        </p>
      ) : null}
      <SkillItemResults task={task} />
      {current ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button ref={focusRef} type="button" size="xs" variant="outline" onClick={onRetry}>
            {t('workflow.setup.run.retry', 'Retry')}
          </Button>
          <Button type="button" size="xs" variant="outline" onClick={onOpenTerminal}>
            <SquareTerminal aria-hidden />
            {t('workflow.setup.openTerminalAtRoot', 'Open terminal at root')}
          </Button>
          {task.skippable ? (
            <Button type="button" size="xs" variant="ghost" onClick={onSkip}>
              {t('workflow.setup.run.skip', 'Skip')}
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t('workflow.setup.run.required', 'Required: the rest of setup depends on it.')}
            </span>
          )}
        </div>
      ) : null}
    </li>
  )
}

/**
 * 3.9 Apply on screen: progress with an accessible name, live clone phases, per-row recovery on the row the run
 * stopped on (focused when setup opens on it), and the final result announced once. While this view is on screen
 * the run counts as foreground; leaving it mid-run makes it a background run (toasts, banner).
 */
export function ApplyRunView({
  workspaceKey,
  run,
  onScreen,
  owner,
  onRetry,
  onSkip,
  onOpenTerminal
}: {
  workspaceKey: string
  run: WorkspaceSetupApplyRun
  /** A retained, hidden view counts as left: the run is a background run until shown again. */
  onScreen: boolean
  /** The wizard instance showing this view; the same token it started the run with. */
  owner: string
  onRetry: (taskId: string | null) => void
  onSkip: (taskId: string) => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const live = useAppStore((s) => s.workspaceSetupTaskLiveProgress[workspaceKey] ?? EMPTY_PROGRESS)
  const failedRef = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const running = run.state === 'running'
  const runId = run.runId
  useEffect(() => {
    // Only the copy of this view that is on screen claims the run; leaving it makes the run a background one.
    if (!onScreen) {
      return
    }
    setWorkspaceSetupRunOnScreen(workspaceKey, runId, true, owner)
    return () => setWorkspaceSetupRunOnScreen(workspaceKey, runId, false, owner)
  }, [onScreen, owner, runId, workspaceKey])
  const failed = run.tasks.find((task) => task.status === 'failed') ?? null
  const failedId = failed?.id ?? null
  const needsAttention = run.state === 'needs-attention'
  useEffect(() => {
    if (needsAttention && failedId && onScreen) {
      failedRef.current?.focus()
      failedRef.current?.closest('li')?.scrollIntoView({ block: 'nearest' })
    }
  }, [needsAttention, failedId, onScreen])
  const finished = run.tasks.filter((task) => task.status === 'done' || task.status === 'skipped')
  const total = run.tasks.length
  const percent = total === 0 ? 100 : Math.round((finished.length / total) * 100)
  const result =
    run.state === 'done'
      ? t('workflow.setup.run.resultDone', 'Setup applied. The workspace is ready.')
      : run.state === 'needs-attention'
        ? failed
          ? t('workflow.setup.run.resultFailed', 'Setup stopped: {{task}} failed.', {
              task: failed.label
            })
          : (run.attention?.message ??
            t('workflow.setup.run.resultIncomplete', 'Setup is not complete.'))
        : ''
  return (
    <div className="flex flex-col gap-4" data-setup-run={run.state}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span id={labelId}>
            {running
              ? t('workflow.setup.run.applying', 'Applying setup')
              : t('workflow.setup.run.progress', 'Setup progress')}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('workflow.setup.run.count', '{{done}} of {{total}}', {
              done: finished.length,
              total
            })}
          </span>
        </div>
        <Progress value={percent} aria-labelledby={labelId} />
      </div>
      {/* Announced once when the run ends, never per row. */}
      <p role="status" className={result ? 'text-sm' : 'sr-only'} data-setup-run-result>
        {result}
      </p>
      {run.state === 'needs-attention' && !failed ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onOpenTerminal}>
            <SquareTerminal aria-hidden />
            {t('workflow.setup.openTerminalAtRoot', 'Open terminal at root')}
          </Button>
        </div>
      ) : null}
      <ol className="divide-y divide-border rounded-lg border border-border">
        {run.tasks.map((task) => (
          <RunRow
            key={task.id}
            task={task}
            phase={live[task.id]}
            current={run.state === 'needs-attention' && task.id === failed?.id}
            focusRef={task.id === failed?.id ? failedRef : undefined}
            onRetry={() => onRetry(task.id)}
            onSkip={() => onSkip(task.id)}
            onOpenTerminal={onOpenTerminal}
          />
        ))}
      </ol>
    </div>
  )
}
