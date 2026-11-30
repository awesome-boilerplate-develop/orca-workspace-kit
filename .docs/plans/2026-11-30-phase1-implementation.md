# Phase 1 · Plan triển khai

Chờ duyệt · Áp dụng cho các spec đã chốt: [Workspace Tabs](../specs/2026-11-30-workspace-tabs-context.md), [Thanh trái + Overview](../specs/2026-11-30-sidebar-overview.md), [Add Workspace + Project Setup](../specs/2026-11-30-add-workspace-project-setup.md). Mốc giao diện: [Prototype](../specs/workspace-kit-prototype.html).

## 0. Baseline (Phase 0) đã xong

- App chạy được ở chế độ headless với profile riêng qua fixture e2e (`tests/e2e/desktop/electron-fixtures/orca-app.ts`). Build `--mode e2e` để có `window.__store`. Chụp ảnh qua CDP, không hiện cửa sổ. Test baseline pass trong 20 giây.
- Chạy e2e: `ORCA_BACKGROUND_LAUNCH=1 pnpm run test:e2e <tên spec>` (lần đầu build `--mode e2e`; `SKIP_BUILD=1` khi build còn mới). pnpm 12.18.0 của máy đã được cài lại cho đúng.
- Bố cục thật: Orca không có titlebar chạy ngang cả cửa sổ. Cột trái giữ điều khiển cửa sổ. Cột giữa bắt đầu bằng thanh tab của tab group. Panel phải có thanh icon riêng. Đáy có thanh trạng thái. Mặc định theme sáng.

## 1. Quyết định đầu vào

Các quyết định sản phẩm nằm trong ba spec ở đầu file (D1–D19, S1–S6, T1–T5). Riêng cho triển khai: repo con đăng ký như project bình thường (D14); làm bước 1–5 trước, bước 6 chờ spike. Thời điểm chạy spike (song song hay sau bước 5) còn chờ chốt.

## 2. Phát hiện ảnh hưởng tới cách làm

| #   | Phát hiện                                                                                                                                                                              | Cách xử lý                                                                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Work tabs đã nằm trong tab group (`split-group-mount.ts:68-84`, `TabGroupPanel.tsx:283-357`). Tab group ở mép trên tự làm titlebar nhờ hai cờ trong `TabGroupSplitNodeTree.tsx:63-64`. | Thêm hàng tab workspace ở đầu cột giữa, tắt hai cờ đó.                                                                                                              |
| F2  | Mở màn React thành work tab cần thêm một loại `TabContentType`, theo tiền lệ `'git-graph'` (khoảng 28 file).                                                                           | Tách thành bước 3.                                                                                                                                                  |
| F3  | `addRepoPath(path, 'git')` đăng ký thư mục gốc của repo cha nếu folder là thư mục con.                                                                                                 | Add Workspace tự kiểm `--show-toplevel`.                                                                                                                            |
| F4  | Chưa có `git init` cho folder đã tồn tại, chưa có lệnh ghi `.git/info/exclude`.                                                                                                        | Thêm IPC và RPC: `repos:initGit` / `repo.initGit`, `git:appendInfoExclude` / `git.appendInfoExclude`.                                                               |
| F5  | `repos:clone` tự đăng ký project.                                                                                                                                                      | Khớp D14, dùng lại nguyên.                                                                                                                                          |
| F6  | Chỉ Claude và Codex có trạng thái đăng nhập. Phiên bản agent chỉ báo khi agent cũ hơn bản mới nhất.                                                                                    | Ô Setup AI ghi detected với agent không phải Claude/Codex. Kiểm `claude --version` riêng ở bước Agent Instructions.                                                 |
| F7  | Azure DevOps chỉ nhận cấu hình qua biến môi trường, không có API Boards.                                                                                                               | Work Source làm ở Phase 5.                                                                                                                                          |
| F8  | `scanNestedRepos` dừng ở root git, áp gitignore, bỏ qua thư mục ẩn, độ sâu tối đa 8. Renderer không truyền `options`.                                                                  | Thêm option `includeGitRoot` và `includeIgnoredRepos`, truyền qua IPC, RPC và schema.                                                                               |
| F9  | Ghi file qua `writeRuntimeFile`, chỉ cho phép dưới root repo đã đăng ký.                                                                                                               | Dùng lại.                                                                                                                                                           |
| F10 | Bỏ giao diện cũ sẽ làm hỏng các e2e đang click danh sách Projects và các hàng sidebar cũ.                                                                                              | Bước 1 kiểm kê các test bị ảnh hưởng. Test nào chỉ thao tác điều hướng thì sửa sang menu mới hoặc `window.__store`; test nào kiểm chính tính năng đã bị bỏ thì xóa. |

