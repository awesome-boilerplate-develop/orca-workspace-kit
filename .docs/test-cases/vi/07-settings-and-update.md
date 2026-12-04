# Test case: Trang cài đặt và Update with wizard

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Mọi case cần workspace đã setup xong. Chuẩn bị `multi-repo/` với: 6 repo trong danh sách (5 + docs), 2 rule every-task, 1 file rule, team docs whole-workspace là `multi-repo-docs` (`https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`), docs của `sso` bằng Local folder. Chuẩn bị `one-repo/` với giá trị mặc định.

## Mục lục

TC-SET-01 Project Setup mở trang cài đặt · TC-SET-02 Sửa form không ghi gì · TC-SET-03 Apply changes chỉ ghi phần đổi · TC-SET-04 Discard và Undo của nó · TC-SET-05 Undo changes cho một step · TC-SET-06 Undo cho một khối Docs · TC-SET-07 Undo cho một repo trong Docs per repository · TC-SET-08 Redo · TC-SET-09 Redo hết hiệu lực sau khi sửa tiếp · TC-SET-10 Thẻ Changed và chấm xanh · TC-SET-11 Undo trả cả hai lựa chọn radio · TC-SET-12 Update with wizard: mọi bước mở · TC-SET-13 Update with wizard: Skipped và vòng 1/2 · TC-SET-14 Update with wizard: Close và "Discard these changes?" · TC-SET-15 Update with wizard khi trang cài đặt có chỉnh sửa chưa lưu · TC-SET-16 Tick một repo mở form trống · TC-SET-17 File đổi trên ổ đĩa · TC-SET-18 Trang cài đặt của single repo · TC-SET-19 Undo cho Docs của single repo

---

### TC-SET-01 Project Setup mở trang cài đặt

**Các bước:** Bấm **Project Setup** trong menu.
**Kết quả mong đợi:** một trang có dòng "multi-repo is set up. Change any setting here, or update it step by step with the wizard; nothing is written until you apply.", nút **Update with wizard**, và các nhóm **Agent, Repositories, Workspace Git, Rules, Docs, Work Source, Agent Instructions**. Không có wizard.

### TC-SET-02 Sửa form không ghi gì

**Các bước:** Ở **Docs**, đổi **Branch (optional)** của whole-workspace. Xem ổ đĩa (`git status` ở root, hoặc ngày sửa file).
**Kết quả mong đợi:** không có gì đổi trên ổ đĩa. Thanh dưới hiện "1 unsaved change" và "Apply changes writes …".

### TC-SET-03 Apply changes chỉ ghi phần đổi

**Các bước:** Sau TC-SET-02 bấm **Apply changes**.
**Kết quả mong đợi:** thông báo "Settings applied"; chỉ `.workspace/instructions.md` đổi (branch của docs) và được sinh lại. Rules và `AGENTS.md` không bị đụng. Thanh dưới biến mất.

### TC-SET-04 Discard và Undo của nó

**Các bước:** Làm hai thay đổi (một role và một ô docs). Bấm **Discard**. Rồi bấm **Undo** trong thông báo.
**Kết quả mong đợi:** "Discarded 2 changes"; form về giá trị đã lưu; không ghi gì. **Undo** đưa hai thay đổi trở lại. Sau khi sửa tiếp, **Undo** báo "Undo is no longer available: the settings changed since."

### TC-SET-05 Undo changes cho một step

**Các bước:** Đổi một role ở **Repositories** và một ô ở **Docs**. Tìm **Undo changes** ở đầu nhóm **Docs**; bấm.
**Kết quả mong đợi:** chỉ **Docs** về giá trị đã lưu; thay đổi role vẫn còn. Thông báo "Docs: N changes undone" kèm **Redo**. Nút biến mất khi nhóm khớp với giá trị đã lưu.

### TC-SET-06 Undo cho một khối Docs

**Các bước:** Sửa **Whole workspace** và form `sso`. Bấm **Undo** ở dòng **Whole workspace**.
**Kết quả mong đợi:** chỉ form whole-workspace được trả lại (thông báo "Whole workspace: …"); chỉnh sửa của `sso` vẫn còn.

### TC-SET-07 Undo cho một repo trong Docs per repository

**Các bước:** Tick `api` (mới). Bỏ tick `sso` đã lưu. Bấm **Undo** ở dòng `api`, rồi ở `sso`.
**Kết quả mong đợi:** `api` hết tick; `sso` được tick lại cùng Local folder cũ. Nút **Undo** nằm ở từng dòng repo.

### TC-SET-08 Redo

**Các bước:** Sau một Undo, bấm **Redo** trong thông báo.
**Kết quả mong đợi:** thay đổi của bạn quay lại.

### TC-SET-09 Redo hết hiệu lực sau khi sửa tiếp

**Các bước:** Undo, sửa một ô khác, rồi bấm **Redo** cũ (nếu thông báo còn).
**Kết quả mong đợi:** "Redo is no longer available: the settings changed since."

### TC-SET-10 Thẻ Changed và chấm xanh

**Các bước:** Đổi một ô ở **Docs** trên trang cài đặt. Rồi **Update with wizard** và xem danh sách bước.
**Kết quả mong đợi:** nhóm **Docs** có thẻ **Changed**. Trong wizard, bước **Docs** có chấm xanh (khi thu gọn, tên ghi thêm "· Changed"). Undo xóa cả hai.

