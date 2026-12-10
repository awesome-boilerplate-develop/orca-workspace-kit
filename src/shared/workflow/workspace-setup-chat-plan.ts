// The setup agent's validated setup plan → the Project Setup draft (spec 3.2, 3.6, 3.12). Pure; paths and URLs are
// checked again by the plan builder before Apply. A merge never overrides what the member set (member edits).
import type { SetupPlan, SetupPlanTeamDocs } from '../workspace-kit/setup-plan-schema'
import { WORKSPACE_ROOT_REPO_PATH } from '../workspace-kit/workspace-instructions-config'
import { foldWorkspacePath } from '../workspace-kit/workspace-repo-folder'
import type { WorkspaceTeamDocs } from '../workspace-kit/workspace-instructions-config'
import { sameCloneOrigin, sharedCloneError } from '../workspace-kit/workspace-relative-path'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupDraftRepo,
  WorkspaceSetupTeamDocsSource
} from './workspace-setup-draft'
import { sanitizeWorkspaceSetupDraft, scannedWorkspaceRepo } from './workspace-setup-draft'
import type { RepoPatch } from './workspace-setup-member-edits'
import { applyMemberDraftEdit, isMemberRepoField } from './workspace-setup-member-edits'

/** Plan entries the merge did not take as written; the Start, Repositories and Docs steps show them for review. */
export type SetupPlanMergeNote =
  | {
      reason:
        | 'not-on-disk' // `existing`, but the scan never found the folder: left unticked
        | 'remote-differs' // `clone` into a folder on disk with another (or no) remote: no clone set
        | 'already-cloned' // another row already clones this repository: no second clone
        | 'team-repo-unknown' // team docs in a workspace repo the draft does not list
        | 'team-repo-left-out' // team docs in a folder the member left out
        | 'team-repo-conflict' // team docs in a listed repo from another URL or branch
      path: string
    }
  /** The plan differs from a setting the member (or the saved config) made; `acceptSetupPlanNote` takes it. */
  | { reason: 'kept-setting'; from: 'member' | 'config'; path: string; patch: RepoPatch }
  | {
      reason: 'kept-team-docs'
      from: 'member' | 'config'
      team: WorkspaceTeamDocs
      teamSource: WorkspaceSetupTeamDocsSource
    }

export type SetupPlanMerge = { draft: WorkspaceSetupDraft; notes: SetupPlanMergeNote[] }

type PlanRepo = SetupPlan['repos'][number]
type RepoClone = WorkspaceSetupDraftRepo['clone']

function samePath(left: string, right: string): boolean {
  return foldWorkspacePath(left) === foldWorkspacePath(right)
}

function sameClone(left: RepoClone, right: RepoClone): boolean {
  return (
    left === right ||
    (left !== null && right !== null && left.url === right.url && left.branch === right.branch)
  )
}

/** The row already is (or will be) this repository: its planned clone or the remote found on disk. */
function holdsRepository(row: WorkspaceSetupDraftRepo, url: string): boolean {
  return row.clone
    ? sameCloneOrigin(row.clone.url, url)
    : row.remoteUrl !== null && sameCloneOrigin(row.remoteUrl, url)
}

function newChatRow(entry: PlanRepo): WorkspaceSetupDraftRepo {
  const clone =
    entry.source === 'clone' ? { url: entry.url ?? '', branch: entry.branch ?? null } : null
  return {
    ...scannedWorkspaceRepo(entry.path),
    roles: [...entry.roles],
    source: 'chat',
    clone,
    onDisk: false,
    // An `existing` folder nobody found waits unticked until a rescan finds it or the member ticks it.
    included: clone !== null,
    ...(entry.what ? { what: entry.what, whatFrom: 'chat' as const } : {}),
    ...(entry.stack ? { stack: entry.stack } : {})
  }
}

/** The plan's stack replaces the saved or detected one: the member cannot type it, so nothing of theirs is lost. */
function withPlanStack(row: WorkspaceSetupDraftRepo, entry: PlanRepo): WorkspaceSetupDraftRepo {
  return entry.stack && row.stack !== entry.stack ? { ...row, stack: entry.stack } : row
}

/** The plan's "What it is" fills a row only where the member (or the saved file) has not put words of their own. */
function withPlanWhat(row: WorkspaceSetupDraftRepo, entry: PlanRepo): WorkspaceSetupDraftRepo {
  const own =
    isMemberRepoField(row, 'what') ||
    (row.fromConfig === true && row.what && row.whatFrom !== 'chat')
  return !entry.what || (own && row.what?.trim()) || row.what === entry.what
    ? row
    : {
        ...row,
        what: entry.what,
        whatFrom: 'chat',
        memberEdits: (row.memberEdits ?? []).filter((f) => f !== 'what')
      }
}

