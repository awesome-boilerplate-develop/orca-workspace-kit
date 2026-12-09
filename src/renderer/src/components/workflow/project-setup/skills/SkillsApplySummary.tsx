import type React from 'react'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import type { WorkspaceSetupSkillsDraft } from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import { actionCounts, skillApplyLines } from './skills-view-model'

function DetailsBlock({
  title,
  lines
}: {
  title: string
  lines: readonly string[]
}): React.JSX.Element | null {
  return lines.length === 0 ? null : (
    <section className="flex flex-col gap-1">
      <h4 className="text-sm font-semibold">{title}</h4>
      <pre className="overflow-x-auto rounded-lg bg-muted px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
        {lines.join('\n')}
      </pre>
    </section>
  )
}

/**
 * One line of what Apply writes in the root, and View details: the links, copies, `.gitignore` lines and the
 * instructions section, in a dialog (3.6b).
 */
export function SkillsApplySummary({
  draft,
  includedRepos,
  agentLinkMode
}: {
  draft: WorkspaceSetupSkillsDraft
  includedRepos: ReadonlySet<string>
  agentLinkMode: 'link' | 'copy'
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const counts = actionCounts(draft)
  const lines = skillApplyLines(draft, includedRepos, agentLinkMode)
  const parts = [
    t('workflow.setup.skills.applyLinks', '{{count}} links', {
      count: lines.links.length,
      defaultValue_one: '{{count}} link'
    }),
    t('workflow.setup.skills.applyCopies', '{{count}} copies', {
      count: lines.copies.length,
      defaultValue_one: '{{count}} copy'
    }),
    ...(counts.leave > 0
      ? [t('workflow.setup.skills.applyLeft', '{{count}} left as is', { count: counts.leave })]
      : []),
    ...(lines.ignore.length > 0 ? ['.gitignore'] : []),
    ...(lines.instructions.length > 0 ? ['instructions.md'] : [])
  ]
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border py-1.5 pr-2 pl-3 text-sm"
      data-setup-skills-apply-line
    >
      <span className="font-semibold">
        {t('workflow.setup.skills.applyWrites', 'Apply writes in the root')}
      </span>
      <span className="min-w-48 flex-1 text-muted-foreground">{parts.join(' · ')}</span>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        {t('workflow.setup.skills.viewDetails', 'View details')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl" data-setup-skills-details="">
          <DialogHeader>
            <DialogTitle>
              {t('workflow.setup.skills.detailsTitle', 'What Apply writes in the root')}
            </DialogTitle>
            <DialogDescription>
              {t('workflow.setup.skills.detailsNote', 'Nothing changes in the repositories.')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto scrollbar-sleek">
            <DetailsBlock
              title={t('workflow.setup.skills.detailsLinks', 'Links · {{count}}', {
                count: lines.links.length
              })}
              lines={lines.links}
            />
            <DetailsBlock
              title={t('workflow.setup.skills.detailsCopies', 'Copies · {{count}}', {
                count: lines.copies.length
              })}
              lines={lines.copies}
            />
            <DetailsBlock
              title={t('workflow.setup.skills.detailsIgnore', '.gitignore · Aurox block')}
              lines={lines.ignore}
            />
            <DetailsBlock title={WORKSPACE_INSTRUCTIONS_PATH} lines={lines.instructions} />
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setOpen(false)}>
              {t('workflow.setup.skills.close', 'Close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
