# Test cases: Work Source

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. The fixture repos live on github.com, so Aurox detects **GitHub** for them. These cases need real accounts: `gh` signed in on the test computer, and (for the other providers) an Azure DevOps organization, a Jira site, a GitLab host and a Linear workspace you may read. Use read-only test accounts. The fixture README has no board data; any project you can read is fine.

## Contents

TC-WS-01 Step position and default · TC-WS-02 Skip · connect later · TC-WS-03 Continue before finishing · TC-WS-04 Detected provider · TC-WS-05 GitHub: account and Project · TC-WS-06 One board, no Add another · TC-WS-07 Azure CLI not signed in to the directory · TC-WS-08 Ready box and Change · TC-WS-09 Azure DevOps: Azure CLI account · TC-WS-10 Azure DevOps: token and All teams · TC-WS-11 Jira Cloud · TC-WS-12 Linear · TC-WS-13 GitLab with glab · TC-WS-14 Wrong credentials keep the form · TC-WS-15 List fails and Retry · TC-WS-16 Review row · TC-WS-17 Apply writes the board and no secret · TC-WS-18 Overview Board line · TC-WS-19 Settings group · TC-WS-20 Disconnect and its Undo · TC-WS-21 Connect board from settings · TC-WS-22 Sign-in expired · TC-WS-23 Finish later keeps the step · TC-WS-24 Two workspaces, two accounts · TC-WS-25 Update with wizard · TC-WS-26 GitHub: no Project, or token cannot read projects · TC-WS-27 GitHub: workspace saved with a repository only · TC-WS-28 Workspace saved with several boards · TC-WS-29 Where the key is stored

---

### TC-WS-01 Step position and default

**Setup:** `multi-repo/`, fresh; pass **Choose AI**, **Start**, **Repositories**, **Workspace Git**, **Knowledge**, **Rules**.
**Steps:** Press **Continue** on **Knowledge**.
**Expected:** the **Work Source** step opens (step 7 of 9, after **Rules**, before **Agent Instructions**). The switch shows **Connect board** selected. Explanatory text starts "Connect where your team tracks work. Aurox only reads it". Five provider cards: **Azure DevOps**, **Jira**, **GitHub**, **GitLab**, **Linear**. Nothing is written.
**Notes:** for `one-repo/` the step is 6 of 8.

### TC-WS-02 Skip · connect later

**Setup:** TC-WS-01.
**Steps:** Choose **Skip · connect later**. Press **Continue**. Open **Review & Apply**.
**Expected:** the provider cards disappear; a yellow note says "Skipped. You can connect a board later from Project Setup → Work Source; nothing about boards is written." The step list shows a yellow **Skipped** on **Work Source**. **Continue** works. Review row **Board** says "No board connected — skipped".

### TC-WS-03 Continue before finishing

**Setup:** TC-WS-01.
**Steps:** Leave **Connect board** selected, pick **GitHub** and press **Continue** without going on.
**Expected:** you stay on the step. The message at the top says "Finish connecting the board, or choose Skip · connect later." Choose **Skip · connect later** and **Continue** goes on.

### TC-WS-04 Detected provider

**Setup:** `multi-repo/` whose repos have github.com remotes.
**Steps:** Open **Work Source**.
**Expected:** a **Detected** badge and a line like "GitHub · the remote of … is …" naming the repos and the remote. The **GitHub** card shows **Detected**. Choose **Azure DevOps** instead: the **Detected** mark stays on the **GitHub** card only.
**Notes:** repeat if you have a repo with a `dev.azure.com` remote (Azure DevOps detected) or a gitlab host.

### TC-WS-05 GitHub: account and Project

**Setup:** TC-WS-01, `gh` signed in (with the `read:project` permission) with an account that can read at least one GitHub Project, ideally one linked to a fixture repository.
**Steps:**

