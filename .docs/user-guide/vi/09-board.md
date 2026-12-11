# Board

## Dùng để làm gì

**Board** là một tab trong workspace, liệt kê các work item (story, bug, task) của board bạn đã nối ở [Work Source](05-work-source.md). Dùng nó để xem team đang làm gì mà không rời Aurox.

- Tab này **chỉ đọc**. Bạn không tạo hay sửa work item ở đây.
- Mỗi workspace có Board riêng. Đổi workspace là đổi board.
- Một danh sách chung cho Azure DevOps, Jira, GitHub, GitLab và Linear.

> Tab Board có trong bản build tiếp theo. Trước đó, **Open Tasks** vẫn mở trang Tasks chung.

## Mở tab

1. Ở menu **Workflow**, chọn **Board**. Mục này nằm giữa **Overview** và **Personal docs**.
2. Một tab tên **Board** mở trong workspace. Chọn **Board** lần nữa thì quay lại đúng tab đó.

Bạn cũng mở được bằng **Open Tasks** ở **Project Setup → Work Source**, hoặc từ dòng **Board** ở **Overview**.

Nếu workspace chưa nối board (bạn chọn **Skip · connect later**), mục **Board** không hiện. Nối board ở **Project Setup → Work Source** thì mục này xuất hiện.

## Bạn thấy gì

Dòng đầu cho biết danh sách lấy từ đâu, ví dụ "GitHub · @account · Owk multi-repo · read only". **Change board** ở cùng dòng mở **Work Source** trong Project Setup.

Bên dưới là các bộ lọc, rồi đến danh sách. Workspace đọc một board nên không có chip scope. Nếu bộ lọc không ra gì, bạn thấy "Try All states, or clear the search."

### Bộ lọc

- **Open / Done / All**: mặc định chọn **Open**.
- **Mine** (icon người): chỉ các mục giao cho tài khoản bạn đã nối. Tooltip ghi "Assigned to me".
- **Search**: tìm theo tiêu đề, số và repository. Bấm `/` để nhảy vào ô tìm.

### Group

- **Status** (mặc định): mỗi cột của board là một nhóm, như In Progress, Todo, Done. Nhóm **Done** được thu gọn.
- **Feature**: mỗi mục cha là một nhóm. Hỗ trợ GitHub sub-issue, Azure Feature → User Story, Jira Epic, Linear parent issue, GitLab epic hoặc parent. Mục con thụt vào dưới mục cha. Mục không có cha vào nhóm **No feature**.
- Lựa chọn thứ ba tùy provider: **Repository** (GitHub, GitLab), **Area path** hoặc **Team** (Azure DevOps), **Project** (Jira), **Team** (Linear).

### Mỗi dòng

ID, Title, **Status**, Repository, Assignee và Updated, kèm nút **Open** mở mục đó trên website của provider. Tiêu đề có thể kèm nhãn như story, bug, task và feature cha. Dòng feature hiện tiến độ, ví dụ "2/4 done". **Status** hiện cột của board kèm chấm màu. Với nguồn không có cột board (issue GitLab) thì hiện **Open** hoặc **Closed**.

Khi khung vừa phải, Updated ẩn trước nên vẫn thấy Assignee. Cửa sổ hẹp chỉ giữ ID, Title, **Status** và **Open**.

## Các bước

1. Mở **Board** từ menu **Workflow**. Bạn thấy các dòng xương khi đang tải, rồi đến danh sách.
2. Chọn **Done** để xem việc đã xong, hoặc **All** để xem hết.
3. Chọn **Group → Feature** để xem từng tính năng tiến tới đâu. Mỗi feature hiện "n/m done".
4. Gõ vào **Search**, hoặc bấm `/` trước. Danh sách thu hẹp khi bạn gõ.
5. Bấm ↑ và ↓ để chọn dòng, Enter để mở mục đó trên provider.
6. Bấm **Refresh** để đọc lại board.

## Mẹo và giới hạn

- 50 mục đầu của board được tải. Bấm **Load more** để xem tiếp.
- Chưa có nút **Start** hay **Analyze & Plan**. Biến story thành kế hoạch sẽ có ở phase sau.
- Kéo thả thẻ, Kanban, "My work" và cache offline sẽ có sau.
- Trang Tasks chung của Orca vẫn nằm trong command palette, không gắn với workspace nào.

## Lỗi thường gặp

- **Tab báo "Choose a GitHub Project in Project Setup".** Workspace đã lưu từ trước chỉ với một repo. Workspace GitHub giờ đọc một GitHub Project. Bấm **Choose a project**, chọn một Project rồi apply.
- **Tab ghi "This workspace was saved with N boards; showing the first."** Workspace cũ từng có nhiều board. Tab đọc board đầu. Bấm **Open Project Setup** và chọn board giữ lại ở **Work Source**.
- **Danh sách tải lỗi.** Aurox giữ danh sách lần trước, ghi thời điểm cập nhật và hiện **Retry**. Một thanh báo ghi "<nguồn> could not read this board."
- **Sign-in expired.** Bấm **Reconnect**. Nó mở **Work Source** trong Project Setup.
- **"Connect board".** Board bị Disconnect khi tab đang mở. Bấm **Connect board** để nối lại.
- **Menu không có Board.** Workspace chưa nối board, hoặc chưa Apply.
