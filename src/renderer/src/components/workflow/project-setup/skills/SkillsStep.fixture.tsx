// The Skills & subagents step's list, from a scan of three repositories (the host and chat are not needed).
import React, { useState } from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { SkillItemKind } from '../../../../../../shared/workspace-kit/skill-link-paths'
import type {
  WorkspaceSetupSkillFound,
  WorkspaceSetupSkillsScan
} from '../../../../../../shared/workflow/workspace-setup-skills-types'
import { proposeSkillDecisions } from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import type { WorkspaceSetupSkillsDraft } from '../../../../../../shared/workflow/workspace-setup-skills-draft'
import { SkillGroupView, type SkillGroupHandlers } from './SkillGroupView'
import { SkillsApplySummary } from './SkillsApplySummary'
import { SkillsRootNotes } from './SkillsRootNotes'
import { skillGroups, withSkillType } from './skills-view-model'
import { withDecisions, withPrefix } from './skills-edits'

const REPOS = ['api', 'web', 'autotest']

const item = (
  repo: string,
  kind: SkillItemKind,
  name: string,
  extra: Partial<WorkspaceSetupSkillFound> = {}
): WorkspaceSetupSkillFound => ({
  repo,
  kind,
  name,
  agentName: kind === 'agent' ? name : null,
  signature: `${kind}-${name}`,
  changedMs: 1,
  files: 2,
  bytes: 900,
  installed: false,
  secret: null,
  problem: null,
  ...extra
})

const SCAN: WorkspaceSetupSkillsScan = {
  found: [
    item('api', 'skill', 'review-pr'),
    item('web', 'skill', 'review-pr'),
    item('api', 'skill', 'release-checklist', { signature: 'rc-api', changedMs: 1_000 }),
    item('web', 'skill', 'release-checklist', { signature: 'rc-web', changedMs: 2_000 }),
    item('api', 'skill', 'db-migrate'),
    item('api', 'agent', 'release-notes'),
    item('web', 'skill', 'storybook'),
    item('web', 'agent', 'reviewer'),
    item('autotest', 'skill', 'generate-test'),
    item('autotest', 'skill', 'deploy', {
      secret: { file: 'scripts/deploy.sh', line: 12 },
      signature: 'deploy-a'
    }),
    item('autotest', 'skill', 'lint-fix', { installed: true })
  ],
  root: { skills: ['standup'], agents: ['reviewer'] },
  otherTools: [{ repo: 'web', folder: '.cursor', entries: 4 }],
  problems: [],
  truncated: false
}

function initial(): WorkspaceSetupSkillsDraft {
  return {
    skipped: false,
    // The member chose Shared for a skill that holds a secret-looking text (the warning shows) and for copies that differ (the question shows).
    decisions: proposeSkillDecisions(SCAN.found, [], null).map((decision) =>
      decision.name === 'deploy'
        ? { ...decision, type: 'shared', from: 'autotest', memberEdited: true }
        : decision.name === 'release-checklist'
          ? { ...decision, type: 'shared', from: 'web', memberEdited: true }
          : decision
    ),
    prefixes: { api: 'api', web: 'web', autotest: 'autotest' }
  }
}

function Step({ open }: { open: string[] | 'all' }): React.JSX.Element {
  const [skills, setSkills] = useState(initial)
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  const groups = skillGroups(skills, SCAN, REPOS)
  const edit = setSkills
  const handlers: SkillGroupHandlers = {
    onRowType: (row, type) => edit(withDecisions(skills, [withSkillType(row, type, REPOS)])),
    onSetType: (rows, type) =>
      edit(
        withDecisions(
          skills,
          rows.map((row) => withSkillType(row, type, REPOS))
        )
      ),
    onFrom: (row, repo) =>
      edit(withDecisions(skills, [{ ...row.decision, from: repo, memberEdited: true }])),
    onLinkInstead: (row) =>
      edit(withDecisions(skills, [withSkillType(row, 'repo-specific', REPOS)])),
    onSkip: (row) => edit(withDecisions(skills, [withSkillType(row, 'installed', REPOS)])),
    onPrefix: (repo, prefix) => edit(withPrefix(skills, repo, prefix))
  }
  return (
    <div className="flex flex-col gap-3 p-3">
      <SkillsApplySummary draft={skills} includedRepos={new Set(REPOS)} agentLinkMode="link" />
      <div className="divide-y rounded-md border">
        {groups.map((group) => (
          <SkillGroupView
            key={group.id}
            group={group}
            open={opened[group.id] ?? (open === 'all' || open.includes(group.id))}
            onOpenChange={(next) => setOpened((state) => ({ ...state, [group.id]: next }))}
            prefix={skills.prefixes[group.repo] ?? ''}
            otherPrefixes={Object.entries(skills.prefixes)
              .filter(([repo]) => repo !== group.repo)
              .map(([, prefix]) => prefix)}
            fresh={new Set(['skill:db-migrate'])}
            handlers={handlers}
          />
        ))}
      </div>
      <SkillsRootNotes
        scan={SCAN}
        repeatedRules={[{ text: 'Run pnpm lint before commit', repos: ['api', 'web'] }]}
      />
    </div>
  )
}

export const oneRepoOpen = defineFixture({ width: 760, render: () => <Step open={['api']} /> })
export const collapsedWithNeedsYou = defineFixture({ width: 760, render: () => <Step open={[]} /> })
const expandSkills = async (frame: HTMLElement): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 300))
  frame.querySelector<HTMLElement>('[data-setup-skill-set="skill"] button')?.click()
}
export const sameContentNote = defineFixture({
  width: 760,
  render: () => <Step open={['api']} />,
  interact: expandSkills
})
export const whichCopyQuestion = defineFixture({
  width: 760,
  render: () => <Step open={['web']} />,
  interact: expandSkills
})
export const typeSelectOpen = defineFixture({
  width: 760,
  render: () => <Step open={['api']} />,
  interact: async (frame) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    frame.querySelector<HTMLElement>('[data-setup-skill-set="skill"] button')?.click()
    await new Promise((resolve) => setTimeout(resolve, 100))
    frame.querySelector<HTMLElement>('[data-setup-skill-set="skill"] [role="combobox"]')?.click()
  }
})
export const secretWarning = defineFixture({
  width: 760,
  render: () => <Step open={['autotest']} />,
  interact: async (frame) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    frame.querySelector<HTMLElement>('[data-setup-skill-set="skill"] button')?.click()
  }
})
export const detailsDialog = defineFixture({
  width: 760,
  render: () => <Step open={[]} />,
  interact: (frame) => {
    const button = [...frame.querySelectorAll('button')].find((b) =>
      /View details/.test(b.textContent ?? '')
    )
    button?.click()
  }
})
