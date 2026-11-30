# Add Workspace + Project Setup

Spec nhỏ theo chức năng · Chờ review · Thay phần W02/W03 và cây `.project-docs/` ở mục 5 của [spec tổng](2026-11-29-orca-project-workflow-design.md)

**Mốc giao diện** · [Prototype](workspace-kit-prototype.html). Bấm **+** trên header → chọn **acme-shop** → đi hết Project Setup → Apply (thử Run in background). Chọn **storefront-web** để xem Project Setup của workspace một repo.

**Mục trong plan** · 1.2 Add Workspace, 1.7 Setup và repo discovery, 1.8 Default coding agent, 1.9 Project Docs root, 1.11 phần đăng ký repo con. Bước Work Source dùng phần kết nối của 5.4–5.5e. Mục 1.1 và 1.3 nằm ở [spec Workspace Tabs](2026-11-30-workspace-tabs-context.md).

## 1. Quyết định đã chốt

| #   | Quyết định                                                                                                                                                                                                                                                                                                                                                                                          | Lý do                                                                                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Workspace là một **Repo của Orca đặt ở folder gốc**: `kind: git` nếu root là repo git, `kind: folder` nếu không. Không dùng ProjectGroup.                                                                                                                                                                                                                                                           | Tài liệu và skill nằm ở root. ProjectGroup tách repo con thành project riêng, agent chạy trong repo con không thấy skill ở root.                                                                                                                                                                      |
| D2  | Agent luôn mở với cwd là root của workspace. Repo con là thư mục con mà agent đi vào.                                                                                                                                                                                                                                                                                                               | Claude Code chỉ tìm skill ngược lên tới repository root. Repo con có `.git` riêng nên chặn việc tìm lên root.                                                                                                                                                                                         |
| D3  | Workflow không ghi gì vào repo con. Ngoại lệ: khối Orca một dòng trong `AGENTS.md` của workspace một repo (D9), và Publish sang team docs ở Phase 3 khi member bấm.                                                                                                                                                                                                                                 | Repo con chỉ có code.                                                                                                                                                                                                                                                                                 |
| D4  | Tool dùng được cho nhiều dự án. Mọi thứ đều phát hiện tự động hoặc cấu hình được, không giả định theo A1H.                                                                                                                                                                                                                                                                                          | A1H chỉ là workspace mẫu.                                                                                                                                                                                                                                                                             |
| D5  | Add Workspace chỉ chọn folder, **không ghi gì xuống ổ đĩa**. Mọi thao tác ghi dồn về bước Apply của Project Setup.                                                                                                                                                                                                                                                                                  | Chọn nhầm folder không để lại file.                                                                                                                                                                                                                                                                   |
| D6  | Setup **bắt buộc dùng AI**. Agent lấy từ các agent đang bật trong Orca, không có bước "connect" riêng.                                                                                                                                                                                                                                                                                              | Folder trống chỉ setup được bằng cách chat danh sách repo. Orca đã quản lý agent ở cấp app.                                                                                                                                                                                                           |
| D7  | AI chỉ hiểu và đề xuất. **Orca thực thi** (clone, `git init`, ghi file, lưu kết nối board) sau khi member duyệt.                                                                                                                                                                                                                                                                                    | Duyệt trước rồi mới ghi. Phần thực thi cố định và giống nhau với mọi agent.                                                                                                                                                                                                                           |
| D8  | Phần của Orca tách thành hai folder ở root. **`.workspace/`** là setting của workspace: `instructions.md` (frontmatter là cấu hình, phần thân là chỉ dẫn cho agent) và `rules/`. **`.personal-docs/`** là tài liệu cá nhân: stories, analysis, plan, NOW.md, evidence. Tên hai folder cố định. Hai kiểu workspace dùng cùng cấu trúc.                                                               | Rõ nghĩa: một bên là setting, một bên là tài liệu. Cố định tên để Orca và agent luôn tìm được cấu hình.                                                                                                                                                                                               |
| D9  | `AGENTS.md` ở root có **một khối Orca ở đầu file**, chỉ một câu lệnh: đọc `.workspace/instructions.md` trước khi làm bất cứ việc gì. Áp dụng cho cả workspace một repo, dù `AGENTS.md` khi đó là file của team và khối sẽ hiện trong `git status`. **Không tạo `CLAUDE.md`.** Mọi phiên do Orca mở (Analyze, task, work tab) đều chèn câu "Read `.workspace/instructions.md` first" vào đầu prompt. | Khối ngắn, gần như không bao giờ đổi, ít nhiễu với repo của team. Câu lệnh ở đầu file phủ được phiên tự gõ trong terminal. Prompt của Orca đảm bảo cho phiên do Orca mở. Không có chuẩn `AGENTS.local.md`; `CLAUDE.local.md` và `AGENTS.override.md` đều làm mất `AGENTS.md` của team nên không dùng. |
| D10 | Rule theo chủ đề nằm trong `.workspace/rules/`, được liệt kê trong phần thân của `instructions.md`. Luật an toàn luôn áp dụng thì giữ trong `AGENTS.md` (chỉ với workspace nhiều repo).                                                                                                                                                                                                             | File được link không tự nạp, nên luật an toàn không tách ra.                                                                                                                                                                                                                                          |
| D11 | Không có danh sách knowledge riêng. Chỉ dẫn tài liệu là **doc link** trong phần thân của `instructions.md`.                                                                                                                                                                                                                                                                                         | Một nguồn duy nhất. Danh sách cho Analyze preview (2.4) suy ra từ các link này.                                                                                                                                                                                                                       |
| D12 | Personal docs luôn có. Team docs tùy chọn, **chỉ đọc** ở giai đoạn này.                                                                                                                                                                                                                                                                                                                             | Publish sang team docs làm ở Phase 3.                                                                                                                                                                                                                                                                 |
| D13 | **Work Source** (kết nối board) là bước tùy chọn của Project Setup, chỉ đọc, một board cho mỗi workspace. Credential do Orca lưu trên máy, không ghi vào file nào trong workspace.                                                                                                                                                                                                                  | Spec C01–C05.                                                                                                                                                                                                                                                                                         |
| D14 | Repo con (clone mới hoặc quét thấy có sẵn) được **đăng ký với Orca như project bình thường, không ẩn**.                                                                                                                                                                                                                                                                                             | Orca có ID repo để dùng Source Control, Checks, worktree và tạo PR gốc cho từng repo con. Thanh trái đã ẩn danh sách Projects. Chốt câu (a)/(b) của 1.11.                                                                                                                                             |
| D15 | Có hai kiểu workspace: **nhiều repo** (root là folder thường, hoặc root có repo con) và **một repo** (root là repo git và không có repo con). Cả hai đều đi qua Project Setup, các bước khác nhau theo mục 3.                                                                                                                                                                                       | Workspace một repo có root là repo của team, nên phần cá nhân phải ở lại trên máy.                                                                                                                                                                                                                    |
| D16 | Lần đầu mở fork, mỗi repo cũ không nằm trong folder của workspace khác tự thành một tab, mang nhãn **Setup**, chưa ghi file nào. ProjectGroup thành workspace nhiều repo với root là `parentPath`. Folder workspace kiểu cũ không thành tab, vẫn tìm được bằng Search.                                                                                                                              | Fork chỉ còn chế độ workflow, nên project cũ phải có chỗ trong giao diện mới.                                                                                                                                                                                                                         |
| D17 | Project Setup là **một work tab**, không phải hộp thoại. Đi khỏi tab thì tự dừng và giữ câu trả lời; Apply có thể chạy nền.                                                                                                                                                                                                                                                                         | STYLEGUIDE: `Dialog` chỉ dành cho quyết định chặn. Setup dài, có chat và clone nhiều phút, member cần xem file trong lúc làm.                                                                                                                                                                         |
| D18 | **Đường đi chính ngắn:** nhiều repo là Start → Repositories → Rules (tùy chọn) → Work Source (tùy chọn) → Review & Apply; một repo là Repository → Rules → Work Source → Review & Apply. Workspace Git (hoặc Local files), Docs và Agent Instructions là các mục của Review, có giá trị mặc định và nút **Change**. Không có bước Choose AI.                                                        | Rubric của Orca: thao tác thường dùng hoàn thành trong 1–2 bước khi app đã đủ thông tin.                                                                                                                                                                                                              |
| D19 | Nút **Continue** không bao giờ bị khóa im lặng. Bấm khi còn thiếu thì hiện lý do và cách làm ngay đầu màn. Lỗi của từng trường nằm ngay dưới trường đó.                                                                                                                                                                                                                                             | Skill ui-ux-pro-max: _Submit Button Not Pre-Disabled_, _Error Placement_.                                                                                                                                                                                                                             |

