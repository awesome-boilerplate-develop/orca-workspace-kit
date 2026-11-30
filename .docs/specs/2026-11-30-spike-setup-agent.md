# Spike · Setup agent inside Project Setup (Phase 1 · Step 6)

Spike report · 2026-11-30 · Answers the two open points in [Add Workspace + Project Setup §5](2026-11-30-add-workspace-project-setup.md) and "Bước 6" of the [Phase 1 plan](../plans/2026-11-30-phase1-implementation.md). Code refs are against this branch (Orca 1.4.283 base). Throwaway prototype lived in the session scratchpad and is not committed.

## TL;DR

| Question                | Recommendation                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Q1 Where the chat lives | **Neither (a) nor (b): a real agent tab placed in a pane column beside the Project Setup work tab.** Launch with the existing `launchAgentInNewTab` path (native chat for Claude/Codex, terminal TUI for any other agent, local or remote), then move the tab beside Project Setup the way `/btw` side chats already do. Do not embed `NativeChatView` inside the workflow tab in Phase 1.                                                       |
| Q2 Hand-back mechanism  | **Draft file under the root + offline CLI check.** The agent writes `.workspace/setup/setup-plan.json` / `rule-plan.json`, then runs `orca workspace-setup check <file>` which validates with the shared zod schema **without connecting to Orca** and prints field-path errors so the agent fixes them in the same turn. Orca watches/reads the file through the runtime files API, re-validates with the same schema, and shows it for review. |
| Q3 Clickable Q&A        | **Questions travel inside the rule plan** (`questions[]` with options + `recommended`). The Rules step renders them as clickable choices; one **Send answers** button posts the answers as one chat message to the setup session. Native `AskUserQuestion` / Codex `requestUserInput` cards keep working inside the chat but are not relied on.                                                                                                  |
| Q4 Schemas              | `setup-plan` v1 and `rule-plan` v1 in §6; prototype validated outputs from Claude Code and Codex.                                                                                                                                                                                                                                                                                                                                                |

Two findings drive the choice: **(1)** the Codex sandbox blocks the `orca` CLI from reaching Orca (`runtime_access_denied`, reproduced below), so any "agent calls Orca" path costs Codex users an escalation approval (per call, or a session-wide rule); **(2)** a structured chat view is bound to a real `agent-session` tab in ~25 renderer files, so embedding is a large refactor while a side-by-side tab is reuse.

## 1. How Orca runs agents today (evidence)

