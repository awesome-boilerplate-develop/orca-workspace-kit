# Thanh trái, menu workflow và Overview

Spec nhỏ theo chức năng · Chờ review · Chi tiết hóa W01 (thanh trái), W04 (Overview) và mục 1.4–1.6 của plan.

**Mốc giao diện** · [Prototype](workspace-kit-prototype.html). Ô **Demo · phase** ở dưới cùng đổi phase để xem menu và Overview thay đổi.

## 1. Hiện trạng Orca

| Điểm       | Hiện trạng                                                                                                                                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thanh trái | `components/sidebar/index.tsx`. Trên cùng là `SidebarNav` (Search, Setup guide, Tasks, Artifacts, Skills, Automations, Agent Dashboard, Mobile). Giữa là Bots và Projects, đổi chỗ được qua `sidebarProjectsFirst`. Chân có Settings và Help. |
| Search     | Nút mở command palette (`WorktreeJumpPalette`), tìm trên mọi repo: worktree, tab, task, settings, bot. Không tìm nội dung file.                                                                                                               |
| Ẩn mục     | Mỗi hàng trong `SidebarNav` có tùy chọn **Hide from sidebar** trong Settings.                                                                                                                                                                 |
| Mở rộng    | Chưa có điểm mở rộng cho thanh trái. `sidebarCards` mới được đặt chỗ, chưa làm.                                                                                                                                                               |
| Sessions   | Trang Activity liệt kê phiên agent nhưng chưa lọc theo workspace.                                                                                                                                                                             |

## 2. Quyết định

