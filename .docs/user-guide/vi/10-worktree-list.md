# Danh sách worktree

## Dùng để làm gì

Dưới menu **Workflow** ở thanh trái là mục **Projects**, liệt kê các worktree của workspace đang mở: checkout chính của từng repo và mọi worktree bạn hay agent tạo thêm. Dùng nó để xem workspace này đang chạy gì và chuyển qua lại giữa các branch mà không rời tab.

- Danh sách **chỉ có workspace này**. Workspace một repo thì hiện repo đó. Workspace nhiều repo thì hiện root và từng repo con thuộc về nó.
- Đổi sang tab workspace khác thì danh sách đổi theo.
- Mọi thứ khác giữ như Orca: thẻ, tùy chọn, menu chuột phải, kéo thả và tạo worktree.

Không mở tab workspace nào thì không có menu **Workflow**, cũng không có danh sách.

## Bạn sẽ thấy gì

1. Mở một tab workspace. Dưới **Overview**, **Project Docs** và **Project Setup** là header **Projects**, rồi tới các thẻ.
2. Mỗi repo có một tiêu đề nhóm mang tên repo. Bên dưới là một thẻ cho mỗi worktree:
   - tên branch, checkout chính có nhãn **primary**
   - các agent đang chạy trong worktree đó, kèm trạng thái
   - chip **1 child** (hoặc **N child**) khi agent hay worker đã tạo worktree từ worktree này; bấm để gập hoặc mở chúng
3. Worktree nằm ngoài thư mục workspace vẫn hiện, vì danh sách xét theo repo chứ không theo thư mục. Worktree do Aurox tạo thường nằm ở thư mục khác, nên điều này là bình thường.
4. Menu **Workflow** giữ nguyên chiều cao. Danh sách cuộn riêng bên dưới.

## Mở và quản lý worktree

1. Bấm vào thẻ để mở worktree đó.
2. Chuột phải vào thẻ để mở menu (ví dụ mở trong Finder, copy đường dẫn, xóa).
3. Kéo thẻ hoặc nhóm project để đổi thứ tự.
4. Bấm **New workspace** (**+**) trên header **Projects** để tạo worktree mới. Ở header này, "workspace" là cách Orca gọi một thẻ worktree; nút này không thêm tab workspace.
5. Khi có nhiều nhóm, mũi tên cạnh **Projects** gập hoặc mở tất cả (**Collapse all projects** / **Expand all projects**).

## Tùy chọn

Nút tùy chọn trên header **Projects** (**Workspace options**) có:

- **Group by**: **None**, **Status**, **PR** hoặc **Project**.
- **Sort by**, **Project order**, **Card style**, **Card layout**, **Show properties**.
- **Filters**: **Hide sleeping**, **Hide default branch**, **Hide automation-created**, **Hide CLI-created**, **Hide detached HEAD**.

Ở đây không có bộ lọc project, vì workspace đã quyết định bạn thấy repo nào. Nếu trước đó bạn đã chọn bộ lọc project, Aurox vẫn giữ nhưng bỏ qua nó khi đang mở tab workspace.

Các tùy chọn này áp dụng cho cả app, không riêng một workspace. Đổi **Group by** ở một tab thì mọi tab đều đổi.

## Tìm worktree đang làm

- **Reveal current** (biểu tượng hồng tâm ở chân thanh trái) cuộn danh sách tới worktree bạn đang làm và tô nổi nó.
- `Cmd+1` tới `Cmd+9` mở chín worktree đầu tiên theo đúng thứ tự trong danh sách, chỉ đếm trong workspace này.

## Mẹo và giới hạn

- Danh sách chỉ chứa repo của workspace này. Muốn thêm repo vào workspace, dùng **Project Setup → Repositories**, hoặc thêm workspace mới bằng **+** trên hàng tab.
- Header **Projects** không có nút **Add project**. Nút này của Orca thêm repo mà không tạo tab workspace, nên repo nằm ngoài mọi thư mục workspace sẽ không hiện ở danh sách nào. Hãy thêm repo và workspace theo cách ở trên.
- **Workspace board** (chân thanh trái), `Cmd+J` và tìm kiếm vẫn tính mọi repo trên máy, như Orca.
- **Hidden projects** dưới danh sách hiện mọi project đã ẩn, không chỉ của workspace này.
- Workspace remote (SSH) và Orca server ghép đôi chưa được chạy thử.

## Lỗi thường gặp

**Thiếu một repo con của workspace nhiều repo.** Kiểm tra repo đó có trong **Project Setup → Repositories** không. Nếu thư mục workspace được mở qua symbolic link (ví dụ một thư mục tắt trỏ sang chỗ khác), repo con có thể không được nhận. Hãy mở workspace từ thư mục thật.

**Có worktree không nằm trong thư mục workspace.** Đúng như thiết kế: nó thuộc một repo của workspace này, dù file nằm ở chỗ khác.

**Danh sách trống hoặc ít thẻ hơn bạn nghĩ.** Mở **Workspace options** và tắt các **Filters** (**Hide sleeping**, **Hide default branch** và các mục khác). Chúng áp dụng cho mọi workspace.

**Một repo hiện ở workspace khác chứ không ở workspace này.** Repo thuộc về thư mục workspace sâu nhất chứa nó. Nếu bạn setup cả một thư mục và một thư mục con của nó thành workspace, repo chỉ hiện ở workspace của thư mục con.