1. Choose **GitHub**.
2. In **Saved GitHub accounts** check the account list. Press **Continue with this account**.
3. In **Choose what this workspace reads** look at the fields, then open **GitHub Project**.
4. Choose a Project. Look at the facts under the field.
5. Press **Use this project for this workspace**.
   **Expected:** step 1 shows the `gh` account selected, with **Matches the repository remote** when its host matches. After 2: **Checking access…**, then the Board stage. After 3: a single field **GitHub Project** (no repository field, no **None (repository issues)** choice, no **Add another team or project**); it shows **Loading projects** then fills. Projects linked to the workspace's repositories are listed first under **Linked to this workspace** and the first is already selected, with the hint "Projects linked to this workspace's repositories come first." After 4: the number of items ("N items"), "Linked repositories: …" and **Open on GitHub ↗** (opens the Project in the browser). After 5: a green box "This workspace reads <Project title>" with **Account** ("GitHub · <account>"), **Project** (owner · #number title), **Items** and **Open on GitHub ↗**, then "Read only.", "Saved for this workspace when you apply." The bar shows **Account → Board → Ready** with Ready active.
   **Notes:** if exactly one Project is readable and none is linked, it is selected for you too.

### TC-WS-06 One board, no Add another

**Setup:** Work Source with **Azure DevOps**, **Jira** or **Linear** (see TC-WS-09, TC-WS-11, TC-WS-12) up to the Board stage, an account with two or more projects.
**Steps:** Read the Board stage. Pick a project (and a team or board). Wait for the lists to load. Press **Use this board for this workspace**.
**Expected:** the hint reads "The one board where your team tracks work in <provider>, separate from the repositories in this workspace." There is no **Add another team or project**, no Scope rows and no **×**. When every field has loaded you see "N work items readable." (when the provider can count) and **Open in <provider> ↗**, which opens the board on the provider's site. The button is **Use this board for this workspace**. Ready says **This workspace reads this board** and lists **Account**, **Board**, **Items** and **Open in <provider> ↗**.
**Notes:** GitHub reads one GitHub Project too (see TC-WS-05). Several accounts of the same provider on one computer are fine (for example two Jira sites): each workspace picks one account and one board.

### TC-WS-07 Azure CLI not signed in to the directory

**Setup:** an Azure DevOps organization whose directory `az` is not signed in to (ask the lead for a suitable organization); Work Source at the Account stage.
**Steps:** Choose **Azure DevOps**. Press **Add another organization…**. Type the organization URL. Under **Sign in with** choose **Azure CLI (az login)**. Press **Test connection**. Run the shown command in a terminal. Press **Check again**.
**Expected:** the hint reads "Azure CLI signs in with the account of the organization’s directory, found from the URL. Sign in to that directory with az login if it asks." The test fails with a red message under the field: "Azure CLI is not signed in to the directory of this organization (…). Sign in to it, or use a personal access token." The message shows the command (`az login --tenant … --allow-no-subscriptions`) and **Check again**. **Save and use for this workspace** is disabled while the message shows. After you sign in and press **Check again** the message goes away and you can save.
**Notes:** whether `az` accepts the command for an organization tied to a personal Microsoft account is not confirmed yet; report what you see. The same message with **Check again** shows on the account list when you press **Continue with this account** on a saved Azure CLI account.

### TC-WS-08 Ready box and Change

**Setup:** TC-WS-05 finished, and an account with two GitHub Projects.
**Steps:** Press **Change**. Choose the other Project. Press **Use this project for this workspace**.
**Expected:** **Change** returns to the Board stage with your choice filled in. After using it, Ready shows the new board. **Change account** (on the Board stage) goes back to the Account stage.

### TC-WS-09 Azure DevOps: Azure CLI account

**Setup:** an Azure DevOps Services organization you can read; `az login` done on the test computer.
**Steps:** Choose **Azure DevOps**. Press **Add another organization…**. Check **Hosting** is **Services (cloud)**. Type the **Organization or collection URL**, `https://dev.azure.com/<org>`. Under **Sign in with** choose **Azure CLI (az login)**. Press **Test connection**. Then **Save and use for this workspace**.
**Expected:** the example URL placeholder is "https://dev.azure.com/your-organization"; a hint says Azure CLI signs in with the account of the organization’s directory, found from the URL. **Test connection** shows "Connected as …" and "N projects readable" or similar. After **Save and use…** the Board stage opens: **Azure DevOps project** → **Team** → **Board**. Back on the list the new account has **Just added**.

### TC-WS-10 Azure DevOps: token and All teams

