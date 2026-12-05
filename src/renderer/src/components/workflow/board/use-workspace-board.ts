import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAppStore } from '@/store'
import type { WorkSourceConnection } from '../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkspaceBoardItem } from '../../../../../shared/work-source/workspace-board-item'
import { githubNeedsProject } from '../../../../../shared/workflow/workspace-setup-work-source-github'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'
import { workspaceMemberRepos } from '../menu/active-workflow-workspace'
import { resolveBoardAccount } from './board-account'
import { boardErrorOf, type BoardReadContext, type BoardScopeReader } from './board-read-types'
import { BOARD_SCOPE_READERS } from './board-scope-readers'

export type BoardReadState = {
  /** A read is running; `items` keep the last list meanwhile. */
  loading: boolean
  loadingMore: boolean
  items: WorkspaceBoardItem[]
  nextOffset: number | null
  error: { kind: 'expired' | 'failed'; message: string } | null
  /** The board's own name, once read. */
  label: string | null
  /** When `items` were last read successfully. */
  loadedAt: number | null
}

export type WorkspaceBoardPhase =
  | 'no-board'
  | 'checking'
  | 'ready'
  /** A GitHub connection saved without a Project (an older file): the member must choose one. */
  | 'needs-project'
  /** The saved sign-in does not work, or the account itself. */
  | 'expired'
  /** The account could not be looked up at all. */
  | 'failed'

export type WorkspaceBoardModel = {
  phase: WorkspaceBoardPhase
  message: string | null
  read: BoardReadState
  /** Boards the file holds; above one, only the first is read (an older file). */
  savedBoards: number
  refresh: () => void
  loadMore: () => void
}

const EMPTY_READ: BoardReadState = {
  loading: true,
  loadingMore: false,
  items: [],
  nextOffset: null,
  error: null,
  label: null,
  loadedAt: null
}

function boardRepos(root: WorkflowWorkspaceRoot): BoardReadContext['repos'] {
  const state = useAppStore.getState()
  const members = root.repo ? workspaceMemberRepos(state, root.repo.id, root.executionHostId) : []
  return members.map((repo) => ({ id: repo.id, path: repo.path }))
}

/** Reads the workspace's saved board: its first scope, 50 items at a time. */
export function useWorkspaceBoard(
  root: WorkflowWorkspaceRoot,
  connection: WorkSourceConnection | null
): WorkspaceBoardModel {
  const [phase, setPhase] = useState<WorkspaceBoardPhase>(connection ? 'checking' : 'no-board')
  const [message, setMessage] = useState<string | null>(null)
  const [read, setRead] = useState<BoardReadState>(EMPTY_READ)
  const [generation, setGeneration] = useState(0)
  const reader = useRef<BoardScopeReader | null>(null)
  const alive = useRef(0)
  const readRef = useRef(read)
  const connectionKey = connection ? JSON.stringify(connection) : ''
  const latest = useRef({ root, connection })
  useLayoutEffect(() => {
    readRef.current = read
    latest.current = { root, connection }
  })

  const patch = useCallback((run: number, update: Partial<BoardReadState>) => {
    if (alive.current === run) {
      setRead((current) => ({ ...current, ...update }))
    }
  }, [])

  const readFirstPage = useCallback(
    async (run: number) => {
      if (!reader.current) {
        return
      }
      patch(run, { loading: true })
      try {
        const page = await reader.current.read(0)
        patch(run, {
          loading: false,
          items: page.items,
          nextOffset: page.nextOffset,
          error: null,
          label: page.label ?? null,
          loadedAt: Date.now()
        })
      } catch (error) {
        const failure = boardErrorOf(error)
        patch(run, { loading: false, error: { kind: failure.kind, message: failure.message } })
      }
    },
    [patch]
  )

  useEffect(() => {
    const { root: current, connection: saved } = latest.current
    const run = ++alive.current
    const scope = saved?.scopes[0]
    if (!saved) {
      reader.current = null
      setRead(EMPTY_READ)
      setPhase('no-board')
      return
    }
    if (saved.provider === 'github' && githubNeedsProject(saved.scopes)) {
      reader.current = null
      setRead(EMPTY_READ)
      setPhase('needs-project')
      return
    }
    setPhase((previous) => (previous === 'ready' ? previous : 'checking'))
    setMessage(null)
    void (async () => {
      const repos = boardRepos(current)
      const first = repos[0]
      const resolved = await resolveBoardAccount(saved, {
        repoPath: current.repo?.path ?? first?.path ?? current.rootPath,
        repoId: current.repo?.id ?? first?.id ?? '',
        remotes: []
      }).catch((error: unknown) => ({
        kind: 'failed' as const,
        message: error instanceof Error ? error.message : String(error)
      }))
      if (alive.current !== run) {
        return
      }
      if (resolved.kind !== 'found' || !scope) {
        reader.current = null
        setRead(EMPTY_READ)
        setMessage(resolved.kind === 'failed' ? resolved.message : null)
        setPhase(resolved.kind === 'found' ? 'no-board' : resolved.kind)
        return
      }
      const context: BoardReadContext = { connection: saved, accountId: resolved.accountId, repos }
      reader.current = BOARD_SCOPE_READERS[saved.provider](context, scope, 0)
      // A refresh keeps the last list on screen until the new one lands.
      setRead((previous) => ({
        ...EMPTY_READ,
        items: previous.items,
        loadedAt: previous.loadedAt
      }))
      setPhase('ready')
      await readFirstPage(run)
    })()
    return () => {
      alive.current += 1
    }
  }, [connectionKey, generation, readFirstPage])

  const refresh = useCallback(() => setGeneration((value) => value + 1), [])
  const loadMore = useCallback(() => {
    const run = alive.current
    const { nextOffset, loadingMore } = readRef.current
    if (!reader.current || nextOffset === null || loadingMore) {
      return
    }
    patch(run, { loadingMore: true })
    reader.current.read(nextOffset).then(
      (page) => {
        if (alive.current !== run) {
          return
        }
        setRead((current) => {
          const known = new Set(current.items.map((item) => item.key))
          return {
            ...current,
            loadingMore: false,
            items: [...current.items, ...page.items.filter((item) => !known.has(item.key))],
            nextOffset: page.nextOffset,
            error: null,
            loadedAt: Date.now()
          }
        })
      },
      (error: unknown) => {
        const failure = boardErrorOf(error)
        patch(run, { loadingMore: false, error: { kind: failure.kind, message: failure.message } })
      }
    )
  }, [patch])

  // The sign-in was refused and nothing was ever read: the whole board needs Reconnect.
  const expired = phase === 'ready' && read.error?.kind === 'expired' && read.items.length === 0
  return {
    phase: expired ? 'expired' : phase,
    message,
    read,
    savedBoards: connection?.scopes.length ?? 0,
    refresh,
    loadMore
  }
}
