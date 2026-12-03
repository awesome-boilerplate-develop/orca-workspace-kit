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
import { RemovalUnsavedFilesNotice } from '@/components/sidebar/workspace-actions/deletion/RemovalUnsavedFilesNotice'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { removeWorkspaceFromOrca } from './workspace-removal'
import { readWorkspaceRemovalPlan, type WorkspaceRemovalPlan } from './workspace-removal-plan'

export type RemoveWorkspaceRequest = { repoId: string; hostId: ExecutionHostId | null }

/** T4: × and Folder not found's Remove always warn first; Cancel (focused) leaves everything as it was. */
export function RemoveWorkspaceDialog({
  request,
  onDone
}: {
  request: RemoveWorkspaceRequest | null
  onDone: () => void
}): React.JSX.Element {
  return (
    <Dialog
      open={request !== null}
      onOpenChange={(next) => {
        if (!next) {
          onDone()
        }
      }}
    >
      {request ? <RemoveWorkspaceContent request={request} onDone={onDone} /> : null}
    </Dialog>
  )
}

function RemoveWorkspaceContent({
  request,
  onDone
}: {
  request: RemoveWorkspaceRequest
  onDone: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  // Frozen on open: Remove takes exactly these rows, and a change shows a fresh confirmation.
  const [plan, setPlan] = useState<WorkspaceRemovalPlan | null>(() =>
    readWorkspaceRemovalPlan(request.repoId, request.hostId)
  )
  const [changed, setChanged] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!plan) {
    return null
  }
  if (plan.pairedServer !== null) {
    return <ClosePairedWorkspaceContent plan={plan} onDone={onDone} />
  }
  const childCount = plan.childRepos.length
  const confirm = (): void => {
    setBusy(true)
    void removeWorkspaceFromOrca(plan)
      .then((outcome) => {
        if (outcome.status === 'changed' && outcome.plan) {
          setPlan(outcome.plan)
          setChanged(true)
          return
        }
        onDone()
      })
      .finally(() => setBusy(false))
  }
  return (
    <DialogContent
      surface="security"
      showCloseButton={false}
      busy={busy}
      initialFocus="cancel"
      scrollable
      className="sm:max-w-md"
      data-remove-workspace-dialog=""
    >
      <DialogHeader>
        <DialogTitle>
          {t('workflow.workspaceTabs.removeTitle', 'Remove {{name}} from Aurox?', {
            name: plan.name
          })}
        </DialogTitle>
        <DialogDescription>
          {childCount > 0
            ? t(
                'workflow.workspaceTabs.removeWithChildren',
                'The workspace and its {{count}} registered child repositories are removed from Aurox.',
                {
                  count: childCount,
                  defaultValue_one:
                    'The workspace and its {{count}} registered child repository are removed from Aurox.'
                }
              )
            : t('workflow.workspaceTabs.removeAlone', 'The workspace is removed from Aurox.')}
        </DialogDescription>
      </DialogHeader>
      {changed ? (
        <p className="text-xs font-medium text-foreground" data-remove-workspace-changed="">
          {t(
            'workflow.workspaceTabs.removeChanged',
            'The workspace changed while this warning was open. Check it again before you remove it.'
          )}
        </p>
      ) : null}
      {childCount > 0 ? (
        <ul className="scrollbar-sleek max-h-28 space-y-0.5 overflow-y-auto rounded-md border border-border px-3 py-2">
          {plan.childRepos.map((repo) => (
            <li
              key={repo.id}
              className="truncate font-mono text-xs text-muted-foreground"
              title={repo.path}
            >
              {repo.displayName || repo.path}
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
        {plan.runningSessionCount > 0 ? (
          <li className="font-medium text-foreground">
            {t(
              'workflow.workspaceTabs.removeStopsSessions',
              '{{count}} running agent and terminal sessions are stopped.',
              {
                count: plan.runningSessionCount,
                defaultValue_one: '{{count}} running agent or terminal session is stopped.'
              }
            )}
          </li>
        ) : null}
        <li>
          {t(
            'workflow.workspaceTabs.removeDiscardsSetup',
            'Its Project Setup draft and setup session are discarded.'
          )}
        </li>
        {plan.linkedWorktreeCount > 0 ? (
          <li>
            {t(
              'workflow.workspaceTabs.removeKeepsWorktrees',
              'Its {{count}} worktrees leave Aurox’s list, but their folders stay on disk.',
              {
                count: plan.linkedWorktreeCount,
                defaultValue_one:
                  'Its {{count}} worktree leaves Aurox’s list, but its folder stays on disk.'
              }
            )}
          </li>
        ) : null}
        <li>
          {t(
            'workflow.workspaceTabs.removeDeletesNothing',
            'Nothing is deleted: files, worktree folders, .workspace/, .personal-docs/ and any virtual machine stay as they are. Add the folder again with + and Aurox reads its configuration back.'
          )}
        </li>
      </ul>
      <RemovalUnsavedFilesNotice targets={plan.unsavedTargets} enabled inspectOnly />
      <DialogFooter>
        <DialogCancel variant="ghost" />
        <Button
          size="sm"
          variant="destructive"
          disabled={busy}
          data-remove-workspace-confirm=""
          onClick={confirm}
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy
            ? t('workflow.workspaceTabs.removing', 'Removing…')
            : t('workflow.workspaceTabs.removeConfirm', 'Remove')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** Phase 1: a paired server's workspace is never deregistered from here; × only closes this window's tab. */
function ClosePairedWorkspaceContent({
  plan,
  onDone
}: {
  plan: WorkspaceRemovalPlan
  onDone: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <DialogContent
      surface="security"
      showCloseButton={false}
      initialFocus="cancel"
      scrollable
      className="sm:max-w-md"
      data-remove-workspace-dialog=""
    >
      <DialogHeader>
        <DialogTitle>
          {t('workflow.workspaceTabs.closePairedTitle', 'Close the {{name}} tab?', {
            name: plan.name
          })}
        </DialogTitle>
        <DialogDescription>
          {t(
            'workflow.workspaceTabs.closePairedDescription',
            '{{name}} lives on {{server}}. Closing the tab removes it from this window’s tab list only; nothing changes on the server. Add it again with + to reopen it.',
            { name: plan.name, server: plan.pairedServer ?? '' }
          )}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogCancel variant="ghost" />
        <Button
          size="sm"
          data-remove-workspace-confirm=""
          onClick={() => {
            void removeWorkspaceFromOrca(plan).finally(onDone)
          }}
        >
          {t('workflow.workspaceTabs.closePairedConfirm', 'Close tab')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
