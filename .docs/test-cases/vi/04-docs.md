# Test case: Knowledge

Fixture (`/Volumes/Data/itsme/study/ai/owk-test-cases`, README trong folder đó):

- `one-repo/` single repo; `one-repo-docs/` là docs của nó, nằm ngoài root.
- `multi-repo/` có repo con api, sso, admin-web, mobile, multi-repo-docs (đang ở `main`); `multi-repo-sso-docs/` nằm ngoài root.
- Org: `https://github.com/awesome-boilerplate-develop/`. Repo docs: `owk-test-one-repo-docs`, `owk-test-multi-repo-docs`, `owk-test-multi-repo-sso-docs`.
- Branch: `owk-test-multi-repo-docs` có `team/booking` (thêm `teams/booking/sprint-notes.md`); `owk-test-multi-repo-sso-docs` có `draft/token-rotation`.

Nếu không ghi khác, workspace **chưa** setup và wizard đang ở **Knowledge**.

## Mục lục

**Cơ bản:** TC-DOCS-01 Personal docs luôn bật · TC-DOCS-02 Không điền gì = không có team knowledge · TC-DOCS-03 Điền ô nào cũng là có team knowledge · TC-DOCS-04 Single repo chỉ có whole-workspace
**Repository URL:** TC-DOCS-05 Already in this workspace · TC-DOCS-06 Clone into · TC-DOCS-07 Clone ở single repo · TC-DOCS-08 URL của chính repo ở single repo · TC-DOCS-09 Cảnh báo khác branch · TC-DOCS-10 Cùng branch không cảnh báo
**Link trang branch:** TC-DOCS-11 Link, repo đã có trong workspace · TC-DOCS-12 Link, repo chưa có · TC-DOCS-13 Link, single repo · TC-DOCS-14 Link gõ tay tách khi rời ô
**Local folder:** TC-DOCS-15 Trong workspace · TC-DOCS-16 Ngoài workspace · TC-DOCS-17 Choose folder…
**Đổi radio:** TC-DOCS-18 Đổi radio giữ chữ đã gõ · TC-DOCS-19 Chỉ lựa chọn đang chọn được lưu
**Theo repo:** TC-DOCS-20 Tick mở form trống · TC-DOCS-21 sso bằng URL (clone) · TC-DOCS-22 sso Local folder ngoài root · TC-DOCS-23 admin-web Local folder trong root · TC-DOCS-24 Repo chứa docs chung không liệt kê lại · TC-DOCS-25 instructions.md có link team knowledge
**Khác:** TC-DOCS-26 Dòng tóm tắt và vòng 1/2 · TC-DOCS-27 File cũ mở không đổi · TC-DOCS-28 Dòng "Team docs:" cũ được viết lại ở lần lưu kế tiếp

---

### TC-DOCS-01 Personal docs luôn bật

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Mở **Knowledge**.
**Kết quả mong đợi:** **Personal docs** có thẻ **Always on** và `.personal-docs/`; dòng "Stories, analysis, plans, NOW.md and evidence. Kept on this machine, out of the team’s Git." Không có công tắc tắt.

### TC-DOCS-02 Không điền gì = không có team knowledge

**Các bước:** Để trống **Team knowledge**, bấm **Continue**.
**Kết quả mong đợi:** không báo lỗi. Tóm tắt: "No team knowledge: agents read only personal docs." Trong danh sách bước, **Knowledge** hiện **1/2**. Review: "Personal docs · no team knowledge".

### TC-DOCS-03 Điền ô nào cũng là có team knowledge

**Các bước:** Chỉ gõ **Branch (optional)** `main` dưới **Whole workspace (optional)**.
**Kết quả mong đợi:** tóm tắt đổi thành "Team knowledge: whole workspace." Vòng **1/2** biến mất. (Continue có thể đòi URL còn thiếu: lỗi nằm dưới ô.)

### TC-DOCS-04 Single repo chỉ có whole-workspace

**Chuẩn bị:** `one-repo/`.
**Các bước:** Mở **Knowledge**.
**Kết quả mong đợi:** một form, không có tiêu đề **Whole workspace (optional)** và không có **Repo knowledge (optional)**.

### TC-DOCS-05 Already in this workspace

**Chuẩn bị:** `multi-repo/`.
**Các bước:** **Whole workspace**: **Repository URL** → `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`.
**Kết quả mong đợi:** chữ xanh "Already in this workspace: multi-repo-docs. Nothing to clone." Không có ô **Clone into**.

### TC-DOCS-06 Clone into

