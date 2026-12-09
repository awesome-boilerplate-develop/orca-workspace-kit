import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { isDeepEqual } from '../../../../../../shared/workflow/canonical-deep-equal'
import {
  refreshSkillsDraft,
  skillStepRepos
} from '../../../../../../shared/workflow/workspace-setup-chat-skill-plan'
import {
  emptySkillsDraft,
  type WorkspaceSetupSkillsDraft
} from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import type { SkillPlan } from '../../../../../../shared/workspace-kit/skill-plan-schema'
import type { WorkspaceSetupSectionProps } from '../sections/setup-section-props'
import { SECTION_PROBLEM_FIELDS, sectionProblems } from '../sections/setup-section-props'
import type { WorkspaceSetupChatView } from '../setup-session/workspace-setup-chat-view'
import { SkillGroupView, type SkillGroupHandlers } from './SkillGroupView'
import { SkillsApplySummary } from './SkillsApplySummary'
import { SkillsQuestions } from './SkillsQuestions'
import { SkillsRootNotes } from './SkillsRootNotes'
import { savedSkillsAfterEdit, withDecisions, withNewSkillItems, withPrefix } from './skills-edits'
import { skillGroups, withSkillType, type SkillGroup, type SkillRow } from './skills-view-model'
import { useSkillsScan } from './workspace-setup-skills-scan'

/** The valid skill plan this launch wrote (its questions and repeated rules), or null. */
function launchPlan(
  view: WorkspaceSetupChatView | null
): { plan: SkillPlan; signature: string; launchId: string } | null {
  const read = view?.drafts['skill-plan']
  return view &&
    read?.status === 'valid' &&
    read.plan !== null &&
    read.signature !== null &&
    view.chat !== null &&
    read.pin.launchId === view.chat.launchId
    ? { plan: read.plan, signature: read.signature, launchId: read.pin.launchId }
    : null
}

/**
 * 3.6b Skills & subagents, the result pane: what the repos hold, grouped by repo, with the Type of each and the
 * link prefix of each repo. The chat that refines it sits beside it; the member's own choices always win.
 */
