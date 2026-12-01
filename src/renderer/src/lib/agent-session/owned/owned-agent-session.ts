import { useAppStore } from '@/store'
import { parseExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { getStructuredAgentSessionLaunchLifecycle } from '../launch/structured-agent-session-launch-registry'
import { translate } from '@/i18n/i18n'
import type { TuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import {
  tabOwnerKey,
  type TabOwner
} from '../../../../../shared/workspace-layout/tab-groups/tab-owner'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { launchAgentInNewTabWithOutcome } from '../launch/new-tab/launch-agent-in-new-tab'
import type { AgentTabLaunchOutcome } from '../launch/new-tab/launch-agent-in-new-tab-host-agents'
import type { StructuredAgentLaunchSettlement } from '../launch/continuation/structured-agent-launch-settlement'
import { StructuredAgentSessionCreateRefusalError } from '../launch/structured-agent-session-launch-errors'
import { runtimeEnvironmentIdOrLocalUnlessTwin } from '@/lib/workspace/ownership/worktree-runtime-owner'
import { claimOwnedTab } from '@/lib/workspace/tabs/owned/owned-tab-claim'
import { ownedTabsFor, type OwnedTab } from '@/lib/workspace/tabs/owned/owned-tab-index'
import {
  resolveStructuredAgentSessionOwner,
  structuredAgentSessionTargetForTab
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { closeStructuredAgentSession } from '@/runtime/native-chat/requests/structured-agent-session-close'

export type OwnedAgentSessionSurface = 'chat' | 'terminal'

export type OwnedAgentSessionLaunchArgs = {
  owner: TabOwner
  /** The checkout the agent runs in (Project Setup: the workspace root's worktree). */
  worktreeId: string
  workspaceExecutionHostId?: ExecutionHostId
  agent: TuiAgent
  /** Defaults to native chat for Claude Code and Codex where the host serves chats, else a terminal TUI. */
  surface?: OwnedAgentSessionSurface
  /** First message of a chat, submitted once the agent is ready. A terminal never gets it typed: the owner shows it. */
  prompt?: string
  /** Leave out D9's instructions line (the owner's prompt is about writing those instructions). */
  withoutWorkspaceInstructionsLine?: true
}

export type OwnedAgentSessionRefusal =
  /** A paired server owns this workspace's tabs; Phase 1 cannot hide one there. */
  | 'unsupported-host'
  /** The previous session of this owner did not confirm its stop; it is still owned, retry later. */
  | 'stop-failed'
  /** The launch funnel or the host refused (see message). */
  | 'launch-refused'
  /** A tab opened but was gone before it could be hidden. */
  | 'not-owned'
  | 'cancelled'

export type OwnedAgentSessionLaunch =
  | { ok: true; tabId: string; surface: OwnedAgentSessionSurface }
  | { ok: false; reason: OwnedAgentSessionRefusal; message?: string }

/**
 * `unconfirmed`: the stop could not be proven (host unreachable, close timed out); the session is
 * still owned, so Project Setup shows the message with Retry.
 */
export type OwnedAgentSessionStop =
  | { ok: true }
  | { ok: false; reason: 'unconfirmed'; message: string }

// Spec 3.12: Claude Code and Codex run in native chat; every other agent runs as a terminal TUI.
const SETUP_CHAT_AGENTS: ReadonlySet<TuiAgent> = new Set(['claude', 'codex'])

/** One operation per owner at a time, so a double launch or a Cancel during launch cannot race. */
const ownerQueues = new Map<string, Promise<unknown>>()

function serialized<T>(owner: TabOwner, run: () => Promise<T>): Promise<T> {
  const key = tabOwnerKey(owner)
  const next = (ownerQueues.get(key) ?? Promise.resolve()).then(run, run)
  const settled = next.then(
    () => undefined,
    () => undefined
  )
  ownerQueues.set(key, settled)
  void settled.then(() => {
    if (ownerQueues.get(key) === settled) {
      ownerQueues.delete(key)
    }
  })
  return next
}

/** The surface a launch of `agent` gets here: native chat or the agent's terminal UI. */
export function ownedAgentSessionDefaultSurface(
  agent: TuiAgent,
  worktreeId: string
): OwnedAgentSessionSurface {
  const state = useAppStore.getState()
  // A host no runtime serves (an SSH target) has no native chat, and a user who turned this
  // agent's chat off gets its terminal: both run the agent's TUI.
  return SETUP_CHAT_AGENTS.has(agent) &&
    state.settings?.nativeChatProviders?.[agent] !== false &&
    resolveStructuredAgentSessionOwner(state, worktreeId)
    ? 'chat'
    : 'terminal'
}

function defaultSurface(args: OwnedAgentSessionLaunchArgs): OwnedAgentSessionSurface {
  return ownedAgentSessionDefaultSurface(args.agent, args.worktreeId)
}

/** The surface of the owner's live session (it follows a chat-to-terminal fallback), or null. */
export function ownedAgentSessionSurface(
  state: Parameters<typeof ownedTabsFor>[0],
  owner: TabOwner
): OwnedAgentSessionSurface | null {
  const tab = ownedTabsFor(state, owner).at(-1)
  return tab ? (tab.contentType === 'terminal' ? 'terminal' : 'chat') : null
}

function launchedTabId(outcome: AgentTabLaunchOutcome): string | null {
  if (!outcome || 'refused' in outcome) {
    return null
  }
  return outcome.surface.kind === 'host-published' ? null : outcome.surface.tabId
}

function launchHidden(
  args: OwnedAgentSessionLaunchArgs,
  surface: OwnedAgentSessionSurface
): AgentTabLaunchOutcome {
  const outcome = launchAgentInNewTabWithOutcome({
    requestId: createNonSecureContextUuid(),
    agent: args.agent,
    worktreeId: args.worktreeId,
    ...(args.workspaceExecutionHostId
      ? { workspaceExecutionHostId: args.workspaceExecutionHostId }
      : {}),
    requestedSurface: surface,
    // Never typed into an owned terminal: submit-after-ready can reach the shell an exited agent leaves behind, so
    // the owner hands the prompt to the member instead (Project Setup's manual path).
    ...(surface === 'chat' && args.prompt?.trim()
      ? { prompt: args.prompt, promptDelivery: 'submit-after-ready' }
      : {}),
    ...(args.withoutWorkspaceInstructionsLine ? { withoutWorkspaceInstructionsLine: true } : {}),
    activate: false,
    launchSource: 'unknown'
  })
  // Same task as the create, so no render ever draws the tab in a strip.
  const tabId = launchedTabId(outcome)
  if (tabId) {
    claimOwnedTab(args.worktreeId, tabId, args.owner)
  }
  return outcome
}

/** The host could not run this chat at all: the agent's terminal takes its place. */
function chatUnsupported(settlement: StructuredAgentLaunchSettlement): boolean {
  return (
    settlement.kind === 'failed' &&
    settlement.error instanceof StructuredAgentSessionCreateRefusalError &&
    settlement.error.code === 'structured_agent_session_unsupported'
  )
}

/** A tab its host opened later (no local tab at the action): hide it once its session is known. */
function claimPublishedChat(
  args: OwnedAgentSessionLaunchArgs,
  settlement: StructuredAgentLaunchSettlement
): boolean {
  const sessionId = 'sessionId' in settlement ? settlement.sessionId : null
  const tab = sessionId
    ? (useAppStore.getState().unifiedTabsByWorktree[args.worktreeId] ?? []).find(
        (candidate) => candidate.contentType === 'agent-session' && candidate.entityId === sessionId
      )
    : undefined
  return tab ? claimOwnedTab(args.worktreeId, tab.id, args.owner) : false
}

/** A paired server publishes a workspace's tabs itself; Phase 1 cannot tell it to hide one, so launch refuses. */
export function ownedAgentSessionHostRefusal(worktreeId: string): 'unsupported-host' | null {
  return runtimeEnvironmentIdOrLocalUnlessTwin(useAppStore.getState(), worktreeId)
    ? 'unsupported-host'
    : null
}

async function launchForOwner(args: OwnedAgentSessionLaunchArgs): Promise<OwnedAgentSessionLaunch> {
  const refusal = ownedAgentSessionHostRefusal(args.worktreeId)
  if (refusal) {
    return { ok: false, reason: refusal }
  }
  const stopped = await stopOwnerSessions(args.owner)
  if (!stopped.ok) {
    return { ok: false, reason: 'stop-failed', message: stopped.message }
  }
  let surface = args.surface ?? defaultSurface(args)
  let outcome = launchHidden(args, surface)
  if (outcome && 'refused' in outcome) {
    return {
      ok: false,
      reason: 'launch-refused',
      ...(outcome.recovery ? { message: outcome.recovery } : {})
    }
  }
  if (!outcome) {
    return { ok: false, reason: 'cancelled' }
  }
  if (outcome.structuredSettlement) {
    const settlement = await outcome.structuredSettlement
    if (chatUnsupported(settlement)) {
      // An explicit chat never falls back on its own; the owner's promise is the agent's terminal.
      for (const tab of ownedTabsFor(useAppStore.getState(), args.owner)) {
        useAppStore.getState().closeUnifiedTab(tab.id)
      }
      surface = 'terminal'
      outcome = launchHidden(args, surface)
      if (!outcome || 'refused' in outcome) {
        return { ok: false, reason: 'launch-refused' }
      }
    } else if (settlement.kind === 'failed' || settlement.kind === 'cancelled') {
      // The chat never started: retire its tab (nothing runs on the host) and say so.
      for (const tab of ownedTabsFor(useAppStore.getState(), args.owner)) {
        useAppStore.getState().closeUnifiedTab(tab.id)
      }
      return settlement.kind === 'cancelled'
        ? { ok: false, reason: 'cancelled' }
        : {
            ok: false,
            reason: 'launch-refused',
            ...(settlement.error instanceof Error ? { message: settlement.error.message } : {})
          }
    } else if (!launchedTabId(outcome) && !claimPublishedChat(args, settlement)) {
      return { ok: false, reason: 'not-owned' }
    }
  }
  const tab = ownedTabsFor(useAppStore.getState(), args.owner).at(-1)
  if (!tab) {
    return { ok: false, reason: 'not-owned' }
  }
  return { ok: true, tabId: tab.id, surface: tab.contentType === 'terminal' ? 'terminal' : 'chat' }
}

function terminalPtyIds(tab: OwnedTab): string[] {
  const state = useAppStore.getState()
  const bound = Object.values(state.terminalLayoutsByTabId[tab.entityId]?.ptyIdsByLeafId ?? {})
  return [...new Set([...(state.ptyIdsByTabId[tab.entityId] ?? []), ...bound])]
}

/** Stops one owned tab's process and only then removes the tab; a refusal keeps it for a retry. */
const CHAT_CLOSE_TIMEOUT_MS = 15_000
const SPAWN_SETTLE_WAIT_MS = 3_000

function unconfirmed(detail?: string): OwnedAgentSessionStop {
  const message = translate(
    'workflow.tab.sessionStopUnconfirmed',
    'Orca could not confirm the agent stopped.'
  )
  return { ok: false, reason: 'unconfirmed', message: detail ? `${message} ${detail}` : message }
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T | 'timed-out'> {
  return Promise.race([
    work,
    new Promise<'timed-out'>((resolve) => setTimeout(() => resolve('timed-out'), ms))
  ])
}

/** A detached SSH host acknowledges a kill without proof, so only a connected one can stop it. */
function sshHostUnreachable(tab: OwnedTab): boolean {
  const host = parseExecutionHostId(tab.executionHostId)
  if (host?.kind !== 'ssh') {
    return false
  }
  return useAppStore.getState().sshConnectionStates.get(host.targetId)?.status !== 'connected'
}

/** A spawn in flight has no PTY id yet; give it a moment so its process is not left behind. */
async function settledTerminalPtyIds(tab: OwnedTab): Promise<string[]> {
  const deadline = Date.now() + SPAWN_SETTLE_WAIT_MS
  let ids = terminalPtyIds(tab)
  while (
    ids.length === 0 &&
    useAppStore.getState().pendingStartupByTabId[tab.entityId] === undefined &&
    Date.now() < deadline
  ) {
    await new Promise((resolve) => setTimeout(resolve, 100))
    ids = terminalPtyIds(tab)
  }
  return ids
}

/** A chat that never started (failed or cancelled launch) has nothing on its host to stop. */
function chatNeverStarted(tab: OwnedTab): boolean {
  const lifecycle = getStructuredAgentSessionLaunchLifecycle(tab.worktreeId, tab.entityId)
  return lifecycle === 'failed' || lifecycle === 'cancelled'
}

/** Stops one owned tab's process with proof, and only then removes the tab; otherwise it stays. */
async function stopOwnedTab(tab: OwnedTab): Promise<OwnedAgentSessionStop> {
  try {
    if (tab.contentType === 'agent-session') {
      if (!chatNeverStarted(tab)) {
        const target = structuredAgentSessionTargetForTab(useAppStore.getState(), tab)
        if (!target) {
          return unconfirmed(
            translate('workflow.tab.sessionStopNoHost', 'No host serves this chat.')
          )
        }
        const closed = await withTimeout(
          closeStructuredAgentSession(target, tab.entityId),
          CHAT_CLOSE_TIMEOUT_MS
        )
        if (closed !== 'closed') {
          return unconfirmed(
            closed === 'timed-out'
              ? undefined
              : translate('workflow.tab.sessionStopUnsupported', 'The host cannot close this chat.')
          )
        }
      }
    } else {
      if (sshHostUnreachable(tab)) {
        return unconfirmed()
      }
      const killed = await withTimeout(
        settledTerminalPtyIds(tab).then((ids) =>
          Promise.all(ids.map((ptyId) => window.api.pty.kill(ptyId)))
        ),
        CHAT_CLOSE_TIMEOUT_MS
      )
      if (killed === 'timed-out') {
        return unconfirmed()
      }
    }
  } catch (error) {
    return unconfirmed(error instanceof Error ? error.message : String(error))
  }
  useAppStore.getState().closeUnifiedTab(tab.id)
  return { ok: true }
}

async function stopOwnerSessions(owner: TabOwner): Promise<OwnedAgentSessionStop> {
  for (const tab of ownedTabsFor(useAppStore.getState(), owner)) {
    const stopped = await stopOwnedTab(tab)
    if (!stopped.ok) {
      return stopped
    }
  }
  return { ok: true }
}

/**
 * Starts the owner's agent through the ordinary launch funnel (native chat or terminal, local or
 * SSH) and keeps its tab out of every tab strip. An owner holds one session: launching again
 * stops the previous one first (Change AI). The session lives until {@link disposeOwnedAgentSession};
 * unmounting the owner's surface only hides it.
 */
export function launchOwnedAgentSession(
  args: OwnedAgentSessionLaunchArgs
): Promise<OwnedAgentSessionLaunch> {
  return serialized(args.owner, () => launchForOwner(args))
}

/** Cancel: stops the owner's session (chat ended / PTY killed) and removes it; failure keeps it. */
export function disposeOwnedAgentSession(owner: TabOwner): Promise<OwnedAgentSessionStop> {
  return serialized(owner, () => stopOwnerSessions(owner))
}

/** The owner's live session tab id (restored after restart; follows a chat-to-terminal fallback). */
export function ownedAgentSessionTabId(
  state: Parameters<typeof ownedTabsFor>[0],
  owner: TabOwner
): string | null {
  return ownedTabsFor(state, owner).at(-1)?.id ?? null
}
