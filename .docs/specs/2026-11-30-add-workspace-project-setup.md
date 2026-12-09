# Add Workspace + Project Setup

Spec nhỏ theo chức năng · Chờ review · Thay phần W02/W03 và cây `.project-docs/` ở mục 5 của [spec tổng](2026-11-29-orca-project-workflow-design.md)

**Mốc giao diện** · [Prototype](workspace-kit-prototype.html). Bấm **+** trên header → chọn **acme-shop** → đi hết Project Setup → Apply (thử Run in background). Chọn **storefront-web** để xem Project Setup của workspace một repo.

**Mục trong plan** · 1.2 Add Workspace, 1.7 Setup và repo discovery, 1.8 Default coding agent, 1.9 Project Docs root, 1.11 phần đăng ký repo con. Bước Work Source dùng phần kết nối của 5.4–5.5e. Mục 1.1 và 1.3 nằm ở [spec Workspace Tabs](2026-11-30-workspace-tabs-context.md).

## 1. Quyết định đã chốt

| #   | Quyết định                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Lý do                                                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Workspace là một **Repo của Orca đặt ở folder gốc**: `kind: git` nếu root là repo git, `kind: folder` nếu không. Không dùng ProjectGroup.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Tài liệu và skill nằm ở root. ProjectGroup tách repo con thành project riêng, agent chạy trong repo con không thấy skill ở root.                                                                                                                                                                      |
| D2  | Agent luôn mở với cwd là root của workspace. Repo con là thư mục con mà agent đi vào.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Claude Code chỉ tìm skill ngược lên tới repository root. Repo con có `.git` riêng nên chặn việc tìm lên root.                                                                                                                                                                                         |
| D3  | Workflow không ghi gì vào repo con. Ngoại lệ: khối Orca một dòng trong `AGENTS.md` của workspace một repo (D9), và Publish sang team knowledge ở Phase 3 khi member bấm.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Repo con chỉ có code.                                                                                                                                                                                                                                                                                 |
| D4  | Tool dùng được cho nhiều dự án. Mọi thứ đều phát hiện tự động hoặc cấu hình được, không giả định theo A1H.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | A1H chỉ là workspace mẫu.                                                                                                                                                                                                                                                                             |
| D5  | Add Workspace chỉ chọn folder, **không ghi gì xuống ổ đĩa**. Mọi thao tác ghi dồn về bước Apply của Project Setup. **Ngoại lệ duy nhất:** bản nháp của agent trong `.workspace/setup/` (mục 3.12), Orca xóa khi Cancel hoặc khi Apply xong.                                                                                                                                                                                                                                                                                                                                                                                                 | Chọn nhầm folder không để lại file.                                                                                                                                                                                                                                                                   |
| D6  | Setup **bắt buộc dùng AI**. Agent lấy từ các agent đang bật trong Orca, không có bước "connect" riêng.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Folder trống chỉ setup được bằng cách chat danh sách repo. Orca đã quản lý agent ở cấp app.                                                                                                                                                                                                           |
| D7  | AI chỉ hiểu và đề xuất. **Orca thực thi** (clone, `git init`, ghi file, lưu kết nối board) sau khi member duyệt.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Duyệt trước rồi mới ghi. Phần thực thi cố định và giống nhau với mọi agent.                                                                                                                                                                                                                           |
| D8  | Phần của Orca tách thành hai folder ở root. **`.workspace/`** là setting của workspace: `instructions.md` (frontmatter là cấu hình, phần thân là chỉ dẫn cho agent) và `rules/`. **`.personal-docs/`** là tài liệu cá nhân: stories, analysis, plan, NOW.md, evidence. Tên hai folder cố định. Hai kiểu workspace dùng cùng cấu trúc.                                                                                                                                                                                                                                                                                                       | Rõ nghĩa: một bên là setting, một bên là tài liệu. Cố định tên để Orca và agent luôn tìm được cấu hình.                                                                                                                                                                                               |
| D9  | `AGENTS.md` ở root có **một khối Orca ở đầu file**, chỉ một câu lệnh: đọc `.workspace/instructions.md` trước khi làm bất cứ việc gì. Áp dụng cho cả workspace một repo, dù `AGENTS.md` khi đó là file của team và khối sẽ hiện trong `git status`. **Không tạo `CLAUDE.md`.** Mọi phiên do Orca mở (Analyze, task, work tab) đều chèn câu "Read `.workspace/instructions.md` first" vào đầu prompt.                                                                                                                                                                                                                                         | Khối ngắn, gần như không bao giờ đổi, ít nhiễu với repo của team. Câu lệnh ở đầu file phủ được phiên tự gõ trong terminal. Prompt của Orca đảm bảo cho phiên do Orca mở. Không có chuẩn `AGENTS.local.md`; `CLAUDE.local.md` và `AGENTS.override.md` đều làm mất `AGENTS.md` của team nên không dùng. |
| D10 | Rule theo chủ đề nằm trong `.workspace/rules/`, được liệt kê trong phần thân của `instructions.md`. Luật an toàn luôn áp dụng thì giữ trong `AGENTS.md` (chỉ với workspace nhiều repo).                                                                                                                                                                                                                                                                                                                                                                                                                                                     | File được link không tự nạp, nên luật an toàn không tách ra.                                                                                                                                                                                                                                          |
| D11 | Không có danh sách knowledge riêng. Chỉ dẫn tài liệu là **doc link** trong phần thân của `instructions.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Một nguồn duy nhất. Danh sách cho Analyze preview (2.4) suy ra từ các link này.                                                                                                                                                                                                                       |
| D12 | Personal docs luôn có. Team knowledge tùy chọn (kiến thức chung của workspace và kiến thức riêng từng repo), **chỉ đọc** ở giai đoạn này.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Publish sang team knowledge làm ở Phase 3.                                                                                                                                                                                                                                                            |
| D13 | **Work Source** (kết nối Kanban) là bước tùy chọn của Project Setup, chỉ đọc. **Mỗi workspace một kết nối** (một tài khoản của một nguồn), đọc **đúng một kanban** (một board) của nguồn đó (chốt 2026-12-05, [mockup](https://claude.ai/artifact/U8bGKXyf9bXEBoHnPqKU2Q)). Trên máy có thể có nhiều tài khoản cùng loại (site, org, URL khác nhau); tài khoản đã lưu là của cả máy; lựa chọn tài khoản và phạm vi là của từng workspace (chốt 2026-12-04, [mockup](https://claude.ai/artifact/GeiMpiddcpWdX5jgdthFQK) bản 8). Credential lưu trong kho bảo mật của máy, không ghi vào file nào trong workspace.                            | Spec C01–C05.                                                                                                                                                                                                                                                                                         |
| D14 | Repo con (clone mới hoặc quét thấy có sẵn) được **đăng ký với Orca như project bình thường, không ẩn**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Orca có ID repo để dùng Source Control, Checks, worktree và tạo PR gốc cho từng repo con. Thanh trái đã ẩn danh sách Projects. Chốt câu (a)/(b) của 1.11.                                                                                                                                             |
| D15 | Có hai kiểu workspace: **nhiều repo** (root là folder thường, hoặc root có repo con) và **một repo** (root là repo git và không có repo con). Cả hai đều đi qua Project Setup, các bước khác nhau theo mục 3.                                                                                                                                                                                                                                                                                                                                                                                                                               | Workspace một repo có root là repo của team, nên phần cá nhân phải ở lại trên máy.                                                                                                                                                                                                                    |
| D16 | Lần đầu mở fork, mỗi repo cũ không nằm trong folder của workspace khác tự thành một tab, mang nhãn **Setup**, chưa ghi file nào. ProjectGroup thành workspace nhiều repo với root là `parentPath`. Folder workspace kiểu cũ không thành tab, vẫn tìm được bằng Search.                                                                                                                                                                                                                                                                                                                                                                      | Fork chỉ còn chế độ workflow, nên project cũ phải có chỗ trong giao diện mới.                                                                                                                                                                                                                         |
| D17 | Project Setup là **một work tab**, không phải hộp thoại. Đi khỏi tab thì tự dừng và giữ câu trả lời; Apply có thể chạy nền.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | STYLEGUIDE: `Dialog` chỉ dành cho quyết định chặn. Setup dài, có chat và clone nhiều phút, member cần xem file trong lúc làm.                                                                                                                                                                         |
| D18 | **Mỗi phần là một bước riêng.** Phase 1: nhiều repo 10 bước (Choose AI → Start → Repositories → Workspace Git → Knowledge → Skills & subagents → Rules → Work Source → Agent Instructions → Review & Apply; Knowledge (trước là Docs, D20) đứng trước Rules chốt 2026-12-07; Skills & subagents chốt 2026-12-09, mục 3.6b), một repo 8 bước (Local files thay Workspace Git, không có Start, không có Skills & subagents). Work Source đưa vào Phase 1 (chốt 2026-12-04). Rules, Skills & subagents và Work Source tùy chọn, có Skip step. Review chỉ tóm tắt, nút **Change** mở lại đúng bước.                                             | Đi đủ từng bước rõ ràng hơn: member thấy và duyệt từng phần trước khi Apply. Work Source: mục 3.7.                                                                                                                                                                                                    |
| D19 | Nút **Continue** không bao giờ bị khóa im lặng. Bấm khi còn thiếu thì hiện lý do và cách làm ngay đầu màn. Lỗi của từng trường nằm ngay dưới trường đó.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Skill ui-ux-pro-max: _Submit Button Not Pre-Disabled_, _Error Placement_.                                                                                                                                                                                                                             |
| D20 | **Team docs đổi tên thành Team knowledge (chốt 2026-12-09, [mockup](https://claude.ai/artifact/ERk4D1RkhEFyD8fqAQiDfa)):** đây là kiến thức agent đọc khi cần (docs nghiệp vụ, spec, glossary) ở repo được trỏ tới; chỉ dẫn cho agent (instructions, rules, skills) nằm trong root (mục 8). Bước và tab **Docs** thành **Knowledge**; kiến thức chung là **Team knowledge**, của một repo là **Repo knowledge**; **Personal docs** giữ tên. Khóa trong file giữ nguyên (`docs.team`, `repos[].docs`); dòng `Team docs:` cũ trong `instructions.md` được viết lại thành `Team knowledge:` ở lần lưu kế tiếp. Prompt cho agent dùng cùng chữ. |

**Hoãn lại:** worktree của repo con nằm ngoài root, nên mất `.workspace/` và skill ở root. Chốt ở Phase 4.

## 2. Add Workspace (W02)

| Thành phần                   | Hành vi                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **+** sau tab workspace cuối | Mở hộp chọn folder gốc của Orca (`repos:pickFolder`). Remote host dùng trình duyệt thư mục từ xa sẵn có.                                                                                                                                                                                                                                          |
| Folder đã là workspace       | Chuyển sang workspace đó, không tạo thêm, báo _"already a workspace"_.                                                                                                                                                                                                                                                                            |
| Folder mới                   | Xác định kiểu workspace (D15) bằng cách kiểm `git rev-parse --show-toplevel` và quét nhanh repo con. Thêm Repo ở root bằng `addRepoPath`. Nếu folder là thư mục con của một repo git khác thì thêm dạng `folder`, không để Orca đăng ký repo cha. Tab mới hiện ngay với nhãn **Setting up**, và work tab **Project Setup** mở ở chế độ hướng dẫn. |
| Cancel ở hộp chọn folder     | Giữ nguyên workspace đang xem.                                                                                                                                                                                                                                                                                                                    |

## 3. Project Setup (W03)

| Phase              | Workspace nhiều repo                                                                                                                                          | Workspace một repo                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Từ 1 (10 / 8 bước) | Choose AI → **Start** → **Repositories** → **Workspace Git** → Knowledge → **Skills & subagents** → Rules → Work Source → Agent Instructions → Review & Apply | Choose AI → **Repository** → **Local files** → Knowledge → Rules → Work Source → Agent Instructions → Review & Apply |

Chung cho cả hai:

- Project Setup mở thành **work tab** trong vùng giữa (D17). Thanh bên trái của tab có tên, đường dẫn và danh sách bước; bấm vào bước đã qua để quay lại.
- **Chỗ cho nội dung (chốt 2026-12-02):** mở Project Setup (wizard hoặc trang cấu hình) thì **tự thu panel phải của app**; rời tab Project Setup thì trả panel về như trước (nếu member tự bật/tắt trong lúc setup thì giữ lựa chọn đó). Cột bước của wizard có **nút thu gọn** (cùng kiểu icon ẩn/hiện panel của Orca); thu gọn còn số thứ tự / ✓ (~56 px), rê chuột hiện tên bước, bấm vẫn chuyển bước. Cột **mặc định mở đầy đủ** ở mọi bước; chỉ thu gọn khi member bấm nút (cập nhật 2026-12-02), và lựa chọn đó giữ trong phiên setup.
- Đi sang mục menu khác, tab khác hoặc workspace khác thì setup tự dừng: chưa ghi gì, câu trả lời được giữ, tab workspace mang nhãn **Setup**, Overview có banner **Finish setup**. **Finish later** làm điều tương tự.
- **Continue** luôn bấm được (D19). Thiếu dữ liệu thì hiện lý do ngay đầu màn, ví dụ _"Add at least one repository: paste links or describe the workspace in the chat, then Send. Or Rescan the folder."_
- Bước tùy chọn bị bỏ qua hiện **Skipped** màu vàng trong danh sách bước, kèm một dòng hệ quả trong màn. Nút ở chân màn là **Skip step**; chọn _Skip · connect later_ trong Work Source cũng tính là bỏ qua.
- Setup xong, menu **Project Setup** mở **trang cấu hình**, không mở lại wizard (mục 3.11).
- **Ô chat dùng composer native của Orca (chốt 2026-12-02; mockup bản 18).** Mọi chỗ member nhắn cho agent setup (ô mô tả ở Start, ô nhắn ở Rules) đều là composer chat của Orca: placeholder gốc, nút đính kèm, **chọn model** và **reasoning** theo agent đã chọn ở Choose AI (cả OMP), nút gửi; Enter gửi, Shift+Enter xuống dòng. Trước khi có phiên chat composer vẫn hiện; tin nhắn đầu tiên mở phiên bằng model đã chọn; trong phiên vẫn đổi model được. Không còn ô nhập + nút **Describe** / **Add** tự làm. Agent chạy dạng terminal không có composer: member gõ thẳng trong terminal.

### 3.1 Choose AI

**Chỉ chọn AI chạy chat setup cho workspace này** (chốt 2026-12-02; mockup bản 16: https://claude.ai/artifact/T4h8NZH2GF1zuDvEGYydAc → Choose AI). Bước này không đổi agent hay cài đặt agent của Orca (bật/tắt, agent mặc định của Orca, quyền…).

- **Tự dò** agent đã cài trên host của workspace bằng phần dò sẵn có của Orca (cùng nguồn với Settings > Agents và onboarding), có **↻ Refresh**. Agent bị tắt trong Orca thì không hiện.
- **Detected on this computer**: lưới thẻ theo kiểu onboarding của Orca (icon, tên, phiên bản, trạng thái đăng nhập, Chat hay Terminal); thẻ đang chọn có ✓. Chọn sẵn agent mặc định của Orca nếu dùng được. Orca chỉ biết đăng nhập của Claude và Codex: biết chắc chưa đăng nhập thì không chọn được và có **Sign in…** (luồng đăng nhập của Orca trên đúng host); không rõ thì vẫn chọn được. Agent khác ghi _detected_, chạy Terminal thì có nhãn _untested_.
- **Not installed — install one ▸** (đóng sẵn): danh sách agent chưa cài với lệnh cài và **Install**, dùng trình cài sẵn có của Orca; cài xong thì tự dò lại. Không có agent nào dùng được thì phần này mở sẵn và là đường chính; Continue khi chưa có agent thì báo ở đầu màn.
- Workspace trên remote host: dò và cài trên host đó.
- Công tắc "Also use … as this workspace's default agent" **chuyển sang trang cấu hình** (nhóm Agent); bước này chỉ còn chọn AI cho setup.
- Nút **Change AI** trong khung chat ở Start và Rules đưa về bước này.

### 3.2 Start (chỉ workspace nhiều repo)

- **Language (chốt 2026-12-02)**, phần đầu tiên của Start. Workspace một repo (không có Start) có cùng phần này ở đầu bước **Repository**. Choose AI chỉ chọn agent.
  - **Prompt language**: ngôn ngữ member gõ; agent trả lời và hỏi lại bằng ngôn ngữ này. Mặc định theo ngôn ngữ của app.
  - **File language**: ngôn ngữ agent viết vào file (rule, dòng _when_, mô tả doc link; sau này story, plan trong `.personal-docs/`). Mặc định **English (recommended)**; có **Same as prompt**.
  - Tiêu đề và marker do Aurox sinh trong file luôn tiếng Anh. Nhãn giao diện theo ngôn ngữ app.
  - Mọi khung chat setup ở các bước sau dùng Prompt language, kể cả nút prompt mẫu và tin Aurox gửi thay member. Prompt hệ thống của Aurox vẫn gửi bằng tiếng Anh và thu gọn thành một dòng _Aurox setup instructions ▸_ trong transcript.
  - Lưu trong frontmatter `instructions.md`: `language: { prompt: <bcp47>, files: <bcp47> }`; sửa được ở trang cấu hình.
- Quét folder trước và hiện kết quả, có **Rescan**.
- **Quét lỗi hoặc quét dở (chốt 2026-12-03, [mockup](https://claude.ai/artifact/HX3jZUrWntXhdKCjZ4Cg5L) bản 2).** Áp dụng cho quét lúc + và Rescan, cả folder thường lẫn root là repo git.
  - "Found 0" chỉ hiện khi quét đọc được hết folder (folder mới tạo, trống). Quét lỗi thì dòng Scan ghi **Scan failed**, lời mở đầu không nói "found no repositories", và một khung cảnh báo (`role="alert"`) có tiêu đề, dòng **Reason** chọn theo loại lỗi (EPERM/EACCES: macOS chặn quyền, chỉ System Settings → Privacy & Security → Files and Folders; ENOENT: folder không còn ở đường dẫn này; EIO/timeout ổ: ổ không phản hồi; khác: lỗi không mong đợi, gửi chi tiết), và dưới cùng là lỗi gốc chữ mono, chọn và copy được. Continue vẫn bấm được.
  - Quét dở: vẫn hiện repo tìm được, thêm khung cảnh báo (`role="status"`) "Some repositories may be missing" với Reason cụ thể: tên các folder không đọc được, quá thời gian, hoặc quá độ sâu (dùng đúng giới hạn thật).
  - **Tối đa 20 repo** (thay 200). Vượt thì dừng ở 20: "Stopped after 20 Git repositories.", chip "+N more", khung "This folder has more than 20 repositories." với **Choose another folder…** (đóng workspace này, chưa ghi gì, mở hộp chọn folder như +) và **Keep this folder** (ẩn khung, giữ 20 repo). Rescan ở Repositories dừng và báo y như vậy.
  - Lỗi Rescan được đọc to và dòng Scan đổi theo kết quả mới. Sang bước mới thì trình đọc màn hình đọc "Step N of M, <tên bước>"; focus vẫn ở nút chính (3.10).
- **Không đọc được plan (chốt 2026-12-03, cùng mockup).** Dòng "Aurox could not read the plan file: …" có **Retry** (đọc lại) và **Ask <agent> to fix**; plan quá lớn chỉ có Ask to fix. Dòng là `role="alert"`. Áp dụng cho setup plan ở Start và rule plan ở Rules.
- Khung chat với agent đã chọn, chạy ở root. **Enter** gửi, **Shift+Enter** xuống dòng; **Send** là nút phụ để chỉ có một nút chính trên màn. Folder có repo thì chat là tùy chọn, folder trống thì phải chat mới có plan.
- **Chat không tự mở (chốt 2026-12-01).** Start chỉ hiện kết quả quét kèm một dòng giải thích và nút **Describe with <agent>** (mô tả repo cần clone, role, team knowledge). Agent chỉ khởi động khi member bấm nút hoặc gõ vào ô mô tả. Quét thấy repo thì nút chính là **Continue** sang Repositories để điền tay; folder trống thì nút mô tả là đường chính. Phiên chat đã mở thì quay lại Start vẫn thấy nguyên.
- Câu hỏi mở của agent (`openQuestions` trong plan) hiện thành danh sách riêng có ô trả lời và **Send answers**, như bước Rules. Thanh **Plan ready** ghi rõ còn bao nhiêu câu hỏi chưa trả lời.
- Agent trả về một **setup plan**: repo, URL, nhánh, thư mục, role, team knowledge. Bấm **Review plan →** để sang Repositories.
- Continue áp dụng plan mới nhất đã hợp lệ (member đã chat là đã xác nhận); Review plan để xem trước là tùy chọn. Plan có lỗi thì Continue báo ở đầu bước với **Ask … to fix** hoặc **Continue without it**, không bỏ qua im lặng.
- Khung chat làm ở bước triển khai 6 (cách agent chạy và trả kết quả: mục 3.12). Trước đó bước này chỉ có kết quả quét.

### 3.3 Repositories (chỉ workspace nhiều repo)

- Quét repo con ở mọi độ sâu, kể cả khi root là repo git và repo con đã bị ignore. Cần mở rộng `scanNestedRepos`.
- Role mặc định: implementation, runtime-verification, automation, reference. Một repo giữ được nhiều role. Bộ role cấu hình được.
- Nhãn trạng thái: **Rule match**, **From chat**, **Will clone**, **Review**.

### 3.3b Repository (chỉ workspace một repo)

- Hiện repo, nhánh, remote và role (mặc định implementation). Không có chat thêm repo.
- Nếu folder cha có repo anh em thì gợi ý _"Add the parent folder as a multi-repo workspace?"_.

### 3.4 Workspace Git (chỉ workspace nhiều repo)

| Root        | Hành vi                                                                                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chưa có git | **Luôn** `git init` (local, không remote) khi Apply và tạo `.gitignore` chỉ chứa khối Orca. Không có công tắc tắt; bước này xem trước khối `.gitignore` và nhắc backup vì chưa có remote. |
| Đã có git   | Kiểm repo con đã được ignore chưa. Repo sắp clone được thêm vào khối Orca. Rule trỏ tới thư mục không còn tồn tại thì chỉ báo. Nếu không có remote thì nhắc backup.                       |

### 3.4b Local files (chỉ workspace một repo)

- Xem trước các dòng Orca thêm vào **`.git/info/exclude`**: `.workspace/` và `.personal-docs/`. File này chỉ có trên máy, nên git status của team không thấy hai folder đó. `.gitignore` của repo không bị đụng tới.

### 3.5 Rules (tùy chọn)

Bước Rules lấy **chat làm chính** (chốt 2026-12-02; mockup: https://claude.ai/artifact/T4h8NZH2GF1zuDvEGYydAc). Màn chia **hai khung 50/50**, màn hẹp thì xếp dọc với khung kết quả lên trên:

1. **Khung trái · Talk to <agent>:** trạng thái agent (_waiting for you_ / _updating rules…_), một dòng hướng dẫn, transcript, các nút prompt mẫu (_Suggest rules for this repo_, hoặc _Organize my AGENTS.md_ khi workspace nhiều repo có AGENTS.md; _Add: …_), ô nhắn. Member nói rule bằng lời tự nhiên; câu hỏi của agent nằm ngay trong chat (bỏ khung Questions riêng).
2. **Khung phải · Will be written on Apply**, được làm nổi bằng token nhấn của Orca và lóe nhẹ khi đổi (tắt khi giảm chuyển động). Đây đúng là những gì Apply ghi. Tiêu đề có số đếm (_5 rules · 2 files_) và một dòng: agent bắt đầu từ `.workspace/instructions.md`; rule _every task_ ghi thẳng ở đó, rule theo chủ đề nằm trong `rules/` và được link từ đó kèm tình huống mở.
   - Nhóm đặt tên theo **hành vi của agent**, đường dẫn là dòng phụ: **Every task** (_written in instructions.md_) · **When committing, branching or opening a PR** (_rules/git.md · linked from instructions.md_) · … · **Reference docs** (_links to existing docs (README, docs/…) · agents open them when needed_). Nhiều repo có thêm **Keep in AGENTS.md** / **Merge into skill**.
   - **Sửa tại chỗ (chốt 2026-12-02, mockup bản 19):** chỉ còn một kiểu hiển thị, bỏ chip và nút **Edit manually**. Mỗi rule là một dòng: nội dung (trông như chữ, rê chuột hiện khung, bấm để sửa; Enter lưu, Esc hủy, để trống = bỏ rule), dưới là **pill file** (`instructions.md`, `rules/<file>.md`…, **Link to a doc**, **✦ Let <agent> choose the file**, **Custom file in rules/…** với tên và _when_; đổi file thì rule chuyển nhóm), dấu ✦ nếu agent gợi ý, **×** cuối dòng. Chân khung: chú thích, **Undo**, **+ Add rule** (thêm dòng trống vào Every task và focus).

- **Quy tắc lặp lại giữa các repo con (chốt 2026-12-09):** quy tắc giống nhau trong `AGENTS.md` (hoặc `CLAUDE.md`) của từ hai repo con trở lên, do bước Skills & subagents (3.6b) tìm thấy, hiện sẵn ở khung phải với ✦ và dòng phụ _repeated in <repo>, <repo>_ (chỉ để xem). Member giữ, sửa hay bỏ như mọi gợi ý khác; Apply chỉ ghi vào root, không sửa file của repo con (D3).
- **Rules đọc team knowledge (chốt 2026-12-07, [mockup](https://claude.ai/artifact/JLVVZFT4aALuSKs9tggZ6K)):** Knowledge đứng trước Rules nên agent của bước Rules biết team knowledge của bước Knowledge. Đầu khung chat có khối _Team knowledge Claude can read_ liệt kê từng nguồn kèm trạng thái **Readable now** (Local folder, hoặc URL trùng repo đã có) hoặc **After Apply** (repo clone lúc Apply; không clone sớm). Personal docs không đưa cho agent. Không có chip riêng cho docs (cập nhật 2026-12-07, mockup bản 2): chip _Suggest rules for this repo_ và mọi lần member nhờ gợi ý bằng lời vẫn rà repo như cũ, có nguồn Readable now thì agent đọc thêm (chỉ đọc) để có thêm rule rút từ tài liệu và doc link (không chép nội dung), vào khung phải với ✦; gợi ý rút từ docs có dòng _from <file>_ chỉ để xem, không ghi vào file, gợi ý từ code thì không. Không có nguồn đọc được thì gợi ý chỉ từ repo. Nguồn After Apply chỉ được link theo đường dẫn sẽ có (nhãn _after Apply_). Quay lại Knowledge bỏ một nguồn: doc link trỏ vào đó được đánh dấu _This doc is no longer in the workspace_ kèm **Remove link**, không tự xóa; đầu bước Rules báo số link hỏng; Review & Apply chặn Apply khi còn link hỏng (**Go to Rules**). Update with wizard: team knowledge đã Apply đều Readable now.

Hành vi:

- Agent xếp rule vào **bộ tên file chuẩn theo ngữ nghĩa** (`git.md`, `testing.md`, `database.md`, `security.md`, `i18n.md`, `deploy.md`, `code-style.md`…), ưu tiên dùng lại file đã có; viết rule thành **một câu mệnh lệnh ngắn bằng File language**; trả lời bằng Prompt language; **hỏi lại khi thiếu thông tin** (ví dụ email cho author) thay vì đoán. Ví dụ: “Tôi muốn thêm Rule commit luôn có author là luanlt15” → `rules/git.md`: _Commit as author luanlt15: set git user.name … before committing_, kèm câu hỏi email.
- **Doc link** (_Link to a doc_) chỉ trỏ tới tài liệu có sẵn, không chép nội dung.
- Khung phải **tự cập nhật** khi agent kết thúc lượt với rule plan hợp lệ (gộp 6A: sửa của member luôn thắng). Agent chỉ thêm gợi ý khi member nhờ; gợi ý được thêm thẳng vào khung phải với dấu ✦, member bỏ bằng × hoặc nói với agent. Gợi ý agent tự nghĩ ra khi không được nhờ thì chỉ nêu trong chat, không tự thêm.
  - **Nhờ bằng lời cũng là nhờ (chốt 2026-12-04).** Member gõ trong chat (bất kỳ ngôn ngữ nào) mà agent trả về gợi ý thì gợi ý vào thẳng khung phải với ✦, như chip _Suggest rules_; không còn bị giữ ở nhóm _Waiting for you_. Nhóm đó chỉ còn cho bản có thể là viết lại của rule member đã sửa, và gợi ý ở lượt Aurox tự gửi (không do member gõ). Áp dụng cả khi mở lại bằng Update with wizard. Không đổi UI.
- **×** và **Undo** tức thì, là sửa của member, giữ qua lần gộp sau và qua restart.
- Continue áp dụng plan mới nhất đã hợp lệ rồi ghi đúng khung phải. Agent còn đang chạy thì báo kèm **Continue with current table**. Plan có lỗi thì báo ở đầu bước với **Ask … to fix** / **Skip step**. **Skip step**: không ghi rule nào, xóa rule-plan.json.
- **Update with wizard:** khung phải mở ra với **toàn bộ rule đã lưu** như lúc setup (every-task trong `instructions.md`, từng dòng trong `rules/*.md`, doc link), sửa/đổi file/xóa được như rule mới; không còn nhóm _Already saved_ chỉ xem. Apply ghi đúng khung phải: dòng bị xóa thì xóa khỏi file, dòng sửa thì thay, dòng đổi file thì chuyển; file rule không còn dòng nào thì xóa file và link của nó trong `instructions.md`. Chỉ đụng các dòng rule Aurox đọc được; nội dung khác member tự viết trong file giữ nguyên. Không đổi gì thì không ghi gì. **Ghi theo kiểu fail-closed (chốt 2026-12-02):** mỗi dòng rule mang vị trí byte chính xác trong file lúc đọc (đọc theo Markdown: bỏ qua code fence, HTML comment, frontmatter, dòng lồng); Apply chỉ thay đúng các đoạn byte đó, không so khớp theo nội dung. Gặp thứ không sửa an toàn được (nội dung sửa/thêm có `<!--`/`-->` hoặc làm file đọc khác đi, dòng bị xóa còn dòng thụt vào bên dưới, file đổi từ lúc đọc, mục Aurox sinh ra bị member sửa tay mà cần thay) thì Apply dừng trước khi ghi và Review báo _"<file> has content Aurox can't edit safely - edit it by hand or undo the change"_. File rule chỉ bị xóa khi phần còn lại đúng là frontmatter do Aurox viết (một khóa `when`, không comment) và không còn chữ nào khác; ngược lại file và link giữ nguyên. Rule thêm/chuyển vào file không lặp dòng còn sống ở đó; nơi đến phải ghi xong thì dòng nguồn mới bị xóa. Quá 500 rule đã lưu thì khung phải hiện chúng chỉ-đọc kèm ghi chú, không bao giờ cắt bớt.
- Workspace một repo: rule _every task_ vào mục Always của `instructions.md`, không bao giờ sửa AGENTS.md của team.
- Review & Apply có dòng Rules ("N rule files, M every-task, K doc links" hoặc "No rules — skipped"), mỗi file rule là một việc có Preview.
- Apply không xóa plan chưa dùng.
- Trang cấu hình dùng lại đúng hai khung này cho nhóm Rules, nhưng khung trái không có ô nhắn (không chat thật ở đó): chỉ các chip prompt mẫu và nút **Open Rules chat** mở bước Rules của wizard (chip thì xếp sẵn lời vào chat).

### 3.6 Knowledge

- **Personal docs:** luôn bật, cố định ở `.personal-docs/`.
- **Team knowledge (chốt 2026-12-03, mockup https://claude.ai/artifact/9VibMcwoXtL6YASwNgrtzX v6):** một khối duy nhất, nhãn _Optional_, **không có nút Skip/Use và không ô nào bắt buộc**. Điền bất kỳ ô nào là có team knowledge; để trống hết là không có (thanh bước Knowledge hiện 1/2). Dòng tóm tắt dưới tiêu đề nói đang có gì.
  - **Whole workspace (optional):** kiến thức chung. Workspace một repo chỉ có phần này.
  - **Repo knowledge (optional)** (chỉ multi-repo): danh sách repo có ô tick; tick repo nào thì form của repo đó hiện ngay dưới. Agent chỉ đọc kiến thức riêng khi làm trong repo đó, cộng thêm kiến thức chung. Repo đang là kiến thức chung không nằm trong danh sách.
  - **Mỗi chỗ nhập dùng cùng một form**, chọn bằng radio `Repository URL | Local folder`:
    - _Repository URL_: URL, nhánh, thư mục trong repo (đều tùy chọn trừ URL). Aurox so URL với remote của các repo đang có: trùng thì dùng luôn repo đó (_Already in this workspace: <repo>. Nothing to clone._), có cảnh báo khác nhánh, không tự checkout; chưa có thì clone lúc Apply vào ô **Clone into** (mặc định tên repo). Multi-repo: thư mục clone được thêm vào danh sách repo của Aurox và khối Aurox trong `.gitignore`. Một repo: thư mục clone nằm trong root và được thêm vào `.git/info/exclude`. Dán URL của chính repo (một repo) nghĩa là kiến thức nằm trong repo đó.
    - _Local folder_: một ô đường dẫn kèm **Choose folder…** (máy local mở hộp chọn của hệ điều hành; máy remote mở hộp chọn thư mục của host). Thư mục trong root lưu tương đối; ngoài root lưu `externalFolder` tuyệt đối kèm cảnh báo agent cần quyền đọc.
  - File cũ chỉ có một `docs.team` đọc như kiến thức chung, không cần sửa tay; không ghi lại gì khi member không đổi.
  - Phase 3 (Publish sang team knowledge) phải hỏi publish vào nguồn nào khi có nhiều nguồn.

### 3.6b Skills & subagents (chỉ workspace nhiều repo, tùy chọn)

Chốt 2026-12-09, [mockup](https://claude.ai/artifact/Svt3bgRdCHM2DQ5ZQPu2XM) bản 8. Đây là bước kiểm kê và thống nhất của Home Repo pattern (mục 8, H2): Claude quét skill (`.claude/skills/`) và subagent (`.claude/agents/`) trong các repo con, đề xuất mỗi thứ nằm ở đâu, member duyệt trước khi Apply. Đứng sau Knowledge, trước Rules. Workspace một repo không có bước này (skill của repo đã nằm ở root).

- **Vì sao cần:** agent chạy ở root không có skill và subagent của repo con ngay từ đầu. Theo docs Claude Code (kiểm 2026-12-09), skill trong `.claude/skills/` của thư mục con chỉ được nạp sau khi agent đã đọc hoặc sửa file trong thư mục đó; subagent trong `.claude/agents/` của thư mục con không được nạp.
- **Bố cục giống Rules (3.5):** khung trái dùng lại đúng khung chat của Rules (`SetupChatPanel` trên `OwnedTabSurface`: phiên chat gốc của agent chọn ở Choose AI, 3.12), không làm khung chat mới; phần riêng của bước chỉ là prompt của bước, `skill-plan.json` và phần đọc kết quả vào danh sách. Không có nút prompt mẫu: thay bằng một dòng gợi ý mờ trên ô nhắn _Tell Claude what to add or change, for example a skill it missed or a different type. The list on the right updates._ (tên agent theo agent đang chọn). Khung phải là danh sách _Found in your repositories_. Claude sửa danh sách thì dòng đổi có ✦.
- **Một dòng tóm tắt** ngay dưới mô tả của bước, thay cho số đếm và khung xem trước: _Apply writes in the root · 13 links · 0 copies · .gitignore · instructions.md_ (thêm _N left as is_ khi có), cập nhật ngay khi đổi Type hay prefix. Nút **View details** mở dialog _What Apply writes in the root_ (_Nothing changes in the repositories_) liệt kê đủ từng đường dẫn, chia **Links** (`.claude/skills/autotest-generate-test → MCare21.AutomationTest/.claude/skills/generate-test`), **Copies**, **.gitignore · Aurox block**, **.workspace/instructions.md**; phần trống thì ẩn. Dialog dùng `Dialog` của Orca: đóng bằng ✕, Close, Esc hoặc bấm ra ngoài, focus trả về nút.
- **Danh sách gom theo repo**, mỗi repo chia **Skills (n)** và **Subagents (n)**. Dòng nhóm hiện tên các mục và một ô **Type** áp cho cả nhóm (_Mixed_ khi các mục khác loại); mở nhóm thì đổi được từng mục, mỗi mục có một dòng lý do của Claude. Thứ cùng tên ở nhiều repo nằm trong nhóm _In more than one repo_ ở đầu. Cuối danh sách, gập sẵn và không có hành động: _Already in the workspace root_ và _Other tools · not touched_ (vd. `.github/skills` của Copilot). **Mỗi khối repo thu gọn được** (bấm vào tên repo, `aria-expanded`): thu gọn còn một dòng tóm tắt việc sẽ làm (_MCare21.AutomationTest · 13 items · 13 links as `autotest-*`_, hoặc _1 copy to root · 1 link as `api-*` · 1 left as is_). Mặc định: workspace chỉ có một repo cần xử lý thì mở; repo cần member quyết (câu hỏi chưa trả lời, subagent trùng `name`) thì mở và có nhãn **Needs you** (vẫn hiện khi thu gọn); còn lại thu gọn. Từ hai repo trở lên có nút **Collapse all / Expand all** ở đầu danh sách.
- **Bốn loại và việc Apply làm** (không xóa hay sửa gì trong repo con, D3):

  | Loại          | Apply                                                                                                                  |
  | ------------- | ---------------------------------------------------------------------------------------------------------------------- |
  | Shared        | Chép vào `<root>/.claude/skills/<tên>/` hoặc `<root>/.claude/agents/<tên>.md`; bản chép commit được trong git của root |
  | Duplicate     | Member chọn một bản (đề xuất: bản đổi gần nhất), rồi chép như Shared                                                   |
  | Repo-specific | Để yên trong repo, tạo liên kết `<prefix>-<tên>` trong `<root>/.claude/skills/` hoặc `<root>/.claude/agents/` (mục 4)  |
  | Installed     | Để yên: skill cài từ marketplace/plugin (vd. có trong lockfile của tool), hoặc member chọn không đưa lên root          |

- **Tên khi gọi:** skill được gọi bằng tên thư mục, nên liên kết `<prefix>-<tên>` luôn gọi được (`/autotest-generate-test`) và không đè skill của root. Subagent được nhận theo field `name` trong file, tên file không có tác dụng; hai subagent cùng `name` thì Claude chỉ nạp một. Vì vậy subagent repo-specific trùng `name` với root hoặc repo khác có cảnh báo ngay trên nhóm (_Rename it in the repo or set it to Installed_); Aurox không sửa file trong repo.
- **Link prefix:** mỗi repo có mục Repo-specific có một dải _Link prefix_ làm nổi bằng token nhấn, ngay dưới tên repo: ô sửa được kèm ví dụ cập nhật khi gõ (_Repo-specific items are linked as `/autotest-capture-locators`_). Lưu ở `repos[].skillPrefix`.
- **Quy tắc sinh prefix (chốt 2026-12-09):** gọn, đọc là biết repo, không cắt chữ giữa chừng. Aurox sinh theo quy tắc, không nhờ AI:
  1. Bỏ tên dự án chung (từ đầu tiên lặp lại ở phần lớn repo, không phân biệt hoa thường và dấu nối: `MCare21.`, `MCare21_`, `Mcare21.`) và đuôi phiên bản (`V2`, `v3`).
  2. Tách từ theo chữ hoa và các dấu `.`, `-`, `_`. Bỏ từ kỹ thuật chung chung khi còn từ khác: `mfe`, `fe`, `be`, `ui`, `web`, `app`, `api`, `service`, `server`, `client`, `lib`, `core`.
  3. Giữ tối đa 2 từ đầu.
  4. Chỉ viết tắt theo danh sách cố định: automation → auto, performance → perf, configuration → config, application → app, development → dev, management → mgmt, environment → env, administration → admin, authentication → auth, documentation → docs, infrastructure → infra. Ngoài danh sách thì giữ nguyên từ.
  5. Ghép thành chữ thường.

  Ràng buộc khi lưu: chỉ `a-z0-9`, 3–14 ký tự; không trùng prefix của repo khác, không trùng tên skill hay subagent ở root (trùng thì thêm từ thứ 3, vẫn trùng thì thêm số); dài quá 14 thì báo để member sửa. Ví dụ A1H: `MCare21.AutomationTest` → `autotest`, `MCare21.K6-PerformanceTest` → `k6perf`, `MCare21.MfeMedicalCharts` → `medicalcharts`, `MCare21.PrescriptionService` → `prescription`, `MCare21_Shell` → `shell`, `copilot-metrics-viewer` → `copilotmetrics`.

- **Chặn bí mật (chốt 2026-12-09, hai lớp):** (1) prompt của bước dặn agent không đọc hay chép `.env`, key, token; skill có thứ trông như secret thì agent báo trong chat và đề xuất Repo-specific, không đề xuất chép. (2) Trước khi chép một mục Shared/Duplicate, Aurox quét các file của nó theo mẫu dễ nhận (`password=`, `token:`, `secret:`, khối `-----BEGIN … PRIVATE KEY-----`, chuỗi kiểu `ghp_…`, `github_pat_…`, `AKIA…`, `xox…`). Khớp thì mục đó dừng với _Looks like a secret in <file>:<line>_ (không hiện giá trị) kèm **Link instead** (đổi sang Repo-specific, file ở lại repo và nằm trong `.gitignore` của root) hoặc **Skip**. Liên kết không cần quét. Quét chạy cả ở bước này (cảnh báo sớm trên dòng) lẫn lúc Apply (chặn thật).
- **Câu hỏi của Claude** (vd. chọn bản nào của một Duplicate) là danh sách đánh số, mỗi câu có đáp án đề xuất và nút **Accept recommendations**. Continue khi còn câu chưa trả lời thì báo lý do (P14).
- **Quy tắc lặp lại** giữa `AGENTS.md` của các repo con không xử lý ở đây: một dòng báo số lượng, chúng hiện ở bước Rules (3.5).
- Repo con không có skill hay subagent nào: bước ghi _Nothing found_, Continue đi thẳng. **Skip step**: không chép, không liên kết, `skills: null`.
- Đầu ra của agent: `.workspace/setup/skill-plan.json` (3.12). Continue áp dụng plan mới nhất đã hợp lệ cộng sửa của member.

### 3.7 Work Source (tùy chọn)

Chốt 2026-12-04, đưa vào Phase 1. [Mockup](https://claude.ai/artifact/GeiMpiddcpWdX5jgdthFQK) bản 8 (màu, cỡ chữ theo STYLEGUIDE, không theo mockup).

- **Nguồn:** Azure DevOps (viết mới phần đọc work item), Jira, GitHub, GitLab, Linear (dùng lại client và kết nối có sẵn của Orca). Thẻ nguồn chỉ có tên, và **Detected** khi đoán được từ remote của repo (dev.azure.com / visualstudio.com, github.com, gitlab.*). Dòng **Detected** ghi rõ lý do.
- Nút gạt `Skip · connect later | Connect board`. Chọn Skip tính là bỏ qua bước (Skipped).
- Thanh tiến trình **1 Account → 2 Board → 3 Ready**.
- **1 · Account.** _Saved <nguồn> accounts_: tài khoản đã lưu trên máy, dùng chung cho mọi workspace; tài khoản khớp remote được chọn sẵn (nhãn _Matches the repository remote_); dòng _Used by: <workspace>_ chỉ để biết. **Continue with this account** kiểm quyền đọc. **+ Add another organization / site / account…** mở form:
  - Azure DevOps Services: Organization URL (điền từ remote) + đăng nhập bằng **Azure CLI** (`az login`) hoặc **Personal access token**. Server: Collection URL + PAT. Scope cần: Work Items (Read).
  - **URL không khớp Hosting (chốt 2026-12-06, [mockup](https://claude.ai/artifact/5UxcoNRhx2oBEdJz7ockMg)):** form nhận loại URL tại chỗ, không gọi mạng (`dev.azure.com` hoặc `*.visualstudio.com` là Services, host khác là Server). Không khớp Hosting đang chọn thì dưới ô URL hiện khung thông tin _This is an Azure DevOps Services (cloud) address._ / _This looks like an Azure DevOps Server address._ kèm nút **Switch to Services (cloud)** / **Switch to Server (self-hosted)**; Test connection và Save khóa cho tới khi khớp. Không tự đổi ngầm. Đổi sang Services giữ URL, giữ token đã nhập (khi đó chọn sẵn Personal access token, không thì Azure CLI). URL chưa đọc được thì không báo gì.
  - **Azure CLI nhiều tài khoản (chốt 2026-12-05, [mockup](https://claude.ai/artifact/U8bGKXyf9bXEBoHnPqKU2Q)):** khi thêm org bằng Azure CLI, Aurox tự tìm tenant (directory) của org từ URL, lưu vào tài khoản trên máy (không ghi vào workspace) và luôn lấy token theo tenant đó (`az account get-access-token --tenant …`), không theo tài khoản az đang chọn; token giữ riêng theo tenant. Hai workspace dùng hai tài khoản Microsoft khác nhau cùng lúc được. az chưa đăng nhập tenant đó thì báo dưới ô kèm lệnh `az login --tenant <tenant> --allow-no-subscriptions` và **Check again** (hoặc chọn Personal access token). Dòng tài khoản ghi org, URL, người đăng nhập, cách đăng nhập và tên directory.
  - Jira Cloud: site URL + email + API token; Self-hosted: server URL + PAT (dùng lại luồng Jira của Orca).
  - GitHub / GitLab: tài khoản của `gh` / `glab` trên máy (nhiều tài khoản, cả Enterprise / self-hosted); workspace nhớ dùng tài khoản nào và lấy token của đúng tài khoản đó.
  - Linear: API key (một key cho mỗi Linear workspace).
  - Hai nút: **Test connection** (chỉ kiểm, hiện _✓ Connected as …_ ) và **Save and use for this workspace** (kiểm nếu chưa, lưu tài khoản vào danh sách của máy, chọn cho workspace này, sang bước 2). Tài khoản mới có nhãn _Just added_. Cạnh ô token có **Create token ↗**.
- **2 · Board** (_Choose what this workspace reads_). Các ô là project/team **trên Kanban**, không phải repo; nhãn ghi tên nguồn (_Azure DevOps project_, _Jira project_…). Danh sách tải từ tài khoản theo tầng (đổi project thì tải lại team, đổi team thì tải lại board); đang tải hiện _Loading…_, lỗi tải có **Retry** dưới ô; ô chỉ một lựa chọn thì tự chọn; chọn sẵn project theo remote và team member thuộc về.
  - Azure: project → team (**All teams** = cả project, khi đó Board khóa) → board (mức story chọn sẵn). Jira: project → board hoặc filter (**Whole project**). GitHub (chốt 2026-12-05, mockup https://claude.ai/artifact/9V15h5bYi5YEeDiMh8jQdH): **một ô GitHub Project** duy nhất, liệt kê Project tài khoản đọc được theo org/user, Project gắn với repo của workspace lên đầu (_Linked to this workspace_) và được chọn sẵn; chọn xong hiện số mục, các repo gắn với Project và **Open on GitHub ↗**. Không có ô repository, không có kiểu issue của repo; thiếu quyền `read:project` thì báo dưới ô kèm lệnh và **Check again**; chưa có Project thì **Create a project ↗**, **Check again** hoặc Skip. GitLab: project hoặc group. Linear: team → project (**All projects**).
  - **Một workspace một kanban, mọi nguồn (chốt 2026-12-05, [mockup](https://claude.ai/artifact/U8bGKXyf9bXEBoHnPqKU2Q)):** chỉ một bộ ô, không có **+ Add another team or project**, Scope 1/2 hay ×. Nút **Use this board for this workspace** chỉ bấm được khi các ô đã tải đủ và tài khoản đọc được; chọn xong hiện số mục và link mở board trên nguồn.
  - **Cấu hình cũ có nhiều scope:** Board đọc scope đầu tiên và ghi _This workspace was saved with N boards; showing the first._ kèm link mở Project Setup; tab Work Source của trang cấu hình báo _This workspace was saved with N boards_ và cho chọn board giữ lại (mặc định cái đầu); Apply ghi lại đúng một scope.
- **3 · Ready:** _This workspace reads …_ kèm tài khoản, board và số work item đọc được; **Change**.
- Lỗi verify hoặc tải nằm **ngay dưới trường** liên quan, được đọc bởi trình đọc màn hình; form giữ nguyên để thử lại. Bấm Continue khi đang kết nối dở thì hiện _"Finish connecting the board, or choose Skip · connect later."_
- **Lưu ở đâu:** lựa chọn của workspace (nguồn, tài khoản đang dùng, board) ghi vào `workSource` trong `instructions.md` khi Apply (mục 4), không có credential. Đăng nhập lại một tài khoản đã lưu thì mọi workspace dùng nó chạy lại; **Disconnect** chỉ gỡ khỏi workspace này. Khóa (PAT, API token, API key) lưu trong `~/.aurox` theo đúng cách của Orca (chốt 2026-12-06): mã hóa bằng keychain / DPAPI / keyring; máy không có keyring (Linux) thì ghi dạng thường, file chỉ chủ máy đọc được (0600), kèm cảnh báo trong log, giống `gh` và `az`.
- **Sau Apply · mục Board (chốt 2026-12-05, mockup https://claude.ai/artifact/AEevzM1syHhW8QsvVZUvfz bản 8):** mục **Board** của menu Workflow hiện từ Phase 1, giữa Overview và Project Docs, **chỉ khi workspace đã nối board** (Skip thì không có). Bấm Board mở work tab **Board** của workspace (một tab mỗi workspace); **Open Tasks** ở trang cấu hình và dòng Board ở Overview mở tab này. Trang Tasks chung của Orca (command palette) giữ nguyên.
  - Tab chỉ đọc board của workspace: không có thanh chọn nguồn GitHub/GitLab/Linear/Jira, không dùng lựa chọn repo/project chung của app; đổi workspace là đổi board. Dòng đầu: _<Provider> · <tài khoản> · <board> · read only_ và **Change board** (mở tab Work Source của Project Setup).
  - Một danh sách chung cho cả 5 provider, kể cả Azure DevOps, đọc một board (không còn chip scope).
  - Lọc: trạng thái **Open / Done / All** (mặc định Open), chip **Mine** có icon người (tooltip và tên đọc màn hình _Assigned to me_; là mục giao cho tài khoản đang dùng), ô tìm (tiêu đề, số, repo; phím `/`).
  - **Group:** **Status** (mặc định; nhóm theo cột trạng thái của board, nhóm Done thu gọn), **Feature** (theo mục cha: GitHub sub-issue, Azure Feature → User Story, Jira Epic, Linear parent issue, GitLab epic/parent; mục con thụt dưới; không có cha vào _No feature_), và lựa chọn thứ ba theo provider: **Repository** (GitHub/GitLab), **Area path** hoặc **Team** (Azure), **Project** (Jira), **Team** (Linear).
  - Mỗi dòng: ID, Title (nhãn loại story/bug/task/feature, tính năng cha, với feature là tiến độ _n/m done_), **Status** (chấm màu + tên trạng thái của board, luôn hiện kể cả khi gom theo Status; nguồn không có cột trạng thái (issue GitLab) thì _Open/Closed_), Repository, Assignee, Updated, nút **Open** (mở trên provider). Cửa sổ hẹp chỉ giữ ID, Title, Status, Open.
  - **Không có Start ở Phase 1:** bắt đầu làm một story là **Analyze & Plan** của Phase 2, thêm vào dòng khi tới phase đó; chưa tới thì ẩn như menu.
  - Trạng thái: đang tải (dòng xương), tải lỗi (giữ danh sách lần trước, ghi thời điểm, **Retry**), đăng nhập hết hạn (**Reconnect** mở tab Work Source), board bị Disconnect khi tab đang mở (**Connect board**). Tải 50 mục đầu, **Load more**, **Refresh**. Phím ↑↓ chọn dòng, Enter mở.
  - Board kanban kéo thả, sửa trạng thái, My Work, cache offline vẫn ở Phase 5.

### 3.8 Agent Instructions

- Xem trước **khối Orca** ở đầu `AGENTS.md` và **phần thân `.workspace/instructions.md`** sau khi Apply, gồm số rule và doc link từ các bước trước.
- Workspace một repo: cảnh báo _"AGENTS.md is tracked by this repository; the Orca block shows in git status"_. Repo chưa có `AGENTS.md` thì tạo file mới, file này cũng sẽ hiện trong git status.
- Kiểm Claude Code: mặc định chỉ cần `AGENTS.md`, Orca không đụng tới `CLAUDE.md`. Ngoại lệ duy nhất: có `CLAUDE.md` hoặc `CLAUDE.local.md` ở root hay thư mục cha mà **không file nào** import `@AGENTS.md` (Claude khi đó đọc các file đó thay cho `AGENTS.md`). Chỉ trường hợp này mới đề xuất thêm `@AGENTS.md` vào khối Orca của file ở root (`CLAUDE.md`, hoặc `CLAUDE.local.md` nếu chỉ có file đó), member duyệt ở Review. Import chỉ được tính khi trỏ tới đúng `AGENTS.md` của workspace: `@AGENTS.md` trong file ở thư mục cha trỏ tới `AGENTS.md` của thư mục cha nên không tính. Chỉ có file ở thư mục cha thì chỉ cảnh báo, không ghi (Orca không ghi ra ngoài root và không tạo `CLAUDE.md`). Đã import rồi (như A1H) thì chỉ hiện dòng xác nhận. Kiểm phiên bản bằng `claude --version` và cảnh báo khi cũ hơn v2.1.277.

### 3.9 Review & Apply

**Review** tóm tắt kết quả các bước, mỗi mục một dòng và nút **Change** mở lại đúng bước đó: Workspace Git (hoặc Local files), Knowledge, Skills & subagents, Agent instructions, Rules, Board. Công tắc agent mặc định của workspace hiện lại ở đây.

**Apply:**

- Liệt kê từng việc sẽ làm (Clone, Run, Create, Modify) và nội dung `.workspace/instructions.md`.
- Thứ tự với workspace nhiều repo: clone repo, clone team knowledge, `git init` và `.gitignore`, lưu kết nối board, `.personal-docs/`, `.workspace/instructions.md`, `.workspace/rules/`, chép và liên kết skill/subagent (3.6b, mục 4), sửa skill, `AGENTS.md`.
- Thứ tự với workspace một repo: `.git/info/exclude`, lưu kết nối board, `.personal-docs/`, `.workspace/`, `AGENTS.md`.
- **Skill và subagent (chốt 2026-12-09, bước 4 của Home Repo pattern):** mỗi nhóm một dòng (vd. _Link 7 skills from MCare21.AutomationTest_, _Copy 2 skills to the root_), mở ra xem từng mục. Xong hết thì _✓ 7/7_; có mục không làm được thì _6/7 · 1 skipped_, mở ra thấy lý do của từng mục (vd. _autotest-onboard: a folder with this name already exists in the root_). Retry và Skip áp cho cả nhóm; Retry chỉ làm lại các mục chưa xong.
- Clone hiện giai đoạn (ví dụ _receiving objects_) theo tiến độ thật của `git clone --progress`.
- **Run in background:** member đi làm việc khác, tab workspace mang nhãn **Applying…**, Overview có banner **View progress**. Xong thì có toast; có bước lỗi thì banner **Needs attention** dẫn về đúng chỗ lỗi.
- Việc lỗi giữ thông báo ngay tại dòng đó, có **Retry**, **Open terminal at root** (để đăng nhập git hay sửa môi trường) và **Skip**. Việc đã xong không chạy lại.
- Xong hết thì nút đổi thành **Done**: tab bỏ nhãn, Overview hiện đúng kết quả.
- Mọi thao tác chạy qua runtime của Orca, nên dùng được cả với workspace trên remote host.

Orca không bao giờ commit hay push.

### 3.10 Bàn phím và trợ năng

Dựng bằng primitive shadcn của Orca để có sẵn focus, phím và vai trò:

- Mở Project Setup thì focus vào nút chính của màn (ô chat ở Start). Enter kích hoạt nút chính, Esc tương đương Finish later.
- Công tắc dùng `Switch`, các lựa chọn dạng chip dùng `ToggleGroup`, danh sách agent ở Choose AI dùng `ToggleGroup` hoặc radio.
- Lỗi dùng `aria-invalid` và `aria-describedby` trỏ tới thông báo; thông báo chặn ở đầu màn dùng `role="alert"`.
- Tiến độ Apply có tên cho trình đọc màn hình; kết quả cuối được thông báo một lần, không thông báo từng dòng.

### 3.11 Trang cấu hình sau khi setup xong

- Mỗi config là một khối có form sửa tại chỗ, theo kiểu `SettingsGroup` của Orca: **Agent** (Setup AI, công tắc agent mặc định), **Repositories** hoặc **Repository** (role từng repo, Add repository), **Workspace Git** hoặc **Local files** (trạng thái, Add remote, xem khối Orca), **Rules** (danh sách file rule kèm dòng _when_, Open, chip prompt và **Open Rules chat**), **Knowledge** (Open in Explorer cho personal docs; cùng khối Team knowledge như bước Knowledge: kiến thức chung và kiến thức theo repo), **Skills & subagents** (chỉ nhiều repo: danh sách đã chép và đã liên kết theo repo, Link prefix, **Sync** cho bản chép thay liên kết, **Open Skills chat**), **Work Source** (board đang nối, Change board, Disconnect hoặc Connect board), **Agent Instructions** (Preview `AGENTS.md` và `instructions.md`).
- **Bố cục theo tab (chốt 2026-12-04, mockup https://claude.ai/artifact/RxWkGJaaxaMSmZzrNu3q7B bản 2, phương án A):** các khối không còn nối nhau trong một cột hẹp. Dưới tiêu đề trang là một hàng tab ngang theo chủ đề: Agent · Repositories (hoặc Repository) · Workspace Git (hoặc Local files) · Knowledge · Skills & subagents · Rules · Work Source · Agent Instructions; mỗi lần hiện một chủ đề. Nội dung rộng tới khoảng 1040 px; chủ đề có hai phần xếp hai cột trên màn rộng, một cột khi hẹp (Agent | Language; Workspace Git | phần root theo dõi; Team knowledge | Repo knowledge; Work Source kết nối | scope; `AGENTS.md` | `instructions.md`). Form trong tab vẫn sửa tại chỗ như các khối hiện có (không mở hộp thoại hay wizard cho việc sửa thường). Tab có thay đổi chưa áp dụng có chấm xanh; tab có lỗi có chấm đỏ. **Apply chung** cho mọi tab: thanh dưới ghi số thay đổi và tên các tab có thay đổi (bấm tên để nhảy tới), Discard và Apply changes áp cho cả trang; Apply gặp lỗi thì mở tab có lỗi đầu tiên và đưa focus vào ô lỗi. Nhớ tab đang mở theo từng workspace; lối vào từ chỗ khác mở đúng tab (Change board ở Overview mở Work Source). Bàn phím theo mẫu tablist: mũi tên trái/phải, Home/End; cửa sổ hẹp thì hàng tab cuộn ngang. Undo theo khối/step giữ nguyên vị trí trong tab.
- Sửa form chưa ghi gì. Thanh dưới cùng hiện số thay đổi, **Discard** và **Apply changes**; Apply chỉ ghi phần thay đổi và sinh lại `.workspace/instructions.md`.
- **Undo theo step và theo khối (chốt 2026-12-03, mockup https://claude.ai/artifact/LfJ38M9uU6vxqDMzvbcPgL bản 2):** chỉ ở chế độ update (trang cấu hình và Update with wizard). Ba mức, mức lớn bao mức nhỏ: **khối** (Knowledge: Whole workspace và từng repo trong Repo knowledge; Rules: Undo từng dòng có sẵn), **step** (nút ghost **Undo changes** ở tiêu đề step/nhóm, kèm chấm xanh trên thanh step của wizard và nhãn _Changed_ ở nhóm trên trang cấu hình), **tất cả** (Discard). Nút chỉ hiện khi khối/step khác giá trị đã lưu; bấm là trả ngay về giá trị đã lưu, không hỏi, thông báo có **Redo** (như Discard/Undo hiện có; Redo hết hiệu lực khi đã sửa tiếp). Undo một repo trong Repo knowledge trả đúng trạng thái đã lưu (vừa tick thì bỏ tick, vừa bỏ tick thì tick lại với nguồn cũ), nút nằm trên dòng repo. Undo một khối/step trả cả hai lựa chọn Repository URL/Local folder và xóa phần nhớ tạm khi đổi lựa chọn. Undo một step chỉ trả trường của step đó; step khác đang dựa vào nó thì báo lỗi như thường, không tự sửa dây chuyền. Các step nhỏ chỉ có Undo của step.
- Việc cần AI hay cần verify mở đúng bước của wizard: **Organize with …** mở Rules, **Open Skills chat** mở Skills & subagents, **Change board** hay **Connect board** mở Work Source.
- Wizard thu lại thành nút **Update with wizard** ở đầu trang (giữ kiểu nút viền như cũ, chỉ đổi chữ; chốt 2026-12-02). Dòng mô tả: _"<tên> is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply."_
- **Cập nhật bằng wizard (chỉ sau khi setup lần đầu đã xong; lần đầu vẫn tuần tự):** UI các bước **giữ nguyên** như wizard thường, chỉ hiển thị sẵn dữ liệu setup đang có (agent cũ được chọn sẵn, rule đang có ở khung phải…). Khác duy nhất: thanh bước **mở hết**, mọi bước hiện ✓ (bước bỏ qua lần đầu vẫn hiện **Skipped**), bấm bước nào cũng nhảy tới được. Review & Apply như cũ; câu trả lời không đổi thì không ghi lại gì. Close khi đã sửa thì hỏi trước khi bỏ (như hiện tại). Không thêm nhãn/chip/nút mới.
- **Bước làm một phần (chốt 2026-12-02, mockup https://claude.ai/artifact/B1umK5YsfPJ3Tq3qcQZx3j):** Knowledge luôn setup Personal docs nên không bao giờ là _Skipped_ cả bước. Khi Team knowledge bị bỏ qua: marker trái vẫn ✓; bên phải thay pill _Skipped_ bằng vòng tròn 24 px có **1/2** ở giữa, nửa xanh (token status-success) = phần đã setup, nửa vàng (status-warning) = phần bỏ qua. Thanh bước thu gọn: vòng nhỏ không số ở góc ✓. Tooltip: _Knowledge · 1 of 2 set up_ / _Personal docs · set up_ / _Team knowledge · skipped_; tên đọc màn hình _Knowledge, 1 of 2 set up: Team knowledge skipped_. Áp dụng ở mọi chỗ thanh bước hiện Knowledge đã xong (setup lần đầu sau khi qua Knowledge, và Update with wizard). Setup Team knowledge rồi thì vòng biến mất. Pill _Skipped_ chỉ còn cho bước bỏ qua toàn bộ.

### 3.12 Agent trong Project Setup (kết quả spike bước 6)

Chi tiết và bằng chứng: [spike](2026-11-30-spike-setup-agent.md).

- **Khung chat nằm ngay trong màn Project Setup** (bước Start, Skills & subagents và Rules), không mở tab agent riêng. Việc này cần tách phần chat gốc của Orca khỏi tab phiên agent để gắn được vào work tab Project Setup; plan bước 6 tính phần tái cấu trúc này.
- **Agent trả kết quả bằng file nháp**: `.workspace/setup/setup-plan.json`, `.workspace/setup/skill-plan.json` và `.workspace/setup/rule-plan.json` theo schema của Orca. Agent tự kiểm bằng lệnh offline `orca workspace-setup check` trước khi báo xong; Orca đọc, kiểm lại và hiện lên màn. Không dùng RPC từ agent vào Orca (sandbox của Codex chặn).
- Thư mục `.workspace/setup/` là ngoại lệ của D5: Orca xóa khi Cancel hoặc khi Apply xong. Workspace một repo sẽ thấy `.workspace/` trong `git status` cho tới lúc đó.
- Câu hỏi của bước Rules nằm trong `rule-plan.json` dưới dạng lựa chọn bấm được; câu trả lời gộp và gửi lại bằng **Send answers**.
- **Mọi prompt setup** (Start, Skills & subagents, Rules) có một dòng: không đọc, không chép và không đưa vào plan file bí mật (`.env`, key, token, credential); gặp thì báo cho member thay vì chép (chốt 2026-12-09, theo prompt của Home Repo pattern).
- Agent nào có chat gốc trên host (kiểm bằng đúng điều kiện của menu mở agent: danh sách agent host đăng ký, capability của host; Claude Code, Codex, OMP, OpenCode…) thì chat Project Setup luôn mở bằng chat gốc, **bỏ qua** mặc định Chat | CLI của member; không đổi cài đặt đã lưu của member. Chỉ agent không có chat gốc trên host đó mới chạy trong tab terminal theo cùng cách ghi file nháp (member dán tin nhắn bằng tay); thẻ Choose AI ghi rõ "Terminal only — pasted by hand · untested" trước khi chọn.
- Chưa kiểm trên remote SSH host và Windows: làm trong bước 6.

## 4. Định dạng file

```text
<root>/
├── AGENTS.md                  ← khối Orca ở đầu file
├── .workspace/
│   ├── instructions.md        ← frontmatter: cấu hình; phần thân: chỉ dẫn do Orca sinh
│   └── rules/                 ← .gitkeep khi chưa có rule
├── .personal-docs/            ← stories/, analysis, plan, NOW.md, evidence
│   └── stories/               ← .gitkeep khi chưa có story
├── .claude/                   ← chỉ workspace nhiều repo, khi bước Skills & subagents có kết quả
│   ├── skills/                ← bản chép (Shared, Duplicate) và liên kết <prefix>-<tên> (Repo-specific)
│   └── agents/                ← như trên, file .md
└── .gitignore                 ← chỉ workspace nhiều repo: khối Orca
```

**Thư mục rỗng (chốt 2026-12-01):** Apply luôn tạo đủ khung thư mục, kể cả khi rỗng: `.workspace/rules/` và `.personal-docs/stories/`. Thư mục nào rỗng thì có file `.gitkeep` (rỗng) để git của root (workspace nhiều repo) theo dõi được và cấu trúc luôn giống nhau. Không ghi đè file có sẵn, Apply lại không tạo thêm, và không xóa `.gitkeep` khi thư mục đã có file.

### Khối Orca trong `AGENTS.md`

```markdown
<!-- aurox:begin — managed by Aurox; edits inside are overwritten -->

**Before doing anything else:** if `.workspace/instructions.md` exists, read it first. It lists this workspace's repositories, rules and personal docs, and its rules override general habits.
<!-- aurox:end -->
```

Chèn ở đầu file. Mỗi lần lưu chỉ ghi lại phần trong hai dấu đánh dấu. Chạy lại không sinh thêm khối. Nếu khối mất (ví dụ sau khi pull), lần sau mở workspace Orca chèn lại.

### `.workspace/instructions.md`

```markdown
---
schemaVersion: 1
kind: multi-repo # hoặc single-repo
docs:
  team: # kiến thức chung; null khi không có
    repo: Mcare21.AgenticAI.V2 # thư mục repo trong root (repo có sẵn hoặc nơi clone); hoặc folder: <path trong root>, hoặc externalFolder: <đường dẫn tuyệt đối ngoài root>
    url: https://dev.azure.com/org/project/_git/Mcare21.AgenticAI.V2 # có khi nhập bằng URL
    branch: custom/team-8
    path: team-8
workSource: # null khi skip; không chứa credential
  provider: azure-devops # azure-devops | jira | github | gitlab | linear
  hosting: services # services | server (azure); cloud | self-hosted (jira)
  url: https://dev.azure.com/CASoftwareDevelopment
  account: an.nguyen@ca.vn # tài khoản đã lưu mà workspace này dùng (định danh, không phải credential)
  auth: azure-cli # azure-cli | pat (azure); api-token | pat (jira); cli (github, gitlab); api-key (linear)
  access: read-only
  scopes: # đúng một (danh sách để đọc được file cũ có nhiều scope: dùng cái đầu); bỏ team/board = cả project. GitHub: `project: <owner>/<số Project>` (vd. awesome-boilerplate-develop/3), không có team/board
    - project: MCare21DevOps
      team: Scrum Team 8
      board: Stories
    - project: Identity
defaultAgent: inherit
roles: [implementation, runtime-verification, automation, reference]
repos:
  - path: MCare21_Shell # tương đối với root, dấu /
    roles: [implementation]
    docs: # tùy chọn: kiến thức riêng của repo này, cùng dạng với docs.team
      repo: shell-docs
      url: https://dev.azure.com/org/project/_git/shell-docs
  - path: MCare21.AutomationTest
    roles: [automation]
    skillPrefix: autotest # chỉ khi repo có mục Repo-specific (3.6b)
skills: # bước Skills & subagents; null khi skip hoặc workspace một repo
  copied: # Shared / Duplicate: bản đã chép vào root, từ đó root là nơi giữ
    - kind: skill # skill | agent
      name: code-review
      from: api # repo lấy bản chép
  linked: # Repo-specific: <root>/.claude/<skills|agents>/<skillPrefix>-<name>
    - kind: skill
      name: generate-test
      repo: MCare21.AutomationTest
    - kind: agent
      name: framework-reviewer # tên file, không có .md
      repo: MCare21.AutomationTest
      mode: copy # link (mặc định) | copy: nơi không tạo được liên kết, cập nhật bằng Sync
---

<!-- aurox:begin — generated by Aurox from the frontmatter above; edits inside are overwritten, change them in Project Setup -->

# A1H workspace

Personal docs: [.personal-docs/](../.personal-docs/) — stories, analysis, plans, NOW.md, evidence
Team knowledge: [Mcare21.AgenticAI.V2/team-8](../Mcare21.AgenticAI.V2/team-8) — branch custom/team-8

## Repositories

- `MCare21_Shell` — implementation · repo knowledge: [shell-docs](../shell-docs)
- …

## Skills and subagents

When working in a repository, use its own skills and subagents first (linked here as `<prefix>-<name>`), then the workspace's, then your global ones.

## Rules — open the file when the situation matches

- [rules/code-conventions.md](rules/code-conventions.md) — When writing or reviewing code …

## Docs — open when the situation matches

- [.business-docs/INDEX.md](../.business-docs/INDEX.md) — Ticket specs by sprint …

<!-- aurox:end — your own notes go below this line -->

<phần ghi chú tự do của member, Orca không sửa>
```

- Frontmatter là nguồn dữ liệu. Phần thân trong khối đánh dấu do Orca sinh lại mỗi khi lưu Project Setup. Phần ngoài khối là của member.
- Đường dẫn lưu tương đối, dùng dấu `/`. Main hoặc runtime mới resolve ra đường dẫn thật.
- Dòng **Team knowledge** do Aurox sinh từ `docs.team`, nằm ngay dưới dòng Personal docs (không nằm trong danh sách Docs). Team knowledge ngoài root ghi `Team knowledge: \`/đường/dẫn\` — outside the workspace`. Kiến thức riêng của repo (`repos[].docs`) nằm cuối dòng repo đó trong mục Repositories: `· repo knowledge: [..](..)` (D20).
- Mục **Skills and subagents** chỉ có khi `skills.copied` hoặc `skills.linked` không rỗng; Aurox sinh lại mỗi lần lưu.
- Mọi dòng trong mục Docs được giữ nguyên khi sinh lại (link URL, link do member viết tay, tiêu đề con `###`); chỉ dòng Team knowledge được dựng lại.
- Workspace một repo khai đúng một repo `path: .` (root).
- Quy tắc đường dẫn trong root: không có `\`, ký tự điều khiển, `:`; không có đoạn rỗng, `.`, `..`; không đoạn nào kết thúc bằng `.` hoặc dấu cách. `docs.team.externalFolder` phải là đường dẫn tuyệt đối.
- URL: `workSource.url` chỉ http(s), không có user/password. `docs.team.url` (clone) nhận https, `ssh://` và dạng `git@host:path`, cho phép tên user (như Azure DevOps) nhưng không cho password.

### File rule (`.workspace/rules/*.md`)

```markdown
---
when: When writing or reviewing code: English comments and names, Material classes
---

<nội dung rule>
```

### Khối Orca trong `.gitignore` (workspace nhiều repo)

Gồm các repo con và bộ mẫu chung cho file bí mật và file cá nhân: `.env`, `.env.*`, `!.env.example`, `*.local.*`, `.claude/settings.local.json`. Không đụng tới phần còn lại của file. Marker: `# aurox:begin — managed by Aurox` / `# aurox:end`, đặt ở cuối file. Có liên kết Repo-specific (3.6b) thì khối thêm `.claude/skills/<prefix>-*` và `.claude/agents/<prefix>-*.md` cho từng prefix; bản chép Shared/Duplicate không bị ignore để commit được trong git của root.

### Khối Orca trong `.git/info/exclude` (workspace một repo)

`/.workspace/` và `/.personal-docs/`, neo theo root để không ẩn thư mục cùng tên trong package con.

### Marker của khối Aurox (chốt 2026-12-03)

- Khoá marker là `aurox:` (trước đây là `orca-workspace:`). Nhãn sau `—` nói rõ cho agent: khối do máy sinh, sửa trong khối sẽ bị ghi đè, sửa ở Project Setup; ghi chú riêng viết dưới `aurox:end`.
- File cũ: Aurox vẫn đọc khối `orca-workspace:` với nhãn cũ. Lần ghi kế tiếp thay khối cũ bằng marker mới tại chỗ, mọi byte ngoài khối giữ nguyên. File có cả khối cũ lẫn khối mới thì từ chối ghi (như khối trùng).
- Rich editor: riêng dòng marker của Aurox (mới và cũ) hiện thành vạch chia mỏng có nhãn nhỏ ("Generated by Aurox from Project Setup · edits inside are overwritten" / "End of Aurox section · your own notes go below"), vùng trong khối tô nền rất nhạt. Các comment HTML khác vẫn hiện dạng khối nguồn như Orca. Khi lưu, dòng marker giữ nguyên từng byte. Mockup: `aurox-markers` v1.

### Kiểm Claude (mục 3.8) khi Apply

Ghi `AGENTS.md` trước, rồi mới chạy kiểm Claude trên nội dung mới. File Claude là symlink tới `AGENTS.md` (so đường dẫn thật) hoặc đã mang khối Orca của `AGENTS.md` thì coi như đã đủ, không ghi vào.

### Giới hạn đã biết của thư viện định dạng

- Ví dụ code thụt lề bốn dấu cách có marker hoặc `@AGENTS.md` không được coi là code (chỉ nhận khối ``` và ~~~).
- `when` viết nhiều dòng kiểu folded bị gộp thành một dòng khi đọc và ghi.
- Không nhận `@AGENTS.md` khi import gián tiếp hoặc dính dấu câu, và chưa xét `.claude/CLAUDE.md`; hệ quả chỉ là đề xuất thừa.
- Đổi cấu hình thì toàn bộ frontmatter được định dạng lại khoảng cách; comment, key lạ, anchor và thứ tự vẫn giữ.

### Liên kết skill và subagent (chốt 2026-12-09)

- Là một loại ghi riêng của Apply, không đi qua đường ghi file thường (vốn từ chối link và từ chối ghi vào repo con). Host kiểm trước khi tạo: liên kết nằm đúng `<root>/.claude/skills/<prefix>-<tên>` hoặc `<root>/.claude/agents/<prefix>-<tên>.md`; `<root>/.claude` và các thư mục con của nó không phải link; đích sau khi resolve thật nằm trong `.claude/skills/` hoặc `.claude/agents/` của một repo có trong `repos`.
- Chỗ đặt đã có thứ không do Aurox tạo (file, thư mục, liên kết trỏ chỗ khác) thì không ghi đè: dòng đó lỗi kèm **Retry** / **Skip**.
- Apply lại: liên kết đúng thì giữ, thiếu thì tạo; liên kết do Aurox tạo mà không còn trong `skills.linked` thì xóa. Chỉ xóa liên kết, không bao giờ xóa đích.
- macOS, Linux: symlink tương đối (`../../MCare21.AutomationTest/.claude/skills/generate-test`), dời cả root vẫn chạy.
- Windows: skill (thư mục) dùng junction, không cần quyền admin; junction lưu đường dẫn tuyệt đối nên dời root thì Aurox tạo lại khi mở workspace. Subagent (file) không có kiểu tương đương không cần quyền, nên chép và ghi `mode: copy`; trang cấu hình có **Sync** chép lại khi repo đổi.
- Remote host: tạo trên máy remote qua runtime của Orca, cùng các kiểm tra trên.

### Giới hạn đã biết của Apply

- Host kiểm tra đường dẫn (không link, không `.git`, không vào repo con) rồi mới ghi, nên còn một khe giữa lúc kiểm tra và lúc ghi: một tiến trình cục bộ đổi thư mục cha thành link đúng lúc đó có thể chuyển hướng lần ghi (ví dụ `.gitkeep` của khung thư mục). Ngoài mô hình đe dọa của Phase 1 (một người dùng trên máy của mình), nên chưa xử lý.

## 5. Điểm kỹ thuật còn mở

Điểm tích hợp với Orca (thêm repo, quét repo con, ghi file, git, agent, credential) nằm ở mục 2 của [Phase 1 · Plan triển khai](../plans/2026-11-30-phase1-implementation.md). Để sau Phase 1: repo con thêm skill hay subagent sau khi đã Apply thì Aurox báo (vd. _2 new skills in autotest · Link_); hiện phải mở lại bước Skills & subagents. Còn hai câu sẽ trả lời bằng spike của bước triển khai 6: khung chat trong Project Setup dùng phiên agent gốc như thế nào, và agent trả setup plan về cho Orca ra sao.

## 6. Nghiệm thu

- **P1** · Add Workspace trên folder trống, folder có repo chưa có git, A1H, và một repo đơn đều mở được đúng Project Setup. Cancel, Finish later hay đi sang màn khác không ghi gì. Mở lại thì còn nguyên câu trả lời.
- **P2** · Folder trống: Apply clone đủ repo. Một repo clone lỗi thì Retry được và không clone lại các repo đã xong.
- **P3** · A1H: quét thấy đủ 9 repo dù root có git và các repo con bị ignore.
- **P4** · Không có agent nào dùng được thì Choose AI hiện hướng dẫn cài đặt, Check again tìm thấy agent vừa cài, Continue không đi tiếp khi chưa có agent. Đổi agent ở Choose AI thì khung chat ở Start và Rules dùng agent mới.
- **P5** · Apply hai lần liên tiếp không sinh thêm khối Orca, không lặp dòng trong `.gitignore`, `.git/info/exclude` hay `AGENTS.md`.
- **P6** · Sau Apply, một phiên Claude Code và một phiên Codex mở bằng tay ở root đều đọc `.workspace/instructions.md` trước. Phiên do Orca mở thì luôn đọc.
- **P7** · Không có file nào trong repo con bị tạo hay sửa, trừ các repo được clone.
- **P8** · Workspace trên remote host chạy được cùng luồng.
- **P9** · Work Source: verify lỗi giữ form để thử lại. Không có credential nào xuất hiện trong file của workspace.
- **P10** · Sau khi setup xong, Project Setup mở trang cấu hình. Sửa một form rồi Apply changes chỉ ghi lại phần đã đổi; Discard không ghi gì.
- **P11** · Workspace một repo: sau Apply, `git status` chỉ báo `AGENTS.md`. `.workspace/` và `.personal-docs/` không hiện.
- **P12** · Lần đầu mở fork trên profile có sẵn project: mỗi repo cũ thành một tab nhãn Setup, ProjectGroup thành workspace nhiều repo, không có file nào bị ghi.
- **P13** · Workspace như A1H (đã phát hiện đủ repo) đi hết 10 bước của Phase 1 chỉ bằng Continue với giá trị mặc định; các bước tùy chọn bỏ qua được bằng Skip step.
- **P14** · Bấm Continue khi còn thiếu luôn hiện lý do; không có nút chính nào bị khóa mà không giải thích.
- **P15** · Run in background: dùng được phần còn lại của app trong lúc Apply; lỗi khi đang chạy nền hiện banner Needs attention và mở lại đúng dòng lỗi.
- **P16** · A1H: bước Skills & subagents đề xuất 7 skill và 6 subagent của `MCare21.AutomationTest` là Repo-specific với prefix `autotest`. Sau Apply, một phiên Claude Code mở ở root gọi được `/autotest-generate-test` và subagent `framework-reviewer` ngay từ đầu; không file nào trong repo con đổi; Apply lại không tạo thêm hay đổi liên kết.

## 7. Ngoài phạm vi

Publish sang team knowledge (Phase 3). Analyze preview (Phase 2.4). Launch trong worktree (Phase 4). Đọc work item, My Work, cache và offline của Board (5.6–5.9).

## 8. Home Repo pattern (tham chiếu, 2026-12-09)

[The Home Repo Pattern](https://www.aihero.dev/the-home-repo-pattern) là chuẩn tham chiếu cho workspace nhiều repo: một repo trung tâm chứa skill, `AGENTS.md` và docs dùng chung, agent luôn chạy từ đó, `AGENTS.md` trỏ tới các repo khác. Workspace nhiều repo của Aurox đã gần như vậy (D2, D3, D7, D9, 3.4). **Cách hiểu (chốt 2026-12-09):** "dùng chung" là dùng chung **giữa các repo**: skill, rule, coding standards, glossary, quyết định hệ thống nằm thật trong **root** (root chính là Home Repo), không nằm ở chỗ khác rồi nối vào. Team knowledge chỉ là một repo được trỏ tới. Những điểm học thêm, brainstorm từng điểm:

| #   | Điểm                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Phase dự kiến | Trạng thái     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------- |
| H1  | Agent đứng ở root, trỏ tới worktree của task thay vì cwd trong worktree; giải điểm hoãn "worktree ngoài root mất `.workspace/` và skill".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 4             | Chờ brainstorm |
| H2  | Gom phần dùng chung lên root (gộp H4) bằng bước **Skills & subagents** (3.6b, chốt 2026-12-09). Chỉ kiểm kê **trong repo con**; skill global (`~/.claude/skills`) là lớp riêng của member, dùng cho mọi workspace: không quét, không chép (khác bài vì Aurox có nhiều Home Repo, mỗi nhóm một root). Skill cài từ marketplace/plugin để yên. Bốn loại _shared_ / _duplicate_ / _repo-specific_ / _installed_: shared và duplicate **chép** lên root. **Thứ tự ưu tiên repo → root → global** (xem A1H + MCare21.AutomationTest): repo-specific ở lại repo con (D3), Aurox tạo liên kết `<root>/.claude/skills/<prefix>-<skill>` và `<root>/.claude/agents/<prefix>-<agent>.md`, prefix sinh theo quy tắc ở 3.6b (vd. `autotest`), cách tạo liên kết ở mục 4. `instructions.md` ghi: khi làm trong một repo, dùng skill/subagent của repo đó trước, rồi của workspace, rồi global. Quy tắc lặp lại giữa `AGENTS.md` của repo con chuyển sang bước Rules. Công cụ của tool khác (vd. `.github/skills` của Copilot) không đụng. | 1             | Đã chốt        |
| H3  | **Chốt 2026-12-09 (Bước 1 của bài):** mỗi workspace là **một nhóm làm việc = một Home Repo**; repo của nhóm luôn nằm trong root, **không trỏ repo ngoài root**. Bảng Repositories hiện thêm **ngày commit cuối** và **public/private**. Dòng trỏ repo trong `instructions.md` theo mẫu của bài: `<name> (<what it is>): <path>. Clone from <remote> if missing.`, thêm _"Read its AGENTS.md first."_ khi repo con có file đó; _what it is_ do agent đề xuất ở bước Repositories, member sửa được.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 1             | Đã chốt        |
| H5  | **Chốt 2026-12-09: root là của riêng mỗi người** (giữ D8, D12): git local, `.personal-docs/` trong root. Root không có remote cho cả team. Phần dùng chung giữa các repo vẫn nằm trong root (H2); team knowledge là repo được trỏ tới.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 1             | Đã chốt        |
