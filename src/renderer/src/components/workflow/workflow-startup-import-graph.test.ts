import { readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The Setup planner and its Markdown parser load on demand: no static import path from the app entry may reach them.
const SRC = resolve(__dirname, '../../')
const IMPORT_RE =
  /(?:^|\n)[ \t]*(?:import|export)[ \t]+(type[ \t]+)?([^'";]*?[ \t\n]from[ \t\n]+)?['"]([^'"]+)['"]/g

function resolveSpecifier(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/')
    ? resolve(SRC, specifier.slice(2))
    : specifier.startsWith('.')
      ? resolve(dirname(from), specifier)
      : null
  if (base === null) {
    return null
  }
  return (
    [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(
      (candidate) => {
        try {
          return statSync(candidate).isFile()
        } catch {
          return false
        }
      }
    ) ?? null
  )
}

function staticGraph(entry: string): { files: Set<string>; packages: Set<string> } {
  const files = new Set([entry])
  const packages = new Set<string>()
  const queue = [entry]
  for (const file of queue) {
    for (const match of readFileSync(file, 'utf8').matchAll(IMPORT_RE)) {
      if (match[1]) {
        continue
      }
      const found = resolveSpecifier(file, match[3])
      if (found === null) {
        packages.add(match[3])
      } else if (!files.has(found)) {
        files.add(found)
        queue.push(found)
      }
    }
  }
  return { files, packages }
}

describe('desktop renderer startup', () => {
  it('does not statically load the Markdown parser the Setup planner reads rules with', () => {
    const { files, packages } = staticGraph(resolve(SRC, 'main.tsx'))
    expect([...files].filter((file) => file.endsWith('markdown-line-scan.ts'))).toEqual([])
    expect([...files].filter((file) => file.endsWith('workspace-setup-plan.ts'))).toEqual([])
    expect(
      [...packages].filter((name) => /^(unified|remark-parse|remark-gfm)$/.test(name))
    ).toEqual([])
  })
})
