import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { basename, dirname } from '@/lib/path'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { runtimeTargetForOwnerEnvironment } from '@/runtime/rpc/targets/runtime-client-target'
import { initRuntimeWorkspaceGit } from '@/runtime/source-control/git/runtime-workspace-git-setup-client'
import { upsertAddedRepoWithProjectHostSetup } from '@/components/sidebar/project-admission/completion/add-repo-store-upsert'
import { worktreeRefreshOptions } from '@/components/sidebar/project-admission/host-selection/add-repo-runtime-owner'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { WorkspaceSetupEditResult } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import type { WorkspaceSetupApplyOp } from '../../../../../../shared/workflow/workspace-setup-plan'
import type {
  WorkspaceSetupApplyRun,
  WorkspaceSetupApplyTaskState
} from '../../../../../../shared/workflow/workspace-setup-session'
import { writeRuleFile } from './workspace-setup-rule-file-task'
import { updateTask } from './workspace-setup-apply-state'
import {
  callWorkspaceSetupHostOp,
  registeredChildRepoPaths,
  workspaceSetupPath,
  type WorkspaceSetupRoot
} from './workspace-setup-root'

function store() {
  return useAppStore.getState()
}

/** A compare-and-write conflict is a retryable row: the member's edit is never overwritten. */
export function requireWritten(target: string, result: WorkspaceSetupEditResult): void {
  if (result.status !== 'conflict') {
    return
  }
  if (result.reason === 'baseline') {
    throw new Error(
      translate(
        'workflow.setup.apply.baselineChanged',
        '{{file}} changed on disk since these settings were read. Go back to editing and Reload, then apply again.',
        { file: target }
      )
    )
  }
  if (result.reason === 'destination') {
    throw new Error(
      translate(
        'workflow.setup.apply.destinationChanged',
        'A rule moved by this change is no longer where it was written, so {{file}} keeps its old line. Go back to editing and Reload, then apply again.',
        { file: target }
      )
    )
  }
  if (result.reason === 'exists') {
    throw new Error(
      translate(
        'workflow.setup.apply.fileExists',
        '{{file}} now exists; setup creates it only when it is absent and never overwrites it. Rename or remove it, then Retry.',
        { file: target }
      )
    )
  }
  throw new Error(
    result.reason === 'not-utf8'
      ? translate(
          'workflow.setup.apply.notUtf8',
          '{{file}} is not UTF-8 text; setup will not rewrite it.',
          { file: target }
        )
      : translate(
          'workflow.setup.apply.changedOnDisk',
          '{{file}} changed on disk while setup was writing it. Retry to apply on top of the new text.',
          { file: target }
        )
  )
}

/**
 * Runs one recorded row on the root's own host. Every mutation goes through the host boundary, which re-checks
 * containment (links, `.git`, child repos) at the moment it writes; the root path is the one Review pinned.
 */
export async function executeWorkspaceSetupTask(
  workspaceKey: string,
  root: WorkspaceSetupRoot,
  run: WorkspaceSetupApplyRun,
  task: WorkspaceSetupApplyTaskState
): Promise<void> {
  const op: WorkspaceSetupApplyOp = task.op
  const pinned = run.root.rootPath
  switch (op.type) {
    case 'clone':
      return cloneRepo(workspaceKey, root, pinned, task.id, op)
    case 'register-repos': {
      // A clone this run skipped or did not finish may have left a partial folder; it is not a project.
      const unfinished = new Set(
        run.tasks
          .filter((row) => row.kind === 'clone' && row.status !== 'done')
          .map((row) => row.target)
      )
      return registerRepos(root, pinned, op.paths, unfinished)
    }
    case 'git-init':
      return initRootGit(root)
    case 'create-dir':
      await callWorkspaceSetupHostOp(
        root,
        { op: 'ensure-dir', path: op.path, ...(op.gitkeep ? { gitkeep: true } : {}) },
        pinned
      )
      return
    case 'edit-file':
      return requireWritten(
        op.path,
        await callWorkspaceSetupHostOp(
          root,
          { op: 'edit-file', path: op.path, edit: op.edit, expect: op.expect },
          pinned
        )
      )
    case 'info-exclude':
      return requireWritten(
        task.target,
        await callWorkspaceSetupHostOp(root, { op: 'info-exclude', patterns: op.patterns }, pinned)
      )
    case 'claude-agents-import':
      return requireWritten(
        op.fileName,
        await callWorkspaceSetupHostOp(
          root,
          { op: 'claude-import', fileName: op.fileName, identity: op.identity, edit: op.edit },
          pinned
        )
      )
    case 'rule-file':
      return writeRuleFile(workspaceKey, root, pinned, op)
    case 'skills': {
      const result = await callWorkspaceSetupHostOp(
        root,
        { op: 'skills-apply', repos: op.repos, items: op.items },
        pinned
      )
      updateTask(workspaceKey, run.runId, task.id, { itemResults: result.outcomes })
      break
    }
  }
}

