# Test case: Rules

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Hầu hết case cần một AI đã đăng nhập ở **Choose AI**; case ghi (no chat) chạy được không cần AI.

## Mục lục

TC-RULES-01 Thêm rule bằng tay (no chat) · TC-RULES-02 Sửa rule: Enter, Shift+Enter, Esc · TC-RULES-03 Chữ rỗng xóa rule · TC-RULES-04 Chuyển rule bằng pill file · TC-RULES-05 Custom file in rules/ · TC-RULES-06 Link to a doc · TC-RULES-07 Xóa bằng × · TC-RULES-08 Undo từng dòng · TC-RULES-09 Nhờ agent thêm rule · TC-RULES-10 Gợi ý có ✦ · TC-RULES-11 Skip step · TC-RULES-12 Continue khi agent đang chạy · TC-RULES-13 Rule đã lưu trong Update with wizard · TC-RULES-14 File rule không có "when" · TC-RULES-15 Single repo không đụng AGENTS.md của team · TC-RULES-16 Chữ chưa gửi trong chat Rules còn sau khi khởi động lại · TC-RULES-17 Gợi ý gõ trong chat vào thẳng bên phải · TC-RULES-18 Knowledge đứng trước Rules · TC-RULES-19 Team knowledge Claude can read: Readable now và After Apply · TC-RULES-20 Suggest rules for this repo đọc thêm team knowledge · TC-RULES-21 Chỉ có nguồn After Apply: gợi ý từ repo, link kèm after Apply · TC-RULES-22 Bỏ một nguồn ở Knowledge thì doc link của nó bị đánh dấu · TC-RULES-23 Apply bị chặn vì doc link hỏng · TC-RULES-24 Update with wizard: team knowledge đã Apply đều Readable now · TC-RULES-25 Setup làm dở mở lại đúng bước · TC-RULES-26 Local folder không tồn tại hiện Not found · TC-RULES-27 Tab Rules trong trang cấu hình có cùng công cụ team knowledge · TC-RULES-28 Prompt có sẵn theo ngôn ngữ chat, không có prompt team knowledge · TC-RULES-29 Tự gõ nhờ gợi ý cũng đọc team knowledge · TC-RULES-30 Đổi team knowledge khi chat Rules đang chạy · TC-RULES-31 Không có team knowledge: không có lượt thừa · TC-RULES-32 Agent trong terminal: prompt có sẵn kế tiếp mang theo team knowledge mới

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

### TC-RULES-15 Single repo không đụng AGENTS.md của team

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

## Rules sau Knowledge: team knowledge

Các case này theo quyết định của spec ngày 2026-12-07 (Knowledge trước Rules; agent bước Rules đọc team knowledge). Fixture như ở [Knowledge](04-docs.md): `multi-repo-docs` là repo nằm trong `multi-repo/`; `owk-test-multi-repo-sso-docs` thì không, nên Aurox clone nó lúc Apply.

### TC-RULES-18 Knowledge đứng trước Rules

**Chuẩn bị:** `multi-repo/`, mới. Sau đó `one-repo/`, mới.
**Các bước:**

1. Đi wizard tới **Knowledge**. Đọc danh sách bước và phần đầu bước.
2. Bấm **Continue**.
3. Lặp lại với `one-repo/`.
4. Setup xong `multi-repo/` rồi mở trang cấu hình.
   **Kết quả mong đợi:** bước 1: **Knowledge** là bước 5 trên 10, phần mô tả nói agent có thể đọc các docs này. Bước 2: **Rules** mở ra, là bước 7 trên 10, sau **Skills & subagents**. Bước 3: **Knowledge** là bước 4 trên 8, **Rules** là bước 5 trên 8. Bước 4: các tab là **Agent, Repositories, Workspace Git, Knowledge, Skills & subagents, Rules, Work Source, Agent Instructions**.
   **Ghi chú:** tổng số bước là 10 và 8. Các tab nói về `multi-repo/`; single repo không có tab **Skills & subagents**.

### TC-RULES-19 Team knowledge Claude can read: Readable now và After Apply

