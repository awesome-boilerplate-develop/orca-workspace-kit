import { z } from 'zod'

export function scanReportSchema() {
  return z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('failed'),
      code: z.string().max(64).nullable(),
      raw: z.string().max(2000)
    }),
    z.object({
      kind: z.literal('partial'),
      unreadable: z.array(z.string().max(512)).max(10),
      unreadableCount: z.number().int().min(0),
      timeoutSeconds: z.number().nullable(),
      depthLimit: z.number().nullable(),
      raw: z.string().max(2000).nullable()
    }),
    z.object({ kind: z.literal('too-many'), cap: z.number().int().min(1) })
  ])
}
