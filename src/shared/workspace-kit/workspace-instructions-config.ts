import { z } from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { oneLineTextProblem } from './setup-chat-plan-fields'
import {
  externalFolderPathError,
  workspaceCloneUrlError,
  workspaceReadFolderError,
  workspaceRelativePathError,
  workspaceUrlError
} from './workspace-relative-path'
import { isWorkspaceLanguageTag } from './workspace-language'
import { skillItemNameError } from './skill-link-paths'
import { skillPrefixProblem } from './skill-link-prefix'

export const WORKSPACE_INSTRUCTIONS_SCHEMA_VERSION = 1

/** `.` names the root itself: the single repo of a single-repo workspace. */
export const WORKSPACE_ROOT_REPO_PATH = '.'

/** H3: the one-line "What it is" of a repository. */
export const REPO_WHAT_MAX_CHARS = 100

/** H3: the 2–3 main frameworks of a repository, one line. */
export const REPO_STACK_MAX_CHARS = 60

/** The Repositories step's role catalog (3.3) until the workspace configures its own. */
export const DEFAULT_WORKSPACE_ROLES = [
  'implementation',
  'runtime-verification',
  'automation',
  'reference'
] as const

/** A string `check` explains; the value is not echoed (it may hold a pasted credential), the issue path names it. */
export function checkedString(check: (value: string) => string | null, max?: number) {
  return (max === undefined ? z.string() : z.string().max(max)).superRefine((value, ctx) => {
    const error = check(value)
    if (error) {
      ctx.addIssue({ code: 'custom', message: error })
    }
  })
}

export const WORK_SOURCE_PROVIDERS = ['azure-devops', 'jira', 'github', 'gitlab', 'linear'] as const
export type WorkSourceProviderId = (typeof WORK_SOURCE_PROVIDERS)[number]

function workSourceObject(url: z.ZodType<string>, scope: z.ZodType<WorkSourceScope>) {
  return z.object({
    provider: z.enum(WORK_SOURCE_PROVIDERS),
    hosting: z.enum(['services', 'server', 'cloud', 'self-hosted']).optional(),
    url: url.optional(),
    // The saved account this workspace uses: an identifier, never a credential.
    account: z.string().max(300).optional(),
    auth: z.enum(['azure-cli', 'pat', 'api-token', 'cli', 'api-key']).optional(),
    access: z.literal('read-only').default('read-only'),
    scopes: z.array(scope).default([])
  })
}

export type WorkSourceScope = { project?: string; team?: string; board?: string }

function legacySingleBoardAsScope(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || 'scopes' in value) {
    return value
  }
  const { project, team, board, ...rest } = Object.fromEntries(Object.entries(value))
  const scope = Object.fromEntries(
    Object.entries({ project, team, board }).filter(([, v]) => v !== undefined)
  )
  return { ...rest, scopes: Object.keys(scope).length > 0 ? [scope] : [] }
}

// A hand-emptied `repos:` or `docs:` is YAML null; read it as the empty default, not as an error.
function emptyAsDefault<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => value ?? undefined, schema)
}

