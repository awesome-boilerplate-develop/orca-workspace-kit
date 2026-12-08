# Test cases: Worktree list

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Open `one-repo/` and `multi-repo/` as two workspace tabs; both may be set up or not, the list does not depend on setup. Several cases need an extra worktree: create one with **New workspace** in the **Projects** header (Aurox stores it outside the workspace folder). Spec confirmed 2026-12-08.

## Contents

TC-WTL-01 Position under the Workflow menu · TC-WTL-02 One-repo workspace · TC-WTL-03 Multi-repo workspace · TC-WTL-04 Switch tabs · TC-WTL-05 No tab, no list · TC-WTL-06 Worktree outside the root · TC-WTL-07 Child chip · TC-WTL-08 Open a worktree · TC-WTL-09 Create a worktree · TC-WTL-10 Right-click menu · TC-WTL-11 Options menu has no project filter · TC-WTL-12 Saved project filter is kept · TC-WTL-13 Options are app-wide · TC-WTL-14 Collapse all projects · TC-WTL-15 Reveal current · TC-WTL-16 Cmd+1 to Cmd+9 · TC-WTL-17 Menu keeps its height · TC-WTL-18 Nested workspaces · TC-WTL-19 No Add project in the header · TC-WTL-20 Machine-wide surfaces

---

### TC-WTL-01 Position under the Workflow menu

**Setup:** `one-repo/` open as a tab.
**Steps:** Look at the left sidebar.
**Expected:** the order is **Search**, **Bots**, **Workflow** (**Overview**, **Project Docs**, **Project Setup**), then the **Projects** header and the worktree cards. There is no Activity bell in the header.

### TC-WTL-02 One-repo workspace

**Setup:** TC-WTL-01, with one extra worktree.
**Steps:** Read the list.
**Expected:** one group, named after the repo. Its main checkout has the **primary** badge; the extra worktree is listed under it. No worktree of `multi-repo/` or of any other repo appears.

### TC-WTL-03 Multi-repo workspace

**Setup:** `multi-repo/` open as a tab, **Group by** set to **Project**.
**Steps:** Read the list.
**Expected:** one group for the root and one for each child repo (`api`, `sso`, `admin-web`, `mobile`, `multi-repo-docs`), each with its **primary** checkout. The `one-repo/` repo is not listed.

### TC-WTL-04 Switch tabs

**Setup:** TC-WTL-02 and TC-WTL-03, both tabs open.
**Steps:** Switch from `one-repo` to `multi-repo`, then back.
**Expected:** the list changes with each switch and shows only the active tab's worktrees.

### TC-WTL-05 No tab, no list

**Setup:** close every workspace tab.
**Steps:** Look at the left sidebar.
**Expected:** no **Workflow** menu and no **Projects** list.

### TC-WTL-06 Worktree outside the root

**Setup:** `one-repo/` with an extra worktree created by **New workspace**.
**Steps:** Right-click the extra worktree's card and copy its path. Compare it with the workspace folder.
**Expected:** the path is outside `one-repo/`, yet the card is listed in this workspace.
**Notes:** the list matches by repo, not by folder.

### TC-WTL-07 Child chip

**Setup:** `one-repo/` with a worktree that has a child worktree (an agent or worker created one from it).
**Steps:** Find the **1 child** chip on the parent card and press it twice.
**Expected:** the child card folds under its parent and unfolds again.

### TC-WTL-08 Open a worktree

**Setup:** TC-WTL-02.
**Steps:** Click the extra worktree's card.
**Expected:** that worktree opens (terminal and Explorer point at it) and its card is highlighted. The workspace tab stays the same.

### TC-WTL-09 Create a worktree

**Setup:** `multi-repo/` open.
**Steps:** Press **New workspace** (**+**) in the **Projects** header and create a worktree on `api`.
**Expected:** the new worktree appears under `api` in this list. No new workspace tab is added.