**Chuẩn bị:** `multi-repo/`.
**Các bước:** **Repo knowledge** → tick `sso` → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-sso-docs.git`, **Folder inside the repository (optional)** `docs`. Đi tới Review rồi Apply.
**Kết quả mong đợi:** **Clone into** ghi `owk-test-multi-repo-sso-docs` và gợi ý "Cloned on Apply into the folder below. Aurox adds it to this workspace’s repositories and to its block in .gitignore." Sau Apply, folder được clone vào root, đăng ký trong Aurox và có trong khối Aurox của `.gitignore`.

### TC-DOCS-07 Clone ở single repo

**Chuẩn bị:** `one-repo/`.
**Các bước:** **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-one-repo-docs.git`. Review và Apply.
**Kết quả mong đợi:** **Clone into** là `owk-test-one-repo-docs`; gợi ý nhắc `.git/info/exclude`. Apply ghi folder vào `.git/info/exclude` trước, rồi mới clone. `git status` chỉ báo `M AGENTS.md`.

### TC-DOCS-08 URL của chính repo ở single repo

**Chuẩn bị:** `one-repo/`.
**Các bước:** Dán URL của `owk-test-api` (chính repo).
**Kết quả mong đợi:** "Already in this workspace: this repository. Nothing to clone."

### TC-DOCS-09 Cảnh báo khác branch

**Chuẩn bị:** `multi-repo/`; `multi-repo-docs` đang checkout `main`.
**Các bước:** Dùng URL của TC-DOCS-05, **Branch (optional)** `team/booking`, **Folder** `teams/booking`.
**Kết quả mong đợi:** cảnh báo vàng: "multi-repo-docs is on main. Aurox does not switch branches; agents read what is checked out." Continue vẫn chạy. Sau Apply, repo vẫn ở `main`.

### TC-DOCS-10 Cùng branch không cảnh báo

**Các bước:** Như TC-DOCS-09 nhưng **Branch (optional)** là `main`.
**Kết quả mong đợi:** không có cảnh báo.

### TC-DOCS-11 Link, repo đã có trong workspace

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Dán `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs/tree/team/booking/teams/booking` vào **Repository URL** (whole workspace).
**Kết quả mong đợi:** Branch `team/booking`, Folder `teams/booking`, URL không còn phần `/tree/...`. Branch được đọc từ bản local. Hiện "Already in this workspace: multi-repo-docs." và cảnh báo khác branch.

### TC-DOCS-12 Link, repo chưa có trong workspace

**Chuẩn bị:** `multi-repo/`, tick `sso` ở **Repo knowledge**.
**Các bước:** Dán `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-sso-docs/tree/draft/token-rotation/docs/decisions`.
**Kết quả mong đợi:** Branch `draft/token-rotation`, Folder `docs/decisions` (thoạt đầu có thể tách đơn giản rồi tự sửa khi đọc xong tên branch từ server). Cần quyền GitHub vào repo private.

### TC-DOCS-13 Link, single repo

**Chuẩn bị:** `one-repo/`.
**Các bước:** Dán `https://github.com/awesome-boilerplate-develop/owk-test-one-repo-docs/tree/main/endpoints`.
**Kết quả mong đợi:** Branch `main`, Folder `endpoints`.

### TC-DOCS-14 Link gõ tay tách khi rời ô

**Các bước:** Bấm vào **Repository URL**, **gõ** (không dán) link của TC-DOCS-13 từng ký tự.
**Kết quả mong đợi:** trong lúc gõ, chữ giữ nguyên như bạn gõ. Khi bấm ra ngoài, nó tách thành URL, **Branch** và **Folder**.

### TC-DOCS-15 Local folder trong workspace

**Chuẩn bị:** `multi-repo/`.
**Các bước:** **Whole workspace** → **Local folder** → **Knowledge folder** `multi-repo-docs/teams/clinic-ops`.
**Kết quả mong đợi:** không có cảnh báo ngoài workspace. Review hiện đường dẫn tương đối. Sau Apply, `instructions.md` có `folder: multi-repo-docs/teams/clinic-ops`.

### TC-DOCS-16 Local folder ngoài workspace

**Chuẩn bị:** `one-repo/`.
**Các bước:** **Local folder** → gõ đường dẫn tuyệt đối của `one-repo-docs/`.
**Kết quả mong đợi:** cảnh báo "This folder is outside the workspace. Agents may need permission to read it." Sau Apply, `instructions.md` có `externalFolder: <đường dẫn tuyệt đối>`, và bản xem trước Agent Instructions ghi "outside the workspace".

### TC-DOCS-17 Choose folder…

**Các bước:** **Local folder** → **Choose folder…**, chọn `multi-repo-sso-docs/` (multi-repo, repo `sso`).
**Kết quả mong đợi:** đường dẫn điền vào **Knowledge folder**. Chọn folder trong workspace thì lưu tương đối. Trên remote host, hộp chọn hiện folder của host đó.

### TC-DOCS-18 Đổi radio giữ chữ đã gõ

