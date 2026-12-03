// The setup chat's status line and refusal copy for the Start and Rules steps (3.2, 3.5, 3.12; Step 6D).
import type { Translate } from '@/i18n/use-translate'
import type { WorkspaceSetupChatRefusal } from '@/store/slices/ui/ui-slice-workspace-setup-actions'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'

export type SetupChatRefusalCopy = {
  text: string
  /** What to do next; setup always goes on without the chat (manual tables). */
  hint: string
  retry: boolean
  /** Retry starts the agent again (a terminal agent that may have stopped): labelled Restart. */
  restart?: boolean
  signIn: boolean
  chooseAi: boolean
  dismiss: boolean
}

function withDetail(text: string, message: string | undefined): string {
  return message ? `${text} ${message}` : text
}

export function setupChatRefusalCopy(
  t: Translate,
  refusal: WorkspaceSetupChatRefusal,
  agent: string,
  signInAware: boolean
): SetupChatRefusalCopy {
  const manual = t(
    'workflow.setup.chat.manualPath',
    'Setup still works without the chat: add repositories and sort rules by hand on their steps.'
  )
  const base = { retry: false, signIn: false, chooseAi: false, dismiss: false }
  switch (refusal.reason) {
    case 'unsupported-host':
      return {
        ...base,
        text: t(
          'workflow.setup.chat.pairedServer',
          'The setup chat cannot run in a workspace on a paired Aurox server yet.'
        ),
        hint: manual
      }
    case 'no-root':
      return {
        ...base,
        retry: true,
        text: t('workflow.setup.apply.noRoot', 'Aurox cannot reach this workspace’s folder.'),
        hint: manual
      }
    case 'no-agent':
      return {
        ...base,
        chooseAi: true,
        text: t('workflow.setup.chat.noAgent', 'Choose an AI for setup first.'),
        hint: manual
      }
    case 'not-signed-in':
      return {
        ...base,
        retry: true,
        signIn: signInAware,
        text: capitalizeSentenceStarts(
          t('workflow.setup.chat.notSignedIn', '{{agent}} is not signed in.', { agent })
        ),
        hint: t('workflow.setup.chat.signInThenRetry', 'Sign in, then Retry. Or Change AI.')
      }
    case 'launch-failed':
    case 'launch-refused':
    case 'not-owned':
    case 'stop-failed':
    case 'cancelled':
      return {
        ...base,
        retry: true,
        signIn: signInAware && refusal.reason === 'launch-failed',
        text: withDetail(
          capitalizeSentenceStarts(
            t('workflow.setup.chat.launchFailed', '{{agent}} could not start.', { agent })
          ),
          refusal.message
        ),
        hint:
          signInAware && refusal.reason === 'launch-failed'
            ? t(
                'workflow.setup.chat.launchFailedSignedOut',
                'If {{agent}} is signed out, sign in, then Retry. Or Change AI.',
                { agent }
              )
            : t('workflow.setup.chat.retryOrChange', 'Retry, or Change AI.')
      }
    case 'no-session':
      return {
        ...base,
        retry: true,
        text: t('workflow.setup.chat.noSession', 'The setup chat is not running.'),
        hint: t(
          'workflow.setup.chat.retryStarts',
          'Retry starts it again with your answers so far.'
        )
      }
    case 'unconfirmed':
      return {
        ...base,
        dismiss: true,
        text: withDetail(
          t(
            'workflow.setup.chat.stopUnconfirmed',
            'Aurox could not confirm that {{agent}} stopped.',
            {
              agent
            }
          ),
          refusal.message
        ),
        hint: t('workflow.setup.chat.stopHint', 'Cancel setup again to retry the stop.')
      }
    case 'manual-delivery':
      return {
        ...base,
        retry: true,
        restart: true,
        text: t(
          'workflow.setup.chat.manualDelivery',
          'Aurox does not type into {{agent}}’s terminal during setup. Paste this message into {{agent}} yourself.',
          { agent }
        ),
        hint: t(
          'workflow.setup.chat.manualDeliveryHint',
          'Copy the message, paste it into {{agent}} in the terminal below and press Enter there, then choose I’ve pasted it. If {{agent}} stopped, restart it first.',
          { agent }
        )
      }
    case 'plan-changed':
      return {
        ...base,
        dismiss: true,
        text: t(
          'workflow.setup.chat.planChanged',
          'The plan changed before your answers were sent. Review the new questions.'
        ),
        hint: t('workflow.setup.chat.planChangedHint', 'Nothing was sent to {{agent}}.', { agent })
      }
    case 'send-refused':
    case 'empty-message':
    case 'nothing-to-fix':
      return {
        ...base,
        dismiss: true,
        text: withDetail(
          t('workflow.setup.chat.sendFailed', 'The message did not reach {{agent}}.', { agent }),
          refusal.message
        ),
        hint: t('workflow.setup.chat.sendAgain', 'Try the action again once the chat is running.')
      }
  }
}

/** One line for the session's phase; null while no chat has been asked for yet. */
export function setupChatPhaseText(
  t: Translate,
  view: Pick<WorkspaceSetupChatView, 'chat' | 'phase'>,
  agent: string
): string | null {
  if (!view.chat) {
    return null
  }
  switch (view.phase) {
    case 'gone':
      return t('workflow.setup.chat.ended', 'The setup chat stopped.')
    case 'failed':
      return null
    case 'starting':
      // A terminal agent may never report status: say what is known instead of an endless "Starting".
      return view.chat.surface === 'terminal'
        ? capitalizeSentenceStarts(
            t(
              'workflow.setup.chat.terminalAgent',
              '{{agent}} runs in its terminal below. Aurox reads the plan file each time it changes.',
              { agent }
            )
          )
        : t('workflow.setup.chat.starting', 'Starting {{agent}}…', { agent })
    case 'working':
      return capitalizeSentenceStarts(
        t('workflow.setup.chat.working', '{{agent}} is working…', { agent })
      )
    case 'needs-input':
      return capitalizeSentenceStarts(
        t('workflow.setup.chat.needsInput', '{{agent}} is waiting for your answer in the chat.', {
          agent
        })
      )
    case 'idle':
      return t('workflow.setup.chat.waiting', 'Waiting for you.')
  }
}
