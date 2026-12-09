// The setup chat's part of a saved setup session (Step 6C): the agent's claimed drafts and its chat record.
import { z } from 'zod'
import { SETUP_DRAFT_FILE_NAMES } from './workspace-setup-chat-drafts'
import { MAX_SETUP_CHAT_MESSAGE_CHARS } from './workspace-setup-session'

type RepoContract = { roles: z.ZodType; clone: z.ZodType; path: z.ZodType }

/** Notes reuse the draft's own repo contracts, so any plan the merge accepted also saves (6A roles are unbounded). */
function setupPlanNoteSchema(teamDocs: z.ZodType, repo: RepoContract) {
  const path = repo.path
  const from = z.enum(['member', 'config'])
  return z.union([
    z.object({
      reason: z.enum([
        'not-on-disk',
        'remote-differs',
        'already-cloned',
        'team-repo-unknown',
        'team-repo-left-out',
        'team-repo-conflict'
      ]),
      path
    }),
    z.object({
      reason: z.literal('kept-setting'),
      from,
      path,
      patch: z
        .object({
          included: z.boolean().optional(),
          roles: repo.roles.optional(),
          clone: repo.clone.optional(),
          docs: teamDocs.optional()
        })
        .strict()
    }),
    z.object({
      reason: z.literal('kept-team-docs'),
      from,
      team: teamDocs,
      teamSource: z.enum(['workspace-repo', 'clone-url', 'local-folder'])
    })
  ])
}

/** `draftFiles` and `chat` of the session schema; each fails on its own, never taking the draft with it. */
export function setupChatSessionFields(teamDocs: z.ZodType, repoContract: RepoContract) {
  const draftName = z.enum(SETUP_DRAFT_FILE_NAMES)
  const observation = z.discriminatedUnion('status', [
    z.object({ status: z.literal('missing') }),
    z.object({ status: z.literal('unknown') }),
    z.object({ status: z.literal('present'), signature: z.string().max(256) })
  ])
  // Records saved with size and mtime still read: only the content hash is kept.
  const claim = z.object({ name: draftName, signature: z.string().max(256) })
  return {
    // The agent's claimed artifacts. A record that does not read (an older shape) claims nothing: files stay.
    draftFiles: z.array(claim).max(SETUP_DRAFT_FILE_NAMES.length).catch([]),
    // A chat record that does not read is dropped alone, never the draft with it.
    chat: z
      .object({
        agent: z.string().min(1).max(64),
        surface: z.enum(['chat', 'terminal']),
        tabId: z.string().max(256).nullable(),
        launchId: z.string().min(1).max(128),
        launchedAt: z.number(),
        rulesStarted: z.boolean(),
        skillsStarted: z.boolean().optional().catch(undefined),
        baseline: z.object({
          'setup-plan.json': observation.optional(),
          'rule-plan.json': observation.optional(),
          'skill-plan.json': observation.optional()
        }),
        setupPlanNotes: z.array(setupPlanNoteSchema(teamDocs, repoContract)).max(200),
        reviewed: z.object({
          setupPlan: z.string().max(256).nullable(),
          rulePlan: z.string().max(256).nullable(),
          skillPlan: z.string().max(256).nullable().optional().catch(undefined)
        }),
        description: z.string().max(MAX_SETUP_CHAT_MESSAGE_CHARS).optional(),
        promptNonce: z.string().max(64).optional().catch(undefined),
        ownTurn: z.object({ after: z.number().nullable() }).nullable().optional().catch(undefined),
        teamDocsSent: z.string().max(64).optional().catch(undefined)
      })
      .nullable()
      .catch(null)
      .default(null),
    ruleAnswers: chatAnswersSchema(),
    setupAnswers: chatAnswersSchema(),
    skillAnswers: chatAnswersSchema(),
    pendingDescription: z
      .string()
      .max(MAX_SETUP_CHAT_MESSAGE_CHARS)
      .nullable()
      .optional()
      .catch(null),
    pendingRulesMessage: z
      .string()
      .max(MAX_SETUP_CHAT_MESSAGE_CHARS)
      .nullable()
      .optional()
      .catch(null),
    pendingSkillsMessage: z
      .string()
      .max(MAX_SETUP_CHAT_MESSAGE_CHARS)
      .nullable()
      .optional()
      .catch(null),
    pendingLaunchOptions: z
      .object({
        agent: z.string().min(1).max(64),
        options: z.record(z.string().max(64), z.string().max(256))
      })
      .nullable()
      .optional()
      .catch(null)
  }
}

/** A plan's answers and their send state; a malformed record is dropped, never the session. */
function chatAnswersSchema() {
  const ids = z.array(z.string().max(64)).max(64).optional()
  return z
    .object({
      key: z.string().max(512),
      choices: z.record(z.string().max(64), z.string().max(64)),
      others: z.record(z.string().max(64), z.string().max(400)),
      state: z.enum(['draft', 'sending', 'sent', 'unconfirmed', 'manual']),
      delivered: ids,
      batch: ids
    })
    .nullable()
    .optional()
    .catch(null)
}