## 3. Các bước triển khai

Mỗi bước đứng riêng được và kiểm riêng được, theo thứ tự phụ thuộc.

### Bước 1 · Thanh trái mới (S1–S5)

- Rẽ nhánh tại `components/sidebar/index.tsx:323-324`. Giữ Search (`SidebarNav.tsx` tới dòng 137), Bots và `SidebarToolbar`. Bỏ các hàng từ dòng 138 trở đi và section Projects. Đặt `WorkflowMenu` vào chỗ của Projects.
- Component `components/workflow/menu/`: danh sách mục theo phase. Phase 1 chỉ có Overview, Project Docs, Project Setup.
- Trường UI mới `workflowMenuByWorkspace`, theo mẫu `sidebarProjectsFirst` và `activityBarBotOrder` (type, zod schema, đọc/ghi ở main, hydrate ở renderer, WSL-move disposition).
- Kiểm kê và sửa các e2e bị ảnh hưởng (F10).
- **Kiểm:** ảnh CDP, bộ e2e liên quan chạy xanh.
- **Lối vào mất khi bỏ section Projects (bước 2 trở đi lo):** menu Add project / New workspace, sort và filter project, menu chuột phải của thẻ worktree, hoàn tác WSL-move và Show hidden projects, lối vào Tasks / Automations / Skills / Mobile (hàng sidebar đã ẩn). Bước 2 thay bằng tab workspace và nút `+`; các mục còn lại cần chốt chỗ mới khi brainstorm.

### Bước 2 · Tab workspace, khôi phục ngữ cảnh, chuyển project cũ (1.1, 1.3, D16)

- Trường UI mới `workflowWorkspaceRepoIds`, có thứ tự.
- Hàng tab ở đầu cột giữa trong `AppWorkspaceShell.tsx`, tắt cờ titlebar của tab group (F1). Có overflow `»`, tên trùng kèm thư mục cha, nhãn host, nhãn Setup / Setting up.
- Chuyển workspace: worktree có `lastVisitedAtByWorktreeId` mới nhất trong repo, mặc định là worktree gốc, rồi gọi `activateAndRevealWorktree`.
- Dấu chấm báo hiệu: gộp `selectWorktreeAgentActivitySummary(...).hasPermission` trên các worktree của workspace và của các repo con đã đăng ký.
- Đóng tab: đếm PTY và phiên agent đang chạy, hỏi xác nhận, dừng qua API teardown sẵn có. Không xóa repo khỏi Orca.
- Thư mục không còn tồn tại: kiểm trạng thái đường dẫn cho Repo, dùng lại `folder-workspace-path-status`. Màn Folder not found có Locate… và Remove from tabs.
- **Chuyển project cũ (D16):** chạy một lần khi `workflowWorkspaceRepoIds` chưa có trong profile. Mỗi repo không nằm trong folder của repo khác thành tab nhãn Setup. ProjectGroup có `parentPath` thì thêm root của group thành Repo `folder` và tạo tab. Không ghi file nào.
- **Kiểm:** ảnh CDP với hai workspace, chuyển qua lại, restart profile. Một profile có sẵn repo và ProjectGroup để kiểm phần chuyển.

### Bước 2b · Menu + của work tab ở root, thẻ repo ở panel phải (1.10, 1.11)

