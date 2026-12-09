// The instructions rows. A first setup writes the generated block whole. A rerun or the settings page splices exact
// byte ranges instead: the Rules pane's lines and the sections Aurox generates change, every other byte stays, and a file
// whose parts do not read as Aurox wrote them is refused (nothing is written).
import { getDiskBaselineSignature } from '../file-write/disk-baseline-signature'
import { readWorkspaceInstructions } from '../workspace-kit/workspace-instructions'
import type { WorkspaceRuleLink } from '../workspace-kit/workspace-instructions-body'
import { renderWorkspaceInstructionsBody } from '../workspace-kit/workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from '../workspace-kit/workspace-instructions-config'
import {
  agentsMdReposInSavedText,
  generatedSections,
  withSavedKnowledgeWording,
  withSavedRepositoryWording
} from '../workspace-kit/workspace-instructions-blocks'
import { planInstructionsEdit } from '../workspace-kit/workspace-instructions-splices'
import { WORKSPACE_INSTRUCTIONS_PATH } from '../workspace-kit/workspace-managed-blocks'
import { rulesForBody } from './workspace-setup-draft-checks'
import { ruleTableOutputs } from './workspace-setup-rule-outputs'
import { savedRuleChanges } from './workspace-setup-saved-rules'
import {
  chainedTo,
  factsAfterWrite,
  fileTask,
  movedRequirements,
  unsafeFileProblem
} from './workspace-setup-file-tasks'
import type {
  WorkspaceSetupApplyTask,
  WorkspaceSetupPlanInput,
  WorkspaceSetupPlanProblem
} from './workspace-setup-plan-types'

export type InstructionsTasks = {
  /** The write splices the file's own lines (a host that predates that would rewrite it whole). */
  patched: boolean
  first: WorkspaceSetupApplyTask
  /** Drops the lines the table removed or moved away and the links of deleted files, after the rule rows ran. */
  cleanup: WorkspaceSetupApplyTask | null
  /** The text is complete: the instructions rendered and the rerun's edit was accepted. */
  ready: boolean
}

type RenderInput = Parameters<typeof renderWorkspaceInstructionsBody>[0]

/** H3: the repos whose line carries "Read its AGENTS.md first.": what the host found at Apply, else what the scan saw. */
function agentsMdRepos(input: WorkspaceSetupPlanInput): string[] {
  return (
    input.facts.agentsMdRepos ??
    input.draft.repos
      .filter((repo) => repo.included && repo.hasAgentsMd === true)
      .map((repo) => repo.path)
  )
}

function blockAsSaved(input: WorkspaceSetupPlanInput): string[] | null {
  const text = input.facts.files[WORKSPACE_INSTRUCTIONS_PATH]?.text
  const parsed = text ? readWorkspaceInstructions(text) : null
  if (!parsed?.ok || parsed.generatedLines === null) {
    return null
  }
  const rules: WorkspaceRuleLink[] = [...input.existingRules].sort((a, b) =>
    a.file.localeCompare(b.file)
  )
  try {
    const saved = text ?? ''
    return withSavedKnowledgeWording(
      withSavedRepositoryWording(
        renderWorkspaceInstructionsBody({
          workspaceName: input.workspaceName,
          config: parsed.config,
          rules,
          docLinks: parsed.docLinks,
          alwaysLines: parsed.alwaysLines,
          agentsMdRepos: agentsMdReposInSavedText(saved, parsed.config.repos)
        }),
        saved,
        parsed.config.repos
      ),
      saved
    )
  } catch {
    return null
  }
}

function render(
  input: WorkspaceSetupPlanInput,
  rest: Omit<RenderInput, 'workspaceName'>
): string[] {
  return renderWorkspaceInstructionsBody({
    workspaceName: input.workspaceName,
    agentsMdRepos: agentsMdRepos(input),
    ...rest
  })
}

