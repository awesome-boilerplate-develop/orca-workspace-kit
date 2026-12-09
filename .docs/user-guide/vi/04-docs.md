# Knowledge

## Dùng để làm gì

Bước **Knowledge** cho agent biết tài liệu nằm ở đâu:

- **Personal docs**: luôn bật. Story, analysis, plan, NOW.md và evidence, lưu trên máy bạn trong `.personal-docs/`, ngoài Git của team.
- **Team knowledge**: tùy chọn. Kiến thức chung của team (spec, quyết định, glossary). Agent chỉ **đọc**. Aurox không sửa và không đổi branch của chúng.

## Khi nào dùng

Đặt Team knowledge khi team bạn giữ spec, quyết định hoặc hướng dẫn trong một repo hay một folder mà agent nên đọc.

Đầu bước có dòng "Where agents read your team’s knowledge. Rules come next, and Claude can read this knowledge to suggest rules from it." (kèm tên agent của bạn). **Knowledge** đứng trước **Rules**. Ở bước tiếp theo, agent có thể đọc team knowledge để gợi ý rule từ đó (xem [Rules](03-rules.md)). Personal docs không bao giờ được đưa cho agent.

## Bạn thấy gì

Dưới **Team knowledge** (thẻ **Optional**) có một khối và một dòng tóm tắt: "No team knowledge: agents read only personal docs." hoặc "Team knowledge: whole workspace + 2 repositories. Read-only; Aurox never changes or checks them out."

**Không có công tắc và không có ô bắt buộc.** Điền bất kỳ ô nào là có team knowledge. Để trống hết là không có (trong danh sách bước, **Knowledge** hiện **1/2**: Personal docs đã setup, Team knowledge chưa).

Workspace multi-repo có hai phần:

- **Whole workspace (optional)**: docs chung cho mọi repo.
- **Repo knowledge (optional)**: danh sách repo có ô tick. Agent chỉ đọc các docs này khi làm việc trong repo đó, cộng thêm docs chung. Repo đang chứa docs chung không xuất hiện lại trong danh sách.

Workspace single repo chỉ có form whole workspace.

## Một form, hai cách trỏ tới docs

Mọi chỗ nhập dùng cùng một form với lựa chọn: **Repository URL** hoặc **Local folder**.

### Repository URL

1. Chọn **Repository URL**.
2. Gõ hoặc dán **Repository URL**.
3. Có thể điền **Branch (optional)** và **Folder inside the repository (optional)**.

Aurox sẽ báo:

- **Already in this workspace: <repo>. Nothing to clone.** URL khớp với repo bạn đã có. Aurox dùng luôn repo đó.
- **Cloned on Apply into the folder below…** Repo mới. Dùng **Clone into** để chọn tên folder (mặc định là tên repo). Với multi-repo, Aurox thêm nó vào danh sách repo và khối trong `.gitignore`. Với single repo, folder được ghi vào file exclude local nên Git của bạn không thấy.
- **<repo> is on <branch>. Aurox does not switch branches; agents read what is checked out.** Branch bạn gõ khác branch đang checkout. Aurox không tự checkout.
- **Aurox does not check out this branch; agents read what is checked out.** Hiện khi chưa biết branch hiện tại.

Với single repo, dán URL của chính repo đó nghĩa là docs nằm trong repo ("Already in this workspace: this repository.").

### Dán link trang branch

Copy link từ trình duyệt khi bạn đang xem một branch hoặc một folder (ví dụ `https://github.com/your-org/team-docs/tree/team/booking/teams/booking`) rồi dán vào **Repository URL**.

- **Repository URL** thành địa chỉ repo, **Branch (optional)** thành `team/booking` và **Folder inside the repository (optional)** thành `teams/booking`.
- Branch có dấu `/` được tách dựa trên tên branch thật của repo, lấy từ bản local hoặc từ server.
- Nếu bạn **gõ tay** một link, Aurox giữ nguyên chữ cho tới khi bạn rời ô, rồi mới tách.

### Local folder

1. Chọn **Local folder**.
2. Gõ đường dẫn vào **Knowledge folder**, hoặc bấm **Choose folder…** để chọn.
3. Folder nằm trong workspace được lưu dạng tương đối.
4. Folder nằm ngoài workspace được lưu dạng đường dẫn tuyệt đối và hiện: "This folder is outside the workspace. Agents may need permission to read it."

Với remote host, **Choose folder…** mở hộp chọn folder của host đó.

## Đổi qua lại giữa Repository URL và Local folder

Khi đổi, những gì bạn đã gõ ở lựa chọn kia vẫn được giữ. Đổi lại là chữ của bạn còn nguyên. Chỉ lựa chọn đang chọn mới được lưu.

## Repo knowledge

1. Tick một repo. Form của repo đó mở ngay bên dưới.
2. Điền như hướng dẫn ở trên.
3. Bỏ tick để xóa docs của repo. (Tick lại ngay sẽ ra form trống.)

Mỗi repo đã tick sẽ có "· repo knowledge:" ở dòng của nó trong `instructions.md`.

## Mẹo và giới hạn

- Aurox đã đổi tên: **Docs** giờ là **Knowledge**, Team docs là **Team knowledge**, còn docs riêng của một repo là **Repo knowledge**. **Personal docs** giữ nguyên tên. Không có gì khác đổi: workspace đã setup vẫn chạy, và dòng "Team docs:" cũ trong `instructions.md` được viết lại thành "Team knowledge:" ở lần lưu kế tiếp.
- Ở giai đoạn này, Team knowledge chỉ đọc.
- Nếu bạn mở workspace đã lưu từ trước khi có form này, nó hiện như docs "whole workspace" và không bị ghi lại trừ khi bạn sửa.
- Apply ghi folder docs sắp clone vào luật ignore trước, rồi mới clone.
- Repo docs chỉ được clone lúc Apply, nên trong lúc setup agent bước Rules chỉ link tới được, chưa đọc được. Folder trên máy thì đọc được ngay.
- Đã có rule mà bỏ một nguồn ở đây thì các doc link trỏ vào nguồn đó bị đánh dấu ở **Rules**; Apply chờ tới khi bạn sửa xong.

## Vấn đề thường gặp

- **Cảnh báo khác branch.** Chỉ là cảnh báo. Nếu cần branch đó, bạn tự checkout.
- **Cảnh báo nằm ngoài workspace.** Hãy chắc là agent được phép đọc folder đó.
- **Ô báo lỗi.** Thông báo nằm ngay dưới ô: sửa rồi bấm **Continue** lại.
