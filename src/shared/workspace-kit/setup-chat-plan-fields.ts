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

/** One trimmed, non-empty line of at most `max` characters. */
export function planLine(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max)
    .superRefine((value, ctx) => {
      const found = LINE_BREAKER.exec(value)?.[0]
      if (found !== undefined) {
        const code = found.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')
        ctx.addIssue({ code: 'custom', message: `must be one line; remove U+${code}` })
      }
    })
}

export function planId() {
  return z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, 'ids are 1-40 lowercase letters, digits or -')
}
