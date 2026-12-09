import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SETTINGS_TOPICS, settingsTopicTitle, type SettingsTopic } from './settings-topic-tabs'

/** The topic row under the page title: scrolls sideways when narrow, a dot marks unsaved changes or a problem. */
export function SettingsTopicTabs({
  single,
  changed,
  problems
}: {
  single: boolean
  changed: ReadonlySet<SettingsTopic>
  problems: ReadonlySet<SettingsTopic>
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      className="overflow-x-auto border-b border-border pb-1.5 scrollbar-sleek"
      data-settings-tabs
    >
      <TabsList variant="line" className="min-w-max justify-start">
        {SETTINGS_TOPICS.filter((topic) => !single || topic !== 'skills').map((topic) => {
          const hasProblem = problems.has(topic)
          const hasChange = changed.has(topic)
          return (
            <TabsTrigger key={topic} value={topic} className="flex-none" data-settings-tab={topic}>
              {settingsTopicTitle(topic, single, t)}
              {hasProblem ? (
                <span
                  className="size-1.5 rounded-full bg-destructive"
                  role="img"
                  aria-label={t('workflow.setup.settings.tabProblem', 'Needs attention')}
                  data-settings-tab-dot="problem"
                />
              ) : hasChange ? (
                <span
                  className="size-1.5 rounded-full bg-unread"
                  role="img"
                  aria-label={t('workflow.setup.settings.tabChanged', 'Unsaved changes')}
                  data-settings-tab-dot="changed"
                />
              ) : null}
            </TabsTrigger>
          )
        })}
      </TabsList>
    </div>
  )
}
