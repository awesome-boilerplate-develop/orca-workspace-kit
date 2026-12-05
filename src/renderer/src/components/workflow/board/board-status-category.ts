import type { WorkspaceBoardStatusCategory } from '../../../../../shared/work-source/workspace-board-item'

const DONE =
  /^(done|closed|resolved|completed?|complete|removed|cancel+ed|merged|shipped|fixed|won'?t)/i
const IN_PROGRESS = /(progress|doing|active|review|testing|started|committed|develop|implement)/i

/** A board column name as a category, for providers that give no category of their own. */
export function statusCategoryOfName(name: string): WorkspaceBoardStatusCategory {
  if (DONE.test(name.trim())) {
    return 'done'
  }
  return IN_PROGRESS.test(name) ? 'in-progress' : 'todo'
}
