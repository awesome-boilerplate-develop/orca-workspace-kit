import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type { TabOwner } from '../../../../../shared/workspace-layout/tab-groups/tab-owner'
import { chatPaneKey } from '../../../../../shared/agent-session/view/chat-pane-address'
import { makePaneKey } from '../../../../../shared/workspace-layout/stable-pane-id'
import { collectLeafIds } from '../../../../../shared/workspace-layout/terminal-topology/terminal-pane-layout-tree'
import { sendMessageToAgent } from '../messaging/agent-message-send'
import type { ActiveAgentNotesSendResult } from '../messaging/terminal/active-agent-note-send-result'
import { useSyncExternalStore } from 'react'
import { recomputeOn } from '@/lib/recompute-on'
import {
  getStructuredAgentSessionLaunchFailure,
  getStructuredAgentSessionLaunchLifecycle
} from '../launch/structured-agent-session-launch-registry'
import { subscribeStructuredAgentLaunchStatus } from '../launch/structured-agent-session-launch-state-store'
import { getStructuredAgentSessionStatusFeed } from '@/runtime/native-chat/status/structured-agent-session-status-feed'
import { structuredAgentSessionTargetForTab } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { ownedTabsFor, type OwnedTab } from '@/lib/workspace/tabs/owned/owned-tab-index'

type StatusState = Pick<
  AppState,
  'unifiedTabsByWorktree' | 'agentStatusByPaneKey' | 'terminalLayoutsByTabId'
>

/**
 * `gone`: no session (never launched, disposed, or its terminal exited). `failed`: the chat did not
 * start (its pane shows why; sending retries). `starting`: no status report yet — a terminal agent
 * that sends no hook reports stays here, so Step 6C must also watch its draft files.
 */
export type OwnedAgentSessionPhase =
  | 'gone'
  | 'failed'
  | 'starting'
  | 'working'
  | 'needs-input'
  | 'idle'

export type OwnedAgentSessionStatus = {
  phase: OwnedAgentSessionPhase
  /** The host's stamp of the last finished turn; changes once per turn end. */
  turnEndedAt: number | null
  /** `failed`: why the chat did not start, as the host said it (`notSignedIn`, …); null when it gave no reason. */
  failureReason?: string | null
}

const GONE: OwnedAgentSessionStatus = { phase: 'gone', turnEndedAt: null }

// The launch registry is outside the store; a counter lets status hooks re-render when a launch settles.
let launchRegistryVersion = 0
subscribeStructuredAgentLaunchStatus(() => {
  launchRegistryVersion += 1
})
const launchRegistryTick = (): number => launchRegistryVersion

function currentTab(state: StatusState, owner: TabOwner): OwnedTab | null {
  return ownedTabsFor(state, owner).at(-1) ?? null
}

/** The agent's pane: the terminal's root leaf (owned terminals cannot split). */
function terminalLeafId(state: StatusState, terminalTabId: string): string | null {
  const layout = state.terminalLayoutsByTabId[terminalTabId]
  return collectLeafIds(layout?.root)[0] ?? layout?.activeLeafId ?? null
}

function statusEntry(state: StatusState, tab: OwnedTab): AgentStatusEntry | null {
  if (tab.contentType === 'agent-session') {
    return state.agentStatusByPaneKey.get(chatPaneKey(tab.entityId)) ?? null
  }
  const leafId = terminalLeafId(state, tab.entityId)
  return leafId ? (state.agentStatusByPaneKey.get(makePaneKey(tab.entityId, leafId)) ?? null) : null
}

export function readOwnedAgentSessionStatus(
  state: StatusState,
  owner: TabOwner
): OwnedAgentSessionStatus {
  const tab = currentTab(state, owner)
  if (!tab) {
    return GONE
  }
  // A chat whose start the host refused (not signed in, CLI missing) can still report a turn end: the launch
  // registry's verdict comes first, so the owner sees `failed` and may relaunch.
  const lifecycle =
    tab.contentType === 'agent-session'
      ? getStructuredAgentSessionLaunchLifecycle(tab.worktreeId, tab.entityId)
      : null
  if (lifecycle === 'failed' || lifecycle === 'cancelled') {
    const failure = getStructuredAgentSessionLaunchFailure(tab.worktreeId, tab.entityId)
    return { phase: 'failed', turnEndedAt: null, failureReason: failure?.details?.reason ?? null }
  }
  const entry = statusEntry(state, tab)
  if (!entry) {
    return { phase: 'starting', turnEndedAt: null }
  }
  // A start the host refused after publishing the chat (Claude not signed in) ends its first turn as a failure with
  // no reply ever: that is a failed start, not an idle agent.
  if (
    entry.state === 'done' &&
    entry.mainAgent?.outcome === 'failure' &&
    !entry.lastAssistantMessage &&
    !entry.lastCompletedAssistantMessage
  ) {
    return {
      phase: 'failed',
      turnEndedAt: entry.turnEndedAt ?? entry.stateStartedAt ?? null,
      failureReason: entry.mainAgent.failure?.error ?? null
    }
  }
  const phase: OwnedAgentSessionPhase =
    entry.state === 'working'
      ? 'working'
      : entry.state === 'blocked' || entry.state === 'waiting'
        ? 'needs-input'
        : 'idle'
  // Hosts without turn clocks stamp the done state's start instead.
  const turnEndedAt =
    entry.state === 'done' ? (entry.turnEndedAt ?? entry.stateStartedAt ?? null) : null
  return { phase, turnEndedAt }
}

