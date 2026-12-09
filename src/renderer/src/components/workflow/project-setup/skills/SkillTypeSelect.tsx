import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { SkillItemType } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import { actionOf } from './skills-view-model'

const SKILL_TYPES: readonly SkillItemType[] = ['shared', 'duplicate', 'repo-specific', 'installed']
const MIXED = 'mixed'

/** The Type of one item or of a whole Skills / Subagents set; Repo-specific needs a repo prefix, so a mixed group has none. */
export function SkillTypeSelect({
  value,
  repoSpecificAllowed,
  label,
  onChange
}: {
  value: SkillItemType | typeof MIXED
  repoSpecificAllowed: boolean
  label: string
  onChange: (type: SkillItemType) => void
}): React.JSX.Element {
  const t = useTranslate()
  const names: Record<SkillItemType, string> = {
    shared: t('workflow.setup.skills.typeShared', 'Shared'),
    duplicate: t('workflow.setup.skills.typeDuplicate', 'Duplicate'),
    'repo-specific': t('workflow.setup.skills.typeRepo', 'Repo-specific'),
    installed: t('workflow.setup.skills.typeInstalled', 'Installed')
  }
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const type = SKILL_TYPES.find((candidate) => candidate === next)
        if (type) {
          onChange(type)
        }
      }}
    >
      <SelectTrigger size="sm" className="min-w-0" aria-label={label} data-setup-skill-type={value}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {value === MIXED ? (
          <SelectItem value={MIXED} disabled>
            {t('workflow.setup.skills.typeMixed', 'Mixed')}
          </SelectItem>
        ) : null}
        {SKILL_TYPES.map((type) => (
          <SelectItem
            key={type}
            value={type}
            disabled={type === 'repo-specific' && !repoSpecificAllowed}
          >
            {names[type]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** What Apply does for a Type, as a short phrase next to the select. */
export function useSkillActionText(): (type: SkillItemType | typeof MIXED) => string {
  const t = useTranslate()
  return (type) => {
    if (type === MIXED) {
      return ''
    }
    const action = actionOf(type)
    if (action === 'link') {
      return t('workflow.setup.skills.actionLink', 'Link into root')
    }
    if (action === 'leave') {
      return t('workflow.setup.skills.actionLeave', 'Leave as is')
    }
    return type === 'duplicate'
      ? t('workflow.setup.skills.actionDuplicate', 'Keep one copy in root')
      : t('workflow.setup.skills.actionCopy', 'Copy to root')
  }
}
