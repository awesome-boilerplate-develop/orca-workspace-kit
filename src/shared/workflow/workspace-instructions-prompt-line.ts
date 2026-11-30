// D9: sessions Orca opens with a prompt first read the workspace instructions. One rule for every launch boundary.

/**
 * Prefixes "Read `<path>` first." unless there is no prompt, the prompt is a slash command (`/review` must stay the
 * first thing the agent sees), or it already starts with the line. `instructionsPath` null means no instructions.
 */
export function prefixWorkspaceInstructionsLine(
  prompt: string,
  instructionsPath: string | null
): string {
  if (instructionsPath === null || prompt.trim() === '' || /^\s*\//.test(prompt)) {
    return prompt
  }
  const line = `Read \`${instructionsPath}\` first.`
  return prompt.startsWith(line) ? prompt : `${line}\n\n${prompt}`
}
