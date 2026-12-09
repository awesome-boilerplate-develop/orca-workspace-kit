// Stored shapes of the Skills & subagents step (3.6b) inside a setup session.
import { z } from 'zod'
import { SkillWorkSchema } from './workspace-setup-skills-types'

export function skillsApplyOpSchema(path: z.ZodType<string>) {
  return z.object({
    type: z.literal('skills'),
    repos: z.array(path).max(256),
    items: z.array(SkillWorkSchema).max(1000)
  })
}

export function skillsDraftSchema() {
  return z
    .object({
      skipped: z.boolean(),
      decisions: z
        .array(
          z.object({
            kind: z.enum(['skill', 'agent']),
            name: z.string().max(200),
            // `duplicate` was a type of earlier drafts: it reads as shared, keeping its `from` repo.
            type: z.preprocess(
              (value) => (value === 'duplicate' ? 'shared' : value),
              z.enum(['shared', 'repo-specific', 'installed'])
            ),
            repos: z.array(z.string().max(512)).max(256),
            from: z.string().max(512).optional(),
            memberEdited: z.boolean().optional(),
            why: z.string().max(400).optional()
          })
        )
        .max(500),
      prefixes: z.record(z.string().max(512), z.string().max(32)),
      prefixesSetByMember: z.array(z.string().max(512)).max(256).optional()
    })
    .optional()
    .catch(undefined)
}

export function skillItemResultsSchema() {
  return z
    .array(
      z.object({
        key: z.string().max(1024),
        status: z.enum(['written', 'unchanged', 'pending', 'skipped']),
        reason: z.string().max(1000).optional()
      })
    )
    .max(1000)
    .optional()
    .catch(undefined)
}
