- Check it with: {{checkCommand}}
  The check only reads the file and never contacts Aurox. Fix every field it reports and run it again until it prints ok.
{{#if rolesOffCommand}}
  This workspace's roles cannot be passed to the check, so it may report a role the schema above allows; keep those roles and fix the rest.
{{/if}}
  If that command is missing or does not know `workspace-setup`, run the same check with the `{{pathCommand}}` on your PATH. If neither works, say so in your reply: {{productName}} checks the file again either way.
- When the check passes (or neither command can run), reply with a short summary (2-4 lines) and end your turn. Aurox reads the file when your turn ends and shows it to the member for review.
