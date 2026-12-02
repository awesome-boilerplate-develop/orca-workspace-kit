import type { Nodes } from 'mdast'
import { markdownStructureParser } from './markdown-structure-plugins'

// A rule's text can name a place relative to the file it is in (a path, an image, a `#anchor`, a reference label,
// raw HTML). Copied into another file it can name a different place, so such a rule is never moved between files.

const ABSOLUTE_URL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i

function namesPlaceInFile(node: Nodes): boolean {
  if (node.type === 'link' || node.type === 'image' || node.type === 'definition') {
    if (!ABSOLUTE_URL_RE.test(node.url)) {
      return true
    }
  }
  if (FILE_BOUND_TYPES.has(node.type)) {
    return true
  }
  return 'children' in node && node.children.some(namesPlaceInFile)
}

const FILE_BOUND_TYPES = new Set([
  'linkReference',
  'imageReference',
  'footnoteReference',
  'footnoteDefinition',
  'html'
])

/** Whether the rule text holds anything whose meaning depends on the file it sits in. Absolute URLs do not. */
export function ruleTextDependsOnItsFile(text: string): boolean {
  return namesPlaceInFile(markdownStructureParser.parse(text))
}
