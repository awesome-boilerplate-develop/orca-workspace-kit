// Draft + host facts → ordered Apply tasks (add-workspace spec 3.9). Pure: the host reads, the runner writes.
import { WORKSPACE_ROOT_REPO_PATH } from '../workspace-kit/workspace-instructions-config'
import {
  AGENTS_MD_FILE,
  agentsMdBlock,
  GITIGNORE_FILE,
  PERSONAL_DOCS_DIR,
  PERSONAL_DOCS_STORIES_DIR,
  WORKSPACE_INSTRUCTIONS_PATH,
  WORKSPACE_RULES_DIR,
  WORKSPACE_SETUP_DRAFT_DIR,
  WORKSPACE_SKELETON_DIRS,
  workspaceGitignoreBlock
} from '../workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupDraft, WorkspaceSetupDraftRepo } from './workspace-setup-draft'
import { includedDraftRepos, workspaceConfigFromDraft } from './workspace-setup-draft'
import { ruleFileError } from '../workspace-kit/workspace-repo-folder'
import { activeRuleFiles, checkDraft } from './workspace-setup-draft-checks'
import type { WorkspaceTeamDocsCloneTarget } from './workspace-setup-draft-checks'
import { cloneTask, singleRepoTasks, teamCloneTasks } from './workspace-setup-clone-tasks'
import { instructionsTasks } from './workspace-setup-instructions-tasks'
import { skillTasks } from './workspace-setup-skill-tasks'
import { checkSkillsDraft } from './workspace-setup-skills-draft'
import {
  claudeImportTask,
  fileTask,
  ruleFileTasks,
  savedRuleLineTasks
} from './workspace-setup-file-tasks'
import { savedRuleFileNames } from './workspace-setup-saved-rules'
import { personalDocsTask, skeletonTask } from './workspace-setup-folder-tasks'
import { hostProblems } from './workspace-setup-host-problems'
import { orcaIgnoredRepoPaths } from './workspace-setup-ignore-lines'
import { scopeToSettingsChanges } from './workspace-settings-changes'
import type { WorkspaceSetupHostOp } from './workspace-setup-host-ops'
import type {
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlan,
  WorkspaceSetupPlanInput
} from './workspace-setup-plan-types'

export type * from './workspace-setup-plan-types'

/** What the `inspect` host op must read for this draft: every file the plan edits and every folder it creates. */
export function workspaceSetupInspectRequest(
  draft: WorkspaceSetupDraft
): Extract<WorkspaceSetupHostOp, { op: 'inspect' }> {
  const { teamClones } = checkDraft(draft)
  const clones = [
    ...includedDraftRepos(draft).flatMap((repo) =>
      repo.clone && draft.kind === 'multi-repo'
        ? [{ path: repo.path, url: repo.clone.url, branch: repo.clone.branch }]
        : []
    ),
    ...teamClones.map(({ field: _field, ...clone }) => clone)
  ]
  return {
    op: 'inspect',
    files: [
      ...(draft.kind === 'multi-repo' ? [GITIGNORE_FILE] : []),
      WORKSPACE_INSTRUCTIONS_PATH,
      ...[...activeRuleFiles(draft).map((rule) => rule.file), ...savedRuleFileNames(draft)].flatMap(
        (file, index, files) =>
          ruleFileError(file) || files.indexOf(file) !== index
            ? []
            : [`${WORKSPACE_RULES_DIR}/${file}`]
      ),
      AGENTS_MD_FILE
    ],
    paths: [PERSONAL_DOCS_DIR, WORKSPACE_SETUP_DRAFT_DIR],
    folders: [...WORKSPACE_SKELETON_DIRS],
    clones,
    ...(draft.kind === 'multi-repo'
      ? { agentsMdRepos: includedDraftRepos(draft).map((repo) => repo.path) }
      : {})
  }
}

