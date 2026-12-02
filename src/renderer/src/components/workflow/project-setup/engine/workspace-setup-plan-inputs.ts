import {
  isMissingRuntimePathError,
  statRuntimePath
} from '@/runtime/files/metadata/runtime-file-metadata-client'
import { isGitRepoKind } from '../../../../../../shared/repository/repo-kind'
import type { WorkspaceSetupHostFacts } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import type {
  WorkspaceSetupPlan,
  WorkspaceSetupPlanInput
} from '../../../../../../shared/workflow/workspace-setup-plan'
import {
  buildWorkspaceSetupPlan,
  workspaceSetupInspectRequest
} from '../../../../../../shared/workflow/workspace-setup-plan'
import { inspectInBatches } from '../../../../../../shared/workflow/workspace-setup-inspect-batches'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { readWorkspaceRules } from '../../workspace-kit/workspace-kit-snapshot'
import {
  callWorkspaceSetupHostOp,
  registeredChildRepoPaths,
  workspaceSetupPath,
  WorkspaceSetupHostOutdatedError,
  workspaceSetupHostOutdated,
  workspaceSetupHostSupport,
  type WorkspaceSetupRoot
} from './workspace-setup-root'

/** 5B/5C Review facts, read on the owning host: Git state, actual exclude path, branch/remote, Claude files and version. */
export async function loadWorkspaceSetupHostFacts(
  root: WorkspaceSetupRoot,
  session: Pick<WorkspaceSetupSession, 'draft'>
): Promise<WorkspaceSetupHostFacts> {
  const facts = await inspectInBatches(
    (request) => callWorkspaceSetupHostOp(root, request),
    workspaceSetupInspectRequest(session.draft)
  )
  // A host that predates the folder skeleton cannot create it: refuse at Review, before any row runs.
  if (!facts.folders) {
    throw workspaceSetupHostOutdated()
  }
  return facts
}

/** Everything {@link buildWorkspaceSetupPlan} needs; an SSH host gets an up-front problem and no host call. */
export type WorkspaceSetupPlanSession = Pick<WorkspaceSetupSession, 'draft' | 'detection'> &
  Partial<Pick<WorkspaceSetupSession, 'mode' | 'settingsBaseline'>>

export async function readWorkspaceSetupPlanInput(
  root: WorkspaceSetupRoot,
  session: WorkspaceSetupPlanSession
): Promise<WorkspaceSetupPlanInput> {
  let host = workspaceSetupHostSupport(root)
  let facts = unknownFacts(root)
  if (host.supported) {
    try {
      facts = await loadWorkspaceSetupHostFacts(root, session)
    } catch (error) {
      if (!(error instanceof WorkspaceSetupHostOutdatedError)) {
        throw error
      }
      host = { supported: false, reason: error.message }
    }
  }
  const rules = await readWorkspaceRules(root.files, root.rootPath).catch(() => null)
  return {
    draft: session.draft,
    workspaceName: root.name,
    host,
    facts,
    kindConfirmed: session.detection.status === 'conclusive',
    rootRegisteredAsGit: isGitRepoKind(root.repo),
    registeredRepoPaths: registeredChildRepoPaths(root),
    // The instructions write is fenced to the text the edits started from (settings, or a rerun seeded from it).
    instructionsBaseline: session.settingsBaseline?.instructionsSignature ?? null,
    ruleFileBaselines: session.settingsBaseline?.ruleSignatures ?? {},
    settingsScope: session.mode === 'settings' ? (session.settingsBaseline?.draft ?? null) : null,
    existingRules:
      rules?.status === 'ready'
        ? rules.rules.flatMap((rule) => (rule.when ? [{ file: rule.file, when: rule.when }] : []))
        : []
  }
}

/** Facts for a host Review cannot ask: nothing is known, so every task carries an error and Apply is blocked. */
function unknownFacts(root: WorkspaceSetupRoot): WorkspaceSetupHostFacts {
  return {
    rootPath: root.rootPath,
    git: {
      state: isGitRepoKind(root.repo) ? 'root' : 'none',
      parentRoot: null,
      branch: null,
      remoteUrl: null,
      message: null
    },
    exclude: { state: 'not-applicable', path: null, text: null },
    files: {},
    paths: {},
    clones: {},
    claude: { files: [], version: null }
  }
}

/** The plan Review & Apply shows (5B) and the settings page diffs (5C: keep tasks with `changed`). */
export async function loadWorkspaceSetupPlan(
  root: WorkspaceSetupRoot,
  session: WorkspaceSetupPlanSession
): Promise<WorkspaceSetupPlan> {
  return buildWorkspaceSetupPlan(await readWorkspaceSetupPlanInput(root, session))
}

/** Read-only: whether a root-relative path exists on the host; throws when the host cannot answer. */
export async function workspaceSetupPathExists(
  root: WorkspaceSetupRoot,
  path: string
): Promise<boolean> {
  try {
    await statRuntimePath(root.files, workspaceSetupPath(root, path))
    return true
  } catch (error) {
    if (isMissingRuntimePathError(error)) {
      return false
    }
    throw error
  }
}
