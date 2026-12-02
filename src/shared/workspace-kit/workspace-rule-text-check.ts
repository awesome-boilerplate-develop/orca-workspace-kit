import type { Nodes } from 'mdast'
import { markdownStructureParser } from './markdown-structure-plugins'
import { oneLine } from './workspace-one-line'
import { ruleLineSource } from './workspace-rule-line-text'
import { ruleTextDependsOnItsFile } from './workspace-rule-text-links'

// What the setup agent's rule-plan check says about a rule's text. Aurox writes any text safely (ruleLineSource), but
// bare HTML such as `<script>` shows as nothing in a Markdown preview, so the agent is asked to put it in backticks.

function htmlIn(node: Nodes, found: string[]): string[] {
  if (node.type === 'html') {
    found.push(node.value.trim())
  }
  if ('children' in node) {
    for (const child of node.children) {
      htmlIn(child, found)
    }
  }
  return found
}

/** A fix hint for a `when` line: plain text on one line, so any HTML in it would show as nothing. */
export function ruleWhenProblem(when: string): string | null {
  const html = htmlIn(markdownStructureParser.parse(when), [])
  return html.length > 0
    ? `"${html[0].split('\n')[0].slice(0, 40)}" is read as HTML and hidden in Markdown: wrap it in backticks or reword it`
    : null
}

/** A fix hint for a rule text that would not read as exactly one plain line of text, or null when it does. */
export function ruleTextProblem(text: string): string | null {
  const html = htmlIn(markdownStructureParser.parse(text), [])
  if (html.length > 0) {
    const shown = html[0].split('\n')[0].slice(0, 40)
    return `"${shown}" is read as HTML and hidden in Markdown: wrap it in backticks (for example \`bun run <script>\`) or reword it`
  }
  if (ruleTextDependsOnItsFile(text)) {
    return 'has a relative link, image or reference: use a doc-link item or an absolute URL instead'
  }
  return ruleLineSource(text) === oneLine(text)
    ? null
    : 'does not read as one plain line of Markdown text: do not start it with #, >, -, a number and a dot, or a code fence'
}
