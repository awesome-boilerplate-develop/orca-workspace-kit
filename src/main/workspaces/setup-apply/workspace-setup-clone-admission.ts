import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { GitRuntimeOptions } from '../../git/command-runner/git-runtime-options'
import { getClonePathComparisonKey } from '../../git/repositories/cloning/repo-clone-path'
import { isClonePathBusy } from '../../ipc/repos/clone-path-lock'
import { cloneBranchError } from '../../../shared/git/clone/clone-target-check'
import {
  sameCloneOrigin,
  workspaceCloneUrlError
} from '../../../shared/workspace-kit/workspace-relative-path'
import type {
  WorkspaceSetupCloneAdmission,
  WorkspaceSetupCloneRequest
} from '../../../shared/workflow/workspace-setup-host-ops'
import { sanitizeSetupUrl } from '../../../shared/workflow/workspace-setup-url'
import {
  hasGitEntry,
  lstatOrNull,
  resolveContainedPath,
  WorkspaceSetupRefusal
} from './workspace-setup-containment'
import { gitText, samePath } from './workspace-setup-host-reads'

/** Clone admission (3.9): the destination must be absent or empty, or already be a finished clone of the same request. */
export async function admitClone(
  root: string,
  request: WorkspaceSetupCloneRequest,
  options: GitRuntimeOptions
): Promise<WorkspaceSetupCloneAdmission> {
  const urlError = workspaceCloneUrlError(request.url)
  const branchError = request.branch ? cloneBranchError(request.branch) : null
  if (urlError || branchError) {
    return { status: 'refused', reason: urlError ?? branchError ?? '' }
  }
  let target
  try {
    target = await resolveContainedPath(root, request.path, { targetMayBeRepo: true })
  } catch (error) {
    if (error instanceof WorkspaceSetupRefusal) {
      return { status: 'refused', reason: error.message }
    }
    throw error
  }
  if (!target.existing) {
    return { status: 'absent' }
  }
  if (!target.existing.isDirectory()) {
    return { status: 'refused', reason: `${request.path} exists and is not a folder.` }
  }
  if (!(await hasGitEntry(target.absolute))) {
    return (await readdir(target.absolute)).length === 0
      ? { status: 'empty' }
      : {
          status: 'refused',
          reason: `${request.path} is not empty and is not a clone; move it or pick another folder.`
        }
  }
  return reusableClone(target.absolute, request, options)
}
export async function reusableClone(
  absolute: string,
  request: WorkspaceSetupCloneRequest,
  options: GitRuntimeOptions
): Promise<WorkspaceSetupCloneAdmission> {
  const refuse = (reason: string): WorkspaceSetupCloneAdmission => ({
    status: 'refused',
    reason: `${request.path} already holds a repository, but ${reason}`
  })
  if (isClonePathBusy(getClonePathComparisonKey(absolute))) {
    return refuse('a clone into it is still running. Retry when it ends.')
  }
  if ((await lstatOrNull(join(absolute, '.git', 'index.lock'))) !== null) {
    return refuse('Git is still writing it (index.lock). Retry when it ends.')
  }
  const toplevel = await gitText(absolute, ['rev-parse', '--show-toplevel'], options)
  if (!toplevel || !(await samePath(toplevel, absolute))) {
    return refuse('it is not a complete checkout.')
  }
  if (!(await gitText(absolute, ['rev-parse', '--verify', '-q', 'HEAD^{commit}'], options))) {
    return refuse('it has no commits yet (an unfinished clone?).')
  }
  const origin = await gitText(absolute, ['config', '--get', 'remote.origin.url'], options)
  if (!origin || !sameCloneOrigin(origin, request.url)) {
    return refuse(
      `its origin is ${origin ? sanitizeSetupUrl(origin) : 'not set'}, not the reviewed URL.`
    )
  }
  if (request.branch) {
    const branch = await gitText(absolute, ['rev-parse', '--abbrev-ref', 'HEAD'], options)
    if (branch !== request.branch) {
      return refuse(`it is on ${branch ?? 'no branch'}, not ${request.branch}.`)
    }
  }
  return { status: 'reusable' }
}
