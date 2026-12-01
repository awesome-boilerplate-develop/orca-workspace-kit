// Draft + host facts → ordered Apply tasks (add-workspace spec 3.9). Pure: the host reads, the runner writes.
import { applyWorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import { renderWorkspaceInstructionsBody } from '../workspace-kit/workspace-instructions-body'
import { WORKSPACE_ROOT_REPO_PATH } from '../workspace-kit/workspace-instructions-config'
import {
  AGENTS_MD_FILE,
  agentsMdBlock,
  GITIGNORE_FILE,
  LOCAL_EXCLUDE_FILE,
  LOCAL_EXCLUDE_PATTERNS,
  localExcludeBlock,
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
import { activeRuleFiles, checkDraft, rulesForBody } from './workspace-setup-draft-checks'
import type { WorkspaceSetupCloneTarget } from './workspace-setup-draft-checks'
import {
  claudeImportTask,
  fencedTo,
  fileTask,
  ruleFileEditRule,
  ruleFileOp
} from './workspace-setup-file-tasks'
import { ruleTableOutputs } from './workspace-setup-rule-outputs'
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
  const { teamClone } = checkDraft(draft)
  const clones = [
    ...includedDraftRepos(draft).flatMap((repo) =>
      repo.clone && draft.kind === 'multi-repo'
        ? [{ path: repo.path, url: repo.clone.url, branch: repo.clone.branch }]
        : []
    ),
    ...(teamClone ? [teamClone] : [])
  ]
  return {
    op: 'inspect',
    files: [
      ...(draft.kind === 'multi-repo' ? [GITIGNORE_FILE] : []),
      WORKSPACE_INSTRUCTIONS_PATH,
      ...activeRuleFiles(draft).flatMap((rule) =>
        ruleFileError(rule.file) ? [] : [`${WORKSPACE_RULES_DIR}/${rule.file}`]
      ),
      AGENTS_MD_FILE
    ],
    paths: [PERSONAL_DOCS_DIR, WORKSPACE_SETUP_DRAFT_DIR],
    folders: [...WORKSPACE_SKELETON_DIRS],
    clones
  }
}

function cloneTask(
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

function multiRepoTasks(
  input: WorkspaceSetupPlanInput,
  repoPaths: readonly string[],
  teamClone: WorkspaceSetupCloneTarget | null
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
  if (teamClone) {
    tasks.push(
      cloneTask('clone-team-docs', `Clone team docs into ${teamClone.path}`, teamClone, input)
    )
  }
  const registered = [...repoPaths, ...(teamClone ? [teamClone.path] : [])]
  if (registered.length > 0) {
    tasks.push({
      id: 'register-repos',
      kind: 'register',
      label: 'Add the repositories to Orca',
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
        block: workspaceGitignoreBlock(teamClone ? [...ignored, teamClone.path] : ignored)
      },
      facts,
      skippable: true
    })
  )
  return tasks
}

function singleRepoTask(input: WorkspaceSetupPlanInput): WorkspaceSetupApplyTask {
  const { exclude } = input.facts
  const preview =
    exclude.state === 'own'
      ? applyWorkspaceFileEdit(exclude.text, { type: 'marked-block', block: localExcludeBlock() })
      : null
  return {
    id: 'info-exclude',
    kind: exclude.text === null ? 'create' : 'modify',
    label: LOCAL_EXCLUDE_FILE,
    target: exclude.path ?? LOCAL_EXCLUDE_FILE,
    op: { type: 'info-exclude', patterns: [...LOCAL_EXCLUDE_PATTERNS] },
    preview: preview?.ok ? preview.text : null,
    changed: preview?.ok ? preview.changed : true,
    error: preview && !preview.ok ? `${LOCAL_EXCLUDE_FILE}: ${preview.error}` : null,
    skippable: false
  }
}

/**
 * 3.9 order. Multi-repo: clone repos, clone team docs, register repos, `git init` + `.gitignore`, `.personal-docs/`
 * (+ `stories/`), instructions, rules (+ `.gitkeep`), `AGENTS.md`. Single-repo: `.git/info/exclude`, `.personal-docs/`
 * (+ `stories/`), `.workspace/` (+ `rules/.gitkeep`), `AGENTS.md`.
 * Both then add the 3.8 `@AGENTS.md` import when approved. Removing `.workspace/setup/` drafts is not a row: it runs
 * only once the run is known complete (D5).
 */
export function buildWorkspaceSetupPlan(input: WorkspaceSetupPlanInput): WorkspaceSetupPlan {
  const { draft, facts } = input
  const { problems, repoPaths, teamClone } = checkDraft(draft)
  problems.unshift(...hostProblems(input))
  const config = workspaceConfigFromDraft(draft)
  const tasks: WorkspaceSetupApplyTask[] =
    draft.kind === 'multi-repo'
      ? multiRepoTasks(input, repoPaths, teamClone)
      : [singleRepoTask(input)]
  tasks.push(personalDocsTask(input))
  // The member's own `.personal-docs` repository is theirs to lay out: setup never writes inside it (D3).
  if (facts.paths[PERSONAL_DOCS_DIR] !== 'git-repo') {
    tasks.push(skeletonTask(input, PERSONAL_DOCS_STORIES_DIR))
  }
  // An occupied team-docs destination is the Docs step's to fix (the folder field), not a row to fail at Apply.
  const teamAdmission = teamClone ? facts.clones[teamClone.path] : undefined
  if (teamClone && teamAdmission?.status === 'refused') {
    problems.push({
      field: 'docs.team.repo',
      message: `${teamClone.path}: ${teamAdmission.reason}`
    })
  }

  const table = ruleTableOutputs(draft)
  let generatedLines: string[] | null = null
  try {
    generatedLines = renderWorkspaceInstructionsBody({
      workspaceName: input.workspaceName,
      config,
      rules: rulesForBody(draft, input.existingRules),
      docLinks: [...draft.docs.links, ...table.docLinks],
      alwaysLines: [...(draft.rules.alwaysLines ?? []), ...table.alwaysLines]
    })
  } catch (error) {
    problems.push({
      field: 'docs',
      message: error instanceof Error ? error.message : String(error)
    })
  }
  const instructions = fileTask({
    id: 'instructions',
    label: WORKSPACE_INSTRUCTIONS_PATH,
    path: WORKSPACE_INSTRUCTIONS_PATH,
    edit: { type: 'instructions', update: { config, generatedLines: generatedLines ?? [] } },
    facts,
    skippable: false
  })
  tasks.push(fencedTo(instructions, input.instructionsBaseline ?? null))
  for (const rule of activeRuleFiles(draft)) {
    if (!ruleFileError(rule.file)) {
      const path = `${WORKSPACE_RULES_DIR}/${rule.file}`
      // The row keeps only a signature of the rule text; Apply takes the text from the draft and checks it.
      const task = fileTask({
        id: `rule:${rule.file}`,
        label: path,
        path,
        edit: { type: 'rule-file', rule: ruleFileEditRule(rule) },
        facts,
        skippable: true
      })
      // A new rule, or one absent at Review, is only ever created: a file there is a collision, not a target.
      const file = facts.files[path]
      const absent = file?.text === null && file.problem === null
      if (rule.intent === 'create' && file?.text != null) {
        problems.push({
          field: `rules.${rule.file}`,
          message: `${rule.file} already exists in ${WORKSPACE_RULES_DIR}/; choose another name for the new rule.`
        })
      }
      tasks.push({ ...task, op: ruleFileOp(rule, absent || rule.intent === 'create') })
    }
  }
  // After the rule rows: the host checks the folder when this row runs, so a skipped rule still leaves `.gitkeep`.
  tasks.push(skeletonTask(input, WORKSPACE_RULES_DIR))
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
      problems.length === 0 && generatedLines !== null ? instructions.preview : null,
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