**Chuẩn bị:** đã đăng nhập AI; `multi-repo/`, mới. Ở **Knowledge**: **Whole workspace** → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git` (đã có trong workspace); tick `sso` → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-sso-docs.git`; tick `admin-web` → **Local folder** `multi-repo-docs/teams/clinic-ops`.
**Các bước:**

1. Bấm **Continue** để tới **Rules**.
2. Đọc khối **Team knowledge Claude can read** ở đầu khung chat.
   **Kết quả mong đợi:** docs whole workspace và folder của `admin-web` hiện **Readable now**. Docs của `sso` hiện **After Apply**. Mỗi dòng ghi đường dẫn và gợi ý: "whole workspace · github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs", "repo knowledge of sso · github.com/…/owk-test-multi-repo-sso-docs", "repo knowledge of admin-web · local folder". Dưới danh sách: "When suggesting rules, Claude also reads the ones marked Readable now. Folders cloned on Apply can be linked but not read yet." Personal docs không có trong danh sách. Không có nút **Suggest rules from team knowledge**; các prompt có sẵn vẫn như cũ, đầu tiên là **Suggest rules for this repo**. Chưa clone gì: trong root chưa có `owk-test-multi-repo-sso-docs`.
   **Ghi chú:** ngay khi mở bước, một nguồn có thể hiện **Checking…** trong giây lát.

### TC-RULES-20 Suggest rules for this repo đọc thêm team knowledge

**Chuẩn bị:** như TC-RULES-19, đang ở **Rules**.
**Các bước:**

1. Bấm **Suggest rules for this repo** và chờ tới "Waiting for you".
2. Xem các dòng mới bên phải.
3. Chạy `git status` trong `multi-repo-docs/`.
4. Bấm **Continue**, hoàn tất bằng **Apply**, rồi mở các file trong `.workspace/rules/` và `.workspace/instructions.md`.
   **Kết quả mong đợi:** bước 2: có rule và doc link mới kèm ✦. Rule rút từ code không có dòng **from**. Rule rút từ docs có dòng nhỏ **from <file>** ghi tên một file thuộc nguồn **Readable now**. Doc link trỏ tới tài liệu có sẵn; rule không chép nguyên đoạn tài liệu. Không có gì lấy từ nội dung docs của `sso`. Bước 3: sạch, agent không sửa gì. Bước 4: rule và link được ghi; không file nào có chữ **from <file>**.
   **Ghi chú:** một lần trả lời nên có cả hai loại (lần chạy thật với Claude ra 7 rule từ code, 5 rule từ team knowledge và 2 doc link). Nếu chỉ có rule từ code, không dòng nào có **from**, thì nên báo lỗi.

### TC-RULES-21 Chỉ có nguồn After Apply: gợi ý từ repo, link kèm after Apply