function multiRepoTasks(
  input: WorkspaceSetupPlanInput,
  repoPaths: readonly string[],
  teamClones: readonly WorkspaceTeamDocsCloneTarget[],
  skillPrefixes: readonly string[]
): WorkspaceSetupApplyTask[] {
  const { draft, facts } = input
  const tasks: WorkspaceSetupApplyTask[] = []
  for (const repo of includedDraftRepos(draft)) {
    if (repo.clone && repoPaths.includes(repo.path)) {
      tasks.push(
        cloneTask(
          `clone:${repo.path}`,
          `Clone ${repo.path}`,
          { path: repo.path, ...repo.clone },
          input
        )
      )
    }
  }
  tasks.push(...teamCloneTasks(input, teamClones))
  const registered = [...repoPaths, ...teamClones.map((clone) => clone.path)]
  if (registered.length > 0) {
    tasks.push({
      id: 'register-repos',
      kind: 'register',
      label: 'Add the repositories to Aurox',
      target: WORKSPACE_ROOT_REPO_PATH,
      op: { type: 'register-repos', paths: registered },
      preview: null,
      changed: registered.some((path) => !input.registeredRepoPaths.has(path)),
      error: null,
      skippable: true
    })
  }
  // No Git yet, or Git now (an earlier init) while Orca still lists the root as a folder: init is a no-op there
  // and the row switches the project to Git.
  if (facts.git.state === 'none' || (facts.git.state === 'root' && !input.rootRegisteredAsGit)) {
    tasks.push({
      id: 'git-init',
      kind: 'run',
      label: facts.git.state === 'none' ? 'git init' : 'Switch the project to Git',
      target: WORKSPACE_ROOT_REPO_PATH,
      op: { type: 'git-init' },
      preview: null,
      changed: true,
      error: null,
      skippable: false
    })
  }
  // A repo the member's own rules ignore needs no line; one only Orca's block ignores keeps its line. A saved
  // repo never classified here (settings page) keeps whatever Orca's block says about it.
  const orcaListed = orcaIgnoredRepoPaths(facts.files[GITIGNORE_FILE]?.text ?? null)
  const needsLine = (repo: WorkspaceSetupDraftRepo): boolean =>
    orcaListed.has(repo.path) ||
    repo.ignoredByRoot === false ||
    (repo.ignoredByRoot === null && repo.fromConfig !== true)
  // Lines already in Orca's block keep their order; new ones follow in draft order (a membership change moves nothing).
  const listedOrder = [...orcaListed]
  const rank = (path: string): number => {
    const at = listedOrder.indexOf(path)
    return at === -1 ? listedOrder.length : at
  }
  const ignored = includedDraftRepos(draft)
    .filter((repo) => repoPaths.includes(repo.path) && needsLine(repo))
    .map((repo) => repo.path)
    .sort((left, right) => rank(left) - rank(right))
  tasks.push(
    fileTask({
      id: 'gitignore',
      label: GITIGNORE_FILE,
      path: GITIGNORE_FILE,
      edit: {
        type: 'marked-block',
        block: workspaceGitignoreBlock(
          [...ignored, ...teamClones.map((clone) => clone.path)],
          skillPrefixes
        )
      },
      facts,
      skippable: true
    })
  )
  return tasks
}

/**
 * 3.9 order. Multi-repo: clone repos, clone team docs, register repos, `git init` + `.gitignore`, `.personal-docs/`
 * (+ `stories/`), instructions, rules (+ `.gitkeep`), `AGENTS.md`. Single-repo: `.git/info/exclude`, team docs clones, `.personal-docs/`
 * (+ `stories/`), `.workspace/` (+ `rules/.gitkeep`), `AGENTS.md`.
 * Both then add the 3.8 `@AGENTS.md` import when approved. Removing `.workspace/setup/` drafts is not a row: it runs
 * only once the run is known complete (D5).
 */
