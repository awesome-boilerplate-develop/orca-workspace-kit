# Project Setup prompt templates

What Aurox tells the setup agent, as readable Markdown. Code computes the values (lists, schema, check command, language names, fenced text); the instructions live here.

**Change a template → bump `SETUP_CHAT_PROMPT_VERSION`** in `../setup-chat-prompts.ts`.

Syntax (see `../setup-prompt-template.ts`): `{{name}}` a value; `{{#if name}}…{{/if}}` shown when the value is non-empty or true (nestable, no else: use a second flag); `{{> partial}}` alone on its line. Tag-only lines leave no blank line. A value containing `{{…}}` is never expanded. A missing value, unknown partial or unclosed `{{#if}}` throws. The header line and the end marker are added by code.

Partials (`_*.md`): `safety` (`draftDir`), `language` (`promptLanguage`), `follow-up-language` (`promptLanguage`, `fileLanguage`), `check` (`checkCommand`, `rolesOffCommand`, `pathCommand`, `productName`).

| Template | Placeholders |
| --- | --- |
| `setup-plan.multi-repo.md` | `scan`, `teamKnowledgeSources`, `description` (flag), `roles`, `fileLanguage`, `promptLanguage`, `target`, `schema` + partials |
| `setup-plan.single-repo.md` | `scan`, `description` (flag), `roles`, `fileLanguage`, `target`, `schema` + partials |
| `describe-repositories.md` | `scan`, `repoRows`, `noRepoRows`, `teamKnowledgeSources`, `fileLanguage`, `promptLanguage`, `target`, `schema` + partials |
| `rule-plan.md` | `agentsMd`, `noAgentsMd`, `agentsMdShortened`, `agentsMdLineCount`, `ruleFiles`, `noRuleFiles`, `teamKnowledgeLines`, `multiRepo`, `fileLanguage`, `target`, `schema` + partials |
| `skill-plan.md` | `skillRows`, `noSkillRows`, `itemTypes`, `fileLanguage`, `target`, `schema` + partials |
| `handover.md` | `previousAgent`, `drafts`, `noDrafts`, `setupPrompt`, `descriptionBlock`, `rulesPrompt` |
| `team-knowledge-update.md` | `teamKnowledgeLines`, `noTeamKnowledge`, `contextOnly`, `withWords`, `target` + `follow-up-language` |
| `fix.md` | `target`, `issueLines` + `follow-up-language`, `check` |
| `answers.md` | `planAnswers`, `ruleAnswers`, `answersBlock`, `setupPlanPath`, `answerLines`, `newRules`, `batchId`, `rulePlanPath` + `follow-up-language` |
