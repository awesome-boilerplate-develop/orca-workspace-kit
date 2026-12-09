import type React from 'react'
import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { runtimeEnvironmentIdOrLocalUnlessTwin } from '@/lib/workspace/ownership/worktree-runtime-owner'
import { NativeChatComposer } from '@/components/native-chat/composer/NativeChatComposer'
import type { NativeChatComposerHandle } from '@/components/native-chat/composer/native-chat-composer-types'
import type { NativeChatStructuredComposerTransport } from '@/components/native-chat/composer/submit/native-chat-structured-composer-transport'
import type { NativeChatComposerNotice } from '@/components/native-chat/composer/controls/native-chat-composer-notice'
import { useNativeChatComposerError } from '@/components/native-chat/composer/controls/use-native-chat-composer-notice'
import { usePreSessionNativeChatOptions } from '@/components/native-chat/session/options/structured/use-pre-session-native-chat-options'
import {
  readNativeChatComposerDraft,
  subscribeToNativeChatComposerDraft,
  updateNativeChatComposerDraft
} from '@/components/native-chat/drafts/native-chat-composer-draft-store'
import type { SessionOptionsSurface } from '../../../../../../shared/native-chat/input/native-chat-session-options'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import {
  MAX_SETUP_CHAT_MESSAGE_CHARS,
  type WorkspaceSetupSession
} from '../../../../../../shared/workflow/workspace-setup-session'
import { selectWorkflowWorkspaceRoot } from '../../menu/active-workflow-workspace'
import {
  editPendingChatText,
  patchWorkspaceSetupSession,
  type PendingChatTextField
} from '../setup-session/workspace-setup-session-patch'

const NO_COMMAND_CAUSES = {
  working: false,
  prompt: false,
  background: false,
  sending: false,
  retry: false
} as const

const NO_OPTIONS_SURFACE: SessionOptionsSurface = {
  getSnapshot: () => [],
  setOption: async () => ({ snapshot: [] }),
  invokeAction: async () => ({ snapshot: [] }),
  subscribe: () => () => {}
}

/**
 * Orca's chat composer before the setup session exists (3.2, 3.5): the agent's model and reasoning pickers, attach
 * and send. The first message starts the chat with the picked model. On Start the typed text also lives in the
 * session's pending description, so Retry, sign-in, Change AI and leaving the step keep it.
 */
