# Test cases: Work Source

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. The fixture repos live on github.com, so Aurox detects **GitHub** for them. These cases need real accounts: `gh` signed in on the test computer, and (for the other providers) an Azure DevOps organization, a Jira site, a GitLab host and a Linear workspace you may read. Use read-only test accounts. The fixture README has no board data; any project you can read is fine.

## Contents

TC-WS-01 Step position and default · TC-WS-02 Skip · connect later · TC-WS-03 Continue before finishing · TC-WS-04 Detected provider · TC-WS-05 GitHub: account and scope · TC-WS-06 Several scopes · TC-WS-07 New row picks an unused choice · TC-WS-08 Ready box and Change · TC-WS-09 Azure DevOps: Azure CLI account · TC-WS-10 Azure DevOps: token and All teams · TC-WS-11 Jira Cloud · TC-WS-12 Linear · TC-WS-13 GitLab with glab · TC-WS-14 Wrong credentials keep the form · TC-WS-15 List fails and Retry · TC-WS-16 Review row · TC-WS-17 Apply writes the board and no secret · TC-WS-18 Overview Board line · TC-WS-19 Settings group · TC-WS-20 Disconnect and its Undo · TC-WS-21 Connect board from settings · TC-WS-22 Sign-in expired · TC-WS-23 Finish later keeps the step · TC-WS-24 Two workspaces, two accounts · TC-WS-25 Update with wizard

---

### TC-WS-01 Step position and default

**Setup:** `multi-repo/`, fresh; pass **Choose AI**, **Start**, **Repositories**, **Workspace Git**, **Rules**, **Docs**.
**Steps:** Press **Continue** on **Docs**.
**Expected:** the **Work Source** step opens (step 7 of 9, after **Docs**, before **Agent Instructions**). The switch shows **Connect board** selected. Explanatory text starts "Connect where your team tracks work. Aurox only reads it". Five provider cards: **Azure DevOps**, **Jira**, **GitHub**, **GitLab**, **Linear**. Nothing is written.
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

### TC-WS-05 GitHub: account and scope

**Setup:** TC-WS-01, `gh` signed in with an account that can read some repository.
**Steps:**

1. Choose **GitHub**.
2. In **Saved GitHub accounts** check the account list. Press **Continue with this account**.
3. In **Choose what this workspace reads** choose a **GitHub repository**, then **GitHub Project** (**None (repository issues)** first).
4. Press **Use this scope for this workspace**.
   **Expected:** step 1 shows the `gh` account selected, with **Matches the repository remote** when its host matches. After 2: **Checking access…**, then the Board stage. After 3: lists show **Loading…** then fill. After 4: a green box "This workspace reads this scope" with **Account**, **Scope 1** and "N work items readable." (if GitHub can count), "Read only.", "Saved for this workspace when you apply." The bar shows **Account → Board → Ready** with Ready active.

### TC-WS-06 Several scopes

**Setup:** TC-WS-05 up to the Board stage, an account with two or more repositories.
**Steps:** Press **Add another team or project**. Choose a different repository in Scope 2. Add a third row. Press the **×** on Scope 2. Press **Use these scopes for this workspace**.
**Expected:** rows are named Scope 1, 2, 3; the **×** (**Remove scope N**) shows only when there are two or more rows. After removing, rows renumber. The button text is **Use these scopes …** with several rows and **Use this scope …** with one. Ready says "This workspace reads 2 scopes" and lists both.
**Notes:** the same scope twice is counted once: add two identical rows and check Ready lists it once and says "this scope".

### TC-WS-07 New row picks an unused choice

**Setup:** TC-WS-06 with a repository list of at least three.
**Steps:** With Scope 1 filled, press **Add another team or project**.
**Expected:** the new row loads and selects a repository that Scope 1 does not use, not the same one. If every choice is used the last field stays empty and **Use these scopes …** stays disabled until you choose.

### TC-WS-08 Ready box and Change

**Setup:** TC-WS-05 finished.
**Steps:** Press **Change**. Change the project. Use the new scope.
**Expected:** **Change** returns to the Board stage with your choice filled in. After using it, Ready shows the new scope. **Change account** (on the Board stage) goes back to the Account stage.

### TC-WS-09 Azure DevOps: Azure CLI account

