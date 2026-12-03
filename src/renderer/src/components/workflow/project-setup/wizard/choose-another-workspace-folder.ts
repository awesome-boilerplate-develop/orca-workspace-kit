import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { launchAddProjectMenuAction } from '@/components/sidebar/project-admission/menu/launch-add-project-menu-action'
import { removeWorkspaceFromOrca } from '../../workspace-tabs/workspace-removal'
import { readWorkspaceRemovalPlan } from '../../workspace-tabs/workspace-removal-plan'
import type { WorkflowWorkspaceView } from '../../tab/workflow-workspace-view'
import { cancelWorkspaceSetup } from '../engine/workspace-setup-start'

/**
 * Choose another folder (3.2): the member picks first, so a dismissed picker changes nothing; then setup is cancelled
 * and this workspace leaves Aurox (nothing was written before Apply), and the add flow opens on the picked folder.
 */
export async function chooseAnotherWorkspaceFolder(view: WorkflowWorkspaceView): Promise<void> {
  const key = view.root.key
  const hostId = view.root.executionHostId
  await launchAddProjectMenuAction({
    action: 'browse',
    hostId,
    onOpenEntryRequest: (entryRequest) => void replaceWorkspace(key, hostId, entryRequest)
  })
}

async function replaceWorkspace(
  key: string,
  hostId: WorkflowWorkspaceView['root']['executionHostId'],
  entryRequest: Parameters<
    Parameters<typeof launchAddProjectMenuAction>[0]['onOpenEntryRequest']
  >[0]
): Promise<void> {
  const failed = (description?: string): void => {
    toast.error(
      translate('workflow.setup.scan.chooseFailed', 'Aurox could not close this workspace'),
      { description }
    )
  }
  try {
    const cancelled = await cancelWorkspaceSetup(key)
    if (cancelled.agentNotStopped) {
      failed(cancelled.agentNotStopped)
      return
    }
    const plan = readWorkspaceRemovalPlan(key, hostId)
    if (!plan || plan.unsavedFileIds.length > 0) {
      failed()
      return
    }
    const outcome = await removeWorkspaceFromOrca(plan)
    if (outcome.status !== 'removed' && outcome.status !== 'tab-closed') {
      return
    }
    useAppStore.getState().openModal('add-repo', { entryRequest })
  } catch (error) {
    failed(error instanceof Error ? error.message : String(error))
  }
}