export function instructionsTasks(
  input: WorkspaceSetupPlanInput,
  config: WorkspaceInstructionsConfig,
  deleted: ReadonlySet<string>,
  problems: WorkspaceSetupPlanProblem[]
): InstructionsTasks {
  const path = WORKSPACE_INSTRUCTIONS_PATH
  const { draft } = input
  const common = { label: path, path, facts: input.facts, skippable: false }
  const baseline = input.instructionsBaseline ?? null
  const text = input.facts.files[path]?.text ?? null
  const read = text === null ? null : readWorkspaceInstructions(text)
  const table = ruleTableOutputs(draft)
  const docAdds = table.docLinks.flatMap((link) => ('line' in link ? [link.line] : []))
  if (baseline === null || text === null || !read?.ok || read.generatedLines === null) {
    let generated: string[] | null = null
    try {
      const known = new Set((draft.rules.alwaysLines ?? []).map((line) => line.trim()))
      const knownDocs = new Set(
        draft.docs.links.flatMap((link) => ('line' in link ? [link.line.trim()] : []))
      )
      generated = render(input, {
        config,
        rules: rulesForBody(draft, input.existingRules, deleted),
        docLinks: [
          ...draft.docs.links,
          ...table.docLinks.filter((link) => !('line' in link) || !knownDocs.has(link.line.trim()))
        ],
        alwaysLines: [
          ...(draft.rules.alwaysLines ?? []),
          ...table.alwaysLines.filter((line) => !known.has(line.trim()))
        ]
      })
    } catch (error) {
      problems.push({
        field: 'docs',
        message: error instanceof Error ? error.message : String(error)
      })
    }
    const first = fileTask({
      ...common,
      id: 'instructions',
      edit: { type: 'instructions', update: { config, generatedLines: generated ?? [] } }
    })
    return { patched: false, first, cleanup: null, ready: generated !== null }
  }
  let sections: ReturnType<typeof generatedSections>[] = []
  try {
    const before = blockAsSaved(input)
    if (before === null) {
      throw new Error('The instructions do not render.')
    }
    const draftRules = (gone: ReadonlySet<string>) =>
      generatedSections(
        render(input, {
          config,
          rules: rulesForBody(draft, input.existingRules, gone),
          docLinks: [],
          alwaysLines: []
        })
      )
    sections = [generatedSections(before), draftRules(new Set()), draftRules(deleted)]
  } catch (error) {
    problems.push({
      field: 'docs',
      message: error instanceof Error ? error.message : String(error)
    })
    return {
      patched: true,
      first: fileTask({
        ...common,
        id: 'instructions',
        edit: { type: 'splice-file', splices: [], intendedConfig: config }
      }),
      cleanup: null,
      ready: false
    }
  }
  const [before, after, final] = sections
  const rows = savedRuleChanges(draft).instructions
  const plan = planInstructionsEdit({
    text,
    config,
    rows,
    alwaysAdds: table.alwaysLines,
    docAdds,
    before,
    after,
    final
  })
  if (!plan.ok) {
    problems.push(unsafeFileProblem('instructions', path))
    return {
      patched: true,
      first: fileTask({
        ...common,
        id: 'instructions',
        edit: { type: 'splice-file', splices: [], intendedConfig: config }
      }),
      cleanup: null,
      ready: false
    }
  }
  const first = fileTask({
    ...common,
    id: 'instructions',
    edit: { type: 'splice-file', splices: plan.add, intendedConfig: config }
  })
  const firstTask = chainedTo(first, baseline, first.preview)
  if (plan.remove.length === 0) {
    return { patched: true, first: firstTask, cleanup: null, ready: true }
  }
  const held = first.preview !== null && first.changed ? first.preview : text
  const requires = movedRequirements(rows)
  const cleanup = fileTask({
    ...common,
    id: 'instructions-cleanup',
    edit: {
      type: 'splice-file',
      splices: plan.remove,
      intendedConfig: config,
      ...(requires.length > 0 ? { requires } : {})
    },
    facts: factsAfterWrite(input.facts, path, held)
  })
  const expected = first.changed ? getDiskBaselineSignature(held) : baseline
  return {
    patched: true,
    first: firstTask,
    cleanup: chainedTo(cleanup, expected, cleanup.preview),
    ready: true
  }
}
