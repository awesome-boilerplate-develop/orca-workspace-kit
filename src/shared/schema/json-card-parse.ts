import type { z } from 'zod'

/** One problem in a JSON card an agent wrote: the dotted field (`repos.2.url`, `value` for the whole card) and why. */
export type JsonCardIssue = { field: string; message: string }

export type JsonCardParse<T> =
  | { ok: true; value: T }
  | { ok: false; issues: JsonCardIssue[]; notJson: boolean }

/** Where JSON.parse stopped, as numbers only: its message can quote the text, which may hold a pasted secret. */
function syntaxLocation(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  const lineColumn = /line (\d+) column (\d+)/.exec(message)
  if (lineColumn) {
    return ` (line ${lineColumn[1]}, column ${lineColumn[2]})`
  }
  const position = /position (\d+)/.exec(message)
  return position ? ` (at character ${position[1]})` : ''
}

/** Parses and validates a JSON card's text, naming each bad field so the agent can fix it in one pass. */
export function parseJsonCard<T>(text: string, schema: z.ZodType<T>): JsonCardParse<T> {
  let value: unknown
  try {
    // Windows editors and PowerShell 5 write a UTF-8 BOM.
    value = JSON.parse(text.startsWith('﻿') ? text.slice(1) : text)
  } catch (error) {
    return {
      ok: false,
      notJson: true,
      issues: [{ field: 'value', message: `not valid JSON${syntaxLocation(error)}` }]
    }
  }
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { ok: true, value: parsed.data }
  }
  return {
    ok: false,
    notJson: false,
    issues: parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'value',
      message: issue.message
    }))
  }
}
