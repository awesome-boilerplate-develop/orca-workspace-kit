import type React from 'react'
import { AlertTriangle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { SkillItemType } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import { copiesToRoot } from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import { SkillTypeSelect } from './SkillTypeSelect'
import type { SkillRow } from './skills-view-model'

/** One skill or subagent: its name and why, its Type, where a copy comes from, and what needs the member. */
export function SkillRowView({
  row,
  fresh,
  isNew = false,
  repoSpecificAllowed,
  onType,
  onFrom,
  onLinkInstead,
  onSkip
}: {
  row: SkillRow
  fresh: boolean
  /** Settings page: found in a repository and not yet in the saved config. */
  isNew?: boolean
  repoSpecificAllowed: boolean
  onType: (type: SkillItemType) => void
  onFrom: (repo: string) => void
  onLinkInstead: () => void
  onSkip: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const { decision } = row
  const why =
    row.problem ??
    decision.why ??
    (decision.repos.length > 1
      ? t('workflow.setup.skills.inRepos', 'In {{repos}}', { repos: decision.repos.join(', ') })
      : t('workflow.setup.skills.onlyHere', 'Only in {{repo}}', { repo: decision.repos[0] ?? '' }))
  const sources = copiesToRoot(decision.type) ? decision.repos : []
  return (
    <li
      className={cn('flex flex-col gap-1 py-1', fresh ? 'rounded-md bg-accent px-2' : '')}
      data-setup-skill-row={row.key}
      data-setup-skill-fresh={fresh ? true : undefined}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <span className="font-mono text-sm break-words">
            {fresh ? '✦ ' : ''}
            {decision.name}
          </span>
          {isNew ? (
            <Badge variant="secondary" className="ml-2" data-setup-skill-new>
              {t('workflow.setup.skills.newItem', 'New')}
            </Badge>
          ) : null}
          <span className="block text-xs text-muted-foreground">{why}</span>
        </div>
        {sources.length > 1 && decision.from ? (
          <Select value={decision.from} onValueChange={onFrom}>
            <SelectTrigger
              size="sm"
              className="min-w-0"
              aria-label={t('workflow.setup.skills.copyFrom', 'Copy {{name}} from', {
                name: decision.name
              })}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sources.map((repo) => (
                <SelectItem key={repo} value={repo}>
                  {repo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <SkillTypeSelect
          value={decision.type}
          repoSpecificAllowed={repoSpecificAllowed}
          label={t('workflow.setup.skills.typeFor', 'Type for {{name}}', { name: decision.name })}
          onChange={onType}
        />
      </div>
      {row.secret ? (
        <div
          className="flex flex-wrap items-center gap-2 text-xs text-status-warning-text"
          role="alert"
          data-setup-skill-secret
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            {t(
              'workflow.setup.skills.secretWarning',
              'A value that looks like a secret is in {{file}}, line {{line}}. It would be copied into the workspace root, so this item cannot be copied.',
              { file: row.secret.file, line: row.secret.line }
            )}
          </span>
          <Button type="button" size="xs" variant="outline" onClick={onLinkInstead}>
            {t('workflow.setup.skills.linkInstead', 'Link instead')}
          </Button>
          <Button type="button" size="xs" variant="outline" onClick={onSkip}>
            {t('workflow.setup.skills.skipItem', 'Skip')}
          </Button>
        </div>
      ) : null}
      {row.clash && decision.type === 'repo-specific' ? (
        <p className="text-xs text-status-warning-text" data-setup-skill-clash>
          {t(
            'workflow.setup.skills.clashWarning',
            '⚠ The subagent name {{name}} is also used elsewhere in the workspace; Claude loads only one. Rename it in the repository, or set it to Installed (leave as is).',
            { name: row.clash }
          )}
        </p>
      ) : null}
    </li>
  )
}
