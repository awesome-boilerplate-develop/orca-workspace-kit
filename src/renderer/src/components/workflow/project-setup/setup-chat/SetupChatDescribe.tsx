import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { SetupChatComposer } from './SetupChatComposer'

/**
 * Start before any chat (3.2): what the chat is for, then Orca's chat composer. Nothing starts the agent but its
 * first message. `primary` (an empty folder): describing is the way forward, so the composer takes focus.
 */
export function SetupChatDescribe({
  workspaceKey,
  session,
  agent,
  agentLabel,
  primary,
  busy,
  onDescribe
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  agent: TuiAgent | null
  agentLabel: string
  primary: boolean
  busy: boolean
  /** Starts the chat with the member's description. */
  onDescribe: (text: string) => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex flex-col gap-2" data-setup-describe={primary ? 'primary' : 'optional'}>
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.chat.describeLead',
          'Tell {{agent}} which repositories to clone, their roles, and where team knowledge lives — or continue and fill the table yourself.',
          { agent: agentLabel }
        )}
      </p>
      <SetupChatComposer
        workspaceKey={workspaceKey}
        session={session}
        agent={agent}
        purpose="describe"
        busy={busy}
        // An empty folder has nothing to continue with: the description is where the member starts.
        autoFocus={primary}
        onSend={onDescribe}
      />
    </div>
  )
}
