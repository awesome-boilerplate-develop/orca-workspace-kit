// What each setup chat message says (3.2, 3.5, 3.12): the member's words, answers, the rules prompt or a fix request.
import {
  buildRulePlanPrompt,
  buildSetupChatFixMessage,
  buildTeamDocsRulesRequest
} from '../../../../../../shared/workspace-kit/setup-chat-prompts'
import {
  buildSetupChatAnswersMessage,
  buildSetupPlanAnswersMessage
} from '../../../../../../shared/workspace-kit/setup-chat-answer-messages'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import { readWorkspaceHostPlatform } from '../sections/use-workspace-host-platform'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import {
  liveDraft,
  rulesPromptInput,
  type SetupChatContext,
  type WorkspaceSetupChatMessage
} from './workspace-setup-chat-context'

/** The text one member action sends; a refusal when there is nothing to send (Ask … to fix with no problems). */
export async function setupChatMessageText(
  workspaceKey: string,
  context: SetupChatContext,
  message: WorkspaceSetupChatMessage
): Promise<string | WorkspaceSetupChatRefusal> {
  switch (message.kind) {
    case 'member':
      return message.text
    case 'answers':
      return buildSetupChatAnswersMessage(
        workspaceSetupResolvedLanguage(context.session.draft),
        message.answers,
        message.newRules,
        message.batchId
      )
    case 'plan-answers':
      return buildSetupPlanAnswersMessage(
        message.answers,
        workspaceSetupResolvedLanguage(context.session.draft)
      )
    case 'organize-rules':
      // Into a running chat: the launch's marker, so this prompt folds in the transcript too.
      return buildRulePlanPrompt({
        ...(await rulesPromptInput(context, message.chatRules ?? [])),
        ...(context.session.chat?.promptNonce
          ? { promptNonce: context.session.chat.promptNonce }
          : {})
      })
    case 'team-docs-rules':
      return buildTeamDocsRulesRequest(
        {
          ...(await rulesPromptInput(context, [])),
          ...(context.session.chat?.promptNonce
            ? { promptNonce: context.session.chat.promptNonce }
            : {})
        },
        message.memberWords
      )
    case 'fix': {
      const read = liveDraft(workspaceKey, message.draft)
      if (read?.status !== 'invalid' || read.issues.length === 0) {
        return { action: 'send', reason: 'nothing-to-fix' }
      }
      return buildSetupChatFixMessage(message.draft, read.issues, {
        platform: readWorkspaceHostPlatform(context.root),
        roles: context.session.draft.roles,
        language: workspaceSetupResolvedLanguage(context.session.draft)
      })
    }
  }
}