/** `git init` (refused host-side inside another checkout), then the project follows so Source Control works there. */
async function initRootGit(root: WorkspaceSetupRoot): Promise<void> {
  await initRuntimeWorkspaceGit(root.repo)
  if (root.repo.kind === 'git') {
    return
  }
  const converted = await store().updateRepo(
    root.repo.id,
    { kind: 'git' },
    { hostId: getRepoExecutionHostId(root.repo) }
  )
  if (!converted) {
    throw new Error(
      translate(
        'workflow.setup.apply.convertFailed',
        'git init ran, but Aurox could not switch this project to Git. Retry to try again.'
      )
    )
  }
}

/** Clone admission on the host first: absent or empty → clone; a finished matching clone → reuse; else refuse. */
async function cloneRepo(
  workspaceKey: string,
  root: WorkspaceSetupRoot,
  pinned: string,
  taskId: string,
  op: Extract<WorkspaceSetupApplyOp, { type: 'clone' }>
): Promise<void> {
  const admission = await callWorkspaceSetupHostOp(
    root,
    { op: 'clone-admission', path: op.path, url: op.url, branch: op.branch },
    pinned
  )
  if (admission.status === 'refused') {
    throw new Error(admission.reason)
  }
  if (admission.status === 'reusable') {
    return
  }
  const absolute = workspaceSetupPath(root, op.path)
  const progressId = createNonSecureContextUuid()
  const args = {
    url: op.url,
    destination: dirname(absolute),
    folderName: basename(absolute),
    progressId,
    ...(op.branch ? { branch: op.branch } : {})
  }
  const target = runtimeTargetForOwnerEnvironment(root.runtimeEnvironmentId)
  let repo: Repo
  if (target.kind === 'local') {
    // Only this request's phases: another clone (Add Project, a second Apply) never shows here.
    const unsubscribe = window.api.repos.onCloneProgress((data) => {
      if (data.progressId === progressId) {
        store().setWorkspaceSetupTaskLiveProgress(workspaceKey, taskId, {
          phase: data.phase,
          percent: data.percent
        })
      }
    })
    try {
      repo = await window.api.repos.clone(args)
    } finally {
      unsubscribe()
    }
  } else {
    // Paired servers do not stream clone phases; the row shows an indeterminate state.
    store().setWorkspaceSetupTaskLiveProgress(workspaceKey, taskId, {
      phase: 'Cloning',
      percent: null
    })
    repo = (
      await callRuntimeRpc<{ repo: Repo }>(target, 'repo.clone', args, {
        timeoutMs: 10 * 60_000,
        wake: true
      })
    ).repo
  }
  // F5 / D14: the clone is registered by the host; mirror it here like Add Project does.
  const { repo: owned } = upsertAddedRepoWithProjectHostSetup(repo, {
    runtimeEnvironmentId: root.runtimeEnvironmentId
  })
  await store().fetchWorktrees(owned.id, worktreeRefreshOptions(root.runtimeEnvironmentId))
}

/**
 * D14: every included repo is reconciled. Each must be a repository on disk now; one that went missing or is blocked
 * fails the row (never silently left out). A clone this run skipped or did not finish is the one exception: its
 * folder may be partial, so it is not registered (the skipped row already keeps the run in Needs attention).
 */
async function registerRepos(
  root: WorkspaceSetupRoot,
  pinned: string,
  paths: readonly string[],
  unfinishedClones: ReadonlySet<string>
): Promise<void> {
  const expected = paths.filter((path) => !unfinishedClones.has(path))
  if (expected.length === 0) {
    return
  }
  const states = await callWorkspaceSetupHostOp(
    root,
    { op: 'path-states', paths: expected },
    pinned
  )
  const notRepos = expected.filter((path) => states[path] !== 'git-repo')
  if (notRepos.length > 0) {
    throw new Error(
      translate(
        'workflow.setup.apply.repoMissing',
        'Not a repository on disk now: {{paths}}. Rescan or remove them from the list, then Apply again.',
        { paths: notRepos.map((path) => `${path} (${states[path] ?? 'unknown'})`).join(', ') }
      )
    )
  }
  const registered = registeredChildRepoPaths(root)
  const failed: string[] = []
  for (const path of expected.filter((candidate) => !registered.has(candidate))) {
    const repo = await store().addRepoPath(workspaceSetupPath(root, path), 'git', {
      runtimeEnvironmentId: root.runtimeEnvironmentId,
      keepHookTrustWhenRegistered: true,
      quiet: true
    })
    if (!repo) {
      failed.push(path)
      continue
    }
    await store().fetchWorktrees(repo.id, worktreeRefreshOptions(root.runtimeEnvironmentId))
  }
  if (failed.length > 0) {
    throw new Error(
      translate('workflow.setup.apply.registerFailed', 'Could not add {{paths}} to Aurox.', {
        paths: failed.join(', ')
      })
    )
  }
}
