# Trang cài đặt và Update with wizard

## Dùng để làm gì

Sau lần setup đầu, menu **Project Setup** mở một **trang cài đặt** thay vì wizard. Dùng trang này để đổi bất cứ thứ gì bạn đã chọn lúc setup, không cần đi lại từng bước.

Dòng mô tả ghi: "<tên> is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply."

## Trên trang có gì

Dưới tiêu đề trang là một hàng **tab**, mỗi chủ đề một tab. Bấm một tab để xem chủ đề đó; mỗi lần chỉ hiện một chủ đề. Nội dung rộng tới khoảng 1040 px. Trên cửa sổ rộng, chủ đề có hai phần sẽ xếp hai phần cạnh nhau (**Agent** cạnh **Language**, team knowledge cạnh docs theo repo, v.v.); cửa sổ hẹp thì xếp dọc. Cửa sổ rất hẹp thì hàng tab cuộn ngang.

- **Agent**: Setup AI, công tắc đặt nó làm agent mặc định của workspace, và phần **Language**.
- **Repositories** (hoặc **Repository**): cùng hai nửa như bước trong wizard: các dòng Aurox sẽ ghi cho từng repo (sửa mô tả tại chỗ) và **Open Repositories chat** để đổi role, bỏ một repo hoặc thêm repo cần clone. Xem [Repositories](02-repositories.md).
- **Workspace Git** (hoặc **Local files**): trạng thái Git, **Add remote…** (mở terminal ở folder gốc kèm lệnh cần chạy) và bản xem trước khối Aurox.
- **Knowledge**: **Personal docs** với **Open in Explorer**, và đúng form Team knowledge như trong wizard ([Knowledge](04-docs.md)).
- **Skills & subagents** (chỉ nhiều repo): các mục đã chép và đã liên kết theo repo, **Link prefix**, **Sync** cho bản chép thay liên kết và **Open Skills chat**, nút mở bước đó trong wizard. Xem [Skills & subagents](11-skills-and-subagents.md).
- **Rules**: các file rule kèm dòng "when", **Open**, prompt có sẵn và **Open Rules chat**. Cùng hai nửa như trong wizard, nhưng nửa trái không có ô nhắn. Xem [Rules](03-rules.md).
- **Work Source**: board đang nối, với **Open Tasks**, **Change board** và **Disconnect**, hoặc **Connect board** khi chưa nối. Xem [Work Source](05-work-source.md).
- **Agent Instructions**: bản xem trước `AGENTS.md` và `instructions.md`.

Mọi form vẫn sửa tại chỗ. Sửa form chưa ghi gì cả.

### Chấm trên tab, bàn phím và ghi nhớ

- Tab có thay đổi chưa áp dụng hiện **chấm xanh**. Tab có lỗi hiện **chấm đỏ** (sau khi **Apply changes** bị từ chối).
- Dùng phím mũi tên trái/phải để chuyển tab, **Home** hoặc **End** để nhảy tới tab đầu hoặc cuối.
- Aurox nhớ tab đang mở của từng workspace trong lúc app chạy. Rời trang rồi quay lại, bạn vẫn ở tab đó.
- Lối vào từ chỗ khác mở đúng tab. Ví dụ **Change board** ở Overview mở **Work Source**.

## Apply changes hoặc Discard

Một thanh dưới cùng dùng chung cho **mọi tab**, nên bạn sửa ở nhiều tab rồi apply một lần.

1. Sửa những gì bạn muốn, ở tab nào cũng được. Thanh cho biết số thay đổi ("2 unsaved changes"), rồi "Changed in" kèm tên từng tab có thay đổi, rồi **Apply changes** sẽ ghi gì ("Apply changes writes …" hoặc "Nothing on disk changes."). Bấm tên tab trong thanh để nhảy tới tab đó.
2. Bấm **Apply changes** để chỉ ghi phần đã đổi, ở mọi tab. Aurox sinh lại `.workspace/instructions.md`. Bạn thấy thông báo **Settings applied**.
3. Nếu Apply không chạy tiếp được vì có lỗi, Aurox mở tab có lỗi đầu tiên và đưa con trỏ vào ô cần sửa.
4. Bấm **Discard** để bỏ mọi chỉnh sửa ở mọi tab. Thông báo "Discarded N changes" có nút **Undo** để lấy lại.

