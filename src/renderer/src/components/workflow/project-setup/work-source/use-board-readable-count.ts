import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { WorkSourceChosenAccount } from '../../../../../../shared/workflow/workspace-setup-work-source'
import type { WorkSourceScope } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceContext, WorkSourceProvider } from './work-source-provider'

/** The work items the chosen board reads; null while counting or when the provider cannot count. */
export function useBoardReadableCount(
  provider: WorkSourceProvider,
  account: WorkSourceChosenAccount,
  scope: WorkSourceScope | undefined,
  ctx: WorkSourceContext
): number | null {
  const [count, setCount] = useState<number | null>(null)
  const key = JSON.stringify([account.id, scope])
  const latest = useRef({ account, scope, ctx })
  useLayoutEffect(() => {
    latest.current = { account, scope, ctx }
  })
  useEffect(() => {
    let stale = false
    const { account: who, scope: read, ctx: where } = latest.current
    setCount(null)
    if (!read) {
      return
    }
    void provider.countReadable(who, read, where).then((total) => {
      if (!stale) {
        setCount(total)
      }
    })
    return () => {
      stale = true
    }
  }, [provider, key])
  return count
}
