import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type { TabOwner } from '../../../../../shared/workspace-layout/tab-groups/tab-owner'
import { chatPaneKey } from '../../../../../shared/agent-session/view/chat-pane-address'
import { makePaneKey } from '../../../../../shared/workspace-layout/stable-pane-id'
import { collectLeafIds } from '../../../../../shared/workspace-layout/terminal-topology/terminal-pane-layout-tree'
import { sendMessageToAgent } from '../messaging/agent-message-send'
import type { ActiveAgentNotesSendResult } from '../messaging/terminal/active-agent-note-send-result'
import { getStructuredAgentSessionLaunchLifecycle } from '../launch/structured-agent-session-launch-registry'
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
}

const GONE: OwnedAgentSessionStatus = { phase: 'gone', turnEndedAt: null }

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
  const entry = statusEntry(state, tab)
  if (!entry) {
    const lifecycle =
      tab.contentType === 'agent-session'
        ? getStructuredAgentSessionLaunchLifecycle(tab.worktreeId, tab.entityId)
        : null
    return {
      phase: lifecycle === 'failed' || lifecycle === 'cancelled' ? 'failed' : 'starting',
      turnEndedAt: null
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

export function useOwnedAgentSessionStatus(owner: TabOwner): OwnedAgentSessionStatus {
  const phase = useAppStore((state) => readOwnedAgentSessionStatus(state, owner).phase)
  const turnEndedAt = useAppStore((state) => readOwnedAgentSessionStatus(state, owner).turnEndedAt)
  return { phase, turnEndedAt }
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
