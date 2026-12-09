# Test cases: Repositories

Fixtures: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org for URLs: `https://github.com/awesome-boilerplate-develop/`.

## Contents

TC-REPO-01 Scan finds repositories · TC-REPO-02 Roles on a row · TC-REPO-03 Include switch · TC-REPO-04 Rescan · TC-REPO-05 Clone one URL · TC-REPO-06 Clone several URLs and a branch · TC-REPO-07 Branch-page link · TC-REPO-08 Bad lines stay in the box · TC-REPO-09 Duplicate folder · TC-REPO-10 Edit a Will clone row · TC-REPO-11 Continue adds pasted text · TC-REPO-12 Single-repo Repository step · TC-REPO-13 The same repository twice · TC-REPO-14 Info line on each row · TC-REPO-15 What it is, typed by hand · TC-REPO-16 Suggest with agent · TC-REPO-17 Preview panel and Apply · TC-REPO-18 Old instructions.md line is rewritten

---

### TC-REPO-01 Scan finds repositories

**Setup:** `multi-repo/`, fresh, wizard at **Repositories**.
**Steps:** Read the list.
**Expected:** 5 rows: api, sso, admin-web, mobile, multi-repo-docs, each with a hint ("… suggests …" or "Found on disk; no signature file suggests a role.") and a tag (**Rule match** or **Review**).

### TC-REPO-02 Roles on a row

**Setup:** as TC-REPO-01.
**Steps:** On `multi-repo-docs`, add **reference**. On `api`, add **automation** too.
**Expected:** a repository can have several roles. If a hint exists, a link **Add <role>** shows until you add it. Roles show again on Review.

### TC-REPO-03 Include switch

**Setup:** as TC-REPO-01.
**Steps:** Switch **Include** off for `mobile`.
**Expected:** the row shows **Left out** and no role chips. Review counts 4 repositories. Switching it on restores it.

### TC-REPO-04 Rescan

**Setup:** as TC-REPO-01.
**Steps:** In a terminal, rename a child folder, then press **Rescan**.
**Expected:** the list refreshes. If the scan could not finish, the same notice as on **Start** appears below the button (see TC-WIZ-17 to TC-WIZ-19).

### TC-REPO-05 Clone one URL

**Setup:** `multi-repo/` or a new empty folder, at **Repositories**.
**Steps:** Paste `https://github.com/awesome-boilerplate-develop/owk-test-api.git` in **Add by clone URL**, press **Add**.
**Expected:** a row `owk-test-api` appears with tag **Will clone**, detail shows the URL, default role **implementation**; the box is empty. Nothing is cloned until **Apply**.

### TC-REPO-06 Clone several URLs and a branch

**Setup:** an empty folder, at **Repositories**.
**Steps:** Paste two lines:
`https://github.com/awesome-boilerplate-develop/owk-test-api.git`
`https://github.com/awesome-boilerplate-develop/owk-test-sso.git  main`
Press **Add**, then apply later.
**Expected:** two **Will clone** rows; the second shows `· main`. After **Apply**, both are cloned into `owk-test-api` and `owk-test-sso` and registered in Aurox. The **Clone** rows show progress.

### TC-REPO-07 Branch-page link

**Setup:** as TC-REPO-05.
**Steps:** Paste `https://github.com/awesome-boilerplate-develop/owk-test-api/tree/main` and press **Add**.
**Expected:** a **Will clone** row with branch `main` and URL without `/tree/main`.

### TC-REPO-08 Bad lines stay in the box

**Setup:** as TC-REPO-05.
**Steps:** Paste a valid URL on line 1, `not a url` on line 2, and `https://a.com/x.git main extra` on line 3. Press **Add**.
**Expected:** line 1 becomes a row. Lines 2 and 3 stay in the box, each with a reason (line 3: "one URL and an optional branch per line").

### TC-REPO-09 Duplicate folder

**Setup:** `multi-repo/` where `api` is listed.
**Steps:** Paste a URL ending in `/api.git`; press **Add**. Then paste the same URL twice.
**Expected:** the line is rejected: "<url>: api is already listed". The same URL pasted twice gives one row and one rejection.

