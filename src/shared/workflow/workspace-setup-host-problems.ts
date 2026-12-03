import type {
  WorkspaceSetupPlanInput,
  WorkspaceSetupPlanProblem
} from './workspace-setup-plan-types'

/** Up-front refusals (D19): nothing is written on a host, layout or type setup cannot handle safely. */
export function hostProblems(input: WorkspaceSetupPlanInput): WorkspaceSetupPlanProblem[] {
  const problems: WorkspaceSetupPlanProblem[] = []
  const { git, exclude } = input.facts
  if (!input.host.supported) {
    problems.push({ field: 'host', message: input.host.reason })
  }
  if (!input.kindConfirmed) {
    problems.push({
      field: 'kind',
      message:
        'Aurox could not finish scanning this folder, so the workspace type is not known. Rescan, or choose multi-repo or single-repo.'
    })
  }
  if (git.state === 'unavailable') {
    problems.push({
      field: 'git',
      message: `Git could not check this folder${git.message ? `: ${git.message}` : '.'} Retry when Git works here.`
    })
  }
  if (input.draft.kind === 'multi-repo' && git.state === 'inside-parent') {
    problems.push({
      field: 'workspaceGit',
      message: `This folder is inside the repository at ${git.parentRoot ?? 'a parent folder'}. Setup does not create a repository inside another one: add the parent folder, or move this folder out.`
    })
  }
  if (input.draft.kind === 'single-repo') {
    if (git.state !== 'root') {
      problems.push({
        field: 'kind',
        message:
          'This folder is not the top of a Git repository, so it cannot be set up as a single repo.'
      })
    } else if (exclude.state !== 'own') {
      problems.push({
        field: 'localFiles',
        message:
          exclude.state === 'symlink'
            ? '.git/info/exclude is a link; setup does not write through links.'
            : "This repository keeps its Git metadata outside the folder (a linked worktree or separate git dir). Setup cannot keep .workspace/ and .personal-docs/ out of the team's Git there."
      })
    }
  }
  return problems
}