**Chuẩn bị:** đã đăng nhập AI; `one-repo/`, mới. Ở **Knowledge**: **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-one-repo-docs.git`.
**Các bước:**

1. Continue tới **Rules**, đọc khối team knowledge.
2. Bấm **Suggest rules for this repo** và chờ tới "Waiting for you".
3. Trong chat gõ: `Link our release guide from the team knowledge.`
4. Hoàn tất bằng **Apply** rồi mở đường dẫn đã link.
   **Kết quả mong đợi:** bước 1: nguồn hiện **After Apply**, ghi chú là "<path> is cloned when you apply, so Claude can link to it but can’t read it yet. Suggestions come from the repositories only." Bước 2: gợi ý lấy từ repo; không dòng nào có **from <file>**. Bước 3: agent có thể thêm doc link, dòng đó có nhãn **after Apply**; agent không nói là đã đọc docs. Bước 4: sau khi clone, đường dẫn đã link tồn tại.
   **Ghi chú:** khi không có team knowledge nào, khối bị ẩn và gợi ý chỉ lấy từ repo.

### TC-RULES-22 Bỏ một nguồn ở Knowledge thì doc link của nó bị đánh dấu

**Chuẩn bị:** làm TC-RULES-20 tới bước 2 (chưa Apply), có ít nhất một doc link trỏ vào `multi-repo-docs/teams/clinic-ops`.
**Các bước:**

1. Bấm **Back** về **Knowledge**, bỏ tick `admin-web`, bấm **Continue**.
2. Xem đầu bước **Rules** và các doc link.
   **Kết quả mong đợi:** đầu bước có dòng vàng "N doc links point to team knowledge you removed in Knowledge." (một link thì "1 doc link points…") kèm **Show**; **Show** cuộn tới link hỏng đầu tiên. Mỗi link trỏ vào folder vừa bỏ có màu vàng, ghi "This doc is no longer in the workspace." kèm nút **Remove link**; Aurox không tự xóa. Các rule thường lấy từ folder đó, và link tới file khác (ví dụ README của một repo), không bị đánh dấu.

### TC-RULES-23 Apply bị chặn vì doc link hỏng

**Chuẩn bị:** đã làm TC-RULES-22.
**Các bước:**

1. Tới **Review & Apply** và thử Apply.
2. Bấm **Go to Rules**, bấm **Remove link** trên từng link hỏng, rồi quay lại **Review & Apply** và Apply.
   **Kết quả mong đợi:** bước 1: Apply bị từ chối, lỗi ghi "“<link>” links to docs that are no longer in the workspace; remove the link on Rules." kèm **Go to Rules**. Bước 2: **Go to Rules** mở **Rules**; bỏ hết link hỏng thì dòng đếm biến mất và Apply thành công.

### TC-RULES-24 Update with wizard: team knowledge đã Apply đều Readable now

**Chuẩn bị:** đã đăng nhập AI; `multi-repo/` đã Apply với docs như TC-RULES-19 (nên `owk-test-multi-repo-sso-docs` đã được clone).
**Các bước:** **Update with wizard** → **Rules**; đọc khối team knowledge rồi bấm **Suggest rules for this repo**.
**Kết quả mong đợi:** mọi nguồn, kể cả docs của `sso`, đều hiện **Readable now**. Gợi ý có thể lấy cả từ docs của `sso`, mỗi dòng kèm **from <file>**.

### TC-RULES-25 Setup làm dở mở lại đúng bước

**Chuẩn bị:** một lần setup `multi-repo/` dừng ở **Rules** bằng **Finish later**, lưu bởi bản build trước khi Knowledge lên trước Rules. Rồi một lần khác dừng ở **Knowledge**.
**Các bước:** mở bản build mới và mở workspace đó.
**Kết quả mong đợi:** wizard mở lại đúng bước đã dừng (**Rules** hoặc **Knowledge**), câu trả lời còn nguyên, danh sách bước theo thứ tự mới. Các bước đã qua vẫn giữ dấu ✓.
**Ghi chú:** cần bản build cũ để tạo phiên lưu; bỏ qua nếu không có.

### TC-RULES-26 Local folder không tồn tại hiện Not found

**Chuẩn bị:** `multi-repo/`, mới. Ở **Knowledge**: **Whole workspace** → **Local folder** `no-such-docs` (folder không tồn tại; bỏ qua cảnh báo đường dẫn nếu Knowledge có).
**Các bước:** Continue tới **Rules**, đọc khối team knowledge.
**Kết quả mong đợi:** nguồn hiện **Not found**. Ghi chú là "These folders are not on this host, so Claude can’t read them. Check the paths on Knowledge." **Suggest rules for this repo** chỉ gợi ý từ repo, không dòng nào có **from <file>**.
**Ghi chú:** nếu **Knowledge** không cho Continue với folder không tồn tại, ghi nhận lại và bỏ qua case này.

### TC-RULES-27 Tab Rules trong trang cấu hình có cùng công cụ team knowledge

**Chuẩn bị:** đã đăng nhập AI; `multi-repo/` đã Apply với docs như TC-RULES-19.
**Các bước:**

1. Mở trang cấu hình workspace, chọn tab **Rules**.
2. Đọc phần phía trên **Talk to Claude**.
3. Bấm **Suggest rules for this repo** và chờ tới "Waiting for you".
   **Kết quả mong đợi:** bước 2: có khối **Team knowledge Claude can read**, mọi nguồn đều **Readable now**, ghi chú bắt đầu bằng "When suggesting rules, Claude also reads…". Các prompt có sẵn không có **Suggest rules from team knowledge**. Bước 3: gợi ý có cả rule từ code và rule kèm **from <file>** từ team knowledge.
   **Ghi chú:** workspace không có team knowledge thì không có khối.

### TC-RULES-28 Prompt có sẵn theo ngôn ngữ chat, không có prompt team knowledge

**Chuẩn bị:** như TC-RULES-19, ngôn ngữ workspace đặt là tiếng Việt ở **Agent**.
**Các bước:** ở **Rules**, đọc các prompt có sẵn.
**Kết quả mong đợi:** prompt đầu ghi **Gợi ý rule cho repo này**; không có **Gợi ý rule từ team knowledge**. Tiêu đề khối, các trạng thái và ghi chú vẫn bằng tiếng Anh.

### TC-RULES-29 Tự gõ nhờ gợi ý cũng đọc team knowledge

**Chuẩn bị:** như TC-RULES-19, đang ở **Rules**.
**Các bước:** trong chat gõ `Suggest a few rules for this workspace.` rồi chờ tới "Waiting for you".
**Kết quả mong đợi:** như TC-RULES-20: rule từ code không có dòng **from**, rule từ docs đọc được có **from <file>**, tất cả kèm ✦ bên phải.

### TC-RULES-30 Đổi team knowledge khi chat Rules đang chạy

**Chuẩn bị:** đã đăng nhập AI dùng chat có sẵn (không phải agent trong terminal); `multi-repo/`, mới. Ở **Knowledge**: chỉ **Whole workspace** → **Repository URL** `https://github.com/awesome-boilerplate-develop/owk-test-multi-repo-docs.git`.
**Các bước:**

