# Test case: Skills & subagents

Viết từ spec; tính năng có thể chưa được code. Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Dùng `a1h-mcare21/` nếu các repo trong đó có skill và subagent dưới `.claude/` (xem README của nó trước); nếu không thì thêm tay vào `multi-repo/` (ví dụ `api/.claude/skills/deploy/SKILL.md`, `sso/.claude/skills/deploy/SKILL.md`, `admin-web/.claude/agents/reviewer.md` có `name: reviewer`). Các case cần một AI đã đăng nhập ở **Choose AI**.

## Mục lục

TC-SKILL-01 Thứ tự bước ở workspace nhiều repo · TC-SKILL-02 Single repo không có bước · TC-SKILL-03 Danh sách gom theo repo · TC-SKILL-04 Type cho nhóm, Mixed · TC-SKILL-05 Cùng tên ở nhiều repo · TC-SKILL-06 Link prefix tự đề xuất · TC-SKILL-07 Giới hạn Link prefix · TC-SKILL-08 Subagent trùng name · TC-SKILL-09 Thu gọn, mở và Needs you · TC-SKILL-10 Dòng tóm tắt và View details · TC-SKILL-11 Gợi ý chat và ✦ · TC-SKILL-12 Câu hỏi và Accept recommendations · TC-SKILL-13 Cảnh báo secret trên dòng · TC-SKILL-14 Secret bị chặn khi Apply · TC-SKILL-15 Nothing found · TC-SKILL-16 Skip step · TC-SKILL-17 Already in root và Other tools · TC-SKILL-18 Dòng Apply và ✓ n/n · TC-SKILL-19 Apply có mục lỗi và Retry · TC-SKILL-20 Apply lại không đổi gì · TC-SKILL-21 Repo không bị đụng · TC-SKILL-22 Mục trong instructions.md và khối .gitignore · TC-SKILL-23 Tab cài đặt: Sync, prefix, Open Skills chat · TC-SKILL-24 Quy tắc lặp lại hiện ở Rules

---

### TC-SKILL-01 Thứ tự bước ở workspace nhiều repo

**Chuẩn bị:** `multi-repo/` có skill ở vài repo, wizard từ đầu.
**Các bước:** Đọc danh sách bước bên trái.
**Kết quả mong đợi:** 10 bước; **Skills & subagents** đứng sau **Knowledge**, trước **Rules**.

### TC-SKILL-02 Single repo không có bước

**Chuẩn bị:** `one-repo/`.
**Kết quả mong đợi:** 8 bước, không có **Skills & subagents**.

### TC-SKILL-03 Danh sách gom theo repo

**Các bước:** Mở bước và để Claude quét.
**Kết quả mong đợi:** bên phải **Found in your repositories**; mỗi repo là một khối có **Skills (n)** và **Subagents (n)**; mở nhóm thì mỗi mục có một dòng lý do.

### TC-SKILL-04 Type cho nhóm, Mixed

**Các bước:** Đổi **Type** của một nhóm; mở nhóm và đổi một mục sang loại khác.
**Kết quả mong đợi:** menu nhóm áp cho mọi mục; sau khi đổi riêng một mục thì hiện **Mixed**. Dòng tóm tắt cập nhật ngay.

### TC-SKILL-05 Cùng tên ở nhiều repo

**Chuẩn bị:** cùng tên skill ở hai repo, nội dung giống hệt.
**Các bước:** Mở cả hai nhóm. Rồi sửa nội dung một bản, quét lại và đặt mục đó thành **Shared**.
**Kết quả mong đợi:** không có nhóm **In more than one repo** và không có loại **Duplicate**; mục mặc định là **Repo-specific** và hiện trong nhóm của từng repo. Dòng lý do ghi "Also in <repo kia>", và nếu nội dung giống hệt thì thêm "Same content in <các repo>" (chỉ là ghi chú, không hỏi). Apply tạo mỗi repo một liên kết, như `/api-deploy` và `/sso-deploy`. Khi nội dung khác nhau và đặt **Shared**, dòng đó hỏi "The copies differ. Which repository's copy goes to the root? The newest commit is proposed." và ghi "<repo> · newest commit" ở bản mới nhất; Apply chép bản đã chọn.
**Ghi chú:** nội dung giống hệt mà đặt **Shared** thì không hỏi.

