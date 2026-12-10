# Test case: Setup chat

Mọi case cần một AI agent đã đăng nhập ở **Choose AI**. Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Case folder trống: tạo một folder trống mới.

## Mục lục

TC-CHAT-01 Chat không tự mở · TC-CHAT-02 Mô tả folder trống · TC-CHAT-03 Plan ready và Review plan · TC-CHAT-04 Câu hỏi mở và Send answers · TC-CHAT-05 Continue dùng plan mới nhất · TC-CHAT-06 Plan có lỗi · TC-CHAT-07 Ghi chú của plan: Accept · TC-CHAT-08 Chat còn nguyên khi quay lại Start · TC-CHAT-09 Change AI · TC-CHAT-10 Agent chưa đăng nhập · TC-CHAT-11 Agent chỉ có terminal · TC-CHAT-12 Cancel setup dừng agent · TC-CHAT-13 File plan không đọc được: Retry và Ask to fix

---

### TC-CHAT-01 Chat không tự mở

**Chuẩn bị:** `multi-repo/`, ở **Start**.
**Kết quả mong đợi:** bạn thấy kết quả quét, một dòng về việc mô tả workspace và **Describe with <agent>**. Chưa có agent nào chạy. Nút chính là **Continue**.

### TC-CHAT-02 Mô tả folder trống

**Chuẩn bị:** folder trống mới.
**Các bước:**

1. Ở **Start** bấm **Describe with <agent>** (hoặc gõ vào ô).
2. Gõ: `Clone https://github.com/awesome-boilerplate-develop/owk-test-api.git and https://github.com/awesome-boilerplate-develop/owk-test-sso.git. api is implementation, sso is reference.` Bấm **Enter**.
   **Kết quả mong đợi:** "Starting <agent>…", rồi "<agent> is working…", rồi "Waiting for you." Shift+Enter xuống dòng và không gửi. Ô nhập có đính kèm, chọn model và reasoning.

### TC-CHAT-03 Plan ready và Review plan

**Các bước:** Sau TC-CHAT-02, đọc thanh trạng thái.
**Kết quả mong đợi:** **Plan ready** kèm "2 repositories" và "2 to clone". Bấm **Review plan →**: **Repositories** hiện hai dòng ở nửa phải, mỗi mục có nhãn **Will clone** và **Remote: <url>** ở dòng con **Path**, đúng role bạn đã nói (api **implementation**, sso **reference**). Thanh đổi thành **Plan reviewed** kèm **Review again**.

### TC-CHAT-04 Câu hỏi mở và Send answers

**Các bước:** Nhờ một việc mơ hồ, ví dụ "add the docs repo", để agent hỏi lại. Gõ câu trả lời vào danh sách và bấm **Send answers**.
**Kết quả mong đợi:** thanh ghi "N questions open"; bấm **Send answers** khi các ô trống báo "Type at least one answer first." Sau khi gửi: "Sent. <agent> updates the plan; review it when it is ready."

### TC-CHAT-05 Continue dùng plan mới nhất

**Các bước:** Khi plan sẵn sàng, bấm **Continue** mà không bấm **Review plan →**.
**Kết quả mong đợi:** bạn tới **Repositories** với plan đã được áp dụng.

### TC-CHAT-06 Plan có lỗi

**Chuẩn bị:** làm agent trả plan sai (ví dụ nhờ đặt tên folder có `..`).
**Kết quả mong đợi:** "<agent>’s setup plan has problems, so it isn’t used." kèm **Ask <agent> to fix** và **Continue without it**. Continue không bỏ qua im lặng.

### TC-CHAT-07 Ghi chú của plan: Accept

**Chuẩn bị:** `multi-repo/` đã có `api`; nhờ agent clone `api` từ URL của owk-test-sso.
**Kết quả mong đợi:** danh sách "From the setup plan · check these" có một ghi chú (ví dụ folder trên ổ đĩa có remote khác nên không clone đè). **Accept** áp dụng gợi ý; cái chưa Accept để nguyên cài đặt của bạn.

### TC-CHAT-08 Chat còn nguyên khi quay lại Start

**Các bước:** Chat, sang **Repositories**, bấm **Back** về **Start**.
**Kết quả mong đợi:** transcript vẫn còn.

### TC-CHAT-09 Change AI

**Các bước:** Bấm **Change AI** trong chat, chọn agent khác, **Continue** tới **Start** và **Rules**.
**Kết quả mong đợi:** chat ở **Start** và **Rules** dùng agent mới.

### TC-CHAT-10 Agent chưa đăng nhập

**Chuẩn bị:** đăng xuất agent đã chọn.
**Kết quả mong đợi:** "<agent> is not signed in." kèm "Sign in, then Retry. Or Change AI."

### TC-CHAT-11 Agent chỉ có terminal

**Chuẩn bị:** chọn agent có thẻ ghi "Terminal only — pasted by hand · untested".
**Các bước:** Mô tả workspace.
**Kết quả mong đợi:** một terminal hiện bên dưới; Aurox hiện **Copy message**; dán vào terminal, bấm Enter, rồi **I've pasted it**. Aurox đọc file plan mỗi khi nó đổi.

### TC-CHAT-12 Cancel setup dừng agent

**Các bước:** Khi agent đang chạy, **Cancel setup** → **Discard answers**.
**Kết quả mong đợi:** agent dừng và file nháp của nó bị xóa khỏi `.workspace/setup/`. Nếu một file nháp đã đổi sau lần agent ghi cuối, có ghi chú nói nó được giữ lại.

### TC-CHAT-13 File plan không đọc được: Retry và Ask to fix

**Chuẩn bị:** trong setup chat, sau khi agent ghi plan vào `.workspace/setup/`, thay file plan bằng nội dung sai (hoặc file lớn hơn giới hạn cho trường hợp too-large).
**Các bước:** Đọc vùng plan, bấm **Retry**, rồi sửa file và bấm **Retry** lần nữa. Lặp lại với file quá lớn.
**Kết quả mong đợi:** khung đỏ ghi "Aurox could not read the plan file: …" kèm **Retry** và **Ask <agent> to fix**. **Retry** hiện spinner và đọc lại; khi file hợp lệ, khung được thay bằng plan. Với file quá lớn, khung ghi "The plan file is too large for Aurox to read." và chỉ có **Ask <agent> to fix**. Hai nút bị khóa khi một nút đang chạy. Khung này cũng hiện ở rule plan trong **Rules**.
