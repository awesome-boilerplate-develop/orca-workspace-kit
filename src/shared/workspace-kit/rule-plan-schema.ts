// `.workspace/setup/rule-plan.json` v1: the setup agent's rule decisions and questions for the Rules step (spec 3.5, 3.12).
import { z } from 'zod'
import {
  createPlanQuestionSchema,
  duplicateIdIssues,
  PLAN_MAX_QUESTIONS,
  planId,
  planLine,
  planSchemaVersion
} from './setup-chat-plan-fields'
import { checkedString } from './workspace-instructions-config'
import { foldWorkspacePath, ruleFileError } from './workspace-repo-folder'
import { ruleTextProblem, ruleWhenProblem } from './workspace-rule-text-check'

export const RULE_PLAN_KIND = 'rule-plan'
const RULE_PLAN_DECISIONS = [
  'keep-in-agents-md',
  'always',
  'rule-file',
  'doc-link',
  'merge-into-skill'
] as const

export type RulePlanDecision = (typeof RULE_PLAN_DECISIONS)[number]

export function createRulePlanSchema() {
  const item = z
    .object({
      id: planId(),
      text: planLine(400),
      origin: z.enum(['agents-md', 'chat', 'suggested']),
      sourceLine: z.number().int().positive().optional().describe('Line in AGENTS.md.'),
      decision: z
        .enum(RULE_PLAN_DECISIONS)
        .describe(
          'keep-in-agents-md (multi-repo safety rule) or always (single-repo safety rule), rule-file, doc-link, merge-into-skill.'
        ),
      ruleFile: checkedString(ruleFileError, 80)
        .optional()
        .describe('File name in .workspace/rules/, e.g. code-conventions.md; only for rule-file.'),
      when: planLine(200)
        .optional()
        .describe('When an agent opens the rule file; only for rule-file.'),
      why: planLine(240),
      source: planLine(260)
        .optional()
        .describe(
          'Root-relative path of the team doc a suggested item was drawn from, e.g. api/docs/database.md.'
        )
    })
    .strict()
    .superRefine((value, ctx) => {
      const problem = ruleTextProblem(value.text)
      if (problem !== null) {
        ctx.addIssue({ code: 'custom', path: ['text'], message: `item ${value.id}: ${problem}` })
      }
      const whenProblem = value.when === undefined ? null : ruleWhenProblem(value.when)
      if (whenProblem !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['when'],
          message: `item ${value.id}: ${whenProblem}`
        })
      }
      if (value.decision === 'rule-file') {
        if (value.ruleFile === undefined) {
          ctx.addIssue({ code: 'custom', path: ['ruleFile'], message: 'rule-file needs ruleFile' })
        }
        if (value.when === undefined) {
          ctx.addIssue({ code: 'custom', path: ['when'], message: 'rule-file needs when' })
        }
        return
      }
      for (const key of ['ruleFile', 'when'] as const) {
        if (value[key] !== undefined) {
          ctx.addIssue({ code: 'custom', path: [key], message: `${key} is only for rule-file` })
        }
      }
    })

  const question = createPlanQuestionSchema()

  return z
    .object({
      schemaVersion: planSchemaVersion(),
      kind: z.literal(RULE_PLAN_KIND),
      items: z.array(item).max(100),
      questions: z.array(question).max(PLAN_MAX_QUESTIONS).optional()
    })
    .strict()
    .superRefine((plan, ctx) => {
      duplicateIdIssues(
        plan.items.map((entry) => entry.id),
        (index) => ['items', index, 'id'],
        ctx
      )
      duplicateIdIssues(
        (plan.questions ?? []).map((entry) => entry.id),
        (index) => ['questions', index, 'id'],
        ctx
      )
      // A rule file has one `when` line; two items giving it different ones would lose one.
      const whenByFile = new Map<string, string>()
      plan.items.forEach((entry, index) => {
        if (entry.ruleFile === undefined || entry.when === undefined) {
          return
        }
        const file = foldWorkspacePath(entry.ruleFile)
        const when = whenByFile.get(file)
        if (when !== undefined && when !== entry.when) {
          ctx.addIssue({
            code: 'custom',
            path: ['items', index, 'when'],
            message: `${entry.ruleFile} already has a different when line; use the same one`
          })
        }
        whenByFile.set(file, when ?? entry.when)
      })
    })
}

export type RulePlan = z.infer<ReturnType<typeof createRulePlanSchema>>

/** The JSON Schema Orca puts in the rules prompt. */
export function rulePlanJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(createRulePlanSchema(), { io: 'input' })
}
