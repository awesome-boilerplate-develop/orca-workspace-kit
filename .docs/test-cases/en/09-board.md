# Test cases: Board

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Run `./seed-kanban.sh` once (see the fixture README). `multi-repo/` reads the GitHub Project **Owk multi-repo** (22 items, 3 feature stories); `one-repo/` reads **Owk one-repo** (7 items). Both workspaces must be set up with a board connected unless a case says otherwise. These cases apply from the build that contains the Board tab (spec confirmed 2026-12-05).

## Contents

TC-BOARD-01 Menu item position · TC-BOARD-02 No board, no menu item · TC-BOARD-03 Open from the menu · TC-BOARD-04 Open Tasks and Overview open the same tab · TC-BOARD-05 Header line and Change board · TC-BOARD-06 No scope chips · TC-BOARD-07 Workspace saved with several boards · TC-BOARD-08 Open, Done, All · TC-BOARD-09 Mine · TC-BOARD-10 Search and the / key · TC-BOARD-11 Group by Status · TC-BOARD-12 Group by Feature · TC-BOARD-13 Third group choice per provider · TC-BOARD-14 Row content and Open · TC-BOARD-15 Narrow window · TC-BOARD-16 Loading, Load more, Refresh · TC-BOARD-17 Load fails and Retry · TC-BOARD-18 Sign-in expired · TC-BOARD-19 Disconnect with the tab open · TC-BOARD-20 Two workspaces, two boards · TC-BOARD-21 No Start button, general Tasks page unchanged · TC-BOARD-22 Keyboard

---

### TC-BOARD-01 Menu item position

**Setup:** `multi-repo/` set up with a board.
**Steps:** Open the **Workflow** menu.
**Expected:** the order is **Overview**, **Board**, **Personal docs**, **Project Setup**. No other Phase 2+ items are visible.

### TC-BOARD-02 No board, no menu item

**Setup:** `one-repo/` set up with **Skip · connect later** on Work Source.
**Steps:** Open the **Workflow** menu. Then connect a board in **Project Setup → Work Source** and **Apply changes**.
**Expected:** before connecting, there is no **Board** item. After applying it appears between **Overview** and **Personal docs**.

### TC-BOARD-03 Open from the menu

**Setup:** TC-BOARD-01.
**Steps:** Choose **Board**. Switch to another tab, then choose **Board** again.
**Expected:** a work tab **Board** opens. Choosing it again focuses the same tab; there is never a second Board tab in this workspace.

### TC-BOARD-04 Open Tasks and Overview open the same tab

**Setup:** TC-BOARD-01.
**Steps:** Open **Project Setup → Work Source** and press **Open Tasks**. Then open **Overview** and click the **Board** line.
**Expected:** both open (or focus) the same **Board** tab, not the general Tasks page.

### TC-BOARD-05 Header line and Change board

**Setup:** TC-BOARD-01.
**Steps:** Read the first line. Press **Change board**.
**Expected:** the line reads like "GitHub · @account · Owk multi-repo · read only". There is no GitHub/GitLab/Linear/Jira source picker and no repo or project picker. **Change board** opens **Project Setup** on the **Work Source** tab.

### TC-BOARD-06 No scope chips

**Setup:** `multi-repo/` with its one board (**Owk multi-repo**).
**Steps:** Look at the filter row.
**Expected:** no **All scopes** chips. Only **Open / Done / All**, **Mine**, **Search** and **Group**.

### TC-BOARD-07 Workspace saved with several boards

**Setup:** a workspace saved with two or more scopes (see TC-WS-28).
**Steps:** Open **Board**. Press **Open Project Setup**.
**Expected:** the tab lists the first board only and shows a warning "This workspace was saved with N boards; showing the first." with **Open Project Setup**. There are no scope chips. **Open Project Setup** opens **Work Source**.
**Notes:** needs a real Azure DevOps or Jira workspace saved before the one-board change.

### TC-BOARD-08 Open, Done, All

**Setup:** `multi-repo/`.
**Steps:** Note the default. Choose **Done**, then **All**.
**Expected:** **Open** is selected at first and hides closed items. **Done** shows only finished items (for example the "Pet profile with photo" feature and its closed parts). **All** shows the 22 items.

### TC-BOARD-09 Mine

**Setup:** `multi-repo/`; at least one item assigned to the connected account.
**Steps:** Hover the **Mine** chip, then select it.
**Expected:** the tooltip says "Assigned to me". Only items assigned to the connected account stay. Selecting it again clears the filter.

### TC-BOARD-10 Search and the / key