**Hoãn lại:** worktree của repo con nằm ngoài root, nên mất `.workspace/` và skill ở root. Chốt ở Phase 4.

## 2. Add Workspace (W02)

| Thành phần                   | Hành vi                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **+** sau tab workspace cuối | Mở hộp chọn folder gốc của Orca (`repos:pickFolder`). Remote host dùng trình duyệt thư mục từ xa sẵn có.                                                                                                                                                                                                                                          |
| Folder đã là workspace       | Chuyển sang workspace đó, không tạo thêm, báo _"already a workspace"_.                                                                                                                                                                                                                                                                            |
| Folder mới                   | Xác định kiểu workspace (D15) bằng cách kiểm `git rev-parse --show-toplevel` và quét nhanh repo con. Thêm Repo ở root bằng `addRepoPath`. Nếu folder là thư mục con của một repo git khác thì thêm dạng `folder`, không để Orca đăng ký repo cha. Tab mới hiện ngay với nhãn **Setting up**, và work tab **Project Setup** mở ở chế độ hướng dẫn. |
| Cancel ở hộp chọn folder     | Giữ nguyên workspace đang xem.                                                                                                                                                                                                                                                                                                                    |

## 3. Project Setup (W03)

| Workspace nhiều repo                                                                          | Workspace một repo                                                              |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Start** → **Repositories** → Rules (tùy chọn) → Work Source (tùy chọn) → **Review & Apply** | **Repository** → Rules (tùy chọn) → Work Source (tùy chọn) → **Review & Apply** |

