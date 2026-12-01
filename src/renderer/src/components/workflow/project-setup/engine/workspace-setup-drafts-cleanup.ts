import { translate } from '@/i18n/i18n'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { callWorkspaceSetupHostOp, type WorkspaceSetupRoot } from './workspace-setup-root'

/**
 * D5: removes the drafts this session's agent wrote (recorded by the draft reader; a file that was there before the
 * first launch never is) and `.workspace/setup/` only if it is then empty. Returns whether other files stayed, for
 * the member to see; never deletes anything else.
 */
export async function removeSessionSetupDrafts(
  root: WorkspaceSetupRoot,
  session: Pick<WorkspaceSetupSession, 'draftFiles' | 'rootPath'>
): Promise<{ leftover: boolean; kept: string[] }> {
  if (session.draftFiles.length === 0) {
    return { leftover: false, kept: [] }
  }
  const result = await callWorkspaceSetupHostOp(
    root,
    { op: 'remove-setup-drafts', files: [...new Set(session.draftFiles)] },
    session.rootPath
  )
  return { leftover: result.leftover, kept: result.kept }
}

/** What the member is told stayed in `.workspace/setup/`: a draft that changed after the agent wrote it, or others. */
export function setupDraftsLeftMessage(result: {
  leftover: boolean
  kept: string[]
}): string | null {
  if (result.kept.length > 0) {
    return translate(
      'workflow.setup.keptDrafts',
      '{{files}} changed after the setup agent last wrote it, so it was kept in .workspace/setup/.',
      { files: result.kept.join(', ') }
    )
  }
  return result.leftover
    ? translate(
        'workflow.setup.cancelLeftover',
        '.workspace/setup/ still holds files setup does not own; they were kept.'
      )
    : null
}
