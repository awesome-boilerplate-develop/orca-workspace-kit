// Apply tasks that edit one root file, previewed against the text the host read for Review.
import { checkClaudeAgentsImport } from '../workspace-kit/claude-agents-import'
import { claudeCheckInput } from './workspace-setup-host-ops'
import type { WorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { claudeAgentsImportBlock } from '../workspace-kit/workspace-managed-blocks'
import type {
  WorkspaceSetupApplyOp,
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlanInput
} from './workspace-setup-plan-types'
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

export function ruleFileOp(
  rule: WorkspaceSetupRuleFile,
  createOnly: boolean
): WorkspaceSetupApplyOp {
  return {
    type: 'rule-file',
    file: rule.file,
    when: rule.when,
    contentSignature: getDiskBaselineSignature(rule.content),
    ...(createOnly ? { createOnly } : {})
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
