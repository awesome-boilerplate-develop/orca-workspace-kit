export type AzureDevOpsHosting = 'services' | 'server'
export type AzureDevOpsAuthMethod = 'azure-cli' | 'pat'

export type AzureDevOpsAccountUser = {
  id: string
  displayName: string
  email: string | null
}

/** Never carries a secret; the PAT lives only in the main-process credential store. */
export type AzureDevOpsAccount = {
  id: string
  hosting: AzureDevOpsHosting
  /** Organization URL (Services) or collection URL (Server), without a trailing slash. */
  url: string
  organization: string | null
  auth: AzureDevOpsAuthMethod
  user: AzureDevOpsAccountUser
  addedAt: number
  /** Directory (Microsoft Entra tenant) of the organization; Azure CLI tokens are always requested for it. */
  tenantId?: string
  /** The directory's name when `az` knows it; the UI falls back to the id. */
  tenantName?: string
  /** False when the stored PAT is missing or unreadable: the account needs a re-sign-in. */
  signedIn: boolean
}

export type AzureDevOpsFailureReason =
  | 'invalid-url'
  | 'not-azure-devops'
  | 'unreachable'
  | 'unauthorized'
  | 'forbidden'
  | 'missing-work-items-scope'
  | 'no-projects'
  | 'pat-required'
  | 'pat-unreadable'
  | 'az-not-installed'
  | 'az-not-signed-in'
  | 'az-no-access'
  | 'az-failed'
  | 'account-not-found'
  | 'not-found'
  | 'server-error'

/** Which form field the UI should put the message under. */
export type AzureDevOpsFailureField = 'url' | 'credential' | 'azure-cli' | 'scope' | 'general'

export type AzureDevOpsFailure = {
  ok: false
  reason: AzureDevOpsFailureReason
  field: AzureDevOpsFailureField
  message: string
  /** Azure CLI account that is signed in, when `az` works but lacks access. */
  signedInAs?: string
  /** Directory the failure is about, so the UI can show `az login --tenant`. */
  tenantId?: string
}

export type AzureDevOpsResult<T> = ({ ok: true } & T) | AzureDevOpsFailure

export type AzureDevOpsCredentialInput = {
  hosting: AzureDevOpsHosting
  url: string
  auth: AzureDevOpsAuthMethod
  /** Required for `pat`. Sent renderer to main only. */
  pat?: string
  /** Azure CLI: the directory to sign in to; main finds it from the URL when absent. */
  tenantId?: string
}

export type AzureDevOpsVerified = {
  hosting: AzureDevOpsHosting
  url: string
  organization: string | null
  user: AzureDevOpsAccountUser
  projectCount: number
  /** Set when the organization was read through Azure CLI. */
  tenantId?: string
  tenantName?: string
}

export type AzureDevOpsRemoteDetection = {
  hosting: AzureDevOpsHosting
  url: string
  organization: string | null
  project: string
  matchingAccountIds: string[]
}

export type AzureDevOpsProject = { id: string; name: string }

export type AzureDevOpsTeam = {
  id: string
  name: string
  /** The signed-in user belongs to this team; these are listed first. */
  isMember: boolean
}

export type AzureDevOpsBoardLevel = {
  id: string
  name: string
  kind: 'requirement' | 'portfolio'
  workItemTypes: string[]
  /** The requirement level (Stories / Backlog items): preselect it. */
  isDefault: boolean
}

/** project only = whole project; + team = its area paths; + board = that level's work item types. */
export type AzureDevOpsScope = {
  project: string
  team?: string
  boardId?: string
}

export type AzureDevOpsWorkItem = {
  id: number
  title: string
  type: string
  state: string
  /** The process's state category (Proposed, InProgress, Resolved, Completed, Removed); null when it could not be read. */
  stateCategory: string | null
  assignee: { displayName: string; email: string | null } | null
  parentId: number | null
  parentTitle: string | null
  areaPath: string
  iterationPath: string
  project: string
  url: string
  changedDate: string
}

export type AzureDevOpsWorkItemPage = {
  items: AzureDevOpsWorkItem[]
  total: number
  /** The scope has more than 19,999 items; only the 19,999 most recently changed are read. */
  capped: boolean
  /** Pass back as `offset` for the next page; null on the last page. */
  nextOffset: number | null
}

export type AzureDevOpsWorkItemCount = {
  total: number
  perScope: number[]
  capped: boolean
}
