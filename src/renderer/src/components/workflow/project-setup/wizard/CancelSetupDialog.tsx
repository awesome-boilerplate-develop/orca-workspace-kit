import type React from 'react'
import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { DialogCancel } from '@/components/ui/dialog-parts'
import { cancelWorkspaceSetup } from '../engine/workspace-setup-start'

/**
 * Cancel (D5) or closing a changed rerun discards every answer, so it asks once. Nothing was written to the folder;
 * a rerun's saved settings stay as they are.
 */
export function CancelSetupDialog({
  open,
  workspaceKey,
  rerun,
  onOpenChange,
  onCancelling,
  onCancelled
}: {
  open: boolean
  workspaceKey: string
  /** Run guided setup again: the discarded answers are changes to settings that stay saved. */
  rerun: boolean
  onOpenChange: (open: boolean) => void
  /** Before the session goes, so the screen does not start a fresh setup in its place. */
  onCancelling: () => void
  onCancelled: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [cancelling, setCancelling] = useState(false)
  const handedOver = useAppStore((s) =>
    Boolean(s.workspaceSetupByWorkspace[workspaceKey]?.handover)
  )
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!cancelling) {
          onOpenChange(next)
        }
      }}
    >
      <DialogContent className="sm:max-w-md" data-setup-cancel-dialog="">
        <DialogHeader>
          <DialogTitle>
            {rerun
              ? t('workflow.setup.discardRerunTitle', 'Discard these changes?')
              : t('workflow.setup.cancelTitle', 'Cancel setup?')}
          </DialogTitle>
          <DialogDescription>
            {rerun && handedOver
              ? t(
                  'workflow.setup.discardHandoverDescription',
                  'The answers you changed here are discarded. The unsaved changes from the settings page come back there.'
                )
              : rerun
                ? t(
                    'workflow.setup.discardRerunDescription',
                    'The answers you changed are discarded. The saved settings stay as they are.'
                  )
                : t(
                    'workflow.setup.cancelDescription',
                    'Your answers are discarded. Nothing was written to the folder, so there is nothing to undo.'
                  )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogCancel disabled={cancelling} autoFocus>
            {t('workflow.setup.keepGoing', 'Keep setting up')}
          </DialogCancel>
          <Button
            size="sm"
            variant="destructive"
            disabled={cancelling}
            onClick={() => {
              setCancelling(true)
              onCancelling()
              void cancelWorkspaceSetup(workspaceKey)
                .then(({ leftOnDisk, agentNotStopped }) => {
                  // The agent may still be writing: nothing was deleted and setup stays for a retry.
                  if (agentNotStopped) {
                    toast.error(agentNotStopped)
                    return
                  }
                  if (leftOnDisk) {
                    toast.info(leftOnDisk)
                  }
                  onCancelled()
                })
                .catch((error: unknown) =>
                  toast.error(error instanceof Error ? error.message : String(error))
                )
                .finally(() => {
                  setCancelling(false)
                  onOpenChange(false)
                })
            }}
          >
            {cancelling ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {t('workflow.setup.discard', 'Discard answers')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
