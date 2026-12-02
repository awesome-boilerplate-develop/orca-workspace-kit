// Apply tasks that edit one root file, previewed against the text the host read for Review.
import { checkClaudeAgentsImport } from '../workspace-kit/claude-agents-import'
import { claudeCheckInput } from './workspace-setup-host-ops'
import type { WorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import {
  claudeAgentsImportBlock,
  WORKSPACE_RULES_DIR
} from '../workspace-kit/workspace-managed-blocks'
import type {
  WorkspaceSetupApplyOp,
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlanInput,
  WorkspaceSetupPlanProblem
} from './workspace-setup-plan-types'
import { activeRuleFiles } from './workspace-setup-draft-checks'
import { foldWorkspacePath, ruleFileError } from '../workspace-kit/workspace-repo-folder'
import { ruleFileLineEdits } from './workspace-setup-saved-rules'
import type { WorkspaceSetupRuleFile } from './workspace-setup-draft'
import type { WorkspaceRuleFile } from '../workspace-kit/workspace-rule-file'
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'

type FileTaskArgs = {
  id: string
  label: string
  path: string
  edit: WorkspaceFileEdit
  facts: WorkspaceSetupPlanInput['facts']
  skippable: boolean
}

export function fileTask({
  id,
  label,
  path,
  edit,
  facts,
  skippable
}: FileTaskArgs): WorkspaceSetupApplyTask {
  const file = facts.files[path]
  const base = {
    id,
    label,
    target: path,
    op: { type: 'edit-file' as const, path, edit },
    skippable
  }
  if (!file) {
    return {
      ...base,
      kind: 'modify',
      preview: null,
      changed: true,
      error: `${path} was not inspected`
    }
  }
  if (file.problem) {
    return { ...base, kind: 'modify', preview: null, changed: true, error: file.problem }
  }
  const result = applyWorkspaceFileEdit(file.text, edit)
  return {
    ...base,
    kind: file.text === null ? 'create' : 'modify',
    preview: result.ok ? result.text : null,
    changed: result.ok ? result.changed : true,
    error: result.ok
      ? null
      : `${path}: ${result.error}${result.detail ? ` (${result.detail})` : ''}`
  }
}

/**
 * 3.8, only when the member approved the import. The target is the root Claude file Review saw, pinned by identity;
 * a file that is AGENTS.md itself (a link) or already imports it needs nothing.
 */
export function claudeImportTask(input: WorkspaceSetupPlanInput): WorkspaceSetupApplyTask | null {
  const { claudeCheck, addAgentsImport } = input.draft.agentInstructions
  if (!addAgentsImport || claudeCheck?.status !== 'needs-import') {
    return null
  }
  const rootFiles = input.facts.claude.files.filter((file) => file.location === 'root')
  const target = rootFiles.find((file) => file.fileName === claudeCheck.target)
  const edit: WorkspaceFileEdit = { type: 'marked-block', block: claudeAgentsImportBlock() }
  const base = {
    id: 'claude-import',
    kind: 'modify' as const,
    label: `${claudeCheck.target} (@AGENTS.md)`,
    target: claudeCheck.target,
    skippable: true
  }
  if (!target) {
    return {
      ...base,
      op: { type: 'claude-agents-import', fileName: claudeCheck.target, identity: '', edit },
      preview: null,
      changed: true,
      error: `${claudeCheck.target} is no longer at the workspace root; review setup again.`
    }
  }
  const needed =
    checkClaudeAgentsImport(claudeCheckInput(rootFiles)).status === 'needs-import' &&
    !target.resolvesToAgentsMd
  const result = applyWorkspaceFileEdit(target.content ?? '', edit)
  return {
    ...base,
    op: {
      type: 'claude-agents-import',
      fileName: target.fileName,
      identity: target.identity,
      edit
    },
    preview: needed && result.ok ? result.text : target.content,
    changed: needed && result.ok && result.changed,
    error: result.ok ? null : `${target.fileName}: ${result.error}`
  }
}

/** The `rule-file` edit for one rule, the same at Review and at Apply. */
export function ruleFileEditRule(rule: WorkspaceSetupRuleFile): WorkspaceRuleFile {
  return { when: rule.when, content: rule.content, ...(rule.addLines ? { addLines: true } : {}) }
}

/** `append`: table lines added to a file there at Review (its own host op); never with `createOnly`. */
export function ruleFileOp(
  rule: WorkspaceSetupRuleFile,
  createOnly: boolean,
  append = false
): WorkspaceSetupApplyOp {
  return {
    type: 'rule-file',
    file: rule.file,
    when: rule.when,
    contentSignature: getDiskBaselineSignature(rule.content),
    ...(createOnly ? { createOnly } : {}),
    ...(append && !createOnly ? { append } : {})
  }
}

/** The instructions write, fenced at the host to the text the settings were read from (settings page, reruns). */
export function fencedTo(
  task: WorkspaceSetupApplyTask,
  signature: string | null
): WorkspaceSetupApplyTask {
  return signature && task.op.type === 'edit-file'
    ? { ...task, op: { ...task.op, expect: { kind: 'signature', signature } } }
    : task
}

/**
 * One row per `.workspace/rules/` file Apply writes. A new rule, or one absent at Review, is only ever created; table
 * lines for a file there are added through `append-rule-lines`, which a host that predates it must not be sent.
 */
export function ruleFileTasks(
  input: WorkspaceSetupPlanInput,
  problems: WorkspaceSetupPlanProblem[],
  lineEdits: SavedRuleLineTasks
): WorkspaceSetupApplyTask[] {
  const { facts } = input
  const tasks: WorkspaceSetupApplyTask[] = []
  const lineEdited = new Set(lineEdits.tasks.map((task) => task.id))
  tasks.push(...lineEdits.tasks)
  for (const rule of activeRuleFiles(input.draft)) {
    // A saved file is edited line by line (its new lines ride in that edit), never replaced or appended to whole.
    if (ruleFileError(rule.file) || lineEdited.has(`rule:${rule.file}`)) {
      continue
    }
    const path = `${WORKSPACE_RULES_DIR}/${rule.file}`
    // The row keeps only a signature of the rule text; Apply takes the text from the draft and checks it.
    const task = fileTask({
      id: `rule:${rule.file}`,
      label: path,
      path,
      edit: { type: 'rule-file', rule: ruleFileEditRule(rule) },
      facts,
      skippable: true
    })
    const file = facts.files[path]
    const absent = file?.text === null && file.problem === null
    if (rule.intent === 'create' && file?.text != null) {
      problems.push({
        field: `rules.${rule.file}`,
        message: `${rule.file} already exists in ${WORKSPACE_RULES_DIR}/; choose another name for the new rule.`
      })
    }
    const append = rule.addLines === true && file?.text != null
    if (append && !facts.appendRuleLines) {
      problems.push({
        field: 'host',
        message: `Orca on this workspace’s host is too old to add rules to ${path} without replacing it. Update Orca there.`
      })
    }
    tasks.push({ ...task, op: ruleFileOp(rule, absent || rule.intent === 'create', append) })
  }
  return tasks
}

/** `.workspace/rules/` files a rerun's Rules pane changed, by folded name, that Apply deletes (no rule line left). */
export type SavedRuleLineTasks = { tasks: WorkspaceSetupApplyTask[]; deleted: Set<string> }

/**
 * One row per saved rule file the pane changed: its lines edited, removed or added in place, fenced to the text the
 * rerun started from. A file left with nothing is deleted and its link leaves the instructions (`deleted`).
 */
export function savedRuleLineTasks(
  input: WorkspaceSetupPlanInput,
  problems: WorkspaceSetupPlanProblem[]
): SavedRuleLineTasks {
  const tasks: WorkspaceSetupApplyTask[] = []
  const deleted = new Set<string>()
  const edits = ruleFileLineEdits(input.draft)
  if (edits.length > 0 && !input.facts.ruleLineEdits) {
    problems.push({
      field: 'host',
      message:
        'Orca on this workspace’s host is too old to edit saved rules line by line. Update Orca there.'
    })
  }
  for (const { file, edit } of edits) {
    const path = `${WORKSPACE_RULES_DIR}/${file}`
    const task = fileTask({
      id: `rule:${file}`,
      label: path,
      path,
      edit: { type: 'rule-lines', edit },
      facts: input.facts,
      skippable: true
    })
    const text = input.facts.files[path]?.text ?? null
    const result = text === null ? null : applyWorkspaceFileEdit(text, { type: 'rule-lines', edit })
    const removes = result?.ok === true && result.deleted === true
    if (removes) {
      deleted.add(foldWorkspacePath(file))
    }
    const signature = input.ruleFileBaselines?.[foldWorkspacePath(file)] ?? null
    tasks.push(
      fencedTo(
        removes ? { ...task, label: `Delete ${path}`, preview: null, changed: true } : task,
        signature
      )
    )
  }
  return { tasks, deleted }
}
