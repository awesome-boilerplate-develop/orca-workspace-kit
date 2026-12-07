import { useCallback, useEffect, useState } from 'react'
import { useAppStore } from '@/store'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import type { WorkspaceSetupHostFacts } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import { claudeCheckInput } from '../../../../../../shared/workflow/workspace-setup-host-ops'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupPlan } from '../../../../../../shared/workflow/workspace-setup-plan'
import { buildWorkspaceSetupPlan } from '../../../../../../shared/workflow/workspace-setup-plan'
import type { WorkspaceSetupSession } from '../../../../../../shared/workflow/workspace-setup-session'
import { checkClaudeAgentsImport } from '../../../../../../shared/workspace-kit/claude-agents-import'
import {
  readWorkspaceSetupPlanInput,
  type WorkspaceSetupPlanSession
} from './workspace-setup-plan-inputs'
import { resolveWorkspaceSetupRoot, type WorkspaceSetupRoot } from './workspace-setup-root'

type PlanRead = {
  /** The draft, detection and root this plan was built from. */
  draft: WorkspaceSetupDraft
  detection: WorkspaceSetupSession['detection']
  /** The settings baseline it was fenced and scoped to (null for a fresh guided setup). */
  baseline: WorkspaceSetupSession['settingsBaseline'] | null
  rootIdentity: string
  /** A Retry or a stale-plan refusal asks for a new read: the old one no longer counts as current. */
  generation: number
  plan: WorkspaceSetupPlan | null
  facts: WorkspaceSetupHostFacts | null
  error: string | null
}

export type WorkspaceSetupPlanState = {
  /** The last plan built, for previews; it may lag the draft by one host read. */
  plan: WorkspaceSetupPlan | null
  facts: WorkspaceSetupHostFacts | null
  /**
   * `current`: the plan was built for exactly this draft, detection and root, so Continue and Apply may trust it;
   * `pending`: a read for the current draft is due or running; `error`: the last read for it failed.
   */
  status: 'current' | 'pending' | 'error'
  error: string | null
  /** The draft `plan` was built for: a plan for an older draft is a preview of answers no longer on screen. */
  forDraft: WorkspaceSetupDraft | null
  reload: () => void
}

/** Draft edits arrive per keystroke; one host round trip per pause. */
const PLAN_DEBOUNCE_MS = 300

/**
 * The Apply plan and host facts for the current draft, rebuilt after each pause in editing. With `recordClaudeFacts`
 * (the guided wizard) it also stores the host's 3.8 Claude check in the draft the read was for, which the plan's
 * import row reads; the settings page leaves it off so opening it never creates a change.
 */
export function useWorkspaceSetupPlan(
  workspaceKey: string,
  root: WorkspaceSetupRoot | null,
  session: WorkspaceSetupPlanSession | null,
  options: { enabled: boolean; recordClaudeFacts: boolean }
): WorkspaceSetupPlanState {
  const [read, setRead] = useState<PlanRead | null>(null)
  const [generation, setGeneration] = useState(0)
  const draft = session?.draft ?? null
  const detection = session?.detection ?? null
  const mode = session?.mode
  const baseline = session?.settingsBaseline ?? null
  // The root object is rebuilt on every store read; its host, key and path identify it.
  const rootIdentity = root ? `${root.executionHostId}\0${root.key}\0${root.rootPath}` : null
  const { enabled, recordClaudeFacts: record } = options
  useEffect(() => {
    const target = rootIdentity ? resolveWorkspaceSetupRoot(workspaceKey) : null
    if (!enabled || !target || !rootIdentity || !draft || !detection) {
      return
    }
    let live = true
    const timer = setTimeout(() => {
      const built = (input: Partial<PlanRead>): PlanRead => ({
        draft,
        detection,
        baseline,
        rootIdentity,
        generation,
        plan: null,
        facts: null,
        error: null,
        ...input
      })
      void readWorkspaceSetupPlanInput(target, {
        draft,
        detection,
        mode,
        settingsBaseline: baseline
      })
        .then((input) => {
          if (!live) {
            return
          }
          setRead(
            built({
              plan: buildWorkspaceSetupPlan(input),
              facts: input.host.supported ? input.facts : null
            })
          )
          if (record && input.host.supported) {
            recordClaudeFacts(workspaceKey, draft, input.facts)
          }
          // The Rules chat reads team docs sources from these same facts (3.5), never from a second scan.
          const paths = input.host.supported ? input.facts.paths : null
          useAppStore
            .getState()
            .setWorkspaceSetupChatLive(workspaceKey, (chat) =>
              isDeepEqual(chat.teamDocsPaths ?? null, paths)
                ? chat
                : { ...chat, teamDocsPaths: paths }
            )
        })
        .catch((error: unknown) => {
          if (live) {
            setRead(built({ error: error instanceof Error ? error.message : String(error) }))
          }
        })
    }, PLAN_DEBOUNCE_MS)
    return () => {
      // A read that answers after this draft changed, or after unmount, is dropped with its draft write.
      live = false
      clearTimeout(timer)
    }
  }, [enabled, rootIdentity, draft, detection, mode, baseline, generation, workspaceKey, record])
  const reload = useCallback(() => setGeneration((value) => value + 1), [])
  const forCurrent =
    read !== null &&
    read.draft === draft &&
    read.detection === detection &&
    read.baseline === baseline &&
    read.rootIdentity === rootIdentity &&
    read.generation === generation
  // A failed read keeps the last good plan for previews, never for gating.
  const lastGood = read?.plan ? read : null
  return {
    plan: lastGood?.plan ?? null,
    facts: lastGood?.facts ?? null,
    status: forCurrent ? (read.error ? 'error' : 'current') : 'pending',
    error: forCurrent ? read.error : null,
    forDraft: lastGood?.draft ?? null,
    reload
  }
}

/**
 * 3.8: the check Review shows and Apply re-runs; a fresh `needs-import` proposes the import (member can turn it off).
 * Written only into the draft the read was for: an edit, a cancel or a new session since then gets nothing.
 */
function recordClaudeFacts(
  workspaceKey: string,
  readFor: WorkspaceSetupDraft,
  facts: WorkspaceSetupHostFacts
): void {
  const check = checkClaudeAgentsImport(claudeCheckInput(facts.claude.files))
  const version = facts.claude.version
  const store = useAppStore.getState()
  const session = store.workspaceSetupByWorkspace[workspaceKey]
  const current = session?.draft.agentInstructions
  if (
    !session ||
    !current ||
    session.draft !== readFor ||
    (JSON.stringify(current.claudeCheck) === JSON.stringify(check) &&
      current.claudeVersion === version)
  ) {
    return
  }
  const proposeImport =
    check.status === 'needs-import' && current.claudeCheck?.status !== 'needs-import'
  store.transitionWorkspaceSetupSession(workspaceKey, session, {
    ...session,
    draft: {
      ...session.draft,
      agentInstructions: {
        claudeCheck: check,
        claudeVersion: version,
        importChosenByMember: current.importChosenByMember,
        // The member's own choice stands while an import is still needed; otherwise a fresh need is proposed.
        addAgentsImport:
          check.status !== 'needs-import'
            ? false
            : current.importChosenByMember
              ? current.addAgentsImport
              : proposeImport || current.addAgentsImport
      }
    }
  })
}
