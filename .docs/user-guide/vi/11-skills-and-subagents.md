# Skills & subagents

## Dùng để làm gì

Repo của bạn có thể có skill (`.claude/skills/`) và subagent (`.claude/agents/`). Agent chạy ở root lúc đầu không thấy chúng: skill trong thư mục con chỉ được nạp sau khi agent đã đọc hoặc sửa file trong thư mục đó, còn subagent trong thư mục con thì không được nạp.

Bước này cho Claude duyệt các repo, đề xuất mỗi skill và subagent nên nằm ở đâu, và để bạn kiểm tra kết quả trước khi ghi gì. Bước này **tùy chọn**: bạn có thể **Skip step**. Chỉ workspace nhiều repo mới có bước này; với một repo, skill đã nằm sẵn ở root.

## Khi nào dùng

- Repo có skill hoặc subagent riêng và bạn muốn dùng được ngay từ root, từ tin nhắn đầu tiên.
- Cùng một skill có ở nhiều repo và bạn muốn chỉ còn một bản rõ ràng.

## Bố cục màn hình

**Skills & subagents** đứng sau **Knowledge** và trước **Rules**. Màn hình giống bước **Rules**:

- **Bên trái:** chat với agent của bạn. Không có prompt có sẵn. Một dòng gợi ý mờ trên ô nhắn: "Tell Claude what to add or change, for example a skill it missed or a different type. The list on the right updates." (tên theo agent bạn chọn).
- **Bên phải, Found in your repositories:** danh sách Claude tìm thấy. Dấu ✦ đánh dấu dòng Claude vừa đổi sau khi bạn trao đổi.

Dưới phần mô tả bước có một dòng tóm tắt việc Apply sẽ làm, ví dụ "Apply writes in the root · 13 links · 0 copies · .gitignore · instructions.md" (thêm "N left as is" khi có mục để yên). Dòng này cập nhật ngay khi bạn đổi **Type** hay prefix. Bấm **View details** để mở "What Apply writes in the root", liệt kê từng đường dẫn trong **Links**, **Copies**, **.gitignore · Aurox block** và **.workspace/instructions.md**. Phần trống thì ẩn. Dialog ghi "Nothing changes in the repositories". Đóng bằng ✕, **Close**, Esc hoặc bấm ra ngoài.

## Ba loại

Mỗi mục có một **Type**. Apply không bao giờ xóa hay sửa gì trong repo của bạn.

| Type          | Apply làm gì                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Repo-specific | Mặc định cho mọi mục. Để yên trong repo và tạo một liên kết `<prefix>-<tên>` ở root.                                                           |
| Shared        | Chép vào root (`.claude/skills/<tên>/` hoặc `.claude/agents/<tên>.md`). Bản chép commit được. Chỉ bạn mới chọn loại này; Claude không tự chọn. |
| Installed     | Để yên: skill cài từ marketplace hoặc plugin, hoặc mục bạn chọn không đưa lên root.                                                            |

Một skill có thể dựa vào repo của nó (đường dẫn tương đối, package, lệnh test, `AGENTS.md`). Vì vậy Aurox mặc định liên kết, và prefix cho agent biết skill dành cho repo nào. Cùng tên ở hai repo thì có hai liên kết, ví dụ `/api-deploy` và `/web-deploy`, kể cả khi nội dung giống hệt.

## Đọc và sửa danh sách

1. Xem các nhóm. Mỗi repo là một khối có **Skills (n)** và **Subagents (n)**. Dòng nhóm hiện tên các mục và một menu **Type** cho cả nhóm (**Mixed** khi các mục khác loại).
2. Mở nhóm để đổi từng mục. Mỗi mục có một dòng lý do của Claude.
3. Mục cùng tên ở nhiều repo hiện trong từng repo đó. Dòng lý do ghi "Also in <các repo khác>". Nếu nội dung giống hệt, có thêm "Same content in <các repo>"; đây chỉ là ghi chú, không hỏi gì. Bạn có thể đặt **Shared** nếu bản chép không dùng gì của repo.
4. Ở cuối, gập sẵn và không có hành động: **Already in the workspace root** và **Other tools · not touched** (ví dụ `.github/skills` của Copilot).
5. Bấm tên repo để thu gọn hoặc mở. Khối thu gọn còn một dòng tóm tắt, ví dụ "MCare21.AutomationTest · 13 items · 13 links as `autotest-*`". Từ hai repo trở lên có thêm **Collapse all / Expand all**.

