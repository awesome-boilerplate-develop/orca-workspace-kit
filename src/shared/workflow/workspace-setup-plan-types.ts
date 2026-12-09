// Apply plan contract shared by the builder, the runner (5A), Review & Apply (5B) and the settings page (5C).
import type { WorkspaceFileEdit } from '../workspace-kit/workspace-file-edit'
import type { WorkspaceRuleLink } from '../workspace-kit/workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from '../workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupDraft } from './workspace-setup-draft'
import type { WorkspaceSetupSkillWork } from './workspace-setup-skills-types'
import type {
  WorkspaceSetupHostFacts,
  WorkspaceSetupWriteExpectation
} from './workspace-setup-host-ops'
import type { WorkspaceSetupApplyTaskKind } from './workspace-setup-session'

export type WorkspaceSetupApplyOp =
  /** 3.6b: a group of copies or links in the root's `.claude/`; the host reports each item on its own. */
  | { type: 'skills'; repos: string[]; items: WorkspaceSetupSkillWork[] }
  /** `repos:clone` into `path`; Apply also registers the clone with Orca (D14, F5). */
  | { type: 'clone'; path: string; url: string; branch: string | null }
  /** Registers existing child repos with Orca (D14). Writes nothing. */
  | { type: 'register-repos'; paths: string[] }
  /** `repos:initGit` on the root (3.4): local, no remote, never a commit. */
  | { type: 'git-init' }
  /** `gitkeep`: a skeleton folder; an empty `.gitkeep` keeps it in the root repo while it holds nothing else. */
  | { type: 'create-dir'; path: string; gitkeep?: boolean }
  /** `expect`: the write is fenced to that file state at the host (settings baseline of the instructions). */
  | {
      type: 'edit-file'
      path: string
      edit: WorkspaceFileEdit
      expect?: WorkspaceSetupWriteExpectation
    }
  /** 3.4b: Orca's block in the root repo's own `.git/info/exclude` (layout proven on the host). */
  | { type: 'info-exclude'; patterns: string[] }
  /** 3.8: the Claude file Review showed (`identity`), re-checked after AGENTS.md is written. */
  | { type: 'claude-agents-import'; fileName: string; identity: string; edit: WorkspaceFileEdit }
  /** A `.workspace/rules/` file; the text comes from the draft at Apply and must match `contentSignature`. */
  /** `createOnly`: the file was absent at Review; Apply creates it exclusively and never overwrites one found there. */
  | {
      type: 'rule-file'
      file: string
      when: string
      contentSignature: string
      createOnly?: boolean
      /** Adds the table's lines to the file there (`append-rule-lines`), keeping its `when` and body. */
      append?: boolean
    }

export type WorkspaceSetupApplyTask = {
  /** Stable across rebuilds of the same draft, so a resumed run matches its persisted rows. */
  id: string
  kind: WorkspaceSetupApplyTaskKind
  /** English fallback; screens may label from `kind` and `target` instead. */
  label: string
  /** Root-relative target, `/` separators; `.` is the root. */
  target: string
  op: WorkspaceSetupApplyOp
  /** Resulting text of a file task, from the files read for this plan; null for other tasks. */
  preview: string | null
  /** False when the disk already matches: re-apply, or an unchanged part on the settings page (3.11). */
  changed: boolean
  /** A plan-time refusal (unreadable block, occupied clone target); Apply fails this task with it instead of writing. */
  error: string | null
  /** False for rows the rest depends on (git init, local exclude, instructions, AGENTS.md): Skip is refused. */
  skippable: boolean
  /** Rows that must be done (not skipped) before this one runs; a skipped one leaves this row skipped, untouched. */
  needs?: string[]
}

export type WorkspaceSetupPlanProblem = { field: string; message: string }

export type WorkspaceSetupPlan = {
  tasks: WorkspaceSetupApplyTask[]
  config: WorkspaceInstructionsConfig
  /** Null when the config or body cannot be written; see `problems`. */
  instructionsPreview: string | null
  /** Blocking problems in the draft; Review shows them and Apply must not start while any remain. */
  problems: WorkspaceSetupPlanProblem[]
}

/** Whether this host can run Apply at all (decided before Review, never mid-Apply). */
export type WorkspaceSetupHostSupport = { supported: true } | { supported: false; reason: string }

export type WorkspaceSetupPlanInput = {
  draft: WorkspaceSetupDraft
  workspaceName: string
  host: WorkspaceSetupHostSupport
  /** Owner-side facts from the `inspect` host op, requested with {@link workspaceSetupInspectRequest}. */
  facts: WorkspaceSetupHostFacts
  /** False while detection was inconclusive and the member has not picked a type (D15). */
  kindConfirmed: boolean
  /** Orca lists the root as a Git project (a folder project on a Git root still needs its switch). */
  rootRegisteredAsGit: boolean
  /** Root-relative repo folders Orca already has as projects (D14). */
  registeredRepoPaths: ReadonlySet<string>
  /** Rule files already in `.workspace/rules/`; the instructions body lists them with the draft's. */
  existingRules: readonly WorkspaceRuleLink[]
  /** Signature of the `.workspace/instructions.md` text the edits started from: its write is fenced to it. */
  instructionsBaseline?: string | null
  /** Signature of each saved rule file's text the edits started from, by folded file name: its edit is fenced to it. */
  ruleFileBaselines?: Readonly<Record<string, string>>
  /**
   * Settings page (3.11): the saved settings the edits started from. Only rows the member's changes call for may
   * write; drift elsewhere (a removed AGENTS.md block, a missing folder) is left to the guided setup.
   */
  settingsScope?: WorkspaceSetupDraft | null
  /** The saved draft the edits started from (settings page or rerun): its repo paths are not admitted again. */
  savedDraft?: WorkspaceSetupDraft | null
}
