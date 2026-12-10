# Thêm workspace và thiết lập

## Dùng để làm gì

**Workspace** là một folder trên máy bạn chứa dự án: hoặc là một repo Git, hoặc là một folder có nhiều repo nằm cạnh nhau. Khi thêm workspace vào Aurox, **Project Setup** sẽ mở ra. Đây là một wizard ngắn, giúp Aurox (và các AI agent) biết trong folder có gì, cần theo rule nào và docs nằm ở đâu.

Trong lúc bạn trả lời, Aurox không ghi gì vào folder. Mọi thứ chỉ được ghi ở cuối, khi bạn bấm **Apply**.

## Khi nào dùng

- Lần đầu mở một dự án trong Aurox.
- Muốn gom một folder nhiều repo thành một workspace.

## Thêm workspace

1. Bấm **+** (**Add workspace**) sau tab workspace cuối cùng.
2. Chọn folder trong hộp chọn rồi xác nhận.
3. Một tab mới hiện ra với nhãn **Setting up**, và wizard **Project Setup** mở ở giữa màn hình.

Nếu bạn hủy hộp chọn, không có gì thay đổi. Nếu folder đã là workspace, Aurox chuyển sang workspace đó và báo "<tên> is already a workspace".

## Một repo hay nhiều repo

Aurox xem folder và tự quyết định:

- **Single repo:** chính folder là một repo Git và bên trong không có repo nào khác. Wizard có **8 bước**.
- **Multi-repo:** folder thường, hoặc folder có repo bên trong. Wizard có **10 bước**.

| #   | Multi-repo (10 bước)   | Single repo (8 bước)   |
| --- | ---------------------- | ---------------------- |
| 1   | **Choose AI**          | **Choose AI**          |
| 2   | **Start**              | **Repository**         |
| 3   | **Repositories**       | **Local files**        |
| 4   | **Workspace Git**      | **Knowledge**          |
| 5   | **Knowledge**          | **Rules**              |
| 6   | **Skills & subagents** | **Work Source**        |
| 7   | **Rules**              | **Agent Instructions** |
| 8   | **Work Source**        | **Review & Apply**     |
| 9   | **Agent Instructions** |                        |
| 10  | **Review & Apply**     |                        |

Bên trái là tên folder, đường dẫn và danh sách bước. Bấm vào bước đã đi qua để quay lại. Bước chưa tới có biểu tượng khóa. Nút nhỏ cạnh tên folder để thu gọn danh sách, nhường chỗ cho form; rê chuột vào số để xem tên bước.

Cuối mỗi bước có **Back** và **Continue**. **Continue** không bao giờ bị khóa: nếu còn thiếu gì, một dòng ở đầu màn hình cho bạn biết cần làm gì.

## Các bước

### Choose AI

Chọn AI sẽ chat với bạn trong lúc setup. Chỉ bước setup dùng nó; các cài đặt agent khác của Aurox không đổi.

1. Xem mục **Detected on this computer**. Mỗi thẻ cho biết tên agent, phiên bản và trạng thái đăng nhập.
2. Bấm vào thẻ để chọn. Thẻ đang chọn có dấu ✓. Aurox chọn sẵn agent mặc định của bạn nếu dùng được.
3. Nếu thẻ ghi **Not signed in · Chat**, bấm **Sign in…** và đăng nhập trước.
4. Chưa có agent nào? Mở **Not installed — install one**, chọn agent rồi bấm **Install**. Sau đó bấm **Refresh** (hoặc **Check again**).

Bạn sẽ thấy: **Continue** sang bước tiếp. Nếu không có agent dùng được, đầu màn hình báo "Install and sign in to at least one coding agent, then Check again."

Mẹo: thẻ ghi **Terminal only — pasted by hand · untested** vẫn dùng được, nhưng bạn tự dán tin nhắn vào terminal của nó.

### Start (chỉ multi-repo)

