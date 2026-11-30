import { WORKSPACE_SETUP_DRAFT_FILES } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { callWorkspaceSetupHostOp, type WorkspaceSetupRoot } from './workspace-setup-root'

/**
 * D5: removes this session's agent drafts (the fixed names plus any it recorded) and `.workspace/setup/` only if it
 * is then empty. Returns what stayed on disk, for the member to see; never deletes anything else.
 */
export async function removeSessionSetupDrafts(
  root: WorkspaceSetupRoot,
  session: Pick<WorkspaceSetupSession, 'draftFiles' | 'rootPath'>
): Promise<{ leftover: boolean }> {
  const files = [...new Set([...WORKSPACE_SETUP_DRAFT_FILES, ...session.draftFiles])]
  const result = await callWorkspaceSetupHostOp(
    root,
    { op: 'remove-setup-drafts', files },
    session.rootPath
  )
  return { leftover: result.leftover }
}
