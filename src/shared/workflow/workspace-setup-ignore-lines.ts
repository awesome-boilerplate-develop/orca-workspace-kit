// Orca's `.gitignore` block versus the member's own ignore rules (3.4): only the member's count as "ignored".
import { readMarkedBlock } from '../workspace-kit/marked-block'
import { MANAGED_BLOCK_LABEL } from '../workspace-kit/workspace-managed-blocks'

/** Repos Orca's existing `.gitignore` block lists: Orca's own lines never count as the member's ignore. */
export function orcaIgnoredRepoPaths(gitignore: string | null): Set<string> {
  const block =
    gitignore === null ? null : readMarkedBlock(gitignore, 'hash-comment', MANAGED_BLOCK_LABEL)
  const lines = block?.ok ? (block.lines ?? []) : []
  return new Set(
    lines.flatMap((line) => {
      const match = /^\/(.+)\/$/.exec(line.trim())
      return match ? [match[1].replace(/\\([*?[\]])/g, '$1')] : []
    })
  )
}
/**
 * Rescan (3.3/3.4): `ignoredByRoot` per scanned repo from `git check-ignore`, where a repo only Orca's own block
 * ignores is not "ignored by the member" (its line must stay in the block on the next Apply).
 */
export function classifyIgnoredRepos(
  paths: readonly string[],
  gitIgnored: ReadonlySet<string>,
  gitignore: string | null
): { path: string; ignoredByRoot: boolean }[] {
  const orcaListed = orcaIgnoredRepoPaths(gitignore)
  return paths.map((path) => ({
    path,
    ignoredByRoot: gitIgnored.has(path) && !orcaListed.has(path)
  }))
}
