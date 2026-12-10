import { z } from 'zod'
import { workSourceSchemas } from './workspace-setup-work-source-schema'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import type { WorkspaceSetupSession, WorkspaceSetupSessions } from './workspace-setup-session'
import { MAX_PENDING_CHAT_MESSAGES, MAX_SETUP_CHAT_MESSAGE_CHARS } from './workspace-setup-session'
import { sanitizeWorkspaceSetupDraft } from './workspace-setup-draft'
import {
  skillItemResultsSchema,
  skillsApplyOpSchema,
  skillsDraftSchema
} from './workspace-setup-skills-schema'
import { rulesDraftSchema } from './workspace-setup-rules-schema'
import {
  WorkspaceFileEditSchema,
  WorkspaceSetupWriteExpectationSchema
} from './workspace-setup-host-ops'
import { withDerivedMemberEdits } from './workspace-setup-member-edits'
import { setupChatSessionFields } from './workspace-setup-chat-session-schema'
import { scanReportSchema } from './workspace-setup-scan-report-schema'
import { SETUP_DRAFT_FILE_NAMES } from './workspace-setup-chat-drafts'
import { repoEditFieldsSchema } from './workspace-setup-repo-edit-fields-schema'
import { createNonSecureContextUuid } from '../identifiers/non-secure-context-uuid'

function applyOpSchema() {
  const path = z.string().min(1).max(1024)
  return z.discriminatedUnion('type', [
    z.object({
      type: z.literal('clone'),
      path,
      url: z.string().max(2048),
      branch: z.string().max(255).nullable()
    }),
    z.object({ type: z.literal('register-repos'), paths: z.array(path).max(256) }),
    z.object({ type: z.literal('git-init') }),
    z.object({ type: z.literal('create-dir'), path, gitkeep: z.boolean().optional() }),
    z.object({
      type: z.literal('edit-file'),
      path,
      edit: WorkspaceFileEditSchema,
      expect: WorkspaceSetupWriteExpectationSchema.optional()
    }),
    z.object({ type: z.literal('info-exclude'), patterns: z.array(z.string().max(1024)).max(32) }),
    z.object({
      type: z.literal('claude-agents-import'),
      fileName: z.enum(['CLAUDE.md', 'CLAUDE.local.md']),
      identity: z.string().max(256),
      edit: WorkspaceFileEditSchema
    }),
    skillsApplyOpSchema(path),
    z.object({
      type: z.literal('rule-file'),
      file: z.string().max(255),
      when: z.string().max(2000),
      contentSignature: z.string().max(256),
      createOnly: z.boolean().optional(),
      append: z.boolean().optional()
    })
  ])
}

/** A session larger than this is not a setup draft Orca wrote; it is dropped rather than parsed. */
const MAX_SESSION_JSON_CHARS = 512 * 1024

/**
 * Sessions saved before the run rows carried their ops: the draft is kept and an unfinished run becomes Needs
 * attention with no rows (Run again or Close), never a guess at what its rows did.
 */
function migrateLegacySession(workspaceKey: string, raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || !('apply' in raw)) {
    return raw
  }
  const apply = raw.apply
  if (!apply || typeof apply !== 'object' || 'root' in apply) {
    return raw
  }
  const runId = 'runId' in apply && typeof apply.runId === 'string' ? apply.runId : 'legacy'
  const startedAt =
    'startedAt' in apply && typeof apply.startedAt === 'number' ? apply.startedAt : 0
  const done = 'state' in apply && apply.state === 'done'
  const rootPath = 'rootPath' in raw && typeof raw.rootPath === 'string' ? raw.rootPath : ''
  return {
    ...raw,
    apply: done
      ? null
      : {
          runId,
          startedAt,
          background: true,
          state: 'needs-attention',
          root: { repoId: workspaceKey, executionHostId: '', rootPath },
          attention: {
            taskId: null,
            message: 'An earlier setup run did not finish. Review setup and Apply again.'
          },
          tasks: []
        }
  }
}