- **One launch funnel, two surfaces.** `launchAgentInNewTabWithOutcome` routes to native chat (`plan.route === 'structured-native-chat'`, `src/renderer/src/lib/agent-session/launch/new-tab/launch-agent-in-new-tab.ts:116-146`) or to a terminal TUI (`:148-180`), and to the owning remote host when the worktree belongs to one (`:181-200`, `launchAgentInWebHostTab`). If the host declines native chat it falls back to a terminal (`launch-agent-in-new-tab-structured-route.ts:45-60`). It already takes `groupId` for placement.
- **Tab kinds.** `TabContentType` has `'terminal'` and `'agent-session'` (native chat) (`src/shared/workspace-layout/tab-groups/tab-types.ts:18-29`, traits `:49-60`); a native-chat tab stores `agentSessionAgent` and its session id as `entityId` (`:66-92`).
- **Native chat is mounted only per tab.** The single production mount of a structured chat is `StructuredAgentSessionPaneOverlayLayer.tsx:52-96`: it resolves the owner host from the tab, passes `tabId`, `sessionId={tab.entityId}`, and wraps the view in `RetainedPaneHost` + `NativeChatViewTabContext`. The structured view props require `tabId` (`components/native-chat/native-chat-view-types.ts:27-37`). 25 non-test files under `components/native-chat/` read tabs/groups from the store (drafts owner, hand-off, pane header, attention/status bridges, file-link context, side chat…).
- **Side-by-side precedent.** `/btw` side chats are moved beside their source tab with `moveTabToNewPaneColumn` (`components/native-chat/messages/actions/native-chat-side-chat-placement.ts:110`, `components/tab-bar/pane-actions/tab-move-to-pane-column.ts:52`). Store also has `createEmptySplitGroup` / `createUnifiedTabInSplit` (`store/slices/tabs/tabs-slice-contract.ts:67,157`).
- **Agents get the `orca` CLI and an identity.** Native-chat children get `ORCA_AGENT_SESSION_ID`, `ORCA_STRUCTURED_SESSION=1` and a pinned `ORCA_CLI_COMMAND` (`src/main/runtime/agent-session/environment/structured-session-child-env.ts:73-80,97-104`); terminal panes get `ORCA_PANE_KEY`, `ORCA_TAB_ID`, `ORCA_WORKTREE_ID` (`src/main/ipc/pty/host-env/spawn-pane-env.ts:56-66`) and the CLI dir on PATH (`src/shared/shell/launch/orca-cli-shell-path.ts:2`). This worker session itself runs with those variables.
- **Agent → Orca structured card precedent.** `orca bot import plan --file <plan.json>`: the CLI parses the JSON and validates it with the shared zod schema, reporting `path: field: message` (`src/cli/bots/bot-import.ts:29-49,142-150`); the RPC re-validates and appends a card to the caller's chat journal (`src/main/runtime/rpc/methods/bots-import.ts:37-50,67-83`); the card's button sends the member's choice back as a chat message (`components/native-chat/NativeChatImportPlanCard.tsx:96-104`, `NativeChatOfferActions.tsx:66-89`). The skill tells the agent to write the file, run the command, and end its turn (`src/cli/skills/bundled-skill-guides.ts:872`).
- **Codex sandbox vs the CLI.** Native Codex chats run `workspaceWrite` with `networkAccess` false unless configured; Orca adds only the chat scratch folder to writable roots (`src/main/codex/structured/launch/codex-structured-auto-sandbox.ts:44-57`). The CLI turns the blocked socket into `runtime_access_denied` and tells the agent to escalate (`src/cli/runtime/connection/runtime-access-denied.ts:12-27`); the bundled skills repeat that rule.
- **Questions in native chat.** Claude `AskUserQuestion` (`src/main/claude/structured/permissions/claude-structured-inbound-control.ts:30`, `claude-prompt-registry.ts:84-101`) and Codex `item/tool/requestUserInput` (`src/main/codex/structured/prompts/codex-prompt-registry.ts:27`, `journal/codex-structured-journal-prompts.ts:53`) render as `NativeChatQuestionCard` with options and free text; answers are capped at 4 questions per prompt (`src/shared/rpc-contract/structured-agent-session/structured-agent-session-question-params.ts:11-13`). Codex CLI 0.172.0 lists `default_mode_request_user_input` as _under development, false_, so Codex asks such questions only in Plan mode (`interactionMode: 'plan'`, `src/shared/agent-session/options/protocol/agent-session-execution-options.ts:12`).
- **Remote.** SSH hosts run orcad; the runtime files API has `files.read`/`files.watch` scoped to a registered worktree (`src/main/runtime/rpc/methods/files/files.ts:253-261`), so reading a file under the root works the same locally and remotely. Remote CLI control is a per-host setting (`allowRemoteCliControl`, `src/shared/remote-runtime/ssh/ssh-types.ts:60-62`). New RPC methods need a host capability check, as bots do (`src/shared/bot-runtime-capabilities.ts:103`).
- **No Orca-hosted MCP tool server.** Orca manages users' MCP configs per agent (`src/main/mcp-servers/agent-configs/`, `src/main/codex/configuration/toml/config-toml-mcp-servers.ts`); its own agent integration is the CLI plus bundled skills.

## 2. Experiment

Throwaway: a temp multi-repo folder (`api-service` on `main`, `web-app` on `develop` with Playwright, plain `notes/`, an `AGENTS.md` with four rules), a zod schema (§6) and a validator script that mimics `readCardFile` error output. The member message asked to clone a third repo and use `notes` as team docs.

