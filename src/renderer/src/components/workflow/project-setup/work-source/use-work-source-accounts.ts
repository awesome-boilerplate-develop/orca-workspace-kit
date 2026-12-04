import { useCallback, useEffect, useRef, useState, useLayoutEffect } from 'react'
import type {
  WorkSourceAccountOption,
  WorkSourceContext,
  WorkSourceProvider
} from './work-source-provider'

export type WorkSourceAccountsState =
  | { status: 'loading' }
  | { status: 'ready'; accounts: WorkSourceAccountOption[] }
  | { status: 'error'; error: string }

/** The saved accounts of one provider, read when it is chosen; `reload` reads them again (after a sign-in). */
export function useWorkSourceAccounts(
  provider: WorkSourceProvider | null,
  ctx: WorkSourceContext
): { state: WorkSourceAccountsState; reload: () => Promise<WorkSourceAccountOption[]> } {
  const [state, setState] = useState<WorkSourceAccountsState>({ status: 'loading' })
  const ctxRef = useRef(ctx)
  useLayoutEffect(() => {
    ctxRef.current = ctx
  })
  const load = useCallback(async (): Promise<WorkSourceAccountOption[]> => {
    if (!provider) {
      return []
    }
    const result = await provider.listAccounts(ctxRef.current)
    setState(
      result.ok
        ? { status: 'ready', accounts: result.value }
        : { status: 'error', error: result.error }
    )
    return result.ok ? result.value : []
  }, [provider])
  const remotesKey = `${ctx.repoPath}|${ctx.remotes.join(',')}`
  useEffect(() => {
    setState({ status: 'loading' })
    void load()
  }, [load, remotesKey])
  return { state, reload: load }
}
