// The answers of one guided Project Setup (add-workspace spec 3), kept per workspace until Apply or Cancel (D5).
import type { SavedReadOnlyState } from './workspace-setup-read-only-rules'
import type { ClaudeAgentsImportCheck } from '../workspace-kit/claude-agents-import'
import type { WorkspaceDocLink } from '../workspace-kit/workspace-instructions-body'
import type {
  WorkspaceInstructionsConfig,
  WorkspaceTeamDocs
} from '../workspace-kit/workspace-instructions-config'
import {
  DEFAULT_WORKSPACE_ROLES,
  isTeamDocsEmpty,
  WORKSPACE_ROOT_REPO_PATH
} from '../workspace-kit/workspace-instructions-config'
import {
  SAME_AS_PROMPT_LANGUAGE,
  resolvedWorkspaceLanguage,
  type WorkspaceLanguage
} from '../workspace-kit/workspace-language'
import type { WorkSourceFlow } from './workspace-setup-work-source'
import { sanitizedWorkSourceDraft, workSourceFlowOf } from './workspace-setup-work-source'
import { sanitizeSetupUrl } from './workspace-setup-url'
import { stripPastedUrlCredentials } from './workspace-setup-clone-paste'

/** D15: a plain root or a root holding repos is multi-repo; a Git root without nested repos is single-repo. */
export type WorkspaceSetupKind = 'multi-repo' | 'single-repo'

/** Where a repo row came from; drives the Repositories labels (3.3: Rule match, From chat, Will clone, Review). */
export type WorkspaceSetupRepoSource = 'scan' | 'chat' | 'manual'

/** Row fields the member can set on the Repositories step; `clone` covers its URL and branch. */
export type WorkspaceSetupRepoField = 'included' | 'roles' | 'path' | 'clone' | 'docs'

export type WorkspaceSetupDraftRepo = {
  /** Root-relative folder with `/` separators; `.` is the root itself (single-repo only). */
  path: string
  roles: string[]
  source: WorkspaceSetupRepoSource
  /** Set when Apply clones the repo into `path` ("Will clone"). */
  clone: { url: string; branch: string | null } | null
  /** Detected on scan, shown only (3.3b). */
  branch: string | null
  remoteUrl: string | null
  /** Git check of an existing repo against the root's ignore rules; null when unknown or not applicable. */
  ignoredByRoot: boolean | null
  /** False keeps the row but leaves it out of the config, `.gitignore` and registration. */
  included: boolean
  /** This repo's own team docs (multi-repo, 3.6); same shapes as `docs.team`. Absent: none. */
  docs?: WorkspaceTeamDocs
  /** Fields the member set; a chat plan never overrides them. A `manual` row is the member's in full. Absent: none. */
  memberEdits?: WorkspaceSetupRepoField[]
  /** The folder was found on disk (scan or saved config); a chat plan's claims are checked against it. */
  onDisk?: boolean
  /** Roles come from the saved config (settings re-run): a chat plan suggests a change instead of making it. */
  fromConfig?: boolean
}

/** 3.5. The agent's rule plan fills the decision table; Apply writes it (workspace-setup-rule-outputs). */
/** `keep`: stays in AGENTS.md (multi-repo, a rule already there); `always`: the instructions' Always section. */
export type WorkspaceSetupRuleAction =
  | 'keep'
  | 'always'
  | 'move-to-rules'
  | 'doc-link'
  | 'merge-skill'

export type WorkspaceSetupRuleDecision = {
  id: string
  title: string
  action: WorkspaceSetupRuleAction
  /** `move-to-rules`: the file under `.workspace/rules/` it lands in. */
  ruleFile: string | null
  /** `move-to-rules`: the `when` line for that file (rule plan, 3.12). */
  when?: string
  /** Set once the member changes the row; a later rule plan keeps the member's whole decision. */
  memberEdits?: WorkspaceSetupRuleField[]
  /** The `AGENTS.md` line the rule came from; a rule plan that renames the id still finds the row. */
  sourceLine?: number
  /** Where the rule plan found it: a multi-repo `keep` already in `AGENTS.md` needs no write. */
  origin?: 'agents-md' | 'chat' | 'suggested'
  /**
   * False: held, not written until the member adds it (a suggestion nobody asked for, or an agent row that may
   * repeat one the member changed or removed). Absent is included.
   */
  included?: boolean
  /** Plan item ids this row answered to besides `id`, which stays the row's own (Undo and edits target it). */
  planIds?: string[]
  /** Earlier texts of the row (the agent's and the member's), so a reworded or re-id'd plan item still finds it. */
  aliases?: string[]
  /** The member removed the row; kept so a later rule plan does not bring it back. */
  removed?: boolean
  /** The team doc a suggestion was drawn from (3.5), shown while it is a suggestion; never written to any file. */
  source?: string
  /** A rule already saved in the workspace (a rerun): the line Apply edits, moves or removes when the row changes. */
  saved?: WorkspaceSavedRuleAnchor
}

