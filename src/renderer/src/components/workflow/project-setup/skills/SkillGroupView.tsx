import type React from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { SkillItemKind } from '../../../../../../shared/workspace-kit/skill-link-paths'
import type { SkillItemType } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import { SkillRowView } from './SkillRowView'
import { SkillsPrefixStrip } from './SkillsPrefixStrip'
import { SkillTypeSelect, useSkillActionText } from './SkillTypeSelect'
import { actionOf, sharedType, type SkillGroup, type SkillRow } from './skills-view-model'

export type SkillGroupHandlers = {
  onRowType: (row: SkillRow, type: SkillItemType) => void
  onSetType: (rows: readonly SkillRow[], type: SkillItemType) => void
  onFrom: (row: SkillRow, repo: string) => void
  onLinkInstead: (row: SkillRow) => void
  onSkip: (row: SkillRow) => void
  onPrefix: (repo: string, prefix: string) => void
}

/** The collapsed header's one line: what Apply does for the group's items. */
function groupSummary(group: SkillGroup, t: Translate): string {
  const counts = { copy: 0, link: 0, leave: 0 }
  for (const row of group.rows) {
    counts[actionOf(row.decision.type)] += 1
  }
  return [
    counts.link > 0
      ? t('workflow.setup.skills.sumLinks', '{{count}} to link', { count: counts.link })
      : null,
    counts.copy > 0
      ? t('workflow.setup.skills.sumCopies', '{{count}} to copy', { count: counts.copy })
      : null,
    counts.leave > 0
      ? t('workflow.setup.skills.sumLeft', '{{count}} left as is', { count: counts.leave })
      : null
  ]
    .filter((part) => part !== null)
    .join(' · ')
}

/** One repo's items (or those found in several repos), split into Skills and Subagents; a Type for each set. */
export function SkillGroupView({
  group,
  open,
  onOpenChange,
  prefix,
  otherPrefixes,
  fresh,
  newKeys,
  handlers
}: {
  group: SkillGroup
  open: boolean
  onOpenChange: (open: boolean) => void
  prefix: string
  otherPrefixes: readonly string[]
  fresh: ReadonlySet<string>
  newKeys?: ReadonlySet<string>
  handlers: SkillGroupHandlers
}): React.JSX.Element {
  const t = useTranslate()
  const actionText = useSkillActionText()
  const title = group.repo ?? t('workflow.setup.skills.multiRepo', 'In more than one repository')
  const sets: { kind: SkillItemKind; rows: SkillRow[] }[] = (['skill', 'agent'] as const)
    .map((kind) => ({ kind, rows: group.rows.filter((row) => row.decision.kind === kind) }))
    .filter((set) => set.rows.length > 0)
  const needsLabel = t('workflow.setup.skills.needsYou', 'Needs you')
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} data-setup-skill-group={group.id}>
      <CollapsibleTrigger variant="full-bleed-row">
        <span className="flex w-full min-w-0 items-center gap-2 px-3">
          <ChevronRight
            className={cn(
              'size-3 shrink-0 text-muted-foreground transition-transform',
              open ? 'rotate-90' : ''
            )}
            aria-hidden
          />
          <b className="min-w-0 font-semibold break-words">{title}</b>
          <span className="text-xs text-muted-foreground">
            {t('workflow.setup.skills.itemCount', '{{count}} items', {
              count: group.rows.length,
              defaultValue_one: '{{count}} item'
            })}
            {open ? '' : ` · ${groupSummary(group, t)}`}
          </span>
          {group.needsYou ? (
            <Badge variant="warning" className="ml-auto" data-setup-skill-needs>
              {needsLabel}
            </Badge>
          ) : null}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        {group.repo !== null ? (
          <SkillsPrefixStrip
            prefix={prefix}
            rows={group.rows}
            taken={otherPrefixes}
            onChange={(next) => handlers.onPrefix(group.repo ?? '', next)}
          />
        ) : null}
        {sets.map((set) => {
          const type = sharedType(set.rows)
          const label =
            set.kind === 'skill'
              ? t('workflow.setup.skills.skillsSet', 'Skills ({{count}})', {
                  count: set.rows.length
                })
              : t('workflow.setup.skills.agentsSet', 'Subagents ({{count}})', {
                  count: set.rows.length
                })
          return (
            <div key={set.kind} className="px-3 pb-2">
              <Collapsible
                defaultOpen={set.rows.some((row) => newKeys?.has(row.key))}
                data-setup-skill-set={set.kind}
              >
                <div className="flex items-center gap-2 py-1">
                  <div className="min-w-0 flex-1">
                    <CollapsibleTrigger variant="row">
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <ChevronRight
                          className="size-3 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90"
                          aria-hidden
                        />
                        <span className="min-w-0">
                          <span className="font-medium">{label}</span>
                          <span className="block truncate font-mono text-xs text-muted-foreground">
                            {set.rows.map((row) => row.decision.name).join(', ')}
                          </span>
                        </span>
                      </span>
                    </CollapsibleTrigger>
                  </div>
                  <SkillTypeSelect
                    value={type}
                    repoSpecificAllowed={group.repo !== null}
                    label={t(
                      'workflow.setup.skills.typeForAll',
                      'Type for all {{set}} in {{group}}',
                      {
                        set: label,
                        group: title
                      }
                    )}
                    onChange={(next) => handlers.onSetType(set.rows, next)}
                  />
                  <span className="hidden w-32 text-xs text-muted-foreground @2xl:inline">
                    {actionText(type)}
                  </span>
                </div>
                <CollapsibleContent>
                  <ul className="ml-5 border-l border-border pl-3">
                    {set.rows.map((row) => (
                      <SkillRowView
                        key={row.key}
                        row={row}
                        fresh={fresh.has(row.key)}
                        isNew={newKeys?.has(row.key) ?? false}
                        repoSpecificAllowed={group.repo !== null}
                        onType={(next) => handlers.onRowType(row, next)}
                        onFrom={(repo) => handlers.onFrom(row, repo)}
                        onLinkInstead={() => handlers.onLinkInstead(row)}
                        onSkip={() => handlers.onSkip(row)}
                      />
                    ))}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            </div>
          )
        })}
      </CollapsibleContent>
    </Collapsible>
  )
}