function keptBy(row: WorkspaceSetupDraftRepo, field: 'included' | 'roles' | 'clone' | 'docs') {
  if (isMemberRepoField(row, field)) {
    return 'member' as const
  }
  const savedValue = field === 'roles' || (field === 'docs' && row.docs !== undefined)
  return savedValue && row.fromConfig ? ('config' as const) : null
}

function mergedRow(
  row: WorkspaceSetupDraftRepo,
  entry: PlanRepo,
  cloneTakenElsewhere: boolean,
  notes: SetupPlanMergeNote[]
): WorkspaceSetupDraftRepo {
  const suggested: RepoPatch = {}
  let clone = row.clone
  if (entry.source === 'clone') {
    const wanted = { url: entry.url ?? '', branch: entry.branch ?? null }
    if (cloneTakenElsewhere) {
      notes.push({ path: row.path, reason: 'already-cloned' })
    } else if (row.onDisk) {
      // Already on disk: the same remote needs no clone, another one is not this folder.
      if (!(row.remoteUrl !== null && sameCloneOrigin(row.remoteUrl, wanted.url))) {
        notes.push({ path: row.path, reason: 'remote-differs' })
      }
    } else if (keptBy(row, 'clone')) {
      if (!sameClone(row.clone, wanted)) {
        suggested.clone = wanted
      }
    } else {
      clone = wanted
    }
  } else if (!row.onDisk && clone !== null && !keptBy(row, 'clone')) {
    // A corrected plan: the folder exists after all, so the clone an earlier plan asked for goes.
    clone = null
  }
  const present = row.onDisk === true || clone !== null
  if (!present) {
    notes.push({ path: row.path, reason: 'not-on-disk' })
  }
  let roles = row.roles
  if (entry.roles.join() !== row.roles.join()) {
    if (keptBy(row, 'roles')) {
      suggested.roles = [...entry.roles]
    } else {
      roles = [...entry.roles]
    }
  }
  let included = row.included
  if (!keptBy(row, 'included')) {
    included = present
  } else if (present && !row.included) {
    suggested.included = true
  }
  if (Object.keys(suggested).length > 0) {
    const byMember = Object.keys(suggested).some((field) =>
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: RepoPatch keys are repo fields.
      isMemberRepoField(row, field as 'included' | 'roles' | 'clone')
    )
    notes.push({
      reason: 'kept-setting',
      from: byMember ? 'member' : 'config',
      path: row.path,
      patch: suggested
    })
  }
  const changed = roles !== row.roles || !sameClone(clone, row.clone) || included !== row.included
  // A row the plan changes is labelled From chat; one it only confirms keeps its label. A manual row stays manual.
  return withPlanStack(
    withPlanWhat(
      changed
        ? { ...row, roles, clone, included, source: row.source === 'manual' ? 'manual' : 'chat' }
        : row,
      entry
    ),
    entry
  )
}

/** A repo's own docs from the plan: taken unless the member (or the saved file) set them, then a note to accept. */
function repoWithDocsChoice(
  row: WorkspaceSetupDraftRepo,
  team: WorkspaceTeamDocs,
  notes: SetupPlanMergeNote[]
): WorkspaceSetupDraftRepo {
  const kept = keptBy(row, 'docs')
  if (!kept) {
    return { ...row, docs: team }
  }
  if (JSON.stringify(row.docs ?? null) !== JSON.stringify(team)) {
    notes.push({ reason: 'kept-setting', from: kept, path: row.path, patch: { docs: team } })
  }
  return row
}

type TeamDocsChoice = { team: WorkspaceTeamDocs; teamSource: WorkspaceSetupTeamDocsSource }