### TC-SKILL-06 Link prefix tự đề xuất

**Chuẩn bị:** repo tên như `MCare21.AutomationTest`, `MCare21.PrescriptionService`.
**Kết quả mong đợi:** prefix `autotest` và `prescription`; ví dụ dưới ô hiện `/autotest-<skill>`.

### TC-SKILL-07 Giới hạn Link prefix

**Các bước:** Gõ `Auto Test`, rồi `ab`, rồi tên 15 ký tự, rồi prefix của repo khác, rồi tên skill đã có ở root.
**Kết quả mong đợi:** mỗi trường hợp bị từ chối kèm thông báo; chỉ `a-z0-9`, 3 đến 14 ký tự, không trùng. Prefix hợp lệ thì ví dụ và dòng tóm tắt cập nhật.

### TC-SKILL-08 Subagent trùng name

**Chuẩn bị:** hai repo đều có subagent có cùng `name` trong file.
**Kết quả mong đợi:** cảnh báo trên nhóm "Rename it in the repo or set it to Installed" và nhãn **Needs you**. Đặt một cái là **Installed** thì hết cảnh báo. Không file nào trong repo đổi.

### TC-SKILL-09 Thu gọn, mở và Needs you

**Các bước:** Bấm tên repo; dùng **Collapse all / Expand all**.
**Kết quả mong đợi:** khối thu gọn còn một dòng như "… · 13 items · 13 links as `autotest-*`". Chỉ có một repo cần xử lý thì mở sẵn. Repo có câu hỏi chưa trả lời mở sẵn kèm **Needs you**, kể cả khi thu gọn. **Collapse all / Expand all** chỉ có từ hai repo trở lên.

### TC-SKILL-10 Dòng tóm tắt và View details

**Các bước:** Đọc dòng dưới phần mô tả; bấm **View details**; đóng bằng ✕, **Close**, Esc, rồi bấm ra ngoài.
**Kết quả mong đợi:** dòng "Apply writes in the root · N links · N copies · …" (thêm "N left as is" khi cần). Dialog "What Apply writes in the root" ghi "Nothing changes in the repositories" và liệt kê **Links**, **Copies**, **.gitignore · Aurox block**, **.workspace/instructions.md**; phần trống thì ẩn. Focus trả về nút.

### TC-SKILL-11 Gợi ý chat và ✦

**Các bước:** Đọc dòng gợi ý trên ô nhắn; gõ "bạn bỏ sót skill `lint` ở api, hãy liên kết nó".
**Kết quả mong đợi:** không có nút prompt có sẵn; dòng gợi ý có tên agent của bạn. Danh sách cập nhật và dòng đổi có ✦.

### TC-SKILL-12 Câu hỏi và Accept recommendations

**Chuẩn bị:** còn một câu hỏi mở của Claude trong chat.
**Các bước:** Bấm **Continue**; rồi **Accept recommendations**; rồi **Continue**.
**Kết quả mong đợi:** lần **Continue** đầu báo lý do chưa đi tiếp được; sau khi nhận đề xuất thì đi tiếp.

### TC-SKILL-13 Cảnh báo secret trên dòng

**Chuẩn bị:** một skill Shared có `token: abc123` hoặc khối `-----BEGIN PRIVATE KEY-----`.
**Kết quả mong đợi:** dòng hiện "Looks like a secret in <file>:<dòng>" không có giá trị, kèm **Link instead** và **Skip**. **Link instead** đổi mục thành Repo-specific.

### TC-SKILL-14 Secret bị chặn khi Apply

**Chuẩn bị:** thêm secret vào một skill Shared sau khi qua bước.
**Các bước:** Apply.
**Kết quả mong đợi:** mục đó dừng với thông báo secret và không được chép; các mục khác vẫn chạy.

### TC-SKILL-15 Nothing found

**Chuẩn bị:** workspace nhiều repo không có `.claude/skills` hay `.claude/agents`.
**Kết quả mong đợi:** "Nothing found"; **Continue** đi thẳng.

### TC-SKILL-16 Skip step

