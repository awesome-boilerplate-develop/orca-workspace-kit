// The section editors' contract: the wizard (5B) and the settings page (5C) both render them over one draft.
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import type { WorkspaceSetupHostFacts } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import type {
  WorkspaceSetupPlan,
  WorkspaceSetupPlanProblem
} from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import type { SetupUndoContext } from './SetupUndoControls'

/** What a section reads besides its own value. Facts and plan are null while the host answers. */
export type WorkspaceSetupSectionContext = {
  root: WorkspaceSetupRoot
  /** The whole draft, read-only: Docs lists the repos, Agent Instructions names the agent. */
  draft: WorkspaceSetupDraft
  facts: WorkspaceSetupHostFacts | null
  /** The last plan built, for previews; it may lag the draft by one host read. */
  plan: WorkspaceSetupPlan | null
  /**
   * The problems of this draft, field-addressed (`repos.<path>`, `docs.team.url`…): the shared draft checks run on
   * the current draft, plus the host's problems from a plan built for it. The one source for gating and field errors.
   */
  problems: readonly WorkspaceSetupPlanProblem[]
  /** True once the member tried to move on: field errors show only then (D19). */
  showErrors: boolean
  /** Update mode (3.11): the saved values and how to go back to them. Null or absent in a first-time setup. */
  undo?: SetupUndoContext | null
}

/**
 * One editor: `value` is its slice of the draft; every change the member makes comes back as a typed member edit
 * (6A), which the owner applies with `editWorkspaceSetupDraft` so a later chat plan never overrides it.
 */
export type WorkspaceSetupSectionProps<V> = {
  value: V
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  context: WorkspaceSetupSectionContext
}

/** Problem fields each section owns; the wizard gates its steps with the same lists. */
export const SECTION_PROBLEM_FIELDS = {
  agent: ['agent'],
  repositories: ['repos'],
  repository: ['kind', 'repos'],
  workspaceGit: ['git', 'workspaceGit'],
  localFiles: ['git', 'localFiles'],
  rules: ['rules'],
  skills: ['skills'],
  docs: ['docs']
} as const satisfies Record<string, readonly string[]>

/** The problems a section owns, by `field` prefix (`repos` matches `repos` and `repos.<path>`). */
export function sectionProblems(
  problems: readonly WorkspaceSetupPlanProblem[],
  fields: readonly string[]
): WorkspaceSetupPlanProblem[] {
  return problems.filter((problem) =>
    fields.some((field) => problem.field === field || problem.field.startsWith(`${field}.`))
  )
}

/** The message for one field when errors are shown, with the ids that tie it to its control. */
export function fieldProblem(
  context: Pick<WorkspaceSetupSectionContext, 'problems' | 'showErrors'>,
  field: string
): string | undefined {
  if (!context.showErrors) {
    return undefined
  }
  return context.problems.find((problem) => problem.field === field)?.message
}
