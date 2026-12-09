import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type { WorkspaceSetupApplyTaskState } from './workspace-setup-session'

/** The files a run wrote or may have written (done, failed or running rows that changed something). */
export function filesTouchedByRun(run: {
  tasks: readonly Pick<WorkspaceSetupApplyTaskState, 'target' | 'status' | 'changed'>[]
}): string[] {
  const touched = new Set<string>()
  for (const task of run.tasks) {
    if (task.changed === false || task.status === 'pending' || task.status === 'skipped') {
      continue
    }
    if (task.target === '.workspace/instructions.md') {
      touched.add('instructions')
    } else if (task.target.startsWith('.workspace/rules/')) {
      touched.add(foldWorkspacePath(task.target.slice('.workspace/rules/'.length)))
    }
  }
  return [...touched]
}
