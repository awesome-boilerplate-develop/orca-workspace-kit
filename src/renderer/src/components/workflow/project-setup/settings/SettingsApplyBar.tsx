import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import type { SettingsTopic } from './settings-topic-tabs'

export type SettingsApplyBarState =
  | { kind: 'clean' }
  /**
   * `writes`: the files and steps Apply changes runs, from a plan built for these answers (null while read).
   * `blocked`: this host cannot apply (SSH); the reason is at the top of the page.
   */
  | { kind: 'dirty'; count: number; writes: string[] | null; blocked: boolean; busy: boolean }
  | { kind: 'running'; done: number; total: number }
  /** `retry`: no row failed, the final check did (Retry runs it again). */
  | { kind: 'needs-attention'; retry: (() => void) | null }
  /** Applied, but the file could not be read back: editing waits for a current read. */
  | { kind: 'reread'; retry: () => void }

function detailText(
  state: Extract<SettingsApplyBarState, { kind: 'dirty' }>,
  t: ReturnType<typeof useTranslate>
): string {
  if (state.blocked) {
    return t(
      'workflow.setup.settings.blocked',
      'Apply changes cannot run on this host; see the note at the top.'
    )
  }
  if (state.writes === null) {
    return t('workflow.setup.settings.checking', 'Checking what Apply changes writes…')
  }
  return state.writes.length === 0
    ? t('workflow.setup.settings.writesNothing', 'Nothing on disk changes.')
    : t('workflow.setup.settings.writes', 'Apply changes writes {{files}}', {
        files: state.writes.join(', ')
      })
}

/**
 * The settings page's fixed bottom bar (3.11): how many settings changed and what Apply writes, Discard and Apply
 * changes; while changes apply, their progress; when a step failed, Back to editing (the edits are kept).
 */
export function SettingsApplyBar({
  state,
  changedTopics,
  onOpenTopic,
  onDiscard,
  onApply,
  onBackToEditing
}: {
  state: SettingsApplyBarState
  /** The tabs holding unsaved changes; each name jumps to its tab. */
  changedTopics: { topic: SettingsTopic; title: string }[]
  onOpenTopic: (topic: SettingsTopic) => void
  onDiscard: () => void
  onApply: () => void
  onBackToEditing: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (state.kind === 'clean') {
    return null
  }
  const text =
    state.kind === 'dirty'
      ? t('workflow.setup.settings.unsaved', '{{count}} unsaved changes', {
          count: state.count,
          defaultValue_one: '{{count}} unsaved change'
        })
      : state.kind === 'running'
        ? t('workflow.setup.settings.applying', 'Applying changes… {{done}} of {{total}}', {
            done: state.done,
            total: state.total
          })
        : state.kind === 'reread'
          ? t(
              'workflow.setup.settings.rereadFailed',
              'Settings applied, but Aurox could not read the file back. Retry before editing again.'
            )
          : t(
              'workflow.setup.settings.stoppedKept',
              'Apply changes stopped. Retry the failed step above, or go back to editing: changes not applied yet are kept.'
            )
  const detail = state.kind === 'dirty' ? detailText(state, t) : null
  return (
    <footer className="border-t border-border bg-editor-surface px-8 py-3" data-settings-apply-bar>
      <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1" role="status">
          <p className="text-sm font-medium" data-settings-change-count>
            {text}
          </p>
          {state.kind === 'dirty' && changedTopics.length > 0 ? (
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              {t('workflow.setup.settings.changedIn', 'Changed in')}
              {changedTopics.map(({ topic, title }) => (
                <Button
                  key={topic}
                  type="button"
                  variant="link-underlined"
                  size="inlineText"
                  data-settings-bar-topic={topic}
                  onClick={() => onOpenTopic(topic)}
                >
                  {title}
                </Button>
              ))}
            </p>
          ) : null}
          {detail ? (
            <p className="truncate text-xs text-muted-foreground" title={detail}>
              {detail}
            </p>
          ) : null}
        </div>
        {state.kind === 'dirty' ? (
          <>
            <Button type="button" variant="ghost" onClick={onDiscard}>
              {t('workflow.setup.settings.discard', 'Discard')}
            </Button>
            <Button
              type="button"
              data-settings-apply
              aria-busy={state.busy || undefined}
              onClick={() => {
                if (!state.busy) {
                  onApply()
                }
              }}
            >
              {state.busy ? <LoadingSpinner /> : null}
              {t('workflow.setup.settings.apply', 'Apply changes')}
            </Button>
          </>
        ) : null}
        {state.kind === 'running' ? <LoadingSpinner className="size-4" /> : null}
        {state.kind === 'reread' ? (
          <Button type="button" onClick={state.retry}>
            {t('workflow.setup.run.retry', 'Retry')}
          </Button>
        ) : null}
        {state.kind === 'needs-attention' ? (
          <>
            <Button type="button" variant="ghost" onClick={onBackToEditing}>
              {t('workflow.setup.settings.backToEditing', 'Back to editing')}
            </Button>
            {state.retry ? (
              <Button type="button" onClick={state.retry}>
                {t('workflow.setup.run.retry', 'Retry')}
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </footer>
  )
}
