import type React from 'react'
import { TWO_COLUMN_CLASS } from './settings-topic-columns'

/** A topic's two parts side by side on a wide window, stacked when narrow. */
export function SettingsTopicColumns({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return <div className={TWO_COLUMN_CLASS}>{children}</div>
}
