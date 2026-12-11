You are taking over this workspace's setup from {{previousAgent}}.
{{#if drafts}}
Its drafts are already in this folder: {{drafts}}. Read them first and continue from them; keep what the member already agreed to, and only rewrite what needs to change.
{{/if}}
{{#if noDrafts}}
It did not write a draft yet, so start from the instructions below.
{{/if}}

{{setupPrompt}}
{{#if descriptionBlock}}

{{descriptionBlock}}
{{/if}}
{{#if rulesPrompt}}

{{rulesPrompt}}
{{/if}}
