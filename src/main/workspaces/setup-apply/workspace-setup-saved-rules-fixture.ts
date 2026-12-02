// The rerun end to end on a real folder: the seed reads the files, the plan builder plans against the real host's
// facts, and every row runs through the real host op, in order, honoring `needs` like the runner does.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getDiskBaselineSignature } from '../../../shared/file-write/disk-baseline-signature'
import { writeWorkspaceInstructions } from '../../../shared/workspace-kit/workspace-instructions'
import { renderWorkspaceInstructionsBody } from '../../../shared/workspace-kit/workspace-instructions-body'
import { readWorkspaceRuleFile } from '../../../shared/workspace-kit/workspace-rule-file'
import type { WorkspaceSetupDraft } from '../../../shared/workflow/workspace-setup-draft'
import { applyMemberDraftEdit } from '../../../shared/workflow/workspace-setup-member-edits'
import type { WorkspaceSetupMemberEdit } from '../../../shared/workflow/workspace-setup-member-edits'
import {
  buildWorkspaceSetupPlan,
  workspaceSetupInspectRequest
} from '../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupApplyTask } from '../../../shared/workflow/workspace-setup-plan'
import { activeRuleFiles } from '../../../shared/workflow/workspace-setup-draft-checks'
import { savedWorkspaceDraft } from '../../../shared/workflow/workspace-setup-saved-rules'
import { runWorkspaceSetupHostOp } from './workspace-setup-host-ops'

// The rerun end to end on a real folder: the seed reads the files, the plan builder plans against the real host's
// facts, and every row runs through the real host op, in order, honoring `needs` like the runner does.
const roots: string[] = []

export function trackTestWorkspace(path: string): void {
  roots.push(path)
}

export function removeTestWorkspaces(): void {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
}

const CONFIG = {
  schemaVersion: 1 as const,
  kind: 'multi-repo' as const,
  docs: { team: null },
  workSource: null,
  defaultAgent: 'inherit',
  roles: ['implementation'],
  repos: [{ path: 'api', roles: ['implementation'] }]
}

type Files = Record<string, string>

export function writeWorkspace(
  rules: Files,
  always: string[] = ['- Answer in Vietnamese', '- Keep diffs small'],
  patchInstructions: (text: string) => string = (text) => text
): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'orca-saved-rules-')))
  roots.push(root)
  mkdirSync(join(root, '.workspace', 'rules'), { recursive: true })
  mkdirSync(join(root, 'api'), { recursive: true })
  const links = Object.entries(rules)
    .flatMap(([file, text]) => {
      const rule = readWorkspaceRuleFile(text)
      return rule.ok ? [{ file, when: rule.when }] : []
    })
    .sort((a, b) => a.file.localeCompare(b.file))
  const written = writeWorkspaceInstructions(null, {
    config: CONFIG,
    generatedLines: renderWorkspaceInstructionsBody({
      workspaceName: 'acme',
      config: CONFIG,
      rules: links,
      docLinks: [],
      alwaysLines: always
    })
  })
  if (!written.ok) {
    throw new Error(written.error)
  }
  writeFileSync(join(root, '.workspace', 'instructions.md'), patchInstructions(written.text))
  for (const [file, text] of Object.entries(rules)) {
    writeFileSync(join(root, '.workspace', 'rules', file), text)
  }
  return root
}

export const read = (root: string, path: string): string => readFileSync(join(root, path), 'utf8')

export function seed(root: string) {
  const dir = join(root, '.workspace', 'rules')
  const saved = savedWorkspaceDraft(
    read(root, '.workspace/instructions.md'),
    readdirSync(dir).map((file) => ({ file, text: readFileSync(join(dir, file), 'utf8') }))
  )
  if (!saved) {
    throw new Error('seed did not read')
  }
  return saved
}

export const rowId = (draft: WorkspaceSetupDraft, text: string): string => {
  const row = draft.rules.decisions.find((candidate) => candidate.title === text)
  if (!row) {
    throw new Error(`no row ${text}`)
  }
  return row.id
}

export const REMOVE = { removed: true, included: false }

export type Run = {
  plan: ReturnType<typeof buildWorkspaceSetupPlan>
  status: Map<string, 'done' | 'skipped' | 'failed'>
  failure: string | null
}

