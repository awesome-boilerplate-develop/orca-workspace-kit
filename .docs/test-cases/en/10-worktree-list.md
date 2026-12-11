# Test cases: Worktree list

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Open `one-repo/` and `multi-repo/` as two workspace tabs; both may be set up or not, the list does not depend on setup. Several cases need an extra worktree: create one with **New worktree** (**+**) in the **Worktrees** header (Aurox stores it outside the workspace folder). Spec confirmed 2026-12-08, revised 2026-12-09: a workspace lists as one Orca project.

## Contents

TC-WTL-01 Position and header · TC-WTL-02 One-repo workspace · TC-WTL-03 Multi-repo workspace shows only the root · TC-WTL-04 Switch tabs · TC-WTL-05 No tab, no list · TC-WTL-06 Worktree outside the root · TC-WTL-07 Child chip · TC-WTL-08 Child-repo worktree nests under a root card · TC-WTL-09 Agent line · TC-WTL-10 Open a worktree · TC-WTL-11 Create a worktree · TC-WTL-12 Right-click menu · TC-WTL-13 Fold and unfold · TC-WTL-14 No Projects header, options or Add project · TC-WTL-15 Saved settings are kept · TC-WTL-16 Reveal current · TC-WTL-17 Cmd+1 to Cmd+9 · TC-WTL-18 Menu keeps its height · TC-WTL-19 Nested workspaces · TC-WTL-20 Machine-wide surfaces

---

### TC-WTL-01 Position and header

**Setup:** `one-repo/` open as a tab.
**Steps:** Look at the left sidebar.
**Expected:** the order is **Search**, **Bots**, **Workflow** (**Overview**, **Personal docs**, **Project Setup**), then the header **Worktrees · N** and the cards. N equals the number of cards. The header has a fold arrow on the left and **+** on the right. There is no **Projects** header and no Activity bell.

### TC-WTL-02 One-repo workspace

**Setup:** TC-WTL-01, with one extra worktree.
**Steps:** Read the list.
**Expected:** the main checkout card is first, with the home mark (⌂); the extra worktree follows. There is no group heading and no **All** header. The count in the header matches the cards. No worktree of `multi-repo/` appears.

### TC-WTL-03 Multi-repo workspace shows only the root

**Setup:** `multi-repo/` open as a tab. Its child repos are `api`, `sso`, `admin-web`, `mobile`, `multi-repo-docs`.
**Steps:** Read the list.
**Expected:** one card for the root's main checkout (like one project). No card, group or heading for any child repo. `one-repo/` is not listed.
**Notes:** child repos are not projects in Orca either.

### TC-WTL-04 Switch tabs

**Setup:** TC-WTL-02 and TC-WTL-03, both tabs open.
**Steps:** Switch from `one-repo` to `multi-repo`, then back.
**Expected:** the list and the count in the header change with each switch and show only the active tab's worktrees.

### TC-WTL-05 No tab, no list

**Setup:** close every workspace tab.
**Steps:** Look at the left sidebar.
**Expected:** no **Workflow** menu and no **Worktrees** header or list.

### TC-WTL-06 Worktree outside the root

**Setup:** `one-repo/` with an extra worktree created by **New worktree**.
**Steps:** Right-click the extra worktree's card and copy its path. Compare it with the workspace folder.
**Expected:** the path is outside `one-repo/`, yet the card is listed in this workspace.
**Notes:** the list matches by repo, not by folder.

### TC-WTL-07 Child chip

**Setup:** `one-repo/` with a worktree that has a child worktree (an agent or worker created one from it).
**Steps:** Find the **1 child** chip on the parent card and press it twice.
**Expected:** the child card folds under its parent and unfolds again. The count in the header follows the visible cards.

### TC-WTL-08 Child-repo worktree nests under a root card

**Setup:** `multi-repo/` where an agent or worker created a worktree of `api` from a card of the root repo. If you cannot set this up, mark the case as not run.
**Steps:** Look at the root card and unfold its **1 child** chip.
**Expected:** the `api` worktree appears under the root card only. Without a parent among the root's cards, an `api` worktree is not listed at all.
**Notes:** a known limit of the design: worktrees of child repos have no list of their own here.

### TC-WTL-09 Agent line

