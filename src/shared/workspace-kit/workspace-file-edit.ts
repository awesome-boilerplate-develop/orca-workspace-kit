import type { MarkedBlockSpec } from './marked-block'
import { upsertMarkedBlock } from './marked-block'
import type { WorkspaceInstructionsUpdate } from './workspace-instructions'
import { writeWorkspaceInstructions } from './workspace-instructions'
import type { WorkspaceRuleFile } from './workspace-rule-file'
import { isOwnedEmptyRuleFile, writeWorkspaceRuleFile } from './workspace-rule-file'
import type { FileSplice } from './workspace-file-splices'
import { applyFileSplices } from './workspace-file-splices'
import type { LiveRuleRequirement } from './workspace-live-rule-requirement'

/** A serializable change to one workspace file; Apply re-runs it on the file's text read just before writing. */
export type WorkspaceFileEdit =
  | { type: 'marked-block'; block: MarkedBlockSpec }
  | { type: 'instructions'; update: WorkspaceInstructionsUpdate }
  | { type: 'rule-file'; rule: WorkspaceRuleFile }
  /**
   * Exact byte ranges replaced in a file there (planned against the text the member's edits started from); the file
   * goes away only when `deleteWhenOwnedEmpty` and what is left is exactly Aurox's own empty rule file.
   */
  | {
      type: 'splice-file'
      splices: FileSplice[]
      deleteWhenOwnedEmpty?: boolean
      /** The instructions' config these splices leave in the file: what Apply checks the file holds when it ends. */
      intendedConfig?: unknown
      /** Moved rules' new places, re-read by the host right before these splices run (removals only). */
      requires?: LiveRuleRequirement[]
    }

export type WorkspaceFileEditResult =
  | { ok: true; text: string; changed: boolean; deleted?: boolean }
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
    case 'splice-file': {
      // A file a rerun edits is there; one gone since is a conflict the host reports, not a file to create.
      if (existing === null) {
        return { ok: false, error: 'missing-file' }
      }
      const text = applyFileSplices(existing, edit.splices)
      if (text === null) {
        return {
          ok: false,
          error: 'stale-edit',
          detail: 'the file no longer holds the planned lines'
        }
      }
      return edit.deleteWhenOwnedEmpty && isOwnedEmptyRuleFile(text)
        ? { ok: true, text: '', changed: true, deleted: true }
        : { ok: true, text, changed: text !== existing }
    }
  }
}