/**
 * Where a saved rule is written: a bullet of the instructions' Every task or Docs section, or of a `rules/` file.
 * `start`/`end` are the line's exact offsets in the file it was read from (Apply splices that range and nothing
 * else); `line` is the line as written and `nth` which of the identical lines in that place it is (identity only).
 */
export type WorkspaceSavedRuleAnchor = {
  place: 'always' | 'docs' | 'rule'
  /** `place: 'rule'`: the file under `.workspace/rules/`. */
  file?: string
  line: string
  nth: number
  start: number
  end: number
}

export type WorkspaceSetupRuleField =
  | 'title'
  | 'action'
  | 'ruleFile'
  | 'when'
  | 'included'
  | 'removed'

/** The rule plan's limits, kept for what the member types too: a longer field never reaches the session. */
export const MAX_RULE_WHEN_CHARS = 200
export const MAX_RULE_FILE_CHARS = 80
export const MAX_RULE_TEXT_CHARS = 400

/**
 * A `.workspace/rules/<file>` Apply creates or updates. `intent: 'create'` (a new rule): a file already there is a
 * collision to resolve, never a target; absent intent updates a file there and creates a missing one.
 */
export type WorkspaceSetupRuleFile = {
  file: string
  when: string
  content: string
  intent?: 'create' | 'update'
  /** From the Rules table: `content` lines are added to a file already there, which keeps its `when` and body. */
  addLines?: boolean
}

/** 3.6 team docs source; the stored shape is the config's `docs.team` (with `url` when cloned). */
export type WorkspaceSetupTeamDocsSource = 'workspace-repo' | 'clone-url' | 'local-folder'

export type WorkspaceSetupDraft = {
  schemaVersion: 1
  kind: WorkspaceSetupKind
  /**
   * 3.1 Choose AI. `useAsWorkspaceDefault` off writes `defaultAgent: inherit`, or `otherDefaultAgent` when the saved
   * file named a default agent other than the setup AI. `recordSetupAgent: false`: the saved file has no
   * `setupAgent` line, and none is added until the member picks an AI (no silent rewrite, 3.11).
   */
  agent: {
    agentId: string | null
    useAsWorkspaceDefault: boolean
    otherDefaultAgent?: string
    recordSetupAgent?: boolean
  }
  /**
   * 3.2 Language (Start, or Repository in a single-repo workspace). `files` may be SAME_AS_PROMPT_LANGUAGE. Absent in
   * drafts saved before it existed and in configs without it: the app language and English are used.
   */
  language?: Partial<WorkspaceLanguage>
  /** Role catalog offered on the Repositories step. */
  roles: string[]
  repos: WorkspaceSetupDraftRepo[]
  /** 3.3: clone URLs pasted but not added yet (credentials stripped); resumable, and Continue adds them. */
  pendingCloneUrls: string
  /** 3.4 Workspace Git: detected state of the root; a root without Git is always `git init`ed on Apply. */
  workspaceGit: { rootHasGit: boolean | null; hasRemote: boolean | null }
  rules: {
    skipped: boolean
    decisions: WorkspaceSetupRuleDecision[]
    files: WorkspaceSetupRuleFile[]
    /** Lines already in the instructions body's Always section; re-emitted byte for byte. */
    alwaysLines?: string[]
    /** The `when` the member set for a rule file, by folded file name: no agent row overrides it. */
    fileWhen?: Record<string, string>
  } & SavedReadOnlyState
  docs: {
    /** Null is Skip (the default). `externalFolder` is the only path allowed outside the root. */
    team: WorkspaceTeamDocs | null
    teamSource: WorkspaceSetupTeamDocsSource | null
    /** The member chose team docs on the Docs step (Skip included); a chat plan then leaves them alone. */
    teamChosenByMember?: boolean
    /** Team docs come from the saved config: a chat plan suggests a change instead of making it. */
    teamFromConfig?: boolean
    /** The instructions body's Docs section; existing lines are kept byte for byte. */
    links: WorkspaceDocLink[]
    /**
     * Link paths of team docs this setup has had (3.5): saved ones, and those the member left Docs with. A doc link
     * into one that is no longer team docs reads as broken until removed.
     */
    knownTeamDocs?: string[]
  }
  /** 3.8. `claudeCheck` is computed before Apply; Apply re-runs it after writing `AGENTS.md`. */
  agentInstructions: {
    claudeCheck: ClaudeAgentsImportCheck | null
    /** The member approved adding `@AGENTS.md` to the root Claude file (only offered on `needs-import`). */
    addAgentsImport: boolean
    /** The member set `addAgentsImport` by hand: a later host check keeps it instead of re-proposing. */
    importChosenByMember?: boolean
    claudeVersion: string | null
  }
  /** 3.7 Work Source: the connection Apply saves (null: none or skipped). */
  workSource: WorkspaceInstructionsConfig['workSource']
  /** 3.7: where the member is on the step; absent until they open it. */
  workSourceFlow?: WorkSourceFlow | null
}

