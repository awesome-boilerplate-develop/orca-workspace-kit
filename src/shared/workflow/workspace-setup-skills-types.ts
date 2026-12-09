// Host facts and host work of the Skills & subagents step (spec 3.6b): what the repos hold, and the copies and links
// Apply makes in the root's `.claude/`. Read on, and run by, the host that owns the root.
import { z } from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import type { SkillItemKind } from '../workspace-kit/skill-link-paths'

/** Repos scanned and items applied are capped so one op never reads or writes an unbounded tree. */
export const SKILLS_MAX_ITEMS = 500
export const SKILL_COPY_MAX_FILES = 300
export const SKILL_COPY_MAX_BYTES = 5 * 1024 * 1024

export type WorkspaceSetupSkillFound = {
  repo: string
  kind: SkillItemKind
  /** A skill: its folder. A subagent: its file name without `.md`, with the folders under `.claude/agents/`. */
  name: string
  /** A subagent's `name` field: the name Claude Code loads it by (two with one name load once). */
  agentName: string | null
  /** Hash of the item's files (line endings normalised), so equal items in two repos are recognised as one. */
  signature: string
  /** Time of the newest git commit touching the item's folder (ms); the newest file mtime only when git gives none. */
  changedMs: number
  files: number
  bytes: number
  /** Named in a skills lockfile of the repo: installed from a marketplace or plugin, not written by the team. */
  installed: boolean
  /** Where a secret-looking text is (never the text itself); the item must not be copied. */
  secret: { file: string; line: number } | null
  /** Why the item cannot be copied or linked (a link, too large); null when it can. */
  problem: string | null
}

export type WorkspaceSetupSkillsScan = {
  found: WorkspaceSetupSkillFound[]
  /** What the root's `.claude/` already holds, by name. */
  root: { skills: string[]; agents: string[] }
  /** Other tools' folders in the repos, listed and never touched. */
  otherTools: { repo: string; folder: string; entries: number }[]
  /** Repos or folders that could not be read. */
  problems: { repo: string; message: string }[]
  truncated: boolean
}

export type WorkspaceSetupSkillWork =
  /** Copies the repo's item into the root; `alreadyCopied`: an earlier setup did (the root keeps it, nothing is written). */
  | { action: 'copy'; kind: SkillItemKind; name: string; from: string; alreadyCopied?: boolean }
  /** `<root>/.claude/…/<prefix>-<name>` pointing at the repo's item (a subagent is copied where links need rights). */
  | { action: 'link'; kind: SkillItemKind; name: string; repo: string; prefix: string }
  /** Removes a link Aurox made earlier that the config no longer lists; never the target. */
  | { action: 'unlink'; kind: SkillItemKind; name: string; repo: string; prefix: string }

export function skillWorkKey(work: WorkspaceSetupSkillWork): string {
  return work.action === 'copy'
    ? `copy:${work.kind}:${work.name}`
    : `${work.action}:${work.kind}:${work.repo}:${work.name}`
}

/**
 * `written`: done now. `pending`: a dry run's answer, work is left. `unchanged`: already as wanted. `skipped`: not
 * done, with a reason the member can act on.
 */
export type WorkspaceSetupSkillOutcome = {
  key: string
  status: 'written' | 'unchanged' | 'pending' | 'skipped'
  reason?: string
}

export type WorkspaceSetupSkillsApplyResult = {
  /** How this host links a subagent: `copy` where a link needs rights (Windows). */
  agentLinkMode: 'link' | 'copy'
  outcomes: WorkspaceSetupSkillOutcome[]
}

export const SkillWorkSchema = lazyZodSchema(() =>
  z.discriminatedUnion('action', [
    z.object({
      action: z.literal('copy'),
      kind: z.enum(['skill', 'agent']),
      name: z.string().max(200),
      from: z.string().max(512),
      alreadyCopied: z.boolean().optional()
    }),
    z.object({
      action: z.enum(['link', 'unlink']),
      kind: z.enum(['skill', 'agent']),
      name: z.string().max(200),
      repo: z.string().max(512),
      prefix: z.string().max(32)
    })
  ])
)