| Run                                          | Agent / mode                            | Result                                                                                                                                                                                                                                                                       |
| -------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup plan → file, JSON Schema in the prompt | Claude Code 2.1.332 `-p`                | Valid first try (4 turns). Correct roles, `clone` entry with URL/branch, `local-folder` team docs, one useful open question.                                                                                                                                                 |
| Setup plan → stdin to validator, loose shape | Claude Code                             | Valid first try; **no file written in the root**.                                                                                                                                                                                                                            |
| Setup plan → file                            | Codex 0.172.0 `exec -s workspace-write` | Valid first try; wrote the draft inside the sandbox without approval.                                                                                                                                                                                                        |
| Setup plan → stdin to validator              | Codex `workspace-write`                 | Valid first try; the validator (a local process) ran fine inside the sandbox.                                                                                                                                                                                                |
| `orca status --json` from inside the agent   | Codex `workspace-write`                 | **Fails**: `runtime_access_denied` — "The Codex sandbox blocked this command from connecting to Orca (EPERM)". The CLI binary runs; only the socket is blocked.                                                                                                              |
| Rule plan + questions → file + validator     | Claude Code                             | Valid on the first check. Safety rule kept in `AGENTS.md`, three rule files with sensible `when` lines, the new chat rule placed, **3 questions** with a recommended option each. It read the validator's source before writing, so the first-try pass partly reflects that. |
| Rule plan + questions → file + validator     | Codex                                   | Valid on the first check from the loose shape alone. **Asked no questions** and sent the Vietnamese-PR rule to `merge-into-skill` without asking. The schema can't force good judgement; the member's review table is still the gate.                                        |

Takeaways: both agents follow a schema reliably when given it, and a cheap local check closes the loop when they don't. Anything that must _reach Orca_ from the agent is blocked for Codex by default. Agents differ in how readily they ask questions, so the prompt should require questions for every `merge-into-skill` / `doc-link` decision and for every rule typed in chat whose scope is unclear.

## 3. Q1 · Where the conversation lives

| Option                                                  | Cost                                                                                                                                                                                                                                                                                                                               | Member experience                                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| (a) Embed native chat inside the Project Setup tab      | New mount site without a tab record: `NativeChatViewTabContext`, `NativeChatPaneLifetime`, host-outage and composer owners, retained-pane overlay; ~25 files assume a real tab. Terminal agents (non Claude/Codex) need a second embedding (xterm pane). Remote and restart paths re-derived. High risk of drifting from upstream. | Best: one surface, as the HTML prototype draws it.                                                            |
| (b) Separate agent tab, switch away and back            | Reuse only.                                                                                                                                                                                                                                                                                                                        | Worst: plan review and chat never visible together; "go back" must be taught.                                 |
| **(c) Agent tab in a pane column beside Project Setup** | Reuse: `launchAgentInNewTab` with the workspace root, then `moveTabToNewPaneColumn` as `/btw` does. Works for every agent surface (native chat, terminal), local and remote, and the session is a normal session (resumable, listed in Sessions as type Setup in Phase 2).                                                         | Close to (a): steps on the left, chat on the right, member can resize, close or move it. Restart restores it. |

**Recommend (c).** Project Setup records `{ sessionTabId, agent }` in its per-workspace draft so it can re-focus or relaunch the chat ("Open chat", "Change AI" relaunches with the new agent). Keep (a) as a later polish if the product needs it.

Spec impact: §3.2 and §3.5 describe a chat box _inside_ the step. With (c) the step shows chat status and the primary action (**Review plan →** when a plan arrives); typing happens in the chat column. Enter/Shift+Enter come from the native composer. D17 holds: navigating away pauses Project Setup; the chat tab stays as a normal tab.

## 4. Q2 · How the plan gets back to Orca

| Mechanism                                    | Claude Code       | Codex (default sandbox)                             | Terminal agents  | Remote host                                                    | Validation feedback to the agent             | Writes before Apply                 |
| -------------------------------------------- | ----------------- | --------------------------------------------------- | ---------------- | -------------------------------------------------------------- | -------------------------------------------- | ----------------------------------- |
| (i) Draft file under root, Orca watches      | Works             | Works, no approval                                  | Works            | Works through `files.watch`/`files.read`                       | Only if Orca posts errors back into the chat | Yes, agent writes under root        |
| (ii) `orca …` CLI pushes JSON to Orca (RPC)  | Works             | **Blocked**; needs an escalation approval each call | Works            | Needs the new RPC on the host's orcad (capability gate)        | Immediate, in the tool output                | No                                  |
| (iii) Parse chat output                      | Journal text only | Journal text only                                   | ANSI scrape      | Journal only                                                   | None                                         | No                                  |
| (iv) Orca MCP tool                           | New infra         | New infra + Codex MCP approval prompts              | Per-agent config | Install per host                                               | Immediate                                    | No                                  |
| **(i)+check: file + offline `orca … check`** | Works             | **Works**: CLI runs in the sandbox, no socket       | Works            | Works (file under root; CLI on host only needed for the check) | Immediate, in the tool output                | Yes, only under `.workspace/setup/` |

**Recommend (i)+check.** Flow:

