# Setup chat

## Dùng để làm gì

Setup chat cho bạn mô tả workspace bằng lời thường với một AI agent. Agent đề xuất một kế hoạch; **bạn** duyệt, và Aurox làm việc sau khi bạn bấm **Apply**. AI không tự ghi file của bạn.

Bạn đã chọn AI ở **Choose AI**. Chat chạy trong folder workspace và trả lời bằng **Prompt language** của bạn.

## Chat xuất hiện ở đâu

- **Start** (multi-repo): nút **Describe with <agent>**.
- **Rules**: nửa bên trái, **Talk to <agent>**.

Chat không tự mở. Nó bắt đầu khi bạn bấm nút hoặc gõ tin nhắn đầu tiên. Nếu Aurox đã tìm thấy repo thì chat là tùy chọn; với folder trống, đây là cách chính để có repo đầu tiên.

## Ở Start: mô tả workspace

1. Bấm **Describe with <agent>**, hoặc cứ gõ vào ô.
2. Nói cho agent biết cần clone repo nào, role của chúng và team knowledge ở đâu. Ví dụ: "Clone https://github.com/your-org/api.git và web (branch develop). api là implementation, web là runtime-verification."
3. Bấm **Enter** để gửi, **Shift+Enter** để xuống dòng. Ô nhập là khung chat chuẩn của Aurox: bạn đính kèm file được, và chọn model và reasoning của agent đã chọn.
4. Chờ. Trạng thái ghi "<agent> is working…", rồi "Waiting for you."
5. Khi kế hoạch sẵn sàng, một thanh báo **Plan ready** kèm số repo, số repo cần clone và số câu hỏi còn mở. Bấm **Review plan →** để xem ở **Repositories**.
6. Nếu agent hỏi, các câu hỏi hiện thành danh sách có ô trả lời. Gõ câu trả lời rồi bấm **Send answers**.

**Continue** dùng kế hoạch hợp lệ mới nhất; bạn không bắt buộc bấm **Review plan**. Nếu kế hoạch có lỗi, một thông báo đưa ra **Ask <agent> to fix** hoặc **Continue without it**.

Các ghi chú từ kế hoạch (ví dụ "the folder on disk has another remote, so it is not cloned over") hiện ở **From the setup plan · check these**. Bấm **Accept** ở những ghi chú bạn đồng ý. Khi kế hoạch khác với cài đặt của bạn, cài đặt của bạn luôn được giữ.

## Ở Rules: nói về rule

Nói rule bằng lời của bạn, hoặc dùng prompt có sẵn: **Suggest rules for this repo**, **Organize my AGENTS.md** (multi-repo có AGENTS.md), hoặc **Add: …**. Bảng bên phải cập nhật khi agent xong lượt. Xem [Rules](03-rules.md).

## Đổi AI

**Change AI** trong chat đưa bạn về **Choose AI**. Chat ở Start và Rules sau đó dùng agent mới.

## Agent chỉ có terminal

Một số agent không có khung chat. Chúng chạy trong terminal bên dưới và Aurox không gõ vào đó. Khi Aurox có tin nhắn cho agent, nó hiện **Copy message**: bạn dán vào terminal, bấm Enter, rồi bấm **I've pasted it**. Thẻ ở **Choose AI** ghi "Terminal only — pasted by hand · untested" trước khi bạn chọn.

## Mẹo và giới hạn

- Chuyển sang tab hoặc workspace khác thì chat dừng; câu trả lời của bạn được giữ. Khi bạn hủy setup, Aurox dừng agent và xóa các file nháp của nó.
- Chữ bạn đã gõ trong khung chat nhưng chưa gửi, ở **Start** hoặc **Rules**, được giữ lại khi bạn thoát và mở lại Aurox. Gửi đi thì ô được xóa.
- Tin nhắn bạn xếp hàng (ví dụ một rule từ trang cài đặt) được gửi khi chat sẵn sàng.
- Chat chưa chạy được cho workspace nằm trên Aurox server đã ghép đôi.
- Setup vẫn làm được khi không có chat: thêm repo và sắp xếp rule bằng tay.

## Vấn đề thường gặp

- **"Aurox could not read the plan file: …"** Khung đỏ có **Retry** và **Ask <agent> to fix**. **Retry** đọc lại file, hữu ích khi agent còn đang ghi dở. **Ask <agent> to fix** gửi vấn đề cho agent. Nếu file "too large for Aurox to read" thì chỉ có **Ask <agent> to fix**, vì đọc lại cũng vô ích.
- **"<agent> is not signed in."** Đăng nhập rồi **Retry**, hoặc **Change AI**.
- **"<agent> could not start."** Retry, hoặc **Change AI**.
- **"The message did not reach <agent>."** Thử lại thao tác khi chat đã chạy.
- **"The setup chat stopped."** Bấm **Start again**; Aurox khởi động lại với các câu trả lời của bạn.
