// 3.7 Work Source: the member's in-progress choice and how the saved connection reads as one line.
import { sanitizeSetupUrl } from './workspace-setup-url'
import type {
  WorkSourceProviderId,
  WorkSourceScope,
  WorkspaceInstructionsConfig
} from '../workspace-kit/workspace-instructions-config'

export type WorkSourceConnection = NonNullable<WorkspaceInstructionsConfig['workSource']>

export const WORK_SOURCE_PROVIDER_NAMES: Record<WorkSourceProviderId, string> = {
  'azure-devops': 'Azure DevOps',
  jira: 'Jira',
  github: 'GitHub',
  gitlab: 'GitLab',
  linear: 'Linear'
}

/** The account the member picked on the Account stage: what `workSource` records of it, and how it is named. */
export type WorkSourceChosenAccount = {
  id: string
  label: string
  url?: string
  account?: string
  hosting?: WorkSourceConnection['hosting']
  auth?: WorkSourceConnection['auth']
}

/** The stepper's stage: 1 Account, 2 Board, 3 Ready. */
export type WorkSourceStage = 'account' | 'scope' | 'ready'

/** Where the member is in the Work Source step; kept in the session so a restart or Finish later resumes it. */
export type WorkSourceFlow = {
  mode: 'connect' | 'skip'
  provider: WorkSourceProviderId | null
  stage: WorkSourceStage
  account: WorkSourceChosenAccount | null
  /** The scope rows being edited; only Use this scope writes them to `workSource`. */
  scopes: WorkSourceScope[]
}

export const MAX_WORK_SOURCE_SCOPES = 20

export function emptyWorkSourceFlow(provider: WorkSourceProviderId | null = null): WorkSourceFlow {
  return { mode: 'connect', provider, stage: 'account', account: null, scopes: [] }
}

/** A saved connection as the flow's last stage, so Change starts from what the file holds. */
export function workSourceFlowOf(connection: WorkSourceConnection | null): WorkSourceFlow | null {
  if (!connection) {
    return null
  }
  const label = connection.account ?? connection.url ?? ''
  return {
    mode: 'connect',
    provider: connection.provider,
    stage: 'ready',
    account: {
      id: `${connection.url ?? ''}|${connection.account ?? ''}`,
      label,
      ...(connection.url ? { url: connection.url } : {}),
      ...(connection.account ? { account: connection.account } : {}),
      ...(connection.hosting ? { hosting: connection.hosting } : {}),
      ...(connection.auth ? { auth: connection.auth } : {})
    },
    scopes: connection.scopes.map((scope) => ({ ...scope }))
  }
}

/** The connection a confirmed flow writes; null while the member has not confirmed scopes. */
export function workSourceFromFlow(flow: WorkSourceFlow): WorkSourceConnection | null {
  if (flow.mode !== 'connect' || flow.provider === null || flow.account === null) {
    return null
  }
  const { account } = flow
  return {
    provider: flow.provider,
    ...(account.hosting ? { hosting: account.hosting } : {}),
    ...(account.url ? { url: account.url } : {}),
    ...(account.account ? { account: account.account } : {}),
    ...(account.auth ? { auth: account.auth } : {}),
    access: 'read-only',
    scopes: uniqueScopes(flow.scopes.map(withoutEmpty))
  }
}

export function uniqueScopes(scopes: WorkSourceScope[]): WorkSourceScope[] {
  const seen = new Set<string>()
  return scopes.filter((scope) => {
    const key = JSON.stringify(scope)
    return !seen.has(key) && seen.add(key)
  })
}

function withoutEmpty(scope: WorkSourceScope): WorkSourceScope {
  return Object.fromEntries(
    Object.entries(scope).filter(([, value]) => typeof value === 'string' && value !== '')
  )
}

export function workSourceScopeText(scope: WorkSourceScope): string {
  const parts = [scope.project, scope.team, scope.board].filter(Boolean)
  return parts.length > 0 ? parts.join(' / ') : '—'
}

/** One line for Review and the Overview card: `Azure DevOps · account · scope; scope · read only`. */
export function workSourceSummary(connection: WorkSourceConnection): string {
  const scopes = connection.scopes.map(workSourceScopeText).join('; ')
  return [
    WORK_SOURCE_PROVIDER_NAMES[connection.provider],
    connection.account ?? connection.url,
    scopes === '' ? undefined : scopes,
    'read only'
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Skip · connect later: no connection, the member's progress kept so Connect board resumes it. */
export function skippedWorkSourceFlow(flow: WorkSourceFlow | null | undefined): WorkSourceFlow {
  return { ...(flow ?? emptyWorkSourceFlow()), mode: 'skip' }
}

/** Connect board again after a skip: a finished connection comes back with the flow. */
export function resumedWorkSourceEdit(flow: WorkSourceFlow | null | undefined): {
  workSource: WorkSourceConnection | null
  flow: WorkSourceFlow
} {
  const next: WorkSourceFlow = { ...(flow ?? emptyWorkSourceFlow()), mode: 'connect' }
  return { workSource: next.stage === 'ready' ? workSourceFromFlow(next) : null, flow: next }
}

/** Whether Continue must wait: the member chose Connect board and has not finished it. */
export function workSourceUnfinished(draft: {
  workSource: WorkSourceConnection | null
  workSourceFlow?: WorkSourceFlow | null
}): boolean {
  return (draft.workSourceFlow?.mode ?? 'connect') === 'connect' && draft.workSource === null
}

function sanitizedUrl<T extends { url?: string }>(source: T): T {
  return source.url ? { ...source, url: sanitizeSetupUrl(source.url) } : source
}

/** The connection and the step's progress with credential-free URLs (the draft lives in Orca's UI state). */
export function sanitizedWorkSourceDraft(draft: {
  workSource: WorkSourceConnection | null
  workSourceFlow?: WorkSourceFlow | null
}): {
  workSource: WorkSourceConnection | null
  workSourceFlow?: WorkSourceFlow
} {
  const flow = draft.workSourceFlow
  return {
    workSource: draft.workSource && sanitizedUrl(draft.workSource),
    ...(flow
      ? { workSourceFlow: { ...flow, account: flow.account && sanitizedUrl(flow.account) } }
      : {})
  }
}