export function createEmptyWorkspaceSetupDraft(
  kind: WorkspaceSetupKind,
  options: { rootHasGit?: boolean | null } = {}
): WorkspaceSetupDraft {
  return {
    schemaVersion: 1,
    kind,
    agent: { agentId: null, useAsWorkspaceDefault: false },
    roles: [...DEFAULT_WORKSPACE_ROLES],
    repos: kind === 'single-repo' ? [rootRepoRow()] : [],
    pendingCloneUrls: '',
    workspaceGit: { rootHasGit: options.rootHasGit ?? null, hasRemote: null },
    rules: { skipped: false, decisions: [], files: [] },
    docs: {
      team: null,
      teamSource: null,
      teamChosenByMember: false,
      teamFromConfig: false,
      links: []
    },
    agentInstructions: { claudeCheck: null, addAgentsImport: false, claudeVersion: null },
    workSource: null
  }
}

function rootRepoRow(): WorkspaceSetupDraftRepo {
  return {
    path: WORKSPACE_ROOT_REPO_PATH,
    roles: ['implementation'],
    source: 'scan',
    clone: null,
    branch: null,
    remoteUrl: null,
    ignoredByRoot: null,
    included: true,
    memberEdits: [],
    onDisk: true
  }
}

/** A repo row found on disk by the nested-repo scan (3.3). */
export function scannedWorkspaceRepo(path: string): WorkspaceSetupDraftRepo {
  return { ...rootRepoRow(), path, roles: ['implementation'] }
}

/** The settings page (3.11) edits the saved config through the same draft and plan as the wizard. */
export function draftFromWorkspaceConfig(
  config: WorkspaceInstructionsConfig,
  current: { docLinks: WorkspaceDocLink[]; rules: WorkspaceSetupRuleFile[]; alwaysLines?: string[] }
): WorkspaceSetupDraft {
  const draft = createEmptyWorkspaceSetupDraft(config.kind)
  return {
    ...draft,
    agent: savedAgent(config),
    // Each field on its own: a valid prompt tag survives an unusable file tag (and the other way round).
    ...(config.language?.prompt || config.language?.files
      ? {
          language: {
            ...(config.language.prompt ? { prompt: config.language.prompt } : {}),
            ...(config.language.files ? { files: config.language.files } : {})
          }
        }
      : {}),
    // Kept as saved, an empty catalog too; editors offer the default roles when it is empty.
    roles: [...config.roles],
    // The saved config stands against a chat plan, which may only suggest changes (merge notes).
    repos: config.repos.map((repo) => ({
      ...scannedWorkspaceRepo(repo.path),
      roles: [...repo.roles],
      ...(repo.docs ? { docs: repo.docs } : {}),
      fromConfig: true
    })),
    rules: {
      skipped: false,
      decisions: [],
      files: current.rules,
      ...(current.alwaysLines?.length ? { alwaysLines: current.alwaysLines } : {})
    },
    docs: {
      team: config.docs.team,
      teamSource: teamDocsSourceOf(config.docs.team),
      teamChosenByMember: false,
      teamFromConfig: true,
      links: current.docLinks
    },
    workSource: config.workSource,
    workSourceFlow: workSourceFlowOf(config.workSource)
  }
}

/** The saved agent lines as the draft holds them, so writing the draft back reproduces them exactly. */
function savedAgent(config: WorkspaceInstructionsConfig): WorkspaceSetupDraft['agent'] {
  const { defaultAgent, setupAgent } = config
  const agentId = setupAgent ?? (defaultAgent === 'inherit' ? null : defaultAgent)
  const otherDefault = defaultAgent !== 'inherit' && defaultAgent !== agentId
  return {
    agentId,
    useAsWorkspaceDefault: defaultAgent !== 'inherit' && defaultAgent === agentId,
    ...(otherDefault ? { otherDefaultAgent: defaultAgent } : {}),
    ...(setupAgent === undefined ? { recordSetupAgent: false } : {})
  }
}

