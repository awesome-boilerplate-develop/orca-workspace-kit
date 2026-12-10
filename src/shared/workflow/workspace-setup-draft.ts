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
import type { WorkspaceSetupSkillsDraft } from './workspace-setup-skills-draft'
import { savedSkillsDraft } from './workspace-setup-skills-saved'
import type {
  WorkspaceSetupRuleDecision,
  WorkspaceSetupRuleFile
} from './workspace-setup-rule-draft-types'
import { skillsConfigParts } from './workspace-setup-skills-draft'
import type { WorkSourceFlow } from './workspace-setup-work-source'
import { sanitizedWorkSourceDraft, workSourceFlowOf } from './workspace-setup-work-source'
import { sanitizeSetupUrl } from './workspace-setup-url'
import { stripPastedUrlCredentials } from './workspace-setup-clone-paste'
import { repoConfigFacts } from './workspace-setup-repo-what'

/** D15: a plain root or a root holding repos is multi-repo; a Git root without nested repos is single-repo. */
export type WorkspaceSetupKind = 'multi-repo' | 'single-repo'

/** Where a repo row came from; drives the Repositories labels (3.3: Rule match, From chat, Will clone, Review). */
export type WorkspaceSetupRepoSource = 'scan' | 'chat' | 'manual'

/** Row fields the member can set on the Repositories step; `clone` covers its URL and branch. */
export type WorkspaceSetupRepoField = 'included' | 'roles' | 'path' | 'clone' | 'docs' | 'what'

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
  /** H3 "What it is": one line, at most REPO_WHAT_MAX_CHARS. Absent or empty: nobody described the repo yet. */
  what?: string
  /** Where `what` came from when the member did not type it: the Start chat plan or Suggest. Absent: saved config. */
  whatFrom?: 'chat'
  /** H3: the 2–3 main frameworks, one line: from the saved config or the agent's plan; wins over `detectedStack`. */
  stack?: string
  /** H3: frameworks Aurox read from the repo's package.json and config files with the scan. Absent: unknown or none. */
  detectedStack?: string
  /** H3: epoch ms of the newest commit, read from the repo's host with the scan; null without commits, absent unknown. */
  lastCommitAt?: number | null
  /** H3: the folder holds an `AGENTS.md` (read with the scan; Apply reads it again). Absent: unknown. */
  hasAgentsMd?: boolean
  /** This repo's own team docs (multi-repo, 3.6); same shapes as `docs.team`. Absent: none. */
  docs?: WorkspaceTeamDocs
  /** Fields the member set; a chat plan never overrides them. A `manual` row is the member's in full. Absent: none. */
  memberEdits?: WorkspaceSetupRepoField[]
  /** The folder was found on disk (scan or saved config); a chat plan's claims are checked against it. */
  onDisk?: boolean
  /** Roles come from the saved config (settings re-run): a chat plan suggests a change instead of making it. */
  fromConfig?: boolean
}

export type {
  WorkspaceSavedRuleAnchor,
  WorkspaceSetupRuleAction,
  WorkspaceSetupRuleDecision,
  WorkspaceSetupRuleField,
  WorkspaceSetupRuleFile
} from './workspace-setup-rule-draft-types'
export {
  MAX_RULE_FILE_CHARS,
  MAX_RULE_TEXT_CHARS,
  MAX_RULE_WHEN_CHARS
} from './workspace-setup-rule-draft-types'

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
  /** 3.6b Skills & subagents (multi-repo): what Apply copies into and links in the root's `.claude/`. Absent: not set up. */
  skills?: WorkspaceSetupSkillsDraft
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
      ...(repo.what ? { what: repo.what } : {}),
      ...(repo.stack ? { stack: repo.stack } : {}),
      ...(repo.remote ? { remoteUrl: repo.remote } : {}),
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
    workSourceFlow: workSourceFlowOf(config.workSource),
    ...(config.kind === 'multi-repo' ? { skills: savedSkillsDraft(config) } : {})
  }
}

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
export function workspaceConfigFromDraft(
  draft: WorkspaceSetupDraft,
  options: { agentLinkMode?: 'link' | 'copy' } = {}
): WorkspaceInstructionsConfig {
  const included = includedDraftRepos(draft)
  const { skills, prefixByRepo } = skillsConfigParts(
    draft.kind,
    draft.skills,
    new Set(included.map((repo) => repo.path)),
    options.agentLinkMode
  )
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
    repos: included.map((repo) => ({
      path: repo.path,
      roles: [...repo.roles],
      ...(draft.kind === 'multi-repo' ? repoConfigFacts(repo) : {}),
      ...(repo.docs && !isTeamDocsEmpty(repo.docs) ? { docs: repo.docs } : {}),
      ...(prefixByRepo[repo.path] ? { skillPrefix: prefixByRepo[repo.path] } : {})
    })),
    ...(skills === undefined ? {} : { skills })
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
