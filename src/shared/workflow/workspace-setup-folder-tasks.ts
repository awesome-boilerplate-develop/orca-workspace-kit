// Apply tasks that create Orca's folders: `.personal-docs/` and the skeleton (spec section 4, empty folders).
import { GITKEEP_FILE, PERSONAL_DOCS_DIR } from '../workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupApplyTask, WorkspaceSetupPlanInput } from './workspace-setup-plan-types'

/** `.personal-docs/` already there (a plain folder, or the member's own repository) counts as done. */
export function personalDocsTask(input: WorkspaceSetupPlanInput): WorkspaceSetupApplyTask {
  const state = input.facts.paths[PERSONAL_DOCS_DIR]
  const present = state === 'directory' || state === 'git-repo'
  return {
    id: 'personal-docs',
    kind: 'create',
    label: `${PERSONAL_DOCS_DIR}/`,
    target: PERSONAL_DOCS_DIR,
    op: { type: 'create-dir', path: PERSONAL_DOCS_DIR },
    preview: null,
    changed: !present,
    error:
      present || state === 'missing'
        ? null
        : `${PERSONAL_DOCS_DIR} cannot be created: ${state ?? 'not inspected'}.`,
    skippable: true
  }
}

export function workspaceSkeletonTaskId(folder: string): string {
  return `gitkeep:${folder}`
}

/**
 * A skeleton folder (spec 4): created when missing and, while it holds nothing, given an empty `.gitkeep` so the
 * root repo tracks it. `filledByPlan`: this plan writes a file into it, so it needs no `.gitkeep`.
 */
export function skeletonTask(
  input: WorkspaceSetupPlanInput,
  folder: string,
  filledByPlan: boolean
): WorkspaceSetupApplyTask {
  const keep = `${folder}/${GITKEEP_FILE}`
  const state = input.facts.folders?.[folder]
  const needed = state === 'missing' || state === 'empty-directory'
  const error =
    state === undefined
      ? `${folder} was not inspected`
      : needed || state === 'directory'
        ? null
        : `${folder} cannot be created: ${state}.`
  return {
    id: workspaceSkeletonTaskId(folder),
    kind: 'create',
    label: keep,
    target: keep,
    op: { type: 'create-dir', path: folder, gitkeep: true },
    preview: null,
    changed: error !== null || (needed && !filledByPlan),
    error,
    skippable: true
  }
}
