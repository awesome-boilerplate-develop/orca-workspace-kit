import type React from 'react'
import { FolderOpen } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { WorkflowCard, WorkflowPage } from '../tab/WorkflowPage'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { PERSONAL_DOCS_DIR } from '../workspace-kit/workspace-kit-snapshot'
import { revealPersonalDocs } from '../workspace-kit/workspace-root-actions'
import {
  RetryButton,
  usePersonalDocsBlockedReason,
  WarningText
} from '../workspace-kit/WorkspaceKitStatus'

/** Project Docs: personal docs live in Explorer; this screen points there, or explains why it can't. */
export function ProjectDocsPage({ view }: { view: WorkflowWorkspaceView }): React.JSX.Element {
  const t = useTranslate()
  const personalDocs = view.snapshot?.personalDocs
  const blocked = usePersonalDocsBlockedReason(view)
  const page = (children: React.ReactNode) => (
    <WorkflowPage
      testId="project-docs"
      title={t('workflow.menu.projectDocs', 'Project Docs')}
      subtitle={`${PERSONAL_DOCS_DIR}/`}
      subtitleIsPath
    >
      {children}
    </WorkflowPage>
  )
  switch (personalDocs) {
    case undefined:
      return page(null)
    case 'present':
      return page(
        <WorkflowCard title={t('workflow.docs.personalTitle', 'Personal docs')}>
          <p className="text-sm text-muted-foreground">
            {t(
              'workflow.docs.inExplorer',
              'Stories, analysis, plans, NOW.md and evidence for this workspace. Browse and edit them in Explorer.'
            )}
          </p>
          <div>
            <Button type="button" size="sm" onClick={() => revealPersonalDocs(view.root)}>
              <FolderOpen className="size-3.5" />
              {t('workflow.setup.openInExplorer', 'Open in Explorer')}
            </Button>
          </div>
        </WorkflowCard>
      )
    case 'missing':
      return page(
        <WorkflowCard title={t('workflow.docs.emptyTitle', 'No personal docs yet')}>
          <p className="text-sm text-muted-foreground">
            {t(
              'workflow.docs.emptyText',
              'This workspace has no .personal-docs/ folder. Project Setup creates it when you apply.'
            )}
          </p>
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => view.showItem('project-setup')}
            >
              {t('workflow.menu.projectSetup', 'Project Setup')}
            </Button>
          </div>
        </WorkflowCard>
      )
    case 'not-directory':
    case 'unavailable':
      return page(
        <WorkflowCard title={t('workflow.docs.personalTitle', 'Personal docs')}>
          <div role="alert" className="space-y-2">
            <WarningText>{blocked}</WarningText>
            <RetryButton view={view} />
          </div>
        </WorkflowCard>
      )
  }
}
