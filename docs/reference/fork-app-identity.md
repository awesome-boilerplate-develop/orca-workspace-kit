# Fork app identity

"Aurox" (formerly "Orca Workspace Kit") installs and runs beside upstream Orca on macOS. Every name it owns comes from
[`fork-product-identity.ts`](../../src/shared/app-lifecycle/identity/fork-product-identity.ts) (no
imports, so build config, renderer and dev launchers read it) and the paths derived from it in
[`fork-profile-paths.ts`](../../src/shared/app-lifecycle/identity/fork-profile-paths.ts). HTML titles
take the name through `config/build-plugins/product-name-html.ts`. Shell templates spell the hook
folder (`aurox-hooks`), the renamed hook variables (`ORCA_WK_AGENT_HOOK_*`) and plugin file names
(`aurox-*`) literally: a rename also greps those.

| Value                     | Fork                                                                              | Upstream                                                                     |
| ------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Product / bundle id       | `Aurox` / `dev.aurox.ade`                                                         | `Orca` / `com.stablyai.orca`                                                 |
| userData                  | `<appData>/Aurox`; dev `orca-dev-aurox[-wt]`                                      | `orca`, `orca-dev[-wt]`                                                      |
| Local home state          | `~/.aurox`                                                                        | `~/.orca`                                                                    |
| Agent hook scripts        | `~/.aurox/aurox-hooks`                                                            | `~/.orca/agent-hooks`                                                        |
| Hook endpoint variables   | `ORCA_WK_AGENT_HOOK_{ENDPOINT,PORT,TOKEN,ROOT}`                                   | `ORCA_AGENT_HOOK_*`                                                          |
| Product marker (children) | `ORCA_PRODUCT_ID=dev.aurox.ade`; runtime metadata `productId`                     | none                                                                         |
| Remote hosts              | `~/.aurox-remote`, `~/.aurox`, `~/.aurox-<key>`, `~/.aurox-relay`, `~/.aurox-wsl` | `~/.orca-remote`, `~/.orca`, `~/.orca-<key>`, `~/.orca-relay`, `~/.orca-wsl` |
| URL scheme                | `aurox://` (mapped to `orca:` for routing)                                        | `orca://`                                                                    |
| PATH command              | `aurox`, dev `aurox-dev`                                                          | `orca`, `orca-dev`, `orca-ide`                                               |
| Updates                   | off; `publish: null`                                                              | GitHub `stablyai/orca*`                                                      |
| Platforms                 | macOS; Windows/Linux packaging and CLI registration refuse                        | all                                                                          |

## Rename from "Orca Workspace Kit": no profile migration

The rename to Aurox moves nothing: an "Orca Workspace Kit" userData folder, `~/.orca-workspace-kit` and its
`orca-wk-hooks` are not read or copied. Nobody used that build, and its data was reset. The only thing kept is
recognition of the old names (`FORK_LEGACY_IDENTITY`), so hook entries that build wrote count as this product's own:
cleanup and uninstall remove them, and the Claude status plugin is not added on top of them.

## Rule: never mutate user-global state upstream also uses

User-wide agent config (`~/.claude`, `~/.codex`, `~/.config/opencode`, every other agent's home folder,
on this machine and on SSH hosts) and global skill folders belong to upstream Orca as much as to the
user. The fork never writes them. It injects what it needs per launch, or does without and says so.

- Backstop: app and CLI startup install a write guard
  ([`shared-agent-config-guard.ts`](../../src/main/agent-hooks/installation/configuration/shared-agent-config-guard.ts)).
  Hidden folders and `Library` under the home folder are refused to the hook/settings JSON writers, the
  TOML writer, managed-script writes, Claude folder-trust writes and the native skill filesystems,
  except inside the fork's userData and `~/.aurox`. Removers that match only fork-owned
  entries (left by an earlier fork build) run in an explicit removal scope: that is the one shared edit.
- Remote hosts: SSH hook installation is off.

## Agent status, agent by agent

