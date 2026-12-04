import { z } from 'zod'
import { WORK_SOURCE_PROVIDERS } from '../workspace-kit/workspace-instructions-config'
import { MAX_WORK_SOURCE_SCOPES } from './workspace-setup-work-source'

/** Built on first use (the session schema is lazy): the saved connection and the step's progress. */
export function workSourceSchemas() {
  const providerSchema = z.enum(WORK_SOURCE_PROVIDERS)
  const scopeSchema = z.object({
    project: z.string().max(300).optional(),
    team: z.string().max(300).optional(),
    board: z.string().max(300).optional()
  })
  const hostingSchema = z.enum(['services', 'server', 'cloud', 'self-hosted'])
  const authSchema = z.enum(['azure-cli', 'pat', 'api-token', 'cli', 'api-key'])
  const workSourceConnectionSchema = z.object({
    provider: providerSchema,
    hosting: hostingSchema.optional(),
    url: z.string().max(2000).optional(),
    account: z.string().max(300).optional(),
    auth: authSchema.optional(),
    access: z.literal('read-only'),
    scopes: z.array(scopeSchema).max(MAX_WORK_SOURCE_SCOPES).default([])
  })
  const workSourceFlowSchema = z.object({
    mode: z.enum(['connect', 'skip']),
    provider: providerSchema.nullable(),
    stage: z.enum(['account', 'scope', 'ready']),
    account: z
      .object({
        id: z.string().max(2000),
        label: z.string().max(300),
        url: z.string().max(2000).optional(),
        account: z.string().max(300).optional(),
        hosting: hostingSchema.optional(),
        auth: authSchema.optional()
      })
      .nullable(),
    scopes: z.array(scopeSchema).max(MAX_WORK_SOURCE_SCOPES)
  })
  return { workSourceConnectionSchema, workSourceFlowSchema }
}
