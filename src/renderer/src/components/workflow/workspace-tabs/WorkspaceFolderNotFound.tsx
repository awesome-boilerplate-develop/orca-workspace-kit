import React, { useRef, useState } from 'react'
import { FolderX, Loader2 } from 'lucide-react'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { findWorkspaceTabRepo, workspaceTabName } from './workspace-tab-membership'
import { canRelocateWorkspaceFolder, locateWorkspaceFolder } from './workspace-folder-relocation'
import { selectWorkspaceRunningWorktreeIds } from './workspace-removal-plan'
import { LocateChildrenDialog, type LocateChildrenRequest } from './LocateChildrenDialog'
import { RemoveWorkspaceDialog, type RemoveWorkspaceRequest } from './RemoveWorkspaceDialog'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { sleepWorktreesReportingFailures } from '@/components/sidebar/workspace-actions/sleep/sleep-worktree-flow'

/** Shown for a tab whose folder was moved or deleted outside Orca (spec 3, H3). */
export function WorkspaceFolderNotFound({ repoId }: { repoId: string }): React.JSX.Element | null {
  const t = useTranslate()
  const repo = useAppStore((s) => findWorkspaceTabRepo(s.repos, repoId))
  const [locating, setLocating] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [childrenRequest, setChildrenRequest] = useState<LocateChildrenRequest | null>(null)
  const childrenAnswer = useRef<((move: boolean) => void) | null>(null)
  const [removeRequest, setRemoveRequest] = useState<RemoveWorkspaceRequest | null>(null)
  // A renamed folder keeps its shells and agents running; Locate refuses until the user stops them here.
  const hasRunningSessions = useAppStore(
    (s) => selectWorkspaceRunningWorktreeIds(s, repoId).length > 0
  )
  if (!repo) {
    return null
  }
  const canLocate = canRelocateWorkspaceFolder(repo)
  return (
    <div
      className="flex flex-1 items-center justify-center p-8"
      data-workspace-folder-not-found={repoId}
    >
      <div className="flex max-w-md flex-col items-center gap-3 text-center">
        <FolderX className="size-8 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">
          {t('workflow.workspaceTabs.notFoundTitle', 'Folder not found')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t(
            'workflow.workspaceTabs.notFoundDescription',
            '{{name}} was moved or deleted outside Aurox. Locate the folder to keep this workspace’s tabs and settings.',
            { name: workspaceTabName(repo) }
          )}
        </p>
        <p className="max-w-full break-all font-mono text-xs text-muted-foreground">{repo.path}</p>
        {canLocate ? null : (
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.workspaceTabs.locateNotLocal',
              'Locate works for workspaces on this computer only.'
            )}
          </p>
        )}
        {canLocate && hasRunningSessions ? (
          <p className="text-xs text-muted-foreground">
            {t(
              'workflow.workspaceTabs.notFoundRunning',
              'Terminals or agents are still running in this workspace. Stop them before you locate the folder; their tabs stay so you can resume them.'
            )}
          </p>
        ) : null}
        <div className="mt-2 flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={locating}
            onClick={() => setRemoveRequest({ repoId, hostId: getRepoExecutionHostId(repo) })}
            data-workspace-folder-remove=""
          >
            {t('workflow.workspaceTabs.removeFromOrca', 'Remove…')}
          </Button>
          {canLocate && hasRunningSessions ? (
            <Button
              variant="outline"
              size="sm"
              disabled={stopping}
              onClick={() => {
                setStopping(true)
                void sleepWorktreesReportingFailures(
                  selectWorkspaceRunningWorktreeIds(useAppStore.getState(), repoId),
                  { markChatsAsleep: true }
                ).finally(() => setStopping(false))
              }}
            >
              {stopping ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('workflow.workspaceTabs.stopSessions', 'Stop running sessions')}
            </Button>
          ) : null}
          {canLocate ? (
            <Button
              size="sm"
              autoFocus
              disabled={locating || stopping || hasRunningSessions}
              onClick={() => {
                setLocating(true)
                void locateWorkspaceFolder(
                  repoId,
                  (plan) =>
                    new Promise<boolean>((resolve) => {
                      childrenAnswer.current = resolve
                      setChildrenRequest(plan)
                    })
                ).finally(() => setLocating(false))
              }}
            >
              {locating ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('workflow.workspaceTabs.locate', 'Locate…')}
            </Button>
          ) : null}
        </div>
      </div>
      <LocateChildrenDialog
        request={childrenRequest}
        onResolve={(move) => {
          childrenAnswer.current?.(move)
          childrenAnswer.current = null
          setChildrenRequest(null)
        }}
      />
      <RemoveWorkspaceDialog request={removeRequest} onDone={() => setRemoveRequest(null)} />
    </div>
  )
}
