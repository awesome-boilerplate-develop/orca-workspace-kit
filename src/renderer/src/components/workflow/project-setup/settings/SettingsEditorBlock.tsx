import type React from 'react'
import { SettingsGroupHeader } from '@/components/settings/section-layout/SettingsGroup'

/**
 * A settings block whose body is a wizard editor that draws its own boxes (repo list, file previews): the group
 * header without the group card, so no card sits inside another.
 */
export function SettingsEditorBlock({
  block,
  title,
  description,
  action,
  children
}: {
  block: string
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="space-y-3" data-settings-block={block}>
      <SettingsGroupHeader title={title} description={description} action={action} />
      {children}
    </section>
  )
}
