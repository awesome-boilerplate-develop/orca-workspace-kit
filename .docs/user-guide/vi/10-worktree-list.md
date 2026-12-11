# Danh sách worktree

## Dùng để làm gì

Dưới menu **Workflow** ở thanh trái là mục **Worktrees**, liệt kê các worktree của workspace đang mở: checkout chính và mọi worktree bạn hay agent tạo thêm. Dùng nó để xem workspace này đang chạy gì và chuyển qua lại giữa các branch mà không rời tab.

- Một workspace hiện như **một project**, giống cách Orca hiện một thư mục bạn đã thêm. Workspace một repo thì đó là repo. Workspace nhiều repo thì đó là thư mục root của workspace.
- Repo con của workspace nhiều repo **không** có thẻ riêng. Worktree của repo con chỉ hiện khi agent hay worker tạo nó từ một thẻ đang hiện, và nó nằm dưới thẻ đó.
- Đổi sang tab workspace khác thì danh sách đổi theo.
- Thẻ dùng như Orca: bấm để mở, trạng thái agent, menu chuột phải, kéo thả.

Không mở tab workspace nào thì không có menu **Workflow**, cũng không có danh sách.

## Bạn sẽ thấy gì

1. Mở một tab workspace. Dưới **Overview**, **Personal docs** và **Project Setup** là header **Worktrees · N** (N là số thẻ), rồi tới các thẻ.
2. Checkout chính đứng đầu, có dấu nhà (⌂). Các worktree khác theo sau. Không có tiêu đề nhóm và không có header **Projects**.
3. Mỗi thẻ có:
   - avatar, tên branch (hoặc tên thư mục với checkout chính) và thời gian hoạt động gần nhất
   - một dòng như **2 agents** kèm mũi tên nhỏ. Bấm để mở danh sách agent trong worktree đó, kèm trạng thái. Bấm một agent để mở tab của nó.
   - chip **1 child** (hoặc **N child**) khi agent hay worker đã tạo worktree từ worktree này; bấm để gập hoặc mở chúng
4. Worktree nằm ngoài thư mục workspace vẫn hiện, vì danh sách xét theo repo chứ không theo thư mục. Worktree do Aurox tạo thường nằm ở thư mục khác, nên điều này là bình thường.
5. Menu **Workflow** giữ nguyên chiều cao. Danh sách cuộn riêng bên dưới.

## Mở và quản lý worktree

1. Bấm vào thẻ để mở worktree đó.
2. Chuột phải vào thẻ để mở menu (ví dụ mở trong Finder, copy đường dẫn, xóa).
3. Bấm **New worktree** (**+**) trên header **Worktrees** để tạo worktree cho repo root của workspace. Nút này không thêm tab workspace. Ở workspace nhiều repo, worktree mới là của repo root, không phải của repo con.
4. Bấm mũi tên bên trái **Worktrees** để gập danh sách, bấm lần nữa để mở lại. Vị trí cuộn được giữ nguyên.

## Tìm worktree đang làm

- **Reveal current** (biểu tượng hồng tâm ở chân thanh trái) cuộn danh sách tới worktree bạn đang làm và tô nổi nó. Nếu danh sách đang gập, nó mở ra.
- `Cmd+1` tới `Cmd+9` mở chín worktree đầu tiên theo đúng thứ tự trong danh sách, chỉ đếm trong workspace này.

## Mẹo và giới hạn

- Danh sách không nhóm và không có nút tùy chọn. **Group by**, **Sort by**, **Card style**, **Filters** và bộ lọc project không hiện ở đây. Lựa chọn bạn đã lưu không bị xóa, vẫn dùng cho các màn khác của Orca.
- Danh sách luôn dùng kiểu thẻ mới của Orca. Cài đặt **Card style** bị ẩn vì ở đây nó không có tác dụng.
- Thanh trái không có nút **Add project**, không có thông báo về thẻ, và không có mục **Hidden projects** hay **Moved projects** dưới danh sách. Muốn thêm repo vào workspace, dùng **Project Setup → Repositories**. Muốn thêm workspace mới, dùng **+** trên hàng tab.
- **Workspace board** (chân thanh trái), `Cmd+J` và tìm kiếm vẫn tính mọi repo trên máy, như Orca.
- Workspace remote (SSH) và Orca server ghép đôi chưa được chạy thử.

## Lỗi thường gặp

**Repo con của workspace nhiều repo không có thẻ.** Đúng thiết kế. Chỉ root được liệt kê. Worktree của repo con chỉ hiện dưới dạng con của một thẻ root.

**Có worktree không nằm trong thư mục workspace.** Đúng như thiết kế: nó thuộc repo root của workspace này, dù file nằm ở chỗ khác.

**Danh sách trống hoặc ít thẻ hơn bạn nghĩ.** Danh sách chỉ có worktree của repo root. Kiểm tra root của workspace đúng là repo bạn mong đợi trong **Project Setup → Repositories**. Nếu thư mục workspace được mở qua symbolic link, hãy mở từ thư mục thật.

**Một repo hiện ở workspace khác chứ không ở workspace này.** Repo thuộc về thư mục workspace sâu nhất chứa nó. Nếu bạn setup cả một thư mục và một thư mục con của nó thành workspace, repo chỉ hiện ở workspace của thư mục con.

**Tôi không đổi được cách nhóm hay thứ tự.** Danh sách chỉ có một project nên không có gì để nhóm. Menu tùy chọn không thuộc danh sách này.
