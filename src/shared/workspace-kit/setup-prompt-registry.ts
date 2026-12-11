/// <reference types="vite/client" />
// The shipped Project Setup prompt templates (setup-prompts/*.md) and the one way to fill them.
import answers from './setup-prompts/answers.md?raw'
import describeRepositories from './setup-prompts/describe-repositories.md?raw'
import fix from './setup-prompts/fix.md?raw'
import handover from './setup-prompts/handover.md?raw'
import rulePlan from './setup-prompts/rule-plan.md?raw'
import setupPlanMultiRepo from './setup-prompts/setup-plan.multi-repo.md?raw'
import setupPlanSingleRepo from './setup-prompts/setup-plan.single-repo.md?raw'
import skillPlan from './setup-prompts/skill-plan.md?raw'
import teamKnowledgeUpdate from './setup-prompts/team-knowledge-update.md?raw'
import checkPartial from './setup-prompts/_check.md?raw'
import followUpLanguagePartial from './setup-prompts/_follow-up-language.md?raw'
import languagePartial from './setup-prompts/_language.md?raw'
import safetyPartial from './setup-prompts/_safety.md?raw'
import {
  renderSetupPromptTemplate,
  type SetupPromptPartials,
  type SetupPromptValues
} from './setup-prompt-template'

export const SETUP_PROMPT_TEMPLATES = {
  answers,
  'describe-repositories': describeRepositories,
  fix,
  handover,
  'rule-plan': rulePlan,
  'setup-plan.multi-repo': setupPlanMultiRepo,
  'setup-plan.single-repo': setupPlanSingleRepo,
  'skill-plan': skillPlan,
  'team-knowledge-update': teamKnowledgeUpdate
} as const

export const SETUP_PROMPT_PARTIALS: SetupPromptPartials = {
  check: checkPartial,
  'follow-up-language': followUpLanguagePartial,
  language: languagePartial,
  safety: safetyPartial
}

export type SetupPromptTemplateName = keyof typeof SETUP_PROMPT_TEMPLATES

export function renderSetupPrompt(
  name: SetupPromptTemplateName,
  values: SetupPromptValues
): string {
  return renderSetupPromptTemplate(SETUP_PROMPT_TEMPLATES[name], values, SETUP_PROMPT_PARTIALS)
}

export function renderSetupPartial(
  name: keyof typeof SETUP_PROMPT_PARTIALS,
  values: SetupPromptValues
): string {
  return renderSetupPromptTemplate(SETUP_PROMPT_PARTIALS[name], values, SETUP_PROMPT_PARTIALS)
}