**Các bước:** **Whole workspace**: gõ URL và branch; đổi sang **Local folder**; gõ một folder; đổi lại **Repository URL**; rồi đổi sang **Local folder** lần nữa.
**Kết quả mong đợi:** mỗi lần chữ bạn đã gõ ở đó đều quay lại. Cũng đúng ở form của một repo và ở single repo.

### TC-DOCS-19 Chỉ lựa chọn đang chọn được lưu

**Các bước:** Sau TC-DOCS-18 kết thúc ở **Local folder**, đi tới Review.
**Kết quả mong đợi:** Review chỉ hiện local folder. Mở lại **Knowledge** thì radio đang ở **Local folder**.

### TC-DOCS-20 Tick mở form trống

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Tick `api`, điền URL, bỏ tick `api`, tick lại.
**Kết quả mong đợi:** form trống (chọn **Repository URL**, mọi ô rỗng). Repo mới tick mà chưa có chữ vẫn là "không có docs".

### TC-DOCS-21 sso bằng URL (clone)

**Các bước:** Xem TC-DOCS-06 rồi Apply.
**Kết quả mong đợi:** `instructions.md` có `docs:` dưới `sso` với url, kèm branch/path nếu đã đặt; bản clone tồn tại; khối Aurox của `.gitignore` có liệt kê.

### TC-DOCS-22 sso Local folder ngoài root

**Các bước:** Tick `sso` → **Local folder** → gõ đường dẫn tuyệt đối của `multi-repo-sso-docs/docs` (hoặc dùng **Choose folder…**). Apply.
**Kết quả mong đợi:** cảnh báo ngoài workspace; lưu `externalFolder`. Local folder không có ô branch.

### TC-DOCS-23 admin-web Local folder trong root

**Các bước:** Tick `admin-web` → **Local folder** `multi-repo-docs/teams/clinic-ops`.
**Kết quả mong đợi:** lưu tương đối; không có cảnh báo.

### TC-DOCS-24 Repo chứa docs chung không liệt kê lại

**Các bước:** Đặt **Whole workspace** là URL của TC-DOCS-05 rồi xem **Repo knowledge**.
**Kết quả mong đợi:** `multi-repo-docs` không có trong danh sách.

### TC-DOCS-25 instructions.md có link team knowledge

**Các bước:** Sau Apply với TC-DOCS-05 và TC-DOCS-23, mở `.workspace/instructions.md` (hoặc bản xem trước **Agent Instructions**).
**Kết quả mong đợi:** có dòng **Team knowledge:** ngay dưới **Personal docs:**, và `· repo knowledge:` kèm link ở dòng repo `admin-web`.

### TC-DOCS-26 Dòng tóm tắt và vòng 1/2

**Các bước:** Chỉ đặt whole workspace; rồi thêm một repo; rồi bỏ form whole workspace và giữ một repo; rồi bỏ hết.
**Kết quả mong đợi:** "Team knowledge: whole workspace." / "Team knowledge: whole workspace + 1 repository." / "Repo knowledge: 1 repository." / "No team knowledge…", mỗi dòng (trừ dòng cuối) kèm "Read-only; Aurox never changes or checks them out." Danh sách bước chỉ hiện **1/2** (nửa xanh, nửa vàng) khi không có team knowledge.

### TC-DOCS-27 File cũ mở không đổi

**Chuẩn bị:** workspace đã apply mà `instructions.md` có một `docs.team` kiểu cũ (setup trước khi đổi thiết kế).
**Các bước:** Mở trang cài đặt, rồi **Update with wizard** → **Knowledge**, bấm **Continue** tới **Review & Apply**.
**Kết quả mong đợi:** docs cũ hiện như **Whole workspace**. Apply mà không sửa gì thì không ghi gì.

### TC-DOCS-28 Dòng "Team docs:" cũ được viết lại ở lần lưu kế tiếp

**Chuẩn bị:** workspace đã apply mà `.workspace/instructions.md` được ghi trước khi đổi tên: có dòng `Team docs:` và `· team docs:` ở một dòng repo.
**Các bước:**

1. Mở trang cài đặt, vào **Knowledge**. Đọc các nhãn.
2. Đổi branch của form whole workspace rồi bấm **Apply changes**.
3. Mở `.workspace/instructions.md`.

**Kết quả mong đợi:** bước 1: nhãn là **Team knowledge** và **Repo knowledge**, không còn chữ "docs". Bước 2: Apply thành công, không bị từ chối như file bị sửa tay. Bước 3: dòng giờ bắt đầu bằng `Team knowledge:`, dòng repo ghi `· repo knowledge:`. Các ghi chú khác của bạn trong file vẫn còn.
**Ghi chú:** đổi knowledge của một repo cũng cho kết quả như vậy. Phần còn lại của file không đổi. **Personal docs:** giữ nguyên tên.
