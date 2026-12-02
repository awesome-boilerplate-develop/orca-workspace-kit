// The instructions rows of a rerun or the settings page: Apply patches the lines the Rules pane and the settings
// changed in the file's generated block and leaves every other byte alone (an unchanged block is not rewritten).
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import type { WorkspaceRuleLink } from '../workspace-kit/workspace-instructions-body'
import { renderWorkspaceInstructionsBody } from '../workspace-kit/workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from '../workspace-kit/workspace-instructions-config'
import { diffBlockLines, withBlockLineAdditions } from '../workspace-kit/workspace-block-line-patch'
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../workspace-kit/workspace-managed-blocks'
import { chainedTo, factsAfterWrite, fileTask } from './workspace-setup-file-tasks'
import type { WorkspaceSetupApplyTask, WorkspaceSetupPlanInput } from './workspace-setup-plan-types'

export type InstructionsTasks = {
  /** The write patches the file's block (a host that predates that would rewrite it whole). */
  patched: boolean
  first: WorkspaceSetupApplyTask
  /** Drops the lines the table removed or moved away and the links of deleted files, after the rule rows ran. */
  cleanup: WorkspaceSetupApplyTask | null
}

/** What regenerating the block from what the file holds now gives: the baseline a change is measured from. */
function blockAsSaved(input: WorkspaceSetupPlanInput): string[] | null {
  const text = input.facts.files[WORKSPACE_INSTRUCTIONS_PATH]?.text
  const parsed = text ? readWorkspaceInstructions(text) : null
  if (!parsed?.ok || parsed.generatedLines === null) {
    return null
  }
  const rules: WorkspaceRuleLink[] = [...input.existingRules].sort((a, b) =>
    a.file.localeCompare(b.file)
  )
  try {
    return renderWorkspaceInstructionsBody({
      workspaceName: input.workspaceName,
      config: parsed.config,
      rules,
      docLinks: parsed.docLinks,
      alwaysLines: parsed.alwaysLines
    })
  } catch {
    return null
  }
}

export function instructionsTasks(
  input: WorkspaceSetupPlanInput,
  config: WorkspaceInstructionsConfig,
  generated: string[] | null
): InstructionsTasks {
  const path = WORKSPACE_INSTRUCTIONS_PATH
  const baseline = input.instructionsBaseline ?? null
  const before = generated && baseline ? blockAsSaved(input) : null
  const diff = before && generated ? diffBlockLines(before, generated) : null
  const mid = before && diff ? withBlockLineAdditions(before, diff) : null
  const cleaning = diff !== null && mid !== null && diff.removed.size > 0
  const common = { id: 'instructions', label: path, path, facts: input.facts, skippable: false }
  const first = fileTask({
    ...common,
    edit: {
      type: 'instructions',
      update: {
        config,
        generatedLines: (cleaning ? mid : generated) ?? [],
        ...(before && diff ? { patchFrom: before } : {})
      }
    }
  })
  const firstTask = chainedTo(first, baseline, first.preview)
  if (!cleaning || !generated) {
    return { patched: before !== null && diff !== null, first: firstTask, cleanup: null }
  }
  const held = first.preview !== null && first.changed ? first.preview : null
  const file = input.facts.files[path]
  const cleanup = fileTask({
    ...common,
    id: 'instructions-cleanup',
    edit: { type: 'instructions', update: { config, generatedLines: generated, patchFrom: mid } },
    facts: factsAfterWrite(input.facts, path, held ?? file?.text ?? null)
  })
  const expected = held === null ? baseline : getDiskBaselineSignature(held)
  return { patched: true, first: firstTask, cleanup: chainedTo(cleanup, expected, cleanup.preview) }
}
