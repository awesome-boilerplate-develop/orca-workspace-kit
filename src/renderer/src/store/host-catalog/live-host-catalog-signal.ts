// Which hosts' repo and project-group catalogs have applied a live answer this session (not saved or cached rows).

export type LiveHostCatalogKind = 'repos' | 'project-groups'

const applied: Record<LiveHostCatalogKind, Set<string>> = {
  repos: new Set(),
  'project-groups': new Set()
}
const listeners = new Set<() => void>()

/** Called after a fetch's live result was merged for `catalogHostId` (`local`, or `runtime:<id>`). */
export function noteLiveHostCatalogApplied(kind: LiveHostCatalogKind, catalogHostId: string): void {
  applied[kind].add(catalogHostId)
  for (const listener of listeners) {
    listener()
  }
}

export function hasLiveHostCatalogApplied(
  kind: LiveHostCatalogKind,
  catalogHostId: string
): boolean {
  return applied[kind].has(catalogHostId)
}

export function subscribeLiveHostCatalogApplied(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