**Setup:** TC-WS-09 Board stage with a **Personal access token** account (needs the Work Items (Read) scope).
**Steps:** In **Add another organization…** choose **Personal access token**. Check the hint "Needs the Work Items (Read) scope." and **Create token**. Save. In the Board stage choose **All teams**.
**Expected:** **Create token** opens the provider page in the browser. After **All teams** the **Board** field is locked and shows **Whole project**; **Team** lists the teams you belong to first ("Teams you belong to come first"). The Board list has **All work items** and a default story-level board.

### TC-WS-11 Jira Cloud

**Setup:** a Jira Cloud site and API token.
**Steps:** Choose **Jira**, **Add Jira site**. **Jira Cloud** is chosen: fill **Site URL** (`https://acme.atlassian.net` shape), **Email**, **API token**. **Test connection**, **Save and use for this workspace**. In the Board stage choose a **Jira project** and **Board or filter** (try **Whole project**, a board, and a filter shown as "Filter: <name>").
**Expected:** a hint about self-hosted Jira. "Connected as …" after the test. Ready lists the board.
**Notes:** **Self-hosted**: URL of the server and a personal access token.

### TC-WS-12 Linear

**Setup:** a Linear API key.
**Steps:** Choose **Linear**, **Add Linear workspace**. Fill **API key** (hint "One key per Linear workspace."). **Test key**, **Save and use for this workspace**. Choose **Linear team** and **Linear project** (**All projects**).
**Expected:** account label shows the Linear workspace; scope reads "team / project". Ready shows the account and scope.

### TC-WS-13 GitLab with glab

**Setup:** try three states: `glab` not installed; installed but no sign-in on the host; signed in.
**Steps:** Choose **GitLab**, **Add GitLab account**, check the **GitLab host** and press **Check sign-ins**.
**Expected:** not installed: "glab is not installed. Install it, then sign in."; no sign-in on the host: "glab has no sign-in on <host> yet. Run the command in a terminal, then check again." and the command with **Open terminal at root**; signed in: the account is listed and you can choose a **GitLab project or group**. Signed out later: "The GitLab CLI is signed out. Sign in again with glab."

### TC-WS-14 Wrong credentials keep the form

**Setup:** any provider with a token form (for example Jira).
**Steps:** Type a wrong API token. Press **Test connection**, then **Save and use for this workspace**.
**Expected:** an error appears under the field that caused it, not at the top. A screen reader announces it. The fields keep what you typed. Correct the token and the test passes. No credential text appears on disk in the workspace (see TC-WS-17).

### TC-WS-15 List fails and Retry

**Setup:** TC-WS-05 Board stage; turn the network off after the account stage.
**Steps:** Open or change a field so a list must load. Turn the network back on and press **Retry**.
**Expected:** while loading the field shows **Loading…**; the failure is a message under the field with **Retry**; **Use this board …** is disabled. After **Retry** works the list loads.

### TC-WS-16 Review row

**Setup:** a finished Work Source (TC-WS-05), wizard at **Review & Apply**.
**Steps:** Read the **Board** row. Press **Change**.
**Expected:** the row is one line: "GitHub · <account> · <Project> · read only" (for other providers: provider · account · project / team, then read only). **Change** reopens **Work Source** at the Ready stage.

### TC-WS-17 Apply writes the board and no secret

**Setup:** TC-WS-16.
**Steps:** Press **Apply**. When done open `.workspace/instructions.md`. Search the workspace for the token or key you typed.
**Expected:** the file has a board section with provider, account name or address, one board and read only. No password, token or key appears anywhere in the workspace. Apply a second time with no change: nothing new is written.

### TC-WS-18 Overview Board line

**Setup:** TC-WS-17 done.
**Steps:** Open **Overview**.
**Expected:** the Workspace card has a **Board** line with the same text as the Review row. For a workspace that skipped the step there is no **Board** line.

### TC-WS-19 Settings group

