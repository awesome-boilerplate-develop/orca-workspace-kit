import React from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { addWorkspaceFromFolder } from './add-workspace-from-folder'
import { RemoteFolderPickerDialog } from './RemoteFolderPickerDialog'

/** + on a paired server: pick the workspace folder on that server, then the same add path as local. */
export function AddRemoteWorkspaceDialog({
  runtimeEnvironmentId,
  onClose
}: {
  runtimeEnvironmentId: string | null
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <RemoteFolderPickerDialog
      runtimeEnvironmentId={runtimeEnvironmentId}
      title={t('workflow.workspaceTabs.addRemoteTitle', 'Add workspace')}
      description={t(
        'workflow.workspaceTabs.addRemoteDescription',
        'Choose the workspace folder on the server.'
      )}
      onClose={onClose}
      onSelect={(path) => {
        onClose()
        if (!runtimeEnvironmentId) {
          return
        }
        void addWorkspaceFromFolder({ path, runtimeEnvironmentId }).catch((error: unknown) => {
          toast.error(t('workflow.workspaceTabs.addFailed', 'Could not add the workspace'), {
            description: error instanceof Error ? error.message : String(error)
          })
        })
      }}
    />
  )
}
