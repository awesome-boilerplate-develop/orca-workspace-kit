// `.workspace/setup/setup-plan.json` v1: the setup agent's repos and team knowledge for the Start step (spec 3.2, 3.12).
// Shared by the offline `orca workspace-setup check`, main and renderer so the three never disagree.
import { z } from 'zod'
import { cloneBranchError } from '../git/clone/clone-target-check'
import { planLine, planSchemaVersion } from './setup-chat-plan-fields'
import {
  checkedString,
  DEFAULT_WORKSPACE_ROLES,
  REPO_STACK_MAX_CHARS,
  REPO_WHAT_MAX_CHARS,
  WORKSPACE_ROOT_REPO_PATH
} from './workspace-instructions-config'
import {
  externalFolderPathError,
  sameCloneOrigin,
  sharedCloneError,
  workspaceCloneUrlError,
  workspaceReadFolderError
} from './workspace-relative-path'
import { foldWorkspacePath, workspaceRepoFolderError } from './workspace-repo-folder'

export const SETUP_PLAN_KIND = 'setup-plan'

const PATH_HELP = 'Folder relative to the workspace root, "/" separators, no "..".'

export function createSetupPlanSchema(roles: readonly string[] = DEFAULT_WORKSPACE_ROLES) {
  const catalog = roles.length > 0 ? roles : DEFAULT_WORKSPACE_ROLES
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: `catalog` is non-empty (falls back to the defaults).
  const role = z.enum(catalog as [string, ...string[]])
  const repoFolder = checkedString((path) => workspaceRepoFolderError(path, []), 260).describe(
    `${PATH_HELP} Not inside .git, .workspace or .personal-docs.`
  )
  const cloneUrl = checkedString(workspaceCloneUrlError, 2048).describe(
    'https, ssh:// or git@host:path; no password.'
  )
  const branch = checkedString(cloneBranchError, 200)
  const why = planLine(240)

  const teamDocs = z.discriminatedUnion('source', [
    z
      .object({
        source: z.literal('workspace-repo'),
        repo: checkedString(
          (path) => (path === WORKSPACE_ROOT_REPO_PATH ? null : workspaceReadFolderError(path)),
          260
        ).describe('A repo of this plan or already in the workspace ("." for a single-repo root).'),
        branch: branch.optional().describe('Expected branch; Aurox warns, never checks out.'),
        path: checkedString(workspaceReadFolderError, 260)
          .optional()
          .describe('Folder inside the repo.'),
        why
      })
      .strict(),
    z
      .object({
        source: z.literal('clone-url'),
        repo: repoFolder.describe(
          `Folder to clone into, or a clone entry of repos with the same url. ${PATH_HELP}`
        ),
        url: cloneUrl,
        branch: branch.optional(),
        path: checkedString(workspaceReadFolderError, 260)
          .optional()
          .describe('Folder inside the repo.'),
        why
      })
      .strict(),
    z
      .object({
        source: z.literal('local-folder'),
        folder: checkedString(workspaceReadFolderError, 260).optional().describe(PATH_HELP),
        externalFolder: checkedString(externalFolderPathError, 1024)
          .optional()
          .describe('Absolute folder outside the root; give folder or externalFolder, not both.'),
        why
      })
      .strict()
      .superRefine((value, ctx) => {
        if ((value.folder === undefined) === (value.externalFolder === undefined)) {
          ctx.addIssue({
            code: 'custom',
            path: ['folder'],
            message: 'give exactly one of folder or externalFolder'
          })
        }
      })
  ])

  const repo = z
    .object({
      path: repoFolder,
      source: z.enum(['existing', 'clone']),
      url: cloneUrl.optional().describe('Required when source is "clone"; only then.'),
      branch: branch.optional().describe('Branch to clone; only for source "clone".'),
      roles: z.array(role).min(1),
      what: planLine(REPO_WHAT_MAX_CHARS)
        .optional()
        .describe(
          'One sentence (about 12 words, at most 100 characters) saying what this repository does for the product and who uses it. No marketing, no library lists, no parentheses. Leave out when you did not read enough to tell.'
        ),
      stack: planLine(REPO_STACK_MAX_CHARS)
        .optional()
        .describe(
          'The 2-3 main frameworks on one line (at most 60 characters), e.g. "NestJS, PostgreSQL". Leave out when Aurox detected them correctly, and for a repository with no code.'
        ),
      teamDocs: teamDocs
        .nullish()
        .describe("This repository's own team knowledge; leave out (or null) when it has none."),
      why
    })
    .strict()
    .superRefine((value, ctx) => {
      if (value.source === 'clone' && value.url === undefined) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: 'a clone needs url' })
      }
      if (value.source === 'existing' && value.url !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: 'url is only for source "clone"' })
      }
      if (value.source === 'existing' && value.branch !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['branch'],
          message: 'branch is only for source "clone"; Aurox never checks out an existing repo'
        })
      }
      const duplicate = value.roles.find((name, index) => value.roles.indexOf(name) !== index)
      if (duplicate !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['roles'],
          message: `role listed twice: ${duplicate}`
        })
      }
    })

  return z
    .object({
      schemaVersion: planSchemaVersion(),
      kind: z.literal(SETUP_PLAN_KIND),
      repos: z.array(repo).max(50),
      // 3.6 defaults to Skip and the member decides on the Knowledge step, so null and omission both leave it unchanged.
      teamDocs: teamDocs
        .nullish()
        .describe('Leave out (or null) when the member did not ask for team knowledge.'),
      openQuestions: z.array(planLine(240)).max(10).optional()
    })
    .strict()
    .superRefine((plan, ctx) => {
      // Unsafe paths were reported by their field; what is left is rows naming the same or nested folders.
      const safe = plan.repos.filter((entry) => workspaceRepoFolderError(entry.path, []) === null)
      const taken: string[] = []
      plan.repos.forEach((entry, index) => {
        if (!safe.includes(entry)) {
          return
        }
        const error = workspaceRepoFolderError(entry.path, taken)
        if (error) {
          ctx.addIssue({ code: 'custom', path: ['repos', index, 'path'], message: error })
        }
        taken.push(entry.path)
      })
      // Two entries cloning one repository would be two copies of it.
      plan.repos.forEach((entry, index) => {
        const first = plan.repos.findIndex(
          (other) =>
            other.url !== undefined &&
            entry.url !== undefined &&
            sameCloneOrigin(other.url, entry.url)
        )
        if (entry.url !== undefined && first !== -1 && first < index) {
          ctx.addIssue({
            code: 'custom',
            path: ['repos', index, 'url'],
            message: `repos.${first} already clones this repository`
          })
        }
      })
      // Team knowledge: the whole workspace's, then each repo's, in plan order. A clone folder is a plan clone (the two
      // must be one repository) or a new folder, which two docs entries share only when they name one repository.
      const docsEntries = [
        { team: plan.teamDocs, path: ['teamDocs'] },
        ...plan.repos.map((entry, index) => ({
          team: entry.teamDocs,
          path: ['repos', index, 'teamDocs']
        }))
      ]
      const docsClones: { path: string; url: string; branch: string | null }[] = []
      for (const { team, path } of docsEntries) {
        if (team?.source !== 'clone-url' || workspaceRepoFolderError(team.repo, []) !== null) {
          continue
        }
        const shared = safe.find(
          (entry) => foldWorkspacePath(entry.path) === foldWorkspacePath(team.repo)
        )
        const sibling = docsClones.find(
          (clone) => foldWorkspacePath(clone.path) === foldWorkspacePath(team.repo)
        )
        const error = shared
          ? shared.source !== 'clone'
            ? `${shared.path} is listed as an existing repo; use source "workspace-repo"`
            : sharedCloneMessage(
                shared.path,
                sharedCloneError({ url: shared.url ?? '', branch: shared.branch ?? null }, team)
              )
          : sibling
            ? sharedCloneMessage(sibling.path, sharedCloneError(sibling, team))
            : workspaceRepoFolderError(team.repo, [...taken, ...docsClones.map((c) => c.path)])
        if (error) {
          ctx.addIssue({ code: 'custom', path: [...path, 'repo'], message: error })
        } else if (!shared && !sibling) {
          docsClones.push({ path: team.repo, url: team.url, branch: team.branch ?? null })
        }
      }
    })
}

function sharedCloneMessage(path: string, error: string | null): string | null {
  return error ? `${path} ${error}` : null
}

export type SetupPlan = z.infer<ReturnType<typeof createSetupPlanSchema>>
export type SetupPlanTeamDocs = NonNullable<SetupPlan['teamDocs']>

/** The JSON Schema Orca puts in the setup prompt, built from the workspace's role catalog. */
export function setupPlanJsonSchema(roles?: readonly string[]): Record<string, unknown> {
  return z.toJSONSchema(createSetupPlanSchema(roles), { io: 'input' })
}