Chung cho cả hai:

- Project Setup mở thành **work tab** trong vùng giữa (D17). Thanh bên trái của tab có tên, đường dẫn, ô chọn **Setup AI** và danh sách bước; bấm vào bước đã qua để quay lại.
- Đi sang mục menu khác, tab khác hoặc workspace khác thì setup tự dừng: chưa ghi gì, câu trả lời được giữ, tab workspace mang nhãn **Setup**, Overview có banner **Finish setup**. **Finish later** làm điều tương tự.
- **Continue** luôn bấm được (D19). Thiếu dữ liệu thì hiện lý do ngay đầu màn, ví dụ _"Add at least one repository: paste links or describe the workspace in the chat, then Send. Or Rescan the folder."_
- Bước tùy chọn bị bỏ qua hiện **Skipped** màu vàng trong danh sách bước, kèm một dòng hệ quả trong màn. Nút ở chân màn là **Skip step**; chọn _Skip · connect later_ trong Work Source cũng tính là bỏ qua.
- Workspace Git (hoặc Local files), Docs và Agent Instructions là **màn chi tiết** mở từ nút **Change** ở Review; nút chính khi đó là **Back to review**.
- Sau lần setup đầu, menu **Project Setup** mở trang gồm các khối. Mỗi khối có **Edit** mở đúng bước hoặc màn chi tiết; nút Finish later đổi thành **Close**.

### 3.1 Setup AI

- Ô chọn ở thanh bên trái của tab, chọn sẵn agent mặc định của Orca. Nút **Change AI** trong khung chat đưa focus về ô này.
- Danh sách là các agent phát hiện được trên host, trừ agent bị tắt trong Orca. Orca chỉ biết trạng thái đăng nhập của Claude và Codex, nên agent khác ghi **detected**, không ghi "signed in". Agent đã biết là chưa đăng nhập thì không chọn được.
- Không có agent nào dùng được thì tab hiện trạng thái rỗng có link **Orca Agent Settings**, không đi tiếp được.
- Công tắc **Use … as this workspace's default agent** nằm ở Review. Mặc định tắt: `defaultAgent: inherit`.

### 3.2 Start (chỉ workspace nhiều repo)

- Quét folder trước và hiện kết quả, có **Rescan**.
- Khung chat với agent đã chọn, chạy ở root. **Enter** gửi, **Shift+Enter** xuống dòng; **Send** là nút phụ để chỉ có một nút chính trên màn. Folder có repo thì chat là tùy chọn, folder trống thì phải chat mới có plan.
- Agent trả về một **setup plan**: repo, URL, nhánh, thư mục, role, team docs. Bấm **Review plan →** để sang Repositories.
- Khung chat làm ở bước triển khai 6, sau spike. Trước đó bước này chỉ có kết quả quét.

### 3.3 Repositories (chỉ workspace nhiều repo)

