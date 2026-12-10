import { inlineUntrusted } from '../quoted-text-fence'

export type SetupChatScanRepo = {
  path: string
  branch: string | null
  remoteUrl: string | null
  /** Epoch ms of the newest commit; null without commits, absent when unknown. */
  lastCommitAt?: number | null
  /** Asked of the host (GitHub, GitLab, Azure DevOps); never written to a file. Absent when unknown. */
  visibility?: 'public' | 'private' | null
  hasAgentsMd?: boolean
  /** What Aurox read from the repo's package.json and config files; the agent may correct it with `stack`. */
  detectedStack?: string
}

const QUIET_MONTHS = 12

function commitFact(lastCommitAt: number | null | undefined, now: number): string | null {
  if (lastCommitAt === undefined) {
    return null
  }
  if (lastCommitAt === null) {
    return 'no commits'
  }
  const date = new Date(lastCommitAt).toISOString().slice(0, 10)
  const quietSince = new Date(now)
  quietSince.setMonth(quietSince.getMonth() - QUIET_MONTHS)
  return lastCommitAt < quietSince.getTime()
    ? `last commit ${date}, over ${QUIET_MONTHS} months ago`
    : `last commit ${date}`
}

export function scanLines(
  scan: { repos: readonly SetupChatScanRepo[]; complete: boolean },
  now: number = Date.now()
): string[] {
  const rows = scan.repos.map((repo) => {
    const facts = [
      commitFact(repo.lastCommitAt, now),
      repo.visibility ? repo.visibility : null,
      repo.hasAgentsMd ? 'has AGENTS.md' : null,
      repo.detectedStack ? `detected stack ${inlineUntrusted(repo.detectedStack, 120)}` : null,
      repo.branch ? `branch ${inlineUntrusted(repo.branch, 200)}` : null,
      // Unknown is not absent: the scan may not have read them, so say nothing rather than "no remote".
      repo.remoteUrl ? `remote ${inlineUntrusted(repo.remoteUrl, 400)}` : null
    ].filter((fact) => fact !== null)
    const path = inlineUntrusted(repo.path, 260)
    return facts.length > 0 ? `- ${path} (${facts.join(', ')})` : `- ${path}`
  })
  return [
    "Aurox's scan of the root (folders relative to it):",
    ...(rows.length > 0 ? rows : ['- No Git repositories were found under the root.']),
    ...(scan.complete
      ? []
      : ['The scan could not look into every folder, so other repositories may exist.']),
    ...(scan.repos.some((repo) => repo.lastCommitAt !== undefined || repo.visibility)
      ? [
          `In your reply, mention any repository with no commit in the last ${QUIET_MONTHS} months and any private one. Never write visibility into a file.`
        ]
      : [])
  ]
}
