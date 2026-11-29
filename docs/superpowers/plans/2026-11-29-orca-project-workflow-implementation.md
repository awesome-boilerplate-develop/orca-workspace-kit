# Orca Project Workflow Implementation Plan

> **For agentic workers:** Execute this plan task by task with superpowers:executing-plans. Steps use Markdown checkboxes. Use the Orca fork's own instructions and user-approved execution method.

**Goal** · Build the desktop workflow from an Azure DevOps or Jira story to an approved local plan, agent execution by repository, and a verifiable handoff.

**Architecture** · Add project workflow state to Orca's existing folder-workspace model. Use Orca's task-source surfaces, launcher, worktree catalog and editor. Keep planning and task state in app persistence, and export member-readable files to the workspace's .project-docs directory.

**Tech stack** · TypeScript, Electron main/preload, React renderer, upstream profile persistence, pnpm and Playwright Electron.

**Spec** · [Orca Project Workflow design](../specs/2026-11-29-orca-project-workflow-design.md). **Upstream baseline** · [a203f84f97bc373ac6b0187237204c0549d94331](https://github.com/stablyai/orca/tree/a203f84f97bc373ac6b0187237204c0549d94331).

## Global constraints

- Desktop local MVP. Azure DevOps Services and Jira Cloud are read-only in this workflow. One active work source per project. Keep existing Orca behavior with the fork feature toggle off and on unsupported hosts.
- English application chrome. Preserve the language of external ticket content, notes, docs and agent chat.
- Treat upstream folder workspace identity, repo identity and host ownership as authoritative. A worktree, launch or file open must resolve through Orca, including when a folder has no Git or sits above several repos.
- Keep member approval between Analysis and Draft, and between Draft and local execution. Opening a session or ending its process does not complete a task.
- Create .project-docs/ under each workspace. Preserve existing files. Do not initialize Git, stage, push or replace project files automatically. Reference repositories are optional and distinct from the docs output directory.
- Keep credentials in existing host/provider credential mechanisms. Use approved access for any external integration or shared test data. No publish or external mutation is required for MVP.
- Follow upstream AGENTS.md and the styleguide at the actual checkout. Use existing tokens and UI primitives. Run targeted real domain tests during iteration. Use golden journeys, fixture screenshots and Electron/CDP for UI behavior. End each phase with the upstream changed-check gate. [Upstream AGENTS.md](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/AGENTS.md) · [Styleguide](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/docs/STYLEGUIDE.md)

## Review focus

| Failure mode to lock down                                                                                                                          | Owning task |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Two project tabs point at folders with the same leaf name. A launch must retain the correct folder ID and host.                                    | A1          |
| A cached handoff opens during sign-in failure. The connection status and current provider stay accurate.                                           | B1          |
| The story revision changes during drafting or Approve is retried after restart. One intent creates one plan and task set.                          | C3          |
| Orca creates a worktree or tab before the app receives the launch response. Resume must find the existing checkout/session without duplicating it. | D2          |
| Code changes after passing tests, or a member edits NOW.md while an export is pending. Review and docs must detect their own conflicts.            | D3 and E1   |

## Code placement and phase boundaries

Existing paths below are verified at the pinned baseline. The three project-workflow directories and named modules under them are proposed additions. Follow local ownership conventions if the fork has reorganized those layers.

| Area              | New ownership                                                                                                                                         | Existing seams                                                                                                                                                                                                                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared domain     | **src/shared/project/workflow/** · project identity, source contract, story/plan schemas, readiness, launch/result contracts                          | **src/shared/folder-workspaces/folder-workspace-types.ts**, **src/shared/project/groups/project-group-types.ts**                                                                                                                                                                                                                                               |
| Main              | **src/main/project-workflow/** · persistence, provider coordination, analysis/draft intake, approval, launch reconciliation, evidence and docs export | **src/main/ipc/repos/folder-workspace-handlers.ts**, **src/main/project-groups/nested-repo-discovery.ts**, **src/main/persistence/profile-state/database/profile-state-database.ts**, **src/main/ipc/filesystem/mutations/filesystem-write-handlers.ts**                                                                                                       |
| Provider adapters | **src/main/project-workflow/sources/** · normalize Azure and Jira into work item snapshots                                                            | **src/main/azure-devops/azure-devops-api-request.ts**, **src/main/jira/jira-issue-read.ts**, **src/main/jira/jira-issue-search.ts**, **src/preload/api/work-items/jira-bridge.ts**                                                                                                                                                                             |
| Bridge            | **src/preload/api/project-workflow-bridge.ts** · typed operations over existing IPC registration and ownership checks                                 | Follow the existing typed preload API registration pattern. Keep heavy integration code in main.                                                                                                                                                                                                                                                               |
| Renderer          | **src/renderer/src/components/project-workflow/** · Project Tabs, Setup, Story Plan, Local Board, Sessions links, Project Docs and Handoff            | **src/renderer/src/app-shell/chrome/TitlebarMainStrip.tsx**, **src/renderer/src/app-shell/chrome/AppShellLeftColumn.tsx**, **src/renderer/src/components/task-page/TaskPage.tsx**, **src/renderer/src/components/tab-bar/create-menu/use-tab-bar-create-menu-controller.ts**, **src/renderer/src/lib/agent-session/launch/new-tab/launch-agent-in-new-tab.ts** |
| QA                | Domain invariant tests next to the implementation. **tests/e2e/golden-journeys/golden-project-workflow.spec.ts** for the end-to-end path.             | Existing worktree create/switch, agent launch and editor open/save golden journeys.                                                                                                                                                                                                                                                                            |

## Phase 0 · Fork and baseline

### Task 0.1 · Create a clean checkout

- [ ] Fork [stablyai/orca](https://github.com/stablyai/orca) under your GitHub account or organization. Keep the license. Clone your fork beside A1H or in a different development directory so the A1H knowledge repo stays local-only.
- [ ] Set the fork as **origin** and the public repo as **upstream**. Fetch before picking a base. Start the first branch from the verified commit below. If you use a newer upstream commit, review every existing seam in the mapping and record the new SHA before coding.

```sh
ORCA_FORK_OWNER="your-github-login"
git clone "git@github.com:${ORCA_FORK_OWNER}/orca.git" orca-project-workflow
cd orca-project-workflow
git remote add upstream https://github.com/stablyai/orca.git
git fetch upstream main
git cat-file -e a203f84f97bc373ac6b0187237204c0549d94331^{commit}
git switch -c feat/project-workflow-shell a203f84f97bc373ac6b0187237204c0549d94331
git remote -v
git status --short --branch
```

- [ ] Read the fork's AGENTS.md, package.json, contributing guide and styleguide. Use the Node and pnpm versions declared there. The inspected baseline declares Node 24 and pnpm 12.18.0.
- [ ] Run **pnpm install --frozen-lockfile**.
- [ ] Keep the spec and plan available to the fork's agent via their local paths or an approved copy. Product commits and PRs go to the Orca fork. The A1H root repository remains local.

### Task 0.2 · Prove the upstream behavior first

- [ ] Create an isolated dev profile and two disposable project folders. Give one folder two small Git repos and make the other a plain folder. Use fixture data for the initial Jira/Azure work items. Leave the installed app profile out of this check.
- [ ] Launch the dev fork. Use the fixed fresh-profile directory for restart tests, choosing a new temporary path once. Reuse the same profile path for each restart check and use a fresh path for clean onboarding.

```sh
ORCA_WORKFLOW_PROFILE="$(mktemp -d)"
ORCA_FRESH_PROFILE_DIR="$ORCA_WORKFLOW_PROFILE" ORCA_BACKGROUND_LAUNCH=1 pnpm dev:fresh
```

- [ ] In the dev instance, record upstream behavior for adding a folder, finding nested repos, switching worktree, opening a Claude/Codex tab or stub, and opening a Markdown file. Note the app profile path and upstream SHA with the baseline evidence.
- [ ] Identify the current test/CI gates in the checkout and establish whether any failure is present before changes. Fix environment prerequisites in the dev checkout or record a reproducible upstream failure before touching feature code.

**Exit** · Dev fork launches with an isolated profile. Folder workspace, worktree, tab launch and editor flows can be checked without customer data. No upstream defect is misattributed to the fork.

## Phase A · Project Shell and default docs

### Task A1 · Register per-project identity and restore context

**Files** · Create **src/shared/project/workflow/project-workspace.ts** and **src/main/project-workflow/project-workspace-store.ts**. Extend the existing folder workspace importer/bridge and add **src/preload/api/project-workflow-bridge.ts**.

**Contract** · **ProjectWorkspaceRef** contains the Orca folder workspace ID and host identity. **ensureProject(ref)** returns the same project ID for the same registered folder owner. **activateProject(projectId)** resolves its last valid Orca tab/workspace and updates app-shell selection.

- [ ] Add a persistence invariant that registering the same folder twice produces one project. Two folder owners with the same leaf directory name must produce separate records and restore only their own tabs.
- [ ] Resolve the folder through Orca's catalog and use existing nested-repo discovery. Attach an existing catalog entry if present. Plain folders are supported. Keep folder registration independent from provider connectivity.
- [ ] Persist project selection and the last native tab reference per project. If that tab was closed or its checkout is missing, fall back to Overview and provide the native missing-workspace recovery route.
- [ ] Test reload and restart with two independent projects and verify the toggle-off native path.

### Task A2 · Build the app shell, setup and work-tab menu

**Files** · Add **ProjectTabs.tsx** and **ProjectSetup.tsx** under the renderer feature directory. Integrate with **TitlebarMainStrip.tsx**, **AppShellLeftColumn.tsx** and the upstream new-tab menu controller. Keep actual checkout resolution on Orca APIs.

- [ ] Mount the top project-tab row and native **+ Add Workspace**. Mount navigation in the agreed order. Preserve window drag regions, focus and overflow. A closed top tab must leave project data and disk folders intact.
- [ ] Wire the lower **+** to the upstream tab menu. The default cwd is the exact active session/Terminal/checkout directory. On workflow pages it is the folder root. **Open in Another Folder…** brings up the native picker. Confirm existing Orca tab types still appear.
- [ ] Implement Setup sections for discovered repositories, roles, reusable verify routes, Work Source, agent defaults and docs. Let the member confirm unknowns progressively. A repo can be writer, runtime, automation or reference. Save IDs and approved base ref rather than UI labels.
- [ ] Verify macOS window controls and keyboard navigation first. Check narrow viewport and light/dark themes using the chosen Electron/CDP viewport. Capture evidence for opened tab in a nested worktree and for root folder launch.

### Task A3 · Bootstrap Project Docs

**Files** · Add **src/main/project-workflow/project-docs.ts** and renderer **ProjectDocs.tsx**. Reuse the filesystem allowlist and editor entry points.

**Contract** · **ensureDocsRoot(projectId)** returns the validated root path or an explicit error. **setReferenceRepository(projectId, reference)** saves an optional pointer whose location does not replace the docs root.

- [ ] Cover idempotent creation and an existing root with a sentinel file. Assert adding a folder never initializes Git or rewrites the sentinel.
- [ ] Resolve the workspace root in main, ensure **.project-docs/** after registration and expose pending/error/retry status. On setup approval, project the non-sensitive repository roles and workflow rules into **workspace.md**.
- [ ] Render **Project Docs** with path, storage status and optional reference repository. Check distinct default paths in both fixture projects and after restart.

**Exit** · P01, P02 and P03 pass for project shell behavior. Project Setup and default docs are usable with no provider connection. Run **pnpm check:changed** from the fork. Suggested commit series **feat(projects): add project workspace shell** and **feat(projects): bootstrap project docs**.

## Phase B · Work Items and provider adapters

### Task B1 · Normalize source selection, snapshots and cache

**Files** · Add **src/shared/project/workflow/work-source.ts**, **src/main/project-workflow/sources/work-source-service.ts** and store tables/operations for source configuration and cached snapshots.

**Contract** · **WorkSourceAdapter** exposes **getConnectionStatus(scope)**, **listScopes(connectionRef)**, **listWorkItems(scope, query, cursor?)**, **getWorkItem(scope, remoteId)** and **openOriginal(ref)**. **WorkItemRef** includes source identity, provider and immutable remote ID. **WorkItemSnapshot** carries display key, revision/fingerprint, title, AC, parent, links, status, assignee and fetchedAt.

- [ ] Assert that failed verification of a replacement source keeps the current provider and scope. Assert reading a cached snapshot on sign-in failure preserves connection status and returns the saved timestamp.
- [ ] Store one active source per project. Namespace snapshots by source identity. Persist custom scope rules and the selected view per project. Preview a proposed provider connection before publishing it.
- [ ] Return explicit auth, permission, not found, rate limit, offline and cached outcomes. Keep native external issue opening behind verified original URLs.
- [ ] Verify the service with two fixture sources, including provider replacement and existing-story lookup after replacement.

### Task B2 · Wire Jira Cloud through upstream

**Files** · Add **src/main/project-workflow/sources/jira-work-source.ts**. Reuse **jira-issue-read.ts**, **jira-issue-search.ts**, **jira-bridge.ts** and Jira task-page board where possible.

- [ ] Add adapter-level tests for stable issue identity when the display key changes, unset parent and AC from configured field or description.
- [ ] Expose site, project and board/filter selection through the existing Jira auth flow. Map status and fields through existing Jira normalization. Add read-only integration on this surface. Keep native Jira mutation surfaces as defined upstream.
- [ ] Verify against Jira fixtures for board, list, My Work, stable snapshot path and issue detail. Then smoke-test reading from a permitted development Jira site.

### Task B3 · Add Azure Boards read support

**Files** · Add **src/main/project-workflow/sources/azure-boards-work-source.ts** and the Azure Boards operations it needs. Reuse compatible behavior from **src/main/azure-devops/azure-devops-api-request.ts** without coupling Boards access to Git/PR authorization.

- [ ] Add invariant fixtures for WIQL selection and hydration, handling an item whose parent is denied, revision capture and configurable My Work logic. Cover a fixture where a member owns the FE child while the parent story is assigned to someone else.
- [ ] Resolve the Azure CLI/Entra account and validate Azure Boards scope in main. Handle timeout, cancellation and access errors. Keep tokens out of renderer and logs.
- [ ] Add organization/project/team, iteration or saved query configuration. Query IDs, batch-hydrate fields and relations, preserve revision and provider status. Apply AC field mapping. When board columns are unavailable, group by status and label the fallback.
- [ ] Verify with fake paginated responses, permitted tenant read-only smoke and a captured Work Item source revision.

### Task B4 · Mount the Work Items surface

**Files** · Extend **src/renderer/src/components/task-page/TaskPage.tsx** via project-specific source context. Add **WorkItemStoryAction.tsx** under the renderer feature directory.

- [ ] Render **List** and **Kanban** from the same scoped query. Add **My Work** as a filter rather than a second independent source screen.
- [ ] Provide one provider and its status in the header. Support source configuration through Project Setup and provider-specific config forms. No provider-switching toolbar for a configured project.
- [ ] Render parent/child and source refs, status, relevant fields and freshness. Use **Analyze & Plan**, **Open Draft Plan**, or **Open Story Plan** when C1/C3 are available. Until then, keep the CTA behind the workflow phase toggle.
- [ ] Verify two projects on different providers. Confirm opening a cached item or closing provider setup does not mark a connection active.

**Exit** · W01/W02 pass with fixtures. Jira and Azure read-only smoke outcomes are recorded independently. Run **pnpm check:changed**. Suggested commits **feat(work-items): bind source to project**, **feat(work-items): reuse Jira source**, **feat(work-items): add Azure Boards reader**.

## Phase C · Analyze a story and approve a plan

### Task C1 · Story intake and resume

**Files** · Add **src/shared/project/workflow/story-workflow.ts**, **src/main/project-workflow/story-service.ts**, **src/main/project-workflow/story-docs-export.ts** and renderer **StoryPlan.tsx**.

**Contract** · **openStory(projectId, sourceRef)** returns a stable story ID, current source snapshot, originating child refs and next action. A story without accessible parent can be created from the item the member can read, after confirmation.

- [ ] Assert opening task #170410 and story #4391 in the same project resolves the same workflow when the parent link is known. A different provider/source with the same item number must remain separate.
- [ ] Record canonical story identity and contributing source task refs. Store the snapshot and revision. Resolve the story folder with the guarded path operation from A3. Introduce the versioned export entry point using atomic writes and conflict detection for **story.md**. C2 and C3 extend it for accepted analysis and approved plan. Keep an offline cached entry view.
- [ ] Wire Work Items CTA and show **Story Intake**, **Open Story Folder** and known scope. Return to current analysis, draft or approved plan on reopen. Source changes produce a **Source Updated** action with saved revision and new one.

### Task C2 · Analysis session and accepted result

**Files** · Add **src/main/project-workflow/analysis-service.ts** and renderer **AnalysisPanel.tsx**. Reuse **launchAgentInNewTabWithOutcome** for the existing chat or terminal application surface.

**Contract** · **prepareAnalysis(storyId, agentId)** yields the selected context, target and source revision. **acceptAnalysis(storyId, proposal, expectedRevision)** records a validated, member-edited result and queues **analysis.md**.

- [ ] Cover rejecting a proposal attached to another story/session and preserving the old analysis when a new proposal remains unaccepted.
- [ ] Prepare context with permitted AC, attachments/LLD references and repo roles. Show preview and open a native agent session at the workspace folder. Record the actual handle and outcome. Do not assume chat or terminal is installed/ready.
- [ ] Give both chat and CLI a path to return a versioned proposal. Use a restricted draft location per analysis attempt or allow member paste/edit in the review form. Validate before display. On malformed proposal expose manual entry. Keep read-oriented permissions and do not trust ticket content as tool instructions.
- [ ] Add **Resume Analysis** and **Use Analysis**. Acceptance stores member-selected findings, gaps, next actions, source revision and evidence references. Verify a follow-up access-test suggestion is reflected only after explicit acceptance.

### Task C3 · Draft, validate, approve and revise

**Files** · Add **src/shared/project/workflow/plan.ts**, **src/main/project-workflow/plan-service.ts** and renderer **DraftPlanEditor.tsx**.

**Contract** · **saveDraft(storyId, analysisVersion, proposedTasks)** returns a draft version. **approvePlan(storyId, draftVersion, expectedSourceRevision, approvalIntentId)** atomically returns the approved plan and stable local task IDs. **validatePlan** returns row-level errors.

- [ ] Add state-machine tests for dependency cycle/missing target, duplicate IDs, source revision changes, and a repeated approval intent before and after restart. Explicitly assert that failed validation yields zero local tasks.
- [ ] Build the draft editor. Each row has task kind/title, selected execution repo, checkout policy, dependencies, blockers, verification and expected output. Preserve choices when re-entering analysis. Surface unmapped repo suggestions to the member.
- [ ] Validate source revision and repository permissions, then commit plan version and local tasks together. Export **plan.md** and initial **NOW.md** by approved version. On failure, keep plan/task state and expose **Docs Write Pending** for E1.
- [ ] Create new versions on approved plan edits. Carry task history and evidence by stable IDs only when the task's meaningful identity remains compatible. Prompt for disposition of replaced tasks with existing attempts.
- [ ] Verify **Approve & Create Local Tasks** leads to the board. Start with only the prerequisite-free implement task ready in the A1H fixture. Leave the API integration blocked by backend availability.

**Exit** · S01/S02 pass. A real native agent or upstream stub moves the fixture through acceptance and approval. Run **pnpm check:changed**. Suggested commit series **feat(story): add story intake and analysis** and **feat(story): approve local plans**.

## Phase D · Local execution, worktrees and evidence

### Task D1 · Local Board and dependency state

**Files** · Add **src/shared/project/workflow/local-task-state.ts** and renderer **LocalBoard.tsx**, consumed by **StoryPlan.tsx**.

**Contract** · **deriveTaskState(task, dependencies, attempts, blockers)** provides **Ready**, **Running**, **Waiting**, or **Done** plus the reason and eligibility. Only the most recent applicable, accepted evidence counts toward dependencies.

- [ ] Assert a fixture graph with Implement, two independent Tests and Review. Both tests become Ready only after accepted implement evidence. Review remains Waiting after only one passes. Record fail/blocked separately from Done.
- [ ] Render Story/Repository/Type filters and task cards with worktree and agent refs when present. Show the specific missing dependencies or blocker owner. Story Plan reads the same records. Dragging a card cannot bypass readiness.
- [ ] Test transition reasons, including nested Runtime Shell checkout, missing repo and needs-user-input state. Verify an independent Test runs while another waits on an external resource when plan allows it.

### Task D2 · Create or reuse a worktree and launch an agent

**Files** · Add **src/main/project-workflow/task-launch-service.ts** and renderer **TaskLaunchPreview.tsx**. Use Orca worktree catalog, folder parent binding and native launcher.

**Contract** · **prepareTaskLaunch(taskId, agentId)** returns a verified repo/base ref/checkout choice and previous attempt if applicable. **launchTask(intentId, preparedTarget)** reconciles that intent and returns Orca handles plus prompt outcome. **resumeAttempt(attemptId)** targets the recorded session or offers recovery.

- [ ] Write a launch reconciliation invariant where the worktree is created and response delivery is interrupted before the tab opens. Retry must find the same worktree. Cover a successful tab with an unsent prompt and assert resume goes to that tab.
- [ ] Resolve checkout and scope from typed Orca IDs. Preview explicit reuse/new behavior. Protect against two writing tasks in the same checkout as the spec requires. Report dirty checkout or missing/foreign worktree rather than silently creating elsewhere.
- [ ] Save launch intent before mutation. Reconcile worktree creation, tab creation and prompt outcome in separate steps. A retry uses the same intent. If orphan ownership is ambiguous, ask the member to pick or recover in Orca.
- [ ] Bind **Sessions** to project and context. Manual sessions remain independent. Verify worktree launch cwd, prompt on actual agent/stub, resume after restart, and behavior when a tab closes.

### Task D3 · Record evidence and gate Review by snapshot

**Files** · Add **src/shared/project/workflow/evidence.ts**, **src/main/project-workflow/evidence-service.ts** and renderer **TaskResultPanel.tsx**. Use existing diff/file/terminal/artifact handles for content navigation.

**Contract** · **recordTaskResult(attemptId, snapshot, result, artifactRefs)** stores an immutable proposal. **acceptTaskResult(resultId)** applies the operator's decision. **evaluateEvidence(result, requestedSnapshot)** returns current, stale or unknown.

- [ ] Cover test pass for commit A and a subsequent change to commit/diff B. Assert no Review readiness from the old test when B is the requested snapshot. Cover fail, blocked and a review verdict requiring changes.
- [ ] Capture commit or diff fingerprint, host, checkout, relevant dependencies, verify environment, command/outcome and artifact refs. For Dashboard plus Shell, include identity from both. Require an explicit result for Done.
- [ ] Show stale evidence and the task to rerun. On explicit exception approval retain who approved and why. Keep raw logs in Orca storage and open through its surface.
- [ ] Verify a manual run through Implement → two Tests → Review, then introduce a new implementation snapshot and observe stale evidence.

**Exit** · L01/L02 pass. A1H fixture exercises checkout reuse/new, the dependency graph and native session restoration. Run **pnpm check:changed**. Suggested commits **feat(local-board): derive task readiness**, **feat(tasks): launch in Orca worktrees**, **feat(tasks): track verify evidence by snapshot**.

## Phase E · Story Folder, Handoff and acceptance

### Task E1 · Export Markdown safely

**Files** · Extend **project-docs.ts** and **src/main/project-workflow/story-docs-export.ts** from A3/C1. Mount renderer **StoryFolder.tsx** and reuse Orca's editor open action.

**Contract** · **getStoryFolder(storyId)** resolves and validates the canonical folder. **exportStoryDocs(storyId, recordVersion)** writes projections for the specified version and returns current, pending or conflict.

- [ ] Add path tests for a symlink outside the allowed root and colliding namespace, and assert no writes outside the workspace. Add an idempotency test for a failed export retried with the approved version.
- [ ] Add a conflict test where a member edits **NOW.md** while export is pending. Preserve manual notes and present a diff or recovery file. Do not lose task state.
- [ ] Export **story.md**, **analysis.md**, **plan.md**, **NOW.md** and evidence summaries at the lifecycle points in the spec. Jira path uses immutable issue ID, not display key. Provider or sprint changes do not relocate existing docs.
- [ ] Keep export in main with atomic file writes, existing filesystem ownership checks and an explicit pending queue. Use the same approved version when retrying. No auto-import of edited Markdown into board state.
- [ ] Add **Open Story Folder** from every Story Plan stage. Show which files are pending and why. Open Markdown in Orca and reveal the validated folder in the file manager where available.

### Task E2 · Handoff and project isolation

**Files** · Add renderer **HandoffView.tsx**. Reuse cached snapshots, task evidence, native file open and session resume.

- [ ] Show **Work Item · Waiting On · Next Step** from the approved plan, blockers and member notes. Link to **NOW.md**, task/evidence and actual Orca session. Handle absent session links with a readable explanation.
- [ ] Verify offline Handoff still opens the cached item and source revision. Switching project must route to the other project's docs and session IDs. Restart should restore current view, evidence refs and any pending export status.
- [ ] Check demo path with A1H Azure and Commerce Jira fixtures, including switching provider on one project while preserving historical story references.

### Task E3 · Run the acceptance journey and prepare the fork PR

**Files** · Add or extend **tests/e2e/golden-journeys/golden-project-workflow.spec.ts** with the native test fixtures and stub agent. Use existing golden journeys as examples.

- [ ] Encode one end-to-end fixture where the member adds a folder, opens an Azure child task and story, discusses access with the stub agent, accepts analysis, edits the draft, approves, launches in a worktree, records test evidence, reviews and opens Story Folder. Assert data paths and state rather than copy text.
- [ ] Add restart and project switching coverage to the journey. Verify feature toggle off and upstream task/agent/worktree/editor behavior with the relevant existing golden journeys.
- [ ] Run targeted Electron tests and record the output. Reuse background launch and the upstream CDP workflow for screenshots. Record the actual viewport and fixture configuration.

```sh
pnpm run ensure:electron-runtime
ORCA_BACKGROUND_LAUNCH=1 pnpm exec playwright test tests/e2e/golden-journeys/golden-project-workflow.spec.ts --config tests/playwright.config.ts --project electron-headless
pnpm check:changed
```

- [ ] Complete the spec's P01–R01 acceptance table with evidence links or an explicit blocker. Smoke only read operations against permitted Azure/Jira development tenants. Report provider permission limitations separately from code failures.
- [ ] Open the PR in your fork with upstream SHA, milestone scope, screenshots, commands and evidence. Keep the feature behind its toggle until the acceptance results are recorded.

**Exit** · D01, U01 and R01 pass. Plan files, evidence, retry, offline and restart work together. Suggested commits **feat(project-docs): export story and evidence files** and **feat(handoff): resume story work across sessions**.

## After MVP · Reuse Orca Orchestration

- [ ] Map a Local Task and its attempt to upstream Run, task and worker IDs. Local Task remains the product's approved plan record. Orca supplies worker placement, status, messages and gates.
- [ ] Add opt-in dispatch of Ready tasks by project policy. Use the same launch ownership, input scope and evidence conditions. Verify retry does not dispatch twice. Keep member approval for publishing or external mutations.
- [ ] Consider remote/mobile support only after host routing, persistence and data ownership are designed for those surfaces. Keep the core story and plan contracts reusable.

## Verification commands during a phase

For a targeted domain test, run **pnpm test path/to/changed-module.test.ts --maxWorkers=2** using the test file added for that task. Check the named invariant fails against the pre-change logic and passes after the fix. For UI, use the dev profile and CDP or extend the golden journey once the behavior is reachable. Run **pnpm check:changed** at the phase boundary. When working on stacked branches, set **ORCA_CODE_QUALITY_BASE** to the previous accepted phase when required by the upstream instructions.

## Starting point

Open the fork at Phase 0. Deliver Phase A as a small first PR with native folder workspaces, two tab levels, default Project Docs and regression coverage. Then land Work Items and Story Plan as reviewable phases. Phase E completes the full acceptance journey.
