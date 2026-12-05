import type { WorkSourceScope } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceConnection } from '../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkspaceBoardItem } from '../../../../../shared/work-source/workspace-board-item'

/** Items per scope per page: the first read and each Load more. */
export const BOARD_PAGE_SIZE = 50

/** The saved connection with the machine-wide account it resolved to. */
export type BoardReadContext = {
  connection: WorkSourceConnection
  /** The adapter's account id (Azure account id, `host|user`, Jira site id, GitLab host, Linear workspace id). */
  accountId: string
  /** Repositories of the workspace (path and id), for providers whose clients read through a registered repo. */
  repos: readonly { id: string; path: string }[]
}

export type BoardPage = {
  items: WorkspaceBoardItem[]
  /** Offset for the next page; null on the last. */
  nextOffset: number | null
  /** What the scope is called once read (a GitHub Project's title). */
  label?: string
}

/** One scope's reader; `read(0)` starts over and may cache what it fetched for the next pages. */
export type BoardScopeReader = { read: (offset: number) => Promise<BoardPage> }

/** `expired`: the sign-in no longer works (Reconnect); anything else is a failure Retry may fix. */
export class BoardReadError extends Error {
  readonly kind: 'expired' | 'failed'
  constructor(kind: 'expired' | 'failed', message: string) {
    super(message)
    this.kind = kind
  }
}

export type BoardScopeFactory = (
  context: BoardReadContext,
  scope: WorkSourceScope,
  scopeIndex: number
) => BoardScopeReader

export function boardErrorOf(error: unknown): BoardReadError {
  if (error instanceof BoardReadError) {
    return error
  }
  const message = error instanceof Error ? error.message : String(error)
  return new BoardReadError(
    /unauthori[sz]ed|auth|sign.?in|token|credential|\b401\b|\b403\b/i.test(message)
      ? 'expired'
      : 'failed',
    message
  )
}
