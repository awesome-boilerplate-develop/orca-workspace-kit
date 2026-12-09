// `.workspace/setup/skill-plan.json` v1: the setup agent's proposal for the Skills & subagents step (spec 3.6b, 3.12).
// Aurox's own scan decides what exists; the plan says where each item belongs and why.
import { z } from 'zod'
import {
  createPlanQuestionSchema,
  duplicateIdIssues,
  PLAN_MAX_QUESTIONS,
  planLine,
  planSchemaVersion
} from './setup-chat-plan-fields'
import { skillItemNameError } from './skill-link-paths'
import { checkedString } from './workspace-instructions-config'
import { workspaceRelativePathError } from './workspace-relative-path'

export const SKILL_PLAN_KIND = 'skill-plan'

export const SKILL_ITEM_TYPES = ['shared', 'duplicate', 'repo-specific', 'installed'] as const
export type SkillItemType = (typeof SKILL_ITEM_TYPES)[number]

export function createSkillPlanSchema() {
  const repoFolder = checkedString(workspaceRelativePathError, 260)
  const item = z
    .object({
      kind: z.enum(['skill', 'agent']),
      name: z
        .string()
        .max(200)
        .describe(
          'A skill: its folder name. A subagent: its file name without .md, with the folders under .claude/agents/ (a/b).'
        ),
      type: z
        .enum(SKILL_ITEM_TYPES)
        .describe(
          'shared: the same in several repos, copied to the root. duplicate: same name, different content, copy one. repo-specific: stays in its repo, linked from the root. installed: from a marketplace or plugin, left alone.'
        ),
      from: repoFolder
        .optional()
        .describe('The repository whose version is copied; only for shared and duplicate.'),
      why: planLine(240)
    })
    .strict()
    .superRefine((value, ctx) => {
      const problem = skillItemNameError(value.kind, value.name)
      if (problem !== null) {
        ctx.addIssue({ code: 'custom', path: ['name'], message: `${value.name}: ${problem}` })
      }
      const copies = value.type === 'shared' || value.type === 'duplicate'
      if (copies && value.from === undefined) {
        ctx.addIssue({ code: 'custom', path: ['from'], message: `${value.type} needs from` })
      }
      if (!copies && value.from !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['from'],
          message: 'from is only for shared and duplicate'
        })
      }
    })

  const repeatedRule = z
    .object({
      text: planLine(400),
      repos: z.array(repoFolder).min(2).max(20)
    })
    .strict()

  return z
    .object({
      schemaVersion: planSchemaVersion(),
      kind: z.literal(SKILL_PLAN_KIND),
      items: z.array(item).max(500),
      repeatedRules: z
        .array(repeatedRule)
        .max(20)
        .optional()
        .describe(
          'Rules written the same way in the AGENTS.md or CLAUDE.md of two or more repositories.'
        ),
      questions: z.array(createPlanQuestionSchema()).max(PLAN_MAX_QUESTIONS).optional()
    })
    .strict()
    .superRefine((plan, ctx) => {
      duplicateIdIssues(
        plan.items.map((entry) => `${entry.kind}:${entry.name.toLowerCase()}`),
        (index) => ['items', index, 'name'],
        ctx
      )
      duplicateIdIssues(
        (plan.questions ?? []).map((entry) => entry.id),
        (index) => ['questions', index, 'id'],
        ctx
      )
    })
}

export type SkillPlan = z.infer<ReturnType<typeof createSkillPlanSchema>>

/** The JSON Schema Aurox puts in the skills prompt. */
export function skillPlanJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(createSkillPlanSchema(), { io: 'input' })
}