// Paths and URLs are re-validated by the plan builder, the host allowlist and the writers before any write.
const workspaceSetupSessionSchema = lazyZodSchema(() => {
  const stepIdSchema = z.enum([
    'choose-ai',
    'start',
    'repositories',
    'repository',
    'workspace-git',
    'local-files',
    'rules',
    'skills',
    'docs',
    'work-source',
    'agent-instructions',
    'review-apply'
  ])

  const { workSourceConnectionSchema, workSourceFlowSchema } = workSourceSchemas()

  const relativeOrExternalTeamDocs = z.union([
    z.object({
      repo: z.string(),
      branch: z.string().optional(),
      path: z.string().optional(),
      url: z.string().optional()
    }),
    z.object({ folder: z.string() }),
    z.object({ externalFolder: z.string() })
  ])

  const repoContract = {
    path: z.string(),
    roles: z.array(z.string()),
    clone: z.object({ url: z.string(), branch: z.string().nullable() }).nullable()
  }

  const docTarget = z.union([z.object({ path: z.string() }), z.object({ url: z.string() })])
  const draftSchema = z.object({
    schemaVersion: z.literal(1),
    kind: z.enum(['multi-repo', 'single-repo']),
    agent: z.object({
      agentId: z.string().nullable(),
      useAsWorkspaceDefault: z.boolean(),
      otherDefaultAgent: z.string().optional(),
      recordSetupAgent: z.boolean().optional()
    }),
    language: z
      .object({
        prompt: z.string().max(64).optional().catch(undefined),
        files: z.string().max(64).optional().catch(undefined)
      })
      .optional()
      .catch(undefined),
    roles: z.array(z.string()),
    repos: z.array(
      z.object({
        path: repoContract.path,
        roles: repoContract.roles,
        source: z.enum(['scan', 'chat', 'manual']),
        clone: repoContract.clone,
        branch: z.string().nullable(),
        remoteUrl: z.string().nullable(),
        ignoredByRoot: z.boolean().nullable(),
        included: z.boolean(),
        ...repoEditFieldsSchema(),
        docs: relativeOrExternalTeamDocs.optional(),
        onDisk: z.boolean().optional(),
        fromConfig: z.boolean().optional()
      })
    ),
    pendingCloneUrls: z
      .string()
      .max(64 * 1024)
      .default(''),
    workspaceGit: z.object({
      rootHasGit: z.boolean().nullable(),
      hasRemote: z.boolean().nullable()
    }),
    rules: rulesDraftSchema(),
    docs: z.object({
      team: relativeOrExternalTeamDocs.nullable(),
      teamSource: z.enum(['workspace-repo', 'clone-url', 'local-folder']).nullable(),
      teamChosenByMember: z.boolean().optional(),
      teamFromConfig: z.boolean().optional(),
      knownTeamDocs: z.array(z.string().max(4096)).max(64).optional().catch(undefined),
      links: z.array(
        z.union([
          z.object({ line: z.string(), target: docTarget.nullable() }),
          z.object({ target: docTarget, description: z.string() })
        ])
      )
    }),
    agentInstructions: z.object({
      claudeCheck: z
        .union([
          z.object({ status: z.literal('none') }),
          z.object({ status: z.literal('imports-agents-md') }),
          z.object({
            status: z.literal('needs-import'),
            target: z.enum(['CLAUDE.md', 'CLAUDE.local.md'])
          }),
          z.object({ status: z.literal('parent-only') })
        ])
        .nullable(),
      addAgentsImport: z.boolean(),
      importChosenByMember: z.boolean().optional(),
      claudeVersion: z.string().nullable()
    }),
    skills: skillsDraftSchema(),
    workSource: workSourceConnectionSchema.nullable(),
    workSourceFlow: workSourceFlowSchema.nullable().optional().catch(undefined)
  })
  return z.object({
    schemaVersion: z.literal(1),
    rootPath: z.string().min(1),
    mode: z.enum(['guided', 'settings']),
    draft: draftSchema,
    wizard: z.object({
      stepId: stepIdSchema,
      reachedStepIds: z.array(stepIdSchema),
      skippedStepIds: z.array(stepIdSchema),
      railCollapsed: z.boolean().optional().catch(undefined)
    }),
    apply: z
      .object({
        runId: z.string().max(128),
        startedAt: z.number(),
        background: z.boolean(),
        state: z.enum(['running', 'needs-attention', 'done']),
        root: z.object({ repoId: z.string(), executionHostId: z.string(), rootPath: z.string() }),
        attention: z.object({ taskId: z.string().nullable(), message: z.string() }).nullable(),
        consumedDrafts: z
          .array(
            z.object({
              name: z.enum(SETUP_DRAFT_FILE_NAMES),
              signature: z.string().max(256)
            })
          )
          .max(8)
          .optional()
          .catch(undefined),
        tasks: z.array(
          z.object({
            id: z.string(),
            kind: z.enum(['clone', 'run', 'create', 'modify', 'delete', 'register']),
            label: z.string(),
            target: z.string(),
            // Fully validated: a corrupted row is dropped with its session, never run.
            op: applyOpSchema(),
            skippable: z.boolean(),
            needs: z.array(z.string().max(512)).max(256).optional(),
            status: z.enum(['pending', 'running', 'done', 'failed', 'skipped']),
            changed: z.boolean().optional(),
            itemResults: skillItemResultsSchema(),
            error: z.string().nullable()
          })
        )
      })
      .nullable(),
    // Absent in sessions saved before the review fixes: those were conclusive.
    detection: z
      .object({
        status: z.enum(['conclusive', 'inconclusive']),
        message: z.string().max(2000).nullable(),
        report: scanReportSchema().nullable().optional().catch(null),
        capKept: z.boolean().optional()
      })
      .default({ status: 'conclusive', message: null }),
    // Older sessions carry no id; one is minted so their continuations can still be fenced.
    setupId: z.string().min(1).max(128).default(createNonSecureContextUuid),
    ...setupChatSessionFields(relativeOrExternalTeamDocs, repoContract),
    settingsBaseline: z
      .object({
        instructionsSignature: z.string().max(256),
        ruleSignatures: z.record(z.string().max(255), z.string().max(256)).optional(),
        touchedFiles: z.array(z.string().max(255)).max(1000).optional(),
        draft: draftSchema
      })
      .nullable()
      .optional(),
    handover: z.object({ draft: draftSchema }).nullable().optional(),
    pendingChatMessages: z
      .array(z.string().max(MAX_SETUP_CHAT_MESSAGE_CHARS))
      .max(MAX_PENDING_CHAT_MESSAGES)
      .optional(),
    // Malformed send records are dropped, never the session.
    pendingChatSend: z
      .object({
        batchKey: z.string().max(MAX_SETUP_CHAT_MESSAGE_CHARS * (MAX_PENDING_CHAT_MESSAGES + 1)),
        batchId: z.string().max(64),
        state: z.enum(['sending', 'unconfirmed', 'failed', 'manual'])
      })
      .nullable()
      .optional()
      .catch(null),
    repositoriesDescribeClaimed: z.boolean().optional().catch(undefined),
    updatedAt: z.number()
  })
})

/** Drops malformed sessions (a newer or corrupted profile) instead of failing the whole UI state. */
export function normalizeWorkspaceSetupSessions(value: unknown): WorkspaceSetupSessions {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }
  const result: WorkspaceSetupSessions = {}
  for (const [workspaceKey, session] of Object.entries(value)) {
    if (JSON.stringify(session ?? null).length > MAX_SESSION_JSON_CHARS) {
      continue
    }
    const parsed = workspaceSetupSessionSchema.safeParse(
      migrateLegacySession(workspaceKey, session)
    )
    if (workspaceKey && parsed.success) {
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the schema mirrors WorkspaceSetupSession field for field (op kinds checked; the host re-validates each op).
      const session = parsed.data as WorkspaceSetupSession
      const draft = withDerivedMemberEdits(session.draft, session.mode)
      result[workspaceKey] = { ...session, draft: sanitizeWorkspaceSetupDraft(draft) }
    }
  }
  return result
}