**Setup:** an agent running in the main checkout of `one-repo/`.
**Steps:** Look at the card, press the agent line (for example **1 agent**, or **2 agents** with two agents), then press one agent.
**Expected:** the line opens a list of the agents with their state; pressing an agent opens its tab. Pressing the line again closes the list.

### TC-WTL-10 Open a worktree

**Setup:** TC-WTL-02.
**Steps:** Click the extra worktree's card.
**Expected:** that worktree opens (terminal and Explorer point at it) and its card is highlighted. The workspace tab stays the same.

### TC-WTL-11 Create a worktree

**Setup:** `multi-repo/` open.
**Steps:** Press **New worktree** (**+**) in the **Worktrees** header. In the composer, check which repo is chosen. Create the worktree.
**Expected:** the composer is for the root repo of the workspace. The new worktree appears in this list and the count goes up by one. No new workspace tab is added. Hover **+** to see the tooltip **New worktree**.

### TC-WTL-12 Right-click menu

**Setup:** TC-WTL-02.
**Steps:** Right-click a card.
**Expected:** Orca's worktree menu opens (open in Finder, copy path, delete and the others), and each item works on that worktree.

### TC-WTL-13 Fold and unfold

**Setup:** TC-WTL-02 with enough worktrees that the list scrolls; scroll down a little.
**Steps:** Press the arrow at the left of **Worktrees** (tooltip **Collapse Worktrees**), then again (**Expand Worktrees**).
**Expected:** the cards disappear, then return at the same scroll position. The header and the count stay visible while folded.

### TC-WTL-14 No Projects header, options or Add project

**Setup:** `one-repo/` open.
**Steps:**

1. Look at the **Worktrees** header and the sidebar header.
2. Look below the list.
3. Open **Settings → Advanced → Experimental** (look for the option about the new worktree card style).
4. Press **+** (**Add workspace**) after the last workspace tab, then cancel the picker.

**Expected:**

1. The header has only the fold arrow, the title, the count and **+**. There is no options button (**Group by**, **Sort by**, **Filters**), no **Projects** header and no **Add project** button.
2. No **Hidden projects**, no **Moved projects** and no card notice.
3. The setting for the new worktree card style is not shown.
4. The folder picker opens; this is the way to bring in a new folder. Cancelling changes nothing.

### TC-WTL-15 Saved settings are kept

**Setup:** a profile where **Group by** is **Project**, **Sort by** is not the default, and a project filter is saved (for example only `sso`).
**Steps:** Open `one-repo/` and read the list. Close the tab and look at the app without a workspace tab (for example **Workspace board**).
**Expected:** `one-repo`'s list shows one project without groups, whatever the saved grouping, and ignores the saved project filter. Without a workspace tab, Orca's views still use the saved grouping and filter.
**Notes:** nothing is deleted or rewritten.

### TC-WTL-16 Reveal current

**Setup:** TC-WTL-13; open a worktree near the bottom, scroll the list to the top, then fold the list.
**Steps:** Press **Reveal current** at the bottom of the sidebar.
**Expected:** the button is enabled. The list unfolds, scrolls to the open worktree and highlights it.

### TC-WTL-17 Cmd+1 to Cmd+9

**Setup:** TC-WTL-04, with at least two worktrees in each workspace.
**Steps:** Press `Cmd+2`. Switch to the other tab and press `Cmd+1`.
**Expected:** `Cmd+2` opens the second card as listed in the active tab. `Cmd+1` opens the first card of the other tab. Worktrees of other workspaces and child-repo cards are never counted.

### TC-WTL-18 Menu keeps its height

**Setup:** TC-WTL-13.
**Steps:** Scroll the list up and down.
**Expected:** the **Workflow** menu stays where it is; only the list scrolls. With **Bots** shown, the list never covers **Bots**.

### TC-WTL-19 Nested workspaces

**Setup:** `multi-repo/` and `multi-repo/api` each opened as their own workspace tab.
**Steps:** Look at the list in each tab.
**Expected:** the `api` tab lists `api` and its worktrees. The `multi-repo` tab lists only the root, with no `api` card.

### TC-WTL-20 Machine-wide surfaces

**Setup:** TC-WTL-04.
**Steps:** Open **Workspace board** at the bottom of the sidebar. Then press `Cmd+J`.
**Expected:** both still show worktrees of every repo on the machine, not only the active tab's.
**Notes:** known limit, kept as in Orca.
