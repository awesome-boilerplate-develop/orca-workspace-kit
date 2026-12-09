# Work Source

## What it is for

**Work Source** connects the place where your team tracks work: Azure DevOps, Jira, GitHub, GitLab or Linear. This is the board with your stories and tickets, not the repositories in the workspace.

- Aurox only **reads** the board. It never writes anything back.
- After you apply, the [Board](09-board.md) tab shows the work items of the board you connected, read only.
- The step is optional. You can skip it now and connect later.

## When to use it

- Your team keeps stories and tasks on a board and you want to see them next to your code.
- You work for several companies on one computer and each workspace needs its own board and account. A workspace reads **one** board; the computer can hold many accounts of the same provider.

## Where it sits in the wizard

**Work Source** comes right after **Knowledge** and before **Agent Instructions**. See the step list in [Add a workspace and set it up](01-add-workspace-and-wizard.md).

## Connect a board

1. Open the **Work Source** step. At the top you see what the step does. If Aurox recognises the provider from the remote of one of your repositories, a **Detected** line names it and says why, for example the remote it found.
2. Use the switch **Skip · connect later | Connect board**. **Connect board** is selected when you arrive. Choosing **Skip · connect later** skips the step (see [Skip it](#skip-it)).
3. Pick your provider: **Azure DevOps**, **Jira**, **GitHub**, **GitLab** or **Linear**. The card of a detected provider says **Detected**.
4. Follow the three stages in the bar **Account → Board → Ready**.

### 1 · Account

You see **Saved <provider> accounts** and the text "Pick the account this workspace uses, or add another." Accounts are saved on this computer and shared by all workspaces. Each workspace remembers only which account it uses and what it reads.

- An account that matches the remote of your repository is selected for you and says **Matches the repository remote**.
- A line **Used by: …** only tells you which other workspaces use that account.
- Press **Continue with this account**. Aurox shows **Checking access…** and moves to the next stage if it can read the board.

To use an account that is not in the list, press **Add another …** at the end of the list (for example "Add another organization…"). The form depends on the provider:

| Provider         | What you give                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Azure DevOps** | **Hosting**: **Services (cloud)** or **Server (self-hosted)**. The **Organization or collection URL** (filled in from the remote when it can). **Sign in with** **Azure CLI (az login)** or a **Personal access token** (needs the Work Items (Read) scope). |
| **Jira**         | **Jira Cloud**: **Site URL**, **Email** and **API token**. **Self-hosted**: the server URL and a personal access token.                                                                                                                                      |
| **GitHub**       | The accounts of the GitHub CLI (`gh`) on this computer, including GitHub Enterprise hosts. Sign in with `gh` in a terminal, then press **Check sign-ins**.                                                                                                   |
| **GitLab**       | The accounts of the GitLab CLI (`glab`), including self-hosted GitLab. Sign in with `glab`, then check again.                                                                                                                                                |
| **Linear**       | One **API key** per Linear workspace.                                                                                                                                                                                                                        |

Next to a token field there is **Create token** to open the provider's page. For **Azure CLI (az login)** the hint says: Azure CLI signs in with the account of the organization's directory, found from the URL. Sign in to that directory with `az login` if it asks. If `az` is not signed in to that directory, a red message says "Azure CLI is not signed in to the directory of this organization (…). Sign in to it, or use a personal access token." It shows the command to run (`az login --tenant … --allow-no-subscriptions`) and a **Check again** button. Run the command in a terminal, then press **Check again**; **Save and use for this workspace** waits until the check passes. A saved Azure account line may show **Directory …** with the directory code. With several companies on one computer, a personal access token per organization is the simpler choice.

**If the URL does not match Hosting.** Aurox reads the kind of address from the URL itself, without going online: `dev.azure.com` or `*.visualstudio.com` is Services (cloud), any other host is Server (self-hosted). If the URL belongs to the other one, an info box appears under the URL field. It says "This is an Azure DevOps Services (cloud) address." or "This looks like an Azure DevOps Server address.", with a button **Switch to Services (cloud)** or **Switch to Server (self-hosted)**. **Test connection** and **Save and use for this workspace** stay locked until the URL and **Hosting** agree. Aurox never switches by itself; you press the button. Switching to Services keeps your URL and any token you typed (and selects **Personal access token** if you typed one, otherwise **Azure CLI (az login)**). The box waits while you are still typing and appears after a short pause; a pasted URL is checked at once. A URL that cannot be read yet shows nothing.

The form has two buttons:

- **Test connection** only checks. You see "Connected as …" when it works.
- **Save and use for this workspace** checks if needed, saves the account on this computer, picks it for this workspace and goes to the next stage. The new account is marked **Just added**.

**Back to accounts** returns to the list.

### 2 · Board

You see **Choose what this workspace reads**, with the hint "The one board where your team tracks work in <provider>, separate from the repositories in this workspace." A workspace reads **one** board. The fields are projects or teams **on the board**, not repositories. Their labels name the provider (for example **Azure DevOps project**, **Jira project**).

The lists load from your account, from the top field down: when you change a project, the team list loads again. While a list loads you see **Loading…**. If it fails, a message appears under the field with **Retry**. A field with only one choice picks it by itself, and Aurox pre-selects the project that matches your repository remote.

| Provider     | Fields                                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------------------- |
| Azure DevOps | **Azure DevOps project** → **Team** (**All teams** reads the whole project and locks **Board**) → **Board** |
| Jira         | **Jira project** → **Board or filter** (**Whole project** reads everything)                                 |
| GitHub       | One field, **GitHub Project** (see below)                                                                   |
| GitLab       | **GitLab project or group**                                                                                 |
| Linear       | **Linear team** → **Linear project** (**All projects**)                                                     |

Leave a narrower field on its first choice to read the whole project. Once every field has loaded, you see how many items the board has ("N work items readable.") and **Open in <provider> ↗**, which opens the board on the provider's site.

**GitHub reads one GitHub Project.** GitHub has a single field, **GitHub Project**, with no repository field. The list holds the Projects your account can read, grouped by organization or user. Projects linked to a repository of this workspace come first, under **Linked to this workspace**, and the first one is selected for you. When you pick a Project you see how many items it has, the repositories linked to it and **Open on GitHub ↗**. Press **Use this project for this workspace** to go on. Reading the issues of a single repository is no longer an option.

- If the GitHub CLI token cannot read projects, a message under the field says "The GitHub CLI token cannot read projects. Run" followed by a command (`gh auth refresh … -s read:project`), then "in a terminal, then check again." Run it, then press **Check again**.
- If your account has no Project yet, you see **No GitHub Project for <account> yet**. Press **Create a project ↗**, add your issues, then press **Check again**. Or choose **Skip · connect later**.

There is no way to add a second board. To read a different board, change the fields. **Change account** goes back to stage 1.

When every field has loaded and the account can read the board, press **Use this board for this workspace**. You can also press **Continue** straight away once a full, loaded choice is shown.

### 3 · Ready

A green box says **This workspace reads this board**. For GitHub it says **This workspace reads <Project title>** and lists **Account**, **Project** (owner, number and title), **Items** and **Open on GitHub ↗**. For the other providers it lists **Account**, **Board** and **Items** (only when the provider can count), and **Open in <provider> ↗**. It also says "Read only." and "Saved for this workspace when you apply." Press **Change** to go back and edit the board.

## Skip it

Choose **Skip · connect later**. The step gets the yellow **Skipped** label in the step list and a note: "Skipped. You can connect a board later from Project Setup → Work Source; nothing about boards is written." Choosing **Connect board** again brings back what you had done so far.

## What happens on Continue

**Continue** is never greyed out. If you chose **Connect board** but did not finish, a message says "Finish connecting the board, or choose Skip · connect later." Finish the three stages or choose **Skip**.

## Review & Apply

- **Review** has a **Board** row with one line, for example "Azure DevOps · account · project / team; … · read only". If the step was skipped it says "No board connected — skipped". **Change** reopens the step.
- **Apply** saves the board choice in the workspace settings, in `.workspace/instructions.md`. It contains the provider, the account name or address and the board. **No password, token or key is ever written to the workspace.** Those stay in your computer's secure storage (your keychain on macOS, the credential store on Windows, the keyring on Linux). If a computer has no keyring (some Linux setups), Aurox keeps the key in a private file only you can read, and writes a warning to its log.
- The **Overview** page shows a **Board** line on the Workspace card once a board is connected.

## Change it later

Open **Project Setup** after setup and find the **Work Source** group. It shows the provider, the account, a **Read only** tag and one **Board** row. For GitHub it shows one **Project** row instead.

- **Open Tasks** opens the [Board](09-board.md) tab of this workspace.
- **Change board** opens the wizard at **Work Source**.
- **Disconnect** removes the board from **this** workspace only. The account stays saved on the computer for other workspaces. Nothing is written until **Apply changes**.
- A GitHub workspace saved earlier with only a repository shows "Choose a GitHub Project in Project Setup. This workspace was saved with a repository only." and a **Choose a project** button. The [Board](09-board.md) tab says the same until you choose one.
- No board yet? The group shows "No board connected. Connect one to read its stories and tasks in Tasks." with **Connect board**.
- If the saved sign-in no longer works, you see **Sign-in expired** and **Reconnect**. Signing in again to a saved account fixes every workspace that uses it.

### A workspace saved with several boards

Older workspaces may have been saved with two or more boards. The [Board](09-board.md) tab reads the first one and says so. In **Project Setup → Work Source** a warning "This workspace was saved with N boards" explains: "A workspace reads one board now. Choose the one to keep; Apply changes writes only that board." The boards are radio buttons, the first is marked **First saved** and selected, and each shows its item count when the provider can count. Choosing counts as a change that is not applied yet: the tab gets its dot and the **Apply changes** bar counts it. **Apply changes** writes exactly the board you chose. **Discard** brings back the saved file as it was.

**Undo changes** at the top of the group brings the step back to the saved value, like the other groups ([Settings page](07-settings-and-update.md)). **Update with wizard** shows the step too.

## Tips and limits

- Only reading is supported. You cannot create or change work items from Aurox.
- A workspace has **one** account of **one** provider and reads **one** board (GitHub: one GitHub Project). The computer can hold many accounts of the same provider, for example two Jira sites or two Azure organizations.
- The [Board](09-board.md) tab shows the work items, read only. Kanban, "My work" and offline cache come later.
- Remote (SSH) hosts are not covered yet.

## Common problems

- **"Finish connecting the board, or choose Skip · connect later."** The step is not finished. Complete it or skip.
- **GitHub says "gh has no account on <host> yet".** Run the shown command in a terminal, then press **Check sign-ins**. Use **Open terminal at root** if you want a terminal in the workspace.
- **GitLab says "glab is not installed. Install it, then sign in."** Install the GitLab CLI, sign in, then check again. "The GitLab CLI is signed out. Sign in again with glab." means the same: sign in again.
- **A list does not load.** Press **Retry** under the field. Check your network or sign in again.
- **The test fails.** The message sits right under the field that caused it, and the form keeps what you typed so you can fix it and try again.
- **Sign-in expired.** Press **Reconnect** on the settings page.
