// 3.3 "Rule match": a repo's top-level signature file suggests its role. Suggestions only; the member decides.
import { useEffect, useState } from 'react'
import { readRuntimeDirectory } from '@/runtime/files/reads/runtime-directory-read'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'
import { workspaceSetupPath } from '../engine/workspace-setup-root'

export type RepoRoleHint = { role: string; file: string }

/** First match wins: a test project also has `package.json`, a service often has a compose file. */
const ROLE_SIGNATURES: readonly { role: string; file: RegExp }[] = [
  {
    role: 'automation',
    file: /^(playwright|cypress|wdio|codecept|nightwatch)\.config\.[cm]?[jt]s$/i
  },
  { role: 'automation', file: /^(robot\.ya?ml|.+\.robot|cucumber\.js|behave\.ini)$/i },
  {
    role: 'reference',
    file: /^(mkdocs\.ya?ml|docusaurus\.config\.[cm]?[jt]s|book\.toml|antora\.ya?ml)$/i
  },
  {
    role: 'implementation',
    file: /^(package\.json|go\.mod|Cargo\.toml|pyproject\.toml|setup\.py|pom\.xml|build\.gradle(\.kts)?|Gemfile|composer\.json|.+\.(csproj|sln|fsproj|vbproj))$/i
  },
  { role: 'runtime-verification', file: /^(docker-)?compose(\.[\w-]+)?\.ya?ml$/i }
]

/** The suggested role for a repo from the names of its top-level entries; null when nothing matches. */
export function repoRoleHint(entryNames: readonly string[]): RepoRoleHint | null {
  for (const signature of ROLE_SIGNATURES) {
    const file = entryNames.find((name) => signature.file.test(name))
    if (file) {
      return { role: signature.role, file }
    }
  }
  return null
}

/** Repos read for hints at most; larger workspaces show the rest without one. */
const MAX_HINTED_REPOS = 40

/** Reads each existing repo's top level on the root's host once per path list; unreadable repos get no hint. */
export function useRepoRoleHints(
  root: WorkspaceSetupRoot,
  paths: readonly string[]
): Readonly<Record<string, RepoRoleHint | null>> {
  const [hints, setHints] = useState<Record<string, RepoRoleHint | null>>({})
  const key = paths.slice(0, MAX_HINTED_REPOS).join('\n')
  const rootPath = root.rootPath
  const files = root.files
  useEffect(() => {
    let current = true
    const list = key === '' ? [] : key.split('\n')
    void Promise.all(
      list.map(async (path) => {
        try {
          const entries = await readRuntimeDirectory(files, workspaceSetupPath({ rootPath }, path))
          return [path, repoRoleHint(entries.map((entry) => entry.name))] as const
        } catch {
          return [path, null] as const
        }
      })
    ).then((pairs) => {
      if (current) {
        setHints(Object.fromEntries(pairs))
      }
    })
    return () => {
      current = false
    }
  }, [files, key, rootPath])
  return hints
}
