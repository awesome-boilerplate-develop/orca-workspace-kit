import { useEffect, useState } from 'react'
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
  useEffect(() => {
    let stale = false
    setHint(null)
    void provider?.remoteHint?.(ctx).then((found) => {
      if (!stale) {
        setHint(found)
      }
    })
    return () => {
      stale = true
    }
    // The remotes are read through `remotes`.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, remotes])
  return hint
}