/** The roles the editors offer: the workspace's catalog, or the default one when it has none. */
export function workspaceRoleCatalog(draft: WorkspaceSetupDraft): readonly string[] {
  return draft.roles.length > 0 ? draft.roles : DEFAULT_WORKSPACE_ROLES
}

/** The source a docs entry's shape stands for: a URL clones, a bare repo is one the workspace has. */
export function teamDocsSourceOf(
  team: WorkspaceTeamDocs | null
): WorkspaceSetupTeamDocsSource | null {
  if (!team) {
    return null
  }
  if ('repo' in team) {
    return team.url ? 'clone-url' : 'workspace-repo'
  }
  return 'local-folder'
}

/** The repos the config lists: included rows, in draft order. */
export function includedDraftRepos(draft: WorkspaceSetupDraft): WorkspaceSetupDraftRepo[] {
  return draft.repos.filter((repo) => repo.included)
}

/** What the config keeps of the draft's language: the known fields, "Same as prompt" resolved when it can be. */
function configLanguage(language: Partial<WorkspaceLanguage>): Partial<WorkspaceLanguage> {
  const { prompt, files } = language
  if (prompt !== undefined && files !== undefined) {
    return resolvedWorkspaceLanguage({ prompt, files })
  }
  return {
    ...(prompt !== undefined ? { prompt } : {}),
    ...(files !== undefined && files !== SAME_AS_PROMPT_LANGUAGE ? { files } : {})
  }
}

/** The `.workspace/instructions.md` frontmatter this draft writes. */
export function workspaceConfigFromDraft(draft: WorkspaceSetupDraft): WorkspaceInstructionsConfig {
  const { agentId, useAsWorkspaceDefault, otherDefaultAgent: other, recordSetupAgent } = draft.agent
  return {
    schemaVersion: 1,
    kind: draft.kind,
    ...(draft.language ? { language: configLanguage(draft.language) } : {}),
    // A form left blank is no docs at all, so opening the Docs step never changes a file.
    docs: { team: isTeamDocsEmpty(draft.docs.team) ? null : draft.docs.team },
    workSource: draft.workSource,
    defaultAgent: useAsWorkspaceDefault && agentId !== null ? agentId : (other ?? 'inherit'),
    ...(agentId !== null && recordSetupAgent !== false ? { setupAgent: agentId } : {}),
    roles: [...draft.roles],
    repos: includedDraftRepos(draft).map((repo) => ({
      path: repo.path,
      roles: [...repo.roles],
      ...(repo.docs && !isTeamDocsEmpty(repo.docs) ? { docs: repo.docs } : {})
    }))
  }
}

/** Every URL in the draft without credentials; applied before any save (the draft lives in Orca's UI state). */
export function sanitizeWorkspaceSetupDraft(draft: WorkspaceSetupDraft): WorkspaceSetupDraft {
  const team = draft.docs.team
  return {
    ...draft,
    repos: draft.repos.map((repo) => ({
      ...repo,
      ...(repo.docs ? { docs: sanitizedTeamDocs(repo.docs) } : {}),
      clone: repo.clone ? { ...repo.clone, url: sanitizeSetupUrl(repo.clone.url) } : null,
      remoteUrl: repo.remoteUrl === null ? null : sanitizeSetupUrl(repo.remoteUrl)
    })),
    pendingCloneUrls: stripPastedUrlCredentials(draft.pendingCloneUrls),
    docs: {
      ...draft.docs,
      team: team && sanitizedTeamDocs(team)
    },
    ...sanitizedWorkSourceDraft(draft)
  }
}

function sanitizedTeamDocs(team: WorkspaceTeamDocs): WorkspaceTeamDocs {
  return 'repo' in team && team.url ? { ...team, url: sanitizeSetupUrl(team.url) } : team
}

/** D15 explicit choice: a fresh draft of `kind` (single-repo keeps its root row), the AI kept, child rows kept for multi. */
export function switchDraftKind(
  draft: WorkspaceSetupDraft,
  kind: WorkspaceSetupKind
): WorkspaceSetupDraft {
  if (draft.kind === kind) {
    return draft
  }
  const fresh = createEmptyWorkspaceSetupDraft(kind, { rootHasGit: draft.workspaceGit.rootHasGit })
  return {
    ...fresh,
    agent: draft.agent,
    ...(draft.language ? { language: draft.language } : {}),
    repos:
      kind === 'multi-repo'
        ? draft.repos.filter((repo) => repo.path !== WORKSPACE_ROOT_REPO_PATH)
        : fresh.repos
  }
}
