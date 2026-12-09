import { ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { basename } from '@/lib/path'
import {
  linkedInvocationName,
  rootCopyPath,
  rootLinkPath
} from '../../../../../../shared/workspace-kit/skill-link-paths'
import type { WorkspaceSetupApplyTaskState } from '../../../../../../shared/workflow/workspace-setup-session'
import {
  skillWorkKey,
  type WorkspaceSetupSkillWork
} from '../../../../../../shared/workflow/workspace-setup-skills-types'

/** What the member knows the item by: the invoked name of a link, the skill name of a copy, a subagent's file name. */
function itemName(work: WorkspaceSetupSkillWork): string {
  if (work.action === 'copy') {
    return basename(rootCopyPath(work.kind, work.name))
  }
  return work.kind === 'skill'
    ? linkedInvocationName(work.prefix, work.name)
    : basename(rootLinkPath(work.kind, work.prefix, work.name))
}

/** The host words a reason as "<name>: …" for some items; the row adds the name itself. */
function reasonText(reason: string): string {
  const bare = reason.replace(/^[^\s:]+: /, '')
  return /^[A-Z][a-z]/.test(bare) ? bare.charAt(0).toLowerCase() + bare.slice(1) : bare
}

/** Per-item outcome of the Skills & subagents row: a count, and the items behind it (open when one was skipped). */
export function SkillItemResults({
  task
}: {
  task: WorkspaceSetupApplyTaskState
}): React.JSX.Element | null {
  const t = useTranslate()
  const results = task.itemResults
  if (!results?.length || task.op.type !== 'skills') {
    return null
  }
  const names = new Map(task.op.items.map((work) => [skillWorkKey(work), itemName(work)]))
  const done = results.filter((item) => item.status === 'written' || item.status === 'unchanged')
  const skipped = results.filter((item) => item.status === 'skipped')
  const lines = results.filter((item) => item.status !== 'unchanged')
  const count = `${done.length}/${results.length}`
  return (
    <div className="pl-6" data-skill-results>
      <Collapsible defaultOpen={skipped.length > 0}>
        <CollapsibleTrigger variant="row">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ChevronRight
              className="size-3 transition-transform group-data-[state=open]:rotate-90"
              aria-hidden
            />
            <span className="tabular-nums">{count}</span>
            {skipped.length > 0 ? (
              <span className="text-status-warning-text">
                {t('workflow.setup.run.item.skippedCount', '· {{count}} skipped', {
                  count: skipped.length
                })}
              </span>
            ) : null}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="flex flex-col gap-0.5 pt-0.5 pb-1 text-xs">
            {lines.map((item) => {
              const name = names.get(item.key) ?? item.key
              return item.status === 'skipped' ? (
                <li
                  key={item.key}
                  data-skill-item={item.key}
                  data-status="skipped"
                  className="text-status-warning-text"
                >
                  <span className="font-mono">{name}</span>
                  {`: ${reasonText(item.reason ?? '')}`}
                </li>
              ) : (
                <li key={item.key} data-skill-item={item.key} className="text-muted-foreground">
                  <span className="font-mono">{name}</span>
                </li>
              )
            })}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
