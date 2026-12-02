import { instructionRuleLines } from './workspace-instructions-blocks'
import { readRuleFile } from './workspace-rule-lines'

/** A moved rule's new place: the removal of its old line runs only while this file still holds it as a live rule line. */
export type LiveRuleRequirement = {
  /** Workspace-relative path of the file that must hold the rule. */
  path: string
  place: 'rule' | 'always' | 'docs'
  /** The bullet text, as `ruleLineText` reads it. */
  text: string
}

/** Whether `text` (a rule file, or the instructions) has `rule` as a Markdown-live top-level bullet in its place. */
export function holdsLiveRule(text: string, place: LiveRuleRequirement['place'], rule: string) {
  const lines = place === 'rule' ? readRuleFile(text)?.rules : instructionRuleLines(text)?.[place]
  return lines?.some((line) => line.text === rule) ?? false
}