1. Orca launches the setup session at the root with a prompt that contains the scan result, the target path and the check command, e.g. `Write the plan to .workspace/setup/setup-plan.json, then run "$ORCA_CLI_COMMAND" workspace-setup check .workspace/setup/setup-plan.json and fix what it reports. Then end your turn.`
2. `orca workspace-setup check <file>` reads the file, parses JSON, validates with the shared schema and prints `file: repos.2.url: clone needs url` (same format as `readCardFile`). It never connects to the runtime, so it works in the Codex sandbox and on hosts with remote CLI control off.
3. Orca reads the file when it changes (`files.watch`) and when the session's turn ends, re-validates (the agent may skip the check), and shows **Plan ready · Review plan →** on Start, or the decision table on Rules. Invalid file → the step shows the errors and **Ask … to fix** sends them into the chat.
4. Apply consumes the plan into `instructions.md`/clones and deletes `.workspace/setup/`. Cancel deletes it too; Finish later keeps it (it is the saved progress).

Reliability notes: the schema lives in `src/shared/workspace-kit/` and is used by CLI, main and renderer, so the three never disagree; `schemaVersion` + `kind` let Orca refuse a plan from another version with a clear message; Orca never executes anything from the plan until the member approves (D7), and paths are re-checked under the root at Apply.

What the member sees: the chat in the right column, the agent's own tool call (`workspace-setup check … OK`) in the transcript, and on the left the step switching to **Plan ready**. No new card type is needed in Phase 1. A chat card (bot-import style) can be added later for structured sessions.

Why not (ii) as primary: Codex users would get an approval prompt on every send, the CLI needs a new RPC on every remote orcad, and terminal-to-runtime identity must be mapped to "the setup session of this workspace". It stays a good fit for later hand-offs that must not touch the disk.

## 5. Q3 · Clickable Q&A in Rules

- The agent puts at most 4 questions in `rule-plan.json` (`questions[]`, 2–4 options, one `recommended`, `allowOther`), matching the cap of native chat questions.
- The Rules step renders each question as a `ToggleGroup` of options with the recommended one marked, plus an optional free-text field. **Send answers** posts one message to the setup session, e.g. `Answers: q-pr-language = vietnamese; q-e2e = rule-file (other: "only for web-app")`. Structured chats get it through the normal send path; terminal agents through the existing terminal send. The agent rewrites `rule-plan.json`; Orca re-reads it and the table updates.
- Free-text rules typed in the Rules step go the same way ("New rule: …").
- Native `AskUserQuestion` (Claude) and Plan-mode `requestUserInput` (Codex) still appear as cards in the chat if the agent uses them; the prompt asks the agent to prefer `questions[]` so answers stay next to the decision table and work for every agent.

## 6. Draft schemas (prototype, zod 4)

Paths are relative, `/`-separated, never `..` or absolute. Ids are `[a-z0-9-]{1,40}`. Strings are trimmed and capped.

```ts
const Role = z.enum(['implementation', 'runtime-verification', 'automation', 'reference']) // from instructions.md roles

export const SetupPlan = z
  .object({
    schemaVersion: z.literal(1),
    kind: z.literal('setup-plan'),
    repos: z
      .array(
        z
          .object({
            path: RelPath, // where it lives / will be cloned
            source: z.enum(['existing', 'clone']),
            url: z.string().url().optional(), // required when source = clone
            branch: line(200).optional(),
            roles: z.array(Role).min(1),
            why: line(240)
          })
          .strict()
      )
      .max(50),
    teamDocs: z
      .object({
        source: z.enum(['workspace-repo', 'clone', 'local-folder']),
        repo: RelPath.optional(),
        url: z.string().url().optional(),
        branch: line(200).optional(),
        path: z.string().max(260).optional(),
        why: line(240)
      })
      .strict()
      .nullable(),
    openQuestions: z.array(line(240)).max(10).default([])
  })
  .strict()

export const RulePlan = z
  .object({
    schemaVersion: z.literal(1),
    kind: z.literal('rule-plan'),
    items: z
      .array(
        z
          .object({
            id: Id,
            text: line(400),
            origin: z.enum(['agents-md', 'chat', 'suggested']),
            sourceLine: z.number().int().positive().optional(), // line in AGENTS.md
            decision: z.enum([
              'keep-in-agents-md',
              'always',
              'rule-file',
              'doc-link',
              'merge-into-skill'
            ]),
            ruleFile: z
              .string()
              .regex(/^\.workspace\/rules\/[a-z0-9-]+\.md$/)
              .optional(), // required for rule-file
            when: line(200).optional(), // required for rule-file
            why: line(240)
          })
          .strict()
      )
      .max(100),
    questions: z
      .array(
        z
          .object({
            id: Id,
            text: line(240),
            options: z
              .array(
                z.object({ id: Id, label: line(80), recommended: z.boolean().optional() }).strict()
              )
              .min(2)
              .max(4),
            allowOther: z.boolean().default(true)
          })
          .strict()
      )
      .max(4)
      .default([])
  })
  .strict()
```

