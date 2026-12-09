// A setup agent's draft file under `.workspace/setup/` (spec 3.12); `kind` says which plan it holds.
import { z } from 'zod'
import { parseJsonCard, type JsonCardParse } from '../schema/json-card-parse'
import { createRulePlanSchema, RULE_PLAN_KIND } from './rule-plan-schema'
import { createSetupPlanSchema, SETUP_PLAN_KIND } from './setup-plan-schema'
import { createSkillPlanSchema, SKILL_PLAN_KIND } from './skill-plan-schema'

export function createSetupChatPlanFileSchema(roles?: readonly string[]) {
  return z.discriminatedUnion(
    'kind',
    [createSetupPlanSchema(roles), createRulePlanSchema(), createSkillPlanSchema()],
    {
      error: (issue) =>
        issue.code === 'invalid_union'
          ? `kind must be "${SETUP_PLAN_KIND}", "${RULE_PLAN_KIND}" or "${SKILL_PLAN_KIND}"`
          : undefined
    }
  )
}

export type SetupChatPlanFile = z.infer<ReturnType<typeof createSetupChatPlanFileSchema>>

/** Orca's re-check of a draft the agent wrote (it may have skipped `orca workspace-setup check`). */
export function parseSetupChatPlanFile(
  text: string,
  roles?: readonly string[]
): JsonCardParse<SetupChatPlanFile> {
  return parseJsonCard(text, createSetupChatPlanFileSchema(roles))
}
