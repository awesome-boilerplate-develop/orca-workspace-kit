import { readMarkedBlock } from './marked-block'
import { createCodeFenceTracker } from './markdown-code-fence'
import { AGENTS_BLOCK_WORDING } from './marked-block-wording'
import { AGENTS_MD_INSTRUCTION } from './workspace-managed-blocks'

export type ClaudeMemoryFileName = 'CLAUDE.md' | 'CLAUDE.local.md'

export type ClaudeMemoryFile = {
  fileName: ClaudeMemoryFileName
  /** `root` is the workspace root; `parent` is any folder above it that Claude Code also loads. */
  location: 'root' | 'parent'
  /** Required: true when the file's real path is the root AGENTS.md (a symlink); never write to it. */
  resolvesToAgentsMd: boolean
  content: string
}

export type ClaudeAgentsImportCheck =
  | { status: 'none' }
  | { status: 'imports-agents-md' }
  /** Add `@AGENTS.md` to this root file's Orca block. */
  | { status: 'needs-import'; target: ClaudeMemoryFileName }
  /** Only files above the root, which Orca never writes (D9): warn, do not write. */
  | { status: 'parent-only' }

const AGENTS_IMPORT_RE = /(?:^|\s)@(?:\.\/)?AGENTS\.md(?=\s|$)/

/**
 * Spec 3.8: Claude resolves `@AGENTS.md` next to the importing file, so only root files count.
 * Apply order: write AGENTS.md first, then run this check on the files' fresh contents.
 */
export function checkClaudeAgentsImport(
  files: readonly ClaudeMemoryFile[]
): ClaudeAgentsImportCheck {
  const rootFiles = files.filter((file) => file.location === 'root')
  const satisfied = rootFiles.some(
    (file) =>
      file.resolvesToAgentsMd || importsAgentsMd(file.content) || isAgentsMdItself(file.content)
  )
  if (satisfied) {
    return { status: 'imports-agents-md' }
  }
  if (rootFiles.length > 0) {
    const hasClaudeMd = rootFiles.some((file) => file.fileName === 'CLAUDE.md')
    return { status: 'needs-import', target: hasClaudeMd ? 'CLAUDE.md' : 'CLAUDE.local.md' }
  }
  return files.length > 0 ? { status: 'parent-only' } : { status: 'none' }
}

/** Claude Code ignores imports inside code blocks, code spans and HTML comments. */
function importsAgentsMd(content: string): boolean {
  const inFence = createCodeFenceTracker()
  return content
    .replace(/<!--[\s\S]*?(?:-->|$)/g, ' ')
    .split(/\r?\n/)
    .some((line) => !inFence(line) && AGENTS_IMPORT_RE.test(line.replace(/(`+)[\s\S]*?\1/g, ' ')))
}

// Backstop when the caller could not resolve real paths: the file already carries the AGENTS.md block.
function isAgentsMdItself(content: string): boolean {
  const block = readMarkedBlock(content, 'html-comment', AGENTS_BLOCK_WORDING)
  return block.ok && block.lines !== null && block.lines.includes(AGENTS_MD_INSTRUCTION)
}