- Menu **+** giữ nguyên của Orca; agent và New Terminal luôn mở ở root, thêm **New Terminal in… ▸** cho repo con. Không có Open in Another Folder.
- Panel phải của workspace nhiều repo dùng lại thẻ từng repo của folder workspace: Source Control theo thứ tự root → có thay đổi → sạch; Checks chỉ repo có PR.
- Xác định workspace và root chỉ qua `active-workflow-workspace.ts`.
- **Kiểm:** H7, H8 bằng ảnh CDP.

### Bước 3 · Màn workflow dạng work tab + Overview Phase 1 + trang Project Setup

- `TabContentType` mới `'workflow'` theo tiền lệ `'git-graph'`. Mỗi workspace có tối đa một tab workflow. Chọn mục ở menu trái thì đổi nội dung tab đó.
- Overview Phase 1: banner Setup paused, Get started, thẻ Workspace đọc từ `.workspace/instructions.md`.
- Project Setup chọn chế độ theo trạng thái: chưa setup xong thì mở wizard (làm ở bước 5); đã setup thì mở **trang cấu hình** (spec mục 3.11). Ở bước này trang cấu hình chỉ hiển thị giá trị đọc từ `.workspace/instructions.md` và nút Run guided setup again; form sửa và Apply changes làm ở bước 5 vì cần thư viện ghi file của bước 4.
- **Kiểm:** ảnh CDP. Phiên được lưu và khôi phục khi restart.

### Bước 4 · Định dạng file (thư viện thuần, có test)

- `src/shared/workspace-kit/workspace-instructions.ts`: đọc và ghi frontmatter của `.workspace/instructions.md` (`schemaVersion: 1`), sinh phần thân trong khối đánh dấu, giữ nguyên phần ghi chú của member.
- `src/shared/workspace-kit/marked-block.ts`: chèn hoặc cập nhật khối `orca-workspace:begin/end` trong `AGENTS.md` (ở đầu file), `.gitignore`, `.git/info/exclude`, `CLAUDE.md`/`CLAUDE.local.md`. Giữ nguyên mọi chữ ngoài khối.
- **Test được commit** (round-trip, mất dữ liệu): đọc rồi ghi lại không đổi; chạy hai lần không sinh khối thứ hai; chữ ngoài khối được giữ nguyên; đường dẫn repo không thoát được khỏi root.

### Bước 5 · Add Workspace + Project Setup có hướng dẫn, các bước không cần AI

Chia ba phần: **5A** engine (kiểu dữ liệu nháp lưu trong userData của Orca, F4, F8, dựng danh sách việc Apply, chạy Apply nền, mở rộng nút +, câu prompt D9); sau đó **5B** wizard và **5C** trang cấu hình chạy song song trên hợp đồng của 5A.

