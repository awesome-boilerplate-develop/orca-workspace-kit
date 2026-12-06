// The Work Source provider contract (3.7): one shape the step's UI reads, one adapter per provider.
import type {
  WorkSourceProviderId,
  WorkSourceScope
} from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkSourceChosenAccount } from '../../../../../../shared/workflow/workspace-setup-work-source'

/** `field`: the add-account form field the error belongs under (its key); absent: the form's main field. */
export type WorkSourceFailure = {
  ok: false
  error: string
  field?: string
  /** A terminal command that fixes it (Azure CLI sign-in to a directory); shown under the field with Check again. */
  command?: string
}
export type WorkSourceResult<T> = { ok: true; value: T } | WorkSourceFailure

/** A saved account (machine-wide) as the Account stage lists it. */
export type WorkSourceAccountOption = WorkSourceChosenAccount & {
  /** Second line: host, user and how it signs in. */
  detail: string
  /** The account's host, to match it with a repository remote. */
  host?: string
  /** The saved sign-in no longer works: the block offers Reconnect. */
  expired?: boolean
}

/** A message under a field that depends on the typed values; while one shows, the form cannot be tested or saved. */
export type WorkSourceFieldNotice = {
  title: string
  detail: string
  actionLabel: string
  /** Values the action sets; nothing changes until the member presses it. */
  apply: Record<string, string>
  /** Read out politely once the action ran. */
  announce: string
  /** Key of the field that takes focus after the action. */
  focusKey: string
}

export type WorkSourceFormField = {
  key: string
  label: string
  kind: 'text' | 'secret' | 'choice'
  hint?: string
  placeholder?: string
  initial?: string
  /** `choice` only. */
  options?: readonly { value: string; label: string }[]
  /** Shown while any of these fields holds its value. */
  showWhen?: readonly { key: string; equals: string }[]
  tokenLink?: string
  half?: boolean
  notice?: (values: Record<string, string>) => WorkSourceFieldNotice | null
}

/** How the add-account form signs in: fields the app tests, or a CLI the member runs in a terminal. */
export type WorkSourceAddForm =
  | {
      kind: 'fields'
      title: string
      fields: readonly WorkSourceFormField[]
      testLabel: string
    }
  | {
      kind: 'cli'
      title: string
      /** Shown as the command to run in a terminal at the workspace root. */
      command: (host: string) => string
      hostLabel: string
      hostInitial: string
      testLabel: string
      hint: string
    }

export type WorkSourceOption = {
  value: string
  label: string
  /** The field starts on it (a team the member belongs to, the requirement board level). */
  preselect?: boolean
}

/** What a repository remote says about this provider: form values, matching saved accounts and a project. */
export type WorkSourceRemoteHint = {
  formValues: Record<string, string>
  accountIds: string[]
  project?: string
}

export type WorkSourceLevel = {
  key: keyof WorkSourceScope
  label: string
  hint?: string
  /** Text of the leading choice that reads the whole parent (a narrower field); absent: a choice is required. */
  whole?: string
}

/** What a provider adapter knows about this workspace. */
export type WorkSourceContext = {
  repoPath: string
  repoId: string
  /** Remotes of the repositories in the workspace. */
  remotes: readonly string[]
}

export type WorkSourceProvider = {
  id: WorkSourceProviderId
  name: string
  /** The noun in "+ Add another …". */
  accountNoun: string
  addForm: WorkSourceAddForm
  levels: readonly WorkSourceLevel[]
  /** Reads the repository remotes for an organization, matching accounts and a project; absent: no hint. */
  remoteHint?: (ctx: WorkSourceContext) => Promise<WorkSourceRemoteHint | null>
  listAccounts: (ctx: WorkSourceContext) => Promise<WorkSourceResult<WorkSourceAccountOption[]>>
  /** Checks the form's values without keeping anything: `who` is the "Connected as" text. */
  testNew: (
    values: Record<string, string>,
    ctx: WorkSourceContext
  ) => Promise<WorkSourceResult<{ who: string }>>
  /** Saves the account on this computer (machine-wide) and returns it as listed. */
  saveNew: (
    values: Record<string, string>,
    ctx: WorkSourceContext
  ) => Promise<WorkSourceResult<WorkSourceAccountOption>>
  /** Whether the saved account can read; `summary` says what it reached. */
  verify: (
    account: WorkSourceChosenAccount,
    ctx: WorkSourceContext
  ) => Promise<WorkSourceResult<{ summary?: string }>>
  /** The choices of one level, given the scope's earlier levels. */
  listOptions: (
    account: WorkSourceChosenAccount,
    level: keyof WorkSourceScope,
    parents: WorkSourceScope,
    ctx: WorkSourceContext
  ) => Promise<WorkSourceResult<WorkSourceOption[]>>
  /** Work items the scope reads; null when the provider cannot count cheaply. */
  countReadable: (
    account: WorkSourceChosenAccount,
    scope: WorkSourceScope,
    ctx: WorkSourceContext
  ) => Promise<number | null>
  /** Where the board opens on the provider's site; absent when it has no board page. */
  boardUrl?: (account: WorkSourceChosenAccount, scope: WorkSourceScope) => string | null
}

export function failure(error: unknown, fallback: string, field?: string): WorkSourceFailure {
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return { ok: false, error: text || fallback, ...(field ? { field } : {}) }
}