**Các bước:** Bấm **Skip step**, sang **Review**, Apply.
**Kết quả mong đợi:** Review ghi bước đã bỏ qua; không chép, không liên kết, `instructions.md` không có mục Skills and subagents.

### TC-SKILL-17 Already in root và Other tools

**Kết quả mong đợi:** ở cuối, gập sẵn và không có hành động: **Already in the workspace root** và **Other tools · not touched** (ví dụ `.github/skills`).

### TC-SKILL-18 Dòng Apply và ✓ n/n

**Các bước:** Apply với 7 skill Repo-specific và 2 skill Shared.
**Kết quả mong đợi:** **Review** có dòng của bước ("7 links as autotest-*", "2 copies in the root"). Mỗi nhóm một dòng ("Link 7 skills from …", "Copy 2 skills to the root"); bộ đếm 7/7 mở ra từng mục, gọi là `/autotest-<tên>` cho liên kết, tên skill cho bản chép, tên file cho subagent; dòng xong hết ghi ✓ 7/7. Phiên mở ở root gọi được `/<prefix>-<tên>`.

### TC-SKILL-19 Apply có mục lỗi và Retry

**Chuẩn bị:** tự tạo thư mục `.claude/skills/autotest-onboard` ở root trước khi Apply.
**Kết quả mong đợi:** nhóm ghi, ví dụ, "6/7 · 1 skipped"; lý do "autotest-onboard: a folder with this name already exists in the root". Danh sách tự mở. Thư mục không bị ghi đè. Apply kết thúc kèm lưu ý cần xem lại. Sau khi bạn xóa nó, **Retry** chỉ làm lại mục còn thiếu.

### TC-SKILL-20 Apply lại không đổi gì

**Các bước:** Apply, rồi **Update with wizard**, không đổi gì, Apply lại.
**Kết quả mong đợi:** liên kết đúng được giữ; không có gì bị nhân đôi. Đặt một mục thành Installed rồi Apply thì liên kết cũ của nó bị xóa nhưng đích vẫn còn.

### TC-SKILL-21 Repo không bị đụng

**Các bước:** Sau Apply, chạy `git status` ở từng repo.
**Kết quả mong đợi:** sạch; không file nào trong repo đổi.

### TC-SKILL-22 Mục trong instructions.md và khối .gitignore

**Kết quả mong đợi:** `instructions.md` có mục **Skills and subagents** (của repo trước, rồi của workspace, rồi global); không có mục này khi chưa chép hay liên kết gì. Khối Aurox trong `.gitignore` của root liệt kê `.claude/skills/<prefix>-*` và `.claude/agents/<prefix>-*.md` cho từng prefix.

### TC-SKILL-23 Tab cài đặt: Sync, prefix, Open Skills chat

**Chuẩn bị:** workspace nhiều repo đã Apply.
**Các bước:** **Project Setup** → tab **Skills & subagents**. Bấm **Open Skills chat**.
**Kết quả mong đợi:** các mục đã chép và đã liên kết theo repo, **Link prefix**, **Sync** cho bản chép. **Open Skills chat** mở bước trong wizard. Single repo: không có tab.

### TC-SKILL-25 Tab cài đặt hiện lựa chọn đã lưu và đánh dấu mục mới

**Chuẩn bị:** workspace nhiều repo đã Apply; rồi thêm một thư mục skill mới vào một repo.
**Các bước:** mở **Project Setup** → tab **Skills & subagents**. Không bấm gì, rời trang. Quay lại và bấm **Accept new**.
**Kết quả mong đợi:** mục mới có nhãn **New** và **Type** đề xuất; tiêu đề ghi "1 new · proposed Type"; repo của nó đang mở. Mở hay rời tab không tạo thay đổi chưa lưu. **Accept new** lưu các đề xuất và bỏ nhãn. Tự đổi một **Type** thì chỉ lưu lựa chọn đó.

### TC-SKILL-24 Quy tắc lặp lại hiện ở Rules

**Chuẩn bị:** hai repo có cùng một dòng quy tắc trong `AGENTS.md`.
**Kết quả mong đợi:** bước này không xử lý; ở **Rules** nó hiện với ✦ và "repeated in <repo>, <repo>".

**Ghi chú:** Windows (junction, subagent được chép) và remote host chưa nằm trong các case này.