type RunOptions = {
  /** Runs after the pane is seeded and before the plan is built: an outside editor saving in between. */
  mutateBeforePlan?: () => void
  /** Rows the member skips when they would otherwise stop the run. */
  skip?: string[]
  /** Runs right before a row, to write what an outside editor would. */
  before?: Record<string, () => void>
}

/** Plans the pane's edits against the real folder and runs the rows the way the runner does. */
export async function rerun(
  root: string,
  edits: (draft: WorkspaceSetupDraft) => WorkspaceSetupMemberEdit[],
  options: RunOptions = {}
): Promise<Run & { draft: WorkspaceSetupDraft }> {
  const { draft: seeded, ruleSignatures } = seed(root)
  const draft = edits(seeded).reduce(applyMemberDraftEdit, seeded)
  options.mutateBeforePlan?.()
  const facts = await runWorkspaceSetupHostOp(root, root, workspaceSetupInspectRequest(draft))
  const ruleDir = join(root, '.workspace', 'rules')
  const existingRules = readdirSync(ruleDir).flatMap((file) => {
    const rule = readWorkspaceRuleFile(readFileSync(join(ruleDir, file), 'utf8'))
    return rule.ok ? [{ file, when: rule.when }] : []
  })
  const plan = buildWorkspaceSetupPlan({
    draft,
    workspaceName: 'acme',
    host: { supported: true },
    facts,
    kindConfirmed: true,
    rootRegisteredAsGit: true,
    registeredRepoPaths: new Set(['api']),
    existingRules,
    instructionsBaseline: getDiskBaselineSignature(read(root, '.workspace/instructions.md')),
    ruleFileBaselines: ruleSignatures
  })
  const status = new Map<string, 'done' | 'skipped' | 'failed'>()
  let failure: string | null = null
  // A plan with a problem is never applied: Apply stops before writing anything.
  for (const task of plan.problems.length > 0 ? [] : plan.tasks) {
    if (!task.changed) {
      status.set(task.id, 'done')
      continue
    }
    if (task.needs?.some((id) => status.get(id) !== 'done')) {
      status.set(task.id, 'skipped')
      continue
    }
    options.before?.[task.id]?.()
    const outcome = await runRow(root, task, draft)
    if (outcome === 'ok') {
      status.set(task.id, 'done')
    } else if (options.skip?.includes(task.id)) {
      status.set(task.id, 'skipped')
    } else {
      status.set(task.id, 'failed')
      failure = `${task.id}: ${outcome}`
      break
    }
  }
  return { plan, status, failure, draft }
}

export async function runRow(
  root: string,
  task: WorkspaceSetupApplyTask,
  draft: WorkspaceSetupDraft
): Promise<string> {
  const op = task.op
  if (
    !task.target.startsWith('.workspace/') ||
    (op.type !== 'edit-file' && op.type !== 'rule-file')
  ) {
    return 'ok'
  }
  try {
    if (op.type === 'rule-file') {
      // As the renderer runs it: the rule text comes from the draft, appended or created whole.
      const rule = activeRuleFiles(draft).find((candidate) => candidate.file === op.file)
      const path = `.workspace/rules/${op.file}`
      const written = op.append
        ? await runWorkspaceSetupHostOp(root, root, {
            op: 'append-rule-lines',
            path,
            when: op.when,
            content: rule?.content ?? ''
          })
        : await runWorkspaceSetupHostOp(root, root, {
            op: 'edit-file',
            path,
            edit: { type: 'rule-file', rule: { when: op.when, content: rule?.content ?? '' } },
            ...(op.createOnly ? { expect: { kind: 'absent' as const } } : {})
          })
      return written.status === 'conflict' ? `conflict ${written.reason}` : 'ok'
    }
    const result = await runWorkspaceSetupHostOp(root, root, {
      op: 'edit-file',
      path: op.path,
      edit: op.edit,
      expect: op.expect
    })
    return result.status === 'conflict' ? `conflict ${result.reason}` : 'ok'
  } catch (error) {
    return `refused ${error instanceof Error ? error.message : String(error)}`
  }
}

export const GIT = [
  '---',
  'when: When committing',
  '---',
  '',
  '- Commit as author luanlt15',
  '- Never push to main',
  ''
].join('\n')
export const TESTING = ['---', 'when: When testing', '---', '', '- Run the unit tests', ''].join(
  '\n'
)
