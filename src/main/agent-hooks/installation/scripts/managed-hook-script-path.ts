import { forkAgentHookScriptDir } from '../../../../shared/app-lifecycle/identity/fork-profile-paths'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Parallel instances of this product share one user-wide script path; upstream Orca keeps its own.
export function getSharedManagedScriptPath(scriptFileName: string): string {
  return join(forkAgentHookScriptDir(homedir()), scriptFileName)
}
