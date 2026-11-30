import React, { useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { DialogCancel } from '@/components/ui/dialog-parts'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { stopSessionsAndCloseWorkspaceTab } from './workspace-tab-close'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'

/** T4: a workspace with running sessions asks before its tab closes; Cancel leaves everything as it was. */
export function CloseWorkspaceTabDialog({
  request,
  onDone
}: {
  request: {
    repoId: string
    name: string
    suspendsVm: boolean
    hostId: ExecutionHostId | null
  } | null
  onDone: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [stopping, setStopping] = useState(false)
  const open = request !== null
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !stopping) {
          onDone()
        }
      }}
    >
      <DialogContent className="sm:max-w-md" data-close-workspace-tab-dialog="">
        <DialogHeader>
          <DialogTitle>
            {t('workflow.workspaceTabs.closeTitle', 'Close {{name}}?', {
              name: request?.name ?? ''
            })}
          </DialogTitle>
          <DialogDescription>
            {t(
              'workflow.workspaceTabs.closeSleepDescription',
              'Terminals or agent sessions are still running here. Closing the tab puts the workspace to sleep: they stop and its panes and browser tabs are hidden, but their tabs stay so you can resume them when you open it again with +. The folder and its files are not changed.'
            )}
            {request?.suspendsVm
              ? ` ${t('workflow.workspaceTabs.closeSleepVm', 'Its virtual machine is suspended too.')}`
              : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogCancel disabled={stopping} />
          <Button
            size="sm"
            variant="destructive"
            disabled={stopping}
            autoFocus
            onClick={() => {
              if (!request) {
                return
              }
              setStopping(true)
              void stopSessionsAndCloseWorkspaceTab(request.repoId, request.hostId).finally(() => {
                setStopping(false)
                onDone()
              })
            }}
          >
            {stopping ? <Loader2 className="size-4 animate-spin" /> : null}
            {stopping
              ? t('workflow.workspaceTabs.closeStopping', 'Stopping…')
              : t('workflow.workspaceTabs.closeSleepConfirm', 'Sleep and close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
