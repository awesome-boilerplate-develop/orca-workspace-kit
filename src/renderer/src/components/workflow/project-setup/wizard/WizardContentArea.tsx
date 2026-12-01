import type React from 'react'

/**
 * The wizard's area beside the step rail. Rules (3.5): the heading across, then two equal panes, chat left and result
 * right (result first when stacked). Other steps: the step in a centered column, the setup chat beside it.
 */
export function WizardContentArea({
  rulesPanes,
  header,
  notices,
  main,
  chatPanel
}: {
  rulesPanes: boolean
  header: React.ReactNode
  notices: React.ReactNode
  main: React.ReactNode
  chatPanel: React.ReactNode
}): React.JSX.Element {
  if (rulesPanes) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4 px-8 py-6" data-setup-rules-layout>
        <div className="flex flex-col gap-5">
          {header}
          {notices}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 @3xl:flex-row-reverse">
          <div className="flex max-h-[45%] min-h-48 flex-col @3xl:max-h-none @3xl:w-1/2">
            {main}
          </div>
          {chatPanel}
        </div>
      </div>
    )
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col @6xl:flex-row">
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-8 py-6">
          {header}
          {notices}
          {main}
        </div>
      </div>
      {chatPanel}
    </div>
  )
}
