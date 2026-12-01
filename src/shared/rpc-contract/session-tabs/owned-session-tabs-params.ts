import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

/** The window names the sessions it owns (Project Setup's agent) before main can publish them. */
export const DeclareOwnedSessionTabs = lazyZodSchema(() =>
  z.object({
    sessionIds: z.array(z.string().min(1).max(256)).max(64).default([]),
    terminalTabIds: z.array(z.string().min(1).max(256)).max(64).default([])
  })
)
