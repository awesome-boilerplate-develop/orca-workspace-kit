import { z } from 'zod'
import {
  REPO_STACK_MAX_CHARS,
  REPO_WHAT_MAX_CHARS
} from '../workspace-kit/workspace-instructions-config'

/** The member-edit markers and the H3 facts of one draft repo row, as saved in a session. */
export function repoEditFieldsSchema() {
  return {
    memberEdits: z.array(z.enum(['included', 'roles', 'path', 'clone', 'docs', 'what'])).optional(),
    what: z.string().max(REPO_WHAT_MAX_CHARS).optional().catch(undefined),
    whatFrom: z.literal('chat').optional().catch(undefined),
    lastCommitAt: z.number().nullable().optional().catch(undefined),
    stack: z.string().max(REPO_STACK_MAX_CHARS).optional().catch(undefined),
    detectedStack: z.string().max(REPO_STACK_MAX_CHARS).optional().catch(undefined),
    hasAgentsMd: z.boolean().optional().catch(undefined)
  }
}