- **Nút +:** `window.api.repos.pickFolder` (remote dùng `RemoteFileBrowser`). Xác định kiểu workspace (D15) bằng `--show-toplevel` và quét nhanh. `addRepoPath` (F3), thêm vào danh sách tab, mở work tab Project Setup.
- **Chế độ hướng dẫn trong work tab workflow (D17):** rail gồm các bước theo kiểu workspace (Phase 1: nhiều repo 8 bước, một repo 7 bước; Work Source thêm ở Phase 5), lưu nháp theo workspace khi đi khỏi tab, Skip step cho bước tùy chọn, Continue luôn bấm được và hiện lý do khi thiếu (D19). Dùng `Select`, `Switch`, `ToggleGroup`, `Button` của Orca.
- **Bước và màn:** Choose AI (agent phát hiện được, công tắc agent mặc định; agent chưa đăng nhập có Sign in; không có agent thì hướng dẫn cài theo hệ điều hành của host, Open terminal at root, Check again). Chỉ đi tới được các bước đã qua (rail khóa bước chưa tới). Start (chỉ kết quả quét, chat ở bước 6) và Repositories (F8, bảng quy tắc file đặc trưng) hoặc Repository. Workspace Git (`git:checkIgnored`, `repos:initGit`) hoặc Local files (`.git/info/exclude`). Rules (chỉ bảng quyết định, Organize khi có chat). Docs. Docs mặc định Skip team docs, cảnh báo khác nhánh hoặc folder ngoài root. Agent Instructions (xem trước khối `AGENTS.md` và `instructions.md`; kiểm Claude theo mục 3.8: chỉ đề xuất `@AGENTS.md` khi có sẵn `CLAUDE.md`/`CLAUDE.local.md` chưa import, kiểm `claude --version`). Review & Apply tóm tắt, Change mở lại đúng bước.
- **Apply:** chạy qua `writeRuntimeFile` / `createRuntimePath`, có Retry, Open terminal at root và Skip, chạy nền được (Run in background, banner View progress / Needs attention trên Overview). Mở lại từ banner Needs attention thì focus vào đúng dòng lỗi.
- **Trang cấu hình sau setup (mục 3.11):** form từng config, gom thay đổi, Discard / Apply changes chỉ ghi phần đã đổi rồi sinh lại `instructions.md`; Organize with AI mở bước Rules của wizard.
- **Bàn phím và trợ năng (mục 3.10):** focus vào nút chính hoặc ô chat khi mở bước, Enter cho nút chính, Esc tương đương Finish later, lỗi gắn `aria-describedby`, thông báo đầu màn dùng `role="alert"`.
- **Prompt của phiên do Orca mở:** khi workspace có `.workspace/instructions.md`, thêm câu "Read `.workspace/instructions.md` first" vào đầu prompt trong luồng mở agent (`launch-agent-in-new-tab.ts` và các chỗ soạn prompt khởi động).
- **Kiểm:** CDP với bốn kiểu folder trong thư mục tạm (trống, có repo chưa git, root git có repo con bị ignore, repo đơn). Kiểm file trên đĩa sau Apply, `git status` của repo đơn, Apply hai lần, chạy nền rồi quay lại (P1, P3, P5, P7, P11, P13–P15).

### Bước 6 · Spike, rồi chat trong Project Setup

Spike đã chạy song song với bước 1–5 và đã chốt (spec mục 3.12): khung chat nằm trong màn Project Setup (cần tách chat gốc khỏi tab phiên agent), agent ghi nháp `.workspace/setup/*.json` và tự kiểm bằng `orca workspace-setup check`, Rules gửi câu trả lời gộp, agent khác chạy trong terminal.

- Spike trả lời hai câu: nhúng phiên agent gốc vào work tab Project Setup hay mở tab agent riêng rồi quay về; agent trả setup plan và rule plan theo schema JSON bằng cách nào.
- Sau spike, viết plan riêng cho bước này và duyệt trước khi code.

### Ngoài Phase 1

Work Source (F7) làm ở Phase 5.

## 4. Cách kiểm chung

- Giao diện theo [STYLEGUIDE](../../docs/STYLEGUIDE.md), token trong `src/renderer/src/assets/main.css` và primitive shadcn, đúng cả theme sáng lẫn tối. Prototype chỉ là bản xem tạm cho luồng và bố cục, không lấy màu hay kích thước từ đó.
- Skill `ui-ux-pro-max` (cài cục bộ ở `.claude/skills/`, không commit) chỉ dùng cho hướng dẫn UX, trợ năng và rà lại UI. Không dùng phần tạo design system (bảng màu, font, style) của skill, vì màu và kiểu chữ lấy từ token của Orca.
- Mỗi bước: `pnpm check:changed` một lần khi sửa xong. Không chạy thêm `pnpm tc`, `pnpm lint` hay cả bộ test.
- UI: một spec e2e tạm chỉ chạy trên máy, chụp ảnh qua CDP với kích thước cửa sổ cố định, không commit. Chỉ commit test cho bước 4. Hành trình chính (thêm workspace, setup, chuyển tab) đưa vào golden journey khi Phase 1 xong.
- Đa nền tảng: đường dẫn đi qua helper trong `shared/file-access`. Phím tắt đi qua hệ thống phím tắt của Orca.
- Remote host: mọi thao tác ghi, quét và git đi qua runtime client sẵn có.
- Mỗi bước một commit trên nhánh `dev`. Chỉ push khi bạn bảo.
