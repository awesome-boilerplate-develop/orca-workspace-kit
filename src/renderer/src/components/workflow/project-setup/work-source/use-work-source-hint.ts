import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import type {
  WorkSourceContext,
  WorkSourceProvider,
  WorkSourceRemoteHint
} from './work-source-provider'

/** What the repository remotes say about the chosen provider (organization, matching accounts, project). */
export function useWorkSourceHint(
  provider: WorkSourceProvider | null,
  ctx: WorkSourceContext
): WorkSourceRemoteHint | null {
  const [hint, setHint] = useState<WorkSourceRemoteHint | null>(null)
  const remotes = ctx.remotes.join(',')
  const latestCtx = useRef(ctx)
  useLayoutEffect(() => {
    latestCtx.current = ctx
  })
  useEffect(() => {
    let stale = false
    setHint(null)
    void provider?.remoteHint?.(latestCtx.current).then((found) => {
      if (!stale) {
        setHint(found)
      }
    })
    return () => {
      stale = true
    }
  }, [provider, remotes])
  return hint
}
