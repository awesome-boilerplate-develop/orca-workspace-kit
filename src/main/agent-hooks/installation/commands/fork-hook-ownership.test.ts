import { homedir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getSharedManagedScriptPath } from '../scripts/managed-hook-script-path'
import { createManagedCommandMatcher } from './managed-hook-command-matching'

// Ownership decides what install, refresh, opt-out and uninstall rewrite or delete in agent configs
// the user shares with upstream Orca; claiming upstream's entries would silently break its hooks.
describe('this product owns only its own hook registrations', () => {
  const ownsClaudeHook = createManagedCommandMatcher('claude-hook.sh')

  it('never claims upstream Orca’s registration', () => {
    expect(ownsClaudeHook(`/bin/sh "${homedir()}/.orca/agent-hooks/claude-hook.sh"`)).toBe(false)
    expect(ownsClaudeHook('/bin/sh "/home/u/.orca/agent-hooks/claude-hook.sh"')).toBe(false)
  })

  it('claims the script it installs, outside upstream’s agent-hooks folder', () => {
    const script = getSharedManagedScriptPath('claude-hook.sh')
    expect(script).toBe(join(homedir(), '.orca-workspace-kit', 'orca-wk-hooks', 'claude-hook.sh'))
    expect(ownsClaudeHook(`/bin/sh "${script}"`)).toBe(true)
  })
})
