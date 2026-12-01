import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/** 3.3: a repo holds any number of roles from the workspace's role catalog. */
export function RepoRoleChips({
  repoLabel,
  roles,
  catalog,
  disabled,
  invalidMessageId,
  onChange
}: {
  repoLabel: string
  roles: readonly string[]
  catalog: readonly string[]
  disabled?: boolean
  /** The row's problem text, read with the chips. */
  invalidMessageId?: string
  onChange: (roles: string[]) => void
}): React.JSX.Element {
  const t = useTranslate()
  // A role the file names but the catalog lacks stays visible so it is never dropped silently.
  const offered = [...catalog, ...roles.filter((role) => !catalog.includes(role))]
  return (
    <ToggleGroup
      type="multiple"
      variant="chip"
      size="xs"
      spacing={1}
      className="flex-wrap justify-start"
      aria-label={t('workflow.setup.repos.rolesOf', 'Roles of {{repo}}', { repo: repoLabel })}
      aria-describedby={invalidMessageId}
      value={[...roles]}
      disabled={disabled}
      onValueChange={(next) => onChange(offered.filter((role) => next.includes(role)))}
    >
      {offered.map((role) => (
        <ToggleGroupItem key={role} value={role}>
          {role}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
