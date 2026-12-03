import type React from 'react'
import { useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { WorkspaceSetupKind } from '../../../../../../shared/workflow/workspace-setup-draft'
import type {
  WorkspaceSetupSession,
  WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import { SetupPlanNotes } from '../setup-chat/SetupPlanNotes'
import { SetupPlanState } from '../setup-chat/SetupPlanState'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { LanguageSection } from '../sections/LanguageSection'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import { keepWorkspaceSetupScanCap } from '../engine/workspace-setup-start'
import { ScanReportNotice } from './ScanReportNotice'
import { scanLineOverride } from './scan-report-copy'

const COLLAPSED_CHIP_COUNT = 4

/** The repositories the scan found on disk (a chat row for a folder not on disk is not a scan result). */
export function scannedRepos(
  session: WorkspaceSetupSession
): WorkspaceSetupSession['draft']['repos'] {
  return session.draft.repos.filter((repo) => repo.onDisk === true && !repo.clone)
}

/**
 * 3.2 Start (multi-repo): the scan result with Rescan, the explicit type choice when the scan could not decide (D15),
 * and what the last Review plan kept back. The setup chat sits beside the step (SetupChatPanel) and starts only on the
 * member's Describe with ….
 */
export function StartStep({
  workspaceKey,
  session,
  chatView,
  agentLabel,
  onRescan,
  onChooseFolder,
  onChooseKind,
  onAcceptNote,
  onGoTo,
  onEdit
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  chatView: WorkspaceSetupChatView
  agentLabel: string
  onRescan: () => Promise<WorkspaceScanReport | null>
  /** More than the repository cap: close this workspace and pick another folder. */
  onChooseFolder: () => void
  onChooseKind: (kind: WorkspaceSetupKind) => void
  onAcceptNote: (index: number) => void
  onGoTo: (stepId: WorkspaceSetupStepId) => void
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [rescanning, setRescanning] = useState(false)
  const [rescans, setRescans] = useState(0)
  const repos = scannedRepos(session)
  const report = session.detection.report ?? null
  const notice = report?.kind === 'too-many' && session.detection.capKept ? null : report
  const shownRepos = report?.kind === 'too-many' ? repos.slice(0, COLLAPSED_CHIP_COUNT) : repos
  const inconclusive = session.detection.status === 'inconclusive'
  const rescan = (): Promise<void> => {
    setRescanning(true)
    return onRescan()
      .then(() => undefined)
      .finally(() => {
        setRescans((count) => count + 1)
        setRescanning(false)
      })
  }
  return (
    <div className="flex flex-col gap-4">
      <LanguageSection draft={session.draft} onEdit={onEdit} agentLabel={agentLabel} />
      <p className="text-sm text-muted-foreground">
        {report?.kind === 'failed'
          ? t(
              'workflow.setup.start.leadFailed',
              'Aurox could not scan this folder, so it does not know which repositories are in it yet. Rescan, or continue and add them on the Repositories step.'
            )
          : repos.length > 0
            ? t(
                'workflow.setup.start.leadFoundOptIn',
                'Aurox scanned the folder first. Continue with what was found, or describe more to the setup chat; nothing is cloned or written until you apply.'
              )
            : report?.kind === 'partial'
              ? t(
                  'workflow.setup.start.leadPartialEmpty',
                  'Aurox found no repositories in the folders it could read. Describe the workspace to the setup chat, or add clone URLs on the next step; nothing is cloned or written until you apply.'
                )
              : t(
                  'workflow.setup.start.leadEmptyOptIn',
                  'Aurox scanned the folder first and found no repositories. Describe the workspace to the setup chat (links, branches, what each repository is for), or add clone URLs on the next step; nothing is cloned or written until you apply.'
                )}
      </p>
      {/* The chat's plan and its open questions come first once there is a chat; the scan stays below. */}
      {chatView.chat ? (
        <SetupPlanState
          workspaceKey={workspaceKey}
          stepId="start"
          session={session}
          view={chatView}
          agentLabel={agentLabel}
          onGoTo={onGoTo}
        />
      ) : null}
      <div
        className="flex flex-col gap-2 rounded-lg border border-border px-4 py-3"
        data-setup-scan
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={repos.length > 0 ? 'outline' : 'secondary'}>
            {t('workflow.setup.start.scan', 'Scan')}
          </Badge>
          <span className="min-w-0 flex-1 text-sm" role="status">
            {rescanning
              ? t('workflow.setup.start.scanning', 'Scanning…')
              : (scanLineOverride(report) ??
                t(
                  'workflow.setup.start.foundRepos',
                  'Found {{count}} Git repositories under the root.',
                  {
                    count: repos.length,
                    defaultValue_one: 'Found {{count}} Git repository under the root.'
                  }
                ))}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={rescanning}
            onClick={() => void rescan()}
          >
            {rescanning ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <RefreshCw aria-hidden />
            )}
            {t('workflow.setup.rescan', 'Rescan')}
          </Button>
        </div>
        {repos.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {shownRepos.map((repo) => (
              <li
                key={repo.path}
                className="rounded-md border border-border px-1.5 py-0.5 font-mono text-xs"
              >
                {repo.path}
              </li>
            ))}
            {shownRepos.length < repos.length ? (
              <li className="rounded-md border border-border px-1.5 py-0.5 text-xs text-muted-foreground">
                {t('workflow.setup.start.moreRepos', '+{{count}} more', {
                  count: repos.length - shownRepos.length
                })}
              </li>
            ) : null}
          </ul>
        ) : null}
        {notice ? (
          <ScanReportNotice
            key={rescans}
            report={notice}
            onChooseFolder={onChooseFolder}
            onKeep={() => keepWorkspaceSetupScanCap(workspaceKey)}
          />
        ) : null}
        {inconclusive ? (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <p className="text-sm text-status-warning-text">
              {session.detection.message ??
                t(
                  'workflow.setup.start.inconclusive',
                  'The scan could not decide the workspace type.'
                )}
            </p>
            <ToggleGroup
              type="single"
              variant="chip"
              size="xs"
              spacing={1}
              className="justify-start"
              aria-label={t('workflow.setup.start.kindLabel', 'Workspace type')}
              onValueChange={(kind) => {
                if (kind === 'multi-repo' || kind === 'single-repo') {
                  onChooseKind(kind)
                }
              }}
            >
              <ToggleGroupItem value="multi-repo">
                {t('workflow.setup.start.multi', 'Multi-repo: a folder of repositories')}
              </ToggleGroupItem>
              <ToggleGroupItem value="single-repo">
                {t('workflow.setup.start.single', 'Single repo: this folder is the repository')}
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        ) : null}
      </div>
      <SetupPlanNotes notes={session.chat?.setupPlanNotes ?? []} onAccept={onAcceptNote} />
    </div>
  )
}
