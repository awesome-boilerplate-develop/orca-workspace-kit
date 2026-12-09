import type React from 'react'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import type {
  RulesTeamDocsSource,
  RulesTeamDocsStatus
} from '../../../../../../shared/workflow/workspace-setup-rules-team-docs'
import { capitalizeSentenceStarts } from '../setup-copy-sentences'

function statusPill(status: RulesTeamDocsStatus, t: Translate): React.JSX.Element {
  switch (status) {
    case 'readable':
      return (
        <Badge variant="success">
          {t('workflow.setup.rules.teamDocs.readable', 'Readable now')}
        </Badge>
      )
    case 'after-apply':
      return (
        <Badge variant="secondary">
          {t('workflow.setup.rules.teamDocs.afterApply', 'After Apply')}
        </Badge>
      )
    case 'missing':
      return (
        <Badge variant="warning">{t('workflow.setup.rules.teamDocs.missing', 'Not found')}</Badge>
      )
    case 'checking':
      return (
        <Badge variant="secondary">
          {t('workflow.setup.rules.teamDocs.checking', 'Checking…')}
        </Badge>
      )
  }
}

/** Scope and kind in words: "repo knowledge of api · local folder", "whole workspace · github.com/acme/team-docs". */
function sourceHint(source: RulesTeamDocsSource, t: Translate): string {
  const scope =
    source.repoPath === null
      ? t('workflow.setup.rules.teamDocs.whole', 'whole workspace')
      : t('workflow.setup.rules.teamDocs.ofRepo', 'repo knowledge of {{repo}}', {
          repo: source.repoPath
        })
  const kind =
    source.kind === 'repository'
      ? (source.url?.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\.git$/i, '') ??
        t('workflow.setup.rules.teamDocs.repository', 'repository'))
      : source.kind === 'external-folder'
        ? t('workflow.setup.rules.teamDocs.externalFolder', 'folder outside the workspace')
        : t('workflow.setup.rules.teamDocs.localFolder', 'local folder')
  return `${scope} · ${kind}`
}

function blockNote(
  sources: readonly RulesTeamDocsSource[],
  agentLabel: string,
  t: Translate
): string {
  if (sources.some((source) => source.status === 'readable')) {
    return capitalizeSentenceStarts(
      t(
        'workflow.setup.rules.teamDocs.noteSuggesting',
        'When suggesting rules, {{agent}} also reads the ones marked Readable now. Folders cloned on Apply can be linked but not read yet.',
        { agent: agentLabel }
      )
    )
  }
  if (sources.some((source) => source.status === 'checking')) {
    return t(
      'workflow.setup.rules.teamDocs.noteChecking',
      'Aurox is checking which of these folders are on this host.'
    )
  }
  const later = sources.filter((source) => source.status === 'after-apply')
  if (later.length > 0) {
    return t(
      'workflow.setup.rules.teamDocs.noteAfterApply',
      '{{paths}} are cloned when you apply, so {{agent}} can link to them but can’t read them yet. Suggestions come from the repositories only.',
      {
        paths: later.map((source) => source.linkPath).join(', '),
        agent: agentLabel,
        count: later.length,
        defaultValue_one:
          '{{paths}} is cloned when you apply, so {{agent}} can link to it but can’t read it yet. Suggestions come from the repositories only.'
      }
    )
  }
  return t(
    'workflow.setup.rules.teamDocs.noteMissing',
    'These folders are not on this host, so {{agent}} can’t read them. Check the paths on Knowledge.',
    { agent: agentLabel }
  )
}

/**
 * 3.5 "Team docs … can read": every team docs source of the Docs step with whether the Rules agent reads it now or
 * only after Apply. Hidden when the workspace has no team docs.
 */
export function RulesTeamDocsBlock({
  sources,
  agentLabel
}: {
  sources: readonly RulesTeamDocsSource[]
  agentLabel: string
}): React.JSX.Element | null {
  const t = useTranslate()
  if (sources.length === 0) {
    return null
  }
  return (
    <section
      aria-label={t('workflow.setup.rules.teamDocs.region', 'Team knowledge')}
      className="flex flex-col gap-1.5 rounded-md border border-border bg-background/60 px-3 py-2"
      data-setup-rules-team-docs
    >
      <span className="text-xs font-semibold">
        {t('workflow.setup.rules.teamDocs.title', 'Team knowledge {{agent}} can read', {
          agent: agentLabel
        })}
      </span>
      <ul className="flex flex-col gap-1">
        {sources.map((source) => (
          <li
            key={`${source.repoPath ?? ''}\0${source.linkPath}`}
            className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
            data-setup-rules-team-docs-source={source.status}
          >
            <code className="min-w-0 font-mono break-all">{source.linkPath}</code>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {sourceHint(source, t)}
            </span>
            {statusPill(source.status, t)}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{blockNote(sources, agentLabel, t)}</p>
    </section>
  )
}