Mặc định, workspace chỉ có một repo cần xử lý thì mở repo đó. Repo cần bạn quyết (có câu hỏi chưa trả lời, subagent trùng tên) luôn mở và có nhãn **Needs you**, kể cả khi thu gọn. Các repo còn lại thu gọn sẵn.

## Link prefix

Mỗi repo có mục Repo-specific có một dải **Link prefix** dưới tên repo. Đó là ô sửa được, kèm ví dụ cập nhật khi gõ, như "Repo-specific items are linked as `/autotest-capture-locators`".

Aurox tự đề xuất prefix, gọn và đọc là biết repo: bỏ tên dự án chung của phần lớn repo và các từ như `api`, `service`, `ui`, giữ tối đa hai từ, và viết tắt một danh sách cố định các từ dài (automation → auto, performance → perf). Ví dụ `MCare21.AutomationTest` thành `autotest`, `MCare21.PrescriptionService` thành `prescription`.

Khi bạn sửa: chỉ `a-z` và `0-9`, 3 đến 14 ký tự, không trùng prefix của repo khác, không trùng tên skill hay subagent đã có ở root. Aurox báo khi không hợp lệ để bạn sửa.

## Tên khi gọi

Skill được gọi bằng tên thư mục, nên liên kết `<prefix>-<tên>` luôn gọi được (ví dụ `/autotest-generate-test`) và không đè skill của root. Subagent được nhận theo `name` viết trong file; tên file không có tác dụng, và hai subagent cùng `name` thì Claude chỉ nạp một. Subagent Repo-specific trùng `name` với root hoặc repo khác sẽ có cảnh báo trên nhóm: "Rename it in the repo or set it to Installed". Aurox không sửa file trong repo.

## Chọn bản nào để dùng chung

Nếu bạn đặt một mục thành **Shared** mà các bản ở các repo khác nhau, dòng đó hiện "The copies differ. Which repository's copy goes to the root? The newest commit is proposed." kèm menu chọn repo; repo được đề xuất ghi "<repo> · newest commit". Nếu các bản giống hệt thì không hỏi.

## Câu hỏi của Claude

Khi cần bạn chọn, Claude hỏi bằng một danh sách đánh số. Mỗi câu có đáp án đề xuất. Bấm **Accept recommendations** để nhận hết. Nếu bấm **Continue** khi còn câu chưa trả lời, một thông báo cho biết vì sao chưa đi tiếp được.

## Bí mật

Claude được dặn không đọc hay chép file `.env`, key, token. Nếu một skill có vẻ chứa bí mật, Claude báo trong chat và đề xuất Repo-specific thay vì chép.

Aurox cũng quét file của mọi mục Shared trước khi chép, tìm các thứ như `password=`, `token:`, khối private key và key bắt đầu bằng `ghp_`, `github_pat_`, `AKIA`, `xox`. Nếu khớp, mục đó dừng với "Looks like a secret in <file>:<dòng>" (không hiện giá trị) và hai nút:

- **Link instead**: mục thành Repo-specific; file ở lại repo và nằm trong `.gitignore` của root.
- **Skip**: không đưa mục đó lên root.

Liên kết không cần quét. Việc quét chạy ở bước này như cảnh báo sớm trên dòng, và chạy lại lúc Apply, nơi nó chặn thật.

## Không tìm thấy gì, hoặc bỏ qua

- Nếu các repo không có skill hay subagent nào, bước ghi "Nothing found" và **Continue** đi tiếp.
- **Skip step** thì không chép, không liên kết.

## Apply làm gì với bước này

