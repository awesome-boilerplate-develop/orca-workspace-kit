import { joinPath } from '@/lib/path'
import { readRuntimeFileContent } from '@/runtime/files/reads/runtime-file-read-client'
import { readRuntimeDirectory } from '@/runtime/files/reads/runtime-directory-read'
import {
  isMissingRuntimePathError,
  statRuntimePath
} from '@/runtime/files/metadata/runtime-file-metadata-client'
import type { RuntimeFileOperationArgs } from '@/runtime/files/runtime-file-client-types'
import { readWorkspaceInstructions } from '../../../../../shared/workspace-kit/workspace-instructions'
import type { WorkspaceInstructionsConfig } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import { WORKSPACE_ROOT_REPO_PATH } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import {
  GITIGNORE_FILE,
  LOCAL_EXCLUDE_FILE,
  LOCAL_EXCLUDE_PATTERNS,
  PERSONAL_DOCS_DIR,
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR as RULES_DIR
} from '../../../../../shared/workspace-kit/workspace-managed-blocks'
import { readMarkedBlock } from '../../../../../shared/workspace-kit/marked-block'
import { IGNORE_BLOCK_WORDING } from '../../../../../shared/workspace-kit/marked-block-wording'
import { readWorkspaceRuleFile } from '../../../../../shared/workspace-kit/workspace-rule-file-when'
import type { WorkspaceInstructionsStatus } from '../../../../../shared/workflow/workspace-setup-state'
import type { SavedRuleFileText } from '../../../../../shared/workflow/workspace-setup-saved-rule-rows'

export { GITIGNORE_FILE, LOCAL_EXCLUDE_FILE, PERSONAL_DOCS_DIR, RULES_DIR }
/** Error code for an instructions file the host returned as binary. */
const BINARY_FILE_ERROR = 'binary-file'

/** A path's state on the host: `unavailable` means the host could not answer, which proves nothing. */
export type PathPresence = 'present' | 'missing' | 'unavailable'

export type WorkspaceRuleSummary = {
  file: string
  when: string | null
  /**
   * `unreadable`: the host failed the read; `vanished`: gone since the folder was listed; `binary`: not a text file;
   * `no-when`: a text file without a usable `when` line.
   */
  problem: 'unreadable' | 'vanished' | 'binary' | 'no-when' | null
}

export type WorkspaceInstructionsRead =
  | { status: 'missing' }
  | { status: 'invalid'; error: string; detail?: string }
  | { status: 'unavailable'; message: string }
  | { status: 'ready'; config: WorkspaceInstructionsConfig }

export type WorkspaceRulesRead =
  | { status: 'ready'; rules: WorkspaceRuleSummary[] }
  | { status: 'unavailable'; message: string }

/** Orca's block in `.gitignore` (multi-repo) or `.git/info/exclude` (single-repo), as read from disk. */
export type GitExclusionRead = PathPresence | 'not-applicable'

/** What the workflow screens show about one workspace root, read through its owning host. */
export type WorkspaceKitSnapshot = {
  instructions: WorkspaceInstructionsRead
  rules: WorkspaceRulesRead
  personalDocs: PathPresence | 'not-directory'
  /** Declared repo path → its folder under the root; `missing` marks it not cloned. */
  repoPresence: Record<string, PathPresence>
  gitExclusion: GitExclusionRead
}

export function instructionsStatus(
  snapshot: WorkspaceKitSnapshot | null
): WorkspaceInstructionsStatus {
  return snapshot ? snapshot.instructions.status : 'checking'
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export type TextRead = { kind: 'text'; text: string } | { kind: 'missing' } | { kind: 'binary' }

/** Missing comes back as a value; any other failure throws so callers can tell "absent" from "unknown". */
export async function readWorkspaceRootText(
  context: RuntimeFileOperationArgs,
  rootPath: string,
  relativePath: string
): Promise<TextRead> {
  try {
    const result = await readRuntimeFileContent({
      target: context.target,
      filePath: joinPath(rootPath, relativePath),
      relativePath,
      worktreeId: context.worktreeId ?? undefined,
      connectionId: context.connectionId
    })
    return result.isBinary ? { kind: 'binary' } : { kind: 'text', text: result.content }
  } catch (error) {
    if (isMissingRuntimePathError(error)) {
      return { kind: 'missing' }
    }
    throw error
  }
}

export async function readInstructions(
  context: RuntimeFileOperationArgs,
  rootPath: string
): Promise<WorkspaceInstructionsRead> {
  let read: TextRead
  try {
    read = await readWorkspaceRootText(context, rootPath, WORKSPACE_INSTRUCTIONS_PATH)
  } catch (error) {
    return { status: 'unavailable', message: errorMessage(error) }
  }
  if (read.kind === 'missing') {
    return { status: 'missing' }
  }
  if (read.kind === 'binary') {
    return { status: 'invalid', error: BINARY_FILE_ERROR }
  }
  const parsed = readWorkspaceInstructions(read.text)
  return parsed.ok
    ? { status: 'ready', config: parsed.config }
    : {
        status: 'invalid',
        error: parsed.error,
        ...(parsed.detail ? { detail: parsed.detail } : {})
      }
}

async function readRule(
  context: RuntimeFileOperationArgs,
  rootPath: string,
  file: string
): Promise<WorkspaceRuleSummary> {
  let read: TextRead
  try {
    read = await readWorkspaceRootText(context, rootPath, `${RULES_DIR}/${file}`)
  } catch {
    return { file, when: null, problem: 'unreadable' }
  }
  if (read.kind !== 'text') {
    return { file, when: null, problem: read.kind === 'missing' ? 'vanished' : 'binary' }
  }
  const rule = readWorkspaceRuleFile(read.text)
  return rule.ok
    ? { file, when: rule.when, problem: null }
    : { file, when: null, problem: 'no-when' }
}

export async function readWorkspaceRules(
  context: RuntimeFileOperationArgs,
  rootPath: string
): Promise<WorkspaceRulesRead> {
  let entries
  try {
    entries = await readRuntimeDirectory(context, joinPath(rootPath, RULES_DIR))
  } catch (error) {
    return isMissingRuntimePathError(error)
      ? { status: 'ready', rules: [] }
      : { status: 'unavailable', message: errorMessage(error) }
  }
  const files = entries
    .filter((entry) => !entry.isDirectory && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))
  return {
    status: 'ready',
    rules: await Promise.all(files.map((file) => readRule(context, rootPath, file)))
  }
}

