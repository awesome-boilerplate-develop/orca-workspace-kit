import { z } from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import {
  externalFolderPathError,
  workspaceCloneUrlError,
  workspaceRelativePathError,
  workspaceUrlError
} from './workspace-relative-path'

export const WORKSPACE_INSTRUCTIONS_SCHEMA_VERSION = 1

/** `.` names the root itself: the single repo of a single-repo workspace. */
export const WORKSPACE_ROOT_REPO_PATH = '.'

function checked(check: (value: string) => string | null) {
  return z.string().superRefine((value, ctx) => {
    const error = check(value)
    if (error) {
      ctx.addIssue({ code: 'custom', message: `${error}: ${value}` })
    }
  })
}

// A hand-emptied `repos:` or `docs:` is YAML null; read it as the empty default, not as an error.
function emptyAsDefault<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => value ?? undefined, schema)
}

export const workspaceInstructionsConfigSchema = lazyZodSchema(() => {
  const relativePath = checked(workspaceRelativePathError)
  const repoPath = checked((value) =>
    value === WORKSPACE_ROOT_REPO_PATH ? null : workspaceRelativePathError(value)
  )
  const url = checked(workspaceUrlError)
  const teamDocs = z.union([
    z.object({
      repo: repoPath,
      branch: z.string().optional(),
      path: relativePath.optional(),
      url: checked(workspaceCloneUrlError).optional()
    }),
    z.object({ folder: relativePath }),
    z.object({ externalFolder: checked(externalFolderPathError) })
  ])
  const workSource = z.object({
    provider: z.string(),
    hosting: z.string().optional(),
    url: url.optional(),
    project: z.string().optional(),
    team: z.string().optional(),
    board: z.string().optional(),
    access: z.literal('read-only').default('read-only')
  })
  const repo = z.object({ path: repoPath, roles: emptyAsDefault(z.array(z.string()).default([])) })
  return z
    .object({
      schemaVersion: z.literal(WORKSPACE_INSTRUCTIONS_SCHEMA_VERSION),
      kind: z.enum(['multi-repo', 'single-repo']),
      docs: emptyAsDefault(
        z.object({ team: teamDocs.nullable().default(null) }).default({ team: null })
      ),
      workSource: workSource.nullable().default(null),
      defaultAgent: z.string().default('inherit'),
      // The AI chosen in Project Setup (3.1/3.11), kept even when `defaultAgent` inherits Orca's default.
      setupAgent: z.string().optional(),
      roles: emptyAsDefault(z.array(z.string()).default([])),
      repos: emptyAsDefault(z.array(repo).default([]))
    })
    .superRefine((config, ctx) => {
      const paths = config.repos.map((entry) => entry.path)
      const duplicate = paths.find((path, index) => paths.indexOf(path) !== index)
      if (duplicate !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['repos'],
          message: `duplicate repo path: ${duplicate}`
        })
      }
      const rootOnly = paths.length === 1 && paths[0] === WORKSPACE_ROOT_REPO_PATH
      if (config.kind === 'single-repo' && !rootOnly) {
        ctx.addIssue({
          code: 'custom',
          path: ['repos'],
          message: 'a single-repo workspace has exactly one repo, the root "."'
        })
      }
      if (config.kind === 'multi-repo' && paths.includes(WORKSPACE_ROOT_REPO_PATH)) {
        ctx.addIssue({
          code: 'custom',
          path: ['repos'],
          message: 'a multi-repo workspace lists its repos by folder, not "."'
        })
      }
    })
})

export type WorkspaceInstructionsConfig = z.infer<typeof workspaceInstructionsConfigSchema>
export type WorkspaceTeamDocs = NonNullable<WorkspaceInstructionsConfig['docs']['team']>

/** Top-level key order for files Orca creates; existing files keep their own order. */
export const WORKSPACE_INSTRUCTIONS_KEY_ORDER = [
  'schemaVersion',
  'kind',
  'docs',
  'workSource',
  'defaultAgent',
  'setupAgent',
  'roles',
  'repos'
] as const satisfies readonly (keyof WorkspaceInstructionsConfig)[]

export type WorkspaceConfigValidation =
  | { ok: true; config: WorkspaceInstructionsConfig }
  | { ok: false; error: 'unsupported-schema-version' | 'invalid-config'; detail: string }

export function validateWorkspaceInstructionsConfig(value: unknown): WorkspaceConfigValidation {
  const version =
    value !== null && typeof value === 'object' && 'schemaVersion' in value
      ? value.schemaVersion
      : undefined
  if (version !== WORKSPACE_INSTRUCTIONS_SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'unsupported-schema-version',
      detail: `schemaVersion ${String(version)} is not ${WORKSPACE_INSTRUCTIONS_SCHEMA_VERSION}`
    }
  }
  const parsed = workspaceInstructionsConfigSchema.safeParse(value)
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ')
    return { ok: false, error: 'invalid-config', detail }
  }
  return { ok: true, config: parsed.data }
}
