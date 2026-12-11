import type React from 'react'
import { FolderOpen } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { WorkflowCard, WorkflowPage } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { openDefaultAgentAtRoot, revealPersonalDocs } from '../workspace-kit/workspace-root-actions'
import { RetryButton, usePersonalDocsBlockedReason } from '../workspace-kit/WorkspaceKitStatus'
import { SetupProgressBanner } from './SetupProgressBanner'
import { WorkspaceSummaryCard } from './WorkspaceSummaryCard'

function GetStartedRow({
  label,
  status,
  detail,
  disabled,
  onClick
}: {
  label: string
  status?: React.ReactNode
  detail?: string | null
  disabled?: boolean
  onClick: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {label}
          {status}
        </div>
        {detail ? <p className="text-xs text-muted-foreground">{detail}</p> : null}
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled}
        aria-label={t('workflow.getStarted.openNamed', 'Open: {{label}}', { label })}
        onClick={onClick}
      >
        {t('workflow.getStarted.open', 'Open')}
      </Button>
    </li>
  )
}

function SetupStatusBadge({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element | null {
  const t = useTranslate()
  const { kind, progress } = view.setupState
  if (progress) {
    return (
      <Badge variant="warning">
        {progress.phase === 'applying'
          ? t('workflow.setupBanner.applying', 'Applying')
          : progress.phase === 'needs-attention'
            ? t('workflow.setupBanner.needsAttention', 'Needs attention')
            : t('workflow.getStarted.paused', 'Paused')}
      </Badge>
    )
  }
  switch (kind) {
    case 'set-up':
      return <Badge variant="outline">{t('workflow.getStarted.done', 'Done')}</Badge>
    case 'not-set-up':
      return <Badge variant="warning">{t('workflow.getStarted.toDo', 'To do')}</Badge>
    case 'invalid':
      return <Badge variant="warning">{t('workflow.getStarted.needsRepair', 'Needs repair')}</Badge>
    case 'unavailable':
      return <Badge variant="outline">{t('workflow.getStarted.unknown', 'Unknown')}</Badge>
    case 'checking':
      return null
  }
}

/** Phase 1 Get started (sidebar spec section 4): the three first moves in a new workspace. */
function GetStartedCard({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const docsBlocked = usePersonalDocsBlockedReason(view)
  const instructions = view.snapshot?.instructions
  const defaultAgent = instructions?.status === 'ready' ? instructions.config.defaultAgent : null
  return (
    <WorkflowCard title={t('workflow.getStarted.title', 'Get started')}>
      <ul className="-my-2 divide-y divide-border">
        <GetStartedRow
          label={t('workflow.menu.projectSetup', 'Project Setup')}
          status={<SetupStatusBadge view={view} />}
          onClick={() => view.showItem('project-setup')}
        />
        <GetStartedRow
          label={t('workflow.getStarted.agent', 'Open the default agent at the workspace root')}
          onClick={() => openDefaultAgentAtRoot(view.root, defaultAgent)}
        />
        <GetStartedRow
          label={t('workflow.getStarted.docs', 'Browse personal docs in Explorer')}
          detail={docsBlocked}
          disabled={docsBlocked !== null}
          onClick={() => revealPersonalDocs(view.root)}
        />
      </ul>
    </WorkflowCard>
  )
}

/** Overview, phase 1 rows only: setup banner, quick buttons, Get started and the Workspace card. */
export function WorkflowOverview({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const docsBlocked = usePersonalDocsBlockedReason(view)
  return (
    <WorkflowPage
      testId="overview"
      title={view.root.name}
      subtitle={view.root.rootPath}
      subtitleIsPath
    >
      <SetupProgressBanner
        progress={view.setupState.progress}
        onOpenSetup={() => view.showItem('project-setup')}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={docsBlocked !== null}
          onClick={() => revealPersonalDocs(view.root)}
        >
          <FolderOpen className="size-3.5" />
          {t('workflow.overview.openProjectDocs', 'Open personal docs')}
        </Button>
        {docsBlocked && view.snapshot ? (
          <span className="text-xs text-muted-foreground">{docsBlocked}</span>
        ) : null}
        {view.snapshot?.personalDocs === 'unavailable' ? <RetryButton view={view} /> : null}
      </div>
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <GetStartedCard view={view} />
        <WorkspaceSummaryCard view={view} />
      </div>
    </WorkflowPage>
  )
}
