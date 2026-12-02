import type { WorkspaceSetupHostFacts, WorkspaceSetupHostOp } from './workspace-setup-host-ops'

type InspectRequest = Extract<WorkspaceSetupHostOp, { op: 'inspect' }>

/** The host answers this many files per `inspect` (its schema caps a request at 256 paths). */
export const INSPECT_FILES_PER_CALL = 128

/** One `inspect` per batch of files: the first carries the paths, folders and clones, the rest only files. */
export async function inspectInBatches(
  call: (request: InspectRequest) => Promise<WorkspaceSetupHostFacts>,
  request: InspectRequest
): Promise<WorkspaceSetupHostFacts> {
  const { files, ...rest } = request
  const facts = await call({ ...rest, files: files.slice(0, INSPECT_FILES_PER_CALL) })
  for (let at = INSPECT_FILES_PER_CALL; at < files.length; at += INSPECT_FILES_PER_CALL) {
    const more = await call({
      op: 'inspect',
      files: files.slice(at, at + INSPECT_FILES_PER_CALL),
      paths: [],
      clones: []
    })
    Object.assign(facts.files, more.files)
  }
  return facts
}
