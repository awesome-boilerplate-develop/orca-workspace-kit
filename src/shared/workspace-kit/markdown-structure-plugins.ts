import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import { unified } from 'unified'

// The remark plugins that change which Markdown is block structure (tables, task items, frontmatter, display math).
// The Markdown preview and the saved-rules parser both take them from here, so a block the preview shows as one piece
// is one piece to the code that edits or cuts rule lines.
export const MARKDOWN_STRUCTURE_PLUGINS = [remarkGfm, remarkFrontmatter, remarkMath]

export const markdownStructureParser = unified().use(remarkParse).use(MARKDOWN_STRUCTURE_PLUGINS)
