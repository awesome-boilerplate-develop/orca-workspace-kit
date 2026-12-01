import { describe, expect, it } from 'vitest'
import { claudeSettingsHoldOwnedHooks } from '../../../shared/agent-hook-listener/providers/claude/claude-hook-plugin'
import { wrapWindowsDirectCmdHookCommand } from '../../agent-hooks/installation/commands/windows-direct-cmd-hook-command'
import { getRemoteManagedEventCommand, getWindowsManagedLifecycleHook } from './hook-settings'

// The pane's claude shell function applies this rule to settings.json so it never loads this product's hooks twice.
const detects = (command: string): boolean =>
  claudeSettingsHoldOwnedHooks(
    JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command }] }] } }, null, 2)
  )

describe('claudeSettingsHoldOwnedHooks', () => {
  it('recognizes every command form Orca writes for Claude', () => {
    const posix = '/home/u/.aurox/aurox-hooks/claude-hook.sh'
    const nativeExe = 'C:\\Users\\u\\.aurox\\aurox-hooks\\orca-agent-hook.exe'
    const encoded = getWindowsManagedLifecycleHook(
      'C:\\Users\\Zoë & Co\\.aurox\\aurox-hooks\\claude-hook.cmd'
    ).command

    expect(encoded).toMatch(/^\S+powershell\.exe -NoProfile -EncodedCommand \S+$/)
    expect(detects(encoded)).toBe(true)
    expect(detects(getRemoteManagedEventCommand('Stop', posix))).toBe(true)
    expect(detects(getRemoteManagedEventCommand('PostCompact', posix))).toBe(true)
    expect(
      detects(
        getWindowsManagedLifecycleHook('C:\\Users\\u\\.aurox\\aurox-hooks\\claude-hook.cmd').command
      )
    ).toBe(true)
    expect(detects(`${wrapWindowsDirectCmdHookCommand(nativeExe)} claude`)).toBe(true)
    expect(detects(nativeExe)).toBe(true)
    expect(detects('C:\\Users\\u\\.aurox\\aurox-hooks\\claude-hook.cmd')).toBe(true)
  })

  it('counts entries an earlier build of this product wrote', () => {
    expect(detects('/home/u/.orca-workspace-kit/orca-wk-hooks/claude-hook.sh')).toBe(true)
    expect(
      detects(
        getWindowsManagedLifecycleHook(
          'C:\\Users\\u\\.orca-workspace-kit\\orca-wk-hooks\\claude-hook.cmd'
        ).command
      )
    ).toBe(true)
  })

  it("never counts upstream Orca's hooks, whose encoded form shares the same lead", () => {
    expect(detects('/home/u/.orca/agent-hooks/claude-hook.sh')).toBe(false)
    expect(detects('C:\\Users\\u\\.orca\\agent-hooks\\orca-agent-hook.exe')).toBe(false)
    expect(
      detects(
        getWindowsManagedLifecycleHook('C:\\Users\\u\\.orca\\agent-hooks\\claude-hook.cmd').command
      )
    ).toBe(false)
  })

  it("leaves a user's own hooks alone", () => {
    expect(detects('/usr/local/bin/notify.sh --stop')).toBe(false)
    expect(detects('powershell.exe -NoProfile -EncodedCommand SQBuAHYAbwBrAGUA')).toBe(false)
  })
})
