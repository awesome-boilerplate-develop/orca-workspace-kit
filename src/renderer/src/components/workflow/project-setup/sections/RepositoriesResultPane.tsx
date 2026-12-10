import type React from 'react'
import { useAppStore } from '@/store'
import type { WorkspaceScanReport } from '../../../../../../shared/workflow/workspace-setup-scan-report'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import { setupChatMemberCopy } from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { repositoriesChatLive } from '../setup-chat/RepositoriesChatTools'
import { acceptWorkspaceSetupPlanNote } from '../setup-session/workspace-setup-chat-review'
import { sendRepositoriesChatMessage } from '../setup-session/workspace-setup-repositories-chat'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { stopWorkspaceSetupChatTurn } from '../setup-session/workspace-setup-session'
import { undoRepoChange } from '../setup-session/workspace-setup-repo-undo'
import { workspaceSetupResolvedLanguage } from './workspace-setup-language'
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
  onAsk = null,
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
  /** Settings: opens the wizard's Repositories chat instead of sending. */
  onAsk?: (() => void) | null
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  onRescan: (() => Promise<WorkspaceScanReport | null>) | null
  onChooseFolder?: (() => void) | null
  onKeepCap?: (() => void) | null
}): React.JSX.Element {
  const canUndo = useAppStore(
    (state) => (state.workspaceSetupChatLiveByWorkspace[workspaceKey]?.repoUndo ?? []).length > 0
  )
  const working = chatView?.phase === 'working'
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
      onAskDescribe={() =>
        onAsk
          ? onAsk()
          : chatView &&
            void sendRepositoriesChatMessage(
              workspaceKey,
              setupChatMemberCopy(
                workspaceSetupResolvedLanguage(context.draft).prompt,
                'describeRepositories'
              ),
              repositoriesChatLive(chatView)
            )
      }
      describing={
        working && chatView?.chat?.surface === 'chat'
          ? { onStop: () => stopWorkspaceSetupChatTurn(workspaceKey) }
          : null
      }
      onRescan={onRescan}
      onChooseFolder={onChooseFolder}
      onKeepCap={onKeepCap}
    />
  )
}
