import type React from 'react'
import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { setupChatMemberCopy } from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import {
  repositoryPreviewLines,
  undescribedRepositoryCount
} from '../sections/repositories-preview-lines'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import {
  sendRepositoriesChatMessage,
  sendRepositoriesDescribe
} from '../setup-session/workspace-setup-repositories-chat'
import { SetupChatComposer } from './SetupChatComposer'

export function repositoriesChatLive(
  view: Pick<WorkspaceSetupChatView, 'chat' | 'phase'>
): boolean {
  return view.chat !== null && view.phase !== 'gone' && view.phase !== 'failed'
}

/**
 * The Repositories chat's tools under the transcript (3.3): the one chip Suggest descriptions with AI (in the Prompt
 * language, emphasized while a repository has no description), one hint line and, before a session surface exists,
 * Orca's composer, which starts the Start step's chat with the member's first words.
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
  const label = setupChatMemberCopy(
    workspaceSetupResolvedLanguage(session.draft).prompt,
    'describeRepositories'
  )
  const missing = undescribedRepositoryCount(repositoryPreviewLines(session.draft)) > 0
  const describe = (): void => {
    setSending(true)
    void sendRepositoriesDescribe(workspaceKey, label, repositoriesChatLive(view)).finally(() =>
      setSending(false)
    )
  }
  return (
    <div className="flex flex-col gap-2" data-setup-repositories-chat>
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label={t('workflow.setup.rules.promptChips', 'Prompts')}
        data-setup-repositories-chips
      >
        <Button
          type="button"
          size="xs"
          variant="outline"
          className={cn(missing && 'border-ring')}
          disabled={sending || working}
          onClick={describe}
          data-setup-repositories-chip="describeRepositories"
          data-emphasized={missing ? '' : undefined}
        >
          <Sparkles aria-hidden />
          {label}
        </Button>
      </div>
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
