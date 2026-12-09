import type React from 'react'
import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { sendWorkspaceSetupChat } from '../setup-session/workspace-setup-chat'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { readWorkspaceSetupDrafts } from '../setup-session/workspace-setup-draft-reader'
import { SetupChatComposer } from './SetupChatComposer'
import { SetupChatDraftState } from './SetupChatDraftState'

/** Sends the member's words in the Skills & subagents chat; the first one carries the skills prompt. */
export function sendSkillsChatMessage(workspaceKey: string, text: string): Promise<boolean> {
  return sendWorkspaceSetupChat(workspaceKey, { kind: 'start-skills', text }).then(
    (result) => result.ok || result.refusal.reason === 'manual-delivery'
  )
}

/**
 * The Skills & subagents chat's tools under the transcript (3.6b): the skill plan's problems with Ask … to fix, one
 * hint line, and Orca's composer before a session surface exists. No prompt chips: the list on the right is the answer.
 */
export function SkillsChatTools({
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
  const [fixing, setFixing] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const read = view.drafts['skill-plan']
  const launchRead = read && view.chat && read.pin.launchId === view.chat.launchId ? read : null
  const working = view.phase === 'working' || view.phase === 'starting'
  const send = (text: string): Promise<boolean> => {
    setSending(true)
    return sendSkillsChatMessage(workspaceKey, text).finally(() => setSending(false))
  }
  return (
    <div className="flex flex-col gap-2" data-setup-skills-chat>
      {launchRead && launchRead.status !== 'valid' ? (
        <SetupChatDraftState
          stepId="skills"
          read={launchRead}
          ready={false}
          reviewed={false}
          agentLabel={agentLabel}
          busy={fixing ? 'fix' : retrying ? 'retry' : null}
          onReview={() => undefined}
          onFix={() => {
            setFixing(true)
            void sendWorkspaceSetupChat(workspaceKey, { kind: 'fix', draft: 'skill-plan' }).finally(
              () => setFixing(false)
            )
          }}
          onRetry={() => {
            setRetrying(true)
            void readWorkspaceSetupDrafts(workspaceKey)
              .catch(() => null)
              .finally(() => setRetrying(false))
          }}
        />
      ) : null}
      <p className="text-xs text-muted-foreground" data-setup-skills-hint>
        {t(
          'workflow.setup.skills.chatHint',
          'Tell {{agent}} what to add or change, for example a skill it missed or a different type. The list on the right updates.',
          { agent: agentLabel }
        )}
      </p>
      {composer ? (
        <SetupChatComposer
          workspaceKey={workspaceKey}
          session={session}
          agent={agent}
          purpose="skills"
          busy={sending || working}
          onSend={send}
        />
      ) : null}
    </div>
  )
}
