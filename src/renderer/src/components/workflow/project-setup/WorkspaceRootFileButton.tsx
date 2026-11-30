import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { WorkflowWorkspaceView } from '../tab/workflow-workspace-view'
import { openWorkspaceRootFile } from '../workspace-kit/workspace-root-actions'

/** Opens a file at the workspace root in the tab group showing this screen. */
export function WorkspaceRootFileButton({
  view,
  relativePath,
  label
}: {
  view: WorkflowWorkspaceView
  relativePath: string
  label: string
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      aria-label={t('workflow.setup.openFile', 'Open {{file}}', { file: label })}
      onClick={() => openWorkspaceRootFile(view.root, view.tabWorktreeId, relativePath)}
    >
      {t('workflow.getStarted.open', 'Open')}
    </Button>
  )
}
