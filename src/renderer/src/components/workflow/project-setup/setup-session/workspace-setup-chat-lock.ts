// One setup-chat lifecycle step at a time per workspace (start, Change AI, Cancel, after Apply), so a Cancel that
// arrives during the first launch waits for it and then disposes what it started.
const chains = new Map<string, Promise<unknown>>()

export function runSetupChatExclusive<T>(workspaceKey: string, step: () => Promise<T>): Promise<T> {
  const next = (chains.get(workspaceKey) ?? Promise.resolve()).then(step, step)
  const settled = next.then(
    () => undefined,
    () => undefined
  )
  chains.set(workspaceKey, settled)
  void settled.then(() => {
    if (chains.get(workspaceKey) === settled) {
      chains.delete(workspaceKey)
    }
  })
  return next
}