/**
 * Every `.workspace/rules/*.md` text on the host, for a rerun's Rules pane. A missing folder is none; a file that is
 * gone, binary or too large for the host to read is left out; a host that cannot answer throws.
 */
export async function readWorkspaceRuleTexts(
  context: RuntimeFileOperationArgs,
  rootPath: string
): Promise<SavedRuleFileText[]> {
  let entries
  try {
    entries = await readRuntimeDirectory(context, joinPath(rootPath, RULES_DIR))
  } catch (error) {
    if (isMissingRuntimePathError(error)) {
      return []
    }
    throw error
  }
  const names = entries
    .filter((entry) => !entry.isDirectory && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => entry.name)
  const reads = await Promise.all(
    names.map(async (file) => ({
      file,
      read: await readWorkspaceRootText(context, rootPath, `${RULES_DIR}/${file}`)
    }))
  )
  return reads.flatMap(({ file, read }) =>
    read.kind === 'text' ? [{ file, text: read.text }] : []
  )
}

async function statPath(
  context: RuntimeFileOperationArgs,
  path: string
): Promise<{ presence: PathPresence; isDirectory: boolean }> {
  try {
    const stat = await statRuntimePath(context, path)
    return { presence: 'present', isDirectory: stat.isDirectory }
  } catch (error) {
    return {
      presence: isMissingRuntimePathError(error) ? 'missing' : 'unavailable',
      isDirectory: false
    }
  }
}

async function readPersonalDocs(
  context: RuntimeFileOperationArgs,
  rootPath: string
): Promise<WorkspaceKitSnapshot['personalDocs']> {
  const { presence, isDirectory } = await statPath(context, joinPath(rootPath, PERSONAL_DOCS_DIR))
  return presence === 'present' && !isDirectory ? 'not-directory' : presence
}

/** Reads the block the setup writes; a hand-written config alone is not proof the files are excluded. */
async function readGitExclusion(
  context: RuntimeFileOperationArgs,
  rootPath: string,
  config: WorkspaceInstructionsConfig
): Promise<GitExclusionRead> {
  const single = config.kind === 'single-repo'
  let read: TextRead
  try {
    read = await readWorkspaceRootText(
      context,
      rootPath,
      single ? LOCAL_EXCLUDE_FILE : GITIGNORE_FILE
    )
  } catch {
    return 'unavailable'
  }
  if (read.kind !== 'text') {
    return 'missing'
  }
  const block = readMarkedBlock(read.text, 'hash-comment', IGNORE_BLOCK_WORDING)
  if (!block.ok || block.lines === null) {
    return 'missing'
  }
  const lines = block.lines
  return !single || LOCAL_EXCLUDE_PATTERNS.every((pattern) => lines.includes(pattern))
    ? 'present'
    : 'missing'
}

export async function loadWorkspaceKitSnapshot(
  context: RuntimeFileOperationArgs,
  rootPath: string
): Promise<WorkspaceKitSnapshot> {
  const [instructions, rules, personalDocs] = await Promise.all([
    readInstructions(context, rootPath),
    readWorkspaceRules(context, rootPath),
    readPersonalDocs(context, rootPath)
  ])
  const config = instructions.status === 'ready' ? instructions.config : null
  const repoPaths = (config?.repos ?? [])
    .map((repo) => repo.path)
    .filter((path) => path !== WORKSPACE_ROOT_REPO_PATH)
  const [presence, gitExclusion] = await Promise.all([
    Promise.all(
      repoPaths.map(
        async (path) =>
          [path, (await statPath(context, joinPath(rootPath, path))).presence] as const
      )
    ),
    config
      ? readGitExclusion(context, rootPath, config)
      : Promise.resolve('not-applicable' as const)
  ])
  return {
    instructions,
    rules,
    personalDocs,
    repoPresence: Object.fromEntries(presence),
    gitExclusion
  }
}

/** The snapshot of a root whose host could not be reached at all. */
export function unavailableSnapshot(message: string): WorkspaceKitSnapshot {
  return {
    instructions: { status: 'unavailable', message },
    rules: { status: 'unavailable', message },
    personalDocs: 'unavailable',
    repoPresence: {},
    gitExclusion: 'unavailable'
  }
}
