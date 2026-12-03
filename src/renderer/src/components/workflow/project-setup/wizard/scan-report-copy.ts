import { translate } from '@/i18n/i18n'
import {
  classifyScanError,
  type WorkspaceScanReport
} from '../../../../../../shared/workflow/workspace-setup-scan-report'

type Report<K extends WorkspaceScanReport['kind']> = Extract<WorkspaceScanReport, { kind: K }>

export function failedReasonText(report: Report<'failed'>): string {
  switch (classifyScanError(report.code)) {
    case 'permission':
      return translate(
        'workflow.setup.scan.reasonPermission',
        'macOS blocked access to this folder. Allow Aurox in System Settings → Privacy & Security → Files and Folders, then Rescan.'
      )
    case 'missing':
      return translate(
        'workflow.setup.scan.reasonMissing',
        'The folder no longer exists at this path. It may have been moved or renamed.'
      )
    case 'disk':
      return translate(
        'workflow.setup.scan.reasonDisk',
        'The disk holding this folder did not respond. Check that it is connected, then Rescan.'
      )
    case 'other':
      return translate(
        'workflow.setup.scan.reasonOther',
        'Aurox hit an unexpected error while reading the folder. Rescan; if it keeps failing, send the details below.'
      )
  }
}

export function partialReasonText(report: Report<'partial'>): string {
  const parts: string[] = []
  if (report.unreadableCount > 0) {
    const names = report.unreadable.join(', ')
    const more = report.unreadableCount - report.unreadable.length
    parts.push(
      translate(
        'workflow.setup.scan.reasonUnreadable',
        '{{count}} folders could not be read: {{names}}{{more}}. Rescan, or add them on the Repositories step.',
        {
          count: report.unreadableCount,
          names,
          more:
            more > 0
              ? translate('workflow.setup.scan.reasonUnreadableMore', ' and {{count}} more', {
                  count: more
                })
              : '',
          defaultValue_one:
            '{{count}} folder could not be read: {{names}}{{more}}. Rescan, or add it on the Repositories step.'
        }
      )
    )
  }
  if (report.timeoutSeconds !== null) {
    parts.push(
      translate(
        'workflow.setup.scan.reasonTimeout',
        'The scan took longer than {{seconds}} seconds and stopped.',
        { seconds: report.timeoutSeconds }
      )
    )
  }
  if (report.depthLimit !== null) {
    parts.push(
      translate(
        'workflow.setup.scan.reasonDepth',
        'Some folders are deeper than {{depth}} levels and were not scanned.',
        { depth: report.depthLimit }
      )
    )
  }
  return parts.length > 0
    ? parts.join(' ')
    : translate('workflow.setup.scan.reasonUnknown', 'Aurox could not finish reading the folder.')
}

/** The Scan line when a report replaces "Found N"; null keeps the count. */
export function scanLineOverride(report: WorkspaceScanReport | null | undefined): string | null {
  if (report?.kind === 'failed') {
    return translate('workflow.setup.scan.failedLine', 'Scan failed.')
  }
  if (report?.kind === 'too-many') {
    return translate('workflow.setup.scan.stoppedLine', 'Stopped after {{cap}} Git repositories.', {
      cap: report.cap
    })
  }
  return null
}
