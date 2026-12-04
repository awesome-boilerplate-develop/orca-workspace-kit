# Test case: Rules

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Hầu hết case cần một AI đã đăng nhập ở **Choose AI**; case ghi (no chat) chạy được không cần AI.

## Mục lục

TC-RULES-01 Thêm rule bằng tay (no chat) · TC-RULES-02 Sửa rule: Enter, Shift+Enter, Esc · TC-RULES-03 Chữ rỗng xóa rule · TC-RULES-04 Chuyển rule bằng pill file · TC-RULES-05 Custom file in rules/ · TC-RULES-06 Link to a doc · TC-RULES-07 Xóa bằng × · TC-RULES-08 Undo từng dòng · TC-RULES-09 Nhờ agent thêm rule · TC-RULES-10 Gợi ý có ✦ · TC-RULES-11 Skip step · TC-RULES-12 Continue khi agent đang chạy · TC-RULES-13 Rule đã lưu trong Update with wizard · TC-RULES-14 File rule không có "when" · TC-RULES-15 Single repo không đụng AGENTS.md của team · TC-RULES-16 Chữ chưa gửi trong chat Rules còn sau khi khởi động lại · TC-RULES-17 Gợi ý gõ trong chat vào thẳng bên phải

---

### TC-RULES-01 Thêm rule bằng tay (no chat)

**Chuẩn bị:** `multi-repo/`, wizard ở **Rules**.
**Các bước:** Bấm **+ Add rule**, gõ `Use bun as the package manager`, bấm **Enter**.
**Kết quả mong đợi:** một dòng hiện dưới **Every task** với chữ đó; tiêu đề đếm "1 rule · 1 file" (**instructions.md**). Chưa ghi gì.

### TC-RULES-02 Sửa rule: Enter, Shift+Enter, Esc

**Chuẩn bị:** sau TC-RULES-01.
**Các bước:** Bấm vào chữ của rule, sửa, bấm **Esc**. Bấm lại, sửa và bấm **Enter**. Bấm lại, bấm **Shift+Enter**.
**Kết quả mong đợi:** **Esc** trả chữ cũ; **Enter** lưu; **Shift+Enter** xuống dòng chứ không lưu. Rê chuột lên rule hiện khung quanh chữ.

### TC-RULES-03 Chữ rỗng xóa rule

**Các bước:** Bấm vào rule, xóa hết chữ, bấm **Enter**.
**Kết quả mong đợi:** rule biến mất và số đếm giảm.

### TC-RULES-04 Chuyển rule bằng pill file

**Chuẩn bị:** có ít nhất một rule ở **Every task**.
**Các bước:** Bấm pill file `rules/git.md` (hoặc file có sẵn khác) dưới rule.
**Kết quả mong đợi:** rule chuyển sang nhóm của file đó (đặt tên theo hành vi của agent, dòng phụ `rules/<file>.md · linked from instructions.md`). Tiêu đề đếm thêm file mới.

### TC-RULES-05 Custom file in rules/

**Các bước:** Ở một rule chọn **Custom file in rules/…**, gõ tên file `testing`, gõ "when" như `When running tests`, bấm **Move**. Sau đó thử tên quá dài.
**Kết quả mong đợi:** nhóm `rules/testing.md` xuất hiện. Tên quá dài báo "A rule file name holds at most … characters." **Cancel** đóng form.

### TC-RULES-06 Link to a doc

**Chuẩn bị:** `one-repo/` (có README ở root).
**Các bước:** Chọn **Link to a doc** ở một rule, gõ `README.md`, bấm **Link**. Lặp lại với `nope.md`.
**Kết quả mong đợi:** `README.md` xuất hiện dưới **Reference docs**. `nope.md` báo "No file at nope.md in this workspace." và không được link.

### TC-RULES-07 Xóa bằng ×

**Các bước:** Bấm **×** cuối dòng rule.
**Kết quả mong đợi:** rule biến mất ngay.

### TC-RULES-08 Undo từng dòng

**Các bước:** Thêm một rule, sửa nó, chuyển nó, rồi bấm **Undo** ba lần.
**Kết quả mong đợi:** mỗi lần bấm hoàn tác thay đổi gần nhất theo thứ tự ngược. **Undo** bị mờ khi hết gì để hoàn tác. Lịch sử thay đổi vẫn còn khi bạn rời và vào lại wizard.

### TC-RULES-09 Nhờ agent thêm rule

**Chuẩn bị:** AI đã đăng nhập; wizard ở **Rules**.
**Các bước:** Trong chat gõ `Tôi muốn commit luôn có author là luanlt15` và gửi.
**Kết quả mong đợi:** trạng thái "<agent> is updating rules…". Agent có thể hỏi email ngay trong chat. Khi xong, một rule xuất hiện ở nhóm git như `rules/git.md`, viết thành câu mệnh lệnh ngắn bằng **File language**. Các sửa của bạn trong lúc đó được giữ.

### TC-RULES-10 Gợi ý có ✦

