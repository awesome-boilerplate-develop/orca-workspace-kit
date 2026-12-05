import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAppStore } from '@/store'
import type { WorkSourceScope } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceConnection } from '../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkspaceBoardItem } from '../../../../../shared/work-source/workspace-board-item'
import { githubNeedsProject } from '../../../../../shared/workflow/workspace-setup-work-source-github'
import { mergeBoardScopes } from '../../../../../shared/work-source/workspace-board-view'
import type { WorkflowWorkspaceRoot } from '../menu/active-workflow-workspace'
import { workspaceMemberRepos } from '../menu/active-workflow-workspace'
import { resolveBoardAccount } from './board-account'
import { boardErrorOf, type BoardReadContext, type BoardScopeReader } from './board-read-types'
import { BOARD_SCOPE_READERS } from './board-scope-readers'

export type BoardScopeState = {
  scope: WorkSourceScope
  /** A read is running; `items` keep the last list meanwhile. */
  loading: boolean
  loadingMore: boolean
  items: WorkspaceBoardItem[]
  nextOffset: number | null
  error: { kind: 'expired' | 'failed'; message: string } | null
  /** The scope's own name, once read. */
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
  /** The saved sign-in does not work (every scope, or the account itself). */
  | 'expired'
  /** The account could not be looked up at all. */
  | 'failed'

export type WorkspaceBoardModel = {
  phase: WorkspaceBoardPhase
  message: string | null
  scopes: BoardScopeState[]
  /** Items of every scope as one list, an item in several scopes once. */
  items: WorkspaceBoardItem[]
  refresh: () => void
  retryScope: (index: number) => void
  loadMore: (index: number) => void
}

const emptyScope = (scope: WorkSourceScope): BoardScopeState => ({
  scope,
  loading: true,
  loadingMore: false,
  items: [],
  nextOffset: null,
  error: null,
  label: null,
  loadedAt: null
})

function boardRepos(root: WorkflowWorkspaceRoot): BoardReadContext['repos'] {
  const state = useAppStore.getState()
  const members = root.repo ? workspaceMemberRepos(state, root.repo.id, root.executionHostId) : []
  return members.map((repo) => ({ id: repo.id, path: repo.path }))
}

/** Reads the workspace's saved board: each scope on its own, so one failing scope leaves the rest showing. */
export function useWorkspaceBoard(
  root: WorkflowWorkspaceRoot,
  connection: WorkSourceConnection | null
): WorkspaceBoardModel {
  const [phase, setPhase] = useState<WorkspaceBoardPhase>(connection ? 'checking' : 'no-board')
  const [message, setMessage] = useState<string | null>(null)
  const [scopes, setScopes] = useState<BoardScopeState[]>([])
  const [generation, setGeneration] = useState(0)
  const readers = useRef<BoardScopeReader[]>([])
  const alive = useRef(0)
  const scopesRef = useRef<BoardScopeState[]>([])
  const connectionKey = connection ? JSON.stringify(connection) : ''
  const latest = useRef({ root, connection })
  useLayoutEffect(() => {
    scopesRef.current = scopes
    latest.current = { root, connection }
  })

  const patch = useCallback((run: number, index: number, update: Partial<BoardScopeState>) => {
    if (alive.current !== run) {
      return
    }
    setScopes((current) =>
      current.map((entry, at) => (at === index ? { ...entry, ...update } : entry))
    )
  }, [])

  const readFirstPage = useCallback(
    async (run: number, index: number) => {
      const reader = readers.current[index]
      if (!reader) {
        return
      }
      patch(run, index, { loading: true })
      try {
        const page = await reader.read(0)
        patch(run, index, {
          loading: false,
          items: page.items,
          nextOffset: page.nextOffset,
          error: null,
          label: page.label ?? null,
          loadedAt: Date.now()
        })
      } catch (error) {
        const failure = boardErrorOf(error)
        patch(run, index, {
          loading: false,
          error: { kind: failure.kind, message: failure.message }
        })
      }
    },
    [patch]
  )

  useEffect(() => {
    const { root: current, connection: saved } = latest.current
    const run = ++alive.current
    if (!saved) {
      readers.current = []
      setScopes([])
      setPhase('no-board')
      return
    }
    if (saved.provider === 'github' && githubNeedsProject(saved.scopes)) {
      readers.current = []
      setScopes([])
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
      if (resolved.kind !== 'found') {
        readers.current = []
        setScopes([])
        setMessage(resolved.kind === 'failed' ? resolved.message : null)
        setPhase(resolved.kind)
        return
      }
      const context: BoardReadContext = { connection: saved, accountId: resolved.accountId, repos }
      const factory = BOARD_SCOPE_READERS[saved.provider]
      readers.current = saved.scopes.map((scope, index) => factory(context, scope, index))
      setScopes((previous) =>
        saved.scopes.map((scope, index) => ({
          ...emptyScope(scope),
          // A refresh keeps the last list on screen until the new one lands.
          ...(previous[index]
            ? { items: previous[index].items, loadedAt: previous[index].loadedAt }
            : {})
        }))
      )
      setPhase('ready')
      await Promise.all(saved.scopes.map((_, index) => readFirstPage(run, index)))
    })()
    return () => {
      alive.current += 1
    }
  }, [connectionKey, generation, readFirstPage])

  const refresh = useCallback(() => setGeneration((value) => value + 1), [])
  const retryScope = useCallback(
    (index: number) => void readFirstPage(alive.current, index),
    [readFirstPage]
  )
  const loadMore = useCallback(
    (index: number) => {
      const run = alive.current
      const reader = readers.current[index]
      const entry = scopesRef.current[index]
      if (!reader || !entry || entry.nextOffset === null || entry.loadingMore) {
        return
      }
      patch(run, index, { loadingMore: true })
      reader.read(entry.nextOffset).then(
        (page) => {
          if (alive.current !== run) {
            return
          }
          setScopes((current) =>
            current.map((scope, at) => {
              if (at !== index) {
                return scope
              }
              const known = new Set(scope.items.map((item) => item.key))
              return {
                ...scope,
                loadingMore: false,
                items: [...scope.items, ...page.items.filter((item) => !known.has(item.key))],
                nextOffset: page.nextOffset,
                error: null,
                loadedAt: Date.now()
              }
            })
          )
        },
        (error: unknown) => {
          const failure = boardErrorOf(error)
          patch(run, index, {
            loadingMore: false,
            error: { kind: failure.kind, message: failure.message }
          })
        }
      )
    },
    [patch]
  )

  const items = useMemo(() => mergeBoardScopes(scopes.map((scope) => scope.items)), [scopes])
  // Every scope refused the sign-in and nothing was ever read: the whole board needs Reconnect.
  const expired =
    phase === 'ready' &&
    scopes.length > 0 &&
    scopes.every((scope) => scope.error?.kind === 'expired' && scope.items.length === 0)
  return {
    phase: expired ? 'expired' : phase,
    message,
    scopes,
    items,
    refresh,
    retryScope,
    loadMore
  }
}
