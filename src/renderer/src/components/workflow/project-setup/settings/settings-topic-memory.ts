import { useSyncExternalStore } from 'react'
import type { SettingsTopic } from './settings-topic-tabs'

const DEFAULT_TOPIC: SettingsTopic = 'agent'
const openTopics = new Map<string, SettingsTopic>()
const listeners = new Set<() => void>()

/** Which topic each workspace's settings page has open; kept while the app runs, so leaving and coming back lands there. */
export function openSettingsTopic(workspaceKey: string, topic: SettingsTopic): void {
  if ((openTopics.get(workspaceKey) ?? DEFAULT_TOPIC) === topic) {
    return
  }
  openTopics.set(workspaceKey, topic)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useOpenSettingsTopic(workspaceKey: string): SettingsTopic {
  return useSyncExternalStore(subscribe, () => openTopics.get(workspaceKey) ?? DEFAULT_TOPIC)
}