**Setup:** an Azure DevOps Services organization you can read; `az login` done on the test computer.
**Steps:** Choose **Azure DevOps**. Press **Add another organization…**. Check **Hosting** is **Services (cloud)**. Type the **Organization or collection URL**, `https://dev.azure.com/<org>`. Under **Sign in with** choose **Azure CLI (az login)**. Press **Test connection**. Then **Save and use for this workspace**.
**Expected:** the example URL placeholder is "https://dev.azure.com/your-organization"; a hint says Azure CLI uses the account `az` is signed in with. **Test connection** shows "Connected as …" and "N projects readable" or similar. After **Save and use…** the Board stage opens: **Azure DevOps project** → **Team** → **Board**. Back on the list the new account has **Just added**.

### TC-WS-10 Azure DevOps: token and All teams

**Setup:** TC-WS-09 Board stage with a **Personal access token** account (needs the Work Items (Read) scope).
**Steps:** In **Add another organization…** choose **Personal access token**. Check the hint "Needs the Work Items (Read) scope." and **Create token**. Save. In the Board stage choose **All teams**.
**Expected:** **Create token** opens the provider page in the browser. After **All teams** the **Board** field is locked and shows **Whole project**; **Team** lists the teams you belong to first ("Teams you belong to come first"). The Board list has **All work items** and a default story-level board.

### TC-WS-11 Jira Cloud

**Setup:** a Jira Cloud site and API token.
**Steps:** Choose **Jira**, **Add Jira site**. **Jira Cloud** is chosen: fill **Site URL** (`https://acme.atlassian.net` shape), **Email**, **API token**. **Test connection**, **Save and use for this workspace**. In the Board stage choose a **Jira project** and **Board or filter** (try **Whole project**, a board, and a filter shown as "Filter: <name>").
**Expected:** a hint about self-hosted Jira. "Connected as …" after the test. Ready lists the scope.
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
**Expected:** while loading the field shows **Loading…**; the failure is a message under the field with **Retry**; **Use this scope …** is disabled. After **Retry** works the list loads.

### TC-WS-16 Review row

**Setup:** a finished Work Source (TC-WS-05), wizard at **Review & Apply**.
**Steps:** Read the **Board** row. Press **Change**.
**Expected:** the row is one line: "GitHub · <account> · <scope> · read only" (several scopes joined with ";"). **Change** reopens **Work Source** at the Ready stage.

### TC-WS-17 Apply writes the board and no secret

**Setup:** TC-WS-16.
**Steps:** Press **Apply**. When done open `.workspace/instructions.md`. Search the workspace for the token or key you typed.
**Expected:** the file has a board section with provider, account name or address, scopes and read only. No password, token or key appears anywhere in the workspace. Apply a second time with no change: nothing new is written.

### TC-WS-18 Overview Board line

**Setup:** TC-WS-17 done.
**Steps:** Open **Overview**.
**Expected:** the Workspace card has a **Board** line with the same text as the Review row. For a workspace that skipped the step there is no **Board** line.

### TC-WS-19 Settings group

**Setup:** TC-WS-17 done.
**Steps:** Open **Project Setup** and look at **Work Source**.
**Expected:** provider name, account, **Read only** tag, **Address** (when the account has one), **Scope 1…**. Buttons **Open Tasks**, **Change board** and **Disconnect**. **Open Tasks** opens the **Board** tab with the work items of the scopes (see TC-BOARD-04). **Change board** opens the wizard at **Work Source**.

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
**Expected:** your provider, account and chosen scopes are still there at the stage you left. **Skip · connect later** followed by **Connect board** brings back the progress too.

### TC-WS-24 Two workspaces, two accounts

**Setup:** two workspaces, two accounts of the same provider (for example two Jira sites, or two GitHub accounts).
**Steps:** In workspace A choose account 1. In workspace B open **Work Source**.
**Expected:** account 1 shows **Used by: <A>** in B's list; B chooses account 2 and its own scope. A keeps its own choice. **Disconnect** in B leaves A as it was.

### TC-WS-25 Update with wizard

**Setup:** a finished workspace with a board.
**Steps:** **Update with wizard**; look at the step list; open **Work Source**; change the scope; go to **Review & Apply**; **Apply**.
**Expected:** every step is open and **Work Source** shows a ✓ (or **Skipped** if it was skipped). The step shows the saved board at the Ready stage. A blue dot marks the changed step. Only the board part of `.workspace/instructions.md` changes.
