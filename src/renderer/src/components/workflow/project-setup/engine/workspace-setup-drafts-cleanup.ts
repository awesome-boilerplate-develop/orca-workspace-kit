import { translate } from '@/i18n/i18n'
import type { SetupDraftClaim } from '../../../../../../shared/workflow/workspace-setup-chat-drafts'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { callWorkspaceSetupHostOp, type WorkspaceSetupRoot } from './workspace-setup-root'

type DraftsCleanupResult = { leftover: boolean; kept: string[]; unused: string[] }

const sameClaim = (a: SetupDraftClaim, b: SetupDraftClaim): boolean =>
  a.name === b.name && a.signature === b.signature

/**
 * The agent drafts a run uses, captured when it starts: the plans the draft merged, or every rule plan when Rules
 * is skipped (declined). A plan the agent writes after this is never in it, so cleanup never takes it as used.
 */
export function consumedSetupDrafts(
  session: Pick<WorkspaceSetupSession, 'draftFiles' | 'chat' | 'draft'>
): SetupDraftClaim[] {
  const reviewed = session.chat?.reviewed
  return session.draftFiles.filter((claim) =>
    claim.name === 'rule-plan.json'
      ? session.draft.rules.skipped || claim.signature === reviewed?.rulePlan
      : claim.signature === reviewed?.setupPlan
  )
}

/**
 * D5: removes the drafts this session's agent wrote (recorded by the draft reader; a file that was there before the
 * first launch never is) and `.workspace/setup/` only if it is then empty. After Apply (`consumed`: the run's
 * captured drafts) only those versions go; any other draft stays and is named in `unused`. Never deletes anything else.
 */
export async function removeSessionSetupDrafts(
  root: WorkspaceSetupRoot,
  session: Pick<WorkspaceSetupSession, 'draftFiles' | 'rootPath'>,
  options: { consumed?: readonly SetupDraftClaim[] } = {}
): Promise<DraftsCleanupResult> {
  const claims = session.draftFiles.filter(
    (claim, index, all) => all.findIndex((other) => sameClaim(other, claim)) === index
  )
  const consumed = options.consumed
  const files = consumed
    ? claims.filter((claim) => consumed.some((used) => sameClaim(used, claim)))
    : claims
  const unused = [
    ...new Set(claims.filter((claim) => !files.includes(claim)).map((claim) => claim.name))
  ]
  if (files.length === 0) {
    return { leftover: unused.length > 0, kept: [], unused }
  }
  const result = await callWorkspaceSetupHostOp(
    root,
    { op: 'remove-setup-drafts', files },
    session.rootPath
  )
  return { leftover: result.leftover, kept: result.kept, unused }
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