Nếu file cài đặt đổi trên ổ đĩa trong lúc bạn đang sửa, sẽ có thông báo với **Reload and keep my changes** hoặc **Discard my changes**. Apply changes chờ bạn chọn, nên không có gì bị ghi đè.

## Undo changes

Undo có ở trang cài đặt và ở **Update with wizard**. Có ba cỡ:

| Cỡ                 | Ở đâu                                                                                              | Làm gì                        |
| ------------------ | -------------------------------------------------------------------------------------------------- | ----------------------------- |
| Một khối           | **Undo** ở **Whole workspace** hoặc ở dòng repo trong **Repo knowledge**; **Undo** ở một dòng rule | Trả khối đó về giá trị đã lưu |
| Một step hoặc nhóm | **Undo changes** ở đầu step (wizard) hoặc nhóm (trang cài đặt, trong tab của nó)                   | Trả cả step về giá trị đã lưu |
| Tất cả             | **Discard**                                                                                        | Bỏ mọi thay đổi               |

Cách hoạt động:

- Nút chỉ hiện khi phần đó khác với giá trị đã lưu.
- Bấm là hoàn tác ngay, không hỏi. Thông báo như "Knowledge: 2 changes undone" có nút **Redo**. **Redo** hết hiệu lực khi bạn sửa tiếp ("Redo is no longer available: the settings changed since.").
- Undo một repo trong **Repo knowledge** trả đúng trạng thái đã lưu: vừa tick thì bỏ tick, vừa bỏ tick thì tick lại cùng docs cũ.
- Undo một khối hoặc step cũng trả cả hai lựa chọn **Repository URL** và **Local folder**, và xóa phần Aurox đang nhớ khi bạn đổi radio.
- Undo giữ bạn ở nguyên tab. Undo một step chỉ trả các trường của step đó. Nếu step khác đang dựa vào nó, bạn có thể thấy lỗi ở đó; Aurox không tự sửa dây chuyền.
- Step có thay đổi hiện thẻ **Changed** ở nhóm trên trang cài đặt (tab của nó cũng có chấm xanh), và chấm xanh trên số của step trong thanh bước của wizard.

## Update with wizard

Bấm **Update with wizard** ở đầu trang để đi lại các bước.

- Các bước trông như lần setup đầu, nhưng hiện sẵn giá trị hiện tại: AI cũ đã được chọn, rule đã lưu nằm ở nửa bên phải, v.v.
- **Mọi bước đều mở** và có dấu ✓. Bước bạn bỏ qua lần đầu vẫn hiện **Skipped**. Bấm bước nào cũng nhảy tới được.
- Nếu bạn chỉ bỏ qua Team knowledge, **Knowledge** vẫn có dấu ✓ và hiện một vòng nhỏ **1/2**: nửa xanh là phần đã setup, nửa vàng là phần bỏ qua.
- Review & Apply hoạt động như cũ. Câu trả lời không đổi thì không ghi gì.
- Bấm **Close** để thoát. Nếu bạn đã sửa gì đó, Aurox hỏi "Discard these changes?" (**Discard answers** hoặc tiếp tục). Nếu bạn vào từ trang cài đặt, các chỉnh sửa chưa lưu ở đó được trả lại.
- Không có **Cancel setup** ở đây, vì workspace đã setup xong.

## Tick một repo mở form trống

Ở **Repo knowledge**, tick một repo luôn mở form trống, kể cả khi bạn vừa bỏ tick nó. Muốn lấy lại docs cũ, bấm **Undo** ở dòng đó.

## Mẹo và giới hạn

- Apply changes không chạy được trên một số remote host (Aurox cũ, hoặc host SSH): trang báo ở đầu.
- Nếu `.workspace/instructions.md` bị hỏng, trang hiện **Unsaved settings on hold** và cho bạn sửa file hoặc **Discard unsaved changes**.
- Nếu một cài đặt đổi cả trên trang này lẫn trong file, chọn **Keep mine** hoặc **Use the file's**.

## Vấn đề thường gặp

- **"Something on disk changed since this page read it."** Kiểm tra cài đặt và danh sách trên thanh, rồi **Apply changes** lại.
- **Apply changes dừng ở một dòng.** **Retry** dòng đó, hoặc **Back to editing**; các thay đổi chưa áp dụng được giữ lại.
