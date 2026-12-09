// `orca workspace-setup check`: the setup agent's offline self-check of its draft file (spec 3.12). No runtime call,
// so it runs inside a Codex sandbox and on hosts with remote CLI control off.
import type { SetupChatPlanFile } from '../../shared/workspace-kit/setup-chat-plan-file'
import { createSetupChatPlanFileSchema } from '../../shared/workspace-kit/setup-chat-plan-file'
import { resolveCallerFilePath } from '../arguments/caller-file-path'
import { getOptionalStringFlag } from '../arguments/flags'
import { checkJsonCardFile } from '../arguments/json-card-file'
import type { CommandHandler } from '../dispatch/dispatch'
import { RuntimeClientError } from '../runtime/connection/types'
import { parseWorkspaceRoleList } from '../../shared/workspace-kit/workspace-role-id'
import { SETUP_DRAFT_MAX_BYTES } from '../../shared/workflow/workspace-setup-chat-drafts'

function planSummary(file: SetupChatPlanFile): string {
  if (file.kind === 'setup-plan') {
    const repos = file.repos.length
    const repoDocs = file.repos.filter((repo) => repo.teamDocs).length
    return `setup-plan, ${repos} repo${repos === 1 ? '' : 's'}${file.teamDocs ? `, team knowledge: ${file.teamDocs.source}` : ''}${repoDocs > 0 ? `, ${repoDocs} repo knowledge` : ''}`
  }
  const questions = file.questions?.length ?? 0
  if (file.kind === 'skill-plan') {
    const repeated = file.repeatedRules?.length ?? 0
    return `skill-plan, ${file.items.length} item${file.items.length === 1 ? '' : 's'}, ${questions} question${questions === 1 ? '' : 's'}${repeated > 0 ? `, ${repeated} repeated rule${repeated === 1 ? '' : 's'}` : ''}`
  }
  return `rule-plan, ${file.items.length} item${file.items.length === 1 ? '' : 's'}, ${questions} question${questions === 1 ? '' : 's'}`
}

export const WORKSPACE_SETUP_HANDLERS: Record<string, CommandHandler> = {
  'workspace-setup check': async ({ flags, cwd, json }) => {
    const file = getOptionalStringFlag(flags, 'file')
    if (!file) {
      throw new RuntimeClientError(
        'invalid_argument',
        'Name the draft file: orca workspace-setup check <file>'
      )
    }
    const rolesFlag = getOptionalStringFlag(flags, 'roles')
    const parsedRoles = rolesFlag === undefined ? null : parseWorkspaceRoleList(rolesFlag)
    if (parsedRoles && !parsedRoles.ok) {
      throw new RuntimeClientError(
        'invalid_argument',
        parsedRoles.invalid === null
          ? '--roles needs at least one role id'
          : `--roles: "${parsedRoles.invalid}" is not a role id (letters, digits and -)`
      )
    }
    const roles = parsedRoles?.ok ? parsedRoles.roles : undefined
    const { result, problems } = await checkJsonCardFile(
      resolveCallerFilePath(file, cwd),
      createSetupChatPlanFileSchema(roles),
      file,
      SETUP_DRAFT_MAX_BYTES
    )
    if (!result.ok) {
      throw new RuntimeClientError('invalid_argument', problems.join('\n'), {
        issues: result.issues,
        nextSteps: [`Fix the listed fields, then run the check on ${file} again.`]
      })
    }
    const summary = planSummary(result.value)
    if (json) {
      console.log(
        JSON.stringify({ ok: true, result: { file, kind: result.value.kind, summary } }, null, 2)
      )
      return
    }
    console.log(`${file}: ok (${summary})`)
  }
}