export function buildWorkspaceSetupPlan(planInput: WorkspaceSetupPlanInput): WorkspaceSetupPlan {
  // A hand-named file the generated links cannot name (`local:notes.md`) stays out of them and keeps its bytes.
  const input = {
    ...planInput,
    existingRules: planInput.existingRules.filter((rule) => ruleFileError(rule.file) === null)
  }
  const { draft, facts } = input
  const { problems, repoPaths, teamClones } = checkDraft(draft, input.savedDraft)
  problems.unshift(...hostProblems(input))
  const config = workspaceConfigFromDraft(draft, { agentLinkMode: facts.skills?.agentLinkMode })
  problems.push(
    ...checkSkillsDraft(
      draft.kind,
      draft.skills,
      new Set(includedDraftRepos(draft).map((r) => r.path))
    )
  )
  const tasks: WorkspaceSetupApplyTask[] =
    draft.kind === 'multi-repo'
      ? multiRepoTasks(
          input,
          repoPaths,
          teamClones,
          config.repos.flatMap((repo) => (repo.skillPrefix ? [repo.skillPrefix] : []))
        )
      : singleRepoTasks(input, teamClones)
  tasks.push(personalDocsTask(input))
  // The member's own `.personal-docs` repository is theirs to lay out: setup never writes inside it (D3).
  if (facts.paths[PERSONAL_DOCS_DIR] !== 'git-repo') {
    tasks.push(skeletonTask(input, PERSONAL_DOCS_STORIES_DIR))
  }
  // An occupied team-docs destination is the Docs step's to fix (the folder field), not a row to fail at Apply.
  for (const teamClone of teamClones) {
    const admission = facts.clones[teamClone.path]
    if (admission?.status === 'refused') {
      problems.push({
        field: `${teamClone.field}.repo`,
        message: `${teamClone.path}: ${admission.reason}`
      })
    }
  }

  const lineTasks = savedRuleLineTasks(input, problems)
  const { first, cleanup, patched, ready } = instructionsTasks(
    input,
    config,
    lineTasks.deleted,
    problems
  )
  if (
    patched &&
    (first.changed || cleanup?.changed) &&
    !facts.ruleLineEdits &&
    input.host.supported
  ) {
    problems.push({
      field: 'host',
      message:
        'Aurox on this workspace’s host is too old to update its instructions without rewriting them. Update Aurox there.'
    })
  }
  tasks.push(first)
  const ruleRows = ruleFileTasks(input, problems, lineTasks)
  tasks.push(...ruleRows)
  // After the rule rows: the host checks the folder when this row runs, so a skipped rule still leaves `.gitkeep`.
  tasks.push(skeletonTask(input, WORKSPACE_RULES_DIR))
  const written = [first.id, ...ruleRows.map((task) => task.id)]
  // The copies and links of 3.6b, after the rules and before AGENTS.md (3.9).
  tasks.push(...skillTasks(input, config, problems))
  // Removals run last, each only once everything that writes lines has landed (a moved rule is never gone first).
  tasks.push(...lineTasks.removes.map((task) => ({ ...task, needs: written })))
  if (cleanup) {
    tasks.push({
      ...cleanup,
      needs: [...written, ...lineTasks.removes.map((task) => task.id)]
    })
  }
  tasks.push(
    fileTask({
      id: 'agents-md',
      label: AGENTS_MD_FILE,
      path: AGENTS_MD_FILE,
      edit: { type: 'marked-block', block: agentsMdBlock() },
      facts,
      skippable: false
    })
  )
  const claude = claudeImportTask(input)
  if (claude) {
    tasks.push(claude)
  }
  return {
    tasks: input.settingsScope ? scopeToSettingsChanges(tasks, input.settingsScope, draft) : tasks,
    config,
    instructionsPreview:
      problems.length === 0 && ready ? (cleanup?.preview ?? first.preview) : null,
    problems
  }
}

/**
 * What the member reviewed: every task's intent, target, state and preview, and the instructions text. Apply
 * compares it with the plan it builds, so a draft or disk change after Review asks for another look.
 */
export function workspaceSetupPlanSignature(plan: WorkspaceSetupPlan): string {
  return JSON.stringify({
    tasks: plan.tasks.map((task) => [
      task.id,
      task.kind,
      task.target,
      task.changed,
      task.error,
      task.preview,
      task.op
    ]),
    instructions: plan.instructionsPreview,
    problems: plan.problems.map((problem) => problem.field)
  })
}