export function SkillsSection({
  workspaceKey,
  setupId,
  value,
  onEdit,
  context,
  chatView,
  agentLabel
}: WorkspaceSetupSectionProps<WorkspaceSetupSkillsDraft | undefined> & {
  workspaceKey: string
  setupId: string
  /** Null on the settings page, where the chat is the wizard's. */
  chatView: WorkspaceSetupChatView | null
  agentLabel: string
}): React.JSX.Element {
  const t = useTranslate()
  const { draft } = context
  const repos = useMemo(() => skillStepRepos(draft).map((repo) => repo.path), [draft])
  const scanState = useSkillsScan(workspaceKey, repos, true)
  const scan = scanState.status === 'ready' ? scanState.scan : null
  const saved: WorkspaceSetupSkillsDraft = value ?? emptySkillsDraft()
  // The settings page shows the saved config as it is; opening it must not create a change (P10).
  const settingsPage = chatView === null
  const { skills, newKeys } = useMemo(() => {
    if (!settingsPage || !scan) {
      return { skills: saved, newKeys: new Set<string>() }
    }
    const merged = withNewSkillItems(saved, refreshSkillsDraft(draft, scan, null).skills)
    return { skills: merged.view, newKeys: merged.newKeys }
  }, [settingsPage, scan, saved, draft])
  // The scan places the decisions: new items get the rules' proposal, the member's choices and Claude's plan stay.
  useEffect(() => {
    if (!scan || settingsPage) {
      return
    }
    const next = refreshSkillsDraft(draft, scan, null).skills
    if (!isDeepEqual(next, draft.skills ?? null)) {
      onEdit({ kind: 'skills', skills: next })
    }
  }, [scan, draft, onEdit, settingsPage])
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const plan = launchPlan(chatView)
  const fresh = useMemo(
    () => new Set(chatView?.skillHighlights?.ids ?? []),
    [chatView?.skillHighlights]
  )
  const groups: SkillGroup[] = scan ? skillGroups(skills, scan, repos) : []
  const isOpen = (group: SkillGroup): boolean =>
    openGroups[group.id] ??
    (groups.length === 1 || group.needsYou || group.rows.some((row) => newKeys.has(row.key)))
  const allOpen = groups.length > 0 && groups.every(isOpen)
  const edit = (next: WorkspaceSetupSkillsDraft): void =>
    onEdit({
      kind: 'skills',
      skills: settingsPage ? savedSkillsAfterEdit(next, saved, false) : next
    })
  const acceptNew = (): void =>
    onEdit({ kind: 'skills', skills: savedSkillsAfterEdit(skills, saved, true) })
  const handlers: SkillGroupHandlers = {
    onRowType: (row, type) => edit(withDecisions(skills, [withSkillType(row, type, repos)])),
    onSetType: (rows: readonly SkillRow[], type) =>
      edit(
        withDecisions(
          skills,
          rows.map((row) => withSkillType(row, type, repos))
        )
      ),
    onFrom: (row, repo) =>
      edit(withDecisions(skills, [{ ...row.decision, from: repo, memberEdited: true }])),
    onLinkInstead: (row) =>
      edit(withDecisions(skills, [withSkillType(row, 'repo-specific', repos)])),
    onSkip: (row) => edit(withDecisions(skills, [withSkillType(row, 'installed', repos)])),
    onPrefix: (repo, prefix) => edit(withPrefix(skills, repo, prefix))
  }
  const problems = sectionProblems(context.problems, SECTION_PROBLEM_FIELDS.skills)
  const supported = context.facts === null || context.facts.skillsApply === true
  const found = scan?.found.length ?? 0
  const skillCount = scan?.found.filter((item) => item.kind === 'skill').length ?? 0
  const agentCount = found - skillCount

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scrollbar-sleek"
      data-setup-skills
    >
      <p className="text-sm text-muted-foreground">
        {scan && found > 0
          ? t(
              'workflow.setup.skills.lead',
              '{{agent}} found {{skills}} and {{agents}} in your repositories. An agent started in the workspace root does not load them from the start. Choose where each one lives; nothing is deleted from the repositories.',
              {
                agent: agentLabel,
                skills: t('workflow.setup.skills.skillsCount', '{{count}} skills', {
                  count: skillCount,
                  defaultValue_one: '{{count}} skill'
                }),
                agents: t('workflow.setup.skills.agentsCount', '{{count}} subagents', {
                  count: agentCount,
                  defaultValue_one: '{{count}} subagent'
                })
              }
            )
          : t(
              'workflow.setup.skills.leadEmpty',
              'Skills and subagents in your repositories’ .claude folders can be made available in the workspace root.'
            )}
      </p>
      {!supported ? (
        <p className="text-sm text-status-warning-text" data-setup-skills-host-old>
          {t(
            'workflow.setup.skills.hostOld',
            'This host cannot set up skills yet. Update it, or skip this step.'
          )}
        </p>
      ) : null}
      {skills.skipped ? (
        <p className="text-sm text-status-warning-text" data-setup-skills-skipped>
          {t(
            'workflow.setup.skills.skippedNote',
            'Skipped: no skills or subagents are linked or copied. Agents use what is already in the root.'
          )}
        </p>
      ) : null}
      {scanState.status === 'scanning' || scanState.status === 'idle' ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          {t('workflow.setup.skills.scanning', 'Looking in your repositories…')}
        </p>
      ) : null}
      {scanState.status === 'failed' ? (
        <p className="text-sm text-destructive" role="alert" data-setup-skills-scan-failed>
          {t(
            'workflow.setup.skills.scanFailed',
            'Aurox could not read the repositories: {{error}}',
            {
              error: scanState.message
            }
          )}
        </p>
      ) : null}
      {scan && found === 0 ? (
        <div className="flex flex-col gap-2" data-setup-skills-empty>
          <p className="text-sm font-semibold">
            {t('workflow.setup.skills.nothingFound', 'Nothing found')}
          </p>
          <p className="text-sm text-muted-foreground">
            {t(
              'workflow.setup.skills.nothingFoundBody',
              'No repository has skills or subagents in .claude/skills or .claude/agents, so there is nothing to link or copy. Continue, or skip this step.'
            )}
          </p>
          <SkillsRootNotes scan={scan} repeatedRules={[]} />
        </div>
      ) : null}
      {scan && found > 0 ? (
        <>
          <SkillsApplySummary
            draft={settingsPage ? saved : skills}
            includedRepos={new Set(repos)}
            agentLinkMode={context.facts?.skills?.agentLinkMode ?? 'link'}
          />
          {plan?.plan.questions && plan.plan.questions.length > 0 ? (
            <SkillsQuestions
              workspaceKey={workspaceKey}
              draftKey={`skill-plan:${setupId}:${plan.launchId}:${plan.signature}`}
              expected={{ launchId: plan.launchId, signature: plan.signature }}
              questions={plan.plan.questions}
              agentLabel={agentLabel}
            />
          ) : null}
          <div className="rounded-lg border border-border" data-setup-skills-list>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 text-sm">
              <b className="font-semibold">
                {t('workflow.setup.skills.foundTitle', 'Found in your repositories')}
              </b>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                {newKeys.size > 0
                  ? t('workflow.setup.skills.newNote', '{{count}} new · proposed Type', {
                      count: newKeys.size
                    })
                  : t('workflow.setup.skills.foundNote', 'Proposal · change any Type')}
                {newKeys.size > 0 ? (
                  <Button type="button" size="xs" variant="outline" onClick={acceptNew}>
                    {t('workflow.setup.skills.acceptNew', 'Accept new')}
                  </Button>
                ) : null}
                {groups.length > 1 ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setOpenGroups(Object.fromEntries(groups.map((group) => [group.id, !allOpen])))
                    }
                  >
                    {allOpen
                      ? t('workflow.setup.skills.collapseAll', 'Collapse all')
                      : t('workflow.setup.skills.expandAll', 'Expand all')}
                  </Button>
                ) : null}
              </span>
            </div>
            <div className="divide-y divide-border">
              {groups.map((group) => (
                <SkillGroupView
                  key={group.id}
                  group={group}
                  open={isOpen(group)}
                  onOpenChange={(open) =>
                    setOpenGroups((current) => ({ ...current, [group.id]: open }))
                  }
                  prefix={group.repo ? (skills.prefixes[group.repo] ?? '') : ''}
                  otherPrefixes={Object.entries(skills.prefixes)
                    .filter(([repo]) => repo !== group.repo)
                    .map(([, prefix]) => prefix)}
                  fresh={fresh}
                  newKeys={newKeys}
                  handlers={handlers}
                />
              ))}
              <SkillsRootNotes scan={scan} repeatedRules={plan?.plan.repeatedRules ?? []} />
            </div>
          </div>
        </>
      ) : null}
      {problems.length > 0 && context.showErrors ? (
        <ul className="text-xs text-destructive" data-setup-skills-problems>
          {problems.map((problem) => (
            <li key={problem.message}>{problem.message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
