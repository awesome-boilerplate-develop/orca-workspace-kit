// 3.4: `.gitignore` rules naming a folder that no longer exists are reported, never changed.
import { useEffect, useState } from 'react'
import { joinPath } from '@/lib/path'
import { runtimePathsExist } from '@/runtime/files/metadata/runtime-path-existence-batch'
import { PATH_EXISTENCE_BATCH_MAX } from '../../../../../../shared/file-access/path-existence-batch'
import type { WorkspaceSetupRoot } from '../engine/workspace-setup-root'

/**
 * Rules that name one concrete path under the root: anchored (a `/` at the start or in the middle, as Git reads
 * them), no glob, no negation. An unanchored rule such as `node_modules/` matches at any depth, so a missing folder
 * at the root says nothing about it.
 */
export function ignoredFolderRules(gitignore: string | null): string[] {
  const folders = new Set<string>()
  for (const raw of (gitignore ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || /^[#!]/.test(line) || /[*?[\]\\]/.test(line)) {
      continue
    }
    const folder = line.replace(/^\/+/, '').replace(/\/+$/, '')
    const anchored = line.startsWith('/') || folder.includes('/')
    if (
      anchored &&
      folder &&
      !folder.split('/').some((segment) => segment === '..' || segment === '.')
    ) {
      folders.add(folder)
    }
  }
  return [...folders]
}

/** The rules whose folder is missing on the root's host; folders a planned clone will create are not reported. */
export function useMissingIgnoredFolders(
  root: WorkspaceSetupRoot,
  gitignore: string | null,
  plannedClones: readonly string[]
): string[] {
  const [missing, setMissing] = useState<string[]>([])
  const planned = plannedClones.join('\n')
  const rootPath = root.rootPath
  const files = root.files
  useEffect(() => {
    const plannedSet = new Set(planned.split('\n'))
    const folders = ignoredFolderRules(gitignore)
      .filter((folder) => !plannedSet.has(folder))
      .slice(0, PATH_EXISTENCE_BATCH_MAX)
    if (folders.length === 0) {
      setMissing([])
      return
    }
    let live = true
    void runtimePathsExist(
      files,
      folders.map((folder) => joinPath(rootPath, folder)),
      undefined,
      { codedAbsenceOnly: true }
    )
      .then((results) => {
        if (live) {
          setMissing(
            folders.filter((_, index) => {
              const result = results[index]
              return result !== undefined && 'exists' in result && !result.exists
            })
          )
        }
      })
      .catch(() => live && setMissing([]))
    return () => {
      live = false
    }
  }, [files, gitignore, planned, rootPath])
  return missing
}