**Setup:** TC-WS-17 done.
**Steps:** Open **Project Setup** and look at **Work Source**.
**Expected:** provider name, account, **Read only** tag, **Address** (when the account has one), one **Board** row (for GitHub: one **Project** row with owner · #number title). Buttons **Open Tasks**, **Change board** and **Disconnect**. **Open Tasks** opens the **Board** tab with the work items of the board (see TC-BOARD-04). **Change board** opens the wizard at **Work Source**.

### TC-WS-20 Disconnect and its Undo

**Setup:** TC-WS-19.
**Steps:** Press **Disconnect**. Look at the group and the bottom bar. Press **Undo changes** on the group. Press **Disconnect** again and **Apply changes**.
**Expected:** after **Disconnect** the group says "No board connected. Connect one to read its stories and tasks in Tasks." with **Connect board**, and the bar counts the change; nothing is written yet. **Undo changes** (and **Redo** in its message) restores the board. After **Apply changes** the board is gone from `.workspace/instructions.md` and from the Overview, while the account is still in **Saved <provider> accounts** in the wizard.

### TC-WS-21 Connect board from settings

**Setup:** a workspace that skipped Work Source.
**Steps:** Open **Project Setup**. Press **Connect board** in the **Work Source** group. Finish the step and reach **Review & Apply**, then **Apply**.
**Expected:** the wizard opens at **Work Source**. After applying the group shows the board and the Overview shows the **Board** line.

### TC-WS-22 Sign-in expired

**Setup:** TC-WS-19 with a token account; revoke the token at the provider (or sign `gh` out).
**Steps:** Reopen **Project Setup**.
**Expected:** the page opens without waiting. The group first checks quietly, then shows **Sign-in expired** and **Reconnect**. **Reconnect** opens the wizard at **Work Source**. Signing in again to that account clears the warning.

### TC-WS-23 Finish later keeps the step

**Setup:** TC-WS-05 up to the Board stage.
**Steps:** Press **Finish later**. Quit and reopen Aurox. Press **Finish setup** and go to **Work Source**.
**Expected:** your provider, account and chosen board are still there at the stage you left. **Skip · connect later** followed by **Connect board** brings back the progress too.

### TC-WS-24 Two workspaces, two accounts

**Setup:** two workspaces, two accounts of the same provider (for example two Jira sites, or two GitHub accounts).
**Steps:** In workspace A choose account 1. In workspace B open **Work Source**.
**Expected:** account 1 shows **Used by: <A>** in B's list; B chooses account 2 and its own board. A keeps its own choice. **Disconnect** in B leaves A as it was.

### TC-WS-25 Update with wizard

**Setup:** a finished workspace with a board.
**Steps:** **Update with wizard**; look at the step list; open **Work Source**; change the board; go to **Review & Apply**; **Apply**.
**Expected:** every step is open and **Work Source** shows a ✓ (or **Skipped** if it was skipped). The step shows the saved board at the Ready stage. A blue dot marks the changed step. Only the board part of `.workspace/instructions.md` changes.

### TC-WS-26 GitHub: no Project, or token cannot read projects

**Setup:** TC-WS-01 with **GitHub** chosen and the account stage done. Needs (a) an account with no GitHub Project, and (b) a `gh` token without `read:project` (for example after `gh auth refresh -h github.com -r read:project`).
**Steps:**

1. With the account of (a), reach the Board stage.
2. Press **Create a project ↗**, create a Project in the browser, come back and press **Check again**.
3. With the account of (b), reach the Board stage. Run the shown command in a terminal. Press **Check again**.
4. With an account with no Project, choose **Skip · connect later**.
   **Expected:** after 1: **No GitHub Project for <account> yet** with "Aurox reads a GitHub Project as this workspace's board. Create one for your organization, add its issues, then check again. Or choose Skip and connect later.", **Create a project ↗** and **Check again**; **Use this project …** is disabled. After 2: the new Project appears and is selected. After 3: an error under the field "The GitHub CLI token cannot read projects. Run `gh auth refresh -h <host> -s read:project` in a terminal, then check again." with **Check again**; the field is disabled. After running the command and **Check again**: the Projects load. After 4: the step is skipped and nothing about boards is written.

### TC-WS-27 GitHub: workspace saved with a repository only

**Setup:** a workspace that was saved earlier with GitHub and a repository scope (the old kind of choice, with no Project).
**Steps:**

1. Open the **Board** tab.
2. Press **Choose a project**.
3. Open **Project Setup** and look at the **Work Source** group.
   **Expected:** after 1: "Choose a GitHub Project in Project Setup" with "This workspace was connected to a repository. A workspace reads one GitHub Project as its board now." and **Choose a project**. After 2: Project Setup opens at **Work Source** so you can pick a Project. After 3 (before choosing): a warning "Choose a GitHub Project in Project Setup. This workspace was saved with a repository only." and **Choose a project**. After you apply a Project, the group shows a **Project** row (owner · #number title) instead of the **Board** row, and the Board tab line reads "GitHub · @account · <Project title> · read only".
   **Notes:** with a GitHub Project saved, **Open Tasks** and the **Board** tab work as in TC-WS-19 and TC-BOARD-04.

### TC-WS-28 Workspace saved with several boards

**Setup:** a workspace whose `.workspace/instructions.md` was saved with two or more scopes on one connection (an Azure DevOps or Jira workspace from before the one-board change). Ask the lead for one if you have none.
**Steps:**

1. Open the **Board** tab.
2. Press **Open Project Setup**.
3. Look at the **Work Source** tab. Choose the second board.
4. Press **Apply changes**, then open `.workspace/instructions.md`.
5. Repeat 1–3, then press **Discard**.
   **Expected:** after 1: the tab reads the first board and a warning bar says "This workspace was saved with 2 boards; showing the first." with **Open Project Setup**; there are no scope chips. After 2: Project Setup opens at **Work Source**. After 3: a warning "This workspace was saved with 2 boards" with "A workspace reads one board now. Choose the one to keep; Apply changes writes only that board.", radio buttons for the boards, the first marked **First saved** and already selected, an item count next to each when the provider can count. The tab has a blue dot and the **Apply changes** bar already counts one change, before you click anything. Choosing the second board moves the selection. After 4: the file holds exactly one board, the one you chose, and the **Board** tab no longer shows the warning. After 5: the file stays as it was saved, with both boards.
   **Notes:** there is no **Keep this board** button; the selection itself is the pending change.

### TC-WS-29 Azure DevOps: URL does not match Hosting

**Setup:** Work Source at the Account stage, provider **Azure DevOps**. No real organization is needed: nothing is saved.
**Steps:**

1. Press **Add another organization…**. Leave **Hosting** on **Server (self-hosted)**. Paste `https://dev.azure.com/acme` into the URL field.
2. Look under the field and at the buttons. Press **Switch to Services (cloud)**.
3. Clear the field and type `https://dev.azure.com/acme` one character at a time. Watch the box while you type.
4. With **Hosting** on **Services (cloud)**, replace the URL with `https://tfs.example.com/tfs/DefaultCollection`. Press **Switch to Server (self-hosted)**.
5. With **Services (cloud)** selected and a token typed, paste a server URL, then press the switch. Repeat with no token typed.
6. Type `abc` in the URL field.
   **Expected:** after 1: a box "This is an Azure DevOps Services (cloud) address. Server (self-hosted) is for your own Azure DevOps Server." with **Switch to Services (cloud)**; **Test connection** and **Save and use for this workspace** are locked. After 2: **Hosting** becomes **Services (cloud)**, the URL stays, the box goes away, the buttons unlock, and a short message says "Hosting switched to Services (cloud)." After 3: the box does not flash while you type `dev.az…`; it only shows after a pause if the address still does not match. After 4: a box "This looks like an Azure DevOps Server address. Services (cloud) is for dev.azure.com organizations." with **Switch to Server (self-hosted)**; after the switch the URL stays. After 5: with a token typed, switching to Services selects **Personal access token** and keeps the token; with no token, **Azure CLI (az login)** is selected. After 6: no box and no lock.
   **Notes:** Aurox never switches by itself. `*.visualstudio.com` counts as Services. The URL kind is read from the text only, with no network call.

### TC-WS-29 Where the key is stored

**Setup:** a workspace with a Jira or Azure DevOps token account, set up and applied (TC-WS-17).
**Steps:**

1. Look for your token text in the workspace folder, including `.workspace/instructions.md`.
2. Check where Aurox keeps its saved keys: the `~/.aurox` folder, and your computer's keychain or credential store.
3. On Linux with no keyring, repeat step 2 and look at the file permissions and the log.
   **Expected:** the token is not in the workspace. It is in your computer's secure storage, or, with no keyring, in a file only you can read (permissions 0600) with a warning in the log.
   **Notes:** the same way `gh` and `az` keep their keys. **Disconnect** only removes the board from this workspace.
