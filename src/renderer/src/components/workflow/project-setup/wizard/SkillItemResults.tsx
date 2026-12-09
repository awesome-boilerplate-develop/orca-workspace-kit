import { useTranslate } from '@/i18n/use-translate'
import type { WorkspaceSetupApplyTaskState } from '../../../../../../shared/workflow/workspace-setup-session'

/** Per-item outcome of the Skills & subagents row; skipped items say why. */
export function SkillItemResults({
  task
}: {
  task: WorkspaceSetupApplyTaskState
}): React.JSX.Element | null {
  const t = useTranslate()
  const results = task.itemResults?.filter((item) => item.status !== 'unchanged')
  if (!results?.length) {
    return null
  }
  const label = {
    written: t('workflow.setup.run.item.written', 'Written'),
    pending: t('workflow.setup.run.item.pending', 'Waiting'),
    skipped: t('workflow.setup.run.item.skipped', 'Skipped')
  } as const
  return (
    <ul className="flex flex-col gap-0.5 pl-6 text-xs text-muted-foreground">
      {results.map((item) => (
        <li key={item.key} data-skill-item={item.key} data-status={item.status}>
          <span className="font-mono break-all">{item.key}</span>
          {' · '}
          {item.status === 'unchanged' ? null : label[item.status]}
          {item.reason ? ` — ${item.reason}` : ''}
        </li>
      ))}
    </ul>
  )
}
