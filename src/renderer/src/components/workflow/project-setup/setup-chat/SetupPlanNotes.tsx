import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { Translate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { SetupPlanMergeNote } from '../../../../../../shared/workflow/workspace-setup-chat-plan'
import type { WorkspaceTeamDocs } from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { RepoPatch } from '../../../../../../shared/workflow/workspace-setup-member-edits'

function patchText(t: Translate, patch: RepoPatch): string {
  const parts: string[] = []
  if (patch.roles) {
    parts.push(
      t('workflow.setup.notes.roles', 'roles {{roles}}', { roles: patch.roles.join(', ') })
    )
  }
  if (patch.clone !== undefined) {
    parts.push(
      patch.clone
        ? t('workflow.setup.notes.clone', 'clone {{url}}', {
            url: `${patch.clone.url}${patch.clone.branch ? ` · ${patch.clone.branch}` : ''}`
          })
        : t('workflow.setup.notes.noClone', 'no clone')
    )
  }
  if (patch.docs) {
    parts.push(
      t('workflow.setup.notes.repoDocs', 'repo knowledge {{docs}}', { docs: teamText(patch.docs) })
    )
  }
  if (patch.included !== undefined) {
    parts.push(
      patch.included
        ? t('workflow.setup.notes.include', 'include it')
        : t('workflow.setup.notes.leaveOut', 'leave it out')
    )
  }
  return parts.join(', ')
}

function teamText(team: WorkspaceTeamDocs): string {
  if ('folder' in team) {
    return team.folder
  }
  if ('externalFolder' in team) {
    return team.externalFolder
  }
  return [team.repo, team.path].filter(Boolean).join('/')
}

function noteText(t: Translate, note: SetupPlanMergeNote): string {
  switch (note.reason) {
    case 'kept-setting':
      return t(
        'workflow.setup.notes.keptSetting',
        '{{path}}: the plan suggests {{change}}. Your setting was kept.',
        { path: note.path, change: patchText(t, note.patch) }
      )
    case 'kept-team-docs':
      return t(
        'workflow.setup.notes.keptTeamDocs',
        'Team knowledge: the plan suggests {{team}}. Your choice was kept.',
        { team: teamText(note.team) }
      )
    case 'not-on-disk':
      return t(
        'workflow.setup.notes.notOnDisk',
        '{{path}}: the plan lists it as existing, but the folder was not found. It stays unticked until a Rescan finds it.',
        { path: note.path }
      )
    case 'remote-differs':
      return t(
        'workflow.setup.notes.remoteDiffers',
        '{{path}}: the folder on disk has another remote (or none), so it is not cloned over.',
        { path: note.path }
      )
    case 'already-cloned':
      return t(
        'workflow.setup.notes.alreadyCloned',
        '{{path}}: another row already clones this repository, so it is cloned once.',
        { path: note.path }
      )
    case 'team-repo-unknown':
      return t(
        'workflow.setup.notes.teamRepoUnknown',
        'Team knowledge points at {{path}}, which is not one of the listed repositories.',
        { path: note.path }
      )
    case 'team-repo-left-out':
      return t(
        'workflow.setup.notes.teamRepoLeftOut',
        'Team knowledge points at {{path}}, which you left out.',
        { path: note.path }
      )
    case 'team-repo-conflict':
      return t(
        'workflow.setup.notes.teamRepoConflict',
        'Team knowledge points at {{path}} with another URL or branch than the listed repository.',
        { path: note.path }
      )
  }
}

function isTeamDocsNote(note: SetupPlanMergeNote): boolean {
  return note.reason === 'kept-team-docs' || note.reason.startsWith('team-repo-')
}

/**
 * What the last Review plan did not take as written (6A merge notes), with Accept for a suggestion that differs
 * from the member's own setting. `only: 'team-docs'` narrows the list to the Docs step's notes.
 */
export function SetupPlanNotes({
  notes,
  only,
  onAccept
}: {
  notes: readonly SetupPlanMergeNote[]
  only?: 'team-docs'
  onAccept: (index: number) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  const shown = notes.flatMap((note, index) =>
    !only || isTeamDocsNote(note) ? [{ note, index }] : []
  )
  if (shown.length === 0) {
    return null
  }
  return (
    <section className="flex flex-col gap-1.5" data-setup-plan-notes>
      <h3 className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">
        {t('workflow.setup.notes.title', 'From the setup plan · check these')}
      </h3>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {shown.map(({ note, index }) => (
          <li
            key={`${note.reason}:${index}`}
            className="flex flex-wrap items-center gap-2 px-4 py-2.5"
            data-setup-plan-note={note.reason}
          >
            <span className="min-w-0 flex-1 text-sm">{noteText(t, note)}</span>
            {note.reason === 'kept-setting' || note.reason === 'kept-team-docs' ? (
              <Button type="button" size="xs" variant="outline" onClick={() => onAccept(index)}>
                {t('workflow.setup.notes.accept', 'Accept')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
