import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { WorkspaceSetupProgress } from '../../../../../shared/workflow/workspace-setup-state'

/** Setup paused / Applying / Needs attention; shown only while a guided setup is unfinished (spec O4). */
export function SetupProgressBanner({
  progress,
  onOpenSetup
}: {
  progress: WorkspaceSetupProgress | null
  /** Absent where setup cannot open: the banner is then read-only. */
  onOpenSetup?: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!progress) {
    return null
  }
  const content =
    progress.phase === 'applying'
      ? {
          badge: t('workflow.setupBanner.applying', 'Applying'),
          warning: false,
          text: t(
            'workflow.setupBanner.applyingText',
            'Setup is running in the background: {{done}} of {{total}} tasks done.',
            { done: progress.completedTasks, total: progress.totalTasks }
          ),
          action: t('workflow.setupBanner.viewProgress', 'View progress')
        }
      : progress.phase === 'needs-attention'
        ? {
            badge: t('workflow.setupBanner.needsAttention', 'Needs attention'),
            warning: true,
            text: t(
              'workflow.setupBanner.needsAttentionText',
              '{{task}} failed. Your answers and finished steps are kept.',
              { task: progress.failedTaskLabel }
            ),
            action: t('workflow.setupBanner.openSetup', 'Open setup')
          }
        : {
            badge: t('workflow.setupBanner.paused', 'Setup paused'),
            warning: true,
            text: t(
              'workflow.setupBanner.pausedText',
              'Stopped at {{step}} · {{count}} steps left. Nothing was written yet; your answers are kept.',
              { step: progress.stepLabel, count: progress.stepsLeft }
            ),
            action: t('workflow.setupBanner.finishSetup', 'Finish setup')
          }
  return (
    <div
      role="status"
      data-workflow-setup-banner={progress.phase}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-card/50 px-3 py-2"
    >
      <Badge variant={content.warning ? 'warning' : 'outline'}>{content.badge}</Badge>
      <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">{content.text}</p>
      {onOpenSetup ? (
        <Button
          type="button"
          size="sm"
          variant={content.warning ? 'default' : 'outline'}
          onClick={onOpenSetup}
        >
          {content.action}
        </Button>
      ) : null}
    </div>
  )
}