1. Continue tới **Rules**, bấm **Suggest rules for this repo**, chờ tới "Waiting for you". Ghi lại các dòng bên phải.
2. Bấm **Back** về **Knowledge**, tick `admin-web` → **Local folder** `multi-repo-docs/teams/clinic-ops`, bấm **Continue**.
3. Theo dõi chat tới khi agent rảnh lại.
4. Bấm **Back**, rồi **Continue** mà không đổi gì.
5. Gõ `Suggest more rules.` rồi chờ tới "Waiting for you".
   **Kết quả mong đợi:** bước 2: khối nguồn có thêm folder của `admin-web`, có thể hiện **Checking…** trước. Bước 3: khi mọi nguồn đã kiểm tra xong và agent rảnh, Aurox gửi một tin ngắn kèm danh sách team knowledge mới; agent trả lời một dòng, không gợi ý gì; bên phải không đổi. Bước 4: không có tin mới nào được gửi. Bước 5: gợi ý mới có thể kèm **from <file>** ghi tên một file trong `multi-repo-docs/teams/clinic-ops`.
   **Ghi chú:** nếu agent còn bận khi bạn quay lại, tin này chờ tới khi agent xong lượt. Tin không bao giờ được gửi khi còn nguồn **Checking…**.

### TC-RULES-31 Không có team knowledge: không có lượt thừa

**Chuẩn bị:** đã đăng nhập AI dùng chat có sẵn; `one-repo/`, mới, không có team knowledge ở **Knowledge**.
**Các bước:**

1. Continue tới **Rules**, bấm **Suggest rules for this repo**, chờ tới "Waiting for you".
2. Bấm **Back** về **Knowledge**, rồi **Continue** mà không thêm team knowledge.
   **Kết quả mong đợi:** bước 1: không có khối team knowledge. Bước 2: Aurox không gửi tin nào cho agent; chat giữ nguyên.

### TC-RULES-32 Agent trong terminal: prompt có sẵn kế tiếp mang theo team knowledge mới

**Chuẩn bị:** một AI agent chạy trong terminal (Aurox hiện **Copy message** thay vì tự gửi); `multi-repo/` như bước 1 của TC-RULES-30.
**Các bước:**

1. Làm bước 2 của TC-RULES-30.
2. Quay lại **Rules**, bấm **Suggest rules for this repo** rồi copy tin nhắn.
   **Kết quả mong đợi:** bước 1: Aurox không tự gửi gì. Bước 2: tin nhắn copy được bắt đầu bằng danh sách team knowledge mới (có folder của `admin-web`), sau đó là lời của prompt.
   **Ghi chú:** bỏ qua nếu chưa cài agent chạy trong terminal.
