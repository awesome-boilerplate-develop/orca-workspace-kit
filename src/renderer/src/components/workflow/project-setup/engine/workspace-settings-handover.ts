// The explicit hand-over from the settings page to the guided rerun (3.11): one owner per workspace at a time.
import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import {
  MAX_PENDING_CHAT_MESSAGES,
  MAX_SETUP_CHAT_MESSAGE_CHARS,
  WORKSPACE_SETUP_STEPS,
  type WorkspaceSettingsBaseline,
  type WorkspaceSetupStepId
} from '../../../../../../shared/workflow/workspace-setup-session'
import { resolveWorkspaceSetupRoot } from './workspace-setup-root'
import { readWorkspaceSettingsSeed } from './workspace-settings-seed'
import {
  ensureGuidedSetupRerun,
  rememberRerunBaseline,
  selectWorkspaceSetupSession
} from './workspace-setup-start'

const store = useAppStore.getState

export type GuidedHandover =
  | { ok: true }
  /** `.workspace/instructions.md` changed since the edits started: Reload first (the notice shows). */
  | { ok: false; reason: 'external' }
  | { ok: false; reason: 'unavailable'; message: string }

/**
 * Run guided setup again, or a settings action that needs the AI (3.11: Organize and add-rule open Rules): the
 * file is read again first, and while it no longer holds the edits' baseline nothing opens. Otherwise the session
 * is handed to the wizard as a rerun at `stepId`, keeping its baseline (the write fence) and the settings draft to
 * give back on Close. `chatMessage` waits in the session for the setup chat.
 */
export async function openGuidedSetupFromSettings(
  workspaceKey: string,
  stepId: WorkspaceSetupStepId,
  chatMessage?: string
): Promise<GuidedHandover> {
  const root = resolveWorkspaceSetupRoot(workspaceKey)
  if (!root) {
    return {
      ok: false,
      reason: 'unavailable',
      message: translate(
        'workflow.setup.apply.noRoot',
        'Aurox cannot reach this workspace’s folder.'
      )
    }
  }
  const queued = selectWorkspaceSetupSession(workspaceKey)?.pendingChatMessages ?? []
  if (
    chatMessage !== undefined &&
    (chatMessage.length > MAX_SETUP_CHAT_MESSAGE_CHARS ||
      queued.length >= MAX_PENDING_CHAT_MESSAGES)
  ) {
    return {
      ok: false,
      reason: 'unavailable',
      message: translate(
        'workflow.setup.addRule.tooLong',
        'A rule for the setup chat holds at most {{max}} characters, and at most {{count}} wait at once.',
        { max: MAX_SETUP_CHAT_MESSAGE_CHARS, count: MAX_PENDING_CHAT_MESSAGES }
      )
    }
  }
  let fresh: WorkspaceSettingsBaseline | null
  try {
    fresh = await readWorkspaceSettingsSeed(root)
  } catch (error) {
    return {
      ok: false,
      reason: 'unavailable',
      message: error instanceof Error ? error.message : String(error)
    }
  }
  const existing = selectWorkspaceSetupSession(workspaceKey)
  if (existing && (existing.mode !== 'settings' || existing.apply)) {
    return existing.mode === 'guided' ? { ok: true } : { ok: false, reason: 'external' }
  }
  if (
    existing &&
    existing.settingsBaseline?.instructionsSignature !== fresh?.instructionsSignature
  ) {
    return { ok: false, reason: 'external' }
  }
  // The store keeps its own copy of what it is given: compare-and-set against the stored one.
  const session =
    existing ??
    ((await ensureGuidedSetupRerun(workspaceKey)) && selectWorkspaceSetupSession(workspaceKey))
  if (!session) {
    return { ok: false, reason: 'external' }
  }
  const steps = WORKSPACE_SETUP_STEPS[session.draft.kind]
  const target = steps.includes(stepId) ? stepId : steps[0]
  const opened = store().transitionWorkspaceSetupSession(workspaceKey, session, {
    ...session,
    mode: 'guided',
    handover: existing ? { draft: existing.draft } : (session.handover ?? null),
    pendingChatMessages: chatMessage
      ? [...(session.pendingChatMessages ?? []), chatMessage]
      : session.pendingChatMessages,
    wizard: {
      stepId: target,
      reachedStepIds: steps.slice(0, steps.indexOf(target) + 1),
      skippedStepIds: []
    }
  })
  if (opened && existing) {
    rememberRerunBaseline(workspaceKey, existing.draft)
  }
  return opened ? { ok: true } : { ok: false, reason: 'external' }
}
