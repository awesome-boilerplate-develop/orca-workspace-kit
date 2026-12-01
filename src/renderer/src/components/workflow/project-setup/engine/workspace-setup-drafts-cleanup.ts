import { translate } from '@/i18n/i18n'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { callWorkspaceSetupHostOp, type WorkspaceSetupRoot } from './workspace-setup-root'

type DraftsCleanupResult = { leftover: boolean; kept: string[]; unused: string[] }

/**
 * After Apply, a plan Setup never took (not merged, or rewritten since) is the agent's unused work: it stays. A rule
 * plan the member skipped Rules for is declined, so it goes.
 */
function unusedSetupDrafts(
  session: Pick<WorkspaceSetupSession, 'draftFiles' | 'chat' | 'draft'>
): Set<string> {
  const reviewed = session.chat?.reviewed
  return new Set(
    session.draftFiles.flatMap((claim) => {
      const used =
        claim.name === 'rule-plan.json'
          ? session.draft.rules.skipped || claim.signature === reviewed?.rulePlan
          : claim.signature === reviewed?.setupPlan
      return used ? [] : [claim.name]
    })
  )
}

/**
 * D5: removes the drafts this session's agent wrote (recorded by the draft reader; a file that was there before the
 * first launch never is) and `.workspace/setup/` only if it is then empty. `afterApply` keeps the plans Setup never
 * used (`unused`). Returns what stayed, for the member to see; never deletes anything else.
 */
export async function removeSessionSetupDrafts(
  root: WorkspaceSetupRoot,
  session: Pick<WorkspaceSetupSession, 'draftFiles' | 'rootPath' | 'chat' | 'draft'>,
  options: { afterApply?: boolean } = {}
): Promise<DraftsCleanupResult> {
  const unused = options.afterApply ? unusedSetupDrafts(session) : new Set<string>()
  const files = [...new Set(session.draftFiles)].filter((claim) => !unused.has(claim.name))
  if (files.length === 0) {
    return { leftover: unused.size > 0, kept: [], unused: [...unused] }
  }
  const result = await callWorkspaceSetupHostOp(
    root,
    { op: 'remove-setup-drafts', files },
    session.rootPath
  )
  return { leftover: result.leftover, kept: result.kept, unused: [...unused] }
}

/** What the member is told stayed in `.workspace/setup/`: a draft that changed after the agent wrote it, or others. */
export function setupDraftsLeftMessage(result: {
  leftover: boolean
  kept: string[]
  unused?: string[]
}): string | null {
  if (result.unused && result.unused.length > 0) {
    return translate(
      'workflow.setup.unusedDrafts',
      '{{files}} was not used by this setup, so it was kept in .workspace/setup/.',
      { files: result.unused.join(', ') }
    )
  }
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