**Setup:** `multi-repo/`.
**Steps:** Press `/`. Type a title word, then an item number, then a repository name.
**Expected:** `/` puts the cursor in **Search**. Each query narrows the list by title, number or repository. Clearing the box brings the list back.

### TC-BOARD-11 Group by Status

**Setup:** `multi-repo/`, **Group → Status**.
**Steps:** Read the groups. Expand **Done**.
**Expected:** groups follow the board columns (for example In Progress, Todo, Done). **Done** starts folded. This is the default group.

### TC-BOARD-12 Group by Feature

**Setup:** `multi-repo/`, **All** selected.
**Steps:** Choose **Group → Feature**.
**Expected:** one group per feature story: "Online booking for pet owners" (2/4 done), "Clinic staff sign in with Google", "Pet profile with photo". The parts sit indented under each. Items with no parent are in **No feature**.
**Notes:** the "n/m done" counts follow the fixture README (api#1, api#2, admin-web#1, mobile#1 for the first story).

### TC-BOARD-13 Third group choice per provider

**Setup:** `multi-repo/` (GitHub). If you can, also a Jira, Linear, Azure DevOps and GitLab workspace.
**Steps:** Open the **Group** menu.
**Expected:** third choice is **Repository** for GitHub and GitLab (groups owk-test-api, owk-test-sso, …), **Area path** or **Team** for Azure DevOps, **Project** for Jira, **Team** for Linear. **Repository** is not offered for Jira, Linear or Azure.

### TC-BOARD-14 Row content and Open

**Setup:** `multi-repo/`.
**Steps:** Read a row. Press **Open** on one.
**Expected:** each row has ID, Title (with a story, bug or task label and its feature), **Status** (coloured dot and the board column name, also when grouped by Status), Repository, Assignee, Updated and **Open**. **Open** opens the item on github.com in the browser. A feature row shows "n/m done".

### TC-BOARD-15 Narrow window

**Setup:** `multi-repo/`.
**Steps:** Make the window narrower in two stages: first to a medium width (about 760px), then narrow.
**Expected:** at medium width Updated is hidden first, and Repository and Assignee still show. When narrow, only ID, Title, **Status** and **Open** remain on each row.

### TC-BOARD-16 Loading, Load more, Refresh

**Setup:** a board with more than 50 items, if you have one.
**Steps:** Open **Board**. Press **Load more**. Press **Refresh**.
**Expected:** skeleton rows show while loading. The first 50 items load; **Load more** adds the rest. **Refresh** reads again.
**Notes:** the fixture boards have fewer than 50 items, so **Load more** is not testable with them.

### TC-BOARD-17 Load fails and Retry

**Setup:** `multi-repo/`, Board loaded. Turn the network off, press **Refresh**.
**Steps:** Read the page, turn the network on and press **Retry**.
**Expected:** the previous list stays, with the time it was updated and **Retry**. A banner says "<provider> could not read this board." **Retry** reloads.

### TC-BOARD-18 Sign-in expired

**Setup:** a board whose saved sign-in no longer works (for example `gh auth logout`).
**Steps:** Open **Board**. Press **Reconnect**.
**Expected:** the page says the sign-in expired and **Reconnect** opens **Work Source** in Project Setup.

### TC-BOARD-19 Disconnect with the tab open

**Setup:** `multi-repo/` with **Board** open.
**Steps:** In Project Setup → Work Source press **Disconnect**, then **Apply changes**. Return to the **Board** tab.
**Expected:** the tab offers **Connect board**, which opens **Work Source**. The **Board** menu item disappears.

### TC-BOARD-20 Two workspaces, two boards

**Setup:** `multi-repo/` and `one-repo/` both set up with a board.
**Steps:** Open **Board** in each.
**Expected:** `multi-repo/` shows **Owk multi-repo** (22 items); `one-repo/` shows **Owk one-repo** (7 items, issues of owk-test-api only). Each workspace keeps its own Board tab.

### TC-BOARD-21 No Start button, general Tasks page unchanged

**Setup:** `multi-repo/`.
**Steps:** Read the row buttons. Open Tasks from the command palette.
**Expected:** rows have only **Open** (no **Start**, no **Analyze & Plan**). The command-palette Tasks page still shows the GitHub, GitLab, Linear and Jira sources like upstream Orca.

### TC-BOARD-22 Keyboard

**Setup:** `multi-repo/`, **Board** open.
**Steps:** Press ↑ and ↓, then Enter.
**Expected:** the selected row moves with the arrow keys and Enter opens the item on the provider.
