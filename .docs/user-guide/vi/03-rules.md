# Rules

## Dùng để làm gì

Rule là những chỉ dẫn ngắn mà agent phải theo trong workspace này, ví dụ "Dùng bun làm package manager" hoặc "Commit với author …". Bước này **tùy chọn**: bạn có thể **Skip step**.

## Khi nào dùng

- Bạn có thói quen không muốn nhắc lại trong mỗi lần chat.
- Bạn muốn agent mở đúng hướng dẫn đúng lúc (rule git khi commit, rule test khi chạy test).

## Màn hình gồm gì

Màn chia hai nửa (màn hẹp thì xếp dọc, phần kết quả ở trên):

- **Trái, Talk to <agent>:** một khung chat. Bạn nói rule bằng lời của mình, hoặc bấm prompt có sẵn như **Suggest rules for this repo**. Agent xếp rule vào đúng file và hỏi lại nếu thiếu thông tin (ví dụ email).
- **Phải, Will be written on Apply:** đúng những gì Apply sẽ ghi. Tiêu đề có số đếm, ví dụ "5 rules · 2 files".

Bên phải chia nhóm theo hành vi của agent:

- **Every task**: luôn áp dụng; ghi trong `instructions.md`.
- Mỗi chủ đề một nhóm, như **When committing, branching or opening a PR**: lưu trong một file ở `rules/` và được link từ `instructions.md` kèm tình huống cần mở.
- **Reference docs**: link tới docs đã có (README, docs/…). Agent mở khi cần.
- Với multi-repo, có thể thấy thêm **Keep in AGENTS.md** và **Merge into skill**.

## Sửa tại chỗ

Mỗi rule là một dòng.

1. Bấm vào chữ của rule để sửa. **Enter** lưu, **Shift+Enter** xuống dòng, **Esc** hủy. Lưu chữ rỗng là xóa rule.
2. Dưới chữ có các **pill file**. Bấm một pill để chuyển rule sang file khác: `instructions.md`, một `rules/<file>.md`, **Link to a doc**, **✦ Let <agent> choose the file**, hoặc **Custom file in rules/…** (gõ tên file và lúc nào agent nên mở nó, rồi **Move**). Rule sẽ chuyển sang nhóm mới.
3. Với **Link to a doc**, gõ đường dẫn của doc tính từ folder gốc workspace rồi bấm **Link**. Aurox chỉ link tới doc có sẵn, không chép nội dung.
4. Bấm **×** cuối dòng để xóa rule.
5. Dấu ✦ nghĩa là agent gợi ý rule này. Agent chỉ thêm gợi ý khi bạn nhờ, bằng **Suggest rules for this repo** hoặc bằng cách gõ yêu cầu trong chat (ngôn ngữ nào cũng được). Gợi ý đó vào thẳng bảng bên phải kèm ✦; bấm **×** để bỏ. Ý tưởng agent tự nghĩ ra thì chỉ nằm trong chat.

Cuối nửa bên phải:

- **Undo** hoàn tác thay đổi gần nhất của bạn ở bên này, từng bước một. Nút bị mờ khi không còn gì để hoàn tác.
- **+ Add rule** thêm một dòng trống vào **Every task** và đặt con trỏ vào đó.

Chỉnh sửa của bạn luôn thắng những thay đổi sau đó của agent.

## Continue hoặc Skip

- **Continue** ghi đúng những gì nửa bên phải đang hiện. Nếu agent còn đang chạy, bạn thấy **Continue with current table**.
- Nếu rule plan của agent có lỗi, một thông báo đưa ra **Ask <agent> to fix** hoặc **Skip step**.
- **Skip step** nghĩa là không ghi rule nào. Bước hiện **Skipped** kèm ghi chú "Skipped: no rules are added."

## Update with wizard

Khi mở lại Rules từ workspace đã setup, nửa bên phải hiện **toàn bộ rule đã lưu**: rule every-task, từng dòng trong mỗi file `rules/*.md` và doc link. Bạn sửa, chuyển, xóa như rule mới. Khi Apply:

- rule bị xóa biến mất khỏi file;
- rule được sửa thì thay tại chỗ;
- rule được chuyển thì sang file mới;
- file rule không còn rule nào thì bị xóa, cùng link của nó.

Chỉ các dòng rule Aurox đọc được an toàn mới bị đụng tới; mọi thứ khác bạn tự viết trong file vẫn giữ nguyên. Nếu file có nội dung Aurox không sửa an toàn được, Review báo "<file> has content Aurox can't edit safely - edit it by hand or undo the change". Những rule đã lưu như vậy có thể hiện chỉ-đọc; hãy sửa bằng tay trong `.workspace/`.

## Single repo

Rule every-task nằm trong phần **Always** của `.workspace/instructions.md`. Aurox không bao giờ sửa `AGENTS.md` của team để ghi rule.

## Mẹo và giới hạn

- Viết mỗi rule thành một câu ngắn, rõ.
- File rule cần một dòng "when" (khi nào agent nên mở). Thiếu dòng này Aurox không ghi file; hãy bổ sung ở bước này.
- Quá 500 rule đã lưu thì hiện chỉ-đọc, không bao giờ bị cắt bớt.
- Chưa có gì được ghi cho tới khi **Apply**.

## Vấn đề thường gặp

- **Chat xong mà bên phải không đổi.** Đợi agent báo "Waiting for you". Bảng cập nhật khi agent kết thúc lượt.
- **"Rule plan has problems".** Bấm **Ask <agent> to fix**.
- **Rule nằm ở "Waiting for you".** Aurox chỉ giữ ở đó bản có thể là viết lại của rule bạn đã sửa, hoặc gợi ý từ tin nhắn do Aurox tự gửi (không phải bạn gõ). Bấm **Add “…”** để giữ một rule. Gợi ý bạn nhờ trong chat không chờ ở đây; chúng hiện trong bảng kèm ✦.
