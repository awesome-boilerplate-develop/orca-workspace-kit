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
import { SkillTypeSelect } from './SkillTypeSelect'
import type { SkillRow } from './skills-view-model'

/** One skill or subagent: its name and why, its Type, where a copy comes from, and what needs the member. */
export function SkillRowView({
  row,
  repo,
  fresh,
  isNew = false,
  onType,
  onFrom,
  onLinkInstead,
  onSkip
}: {
  row: SkillRow
  /** The repo group this line is shown in. */
  repo: string
  fresh: boolean
  /** Settings page: found in a repository and not yet in the saved config. */
  isNew?: boolean
  onType: (type: SkillItemType) => void
  onFrom: (repo: string) => void
  onLinkInstead: () => void
  onSkip: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const { decision } = row
  const holders = row.found.map((item) => item.repo)
  const why =
    row.problem ??
    decision.why ??
    (holders.length > 1
      ? t('workflow.setup.skills.alsoIn', 'Also in {{repos}}', {
          repos: holders.filter((other) => other !== repo).join(', ')
        })
      : t('workflow.setup.skills.onlyHere', 'Only in {{repo}}', { repo: holders[0] ?? '' }))
  const question = row.copyQuestion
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
          {row.sameContent.length > 1 ? (
            <span className="block text-xs text-muted-foreground" data-setup-skill-same-content>
              {t('workflow.setup.skills.sameContent', 'Same content in {{repos}}', {
                repos: row.sameContent.join(', ')
              })}
            </span>
          ) : null}
        </div>
        <SkillTypeSelect
          value={decision.type}
          label={t('workflow.setup.skills.typeFor', 'Type for {{name}}', { name: decision.name })}
          onChange={onType}
        />
      </div>
      {question && decision.from ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-xs"
          data-setup-skill-question
        >
          <span className="min-w-0 flex-1">
            {t(
              'workflow.setup.skills.whichCopy',
              'The copies differ. Which repository’s copy goes to the root? The newest commit is proposed.'
            )}
          </span>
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
              {question.repos.map((repo) => (
                <SelectItem key={repo} value={repo}>
                  {repo === question.recommended
                    ? t('workflow.setup.skills.newestCommit', '{{repo}} · newest commit', {
                        repo
                      })
                    : repo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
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