export function SetupChatComposer({
  workspaceKey,
  session,
  agent,
  purpose,
  busy,
  autoFocus,
  onSend
}: {
  workspaceKey: string
  session: WorkspaceSetupSession
  agent: TuiAgent | null
  purpose: 'describe' | 'rules' | 'skills'
  busy: boolean
  autoFocus?: boolean
  /** Starts the chat with the member's text; resolves true once it was handed over. */
  onSend: (text: string) => Promise<boolean>
}): React.JSX.Element | null {
  const t = useTranslate()
  const composerRef = useRef<NativeChatComposerHandle>(null)
  // Sending empties the draft at once; the session keeps the text until the launch has read it.
  const sendingRef = useRef(false)
  const { setupId } = session
  // Memory-only scope: the session's pending description is what survives a restart.
  const scopeKey = `agent-setup:workflow-setup:${workspaceKey}:${purpose}`
  const worktreeId = useAppStore(
    (state) => selectWorkflowWorkspaceRoot(state, workspaceKey)?.rootWorktreeId
  )
  const executionHostId = useAppStore(
    (state) => selectWorkflowWorkspaceRoot(state, workspaceKey)?.executionHostId
  )
  const runtimeEnvironmentId = useAppStore((state) =>
    worktreeId ? runtimeEnvironmentIdOrLocalUnlessTwin(state, worktreeId) : null
  )
  const { composerError, reportComposerError } = useNativeChatComposerError(NO_COMMAND_CAUSES)
  const picked = session.pendingLaunchOptions
  const onPick = useCallback(
    (id: string, encoded: string) => {
      if (!agent) {
        return
      }
      patchWorkspaceSetupSession(workspaceKey, setupId, (current) => ({
        pendingLaunchOptions: {
          agent,
          options: {
            ...(current.pendingLaunchOptions?.agent === agent
              ? current.pendingLaunchOptions.options
              : {}),
            [id]: encoded
          }
        }
      }))
    },
    [agent, setupId, workspaceKey]
  )
  const options = usePreSessionNativeChatOptions({
    agent,
    executionHostId,
    worktreeId,
    scopeKey,
    picks: picked?.agent === agent ? picked.options : undefined,
    settable: !busy,
    onPick
  })

  // A terminal-only agent lists no models: its pill would only sit there disabled.
  const model = options.snapshot.find((option) => option.category === 'model')
  const pickable =
    agent !== null &&
    model !== undefined &&
    (model.disabledReason === 'models-loading' ||
      (model.kind.type === 'select' && model.kind.choices.length > 0))
  const pendingField: PendingChatTextField =
    purpose === 'describe'
      ? 'pendingDescription'
      : purpose === 'skills'
        ? 'pendingSkillsMessage'
        : 'pendingRulesMessage'
  const seedDraft = useEffectEvent(() => {
    const pending = session[pendingField]
    if (pending && readNativeChatComposerDraft(scopeKey).text === '') {
      updateNativeChatComposerDraft(scopeKey, { text: pending }, 'immediate')
    }
  })
  useEffect(() => {
    seedDraft()
    return subscribeToNativeChatComposerDraft(scopeKey, () => {
      const { text } = readNativeChatComposerDraft(scopeKey)
      if (!sendingRef.current && text.length <= MAX_SETUP_CHAT_MESSAGE_CHARS) {
        editPendingChatText(workspaceKey, pendingField, text)
      }
    })
  }, [pendingField, scopeKey, workspaceKey])

  useEffect(() => {
    if (!autoFocus) {
      return
    }
    const frame = requestAnimationFrame(() => composerRef.current?.focus({ caretAtEnd: true }))
    return () => cancelAnimationFrame(frame)
  }, [autoFocus])

  const transport = useMemo(
    (): NativeChatStructuredComposerTransport => ({
      capturePresentation: () => () => true,
      // The agent reads the first message as typed, commands included.
      dispatchCommand: async () => ({ handled: false, accepted: false, error: null }),
      send: (text) => {
        const message = text.trim()
        if (message.length > MAX_SETUP_CHAT_MESSAGE_CHARS) {
          reportComposerError(
            t('workflow.setup.chat.describeOverLimit', 'Keep it under {{max}} characters.', {
              max: MAX_SETUP_CHAT_MESSAGE_CHARS
            })
          )
          return false
        }
        reportComposerError(null)
        sendingRef.current = true
        return onSend(message).finally(() => {
          sendingRef.current = false
        })
      },
      optionsSurface: pickable ? options.surface : NO_OPTIONS_SURFACE,
      optionSnapshot: pickable ? options.snapshot : [],
      // A first message carries text: an attached image goes by its path, as in the launch prompt.
      acceptsImages: false,
      ...(worktreeId ? { worktreeId } : {}),
      onError: reportComposerError,
      runtime: runtimeEnvironmentId ? 'remote' : 'local',
      sessionId: scopeKey,
      runtimeEnvironmentId,
      ...(runtimeEnvironmentId ? { sessionPending: true } : {})
    }),
    [
      pickable,
      onSend,
      options.snapshot,
      options.surface,
      reportComposerError,
      runtimeEnvironmentId,
      scopeKey,
      t,
      worktreeId
    ]
  )
  const notices = useMemo(
    (): NativeChatComposerNotice[] =>
      composerError ? [{ key: 'composer-error', kind: 'error', ...composerError }] : [],
    [composerError]
  )
  if (!agent) {
    return null
  }
  return (
    <div data-setup-chat-composer={purpose}>
      <NativeChatComposer
        ref={composerRef}
        terminalTabId={`${scopeKey}:tab`}
        paneKey={scopeKey}
        draftScopeKey={scopeKey}
        targetPtyId={null}
        agent={agent}
        canSend={!busy}
        structuredTransport={transport}
        notices={notices}
        workspacePending
        withoutWorkspaceFooter
      />
    </div>
  )
}