### TC-WTL-10 Right-click menu

**Setup:** TC-WTL-02.
**Steps:** Right-click a card.
**Expected:** Orca's worktree menu opens (open in Finder, copy path, delete and the others), and each item works on that worktree.

### TC-WTL-11 Options menu has no project filter

**Setup:** `multi-repo/` open; at least two repos added to the app.
**Steps:** Press **Workspace options** in the **Projects** header.
**Expected:** **Group by** (**None**, **Status**, **PR**, **Project**), **Sort by**, **Project order**, **Card style**, **Card layout**, **Show properties**, and **Filters** (**Hide sleeping**, **Hide default branch**, **Hide automation-created**, **Hide CLI-created**, **Hide detached HEAD**). There is no project or repo filter.

### TC-WTL-12 Saved project filter is kept

**Setup:** a profile where a project filter was saved before this build (for example only `sso` selected).
**Steps:** Open `one-repo/`. Then open **Workspace options**.
**Expected:** `one-repo`'s worktrees are listed even though the saved filter names `sso`. The options button shows no active project filter.
**Notes:** the saved filter is ignored while a workspace tab is open, not deleted.

### TC-WTL-13 Options are app-wide

**Setup:** TC-WTL-04.
**Steps:** In `one-repo`, set **Group by** to **Status** and turn on **Hide sleeping**. Switch to `multi-repo`.
**Expected:** `multi-repo` also uses **Status** and **Hide sleeping**.

### TC-WTL-14 Collapse all projects

**Setup:** TC-WTL-03.
**Steps:** Press the arrow next to **Projects** (**Collapse all projects**), then again (**Expand all projects**).
**Expected:** every group of this workspace folds, then unfolds. The other tab's groups are not touched.

### TC-WTL-15 Reveal current

**Setup:** `multi-repo/` with enough worktrees that the list scrolls; open a worktree near the bottom, then scroll the list to the top.
**Steps:** Press **Reveal current** at the bottom of the sidebar.
**Expected:** the button is enabled. The list scrolls to the open worktree and highlights it.

### TC-WTL-16 Cmd+1 to Cmd+9

**Setup:** TC-WTL-03.
**Steps:** Press `Cmd+3`. Switch to `one-repo` and press `Cmd+1`.
**Expected:** `Cmd+3` opens the third card as listed in `multi-repo`. `Cmd+1` opens the first card of `one-repo`. Worktrees of other workspaces are never counted.

### TC-WTL-17 Menu keeps its height

**Setup:** TC-WTL-15.
**Steps:** Scroll the list up and down.
**Expected:** the **Workflow** menu stays where it is; only the list scrolls. With **Bots** shown, the list never covers **Bots**.

### TC-WTL-18 Nested workspaces

**Setup:** `multi-repo/` and `multi-repo/api` each opened as their own workspace tab.
**Steps:** Look at the list in each tab.
**Expected:** `api` and its worktrees are listed only in the `api` tab. The `multi-repo` tab lists the root and the other child repos.

### TC-WTL-19 No Add project in the header

**Setup:** `one-repo/` open.
**Steps:**

1. Look at the buttons on the right of the **Projects** header.
2. Press **+** (**Add workspace**) after the last workspace tab, then cancel the picker.
   **Expected:**
3. There is no **Add project** button (folder with +). **New workspace** (**+**) is still there.
4. The folder picker opens; this is the way to bring in a new folder. Cancelling changes nothing.
   **Notes:** Aurox hides Orca's **Add project** here because a repo added that way got no workspace tab and showed in no list.

### TC-WTL-20 Machine-wide surfaces

**Setup:** TC-WTL-04.
**Steps:** Open **Workspace board** at the bottom of the sidebar. Then press `Cmd+J`.
**Expected:** both still show worktrees of every repo on the machine, not only the active tab's. **Hidden projects** (if any are hidden) also lists all of them.
**Notes:** known limit, kept as in Orca.