### TC-REPO-10 Edit a Will clone row

**Setup:** after TC-REPO-05.
**Steps:** Press **Edit**, change **Folder in the workspace** and **Branch (optional)**, press **Save**. Then **Edit** and **Cancel**.
**Expected:** **Save** updates the row; **Cancel** leaves it. A trash button removes the row.

### TC-REPO-11 Continue adds pasted text

**Setup:** as TC-REPO-05 but do not press **Add**.
**Steps:** Press **Continue**.
**Expected:** the valid lines become **Will clone** rows (they appear again if you go back).

### TC-REPO-12 Single-repo Repository step

**Setup:** `one-repo/`, wizard at **Repository**.
**Steps:** Read the step.
**Expected:** **Language** is on top; below it, the repository with branch, remote, tag **Git** and role **implementation**. The parent folder `owk-test-cases/` holds sibling repos, so "N other repositories sit next to this one…" may show. There is no chat and no clone box.

### TC-REPO-13 The same repository twice

**Setup:** an empty folder, at **Repositories**.
**Steps:**

1. Paste `https://github.com/awesome-boilerplate-develop/owk-test-api.git` and press **Add**.
2. Paste `https://github.com/awesome-boilerplate-develop/owk-test-sso.git`, press **Add**, then **Edit** it and set **Clone URL** to the owk-test-api URL and **Folder in the workspace** to `api-copy`. **Save**, then press **Continue**.
   **Expected:** the problem is shown under the row ("… already clones this repository") and the top message says so; fix it by changing the URL back or removing the row.

### TC-REPO-14 Info line on each row

**Setup:** `multi-repo/`, fresh, wizard at **Repositories**. Be signed in to GitHub in Aurox for one run, signed out for another.
**Steps:**

1. Read the line under each repository name.
2. Add a clone URL (**Will clone** row) and read its line.
3. Sign out of GitHub, press **Rescan**, read again.
   **Expected:** each line shows branch · last commit (such as "8 days ago") · **Public** or **Private** · remote. The **Will clone** row says "not cloned yet". A repository with no remote shows **Local only**. Signed out: no **Public / Private** and no error, and **Continue** still works.
   **Notes:** a repository whose last commit is over 12 months old shows warning-coloured text and the tooltip "No commits in over a year. Keep it in this workspace?".

### TC-REPO-15 What it is, typed by hand

**Setup:** as TC-REPO-14, setup chat skipped.
**Steps:**

1. Type a line in **What it is** for `api`. Type 110 characters in another row.
2. Press **Continue** with other rows empty.
   **Expected:** the typed row shows **Edited**. The box stops at 100 characters. Empty boxes do not block **Continue**.

### TC-REPO-16 Suggest with agent

**Setup:** as TC-REPO-14, setup chat skipped, an agent available.
**Steps:**

1. Read the top of the list.
2. Type your own text in **What it is** for `api`.
3. Press **Suggest with <agent>**.
   **Expected:** the line "5 repositories have no description. <agent> can read them and suggest one line each." shows (4 after step 2). After step 3 only empty boxes are filled, `api` keeps your text, new ones show **From chat**, and the line disappears once no box is empty.
   **Notes:** Aurox does not copy the README into the boxes.

### TC-REPO-17 Preview panel and Apply

**Setup:** as TC-REPO-16.
**Steps:**

1. Watch **Preview** while you edit **What it is** and a role.
2. Narrow the window.
3. Finish setup and **Apply**, then open `.workspace/instructions.md`.
   **Expected:** Preview updates at once. On a narrow window it sits under the list. Each repository line reads ``- `<path>` (<what>): ../<path> — <roles>. Clone from <remote> if missing.``, and ends with "Read its AGENTS.md first." only for a repository that has an `AGENTS.md`. No parentheses when **What it is** is empty; no "Clone from" when there is no remote.

### TC-REPO-18 Old instructions.md line is rewritten

**Setup:** a workspace applied before this change, with lines like ``- `api` — implementation``.
**Steps:** Open settings, change nothing in the file, make any small change and **Apply**.
**Expected:** the repository lines are rewritten once in the new form. Aurox does not report a hand edit.