| #   | Quyết định                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Fork **chỉ có chế độ workflow**: không có công tắc, không giữ giao diện cũ. Các e2e của Orca đụng tới danh sách Projects hay các hàng sidebar cũ được sửa hoặc xóa cùng bước triển khai thay đổi, để CI không đỏ.                                                                                                                                                                                                                                                                                                                        |
| S2  | Thanh trái **chỉ còn Search, Bots, menu workflow**, chân thanh trái giữ đủ bốn nút như Orca: **Settings, Help, Reveal current, Workspace board** (Reveal current chỉ dùng cho bot, với workspace thì bị vô hiệu kèm lý do). Mọi mục gốc khác bị bỏ, kể cả section Projects và hàng Tasks. **App rail luôn tắt** trong fork, không có công tắc (Orca bật rail mặc định cho profile mới). Repo con và worktree vẫn xem được ở Explorer, Source Control, Sessions và Search. _Cập nhật 2026-12-08: thêm danh sách worktree dưới menu (S7)._ |
| S3  | **Search giữ nguyên như Orca**, tìm trên mọi workspace.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| S4  | Menu workflow nằm ở **chỗ của section Projects**, để dùng lại phần chia khung và đổi chỗ với Bots.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| S5  | Mục nào chưa có ở phase hiện tại thì **ẩn hẳn**, không hiện dạng mờ.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| S6  | Màn workflow (Overview, Story Plan, Board…) **mở thành một work tab** ở hàng thứ hai, giống mọi tab khác. Chọn mục ở menu trái thì tab đó đổi nội dung.                                                                                                                                                                                                                                                                                                                                                                                  |
| S7  | **Danh sách worktree theo workspace (chốt 2026-12-08, sửa 2026-12-09, [mockup](https://claude.ai/artifact/TpUnber1AUnbuxg5c8Lp97) bản 2):** ngay dưới menu workflow, hiện workspace **như Orca hiện đúng một project là root của workspace** (như A1H thêm vào Orca), và chỉ project đó. Giao diện theo mockup bản 2, tính năng của Orca. Chi tiết ở mục 3b.                                                                                                                                                                             |

## 3. Menu workflow

| Mục                                   | Nhóm      | Có từ phase         | Mở ra                                                                                                                                                                         |
| ------------------------------------- | --------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview                              |           | 1                   | Overview của workspace                                                                                                                                                        |
| Board                                 | Intake    | 1 (chốt 2026-12-05) | Work tab Board: work item của board đã kết nối, chỉ đọc; chỉ hiện khi workspace đã nối board (spec Project Setup 3.7). Kanban, My Work, cache: Phase 5                        |
| Story Plan                            | Execution | 2                   | Story đang chọn                                                                                                                                                               |
| Local Board                           | Execution | 3                   | Bảng task local                                                                                                                                                               |
| Sessions                              | Execution | 2                   | Danh sách phiên của workspace                                                                                                                                                 |
| Handoff                               | Execution | 4                   | Bàn giao                                                                                                                                                                      |
| Personal docs (trước là Project Docs) |           | 1                   | `.personal-docs/` trong Explorer                                                                                                                                              |
| Project Setup                         |           | 1                   | Wizard khi chưa setup xong; trang cấu hình (form từng config) khi đã setup, xem [spec Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md) mục 3 và 3.11 |

Mục đang chọn được nhớ riêng theo từng workspace (xem [spec Workspace Tabs](2026-11-30-workspace-tabs-context.md) mục 4).

## 3b. Danh sách worktree của workspace (S7)

- **Ý chính:** một workspace hiện như một project Orca, là **root của workspace** (workspace một repo: repo đó; nhiều repo: thư mục root, như A1H). Danh sách chỉ có project đó.
- **Vị trí:** trong khung của menu workflow, ngay dưới menu. Menu đứng yên, danh sách cuộn riêng. Không có tab workspace thì không có danh sách.
- **Nội dung:** thẻ checkout chính của root (avatar, nhánh hoặc tên thư mục, ⌂, thời gian, dòng _N agents_ gập được), các worktree khác của repo root, và worktree con (lineage) gập dưới chip _N child_ của thẻ cha như Orca. **Repo con không xuất hiện** (trong Orca chúng không phải project); worktree của repo con chỉ hiện khi là worktree con của một thẻ đang hiện, nằm dưới thẻ cha. Worktree nằm ngoài thư mục root vẫn hiện vì xét theo repo. Đổi tab thì danh sách đổi theo; cùng host với tab.
- **Giao diện (mockup bản 2):** tiêu đề **Worktrees · N**, nút gập và **＋** tạo worktree cho repo root. Kiểu thẻ mới của Orca, không nhóm theo project, không có header Projects, không có menu tùy chọn (Group by, Sort by, Card style, Filters) và không có Add project.
- **Tính năng của Orca giữ nguyên:** bấm thẻ mở worktree, bấm dòng agent mở tab của agent, menu chuột phải, trạng thái agent, Cmd+1–9 và Reveal current theo đúng danh sách.

## 4. Overview (1.6)

Overview trả lời câu hỏi _"quay lại workspace này thì làm gì tiếp?"_.

| Phần                                                 | Nội dung                                                                                                                                                                                                                                           | Có từ phase |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Banner **Setup paused / Applying / Needs attention** | Dừng ở bước nào, còn mấy bước, nút **Finish setup**. Chỉ hiện khi setup chưa xong.                                                                                                                                                                 | 1           |
| Nút nhanh                                            | Analyze Story (khi đã có story), Open Board (khi đã kết nối board), Open personal docs (trước là Open Project Docs, đổi 2026-12-11). Project Setup chỉ nằm ở thẻ Workspace để không lặp. Nút nào thuộc phase chưa tới thì ẩn.                      | 1           |
| **Get started**                                      | Project Setup, mở agent mặc định ở root, mở personal docs trong Explorer. Chỉ hiện ở Phase 1, khi chưa có story.                                                                                                                                   | 1           |
| **Continue**                                         | Story đang làm, nguồn, giai đoạn hiện tại, **NEXT STEP** được tô nổi, Waiting on, phiên gần nhất. Nút Open Story Plan, Resume session, Open Story Folder. Chưa có story thì là thẻ trống với **Analyze Story** (và Open Board hoặc Connect Board). | 2           |
| **Other stories**                                    | Các story khác kèm trạng thái, nút Open Board.                                                                                                                                                                                                     | 2           |
| **Workspace**                                        | Root, Git (kèm lời nhắc backup khi không có remote), agent mặc định, rules, team docs, board (từ Phase 5), các repo nhóm theo role. Repo chưa clone có đánh dấu. Nút Project Setup.                                                                | 1           |

Dữ liệu của thẻ Continue đến từ Phase 2–4: snapshot story, analysis đã chốt, plan, task, NOW.md, phiên agent. Đặc tả nguồn dữ liệu chốt ở các mục đó.

## 5. Nghiệm thu

- **O1** · Thanh trái chỉ còn Search, Bots, menu workflow (kèm danh sách worktree của workspace, S7) và Settings. Bộ e2e chạy xanh sau khi bỏ giao diện cũ.
- **O2** · Menu chỉ hiện các mục của phase đã ship. Chuyển workspace thì giữ đúng mục đang chọn của từng workspace.
- **O3** · Workspace vừa setup xong có Overview đúng với kết quả setup: repo theo role, rules, team docs, board.
- **O4** · Workspace đang setup dở có banner Finish setup; đang Apply nền có banner View progress; có bước lỗi có banner Needs attention. Bấm vào thì mở lại Project Setup với các câu trả lời và tiến độ cũ.
- **O5** · Search ⌘K vẫn tìm trên mọi workspace. Chọn kết quả thuộc workspace khác thì chuyển sang tab đó.
- **O6** · Mỗi tab workspace chỉ hiện project root của nó như Orca hiện project đó (một thẻ checkout chính, worktree khác của root, worktree con dưới chip); repo con không thành thẻ hay nhóm riêng; đổi tab thì danh sách đổi theo; giao diện theo mockup bản 2.
