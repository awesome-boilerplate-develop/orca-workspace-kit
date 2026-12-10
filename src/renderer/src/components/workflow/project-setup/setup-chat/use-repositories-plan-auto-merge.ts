import { useEffect, useRef, useState } from 'react'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { reviewWorkspaceRepositoriesPlan } from '../setup-session/workspace-setup-chat-repositories-review'
import { setupChatTurnOver, stillSettledAt, SUPERSEDED_RETRY_MS } from './setup-chat-turn'

/** 3.3: the Repositories rows take the latest valid setup plan at the agent's turn end (member edits win). */
export function useRepositoriesPlanAutoMerge(
  workspaceKey: string,
  view: WorkspaceSetupChatView,
  active: boolean
): void {
  const read = view.drafts['setup-plan']
  const launchId = view.chat?.launchId ?? null
  const settled = view.chat !== null && setupChatTurnOver(view)
  const turnEndedAt = view.turnEndedAt
  const signature = read?.status === 'valid' ? read.signature : null
  const reviewed = view.chat?.reviewed.setupPlan ?? null
  const merged = useRef<string | null>(null)
  const [retries, setRetries] = useState(0)
  useEffect(() => {
    if (!active || !settled || !launchId || !signature || signature === reviewed) {
      return undefined
    }
    const target = `${launchId}:${signature}`
    if (merged.current === target) {
      return undefined
    }
    let live = true
    let timer: ReturnType<typeof setTimeout> | null = null
    void reviewWorkspaceRepositoriesPlan(workspaceKey, {
      settled: () => stillSettledAt(workspaceKey, turnEndedAt)
    }).then((result) => {
      if (result.ok) {
        merged.current = target
      }
      if (!result.ok && result.reason === 'superseded' && live) {
        timer = setTimeout(() => setRetries((count) => count + 1), SUPERSEDED_RETRY_MS)
      }
    })
    return () => {
      live = false
      if (timer) {
        clearTimeout(timer)
      }
    }
  }, [active, launchId, retries, reviewed, settled, signature, turnEndedAt, workspaceKey])
}
