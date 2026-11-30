import React from 'react'
import { FolderGit2, TerminalSquare } from 'lucide-react'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import type { WorkspaceRepos } from './workspace-child-repos'
import { openWorkspaceTerminal } from './workspace-root-launch'

/** "New Terminal in… ▸": one entry per registered child repo of a multi-repo workspace (spec 1.10). */
export function WorkspaceRepoTerminalSubmenu({
  workspaceRepos,
  worktreeId,
  groupId,
  onBeforeOpen
}: {
  workspaceRepos: WorkspaceRepos
  /** The checkout whose + menu this is. */
  worktreeId: string
  groupId: string
  onBeforeOpen: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (workspaceRepos.childRepos.length === 0) {
    return null
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <TerminalSquare className="size-4" />
        {t('workflow.workspaceRepos.newTerminalIn', 'New Terminal in…')}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent scrollable className="max-w-72">
        {workspaceRepos.childRepos.map((repo) => (
          <DropdownMenuItem
            key={repo.id}
            title={repo.path}
            onSelect={() => {
              onBeforeOpen()
              openWorkspaceTerminal(workspaceRepos, worktreeId, { groupId, childRepo: repo })
            }}
          >
            <FolderGit2 className="size-4" />
            <span className="min-w-0 truncate">{repo.displayName}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
