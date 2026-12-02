import { instructionRuleLines } from './workspace-instructions-blocks'
import { readWorkspaceInstructions } from './workspace-instructions'
import { readWorkspaceRuleFile } from './workspace-rule-file'
import { readRuleFile } from './workspace-rule-lines'

/** A moved rule's new place: the removal of its old line runs only while that place still holds it. */
export type LiveRuleRequirement = {
  /** Workspace-relative path of the file that must hold the rule. */
  path: string
  place: 'rule' | 'always' | 'docs'
  /** The bullet text, as `ruleLineText` reads it. */
  text: string
}

/**
 * Whether `text` is still a file the app accepts (a rule file with its `when`, or instructions whose config reads and
 * whose generated block is found) and holds `rule` as an editable top-level bullet in its place.
 */
export function holdsLiveRule(
  text: string,
  place: LiveRuleRequirement['place'],
  rule: string
): boolean {
  if (place === 'rule') {
    return (
      readWorkspaceRuleFile(text).ok &&
      (readRuleFile(text)?.rules.some((line) => line.text === rule) ?? false)
    )
  }
  return (
    readWorkspaceInstructions(text).ok &&
    (instructionRuleLines(text)?.[place].some((line) => line.text === rule) ?? false)
  )
}