/**
 * How the owner's start settled: `started` once the host proves the provider answered startup (or the agent has
 * replied or is working on a reply), `failed` when the start was refused, `starting` while neither is known yet.
 * A published chat is not a started agent: Claude can still refuse its first turn (not signed in).
 */
export type OwnedAgentStartVerdict = {
  state: 'started' | 'starting' | 'failed'
  status: OwnedAgentSessionStatus
}

function startVerdict(owner: TabOwner): OwnedAgentStartVerdict | null {
  const state = useAppStore.getState()
  const tab = currentTab(state, owner)
  const status = readOwnedAgentSessionStatus(state, owner)
  if (status.phase === 'failed') {
    return { state: 'failed', status }
  }
  if (!tab || tab.contentType !== 'agent-session') {
    // A terminal agent has no acquisition step Orca can see: its PTY running is the start.
    return tab ? { state: 'started', status } : { state: 'failed', status }
  }
  const target = structuredAgentSessionTargetForTab(state, tab)
  const summary = target
    ? getStructuredAgentSessionStatusFeed(target).getSnapshot().get(tab.entityId)
    : undefined
  const entry = statusEntry(state, tab)
  const replied = Boolean(entry?.lastAssistantMessage || entry?.lastCompletedAssistantMessage)
  return summary?.hostExecutionPhase === 'ready' || replied ? { state: 'started', status } : null
}

/** Waits up to `timeoutMs` for a distinguishable start (see OwnedAgentStartVerdict); later failures show in status. */
export function waitForOwnedAgentStart(
  owner: TabOwner,
  timeoutMs: number
): Promise<OwnedAgentStartVerdict> {
  return new Promise((resolve) => {
    const now = startVerdict(owner)
    if (now) {
      resolve(now)
      return
    }
    const state = useAppStore.getState()
    const tab = currentTab(state, owner)
    const target = tab ? structuredAgentSessionTargetForTab(state, tab) : null
    const feed = target ? getStructuredAgentSessionStatusFeed(target) : null
    const stops: (() => void)[] = []
    let settled = false
    const finish = (verdict: OwnedAgentStartVerdict): void => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      stops.forEach((stop) => stop())
      resolve(verdict)
    }
    const check = (): void => {
      const verdict = startVerdict(owner)
      if (verdict) {
        finish(verdict)
      }
    }
    const timer = setTimeout(
      () =>
        finish({
          state: 'starting',
          status: readOwnedAgentSessionStatus(useAppStore.getState(), owner)
        }),
      timeoutMs
    )
    if (feed && tab) {
      stops.push(feed.activate())
      stops.push(feed.subscribeSession(tab.entityId, check))
    }
    stops.push(subscribeStructuredAgentLaunchStatus(check))
    stops.push(useAppStore.subscribe(check))
  })
}

export function useOwnedAgentSessionStatus(owner: TabOwner): OwnedAgentSessionStatus {
  // The launch registry lives outside the store: its version makes a failed start re-read the status.
  const launchVersion = useSyncExternalStore(
    subscribeStructuredAgentLaunchStatus,
    launchRegistryTick,
    launchRegistryTick
  )
  const phase = useAppStore((state) =>
    recomputeOn([launchVersion], () => readOwnedAgentSessionStatus(state, owner).phase)
  )
  const turnEndedAt = useAppStore((state) =>
    recomputeOn([launchVersion], () => readOwnedAgentSessionStatus(state, owner).turnEndedAt)
  )
  const failureReason = useAppStore((state) =>
    recomputeOn(
      [launchVersion],
      () => readOwnedAgentSessionStatus(state, owner).failureReason ?? null
    )
  )
  return { phase, turnEndedAt, failureReason }
}

/** Calls back each time the owner's agent finishes a turn (Step 6C re-reads its draft files then). */
export function subscribeOwnedAgentTurnEnded(
  owner: TabOwner,
  onTurnEnded: (status: OwnedAgentSessionStatus) => void
): () => void {
  let last = readOwnedAgentSessionStatus(useAppStore.getState(), owner).turnEndedAt
  return useAppStore.subscribe((state) => {
    const status = readOwnedAgentSessionStatus(state, owner)
    if (status.turnEndedAt !== null && status.turnEndedAt !== last) {
      last = status.turnEndedAt
      onTurnEnded(status)
    }
  })
}

/** One message into the owner's session: the chat's structured send, or the TUI's terminal input. */
export async function sendToOwnedAgentSession(
  owner: TabOwner,
  text: string
): Promise<ActiveAgentNotesSendResult> {
  const state = useAppStore.getState()
  const tab = currentTab(state, owner)
  if (!tab) {
    return { status: 'not-writable', code: 'session-send-refused' }
  }
  if (tab.contentType === 'agent-session') {
    return sendMessageToAgent({
      worktreeId: tab.worktreeId,
      target: { kind: 'structured-session', sessionId: tab.entityId },
      prompt: text
    })
  }
  const leafId = terminalLeafId(state, tab.entityId)
  if (!leafId) {
    return { status: 'not-ready', code: 'session-send-refused' }
  }
  return sendMessageToAgent({
    worktreeId: tab.worktreeId,
    target: { kind: 'terminal', tabId: tab.entityId, leafId },
    prompt: text
  })
}
