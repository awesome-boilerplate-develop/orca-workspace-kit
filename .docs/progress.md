# Tiến độ review và triển khai

Cập nhật: 2026-11-30 · Quy trình trao đổi theo [notes.md](notes.md).

## Về prototype

[Prototype](specs/workspace-kit-prototype.html) và [HTML final](specs/workspace-kit-orca-workflow-final-sample.html) là **bản xem tạm UI**. Chúng chỉ chốt luồng, bố cục, nội dung và các trạng thái (bước, nút, skip, lỗi). Màu, cỡ chữ, khoảng cách và component **không** phải chuẩn: khi triển khai dùng [STYLEGUIDE](../docs/STYLEGUIDE.md), token trong `src/renderer/src/assets/main.css` và primitive shadcn trong `src/renderer/src/components/ui/`, đúng cả theme sáng lẫn tối.

## Đã chốt

| Phần                                                | Nội dung chính                                                                                                                                                                                                                                                                                                                              | Tài liệu                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Mô hình                                             | Fork chỉ có chế độ workflow. Workspace là một Repo ở folder gốc, kiểu nhiều repo hoặc một repo. Agent chạy ở root. Repo con đăng ký với Orca như project bình thường.                                                                                                                                                                       | [Spec tổng](specs/2026-11-29-orca-project-workflow-design.md) mục 1                            |
| Folder của workflow                                 | `.workspace/instructions.md` (cấu hình + chỉ dẫn cho agent), `.workspace/rules/`, `.personal-docs/`. `AGENTS.md` có một khối một dòng ở đầu file trỏ tới `instructions.md`.                                                                                                                                                                 | [Add Workspace + Project Setup](specs/2026-11-30-add-workspace-project-setup.md) D8–D11, mục 4 |
| 1.1, 1.3 · Tab workspace                            | Hàng tab ở đầu cột giữa, work tabs hàng hai. Dấu chấm khi agent chờ, đóng tab có xác nhận, panel phải dùng chung, khôi phục theo worktree dùng gần nhất. Project cũ tự thành tab.                                                                                                                                                           | [Workspace Tabs](specs/2026-11-30-workspace-tabs-context.md)                                   |
| 1.4–1.6 · Thanh trái, Overview                      | Chỉ còn Search, Bots, menu workflow, Settings. Menu ẩn theo phase. Màn workflow mở thành work tab. Overview có Finish setup, Continue, Workspace.                                                                                                                                                                                           | [Thanh trái + Overview](specs/2026-11-30-sidebar-overview.md)                                  |
| 1.2, 1.7–1.9, 1.11 · Add Workspace và Project Setup | Không ghi gì trước Apply. Project Setup là work tab có hướng dẫn, bắt buộc dùng AI: nhiều repo 5 bước, một repo 4 bước, trong đó Rules và Work Source tùy chọn; Git, Docs, AGENTS.md là mục của Review. Continue không khóa im lặng, Apply chạy nền được. Rules quét, hỏi đáp và cho tự thêm. Work Source tùy chọn. Đăng ký repo con (D14). | [Add Workspace + Project Setup](specs/2026-11-30-add-workspace-project-setup.md)               |
| Phần kết nối của 5.4–5.5e                           | Bước Work Source: tự gợi ý từ remote, Azure DevOps hoặc Jira, verify, chọn scope, chỉ đọc.                                                                                                                                                                                                                                                  | [Add Workspace + Project Setup](specs/2026-11-30-add-workspace-project-setup.md) mục 3.7       |

## Đã rà bằng skill ui-ux-pro-max (2026-11-30)

Đã áp dụng: Project Setup thành work tab (D17), đường đi chính rút ngắn (D18), Continue không khóa im lặng và lỗi nằm dưới trường (D19), token có link tạo, Send là nút phụ và Enter để gửi, Apply có Run in background và Open terminal at root, Overview bỏ nút trùng, yêu cầu bàn phím và trợ năng cho tab workspace và Project Setup.

## Đã xong

- **Phase 0 · Baseline:** app chạy headless với profile riêng qua fixture e2e, chụp UI qua CDP. Các điểm tích hợp đã kiểm nằm trong [Phase 1 · Plan triển khai](plans/2026-11-30-phase1-implementation.md) mục 0 và 2.
- **Plan triển khai Phase 1:** 6 bước triển khai. [Phase 1 · Plan triển khai](plans/2026-11-30-phase1-implementation.md).

## Bước tiếp theo

1. **Triển khai Phase 1, bước 1–5:** thanh trái mới → tab workspace và chuyển project cũ → work tab workflow và Overview → thư viện định dạng file → Add Workspace và Project Setup có hướng dẫn (các bước không cần AI).
2. **Spike bước 6:** nhúng phiên agent gốc vào Project Setup, cách agent trả setup plan và rule plan về cho Orca. Xong spike thì viết plan bước 6 để duyệt.

**Còn chờ chốt:** chạy spike song song với bước 1–5, hay sau bước 5.

## Cần brainstorm tiếp

| Thứ tự | Phần                               | Mục trong plan       | Ghi chú                                                                                                                                 |
| ------ | ---------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1      | Dấu **+** của work tabs            | 1.10                 | Menu Claude Code / Codex / Terminal, cwd, Open in Another Folder…                                                                       |
| 2      | Repo con trong panel phải          | 1.11 (phần hiển thị) | Source Control và Checks cho nhiều repo con                                                                                             |
| 3      | Story và Analysis                  | 2.1–2.9              | Nhập story, snapshot và revision, Story Plan, preview context, phiên Analysis, lưu kết luận, Story Folder, Sessions. Gom khoảng 3 buổi. |
| 4      | Plan và Local Board                | 3.1–3.8              | Nên brainstorm sau khi đã dùng thử Phase 2 (spec tổng mục 8).                                                                           |
| 5      | Agent theo task, Evidence, Handoff | 4.1–4.7              | Kèm vấn đề worktree nằm ngoài root làm mất `.workspace/` và skill.                                                                      |
| 6      | Board và provider                  | 5.1–5.3, 5.5–5.9     | List/Kanban, đọc work item, My Work, cache và offline, auth thật.                                                                       |

Thứ tự đề xuất: xong 1.10 và 1.11, brainstorm Phase 2, triển khai Phase 1–2 rồi dùng thử, sau đó mới brainstorm Phase 3–5.
