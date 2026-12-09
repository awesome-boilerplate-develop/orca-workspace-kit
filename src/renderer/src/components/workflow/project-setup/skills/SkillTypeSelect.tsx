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

const SKILL_TYPES: readonly SkillItemType[] = ['repo-specific', 'shared', 'installed']
const MIXED = 'mixed'

/** The Type of one item or of a whole Skills / Subagents set; A mixed set has no single Type. */
export function SkillTypeSelect({
  value,
  label,
  onChange
}: {
  value: SkillItemType | typeof MIXED
  label: string
  onChange: (type: SkillItemType) => void
}): React.JSX.Element {
  const t = useTranslate()
  const names: Record<SkillItemType, string> = {
    'repo-specific': t('workflow.setup.skills.typeRepo', 'Repo-specific'),
    shared: t('workflow.setup.skills.typeShared', 'Shared'),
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
          <SelectItem key={type} value={type}>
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
    return t('workflow.setup.skills.actionCopy', 'Copy to root')
  }
}