/** What the plan's team docs mean for this draft, or null (with a note) when they cannot be taken. */
function teamDocsFromPlan(
  team: SetupPlanTeamDocs,
  repos: readonly WorkspaceSetupDraftRepo[],
  notes: SetupPlanMergeNote[]
): TeamDocsChoice | null {
  const inRepo = (source: { branch?: string; path?: string }) => ({
    ...(source.branch !== undefined ? { branch: source.branch } : {}),
    ...(source.path !== undefined ? { path: source.path } : {})
  })
  if (team.source === 'local-folder') {
    return {
      team:
        team.externalFolder !== undefined
          ? { externalFolder: team.externalFolder }
          : { folder: team.folder ?? '' },
      teamSource: 'local-folder'
    }
  }
  // Link to the row's own spelling: a case-sensitive host has only that folder.
  const row = repos.find((entry) => samePath(entry.path, team.repo))
  if (row && !row.included) {
    notes.push({ path: row.path, reason: 'team-repo-left-out' })
    return null
  }
  if (team.source === 'workspace-repo') {
    if (!row) {
      notes.push({ path: team.repo, reason: 'team-repo-unknown' })
      return null
    }
    return { team: { repo: row.path, ...inRepo(team) }, teamSource: 'workspace-repo' }
  }
  if (!row) {
    return { team: { repo: team.repo, ...inRepo(team), url: team.url }, teamSource: 'clone-url' }
  }
  if (row.clone && !sharedCloneError(row.clone, team)) {
    return {
      team: { repo: row.path, ...inRepo(team), url: row.clone.url },
      teamSource: 'clone-url'
    }
  }
  if (!row.clone && row.remoteUrl !== null && sameCloneOrigin(row.remoteUrl, team.url)) {
    return { team: { repo: row.path, ...inRepo(team) }, teamSource: 'workspace-repo' }
  }
  notes.push({ path: row.path, reason: 'team-repo-conflict' })
  return null
}

/**
 * Review plan → (3.2): each plan repo becomes a "From chat" row, merged into the row of the same folder, or of the
 * same repository when the member moved it, or appended. What the member set, and on a re-run what the saved config
 * holds, is never overridden: the plan's different value comes back as a `kept-setting` note to accept. Rows the plan
 * does not name are untouched. `teamDocs` absent or null means "no suggestion". A single-repo workspace keeps its one
 * root row (3.3b has no chat repos).
 */
export function mergeSetupPlanIntoDraft(
  draft: WorkspaceSetupDraft,
  plan: SetupPlan
): SetupPlanMerge {
  const notes: SetupPlanMergeNote[] = []
  const repos = [...draft.repos]
  if (draft.kind === 'multi-repo') {
    for (const entry of plan.repos) {
      const atPath = repos.findIndex((row) => samePath(row.path, entry.path))
      const url = entry.source === 'clone' ? entry.url : undefined
      const owner =
        url === undefined
          ? -1
          : repos.findIndex((row, index) => index !== atPath && holdsRepository(row, url))
      const index = atPath === -1 ? owner : atPath
      if (index === -1) {
        const row = newChatRow(entry)
        if (!row.included) {
          notes.push({ path: row.path, reason: 'not-on-disk' })
        }
        repos.push(row)
      } else {
        repos[index] = mergedRow(repos[index], entry, atPath !== -1 && owner !== -1, notes)
      }
    }
  }
  if (draft.kind === 'multi-repo') {
    // Each repo's own docs, once every row (and its clone) is known: a choice may name another plan repo.
    for (const entry of plan.repos) {
      const index = repos.findIndex((row) => samePath(row.path, entry.path))
      const choice =
        index === -1 || !entry.teamDocs ? null : teamDocsFromPlan(entry.teamDocs, repos, notes)
      if (choice) {
        repos[index] = repoWithDocsChoice(repos[index], choice.team, notes)
      }
    }
  }
  let docs = draft.docs
  const choice = plan.teamDocs
    ? teamDocsFromPlan(
        plan.teamDocs,
        draft.kind === 'single-repo'
          ? repos.filter((row) => row.path === WORKSPACE_ROOT_REPO_PATH)
          : repos,
        notes
      )
    : null
  if (choice) {
    const kept = draft.docs.teamChosenByMember
      ? 'member'
      : draft.docs.teamFromConfig
        ? 'config'
        : null
    if (!kept) {
      docs = { ...draft.docs, ...choice, teamChosenByMember: false, teamFromConfig: false }
    } else if (
      JSON.stringify([draft.docs.team, draft.docs.teamSource]) !==
      JSON.stringify([choice.team, choice.teamSource])
    ) {
      notes.push({ reason: 'kept-team-docs', from: kept, ...choice })
    }
  }
  return { draft: sanitizeWorkspaceSetupDraft({ ...draft, repos, docs }), notes }
}

/** The member takes a suggestion the merge kept back; it becomes the member's own edit. */
export function acceptSetupPlanNote(
  draft: WorkspaceSetupDraft,
  note: SetupPlanMergeNote
): WorkspaceSetupDraft {
  if (note.reason === 'kept-setting') {
    return applyMemberDraftEdit(draft, { kind: 'repo', path: note.path, patch: note.patch })
  }
  if (note.reason === 'kept-team-docs') {
    return applyMemberDraftEdit(draft, {
      kind: 'team-docs',
      team: note.team,
      teamSource: note.teamSource
    })
  }
  return draft
}
