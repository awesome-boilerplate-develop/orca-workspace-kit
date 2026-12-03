# Tiến độ review và triển khai

Cập nhật: 2026-12-03 · Quy trình trao đổi theo [notes.md](notes.md).

## Về prototype

[Prototype](specs/workspace-kit-prototype.html) và [HTML final](specs/workspace-kit-orca-workflow-final-sample.html) là **bản xem tạm UI**. Chúng chỉ chốt luồng, bố cục, nội dung và các trạng thái (bước, nút, skip, lỗi). Màu, cỡ chữ, khoảng cách và component **không** phải chuẩn: khi triển khai dùng [STYLEGUIDE](../docs/STYLEGUIDE.md), token trong `src/renderer/src/assets/main.css` và primitive shadcn trong `src/renderer/src/components/ui/`, đúng cả theme sáng lẫn tối.

## Đã chốt

| Phần                                                | Nội dung chính                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Tài liệu                                                                                       |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Mô hình                                             | Fork chỉ có chế độ workflow. Workspace là một Repo ở folder gốc, kiểu nhiều repo hoặc một repo. Agent chạy ở root. Repo con đăng ký với Orca như project bình thường.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | [Spec tổng](specs/2026-11-29-orca-project-workflow-design.md) mục 1                            |
| Folder của workflow                                 | `.workspace/instructions.md` (cấu hình + chỉ dẫn cho agent), `.workspace/rules/`, `.personal-docs/`. `AGENTS.md` có một khối một dòng ở đầu file trỏ tới `instructions.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | [Add Workspace + Project Setup](specs/2026-11-30-add-workspace-project-setup.md) D8–D11, mục 4 |
| 1.1, 1.3, 1.10, 1.11 · Tab workspace, panel phải    | Hàng tab ở đầu cột giữa, work tabs hàng hai. Dấu chấm khi agent chờ, đóng tab có xác nhận, panel phải dùng chung, khôi phục theo worktree dùng gần nhất. Project cũ tự thành tab. Dấu + của work tabs: agent và New Terminal luôn ở root, thêm New Terminal in… ▸ repo con, không có Open in Another Folder. Panel phải: Source Control và Checks dùng thẻ từng repo (root → có thay đổi → sạch; Checks chỉ repo có PR).                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [Workspace Tabs](specs/2026-11-30-workspace-tabs-context.md)                                   |
| 1.4–1.6 · Thanh trái, Overview                      | Chỉ còn Search, Bots, menu workflow, Settings. Menu ẩn theo phase. Màn workflow mở thành work tab. Overview có Finish setup, Continue, Workspace. Giữ menu Project Docs: Phase 1 chỉ mở `.personal-docs/` trong Explorer, nội dung thật có từ Phase 2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | [Thanh trái + Overview](specs/2026-11-30-sidebar-overview.md)                                  |
| 1.2, 1.7–1.9, 1.11 · Add Workspace và Project Setup | Không ghi gì trước Apply. Project Setup là work tab có hướng dẫn, bắt buộc dùng AI: Phase 1 nhiều repo 8 bước, một repo 7 bước (Choose AI, Workspace Git/Local files, Docs, Agent Instructions là bước riêng; Rules tùy chọn). Bắt buộc có agent, chưa có thì hướng dẫn cài. Work Source thêm từ Phase 5. Continue không khóa im lặng, không nhảy tới bước chưa đi tới, Apply chạy nền được. Rules quét, hỏi đáp và cho tự thêm. Root chưa có git thì Apply luôn `git init` local (không có công tắc tắt). Team docs mặc định Skip. Đăng ký repo con (D14). Setup xong, Project Setup là trang cấu hình: form từng config, Discard / Apply changes, wizard thu lại thành Run guided setup again (mục 3.11). Kiểm Claude: mặc định chỉ cần `AGENTS.md`; chỉ khi có sẵn `CLAUDE.md`/`CLAUDE.local.md` mà chưa file nào import `@AGENTS.md` mới đề xuất thêm dòng đó (mục 3.8). | [Add Workspace + Project Setup](specs/2026-11-30-add-workspace-project-setup.md)               |
| 2.1–2.9 · Story và Analysis (Phase 2)               | Story vào bằng form có Fill with AI (agent đọc link bằng tool của workspace), vẫn nhập tay hoặc import Markdown. Thư mục `stories/<key>-<slug>/`. Revision mới chờ ở `story.next.md`, member quyết. Story Plan mở danh sách trước; Phase 2 chỉ có tab Analysis. Preview gọn trước khi mở phiên; phiên Analysis là work tab mới, gửi prompt luôn. Agent ghi `analysis.draft.md`, member duyệt và Save. Open Story Folder mở Files và file mới nhất. Project Docs là trang gộp nguồn. Sessions nhóm theo story, Resume hoặc mở mới.                                                                                                                                                                                                                                                                                                                                            | [Story và Analysis](specs/2026-11-30-story-analysis.md)                                        |
| Phần kết nối của 5.4–5.5e                           | Bước Work Source (chỉ hiện từ Phase 5): tự gợi ý từ remote, Azure DevOps hoặc Jira, verify, chọn scope, chỉ đọc.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [Add Workspace + Project Setup](specs/2026-11-30-add-workspace-project-setup.md) mục 3.7       |

## Đã rà bằng skill ui-ux-pro-max (2026-11-30)

Đã áp dụng: Project Setup thành work tab (D17), giữ đủ bước riêng cho từng phần (D18, đã bỏ phương án rút gọn còn 5/4 bước), Continue không khóa im lặng và lỗi nằm dưới trường (D19), token có link tạo, Send là nút phụ và Enter để gửi, Apply có Run in background và Open terminal at root, Overview bỏ nút trùng, yêu cầu bàn phím và trợ năng cho tab workspace và Project Setup.

## Design (Claude Design)

- [Orca Design System](https://claude.ai/artifact/MPeX4Rm3nKa9zV4wx1erHn): token, Geist, logo và 15 component thật của Orca, build từ `src/renderer/src/components/ui/` chạy trên React 18 của canvas. Script build nằm ở `.cache/fixtures/design-system/` (không commit).
- [Orca Workspace Kit · Phase 1](https://claude.ai/artifact/CyBmGcLTptqQyMFTFtoxK9): 10 artboard tĩnh và một prototype liền mạch ([chạy](https://claude.ai/artifact/CyBmGcLTptqQyMFTFtoxK9#play-Prototype)) gồm A1H setup dở, folder trống, workspace một repo, trang cấu hình sau setup, đóng workspace, theme tối và trường hợp không có agent.
- Cả hai artifact đang ở chế độ riêng tư.

## Đã review bằng Codex (2026-11-30)

Worker Codex đối chiếu spec với hai prototype. Đã sửa: không có agent thì hướng dẫn cài, Sign in cho agent chưa đăng nhập, folder trống bắt buộc chat, Rescan chạy được, Continue không khóa khi Rules đang quét, nút Done chỉ hiện khi xong, team docs mặc định Skip, công tắc agent mặc định ở Review, Discard/Apply ở trang cấu hình, root đã có git, cảnh báo team docs khác nhánh, Work Source ẩn trước Phase 5.

**Còn mở (chưa có trong prototype):** phím tắt và focus ở cấp wizard (Esc, focus đầu màn, phím mũi tên trên tab workspace); chọn folder trên remote host; chuyển project cũ thành tab (D16); tab khi folder không còn tồn tại (Locate / Remove); đưa focus về đúng dòng lỗi khi Apply thất bại; trạng thái lỗi khi quét hoặc khi phiên chat hỏng.

## Đã xong

- **Phase 0 · Baseline:** app chạy headless với profile riêng qua fixture e2e, chụp UI qua CDP. Các điểm tích hợp đã kiểm nằm trong [Phase 1 · Plan triển khai](plans/2026-11-30-phase1-implementation.md) mục 0 và 2.
- **Plan triển khai Phase 1:** 6 bước triển khai. [Phase 1 · Plan triển khai](plans/2026-11-30-phase1-implementation.md).
- **Phase 1 · Triển khai (2026-12-01):** đã merge vào `dev` đủ các bước 1, 2, 2b, 3, 4, 5A, 5B, 5C, 6A–6D (plan bước 6: [Phase 1 · Bước 6](plans/2026-12-01-phase1-step6-setup-chat.md)). Mỗi bước do worker Sonnet 5.5 làm, Codex và Fable 5.2 review tới khi duyệt; giới hạn đã biết ghi trong commit của từng bước. Chính:
  - Apply trên SSH bị chặn từ bước Review; workspace trên server ghép đôi chưa mở được chat setup.
  - Agent chạy trong terminal (không phải chat gốc) nhận tin nhắn setup bằng tay (Copy / I've pasted it).
  - Mô hình đe dọa một người dùng: không chặn race đổi tên/symlink cục bộ giữa lúc kiểm và lúc ghi.
  - Hai worktree trùng id trên hai host dùng chung chỗ tab workflow, lựa chọn menu và tiến độ setup.
  - Locate… chưa có cho remote và cho workspace có repo con đã đăng ký.

## Bước tiếp theo

**Cách làm (chốt 2026-11-30):** đi **theo từng phase**: brainstorm xong một phase → lên plan triển khai → triển khai phase đó → rồi mới brainstorm phase tiếp theo.

### Việc tiếp theo (cập nhật 2026-12-01)

Làm theo thứ tự; đánh `[x]` khi xong.

- [ ] **1. Push `dev`:** chờ bạn đồng ý (đang đi trước remote 18 commit).
- [ ] **2. Dùng thử Phase 1:** thêm workspace bằng `+` (folder trống, folder nhiều repo, repo đơn), đi hết Project Setup có chat, mở trang cấu hình, chuyển tab workspace, restart. Ghi lỗi và góp ý vào mục "Góp ý sau dùng thử" bên dưới.
- [x] **3. Golden journey:** `tests/e2e/golden-journeys/golden-project-setup.spec.ts` (`pnpm test:e2e:project-setup-golden`), merge 2026-12-03 (bf76d6f55ec); kèm sửa lỗi thêm Team docs sau setup bị từ chối.
- [x] **4. Dọn dẹp:** worktree worker Phase 1 đã xóa (chỉ còn `p1-user-guide` của bot tài liệu).
- [ ] **5. Sửa giới hạn quan trọng** nếu dùng thử cho thấy cần (xem mục Đã xong · Phase 1): Locate cho workspace có repo con, gửi tự động cho agent chạy trong terminal, lưu nháp câu trả lời Rules qua restart.
- [ ] **6. Phase 2:** rà lại [spec Story và Analysis](specs/2026-11-30-story-analysis.md) theo góp ý dùng thử → lên plan → triển khai.
- [ ] **7. Phase 3–5:** brainstorm từng phase sau khi phase trước đã triển khai. Phase 3 đang dừng ở câu 3.1 (draft plan tạo từ đâu).

- [ ] **Làm sau khi xong mọi phase · SSH và Orca server ghép đôi (chốt 2026-12-03):** rà và làm một lượt: Apply trên SSH, chat setup trên server ghép đôi, Locate cho remote, hai worktree trùng id trên hai host.
- [ ] **Làm sau · Link về Orca gốc:** menu Help (GitHub, Discord, X, Docs, Changelog), Send Feedback, link `github.com/stablyai/orca` trên thẻ chia sẻ usage. Chưa có website/social của Aurox nên tạm giữ; xử lý khi Aurox có kênh riêng.

### Góp ý sau dùng thử

_(chưa có)_

## Cần brainstorm tiếp

| Thứ tự | Phần                               | Mục trong plan   | Ghi chú                                                                                                      |
| ------ | ---------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------ |
| 4      | Plan và Local Board                | 3.1–3.8          | Spec tổng mục 8 từng gợi ý dùng thử Phase 2 trước; nay brainstorm luôn, chốt lại sau khi dùng thử nếu cần.   |
| 5      | Agent theo task, Evidence, Handoff | 4.1–4.7          | Kèm vấn đề worktree nằm ngoài root làm mất `.workspace/` và skill.                                           |
| 6      | Board và provider                  | 5.1–5.3, 5.5–5.9 | List/Kanban, đọc work item, My Work, cache và offline, auth thật. Gồm cả bước Work Source của Project Setup. |
