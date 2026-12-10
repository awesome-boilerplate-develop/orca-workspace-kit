// The one automatic "describe the repositories" message per workspace (3.3), claimed in the session before it is sent.
import { setupChatMemberCopy } from '../../../../../../shared/workspace-kit/setup-chat-member-copy'
import { selectWorkspaceSetupSession } from '../engine/workspace-setup-root'
import { workspaceSetupResolvedLanguage } from '../sections/workspace-setup-language'
import { sendRepositoriesChatMessage } from './workspace-setup-repositories-chat'
import { patchWorkspaceSetupSession } from './workspace-setup-session-patch'

/** Claims and sends; a claim already in the session (any earlier mount, Back, Stop or launch) sends nothing. */
export async function autoDescribeRepositories(workspaceKey: string, live: boolean): Promise<void> {
  const session = selectWorkspaceSetupSession(workspaceKey)
  if (!session) {
    return
  }
  const claimed = patchWorkspaceSetupSession(workspaceKey, session.setupId, (current) =>
    current.repositoriesDescribeClaimed ? null : { repositoriesDescribeClaimed: true }
  )
  if (!claimed) {
    return
  }
  await sendRepositoriesChatMessage(
    workspaceKey,
    setupChatMemberCopy(
      workspaceSetupResolvedLanguage(session.draft).prompt,
      'describeRepositories'
    ),
    live
  )
}
