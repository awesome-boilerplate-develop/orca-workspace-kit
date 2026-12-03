import type React from 'react'
import { AlertTriangle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import { failedReasonText, partialReasonText } from './scan-report-copy'

/**
 * What a scan could not do (3.2): a failure is an alert with the raw system error to copy; a partial scan or more
 * than the repository cap is a status. Continue stays available under all of them.
 */
export function ScanReportNotice({
  report,
  onChooseFolder,
  onKeep
}: {
  report: WorkspaceScanReport
  /** Pick another folder instead; absent where the workspace cannot be closed (settings page). */
  onChooseFolder?: (() => void) | null
  onKeep?: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const failed = report.kind === 'failed'
  const raw = report.kind === 'too-many' ? null : report.raw
  return (
    <div
      role={failed ? 'alert' : 'status'}
      data-setup-scan-notice={report.kind}
      className={
        failed
          ? 'flex flex-col gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm'
          : 'flex flex-col gap-1.5 rounded-lg border border-status-warning-border bg-status-warning-background px-4 py-3 text-sm'
      }
    >
      <p className="flex items-start gap-2 font-medium">
        <AlertTriangle
          className={
            failed
              ? 'mt-0.5 size-4 shrink-0 text-destructive'
              : 'mt-0.5 size-4 shrink-0 text-status-warning-text'
          }
          aria-hidden
        />
        {report.kind === 'failed'
          ? t('workflow.setup.scanFailed', 'Aurox could not scan this folder for repositories.')
          : report.kind === 'partial'
            ? t(
                'workflow.setup.scan.partialTitle',
                'The scan could not look into every folder. Some repositories may be missing.'
              )
            : t(
                'workflow.setup.scan.tooManyTitle',
                'This folder has more than {{cap}} repositories.',
                { cap: report.cap }
              )}
      </p>
      {report.kind === 'too-many' ? (
        <p className="text-muted-foreground">
          {t(
            'workflow.setup.scan.tooManyBody',
            'A workspace usually holds a few related repositories. This looks like a folder of many projects. Pick the folder of one project, or keep this one with the first {{cap}} and add or remove repositories on the next step.',
            { cap: report.cap }
          )}
        </p>
      ) : (
        <p>
          <span className="font-medium">{t('workflow.setup.scan.reason', 'Reason:')}</span>{' '}
          {report.kind === 'failed' ? failedReasonText(report) : partialReasonText(report)}
        </p>
      )}
      {raw ? (
        <p className="font-mono text-xs break-all whitespace-pre-wrap text-muted-foreground select-text">
          {raw}
        </p>
      ) : null}
      {report.kind === 'too-many' && (onChooseFolder || onKeep) ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {onChooseFolder ? (
            <Button type="button" size="sm" variant="outline" onClick={onChooseFolder}>
              {t('workflow.setup.scan.chooseFolder', 'Choose another folder…')}
            </Button>
          ) : null}
          {onKeep ? (
            <Button type="button" size="sm" variant="ghost" onClick={onKeep}>
              {t('workflow.setup.scan.keepFolder', 'Keep this folder')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