**Các bước:** Bấm prompt **Suggest rules for this repo**.
**Kết quả mong đợi:** rule gợi ý được thêm vào bên phải kèm ✦ ("Suggested by <agent>"). Xóa một cái bằng **×**; nó không quay lại.
**Ghi chú:** ý tưởng agent tự nghĩ ra khi không được nhờ chỉ nằm trong chat. **Waiting for you** chỉ giữ bản có thể là viết lại của rule bạn đã sửa, hoặc gợi ý ở lượt do Aurox tự gửi.

### TC-RULES-11 Skip step

**Các bước:** Bấm **Skip step**.
**Kết quả mong đợi:** danh sách bước hiện **Skipped**; màn hình ghi "Skipped: no rules are added." Review ghi "No rules — skipped". Apply không ghi file rule nào.

### TC-RULES-12 Continue khi agent đang chạy

**Các bước:** Gửi một yêu cầu rồi bấm **Continue** ngay.
**Kết quả mong đợi:** thông báo "<agent> is still updating rules…" kèm **Continue with current table**. Chọn nó thì đi tiếp với bảng đang hiện.

### TC-RULES-13 Rule đã lưu trong Update with wizard

**Chuẩn bị:** workspace đã apply với 2 rule every-task và 1 file rule (sau TC-WIZ-12 cộng thêm rule).
**Các bước:** **Update with wizard**, mở **Rules**. Sửa một rule, xóa một rule khác, chuyển rule thứ ba sang file khác, rồi **Review & Apply** và **Apply**.
**Kết quả mong đợi:** nửa phải bắt đầu với toàn bộ rule đã lưu. Sau Apply, dòng đã sửa được thay tại chỗ, dòng đã xóa biến mất khỏi file, dòng đã chuyển nằm ở file mới. File rule không còn rule nào bị xóa cùng link của nó trong `instructions.md`. Chữ bạn tự viết trong các file đó được giữ. Apply không đổi gì thì không ghi gì.

### TC-RULES-14 File rule không có "when"

**Chuẩn bị:** trong `.workspace/rules/` của workspace đã apply, xóa dòng `when` của một file rule, rồi **Update with wizard** → **Rules**.
**Kết quả mong đợi:** file hiện ghi chú "No "when" line in this rule file" (trang cài đặt) hoặc Apply báo "This rule file has no “when to apply” text, so Aurox didn't write it. Add it on the Rules step and try again."

### TC-RULES-15 Single repo không đụng AGENTS.md của team · TC-RULES-16 Chữ chưa gửi trong chat Rules còn sau khi khởi động lại · TC-RULES-17 Gợi ý gõ trong chat vào thẳng bên phải

**Chuẩn bị:** `one-repo/`.
**Các bước:** Thêm một rule every-task, hoàn tất setup, mở `AGENTS.md` và `.workspace/instructions.md`.
**Kết quả mong đợi:** rule nằm ở phần **Always** của `.workspace/instructions.md`. `AGENTS.md` chỉ đổi do khối Aurox.

### TC-RULES-16 Chữ chưa gửi trong chat Rules còn sau khi khởi động lại

**Chuẩn bị:** AI đã đăng nhập; wizard ở bước **Rules**.
**Các bước:**

1. Gõ `Commits must mention the ticket number` vào khung chat. Đừng gửi.
2. Thoát hẳn Aurox rồi mở lại, quay về đúng workspace và bước **Rules**.
3. Gửi chữ đó, rồi khởi động lại lần nữa.
   **Kết quả mong đợi:** sau bước 2 chữ vẫn nằm trong ô. Sau khi gửi, ô trống và chữ cũ không quay lại sau khi khởi động lại.
   **Ghi chú:** ô **Describe** ở **Start** cũng hành xử như vậy.

### TC-RULES-17 Gợi ý gõ trong chat vào thẳng bên phải

**Setup:** một AI đã đăng nhập; thư mục có nhiều repo (ví dụ fixture multi-repo); wizard ở bước **Rules**.
**Các bước:**

1. Trong chat gõ (không bấm nút **Suggest rules for this repo**): `Ngoài các rule đã gợi ý, hãy quét các repo con và gợi ý thêm rule nên có.`
2. Đợi trạng thái quay về "Waiting for you".
3. Nhìn khung bên phải, không cần cuộn xuống cuối.
4. Bấm **×** trên một rule mới, rồi bấm **Undo** cho nó.
5. Bấm **Continue** rồi **Apply**.
6. Lặp bước 1-3 bằng một ngôn ngữ bạn không hay dùng (ví dụ tiếng Anh).
7. Hoàn tất setup, mở **Update with wizard**, rồi lặp bước 1-3.
   **Kết quả mong đợi:** sau bước 2 các rule mới nằm trong bảng kèm ✦ và "Suggested by <agent>", không bị giấu dưới **Waiting for you**. Bước 4: **×** xóa, **Undo** đưa lại. Sau bước 5 các rule mới được ghi vào file rule; rule đã xóa thì không. Bước 6 và 7 cho kết quả tương tự.
   **Ghi chú:** **Waiting for you** không được chứa các rule này. Nhóm đó chỉ giữ bản có thể là viết lại của rule bạn đã sửa, hoặc gợi ý ở lượt do Aurox tự gửi. Khởi động lại Aurox giữa lúc gửi và lúc agent trả lời không được làm đổi kết quả.
