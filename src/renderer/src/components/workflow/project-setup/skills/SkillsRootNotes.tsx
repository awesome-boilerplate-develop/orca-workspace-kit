import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { WorkspaceSetupSkillsScan } from '../../../../../../shared/workflow/workspace-setup-skills-types'

function NoteList({
  summary,
  lines,
  name
}: {
  summary: string
  lines: readonly string[]
  name: string
}): React.JSX.Element {
  return (
    <details className="text-sm" data-setup-skills-notes={name}>
      <summary className="cursor-pointer px-3 py-2 text-muted-foreground">{summary}</summary>
      <ul className="px-3 pr-3 pb-2 pl-8 font-mono text-xs leading-relaxed text-muted-foreground">
        {lines.map((line) => (
          <li key={line} className="break-words">
            {line}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** What the root's `.claude/` already holds, and the other tools' folders the step lists and never touches. */
export function SkillsRootNotes({
  scan,
  repeatedRules
}: {
  scan: WorkspaceSetupSkillsScan
  /** Rules the agent found repeated in several repositories' AGENTS.md; they are suggested in the Rules step. */
  repeatedRules: { text: string; repos: readonly string[] }[]
}): React.JSX.Element {
  const t = useTranslate()
  const inRoot = [
    ...scan.root.skills.map((name) => name),
    ...scan.root.agents.map((name) =>
      t('workflow.setup.skills.rootAgent', 'subagent {{name}}', { name })
    )
  ]
  return (
    <>
      {repeatedRules.length > 0 ? (
        <div className="flex flex-col gap-0.5 px-3 py-2 text-sm" data-setup-skills-repeated-rules>
          <b className="font-semibold">{t('workflow.setup.skills.rulesTitle', 'Rules')}</b>
          <span className="text-muted-foreground">
            {t(
              'workflow.setup.skills.rulesRepeat',
              '{{count}} rules repeat in the AGENTS.md of {{repos}}. They are suggested in the Rules step, next.',
              {
                count: repeatedRules.length,
                defaultValue_one:
                  '{{count}} rule repeats in the AGENTS.md of {{repos}}. It is suggested in the Rules step, next.',
                repos: [...new Set(repeatedRules.flatMap((rule) => rule.repos))].join(', ')
              }
            )}
          </span>
        </div>
      ) : null}
      {inRoot.length > 0 ? (
        <NoteList
          name="root"
          summary={t(
            'workflow.setup.skills.alreadyInRoot',
            'Already in the workspace root · nothing to do'
          )}
          lines={inRoot}
        />
      ) : null}
      {scan.otherTools.length > 0 ? (
        <NoteList
          name="other-tools"
          summary={t('workflow.setup.skills.otherTools', 'Other tools · not touched')}
          lines={scan.otherTools.map((entry) => `${entry.repo}/${entry.folder} · ${entry.entries}`)}
        />
      ) : null}
    </>
  )
}