### TC-SET-11 Undo trả cả hai lựa chọn radio

**Các bước:** Ở docs whole-workspace, gõ URL, đổi sang **Local folder**, gõ một folder. Bấm **Undo** ở khối, rồi đổi radio.
**Kết quả mong đợi:** cả lựa chọn lẫn các ô về giá trị đã lưu; chữ bạn gõ trước khi Undo không quay lại khi đổi radio.

### TC-SET-12 Update with wizard: mọi bước mở

**Các bước:** Bấm **Update with wizard**.
**Kết quả mong đợi:** danh sách bước mở hết với dấu ✓; bấm bước nào cũng nhảy tới được. AI của bạn đã được chọn ở **Choose AI**; rule đã lưu nằm ở **Rules**; docs đã lưu nằm ở **Docs**. Không có nút **Cancel setup**, thay bằng **Close**. **Start** hiện language và repo đã lưu.

### TC-SET-13 Update with wizard: Skipped và vòng 1/2

**Chuẩn bị:** workspace đã bỏ qua **Rules** và để trống **Team docs**.
**Các bước:** **Update with wizard**; xem danh sách; rê chuột vào **Docs**.
**Kết quả mong đợi:** **Rules** hiện **Skipped**. **Docs** có dấu ✓ và vòng nhỏ "1/2" (nửa xanh, nửa vàng); tooltip "Docs · 1 of 2 set up" kèm "Personal docs · set up" và "Team docs · skipped". Sau khi bạn đặt team docs, vòng biến mất.

### TC-SET-14 Update with wizard: Close và "Discard these changes?"

**Các bước:** **Update with wizard**, không đổi gì, bấm **Close**. Lặp lại, nhưng đổi một ô trước.
**Kết quả mong đợi:** không đổi gì thì đóng im lặng và về trang cài đặt. Có đổi thì hiện "Discard these changes?" ("The answers you changed are discarded. The saved settings stay as they are."); **Discard answers** đóng wizard, lựa chọn còn lại giữ bạn ở wizard. Cả hai trường hợp đều không ghi gì.

### TC-SET-15 Update with wizard khi trang cài đặt có chỉnh sửa chưa lưu

**Các bước:** Trên trang cài đặt làm một chỉnh sửa chưa lưu. **Update with wizard**, đổi thứ khác, **Close**, **Discard answers**.
**Kết quả mong đợi:** bạn về trang cài đặt và chỉnh sửa chưa lưu trước đó vẫn còn ("The unsaved changes from the settings page come back there.").

### TC-SET-16 Tick một repo mở form trống

**Các bước:** Trang cài đặt → **Docs per repository** → tick `mobile`.
**Kết quả mong đợi:** form trống với **Repository URL** được chọn, không điền sẵn gì. Bỏ tick rồi tick lại: vẫn trống.

### TC-SET-17 File đổi trên ổ đĩa

**Các bước:** Làm một chỉnh sửa chưa lưu trên trang. Trong terminal sửa một dòng trong `.workspace/instructions.md` và lưu. Quay lại Aurox.
**Kết quả mong đợi:** thông báo "…changed on disk while you were editing. Apply changes waits so that change is not overwritten." kèm **Reload and keep my changes** / **Discard my changes**. **Apply changes** chờ bạn chọn. Nếu cùng một cài đặt đổi ở cả hai nơi, có **Keep mine** / **Use the file’s**.

### TC-SET-18 Trang cài đặt của single repo

**Chuẩn bị:** `one-repo/` đã apply.
**Kết quả mong đợi:** các nhóm **Agent, Repository, Local files, Rules, Docs, Work Source, Agent Instructions**; Docs không có tiêu đề **Whole workspace** và không có **Docs per repository**. **Local files** liệt kê `.workspace/` và `.personal-docs/`.

### TC-SET-19 Undo cho Docs của single repo

**Các bước:** Trên trang cài đặt của single repo sửa docs; bấm **Undo changes** ở **Docs**.
**Kết quả mong đợi:** nhóm về giá trị đã lưu. Không có Undo cấp khối (chỉ có Undo của step).

### TC-SET-20 Thêm, đổi và xóa Team docs toàn workspace sau khi setup

**Chuẩn bị:** `multi-repo/` đã apply, **Team docs** để trống.
**Các bước:**

1. Mở trang cài đặt, vào **Docs**, điền form **Team docs** toàn workspace (repo `multi-repo-docs`, URL `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`). Bấm **Apply changes**.
2. Mở lại trang cài đặt, đổi branch của Team docs thành `main`. Bấm **Apply changes**.
3. Xóa trống form Team docs. Bấm **Apply changes**.

**Kết quả mong đợi:** mỗi lần apply đều thành công, không bị từ chối. Sau bước 1, `.workspace/instructions.md` có một dòng Team docs cho repo docs. Sau bước 3 dòng đó biến mất và **Docs** hiện lại vòng "1/2".
**Ghi chú:** trước đây việc này bị từ chối trên instructions đã lưu. Thử thêm một ghi chú riêng vào phần Docs của `instructions.md` rồi lặp lại bước 1: ghi chú vẫn còn. Nếu tự sửa tay dòng Team docs do Aurox tạo, Aurox vẫn coi là xung đột (TC-SET-17), không ghi đè âm thầm.