Ở **Review**, bước có một dòng riêng, kèm **Change** để quay lại. Dòng ghi, ví dụ, "7 links as autotest-*", "2 copies in the root", "1 left as is", hoặc "No skills or subagents linked or copied — skipped" khi không có gì để làm. Khi Apply, mỗi nhóm một dòng, ví dụ "Link 7 skills from MCare21.AutomationTest" hay "Copy 2 skills to the root". Dưới mỗi dòng có bộ đếm như 7/7; bấm vào để xem từng mục, gọi bằng tên bạn dùng: skill đã liên kết theo tên bạn gõ (`/autotest-onboard`), skill đã chép theo tên của nó, subagent theo tên file. Xong hết thì dòng ghi ✓ 7/7. Nếu có mục không làm được thì ghi, ví dụ, "6/7 · 1 skipped" và danh sách tự mở, kèm lý do từng mục, như "autotest-onboard: a folder with this name already exists in the root". Có mục bị skip thì Apply kết thúc kèm lưu ý cần bạn xem lại. **Retry** và **Skip** áp cho cả nhóm; **Retry** chỉ làm lại các mục chưa xong.

Aurox không bao giờ ghi đè thứ nó không tạo: chỗ đặt đã có file, thư mục hay liên kết khác thì dòng đó lỗi, kèm **Retry** và **Skip**. Apply lại thì liên kết đúng được giữ, liên kết thiếu được tạo, và liên kết Aurox đã tạo mà bạn không còn muốn thì bị xóa (chỉ xóa liên kết, không bao giờ xóa đích).

Trên macOS và Linux, liên kết là symlink tương đối, nên dời cả root vẫn chạy. Trên Windows, skill dùng junction (không cần quyền admin; Aurox tạo lại khi bạn mở workspace đã dời) còn subagent được chép, kèm nút **Sync** ở trang cài đặt để chép lại khi repo đổi.

`instructions.md` có thêm mục **Skills and subagents**, dặn agent dùng skill và subagent của repo trước, rồi của workspace, rồi của riêng bạn. Aurox cũng thêm đường dẫn liên kết và bản chép vào khối `.gitignore`, nên mục đã liên kết không hiện thành thay đổi ở root.

## Sau khi setup

Trang cài đặt có tab **Skills & subagents** (chỉ nhiều repo) với các mục đã chép và đã liên kết theo repo, **Link prefix**, **Sync** cho bản chép và **Open Skills chat**, nút mở lại bước này trong wizard. Xem [Cài đặt và cập nhật](07-settings-and-update.md).

Mở tab này không tự đổi gì: nó hiện những gì bạn đã lưu. Nếu từ lần lưu đó bạn thêm skill hay subagent vào repo, mục mới hiện kèm nhãn **New** và **Type** đề xuất, tiêu đề ghi "N new · proposed Type", và repo chứa nó tự mở. Bấm **Accept new** để nhận các đề xuất vào lựa chọn đã lưu, hoặc tự đổi **Type** của mục. Chưa làm thì các mục mới chưa được lưu.

## Mẹo và giới hạn

- Skill global của bạn (`~/.claude/skills`) không được quét hay chép: chúng thuộc về bạn ở mọi workspace.
- Skill cài từ marketplace hoặc plugin được để yên.
- Quy tắc lặp lại trong `AGENTS.md` của các repo không xử lý ở đây: chúng hiện ở bước **Rules**.
- Repo có skill mới sau khi bạn đã Apply thì Aurox chưa báo; hãy mở lại bước này.

## Vấn đề thường gặp

- **Thiếu một skill ở root.** Xem **Type** của nó. Mục Installed hoặc để yên không được đưa lên root.
- **"Looks like a secret in …".** Chọn **Link instead** hoặc **Skip**.
- **Dòng lỗi khi Apply: "a folder with this name already exists in the root".** Đổi tên hoặc xóa thư mục đó, hoặc đổi prefix của mục, rồi **Retry**.
- **Hai subagent cùng tên.** Đổi tên một cái trong repo của nó, hoặc đặt một cái là Installed.
