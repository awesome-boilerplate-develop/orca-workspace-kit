The member changed the team knowledge on the Knowledge step. These replace the team knowledge you were given before.
{{#if teamKnowledgeLines}}
{{teamKnowledgeLines}}
{{/if}}
{{#if noTeamKnowledge}}
There is no team knowledge now: suggest rules from the repositories only.
{{/if}}
{{#if contextOnly}}
Use these sources the next time you suggest rules. Do not suggest rules or change {{target}} now: reply with one short line and end your turn.
{{/if}}
{{#if withWords}}
Use these sources from now on, then answer the member below.
{{/if}}
{{> follow-up-language}}
