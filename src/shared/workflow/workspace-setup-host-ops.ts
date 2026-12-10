// Project Setup's host boundary: every Apply mutation and every Review fact runs on the host that owns the root.
import { z } from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import {
  SETUP_DRAFT_FILE_NAMES,
  type SetupDraftClaim,
  type SetupDraftFileName,
  type SetupDraftHostRead
} from './workspace-setup-chat-drafts'
import type { ClaudeMemoryFile } from '../workspace-kit/claude-agents-import'
import type { WorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import {
  SkillWorkSchema,
  type WorkspaceSetupSkillWork,
  type WorkspaceSetupSkillsApplyResult,
  type WorkspaceSetupSkillsScan
} from './workspace-setup-skills-types'

/** Clone destinations: absent or an empty folder; an existing complete clone of the same origin and branch is reused. */
export type WorkspaceSetupCloneAdmission =
  | { status: 'absent' }
  | { status: 'empty' }
  | { status: 'reusable' }
  | { status: 'refused'; reason: string }

export type WorkspaceSetupPathState =
  | 'missing'
  | 'file'
  | 'directory'
  /** A directory holding its own `.git` (a repo boundary Orca never writes into). */
  | 'git-repo'
  /** The path or an ancestor is a link, a reserved `.git` entry or inside a child repo: never touched. */
  | 'blocked'

/** A skeleton folder: `directory` holds entries, `empty-directory` none (it needs a `.gitkeep`). */
export type WorkspaceSetupFolderState = WorkspaceSetupPathState | 'empty-directory'

export type WorkspaceSetupHostFile =
  | { text: string | null; problem: null }
  /** Exists but setup must not rewrite it: a link, not a regular file, or not lossless UTF-8. */
  | { text: null; problem: string }

export type WorkspaceSetupClaudeFileFact = Omit<ClaudeMemoryFile, 'content'> & {
  /** File identity (device and inode); Apply edits only the file with this identity (the one Review showed). */
  identity: string
  /** Text of a root file; null for a parent file, whose contents never leave the host. */
  content: string | null
  /** Whether the file imports `@AGENTS.md` (its own folder's AGENTS.md). */
  importsAgentsMd: boolean
}

/** The checker's input from host facts: a parent file is judged only by whether it exists. */
export function claudeCheckInput(
  files: readonly WorkspaceSetupClaudeFileFact[]
): ClaudeMemoryFile[] {
  return files.map((file) => ({
    fileName: file.fileName,
    location: file.location,
    resolvesToAgentsMd: file.resolvesToAgentsMd,
    content: file.content ?? ''
  }))
}

export type WorkspaceSetupHostFacts = {
  /** Canonical root on the host. */
  rootPath: string
  git: {
    /** `inside-parent`: the root is a folder inside another checkout (`git init` there is refused). */
    state: 'none' | 'root' | 'inside-parent' | 'unavailable'
    parentRoot: string | null
    branch: string | null
    /** Origin URL with any password removed. */
    remoteUrl: string | null
    message: string | null
  }
  /** The root repo's `info/exclude`: `own` = `<root>/.git/info/exclude`, anything else is refused (3.4b). */
  exclude: {
    state: 'own' | 'external' | 'symlink' | 'not-applicable'
    path: string | null
    text: string | null
  }
  files: Record<string, WorkspaceSetupHostFile>
  paths: Record<string, WorkspaceSetupPathState>
  /** Skeleton folders; absent from hosts that predate the skeleton. */
  folders?: Record<string, WorkspaceSetupFolderState>
  clones: Record<string, WorkspaceSetupCloneAdmission>
  /** 3.8 inputs: root and parent Claude memory files with identity, and `claude --version` on the host. */
  claude: { files: WorkspaceSetupClaudeFileFact[]; version: string | null }
  /** 3.6b: the dry run of the draft's copies and links; absent when there are none, or from a host that predates them. */
  skills?: WorkspaceSetupSkillsApplyResult
  /** The host serves `append-rule-lines`; absent from hosts that predate it (they would replace the whole file). */
  appendRuleLines?: boolean
  /** The host serves `skills-scan` and `skills-apply` (3.6b); absent from hosts that predate them. */
  skillsApply?: boolean
  /** The host serves the `splice-file` edit (a rerun's exact-range rule edits); absent from hosts that predate it. */
  ruleLineEdits?: boolean
  /** H3: the requested repo folders that hold an `AGENTS.md` now; absent from hosts that predate it. */
  agentsMdRepos?: string[]
}

export type WorkspaceSetupCloneRequest = { path: string; url: string; branch: string | null }

export type WorkspaceSetupHostOp =
  | {
      op: 'inspect'
      files: string[]
      paths: string[]
      folders?: string[]
      clones: WorkspaceSetupCloneRequest[]
      /** H3: repo folders to check for an `AGENTS.md` (the "Read its AGENTS.md first." sentence). */
      agentsMdRepos?: string[]
    }
  | { op: 'path-states'; paths: string[] }
  /**
   * Read-only: the checked-out branch of each repo folder; null when detached, unborn or not a repo. With `remotes`,
   * each answer also carries the sanitized origin URL, and with `details` the last commit time and whether the repo
   * has an `AGENTS.md` (an older host ignores the flags and answers what it knows).
   */
  | { op: 'repo-branches'; paths: string[]; remotes?: boolean; details?: boolean }
  /**
   * Read-only (H3): whether each remote repository is public or private, asked of its host the way Aurox is signed in
   * (GitHub `gh`, GitLab `glab`, Azure DevOps saved accounts). Unknown hosts, signed-out hosts and errors answer null.
   */
  | { op: 'remote-visibility'; urls: string[] }
  /**
   * Read-only: a repository's branch names. `repo` (a workspace repo folder, `.` for the root) is read from its own
   * refs without the network; any other repository, or one that gave none, is asked with `git ls-remote --heads`.
   */
  | { op: 'remote-branches'; url: string; repo?: string }
  | {
      op: 'edit-file'
      path: string
      edit: WorkspaceFileEdit
      expect?: WorkspaceSetupWriteExpectation
    }
  /** `gitkeep`: a skeleton folder that is empty gets an empty `.gitkeep`, created exclusively. */
  | { op: 'ensure-dir'; path: string; gitkeep?: boolean }
  | ({ op: 'clone-admission' } & WorkspaceSetupCloneRequest)
  | { op: 'info-exclude'; patterns: string[] }
  | { op: 'claude-import'; fileName: string; identity: string; edit: WorkspaceFileEdit }
  /**
   * Adds the lines of `content` a `.workspace/rules/` file lacks, keeping its `when` and body (creates a missing one).
   * Its own op so a host that predates it refuses it, instead of reading it as a whole-file `rule-file` edit.
   */
  | {
      op: 'append-rule-lines'
      path: string
      when: string
      content: string
      expect?: WorkspaceSetupWriteExpectation
    }
  /** Deletes each claimed draft only while its content is still the agent's version, then `.workspace/setup/` if empty. */
  | { op: 'remove-setup-drafts'; files: SetupDraftClaim[] }
  /** Read-only: both agent drafts, each from one opened file and capped at SETUP_DRAFT_MAX_BYTES. */
  | { op: 'read-setup-drafts' }
  /** Read-only (3.6b): the skills and subagents each listed repo holds, and what the root's `.claude/` has. */
  | { op: 'skills-scan'; repos: string[] }
  /**
   * The copies and links of 3.6b. `repos` are the workspace's listed repos; a link or copy only reads from one of them.
   * `dryRun`: answers each item without writing anything (Review, and the settings page's changed rows).
   */
  | { op: 'skills-apply'; repos: string[]; items: WorkspaceSetupSkillWork[]; dryRun?: boolean }

/**
 * What the file must be when the host reads it to write: `absent` for a file Apply creates and never overwrites
 * (a new rule), `signature` for text edits started from (the settings baseline of `.workspace/instructions.md`).
 */
export type WorkspaceSetupWriteExpectation =
  | { kind: 'absent' }
  /** `landed`: the signature of the text this edit produces; a file already holding it is done, whatever the edit would now change. */
  | { kind: 'signature'; signature: string; landed?: string }

/**
 * `conflict`: the file changed between read and write (compare-and-write), or is no longer lossless text; `exists`
 * and `baseline`: the file is not what the op expected (an existing file, or text changed since editing started).
 */
export type WorkspaceSetupEditResult =
  | { status: 'written' | 'unchanged' | 'not-needed' }
  | {
      status: 'conflict'
      reason: 'changed' | 'missing' | 'not-utf8' | 'exists' | 'baseline' | 'destination'
    }

/**
 * One repo folder's Git facts; `remoteUrl` is null when there is no origin (or the folder is not a repo).
 * `lastCommitAt` (epoch ms) and `hasAgentsMd` come only from a host that serves `details` (H3).
 */
export type WorkspaceSetupRepoFact = {
  branch: string | null
  remoteUrl: string | null
  lastCommitAt?: number | null
  hasAgentsMd?: boolean
  /** The 2–3 main frameworks read from the repo's config files; absent when none or the host cannot say. */
  detectedStack?: string
}

export type WorkspaceRemoteVisibility = 'public' | 'private'

export type WorkspaceSetupHostOpResult = {
  inspect: WorkspaceSetupHostFacts
  'path-states': Record<string, WorkspaceSetupPathState>
  /** A branch name alone from a host that predates `remotes`, or when it was not asked for. */
  'repo-branches': Record<string, string | null | WorkspaceSetupRepoFact>
  /** Null when the names could not be read (offline, no access, a host without Git). */
  'remote-branches': { branches: string[] | null }
  'remote-visibility': Record<string, WorkspaceRemoteVisibility | null>
  'edit-file': WorkspaceSetupEditResult
  'ensure-dir': { created: boolean }
  'clone-admission': WorkspaceSetupCloneAdmission
  'info-exclude': WorkspaceSetupEditResult
  'claude-import': WorkspaceSetupEditResult
  'append-rule-lines': WorkspaceSetupEditResult
  /** `kept`: claims the file no longer matches (replaced since); `leftover`: the folder still holds other files. */
  'remove-setup-drafts': { removed: string[]; kept: string[]; leftover: boolean }
  'read-setup-drafts': Record<SetupDraftFileName, SetupDraftHostRead>
  'skills-scan': WorkspaceSetupSkillsScan
  'skills-apply': WorkspaceSetupSkillsApplyResult
}

/** The IPC/RPC envelope: the registered root project and the root path the caller reviewed (a moved root refuses). */
export type WorkspaceSetupHostOpRequest = {
  repoId: string
  expectedRootPath: string
  op: WorkspaceSetupHostOp
}

const markedBlock = () =>
  z.object({
    syntax: z.enum(['html-comment', 'hash-comment']),
    label: z.string(),
    endLabel: z.string().optional(),
    legacyLabel: z.string(),
    lines: z.array(z.string()),
    placement: z.enum(['top', 'bottom'])
  })

/** A serializable {@link WorkspaceFileEdit}; contents are re-validated by the writers. */
export const WorkspaceFileEditSchema = lazyZodSchema(() =>
  z.union([
    z.object({ type: z.literal('marked-block'), block: markedBlock() }),
    z.object({
      type: z.literal('instructions'),
      update: z.object({
        config: z.unknown(),
        generatedLines: z.array(z.string()).max(2000)
      })
    }),
    z.object({
      type: z.literal('rule-file'),
      // Strict: adding lines is `append-rule-lines`, never a flag a host could drop and then replace the file.
      rule: z.object({ when: z.string().max(2000), content: z.string().max(256 * 1024) }).strict()
    }),
    z.object({
      type: z.literal('splice-file'),
      splices: z
        .array(
          z
            .object({
              start: z.number().int().min(0),
              end: z.number().int().min(0),
              was: z.string().max(256 * 1024),
              text: z.string().max(256 * 1024)
            })
            .strict()
        )
        .max(2000),
      deleteWhenOwnedEmpty: z.boolean().optional(),
      intendedConfig: z.unknown().optional(),
      requires: z
        .array(
          z
            .object({
              path: z.string().max(512),
              place: z.enum(['rule', 'always', 'docs']),
              text: z.string().max(8192)
            })
            .strict()
        )
        .max(2000)
        .optional()
    })
  ])
)

export const WorkspaceSetupWriteExpectationSchema = lazyZodSchema(() =>
  z.union([
    z.object({ kind: z.literal('absent') }),
    z.object({
      kind: z.literal('signature'),
      signature: z.string().max(256),
      landed: z.string().max(256).optional()
    })
  ])
)

/** Shape check at the host boundary; the host allowlist and writers then check paths, edit shapes and contents. */
export const WorkspaceSetupHostOpSchema = lazyZodSchema(() => {
  const edit = WorkspaceFileEditSchema
  const clone = { path: z.string(), url: z.string(), branch: z.string().nullable() }
  return z.discriminatedUnion('op', [
    z.object({
      op: z.literal('inspect'),
      files: z.array(z.string()).max(256),
      paths: z.array(z.string()).max(256),
      folders: z.array(z.string()).max(256).optional(),
      clones: z.array(z.object(clone)).max(256),
      agentsMdRepos: z.array(z.string().max(512)).max(256).optional()
    }),
    z.object({ op: z.literal('path-states'), paths: z.array(z.string()).max(256) }),
    z.object({
      op: z.literal('repo-branches'),
      paths: z.array(z.string()).max(256),
      remotes: z.boolean().optional(),
      details: z.boolean().optional()
    }),
    z.object({
      op: z.literal('remote-visibility'),
      urls: z.array(z.string().max(2048)).max(256)
    }),
    z.object({
      op: z.literal('remote-branches'),
      url: z.string().max(2048),
      repo: z.string().max(1024).optional()
    }),
    z.object({
      op: z.literal('edit-file'),
      path: z.string(),
      edit,
      expect: WorkspaceSetupWriteExpectationSchema.optional()
    }),
    z.object({
      op: z.literal('ensure-dir'),
      path: z.string(),
      gitkeep: z.boolean().optional()
    }),
    z.object({ op: z.literal('clone-admission'), ...clone }),
    z.object({ op: z.literal('info-exclude'), patterns: z.array(z.string()).min(1).max(32) }),
    z.object({
      op: z.literal('claude-import'),
      fileName: z.string(),
      identity: z.string(),
      edit
    }),
    z.object({
      op: z.literal('append-rule-lines'),
      path: z.string(),
      when: z.string().max(2000),
      content: z.string().max(256 * 1024),
      expect: WorkspaceSetupWriteExpectationSchema.optional()
    }),
    z.object({
      op: z.literal('remove-setup-drafts'),
      files: z
        .array(
          z
            // Older clients also sent size and mtime; only the content hash decides now.
            .object({ name: z.enum(SETUP_DRAFT_FILE_NAMES), signature: z.string().max(256) })
        )
        .max(SETUP_DRAFT_FILE_NAMES.length)
    }),
    z.object({ op: z.literal('read-setup-drafts') }),
    z.object({ op: z.literal('skills-scan'), repos: z.array(z.string().max(512)).max(256) }),
    z.object({
      op: z.literal('skills-apply'),
      repos: z.array(z.string().max(512)).max(256),
      items: z.array(SkillWorkSchema).max(1000),
      dryRun: z.boolean().optional()
    })
  ])
})

/** Parses an op at the host boundary. */
export function parseWorkspaceSetupHostOp(value: unknown): WorkspaceSetupHostOp {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: shape checked above; the only loose part, an instructions `config`, is validated by writeWorkspaceInstructions before anything is written.
  return WorkspaceSetupHostOpSchema.parse(value) as WorkspaceSetupHostOp
}
