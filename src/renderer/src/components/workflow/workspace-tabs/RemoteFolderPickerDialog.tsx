import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { RemoteFileBrowser } from '@/components/sidebar/host-path-browser/RemoteFileBrowser'

/** The paired server's folder browser in a dialog: Add workspace and the Docs step's Choose folder share it. */
export function RemoteFolderPickerDialog({
  runtimeEnvironmentId,
  title,
  description,
  initialPath,
  onSelect,
  onClose
}: {
  runtimeEnvironmentId: string | null
  title: string
  description: string
  /** Where the browser opens on the server; its home folder when absent. */
  initialPath?: string
  onSelect: (path: string) => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <Dialog open={runtimeEnvironmentId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {runtimeEnvironmentId ? (
          <RemoteFileBrowser
            runtimeEnvironmentId={runtimeEnvironmentId}
            {...(initialPath ? { initialPath } : {})}
            onCancel={onClose}
            onSelect={onSelect}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
