import React from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { RemoteFileBrowser } from '@/components/sidebar/host-path-browser/RemoteFileBrowser'
import { useTranslate } from '@/i18n/use-translate'
import { addWorkspaceFromFolder } from './add-workspace-from-folder'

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
    <Dialog open={runtimeEnvironmentId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('workflow.workspaceTabs.addRemoteTitle', 'Add workspace')}</DialogTitle>
          <DialogDescription>
            {t(
              'workflow.workspaceTabs.addRemoteDescription',
              'Choose the workspace folder on the server.'
            )}
          </DialogDescription>
        </DialogHeader>
        {runtimeEnvironmentId ? (
          <RemoteFileBrowser
            runtimeEnvironmentId={runtimeEnvironmentId}
            onCancel={onClose}
            onSelect={(path) => {
              onClose()
              void addWorkspaceFromFolder({ path, runtimeEnvironmentId }).catch(
                (error: unknown) => {
                  toast.error(
                    t('workflow.workspaceTabs.addFailed', 'Could not add the workspace'),
                    {
                      description: error instanceof Error ? error.message : String(error)
                    }
                  )
                }
              )
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
