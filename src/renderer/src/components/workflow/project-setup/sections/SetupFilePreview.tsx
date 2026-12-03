import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { markerLineKind } from '../../../../../../shared/workspace-kit/marked-block'
import type { WorkspaceSetupApplyTask } from '../../../../../../shared/workflow/workspace-setup-plan'

/** Aurox's marked block inside a previewed file, markers included; the whole text when it has none. */
export function orcaBlockOf(text: string): string {
  const lines = text.split(/\r?\n/)
  const begin = lines.findIndex((line) => markerLineKind(line) === 'begin')
  const end = lines.findIndex((line, index) => index > begin && markerLineKind(line) === 'end')
  return begin === -1 || end === -1 ? text : lines.slice(begin, end + 1).join('\n')
}

export function TaskChangeBadge({
  task
}: {
  task: Pick<WorkspaceSetupApplyTask, 'kind' | 'changed'>
}): React.JSX.Element {
  const t = useTranslate()
  if (!task.changed) {
    return <Badge variant="outline">{t('workflow.setup.task.unchanged', 'Unchanged')}</Badge>
  }
  const labels: Record<WorkspaceSetupApplyTask['kind'], string> = {
    clone: t('workflow.setup.task.clone', 'Clone'),
    run: t('workflow.setup.task.run', 'Run'),
    create: t('workflow.setup.task.create', 'Create'),
    modify: t('workflow.setup.task.modify', 'Modify'),
    delete: t('workflow.setup.task.delete', 'Delete'),
    register: t('workflow.setup.task.register', 'Register')
  }
  return <Badge variant="secondary">{labels[task.kind]}</Badge>
}

/** A read-only file preview: what Apply leaves in the file (or Orca's block of it). */
export function SetupFilePreview({
  title,
  task,
  text,
  blockOnly,
  emptyText
}: {
  title: string
  task?: Pick<WorkspaceSetupApplyTask, 'kind' | 'changed' | 'error'> | null
  text: string | null
  /** Show only Orca's marked block (the rest of the file is the member's and stays as it is). */
  blockOnly?: boolean
  emptyText?: string
}): React.JSX.Element {
  const t = useTranslate()
  const shown = text === null ? null : blockOnly ? orcaBlockOf(text) : text
  return (
    <figure className="flex min-w-0 flex-col gap-1.5">
      <figcaption className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs font-medium">{title}</span>
        {task ? <TaskChangeBadge task={task} /> : null}
        {blockOnly && text !== null && shown !== text ? (
          <span className="text-xs text-muted-foreground">
            {t('workflow.setup.preview.blockOnly', 'Aurox’s block; the rest of the file is kept')}
          </span>
        ) : null}
      </figcaption>
      {task?.error ? <p className="text-xs text-destructive">{task.error}</p> : null}
      {shown === null ? (
        <p className="text-xs text-muted-foreground">
          {emptyText ??
            t('workflow.setup.preview.pending', 'Preview appears once Aurox has read this folder.')}
        </p>
      ) : (
        <pre
          tabIndex={0}
          className="max-h-64 overflow-auto rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap select-text scrollbar-sleek"
        >
          {shown}
        </pre>
      )}
    </figure>
  )
}
