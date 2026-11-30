# Phase 1 · Bước 6 · Chat trong Project Setup

Đã duyệt (cách nhúng A) · Dựa trên spec [Add Workspace + Project Setup](../specs/2026-11-30-add-workspace-project-setup.md) mục 3.2, 3.5, 3.12 và [spike](../specs/2026-11-30-spike-setup-agent.md). Làm sau bước 5A (engine, đã merge) và song song hoặc sau 5B (wizard).

## 1. Đã chốt (spec 3.12)

- Khung chat nằm **trong** màn Project Setup ở bước Start và Rules, không mở tab agent riêng.
- Agent trả kết quả bằng file nháp `.workspace/setup/setup-plan.json` và `rule-plan.json`, tự kiểm bằng lệnh offline `orca workspace-setup check`. Orca đọc, kiểm lại rồi hiện lên màn. Không dùng RPC từ agent vào Orca.
- `.workspace/setup/` là ngoại lệ của D5. Engine 5A đã chỉ xóa đúng các file nháp của phiên khi Cancel hoặc Apply xong.
- Câu hỏi của Rules nằm trong `rule-plan.json`; câu trả lời gộp và gửi bằng **Send answers**.
- Claude Code và Codex chạy trong chat gốc. Agent khác chạy trong terminal, cùng cách ghi file nháp, nhãn _untested_.

## 2. Cách nhúng chat gốc vào Project Setup

Spike cho thấy khung chat gốc (`NativeChatView`) gắn chặt với một tab `agent-session` thật (khoảng 25 file đọc tab và group từ store). Có hai cách:

| Cách                          | Làm gì                                                                                                                                                                                                                                                                                | Rủi ro                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **A. Tab phiên ẩn (đề xuất)** | Phiên setup vẫn là một tab `agent-session` thật trong store, nhưng có cờ "thuộc Project Setup" nên không hiện ở hàng work tab. Project Setup vẽ `NativeChatView` của tab đó ngay trong bước Start và Rules. Mọi phần đang dựa vào tab (draft, attention, khôi phục, remote) vẫn chạy. | Mọi chỗ liệt kê tab (hàng tab, đóng tab, khôi phục, chiếu sang mobile và máy ghép đôi, Sessions) phải bỏ qua tab ẩn. Cần kiểm kê đủ. |
| B. Tách chat khỏi tab         | Viết lại phần sở hữu của chat gốc để gắn được vào bất kỳ chỗ nào, không cần tab.                                                                                                                                                                                                      | Sửa khoảng 25 file của Orca gốc, khó theo kịp upstream.                                                                              |

Đã chốt **A**. Khi Phase 2 có trang Sessions, phiên setup hiện ở đó với loại Setup.

## 3. Các phần việc

| Phần                            | Nội dung                                                                                                                                                                                                                                                                                                                                                         | Phụ thuộc              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **6A** Schema và lệnh check     | `setup-plan` v1 và `rule-plan` v1 bằng zod trong `src/shared/workspace-kit/`, sinh JSON Schema cho prompt. Lệnh CLI `orca workspace-setup check <file>` không kết nối Orca, báo lỗi theo dạng `file: repos.2.url: …`, dùng lại bộ đọc file thẻ của `bot-import`. Một test commit cho ràng buộc đường dẫn trong root.                                             | Không. Chạy được ngay. |
| **6B** Tab phiên ẩn             | Cờ sở hữu trên tab `agent-session`; ẩn khỏi hàng tab, đóng tab, chiếu mobile và máy ghép đôi; khôi phục khi restart; đóng Project Setup không giết phiên trừ khi Cancel. Component nhúng `NativeChatView` theo tab đó. Agent terminal: mở terminal ẩn cùng cách, nhúng pane terminal.                                                                            | Không phụ thuộc 5B.    |
| **6C** Phiên setup và đọc nháp  | Mở phiên ở root với agent đã chọn và prompt mẫu (kết quả quét, đường dẫn file nháp, lệnh check, yêu cầu hỏi khi quyết định chưa rõ). Theo dõi `.workspace/setup/` qua `files.watch` và đọc lại khi agent xong lượt; kiểm lại bằng schema chung; lỗi thì có nút **Ask … to fix**. Change AI mở lại phiên với agent mới. Lưu tab phiên trong session setup của 5A. | 6A, 6B.                |
| **6D** Giao diện Start và Rules | Start: chat, trạng thái **Plan ready · Review plan →**, gộp repo từ plan vào bảng Repositories với nhãn _From chat_. Rules: **Organize with …** gửi prompt rules, bảng quyết định từ `items`, câu hỏi bấm chọn (`ToggleGroup`, đánh dấu recommended), ô thêm rule, **Send answers**.                                                                             | 5B, 6C.                |

Thứ tự: 6A và 6B chạy song song ngay khi plan được duyệt (cùng lúc với 5B). 6C sau 6A và 6B. 6D sau 5B và 6C. Bước 5C (trang cấu hình) chạy sau 5B, song song với 6C và 6D.

## 4. Kiểm

- Ảnh CDP (`ORCA_BACKGROUND_LAUNCH=1`, không hiện cửa sổ) với Claude Code và Codex trên máy: plan hợp lệ, plan lỗi rồi Ask to fix, câu hỏi và Send answers, Change AI, Finish later rồi quay lại, restart giữ phiên, Cancel xóa nháp.
- Một agent terminal (ví dụ Gemini CLI nếu có) đi hết luồng với nhãn _untested_.
- SSH: Apply đã bị chặn ở Phase 1 (5A), nên chỉ kiểm chat và đọc nháp nếu có host.
