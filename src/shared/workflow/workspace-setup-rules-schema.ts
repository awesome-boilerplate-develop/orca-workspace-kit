// The stored Rules step of a setup draft (3.5). A field over its limit (an older build, a hand edit) is cut to it,
// never a reason to drop the whole session.
import { z } from 'zod'
import { MAX_RULE_TEXT_CHARS, MAX_RULE_WHEN_CHARS } from './workspace-setup-draft'
import {
  MAX_READ_ONLY_DISPLAY_CHARS,
  MAX_READ_ONLY_DISPLAY_ROWS
} from './workspace-setup-read-only-rules'

/** A suggestion's source doc path (3.5); only shown, never written. */
const MAX_RULE_SOURCE_CHARS = 260

const clampTo =
  (max: number) =>
  (value: string): string =>
    value.length > max ? value.slice(0, max) : value

export function rulesDraftSchema() {
  return z.object({
    skipped: z.boolean(),
    decisions: z.array(
      z.object({
        id: z.string(),
        title: z.string().transform(clampTo(MAX_RULE_TEXT_CHARS)),
        action: z.enum(['keep', 'always', 'move-to-rules', 'doc-link', 'merge-skill']),
        ruleFile: z.string().transform(clampTo(255)).nullable(),
        when: z.string().transform(clampTo(MAX_RULE_WHEN_CHARS)).optional(),
        memberEdits: z
          .array(z.enum(['title', 'action', 'ruleFile', 'when', 'included', 'removed']))
          .optional(),
        sourceLine: z.number().int().positive().optional(),
        origin: z.enum(['agents-md', 'chat', 'suggested']).optional(),
        included: z.boolean().optional(),
        planIds: z.array(z.string().max(128)).max(16).optional().catch(undefined),
        aliases: z
          .array(z.string().transform(clampTo(MAX_RULE_TEXT_CHARS)))
          .max(16)
          .optional()
          .catch(undefined),
        removed: z.boolean().optional(),
        source: z.string().transform(clampTo(MAX_RULE_SOURCE_CHARS)).optional().catch(undefined),
        saved: z
          .object({
            place: z.enum(['always', 'docs', 'rule']),
            file: z.string().max(255).optional(),
            line: z.string().max(4000),
            nth: z.number().int().min(0),
            start: z.number().int().min(0),
            end: z.number().int().min(0)
          })
          .optional()
      })
    ),
    files: z
      .array(
        z.object({
          file: z.string().max(255),
          when: z.string().transform(clampTo(2000)),
          content: z.string().max(256 * 1024),
          intent: z.enum(['create', 'update']).optional(),
          addLines: z.boolean().optional()
        })
      )
      .max(64),
    // Never cut: a saved line that does not fit makes the pane read-only instead (savedWorkspaceDraft).
    alwaysLines: z.array(z.string()).optional(),
    savedReadOnly: z.boolean().optional(),
    savedReadOnlyRows: z
      .array(
        z.object({
          place: z.enum(['always', 'rule', 'docs']),
          file: z.string().max(255).optional(),
          reason: z.string().max(40).optional(),
          text: z.string().transform(clampTo(MAX_READ_ONLY_DISPLAY_CHARS))
        })
      )
      .max(MAX_READ_ONLY_DISPLAY_ROWS)
      .optional(),
    fileWhen: z.record(z.string(), z.string().transform(clampTo(MAX_RULE_WHEN_CHARS))).optional()
  })
}