`always` is the single-repo equivalent of `keep-in-agents-md` (§3.5 item 3). The roles enum should come from the workspace's configured role set when that becomes configurable. Orca can hand the agent the JSON Schema generated by `z.toJSONSchema` (≈2.3 KB each), which is what the prototype used.

## 7. Risks

1. **Writing before Apply.** D5/P1 say nothing is written before Apply. The agent's drafts under `.workspace/setup/` break that literally. Mitigation: Orca deletes the folder on Cancel and Apply; only Finish later keeps it. In a single-repo workspace `.workspace/` shows as untracked in `git status` until Apply adds `.git/info/exclude`. Needs a spec decision (open question 2).
2. **Codex escalation.** Any future feature that has the agent call Orca's runtime inherits the approval prompt. The offline `check` sidesteps it; don't add runtime calls to the setup prompt.
3. **Agent forgets the file or the check.** Orca re-validates on turn end and offers **Ask … to fix**; the prompt template is versioned with the schema.
4. **Untrusted content.** `AGENTS.md`, READMEs and remotes can steer the plan. Orca shows every clone URL and path for approval, accepts only `https`/`ssh` URLs, re-checks paths under the root, and never runs commands from the plan.
5. **Windows sandbox.** The bundled skills note that a sandboxed Windows shell may fail to read Orca's install; the check would then fail. The Orca-side validation still catches bad drafts. Not tested here (macOS only).
6. **Remote.** Not exercised live. The file path relies on the existing runtime files API; the check relies on the CLI being on the host's PATH inside agent sessions. `structured-session-child-env.ts:84-110` sets it only where an app environment exists; whether orcad on an SSH host provides it was not verified.

## 8. Work this implies for the step-6 plan

1. `src/shared/workspace-kit/setup-plan-schema.ts` and `rule-plan-schema.ts` (zod; generated JSON Schema for the prompt). Commit one test for the path-under-root refinement (security boundary).
2. CLI `orca workspace-setup check <file>` (spec in `src/cli/specs/`, handler reusing a JSON-card reader extracted from `bot-import.ts:29-49` instead of a parallel one). No runtime connection.
3. Setup-session launcher in the renderer: `launchAgentInNewTab` at the root with the chosen agent and the prompt template, then `moveTabToNewPaneColumn` beside the Project Setup tab; store the session tab in the Project Setup draft; Change AI relaunches.
4. Draft watcher: `files.watch` on `.workspace/setup/` + read on turn end (structured status / terminal agent status), parse with the shared schemas, expose `{ plan, errors }` to Start and Rules.
5. Start step: chat status, **Plan ready · Review plan →**, merge plan rows into Repositories with label **From chat**.
6. Rules step: Organize sends the rules prompt to the same session; table from `items`, clickable `questions`, free-text rule input, **Send answers**.
7. Apply/Cancel cleanup of `.workspace/setup/`.
8. Validation: CDP screenshots with Claude and Codex locally (`ORCA_BACKGROUND_LAUNCH=1`), one SSH host if one is available.

## 9. Open questions for the user

1. Accept (c), the chat as a real agent tab beside Project Setup, instead of a chat box drawn inside the Start and Rules steps? This changes the wording of spec §3.2 and §3.5.
2. Accept agent drafts under `.workspace/setup/` before Apply (deleted on Cancel and Apply), as an exception to D5/P1? For single-repo workspaces `.workspace/` is untracked in `git status` until Apply. If not, the alternative is the per-chat scratch folder (Codex-writable, but native chat only and harder to read on remote hosts).
3. Phase 1 agents: Claude and Codex through native chat, others through a terminal tab with the same file contract — is that enough, or must non-native agents be hidden from Choose AI for setup?
4. Q&A answers go back as one chat message per **Send answers** (one agent turn per batch). Is that acceptable, or should each click send immediately?