export const workspaceInstructionsConfigSchema = lazyZodSchema(() => {
  const readFolder = checkedString(workspaceReadFolderError)
  const repoPath = checkedString((value) =>
    value === WORKSPACE_ROOT_REPO_PATH ? null : workspaceRelativePathError(value)
  )
  const url = checkedString(workspaceUrlError)
  const teamDocs = z.union([
    z.object({
      repo: repoPath,
      branch: z.string().optional(),
      path: readFolder.optional(),
      url: checkedString(workspaceCloneUrlError).optional()
    }),
    z.object({ folder: readFolder }),
    z.object({ externalFolder: checkedString(externalFolderPathError) })
  ])
  // One scope: the Kanban side's project/team/board, whatever the provider calls them (3.7).
  const scope = z.object({
    project: z.string().optional(),
    team: z.string().optional(),
    board: z.string().optional()
  })
  // An older file holds one board as flat project/team/board: it reads as one scope.
  const workSource = z.preprocess(legacySingleBoardAsScope, workSourceObject(url, scope))
  // `docs`: this repo's own team docs (multi-repo), the same shapes as `docs.team`; a hand-emptied key reads as none.
  const repo = z.object({
    path: repoPath,
    roles: emptyAsDefault(z.array(z.string()).default([])),
    docs: emptyAsDefault(teamDocs.optional()),
    // H3: what the repository is for, one line; absent when nobody described it.
    what: emptyAsDefault(checkedString(oneLineTextProblem, REPO_WHAT_MAX_CHARS).optional()),
    // H3: the 2–3 main frameworks, one line; absent for a repository with none (docs only).
    stack: emptyAsDefault(checkedString(oneLineTextProblem, REPO_STACK_MAX_CHARS).optional()),
    // H3: the origin at Apply or the clone URL; absent when the repo has none.
    remote: emptyAsDefault(checkedString(workspaceCloneUrlError, 2048).optional()),
    // The Link prefix of this repo's repo-specific skills and subagents (3.6b); only while it has linked ones.
    skillPrefix: emptyAsDefault(
      checkedString((value) =>
        skillPrefixProblem(value) === null ? null : 'a-z and 0-9, 3-14 characters'
      ).optional()
    )
  })
  // 3.6b. `null`: the step was skipped; absent: nothing copied or linked, or a single-repo workspace.
  const skillName = (kind: 'skill' | 'agent') =>
    checkedString((value) => skillItemNameError(kind, value), 200)
  const skillItem = <T extends z.ZodRawShape>(extra: T) =>
    z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('skill'), name: skillName('skill'), ...extra }),
      z.object({ kind: z.literal('agent'), name: skillName('agent'), ...extra })
    ])
  const skills = z.object({
    copied: emptyAsDefault(z.array(skillItem({ from: repoPath })).default([])),
    linked: emptyAsDefault(
      z.array(skillItem({ repo: repoPath, mode: z.enum(['link', 'copy']).optional() })).default([])
    )
  })
  // Tolerant: a file without it, or with a value Orca cannot use, reads as the defaults (3.2).
  const languageTag = z.string().refine(isWorkspaceLanguageTag).optional().catch(undefined)
  const language = z.object({ prompt: languageTag, files: languageTag }).optional().catch(undefined)
  return z
    .object({
      schemaVersion: z.literal(WORKSPACE_INSTRUCTIONS_SCHEMA_VERSION),
      kind: z.enum(['multi-repo', 'single-repo']),
      language,
      docs: emptyAsDefault(
        z.object({ team: teamDocs.nullable().default(null) }).default({ team: null })
      ),
      workSource: emptyAsDefault(workSource.nullable().default(null)),
      defaultAgent: z.string().default('inherit'),
      // The AI chosen in Project Setup (3.1/3.11), kept even when `defaultAgent` inherits Aurox's default.
      setupAgent: z.string().optional(),
      roles: emptyAsDefault(z.array(z.string()).default([])),
      repos: emptyAsDefault(z.array(repo).default([])),
      skills: emptyAsDefault(skills.nullable().optional())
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
export type WorkspaceSkillsConfig = NonNullable<WorkspaceInstructionsConfig['skills']>

/** Team docs that point at nothing (a form the member opened but left blank): written as no docs at all. */
export function isTeamDocsEmpty(docs: WorkspaceTeamDocs | null | undefined): boolean {
  if (!docs) {
    return true
  }
  if ('folder' in docs) {
    return docs.folder.trim() === ''
  }
  if ('externalFolder' in docs) {
    return docs.externalFolder.trim() === ''
  }
  return docs.repo.trim() === '' && !docs.url?.trim() && !docs.branch?.trim() && !docs.path?.trim()
}

/** Top-level key order for files Orca creates; existing files keep their own order. */
export const WORKSPACE_INSTRUCTIONS_KEY_ORDER = [
  'schemaVersion',
  'kind',
  'language',
  'docs',
  'workSource',
  'defaultAgent',
  'setupAgent',
  'roles',
  'repos',
  'skills'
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
