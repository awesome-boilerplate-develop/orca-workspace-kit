import { foldWorkspacePath, ruleFileError } from '../workspace-kit/workspace-repo-folder'
import { WORKSPACE_RULES_DIR } from '../workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupPlanProblem } from './workspace-setup-plan-types'

/** A name that differs from an existing file only by case is ambiguous on some disks: setup never targets it. */
export function caseCollisionProblem(
  file: string,
  existing: readonly { file: string }[]
): WorkspaceSetupPlanProblem | null {
  if (ruleFileError(file)) {
    return null
  }
  const same = existing.filter((rule) => foldWorkspacePath(rule.file) === foldWorkspacePath(file))
  if (same.length === 0 || (same.length === 1 && same[0].file === file)) {
    return null
  }
  return {
    field: `rules.${file}`,
    message: `${file} has the same name as another file in ${WORKSPACE_RULES_DIR}/ apart from capitals; choose another name.`
  }
}
