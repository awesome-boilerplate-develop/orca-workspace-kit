import { buildRepositoriesDescribePrompt } from '../../../../../../shared/workspace-kit/setup-chat-describe-prompt'
import { describePromptInput, type SetupChatContext } from './workspace-setup-chat-context'

/** The describe prompt that starts a chat the member's chip press found none of (3.3). */
export function describeLaunchPrompt(
  context: SetupChatContext,
  label: string,
  visibilities: Record<string, 'public' | 'private' | null>,
  promptNonce: string
): string {
  return buildRepositoriesDescribePrompt({
    ...describePromptInput(context, label, visibilities),
    promptNonce
  })
}
