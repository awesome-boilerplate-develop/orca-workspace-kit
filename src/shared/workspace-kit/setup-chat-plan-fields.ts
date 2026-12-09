// Field rules shared by the setup agent's draft files (`setup-plan`, `rule-plan`; spec 3.12).
import { z } from 'zod'

const SETUP_CHAT_PLAN_SCHEMA_VERSION = 1

export function planSchemaVersion() {
  return z.literal(SETUP_CHAT_PLAN_SCHEMA_VERSION, {
    error: `this Aurox reads schemaVersion ${SETUP_CHAT_PLAN_SCHEMA_VERSION}`
  })
}

// Free text keeps the joiners real words and emoji need (ZWNJ in Persian, ZWJ sequences, soft hyphen); it refuses
// control characters, line breaks and the bidi controls that can make a rule read differently from what it says.
const LINE_BREAKER = /[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u

/** Why `value` is not one line (a line break or control character), or null. */
export function oneLineTextProblem(value: string): string | null {
  const found = LINE_BREAKER.exec(value)?.[0]
  if (found === undefined) {
    return null
  }
  const code = found.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')
  return `must be one line; remove U+${code}`
}

/** One trimmed, non-empty line of at most `max` characters. */
export function planLine(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max)
    .superRefine((value, ctx) => {
      const problem = oneLineTextProblem(value)
      if (problem !== null) {
        ctx.addIssue({ code: 'custom', message: problem })
      }
    })
}

export function planId() {
  return z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, 'ids are 1-40 lowercase letters, digits or -')
}

/** Native chat question cards take at most 4 questions per prompt; the step plans keep the same cap. */
export const PLAN_MAX_QUESTIONS = 4

export function duplicateIdIssues(
  ids: readonly string[],
  path: (index: number) => (string | number)[],
  ctx: z.RefinementCtx
): void {
  const seen = new Set<string>()
  ids.forEach((id, index) => {
    if (seen.has(id)) {
      ctx.addIssue({ code: 'custom', path: path(index), message: `id listed twice: ${id}` })
    }
    seen.add(id)
  })
}

/** A question with bullet options and exactly one recommended answer (rule-plan, skill-plan). */
export function createPlanQuestionSchema() {
  return z
    .object({
      id: planId(),
      text: planLine(240),
      options: z
        .array(
          z
            .object({ id: planId(), label: planLine(80), recommended: z.boolean().optional() })
            .strict()
        )
        .min(2)
        .max(4)
        .describe('Mark exactly one option recommended.'),
      allowOther: z.boolean().optional().describe('Free-text answer allowed; default true.')
    })
    .strict()
    .superRefine((value, ctx) => {
      const recommended = value.options.filter((option) => option.recommended === true).length
      if (recommended !== 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['options'],
          message: `mark exactly one option recommended (found ${recommended})`
        })
      }
      duplicateIdIssues(
        value.options.map((option) => option.id),
        (index) => ['options', index, 'id'],
        ctx
      )
    })
}
