import { isDeepEqual } from '../workflow/canonical-deep-equal'
import { WORKSPACE_INSTRUCTIONS_KEY_ORDER } from './workspace-instructions-config'

// Which frontmatter keys Aurox owns, by schema path. A key under an owned map that is not listed here is the member's.

export type YamlPath = (string | number)[]

const TEAM_KEYS = ['repo', 'branch', 'path', 'url', 'folder', 'externalFolder']
const WORK_SOURCE_KEYS = [
  'provider',
  'hosting',
  'url',
  'account',
  'auth',
  'access',
  'scopes',
  'project',
  'team',
  'board'
]
const WORK_SOURCE_SCOPE_KEYS = ['project', 'team', 'board']

/** The keys Aurox owns in the map at `path`; null where the value is owned whole (a scalar or a list of scalars). */
export function ownedKeysAt(path: YamlPath): ReadonlySet<string> | null {
  const [head, second] = path
  if (path.length === 0) {
    return new Set(WORKSPACE_INSTRUCTIONS_KEY_ORDER)
  }
  if (path.length === 1 && head === 'language') {
    return new Set(['prompt', 'files'])
  }
  if (path.length === 1 && head === 'docs') {
    return new Set(['team'])
  }
  if (path.length === 2 && head === 'docs' && second === 'team') {
    return new Set(TEAM_KEYS)
  }
  if (path.length === 1 && head === 'workSource') {
    return new Set(WORK_SOURCE_KEYS)
  }
  if (path.length === 3 && head === 'workSource' && second === 'scopes') {
    return new Set(WORK_SOURCE_SCOPE_KEYS)
  }
  if (path.length === 2 && head === 'repos' && typeof second === 'number') {
    return new Set(['path', 'roles', 'what', 'stack', 'remote', 'docs', 'skillPrefix'])
  }
  if (path.length === 3 && head === 'repos' && typeof second === 'number' && path[2] === 'docs') {
    return new Set(TEAM_KEYS)
  }
  if (path.length === 1 && head === 'skills') {
    return new Set(['copied', 'linked'])
  }
  if (path.length === 3 && head === 'skills' && typeof path[2] === 'number') {
    return new Set(
      second === 'copied' ? ['kind', 'name', 'from'] : ['kind', 'name', 'repo', 'mode']
    )
  }
  return null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/** What of `value` (the YAML at `path`, as plain data) Aurox does not own: unknown children, repo entries by `path`. */
export function unknownPart(value: unknown, path: YamlPath): unknown {
  if (Array.isArray(value)) {
    const found: Record<string, unknown> = {}
    value.forEach((item, index) => {
      const key = isRecord(item) && typeof item.path === 'string' ? item.path : `#${index}`
      const rest = unknownPart(item, [...path, index])
      if (rest !== undefined) {
        found[key] = rest
      }
    })
    return Object.keys(found).length > 0 ? found : undefined
  }
  const owned = isRecord(value) ? ownedKeysAt(path) : null
  if (!isRecord(value) || owned === null) {
    return undefined
  }
  const found: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    const rest = owned.has(key) ? unknownPart(child, [...path, key]) : child
    if (rest !== undefined) {
      found[key] = rest
    }
  }
  return Object.keys(found).length > 0 ? found : undefined
}

/** The same config in one shape: an empty `language` and unset fields are absent, as a draft writes them back. */
export function canonicalWorkspaceConfig(config: unknown): unknown {
  if (!isRecord(config)) {
    return config
  }
  // `skills: null` (skipped) and no `skills` read alike: a file without the key is not rewritten to add it.
  const { language, skills, ...restWithoutSkills } = config
  const rest =
    skills === null || skills === undefined ? restWithoutSkills : { ...restWithoutSkills, skills }
  const kept = isRecord(language)
    ? Object.fromEntries(Object.entries(language).filter(([, value]) => value !== undefined))
    : language
  const empty = isRecord(kept) && Object.keys(kept).length === 0
  return JSON.parse(
    JSON.stringify(language === undefined || empty ? rest : { ...rest, language: kept })
  )
}

export function sameWorkspaceConfig(a: unknown, b: unknown): boolean {
  return isDeepEqual(canonicalWorkspaceConfig(a), canonicalWorkspaceConfig(b))
}
