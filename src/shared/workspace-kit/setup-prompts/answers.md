{{#if planAnswers}}
{{answersBlock}}
Update {{setupPlanPath}} with these answers, drop the questions they settle from `openQuestions`, run the check again, and end your turn.
{{> follow-up-language}}
{{/if}}
{{#if ruleAnswers}}
{{#if answerLines}}
Answers to the rule-plan questions:
{{answerLines}}
{{/if}}
{{#if newRules}}
New rules from the member:
{{newRules}}
{{/if}}
{{#if batchId}}
These rules are batch {{batchId}}; it may arrive more than once. If the rule plan already holds them, keep it as it is.
{{/if}}
Update {{rulePlanPath}}, run the check again, and end your turn.
{{> follow-up-language}}
{{/if}}
