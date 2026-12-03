import React from 'react'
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
import type { RelocateChild } from '../../../../../shared/repository/repo-relocation'

export type LocateChildrenRequest = { path: string; children: RelocateChild[] }

const PROBLEM_COPY: Record<NonNullable<RelocateChild['problem']>, [string, string]> = {
  missing: ['workflow.workspaceTabs.locateChildMissing', 'not found in the new folder'],
  'not-a-repository': [
    'workflow.workspaceTabs.locateChildNotRepo',
    'not a Git repository in the new folder'
  ],
  'different-repository': [
    'workflow.workspaceTabs.locateChildDifferent',
    'a different repository in the new folder'
  ],
  'has-linked-worktrees': [
    'workflow.workspaceTabs.locateChildWorktrees',
    'has linked worktrees that still point at the old folder'
  ]
}

/** Locate… with registered child repos: confirm moving them all, or list what is missing (Cancel only). */
export function LocateChildrenDialog({
  request,
  onResolve
}: {
  request: LocateChildrenRequest | null
  onResolve: (move: boolean) => void
}): React.JSX.Element {
  const t = useTranslate()
  const problems = request?.children.filter((child) => child.problem) ?? []
  const blocked = problems.length > 0
  return (
    <Dialog
      open={request !== null}
      onOpenChange={(next) => {
        if (!next) {
          onResolve(false)
        }
      }}
    >
      {request ? (
        <DialogContent
          surface="security"
          showCloseButton={false}
          initialFocus={blocked ? 'cancel' : undefined}
          scrollable
          className="sm:max-w-md"
          data-locate-children-dialog={blocked ? 'blocked' : 'confirm'}
        >
          <DialogHeader>
            <DialogTitle className="wrap-anywhere">
              {blocked
                ? t(
                    'workflow.workspaceTabs.locateChildrenBlockedTitle',
                    'Some repositories are not in that folder'
                  )
                : t('workflow.workspaceTabs.locateChildrenTitle', 'Use {{path}}?', {
                    path: request.path
                  })}
            </DialogTitle>
            <DialogDescription className="wrap-anywhere">
              {blocked
                ? t(
                    'workflow.workspaceTabs.locateChildrenBlocked',
                    'Aurox looked for each registered repository at the same place in {{path}}. Remove this workspace and add it again with + instead.',
                    { path: request.path }
                  )
                : t(
                    'workflow.workspaceTabs.locateChildrenFound',
                    'These repositories move with the workspace. Aurox found each of them in the new folder.'
                  )}
            </DialogDescription>
          </DialogHeader>
          <ul className="scrollbar-sleek max-h-40 space-y-0.5 overflow-y-auto rounded-md border border-border px-3 py-2">
            {(blocked ? problems : request.children).map((child) => (
              <li
                key={child.repoId}
                className="truncate font-mono text-xs text-muted-foreground"
                title={child.relativePath}
              >
                {child.name || child.relativePath}
                {child.problem ? (
                  <span className="font-sans text-foreground">
                    {' — '}
                    {t(PROBLEM_COPY[child.problem][0], PROBLEM_COPY[child.problem][1])}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          <DialogFooter>
            <DialogCancel variant="ghost" />
            {blocked ? null : (
              <Button size="sm" data-locate-children-move="" onClick={() => onResolve(true)}>
                {t('workflow.workspaceTabs.locateChildrenMove', 'Move workspace')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}
