// 3.8 facts on the host: Claude memory files at and above the root, by file identity, and `claude --version`.
import { stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { runProcess } from '@orca/process-host'
import { parseClaudeCliVersionOutput } from '../../claude/cli-capabilities/claude-hook-event-versions'
import { checkClaudeAgentsImport } from '../../../shared/workspace-kit/claude-agents-import'
import {
  AGENTS_MD_FILE,
  CLAUDE_MEMORY_FILES
} from '../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupClaudeFileFact } from '../../../shared/workflow/workspace-setup-host-ops'
import { readLosslessText } from './workspace-setup-host-reads'

/** Device and inode of what the path names (links followed): a file replaced at the same path is a new identity. */
async function fileIdentity(path: string): Promise<string | null> {
  try {
    const stats = await stat(path)
    return stats.isFile() ? `${stats.dev}:${stats.ino}` : null
  } catch {
    return null
  }
}

/**
 * Root files come with their (bounded) text, which the import edit needs. Parent files, outside the workspace, come
 * only as derived facts: which file exists and whether it imports its own AGENTS.md; never their contents.
 */
export async function claudeFiles(root: string): Promise<WorkspaceSetupClaudeFileFact[]> {
  const agentsIdentity = await fileIdentity(join(root, AGENTS_MD_FILE))
  const facts: WorkspaceSetupClaudeFileFact[] = []
  let folder = root
  for (let depth = 0; depth < 64; depth++) {
    for (const fileName of CLAUDE_MEMORY_FILES) {
      const path = join(folder, fileName)
      const identity = await fileIdentity(path)
      if (!identity) {
        continue
      }
      const text = await readLosslessText(path).catch(() => '')
      const location = folder === root ? ('root' as const) : ('parent' as const)
      const imports =
        checkClaudeAgentsImport([
          { fileName, location: 'root', resolvesToAgentsMd: false, content: text }
        ]).status === 'imports-agents-md'
      facts.push({
        fileName,
        location,
        resolvesToAgentsMd: agentsIdentity !== null && identity === agentsIdentity,
        content: location === 'root' ? text : null,
        importsAgentsMd: imports,
        identity
      })
    }
    const parent = dirname(folder)
    if (parent === folder) {
      break
    }
    folder = parent
  }
  return facts
}

export async function claudeVersion(): Promise<string | null> {
  try {
    const result = await runProcess({ program: 'claude', args: ['--version'], timeoutMs: 5_000 })
    return result.code === 0 ? parseClaudeCliVersionOutput(result.stdout) : null
  } catch {
    return null
  }
}
