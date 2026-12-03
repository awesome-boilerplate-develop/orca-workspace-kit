// Apply tasks that edit one root file, previewed against the text the host read for Review.
import { caseCollisionProblem } from './workspace-setup-rule-name-collisions'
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
import { savedRuleChanges } from './workspace-setup-saved-rules'
import { planRuleFileEdit } from '../workspace-kit/workspace-rule-file-splices'
import type { WorkspaceSetupRuleFile } from './workspace-setup-draft'
import type { WorkspaceRuleFile } from '../workspace-kit/workspace-rule-file'
import type { LiveRuleRequirement } from '../workspace-kit/workspace-live-rule-requirement'
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'

type FileTaskArgs = {
  id: string
  label: string
  path: string
  edit: WorkspaceFileEdit
  facts: WorkspaceSetupPlanInput['facts']
  skippable: boolean
}

/** The host facts with `path` read as `text`: what a later row finds once the rows before it have landed. */
export function factsAfterWrite(
  facts: WorkspaceSetupPlanInput['facts'],
  path: string,
  text: string | null
): WorkspaceSetupPlanInput['facts'] {
  const file = facts.files[path]
  return !file || file.problem !== null
    ? facts
    : { ...facts, files: { ...facts.files, [path]: { problem: null, text } } }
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
  tasks.push(...lineEdits.adds)
  for (const rule of activeRuleFiles(input.draft)) {
    const clash = caseCollisionProblem(rule.file, input.existingRules)
    if (clash) {
      problems.push(clash)
      continue
    }
    // A saved file is edited line by line (its new lines ride in that edit), never replaced or appended to whole.
    if (ruleFileError(rule.file) || lineEdits.edited.has(`rule:${rule.file}`)) {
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
        message: `Aurox on this workspace’s host is too old to add rules to ${path} without replacing it. Update Aurox there.`
      })
    }
    tasks.push({ ...task, op: ruleFileOp(rule, absent || rule.intent === 'create', append) })
  }
  return tasks
}

/**
 * What a rerun's Rules pane changes in saved rule files, as rows in two passes: `adds` (lines edited in place or added,
 * run with the other rule rows) and `removes` (lines taken out, and files left with nothing deleted), which run only
 * once every add has landed, so a moved rule is never gone before its new place is written. `deleted`: folded names of
 * the files Apply deletes (their link leaves the instructions).
 */
export type SavedRuleLineTasks = {
  adds: WorkspaceSetupApplyTask[]
  removes: WorkspaceSetupApplyTask[]
  deleted: Set<string>
  /** Ids of the files edited line by line, which are never replaced or appended to whole. */
  edited: Set<string>
}

/** `fenced` signatures chain: each row expects the text the one before it leaves, and knows its own result. */
export function chainedTo(
  task: WorkspaceSetupApplyTask,
  expected: string | null,
  resultText: string | null
): WorkspaceSetupApplyTask {
  if (!expected || task.op.type !== 'edit-file') {
    return task
  }
  const landed = resultText === null ? {} : { landed: getDiskBaselineSignature(resultText) }
  return {
    ...task,
    op: { ...task.op, expect: { kind: 'signature', signature: expected, ...landed } }
  }
}

/** The places the removed lines' rules moved to, each once: the host re-reads them right before the removal. */
export function movedRequirements(
  changes: readonly { text: string | null; movedTo?: LiveRuleRequirement }[]
): LiveRuleRequirement[] {
  const found = new Map<string, LiveRuleRequirement>()
  for (const { text, movedTo } of changes) {
    if (text === null && movedTo) {
      found.set(`${movedTo.path}\0${movedTo.place}\0${movedTo.text}`, movedTo)
    }
  }
  return [...found.values()]
}

/** The refusal shown at Review when a file has content the saved-rules writer cannot edit without guessing. */
export function unsafeFileProblem(field: string, path: string): WorkspaceSetupPlanProblem {
  return {
    field,
    message: `${path} has content Aurox can't edit safely - edit it by hand or undo the change`
  }
}

export function savedRuleLineTasks(
  input: WorkspaceSetupPlanInput,
  problems: WorkspaceSetupPlanProblem[]
): SavedRuleLineTasks {
  const adds: WorkspaceSetupApplyTask[] = []
  const removes: WorkspaceSetupApplyTask[] = []
  const deleted = new Set<string>()
  const edited = new Set<string>()
  const files = savedRuleChanges(input.draft).files.filter(
    ({ changes, append }) => changes.length > 0 || append.length > 0
  )
  if (files.length > 0 && !input.facts.ruleLineEdits) {
    problems.push({
      field: 'host',
      message:
        'Aurox on this workspace’s host is too old to edit saved rules line by line. Update Aurox there.'
    })
  }
  for (const { file, changes, append } of files) {
    const path = `${WORKSPACE_RULES_DIR}/${file}`
    const baseline = input.ruleFileBaselines?.[foldWorkspacePath(file)] ?? null
    const base = input.facts.files[path]?.text ?? null
    edited.add(`rule:${file}`)
    const plan = base === null ? null : planRuleFileEdit(base, changes, append)
    if (base !== null && plan?.ok !== true) {
      problems.push(unsafeFileProblem(`rules.${file}`, path))
      continue
    }
    const splices = plan?.ok ? plan : { add: [], remove: [], deletes: false }
    let held = base
    let expected = baseline
    if (splices.add.length > 0 || base === null) {
      const task = fileTask({
        id: `rule:${file}`,
        label: path,
        path,
        edit: { type: 'splice-file', splices: splices.add },
        facts: input.facts,
        skippable: true
      })
      adds.push(chainedTo(task, baseline, task.preview))
      if (task.preview !== null && task.changed) {
        held = task.preview
        expected = getDiskBaselineSignature(task.preview)
      }
    }
    if (splices.remove.length === 0) {
      continue
    }
    const requires = movedRequirements(changes)
    const edit = {
      type: 'splice-file' as const,
      splices: splices.remove,
      ...(splices.deletes ? { deleteWhenOwnedEmpty: true } : {}),
      ...(requires.length > 0 ? { requires } : {})
    }
    const task = fileTask({
      id: `rule-remove:${file}`,
      label: path,
      path,
      edit,
      facts: factsAfterWrite(input.facts, path, held),
      skippable: true
    })
    const result = held === null ? null : applyWorkspaceFileEdit(held, edit)
    const removesFile = result?.ok === true && result.deleted === true
    if (removesFile) {
      deleted.add(foldWorkspacePath(file))
    }
    const shown = removesFile
      ? { ...task, kind: 'delete' as const, preview: null, changed: true }
      : task
    removes.push(chainedTo(shown, expected, removesFile ? null : task.preview))
  }
  return { adds, removes, deleted, edited }
}
