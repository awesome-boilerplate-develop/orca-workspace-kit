// Apply rows that clone a repository: a repo row's clone, team docs clones, and a single repository's exclude row.
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { LOCAL_EXCLUDE_FILE, localExcludeBlock } from '../workspace-kit/workspace-managed-blocks'
import type {
  WorkspaceSetupCloneTarget,
  WorkspaceTeamDocsCloneTarget
} from './workspace-setup-draft-checks'
import { TEAM_DOCS_FIELD } from './workspace-setup-draft-checks'
import type { WorkspaceSetupApplyTask, WorkspaceSetupPlanInput } from './workspace-setup-plan-types'

export function cloneTask(
  id: string,
  label: string,
  clone: WorkspaceSetupCloneTarget,
  input: WorkspaceSetupPlanInput
): WorkspaceSetupApplyTask {
  const admission = input.facts.clones[clone.path]
  return {
    id,
    kind: 'clone',
    label,
    target: clone.path,
    op: { type: 'clone', ...clone },
    preview: null,
    changed: admission?.status !== 'reusable',
    error: !admission
      ? `${clone.path} was not inspected`
      : admission.status === 'refused'
        ? admission.reason
        : null,
    skippable: true
  }
}

/** The whole-workspace docs clone keeps its original row id; each repository's docs clone is named by its folder. */
function teamCloneTaskId(clone: WorkspaceTeamDocsCloneTarget): string {
  return clone.field === TEAM_DOCS_FIELD ? 'clone-team-docs' : `clone-team-docs:${clone.path}`
}

export function teamCloneTasks(
  input: WorkspaceSetupPlanInput,
  teamClones: readonly WorkspaceTeamDocsCloneTarget[],
  needs?: string[]
): WorkspaceSetupApplyTask[] {
  return teamClones.map(({ field: _field, ...clone }, index) => ({
    ...cloneTask(
      teamCloneTaskId(teamClones[index]),
      `Clone team docs into ${clone.path}`,
      clone,
      input
    ),
    ...(needs ? { needs } : {})
  }))
}

function singleRepoTask(
  input: WorkspaceSetupPlanInput,
  cloneFolders: readonly string[]
): WorkspaceSetupApplyTask {
  const { exclude } = input.facts
  const block = localExcludeBlock(cloneFolders)
  const preview =
    exclude.state === 'own'
      ? applyWorkspaceFileEdit(exclude.text, { type: 'marked-block', block })
      : null
  return {
    id: 'info-exclude',
    kind: exclude.text === null ? 'create' : 'modify',
    label: LOCAL_EXCLUDE_FILE,
    target: exclude.path ?? LOCAL_EXCLUDE_FILE,
    op: { type: 'info-exclude', patterns: [...block.lines] },
    preview: preview?.ok ? preview.text : null,
    changed: preview?.ok ? preview.changed : true,
    error: preview && !preview.ok ? `${LOCAL_EXCLUDE_FILE}: ${preview.error}` : null,
    skippable: false
  }
}

/** One repository: the clone's folder is excluded first, and no clone runs unless that row did. */
export function singleRepoTasks(
  input: WorkspaceSetupPlanInput,
  teamClones: readonly WorkspaceTeamDocsCloneTarget[]
): WorkspaceSetupApplyTask[] {
  const exclude = singleRepoTask(
    input,
    teamClones.map((clone) => clone.path)
  )
  return [exclude, ...teamCloneTasks(input, teamClones, [exclude.id])]
}