| Agent                                                                                                                                                      | In the fork                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code                                                                                                                                                | Per launch. The pane's `claude` shell function adds the fork's hook plugin (`<userData>/claude-hook-plugin/aurox-status-hooks`) to `CLAUDE_CODE_PLUGIN_DIRS`, for `~/.claude` too. Fork-managed account homes (in userData) keep their own settings. The `statusLine` slot is never claimed.    |
| OpenCode / OpenCode 2                                                                                                                                      | Per launch. `OPENCODE_CONFIG_DIR` (additive to `~/.config/opencode`) points at a fork-owned folder holding the plugin; an explicit user config dir gets a fork-owned overlay as before.                                                                                                         |
| Pi / OMP, MiMo Code                                                                                                                                        | Per launch, through their existing fork-owned overlay folders.                                                                                                                                                                                                                                  |
| Codex                                                                                                                                                      | Only in fork-managed Codex account homes (userData). On the user's own `~/.codex` there is no status: Codex reads hooks only from `CODEX_HOME`'s `hooks.json` with trust persisted in its `config.toml`; a session `-c` layer would still need that trust or `--dangerously-bypass-hook-trust`. |
| Cursor, Copilot, Droid, Grok, Kiro, Kimi, Devin, Hermes, Amp, Antigravity, jcode, Muse, Z Code, dsh, Command Code, Qoder, Qwen Code, CodeBuddy, OpenClaude | No status: each reads hooks only from its user-wide config. Settings show them skipped (`shared_agent_config`).                                                                                                                                                                                 |

Also off for the same reason: Claude theme sync (`themes/orca.json`, `custom:orca`; the setting is hidden),
the Claude agent-view key binding in `~/.claude`, Codex workspace pre-trust in `~/.codex/config.toml` and
Claude folder trust in `~/.claude.json` (the agent asks itself), and `aurox skills install/update/remove`
into global skill folders (refused at the destination write; workspace and bot-home installs still work).

Hook transport stays fork-only: scripts live in `~/.aurox/aurox-hooks`, fork panes export
only `ORCA_WK_AGENT_HOOK_*`, and the fork's matchers claim only `…/aurox-hooks/<script>`. Command Code
token recovery scans only fork profiles.

## CLI and dev launchers

The fork CLI keeps inherited session state (profile, terminal handle, CLI handoff, launch overrides,
`ORCA_ENVIRONMENT`, `ORCA_PAIRING_CODE`, `ORCA_REMOTE_PAIRING`) only with a positive claim:
`ORCA_PRODUCT_ID` from the fork desktop, or a profile whose live runtime metadata carries the fork's
`productId`. It refuses upstream runtime metadata outright, and a packaged CLI launches its own bundle.
The desktop refuses an upstream profile (default, dev, per-worktree, or a folder an upstream runtime
owns) and drops inherited launch overrides.

Dev launchers (`orca-dev.mjs`, `run-electron-vite-dev.mjs`, `dev-instance-isolation.mjs`,
`dev-cli-terminal-wrapper.mjs`) check the profile before any write
([`dev-profile-ownership.mjs`](../../config/scripts/development/instance-isolation/dev-profile-ownership.mjs)):
upstream roots (`orca`, `Orca`, `orca-dev`, `orca-dev-wt/*`, symlinks resolved) are refused; the fork's
`orca-dev-aurox[-wt]` roots are fine; a custom `ORCA_DEV_USER_DATA_PATH` must be new/empty or carry the fork's
`aurox-profile.json` marker, which the first claim writes.

## Serve

`aurox serve service install` refuses (nothing, an explicit `--command` included, is persisted); run
`aurox serve` yourself. Status/uninstall use the fork's own label, the systemd unit name
`aurox-serve` and `~/Library/Logs/Aurox`.

## Still shared with upstream, and why it is safe

- Hook entries an earlier fork build left in agent configs: the fork's removers delete only entries
  matching `…/aurox-hooks/`, and only when the user turns agent status off or uninstalls. Until then
  they call fork scripts that exit outside fork panes, and the Claude plugin is skipped where they exist
  so status is not posted twice.
- Bundled and global skills installed by upstream: the fork reads them only.
- Agents' own session/history files (`~/.claude/projects`, `~/.codex/sessions`, …): the agents write
  them; the fork reads them.
- `orca://` share/pairing links and explicit pairing to upstream runtimes: user-driven protocol data.
- Per-project files (`<project>/.orca/`, `<project>/.claude/…`, MCP agent files) when both apps open
  the same folder: project state, not user-global.

## Known limitations

- Agent status only for Claude, OpenCode, Pi/OMP, MiMo Code and fork-managed Codex homes (table above);
  none on SSH hosts.
- No Claude theme sync, no agent pre-trust of workspaces in the user's own Claude/Codex config, no
  global skill install/update/remove, no `serve service install`.
- macOS only: `build:win*` / `build:linux` and electron-builder refuse; Windows/Linux CLI registration
  reports unsupported; NSIS hooks, Linux packaging scripts, the Windows daemon relocation root and the
  Windows native hook executable still carry upstream names and are not shipped.
- Connector sign-in needs a local loopback port; without one the fork fails instead of using the
  cloud's `orca://` fallback.
- Most UI copy still says "Orca"; tray, notifications, window titles and the titlebar use the fork name.