- Quét repo con ở mọi độ sâu, kể cả khi root là repo git và repo con đã bị ignore. Cần mở rộng `scanNestedRepos`.
- Role mặc định: implementation, runtime-verification, automation, reference. Một repo giữ được nhiều role. Bộ role cấu hình được.
- Nhãn trạng thái: **Rule match**, **From chat**, **Will clone**, **Review**.

### 3.3b Repository (chỉ workspace một repo)

- Hiện repo, nhánh, remote và role (mặc định implementation). Không có chat thêm repo.
- Nếu folder cha có repo anh em thì gợi ý _"Add the parent folder as a multi-repo workspace?"_.

### 3.4 Rules (tùy chọn)

1. **Scan & suggest:**
   - Workspace nhiều repo có `AGENTS.md` dài: AI đề xuất cho từng mục một trong bốn hướng: **Keep in AGENTS.md**, **Move to .workspace/rules/**, **Doc link**, **Merge into skill**.
   - Workspace một repo, hoặc chưa có `AGENTS.md`: **không có Organize**. AI đọc repo và setup plan để gợi ý rule khởi đầu dưới dạng câu hỏi. Trước khi quét, bước này hiện nhãn _Suggested: skip_.
2. **Hỏi đáp:** AI hỏi lần lượt, kèm lựa chọn bấm được, có đánh dấu lựa chọn đề xuất. Member có thể tự gõ câu trả lời.
3. **Tự thêm rule:** member gõ rule bằng lời của mình. Agent xếp rule vào core `AGENTS.md` (luật an toàn, chỉ với workspace nhiều repo), vào mục **Always** của `instructions.md` (luật an toàn, workspace một repo), vào một file rule đã có, hoặc tạo file mới trong `.workspace/rules/` kèm dòng _when_.
4. Hiện số liệu, danh sách **Rules from chat**, và bảng quyết định đổi được ở từng dòng.
5. Liệt kê các file luật đang có và agent nào đọc file nào.

Hỏi đáp và chat làm ở bước triển khai 6. Trước đó bước này chỉ có bảng quyết định.

### 3.5 Work Source (tùy chọn)

- Tự gợi ý nhà cung cấp, organization và project từ remote của các repo, kèm dòng **Detected** ghi rõ lý do.
- Nút gạt `Skip · connect later | Connect board`.
- Azure DevOps (Services: Organization URL + phiên `az`; Server: Collection URL + PAT) hoặc Jira (Cloud: site URL + email + API token; Self-hosted: server URL + PAT). Verify rồi **Choose board scope**.
- Lỗi verify nằm **ngay dưới trường** liên quan (URL, email, token), được đọc bởi trình đọc màn hình. Cạnh ô token có link **Create token ↗** tới trang tạo token của nhà cung cấp.
- Bấm Continue khi đang kết nối dở thì hiện _"Finish connecting the board, or choose Skip · connect later."_
- Bước này chỉ hiện khi Phase 5 có ít nhất một nhánh chạy được.

### 3.6 Review & Apply

**Các mục của Review**, mỗi mục một dòng tóm tắt và nút **Change**:

| Mục                            | Tóm tắt mặc định                                                                                                          | Màn chi tiết khi bấm Change                                                                                                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Workspace Git** (nhiều repo) | Root chưa có git: `git init` (local) và `.gitignore` cho repo con. Root có git: số commit, repo mới thêm vào ignore.      | Bật/tắt `git init`; xem khối `.gitignore`; báo rule trỏ tới thư mục không còn tồn tại; nhắc backup khi không có remote.                                                                                                                                                           |
| **Local files** (một repo)     | `.workspace/` và `.personal-docs/` được giữ ngoài git bằng `.git/info/exclude`.                                           | Xem khối `.git/info/exclude`. `.gitignore` của repo không bị đụng tới.                                                                                                                                                                                                            |
| **Docs**                       | `.personal-docs/` · team docs nếu có.                                                                                     | Personal docs cố định ở `.personal-docs/`. Team docs: nút gạt `Skip \| Use team docs`, ba nguồn (workspace repo, clone from URL, local folder); khác nhánh thì cảnh báo, không tự checkout; folder ngoài root thì cảnh báo agent cần được cấp quyền đọc thêm.                     |
| **Agent instructions**         | Khối một dòng ở `AGENTS.md`, số rule và doc link trong `instructions.md`, cảnh báo nếu Claude Code sẽ bỏ qua `AGENTS.md`. | Xem trước khối `AGENTS.md` và phần thân `instructions.md`. Workspace một repo: cảnh báo _"AGENTS.md is tracked by this repository; the Orca block shows in git status"_. Kiểm `CLAUDE.md`/`CLAUDE.local.md`, đề xuất thêm `@AGENTS.md`; cảnh báo khi Claude Code cũ hơn v2.1.277. |
| **Board**                      | Tóm tắt kết nối, hoặc _Not connected_.                                                                                    | Mở bước Work Source.                                                                                                                                                                                                                                                              |
| **Default agent**              | Công tắc **Use … as this workspace's default agent**.                                                                     | —                                                                                                                                                                                                                                                                                 |

**Apply:**

- Liệt kê từng việc sẽ làm (Clone, Run, Create, Modify) và nội dung `.workspace/instructions.md`.
- Thứ tự với workspace nhiều repo: clone repo, clone team docs, `git init` và `.gitignore`, lưu kết nối board, `.personal-docs/`, `.workspace/instructions.md`, `.workspace/rules/`, sửa skill, `AGENTS.md`.
- Thứ tự với workspace một repo: `.git/info/exclude`, lưu kết nối board, `.personal-docs/`, `.workspace/`, `AGENTS.md`.
- Clone hiện giai đoạn (ví dụ _receiving objects_) theo tiến độ thật của `git clone --progress`.
- **Run in background:** member đi làm việc khác, tab workspace mang nhãn **Applying…**, Overview có banner **View progress**. Xong thì có toast; có bước lỗi thì banner **Needs attention** dẫn về đúng chỗ lỗi.
- Việc lỗi giữ thông báo ngay tại dòng đó, có **Retry**, **Open terminal at root** (để đăng nhập git hay sửa môi trường) và **Skip**. Việc đã xong không chạy lại.
- Xong hết thì nút đổi thành **Done**: tab bỏ nhãn, Overview hiện đúng kết quả.
- Mọi thao tác chạy qua runtime của Orca, nên dùng được cả với workspace trên remote host.

Orca không bao giờ commit hay push.

### 3.7 Bàn phím và trợ năng

Dựng bằng primitive shadcn của Orca để có sẵn focus, phím và vai trò:

- Mở Project Setup thì focus vào ô chat (Start) hoặc nút chính của màn. Enter kích hoạt nút chính, Esc tương đương Finish later.
- Công tắc dùng `Switch`, các lựa chọn dạng chip dùng `ToggleGroup`, ô chọn agent dùng `Select`.
- Lỗi dùng `aria-invalid` và `aria-describedby` trỏ tới thông báo; thông báo chặn ở đầu màn dùng `role="alert"`.
- Tiến độ Apply có tên cho trình đọc màn hình; kết quả cuối được thông báo một lần, không thông báo từng dòng.

## 4. Định dạng file

```text
<root>/
├── AGENTS.md                  ← khối Orca ở đầu file
├── .workspace/
│   ├── instructions.md        ← frontmatter: cấu hình; phần thân: chỉ dẫn do Orca sinh
│   └── rules/
├── .personal-docs/            ← stories/, analysis, plan, NOW.md, evidence
└── .gitignore                 ← chỉ workspace nhiều repo: khối Orca
```

### Khối Orca trong `AGENTS.md`

```markdown
<!-- orca-workspace:begin — managed by Orca -->

**Before doing anything else:** if `.workspace/instructions.md` exists, read it first. It lists this workspace's repositories, rules and personal docs, and its rules override general habits.
<!-- orca-workspace:end -->
```

Chèn ở đầu file. Mỗi lần lưu chỉ ghi lại phần trong hai dấu đánh dấu. Chạy lại không sinh thêm khối. Nếu khối mất (ví dụ sau khi pull), lần sau mở workspace Orca chèn lại.

### `.workspace/instructions.md`

```markdown
---
schemaVersion: 1
kind: multi-repo # hoặc single-repo
docs:
  team: # null khi skip
    repo: Mcare21.AgenticAI.V2 # hoặc folder: <path>; Clone from URL có thêm url:
    branch: custom/team-8
    path: team-8
workSource: # null khi skip; không chứa credential
  provider: azure-devops
  hosting: services
  url: https://dev.azure.com/CASoftwareDevelopment
  project: MCare21DevOps
  team: Scrum Team 8
  board: Stories
  access: read-only
defaultAgent: inherit
roles: [implementation, runtime-verification, automation, reference]
repos:
  - path: MCare21_Shell # tương đối với root, dấu /
    roles: [implementation]
---

<!-- orca-workspace:begin — generated from the settings above -->

# A1H workspace

Personal docs: [.personal-docs/](../.personal-docs/) — stories, analysis, plans, NOW.md, evidence

## Repositories

- `MCare21_Shell` — implementation
- …

## Rules — open the file when the situation matches

- [rules/code-conventions.md](rules/code-conventions.md) — When writing or reviewing code …

## Docs — open when the situation matches

- [.business-docs/INDEX.md](../.business-docs/INDEX.md) — Ticket specs by sprint …
- [Mcare21.AgenticAI.V2/team-8](../Mcare21.AgenticAI.V2/team-8) — Team docs (branch custom/team-8) …

<!-- orca-workspace:end -->

<phần ghi chú tự do của member, Orca không sửa>
```

- Frontmatter là nguồn dữ liệu. Phần thân trong khối đánh dấu do Orca sinh lại mỗi khi lưu Project Setup. Phần ngoài khối là của member.
- Đường dẫn lưu tương đối, dùng dấu `/`. Main hoặc runtime mới resolve ra đường dẫn thật.

### File rule (`.workspace/rules/*.md`)

```markdown
---
when: When writing or reviewing code: English comments and names, Material classes
---

<nội dung rule>
```

### Khối Orca trong `.gitignore` (workspace nhiều repo)

Gồm các repo con và bộ mẫu chung cho file bí mật và file cá nhân: `.env`, `.env.*`, `!.env.example`, `*.local.*`, `.claude/settings.local.json`. Không đụng tới phần còn lại của file.

## 5. Điểm kỹ thuật còn mở

Điểm tích hợp với Orca (thêm repo, quét repo con, ghi file, git, agent, credential) nằm ở mục 2 của [Phase 1 · Plan triển khai](../plans/2026-11-30-phase1-implementation.md). Còn hai câu sẽ trả lời bằng spike của bước triển khai 6: khung chat trong Project Setup dùng phiên agent gốc như thế nào, và agent trả setup plan về cho Orca ra sao.

## 6. Nghiệm thu

- **P1** · Add Workspace trên folder trống, folder có repo chưa có git, A1H, và một repo đơn đều mở được đúng Project Setup. Cancel, Finish later hay đi sang màn khác không ghi gì. Mở lại thì còn nguyên câu trả lời.
- **P2** · Folder trống: Apply clone đủ repo. Một repo clone lỗi thì Retry được và không clone lại các repo đã xong.
- **P3** · A1H: quét thấy đủ 9 repo dù root có git và các repo con bị ignore.
- **P4** · Không có agent nào dùng được thì Project Setup hiện trạng thái rỗng có link Orca Agent Settings. Đổi Setup AI thì khung chat ở Start và Rules dùng agent mới.
- **P5** · Apply hai lần liên tiếp không sinh thêm khối Orca, không lặp dòng trong `.gitignore`, `.git/info/exclude` hay `AGENTS.md`.
- **P6** · Sau Apply, một phiên Claude Code và một phiên Codex mở bằng tay ở root đều đọc `.workspace/instructions.md` trước. Phiên do Orca mở thì luôn đọc.
- **P7** · Không có file nào trong repo con bị tạo hay sửa, trừ các repo được clone.
- **P8** · Workspace trên remote host chạy được cùng luồng.
- **P9** · Work Source: verify lỗi giữ form để thử lại. Không có credential nào xuất hiện trong file của workspace.
- **P10** · Edit một khối từ trang Project Setup chỉ ghi lại phần của khối đó.
- **P11** · Workspace một repo: sau Apply, `git status` chỉ báo `AGENTS.md`. `.workspace/` và `.personal-docs/` không hiện.
- **P12** · Lần đầu mở fork trên profile có sẵn project: mỗi repo cũ thành một tab nhãn Setup, ProjectGroup thành workspace nhiều repo, không có file nào bị ghi.
- **P13** · Workspace như A1H (đã phát hiện đủ repo) đi hết setup chỉ qua Start → Repositories → Review & Apply.
- **P14** · Bấm Continue khi còn thiếu luôn hiện lý do; không có nút chính nào bị khóa mà không giải thích.
- **P15** · Run in background: dùng được phần còn lại của app trong lúc Apply; lỗi khi đang chạy nền hiện banner Needs attention và mở lại đúng dòng lỗi.

## 7. Ngoài phạm vi

Publish sang team docs (Phase 3). Analyze preview (Phase 2.4). Launch trong worktree (Phase 4). Đọc work item, My Work, cache và offline của Board (5.6–5.9).
