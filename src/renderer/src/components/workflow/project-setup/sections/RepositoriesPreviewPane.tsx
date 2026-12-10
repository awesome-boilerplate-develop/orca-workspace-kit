import type React from 'react'
import { useMemo, useState } from 'react'
import { Loader2, RefreshCw, Undo2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import EditorViewToggle from '@/components/editor/view-mode/EditorViewToggle'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { ScanReportNotice } from '../wizard/ScanReportNotice'
import { SetupPlanNotes } from '../setup-chat/SetupPlanNotes'
import type { SetupPlanMergeNote } from '../../../../../../shared/workflow/workspace-setup-chat-plan'
import { pushRepoUndo, repoSnapshot } from '../setup-session/workspace-setup-repo-undo'
import { RepositoriesRichView } from './RepositoriesRichView'
import { RepositoriesSourceView } from './RepositoriesSourceView'
import {
  repositoryPreviewLines,
  repositoryPreviewSource,
  undescribedRepositoryCount
} from './repositories-preview-lines'
import type { WorkspaceSetupSectionContext } from './setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from './setup-section-props'

type ViewMode = 'rich' | 'source'
const MODES = ['source', 'rich'] as const

/**
 * Repositories, right pane (3.3): the `## Repositories` section `.workspace/instructions.md` will get, from the
 * draft. Only each description is editable here; everything else changes through the chat.
 */
export function RepositoriesPreviewPane({
  workspaceKey,
  context,
  agentLabel,
  highlights,
  notes,
  canUndo,
  onEdit,
  onUndo,
  onAcceptNote,
  onAskDescribe,
  onRescan,
  onChooseFolder = null,
  onKeepCap = null
}: {
  workspaceKey: string
  context: WorkspaceSetupSectionContext
  agentLabel: string
  /** Rows the agent's last reply changed, until its next one. */
  highlights: readonly string[]
  notes: readonly SetupPlanMergeNote[]
  canUndo: boolean
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onUndo: () => void
  onAcceptNote: (index: number) => void
  onAskDescribe: () => void
  onRescan: (() => Promise<WorkspaceScanReport | null>) | null
  onChooseFolder?: (() => void) | null
  onKeepCap?: (() => void) | null
}): React.JSX.Element {
  const t = useTranslate()
  const { draft } = context
  const [mode, setMode] = useState<ViewMode>('rich')
  const [rescanning, setRescanning] = useState(false)
  const [report, setReport] = useState<WorkspaceScanReport | null>(null)
  const [reportCount, setReportCount] = useState(0)
  const [capKept, setCapKept] = useState(false)
  const lines = useMemo(() => repositoryPreviewLines(draft), [draft])
  const source = useMemo(() => repositoryPreviewSource(lines), [lines])
  const highlighted = useMemo(() => new Set(highlights), [highlights])
  const missing = undescribedRepositoryCount(lines)
  const problems = context.showErrors
    ? sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.repositories)
    : []
  const rescan = (): void => {
    if (!onRescan) {
      return
    }
    setRescanning(true)
    void onRescan()
      .then(setReport)
      .finally(() => {
        setReportCount((count) => count + 1)
        setRescanning(false)
      })
  }
  return (
    <div
      className="flex min-h-0 flex-1 flex-col rounded-lg border border-border bg-card"
      data-setup-repositories-pane
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
        <span className="min-w-0 flex-1 text-sm font-semibold">
          {t('workflow.setup.repos.willBeWritten', 'Will be written on Apply')}
        </span>
        <EditorViewToggle
          value={mode}
          modes={MODES}
          onChange={(value) => setMode(value === 'source' ? 'source' : 'rich')}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3 scrollbar-sleek">
        {missing > 0 ? (
          <p
            className="flex flex-wrap items-center gap-2 text-sm text-status-warning-text"
            data-setup-repos-undescribed
          >
            {t('workflow.setup.repos.undescribed', '{{count}} repositories have no description.', {
              count: missing
            })}
            <Button type="button" size="xs" variant="outline" onClick={onAskDescribe}>
              {t('workflow.setup.repos.askAgent', 'Ask {{agent}}', { agent: agentLabel })}
            </Button>
          </p>
        ) : null}
        <SetupPlanNotes notes={notes} onAccept={onAcceptNote} />
        {report && !(report.kind === 'too-many' && capKept) ? (
          <ScanReportNotice
            key={reportCount}
            report={report}
            onChooseFolder={onChooseFolder}
            onKeep={() => {
              setCapKept(true)
              onKeepCap?.()
            }}
          />
        ) : null}
        {mode === 'source' ? (
          <RepositoriesSourceView text={source} />
        ) : (
          <RepositoriesRichView
            lines={lines}
            highlights={highlighted}
            onSaveWhat={(path, what) => {
              pushRepoUndo(workspaceKey, repoSnapshot(draft))
              onEdit({ kind: 'repo', path, patch: { what } })
            }}
          />
        )}
        {problems.length > 0 ? (
          <ul className="text-xs text-destructive">
            {problems.map((problem) => (
              <li key={`${problem.field}:${problem.message}`}>{problem.message}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-2">
        <span className="min-w-0 flex-1 text-xs text-muted-foreground">
          {t('workflow.setup.repos.changeInChat', 'Change it in the chat')}
        </span>
        {onRescan ? (
          <Button type="button" size="xs" variant="ghost" disabled={rescanning} onClick={rescan}>
            {rescanning ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <RefreshCw aria-hidden />
            )}
            {t('workflow.setup.rescan', 'Rescan')}
          </Button>
        ) : null}
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={!canUndo}
          onClick={onUndo}
          data-setup-repos-undo
        >
          <Undo2 aria-hidden />
          {t('workflow.setup.undo.block', 'Undo')}
        </Button>
      </div>
    </div>
  )
}
