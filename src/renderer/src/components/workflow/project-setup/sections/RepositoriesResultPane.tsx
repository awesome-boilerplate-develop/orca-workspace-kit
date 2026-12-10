import type React from 'react'
import { useAppStore } from '@/store'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { acceptWorkspaceSetupPlanNote } from '../setup-session/workspace-setup-chat-review'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { stopWorkspaceSetupChatTurn } from '../setup-session/workspace-setup-session'
import { undoRepoChange } from '../setup-session/workspace-setup-repo-undo'
import { RepositoriesPreviewPane } from './RepositoriesPreviewPane'
import type { WorkspaceSetupSectionContext } from './setup-section-props'

const NO_HIGHLIGHTS: readonly string[] = []
const NO_NOTES: WorkspaceSetupChatView['notes'] = []

/** The Repositories step's right pane (3.3) wired to the chat session; the wizard and the settings tab both mount it. */
export function RepositoriesResultPane({
  workspaceKey,
  context,
  chatView,
  agentLabel,
  onEdit,
  onRescan,
  onChooseFolder,
  onKeepCap
}: {
  workspaceKey: string
  context: WorkspaceSetupSectionContext
  /** Null on the settings page, whose chat lives in the wizard. */
  chatView: WorkspaceSetupChatView | null
  agentLabel: string
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onRescan: (() => Promise<WorkspaceScanReport | null>) | null
  onChooseFolder?: (() => void) | null
  onKeepCap?: (() => void) | null
}): React.JSX.Element {
  const canUndo = useAppStore(
    (state) => (state.workspaceSetupChatLiveByWorkspace[workspaceKey]?.repoUndo ?? []).length > 0
  )
  const working = chatView?.phase === 'working'
  // The chip's own turn only: a turn-end stamp other than the one before the chip means that turn is over.
  const describeTurn = useAppStore((state) => {
    const mark = state.workspaceSetupChatLiveByWorkspace[workspaceKey]?.repoDescribe
    const endedAt = chatView?.turnEndedAt ?? null
    return mark !== null && mark !== undefined && (endedAt === null || endedAt === mark.after)
  })
  return (
    <RepositoriesPreviewPane
      workspaceKey={workspaceKey}
      context={context}
      agentLabel={agentLabel}
      highlights={working ? NO_HIGHLIGHTS : (chatView?.repoHighlights?.ids ?? NO_HIGHLIGHTS)}
      notes={chatView?.notes ?? NO_NOTES}
      canUndo={canUndo}
      onEdit={onEdit}
      onUndo={() => undoRepoChange(workspaceKey)}
      onAcceptNote={(index) => acceptWorkspaceSetupPlanNote(workspaceKey, index)}
      describing={
        working && describeTurn && chatView?.chat?.surface === 'chat'
          ? { onStop: () => stopWorkspaceSetupChatTurn(workspaceKey) }
          : null
      }
      onRescan={onRescan}
      onChooseFolder={onChooseFolder}
      onKeepCap={onKeepCap}
    />
  )
}