1. Chọn **Language**: **Prompt language** là ngôn ngữ bạn gõ; **File language** là ngôn ngữ agent viết vào file (mặc định **English (recommended)**, hoặc **Same as prompt**).
2. Đọc kết quả quét, ví dụ "Found 5 Git repositories under the root."
3. Bấm **Continue** để dùng những gì đã tìm thấy, hoặc bấm **Describe with <agent>** để nói thêm với AI (xem [Setup chat](08-setup-chat.md)).
4. Bấm **Rescan** nếu bạn vừa đổi folder.

Nếu Aurox không đọc được folder cho trọn vẹn, một khung hiện dưới dòng quét với **Reason:** và, với lỗi hệ thống thật, nguyên văn lỗi gốc để bạn bôi đen và copy. **Continue** vẫn bấm được. Xem [Khi quét không xong](#khi-quét-không-xong).

Nếu Aurox không xác định được kiểu workspace, bạn tự chọn ở **Workspace type**: **Multi-repo: a folder of repositories** hoặc **Single repo: this folder is the repository**.

Với folder trống, bạn phải mô tả repo cho chat, hoặc nhờ chat ở bước sau thêm clone URL.

#### Khi quét không xong

Folder trống mới tạo không phải là lỗi: dòng quét chỉ ghi "Found 0 Git repositories under the root." và không có cảnh báo. Khung cảnh báo chỉ hiện khi Aurox không làm trọn việc:

- **Quét hỏng.** Dòng quét ghi "Scan failed." và một khung đỏ ghi "Aurox could not scan this folder for repositories." **Reason:** cho biết vì sao, ví dụ macOS chặn quyền (cấp quyền cho Aurox ở **System Settings → Privacy & Security → Files and Folders**, rồi **Rescan**), folder đã bị dời hoặc đổi tên, hoặc ổ đĩa không phản hồi. Lỗi gốc nằm ngay bên dưới.
- **Quét dở.** Một khung vàng ghi "The scan could not look into every folder. Some repositories may be missing." **Reason:** nêu tên các folder không đọc được (tối đa năm, rồi "and N more"), hoặc cho biết quét quá giới hạn thời gian, hoặc có folder sâu hơn giới hạn. Các repo đã tìm thấy vẫn được giữ. Bấm **Rescan** (quét lại sẽ đi sâu hơn lần đầu) hoặc thêm phần thiếu ở **Repositories**.
- **Hơn 20 repo.** Quét dừng ở 20 và dòng quét ghi "Stopped after 20 Git repositories." Khung ghi "This folder has more than 20 repositories." và chỉ hiện vài repo đầu kèm "+N more". Bấm **Choose another folder…** để chọn folder khác (Aurox gỡ workspace này, chưa ghi gì, rồi mở hộp thêm với folder bạn chọn; đóng hộp chọn thì không có gì đổi), hoặc **Keep this folder** để tiếp tục với 20 repo đầu rồi thêm/bớt ở bước sau. Khung sẽ ẩn, kể cả sau khi restart.

**Continue** không bao giờ bị các khung này khóa. Nếu quét hỏng và chưa có repo nào, Continue vẫn báo cần ít nhất một repo.

### Repositories (multi-repo) và Repository (single repo)

Xem [Repositories](02-repositories.md). Với single repo, bước này hiện repo, branch, remote và phần **Language**.

### Workspace Git (chỉ multi-repo)

- Nếu folder gốc **chưa** là repo Git, Apply chạy `git init` ở đó (chỉ local, không có remote) và tạo `.gitignore` chứa một khối của Aurox. Bạn thấy bản xem trước và lời nhắc backup vì chưa có remote. Không có công tắc để tắt.
- Nếu folder gốc đã là repo Git, Aurox kiểm tra repo con nào đã bị ignore và thêm phần còn lại vào khối của mình. Dòng của bạn không bị đụng tới.

### Local files (chỉ single repo)

Aurox giữ `.workspace/` và `.personal-docs/` ngoài Git của team bằng cách ghi chúng vào một file exclude chỉ có trên máy bạn. `.gitignore` của repo không bị sửa.

### Knowledge, Skills & subagents, Rules, Work Source, Agent Instructions

Mỗi bước có trang riêng: [Knowledge](04-docs.md), [Skills & subagents](11-skills-and-subagents.md) (chỉ nhiều repo), [Rules](03-rules.md), [Work Source](05-work-source.md), [Agent Instructions](06-agent-instructions.md).

### Review & Apply

**Review** liệt kê mỗi bước một dòng, kèm nút **Change** để nhảy về bước đó. Mục **What Apply does** cho thấy từng việc sẽ làm: **Clone**, **Run**, **Create**, **Modify**, **Unchanged**. Một số dòng có **Preview**.

Bấm **Apply**. Mỗi dòng hiện **Waiting**, **Running**, **Done** hoặc **Failed**. Khi clone, bạn thấy tiến độ.

- Với workspace nhiều repo, skill và subagent mỗi nhóm một dòng (ví dụ "Link 7 skills from …"); xem [Skills & subagents](11-skills-and-subagents.md).
- **Run in background:** bạn làm việc khác. Tab hiện **Applying…** và có thông báo khi xong.
- Nếu một dòng lỗi, bạn có thể **Retry**, **Open terminal at root** (ví dụ để đăng nhập Git) hoặc **Skip**. Dòng đã xong không chạy lại.
- Khi xong hết, bấm **Done**. Tab mất nhãn và workspace sẵn sàng.

Aurox không bao giờ commit hay push.

## Rời đi rồi quay lại

- **Finish later** (hoặc Esc) tạm dừng setup. Chưa ghi gì, câu trả lời được giữ, tab hiện **Setup** và Overview có banner **Finish setup**.
- Chuyển sang tab hoặc workspace khác cũng làm như vậy.
- **Cancel setup** hỏi "Cancel setup?". **Discard answers** bỏ câu trả lời; **Keep setting up** quay lại. Folder chưa bị ghi gì nên không có gì để hoàn tác.

## Apply ghi gì

| Ở đâu               | Nội dung                                                                  |
| ------------------- | ------------------------------------------------------------------------- |
| `.workspace/`       | `instructions.md` (cài đặt và chỉ dẫn cho agent) và `rules/`              |
| `.personal-docs/`   | chỗ để story, plan và ghi chú của bạn (có `stories/`)                     |
| `AGENTS.md`         | một khối Aurox ngắn ở đầu file ([chi tiết](06-agent-instructions.md))     |
| `.gitignore`        | chỉ multi-repo: một khối Aurox                                            |
| `.claude/`          | chỉ multi-repo: bản chép và liên kết `<prefix>-<tên>` của skill, subagent |
| `.git/info/exclude` | chỉ single repo: ẩn `.workspace/` và `.personal-docs/` trên máy           |
| Folder clone        | repo và team knowledge bạn đã chọn clone                                  |

Apply lần hai không tạo thêm bản trùng. Aurox không sửa file nào trong repo con. Ngoại lệ duy nhất là khối Aurox trong `AGENTS.md` của single repo, vì repo đó chính là workspace.

## Vấn đề thường gặp

- **"Add at least one repository…"** Folder trống và chưa có gì trong kế hoạch. Mô tả workspace cho setup chat, hoặc nhờ chat ở **Repositories** thêm repo cần clone.
- **"<agent> is signed out."** Đăng nhập, hoặc chọn AI khác.
- **Một dòng lỗi lúc Apply.** Đọc thông báo trên dòng, sửa (ví dụ đăng nhập Git bằng **Open terminal at root**), rồi **Retry**.
- **Banner "Needs attention".** Apply chạy nền có dòng lỗi. Bấm vào để tới đúng dòng đó.
- **"Setup is applying; wait for it to finish…"** Bạn bấm hủy khi Apply đang chạy.
- **"Applying setup on SSH hosts is not supported yet."** Apply chưa chạy được với workspace trên host SSH. Với remote host quá cũ, hãy cập nhật Aurox ở đó.

Sau khi setup xong, menu **Project Setup** mở trang cài đặt: xem [Trang cài đặt và cập nhật](07-settings-and-update.md).
