// 3.1 sign-in, from the account roster Orca already keeps per host (Settings › AI Provider Accounts).
import { useCallback, useEffect, useState } from 'react'
import { useAppStore } from '@/store'
import { getUsageProviderAccountsSectionId } from '@/components/status-bar/usage/usage-provider-settings-target'
import type {
  ClaudeRateLimitAccountsState,
  CodexRateLimitAccountsState
} from '../../../../../../shared/agent-accounts/managed-account-types'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import {
  fetchProviderAccountsSnapshot,
  type ProviderAccountsSnapshot
} from '@/runtime/provider-accounts/observations/runtime-provider-accounts-client'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import { subscribeHostAccountSignIns } from '@/runtime/provider-accounts/sign-in/runtime-host-account-sign-in-client'

/** `unknown`: Orca has no answer for this agent or host; the agent stays usable. */
export type AgentSignInState = 'signed-in' | 'signed-out' | 'unknown'

/** Agents whose sign-in Orca observes; every other agent is only "detected". */
export const SIGN_IN_AWARE_AGENTS: ReadonlySet<TuiAgent> = new Set(['claude', 'codex'])

/**
 * The account selected for the host runtime. An explicit `host: null` is System default; only a roster without the
 * per-runtime selection (an older host) falls back to the legacy field.
 */
function hostSelection(state: {
  activeAccountId: string | null
  activeAccountIdsByRuntime?: { host: string | null }
}): string | null {
  return state.activeAccountIdsByRuntime
    ? state.activeAccountIdsByRuntime.host
    : state.activeAccountId
}

/**
 * Claude on the host runtime: only an explicit signal reads signed out (the selected managed account needs sign-in).
 * System default's email is readable only for some logins (not an API key or a cloud provider), so a readable one is
 * signed in and a missing one is unknown.
 */
export function claudeSignInState(state: ClaudeRateLimitAccountsState): AgentSignInState {
  const activeId = hostSelection(state)
  const active = activeId ? state.accounts.find((account) => account.id === activeId) : undefined
  if (active) {
    return active.needsSignIn ? 'signed-out' : 'signed-in'
  }
  return state.systemDefaultEmail ? 'signed-in' : 'unknown'
}

/** Codex on the host runtime: a selected managed account, else the real ~/.codex identity when it was resolved. */
export function codexSignInState(state: CodexRateLimitAccountsState): AgentSignInState {
  const activeId = hostSelection(state)
  if (activeId && state.accounts.some((account) => account.id === activeId)) {
    return 'signed-in'
  }
  if (!state.systemDefault) {
    return 'unknown'
  }
  return state.systemDefault.authKind === 'none' ? 'signed-out' : 'signed-in'
}

export function agentSignInState(
  snapshot: ProviderAccountsSnapshot | null,
  agent: TuiAgent
): AgentSignInState {
  if (!snapshot || !SIGN_IN_AWARE_AGENTS.has(agent)) {
    return 'unknown'
  }
  const provider = agent === 'claude' ? 'claude' : 'codex'
  if (snapshot.failedProviders?.includes(provider)) {
    return 'unknown'
  }
  return provider === 'claude'
    ? claudeSignInState(snapshot.claude)
    : codexSignInState(snapshot.codex)
}

/**
 * The host whose accounts decide: this app or the paired server owning the root. SSH hosts and roots that run in WSL
 * use accounts Orca does not observe here, so they read unknown.
 */
export function workspaceAccountsTarget(host: {
  sshConnectionId: string | null
  runtimeEnvironmentId: string | null
  runsInWsl: boolean
}): RuntimeClientTarget | null {
  if (host.sshConnectionId || host.runsInWsl) {
    return null
  }
  return host.runtimeEnvironmentId
    ? { kind: 'environment', environmentId: host.runtimeEnvironmentId }
    : { kind: 'local' }
}

/** While an agent reads signed out, re-read this often so finishing sign-in in Settings unlocks it. */
const SIGNED_OUT_RECHECK_MS = 4_000

/** The host's account roster, re-read on focus, after a host sign-in, on `refresh`, and while one reads signed out. */
export function useWorkspaceAccountsSnapshot(
  target: RuntimeClientTarget | null,
  /** Re-read on a timer only while the screen that shows sign-in is in front. */
  recheckAllowed: boolean
): {
  snapshot: ProviderAccountsSnapshot | null
  /** The first read answered (or failed), or there is nothing to read: sign-in states are final for now. */
  settled: boolean
  refresh: () => void
} {
  const [read, setRead] = useState<{
    key: string
    snapshot: ProviderAccountsSnapshot | null
  } | null>(null)
  const [generation, setGeneration] = useState(0)
  const refresh = useCallback(() => setGeneration((value) => value + 1), [])
  const environmentId = target?.kind === 'environment' ? target.environmentId : null
  const hasTarget = target !== null
  useEffect(() => {
    const current: RuntimeClientTarget | null = !hasTarget
      ? null
      : environmentId
        ? { kind: 'environment', environmentId }
        : { kind: 'local' }
    if (!current) {
      return
    }
    let live = true
    const key = `${environmentId ?? 'local'}`
    fetchProviderAccountsSnapshot(current).then(
      (next) => live && setRead({ key, snapshot: next }),
      () => live && setRead({ key, snapshot: null })
    )
    return () => {
      live = false
    }
  }, [environmentId, hasTarget, generation])
  useEffect(() => {
    window.addEventListener('focus', refresh)
    const unsubscribe = subscribeHostAccountSignIns(refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      unsubscribe()
    }
  }, [refresh])
  const readKey = `${environmentId ?? 'local'}`
  const snapshot = hasTarget && read?.key === readKey ? read.snapshot : null
  const settled = !hasTarget || read?.key === readKey
  const recheck =
    recheckAllowed &&
    snapshot !== null &&
    [...SIGN_IN_AWARE_AGENTS].some((agent) => agentSignInState(snapshot, agent) === 'signed-out')
  useEffect(() => {
    if (!recheck) {
      return
    }
    // Stops while the window is hidden and slows while unfocused; only a signed-out agent keeps it running.
    return installWindowVisibilityInterval({
      run: refresh,
      intervalMs: SIGNED_OUT_RECHECK_MS,
      slowWhileUnfocused: true
    })
  }, [recheck, refresh])
  return { snapshot, settled, refresh }
}

/** Orca's own sign-in flow for this agent, on the workspace's host (Settings › AI Provider Accounts there). */
export function openAgentSignIn(agent: 'claude' | 'codex', host: RuntimeClientTarget | null): void {
  const { openSettingsTarget, openSettingsPage } = useAppStore.getState()
  openSettingsTarget({
    pane: 'accounts',
    repoId: null,
    sectionId: getUsageProviderAccountsSectionId(agent) ?? undefined,
    ...(host?.kind === 'environment' ? { hostScope: host, intent: 'native-accounts' as const } : {})
  })
  openSettingsPage()
}
