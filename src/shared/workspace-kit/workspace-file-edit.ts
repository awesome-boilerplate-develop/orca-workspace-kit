import type { MarkedBlockSpec } from './marked-block'
import { upsertMarkedBlock } from './marked-block'
import type { WorkspaceInstructionsUpdate } from './workspace-instructions'
import { writeWorkspaceInstructions } from './workspace-instructions'
import type { WorkspaceRuleFile } from './workspace-rule-file'
import { writeWorkspaceRuleFile } from './workspace-rule-file'

/** A serializable change to one workspace file; Apply re-runs it on the file's text read just before writing. */
export type WorkspaceFileEdit =
  | { type: 'marked-block'; block: MarkedBlockSpec }
  | { type: 'instructions'; update: WorkspaceInstructionsUpdate }
  | { type: 'rule-file'; rule: WorkspaceRuleFile }

export type WorkspaceFileEditResult =
  | { ok: true; text: string; changed: boolean }
  | { ok: false; error: string; detail?: string }

/** `existing === null` means the file does not exist yet. Text outside Orca's parts is never touched. */
export function applyWorkspaceFileEdit(
  existing: string | null,
  edit: WorkspaceFileEdit
): WorkspaceFileEditResult {
  switch (edit.type) {
    case 'marked-block': {
      const result = upsertMarkedBlock(existing, edit.block)
      return result.ok ? { ok: true, text: result.text, changed: result.changed } : result
    }
    case 'instructions':
      return writeWorkspaceInstructions(existing, edit.update)
    case 'rule-file': {
      const result = writeWorkspaceRuleFile(existing, edit.rule)
      return result.ok ? { ok: true, text: result.text, changed: result.text !== existing } : result
    }
  }
}
