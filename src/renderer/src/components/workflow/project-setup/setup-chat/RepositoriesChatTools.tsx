import type React from 'react'
import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { sendRepositoriesChatMessage } from '../setup-session/workspace-setup-repositories-chat'
import { SetupChatComposer } from './SetupChatComposer'

export function repositoriesChatLive(
  view: Pick<WorkspaceSetupChatView, 'chat' | 'phase'>
): boolean {
  return view.chat !== null && view.phase !== 'gone' && view.phase !== 'failed'
}

/**
 * The Repositories chat's tools under the transcript (3.3): one hint line and, before a session surface exists,
 * Orca's composer, which starts the Start step's chat with the member's first words. No chips.
 */
export function RepositoriesChatTools({
  workspaceKey,
  session,
  view,
  agent,
  agentLabel,
  composer
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  view: WorkspaceSetupChatView
  agent: TuiAgent | null
  agentLabel: string
  composer: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const [sending, setSending] = useState(false)
  const working = view.phase === 'working' || view.phase === 'starting'
  const send = (text: string): Promise<boolean> => {
    setSending(true)
    return sendRepositoriesChatMessage(workspaceKey, text, repositoriesChatLive(view)).finally(() =>
      setSending(false)
    )
  }
  return (
    <div className="flex flex-col gap-2" data-setup-repositories-chat>
      {composer ? (
        <SetupChatComposer
          workspaceKey={workspaceKey}
          session={session}
          agent={agent}
          purpose="describe"
          busy={sending || working}
          onSend={send}
        />
      ) : null}
      <p className="text-xs text-muted-foreground" data-setup-repositories-hint>
        {t(
          'workflow.setup.repos.chatHint',
          'Ask {{agent}} to describe the repositories, change roles, leave one out, or add one to clone.',
          { agent: agentLabel }
        )}
      </p>
    </div>
  )
}
