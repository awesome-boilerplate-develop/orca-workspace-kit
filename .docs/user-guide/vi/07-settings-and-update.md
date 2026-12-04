# Trang cài đặt và Update with wizard

## Dùng để làm gì

Sau lần setup đầu, menu **Project Setup** mở một **trang cài đặt** thay vì wizard. Dùng trang này để đổi bất cứ thứ gì bạn đã chọn lúc setup, không cần đi lại từng bước.

Dòng mô tả ghi: "<tên> is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply."

## Trên trang có gì

Mỗi phần là một khối sửa tại chỗ:

- **Agent**: Setup AI, công tắc đặt nó làm agent mặc định của workspace, và phần **Language**.
- **Repositories** (hoặc **Repository**): role của từng repo và thêm repo (dán clone URL).
- **Workspace Git** (hoặc **Local files**): trạng thái Git, **Add remote…** (mở terminal ở folder gốc kèm lệnh cần chạy) và bản xem trước khối Aurox.
- **Rules**: các file rule kèm dòng "when", **Open**, prompt có sẵn và **Open Rules chat**. Cùng hai nửa như trong wizard, nhưng nửa trái không có ô nhắn. Xem [Rules](03-rules.md).
- **Docs**: **Personal docs** với **Open in Explorer**, và đúng form Team docs như trong wizard ([Docs](04-docs.md)).
- **Work Source**: board đang nối, với **Open Tasks**, **Change board** và **Disconnect**, hoặc **Connect board** khi chưa nối. Xem [Work Source](05-work-source.md).
- **Agent Instructions**: bản xem trước `AGENTS.md` và `instructions.md`.

Sửa form chưa ghi gì cả.

## Apply changes hoặc Discard

1. Sửa những gì bạn muốn. Thanh dưới cùng cho biết số thay đổi ("2 unsaved changes") và **Apply changes** sẽ ghi gì ("Apply changes writes …" hoặc "Nothing on disk changes.").
2. Bấm **Apply changes** để chỉ ghi phần đã đổi. Aurox sinh lại `.workspace/instructions.md`. Bạn thấy thông báo **Settings applied**.
3. Bấm **Discard** để bỏ mọi chỉnh sửa. Thông báo "Discarded N changes" có nút **Undo** để lấy lại.

Nếu file cài đặt đổi trên ổ đĩa trong lúc bạn đang sửa, sẽ có thông báo với **Reload and keep my changes** hoặc **Discard my changes**. Apply changes chờ bạn chọn, nên không có gì bị ghi đè.

## Undo changes

Undo có ở trang cài đặt và ở **Update with wizard**. Có ba cỡ:

| Cỡ                 | Ở đâu                                                                                                   | Làm gì                        |
| ------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Một khối           | **Undo** ở **Whole workspace** hoặc ở dòng repo trong **Docs per repository**; **Undo** ở một dòng rule | Trả khối đó về giá trị đã lưu |
| Một step hoặc nhóm | **Undo changes** ở đầu step (wizard) hoặc nhóm (trang cài đặt)                                          | Trả cả step về giá trị đã lưu |
| Tất cả             | **Discard**                                                                                             | Bỏ mọi thay đổi               |

Cách hoạt động:

- Nút chỉ hiện khi phần đó khác với giá trị đã lưu.
- Bấm là hoàn tác ngay, không hỏi. Thông báo như "Docs: 2 changes undone" có nút **Redo**. **Redo** hết hiệu lực khi bạn sửa tiếp ("Redo is no longer available: the settings changed since.").
- Undo một repo trong **Docs per repository** trả đúng trạng thái đã lưu: vừa tick thì bỏ tick, vừa bỏ tick thì tick lại cùng docs cũ.
- Undo một khối hoặc step cũng trả cả hai lựa chọn **Repository URL** và **Local folder**, và xóa phần Aurox đang nhớ khi bạn đổi radio.
- Undo một step chỉ trả các trường của step đó. Nếu step khác đang dựa vào nó, bạn có thể thấy lỗi ở đó; Aurox không tự sửa dây chuyền.
- Step có thay đổi hiện thẻ **Changed** ở nhóm trên trang cài đặt, và chấm xanh trên số của step trong thanh bước của wizard.

## Update with wizard

Bấm **Update with wizard** ở đầu trang để đi lại các bước.

- Các bước trông như lần setup đầu, nhưng hiện sẵn giá trị hiện tại: AI cũ đã được chọn, rule đã lưu nằm ở nửa bên phải, v.v.
- **Mọi bước đều mở** và có dấu ✓. Bước bạn bỏ qua lần đầu vẫn hiện **Skipped**. Bấm bước nào cũng nhảy tới được.
- Nếu bạn chỉ bỏ qua Team docs, **Docs** vẫn có dấu ✓ và hiện một vòng nhỏ **1/2**: nửa xanh là phần đã setup, nửa vàng là phần bỏ qua.
- Review & Apply hoạt động như cũ. Câu trả lời không đổi thì không ghi gì.
- Bấm **Close** để thoát. Nếu bạn đã sửa gì đó, Aurox hỏi "Discard these changes?" (**Discard answers** hoặc tiếp tục). Nếu bạn vào từ trang cài đặt, các chỉnh sửa chưa lưu ở đó được trả lại.
- Không có **Cancel setup** ở đây, vì workspace đã setup xong.

## Tick một repo mở form trống

Ở **Docs per repository**, tick một repo luôn mở form trống, kể cả khi bạn vừa bỏ tick nó. Muốn lấy lại docs cũ, bấm **Undo** ở dòng đó.

## Mẹo và giới hạn

- Apply changes không chạy được trên một số remote host (Aurox cũ, hoặc host SSH): trang báo ở đầu.
- Nếu `.workspace/instructions.md` bị hỏng, trang hiện **Unsaved settings on hold** và cho bạn sửa file hoặc **Discard unsaved changes**.
- Nếu một cài đặt đổi cả trên trang này lẫn trong file, chọn **Keep mine** hoặc **Use the file's**.

## Vấn đề thường gặp

- **"Something on disk changed since this page read it."** Kiểm tra cài đặt và danh sách trên thanh, rồi **Apply changes** lại.
- **Apply changes dừng ở một dòng.** **Retry** dòng đó, hoặc **Back to editing**; các thay đổi chưa áp dụng được giữ lại.
