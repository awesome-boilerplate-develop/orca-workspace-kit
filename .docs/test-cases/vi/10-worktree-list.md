# Test case: Danh sách worktree

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Mở `one-repo/` và `multi-repo/` thành hai tab workspace; đã setup hay chưa đều được, danh sách không phụ thuộc setup. Vài case cần thêm một worktree: tạo bằng **New workspace** trên header **Projects** (Aurox đặt nó ngoài thư mục workspace). Spec chốt 2026-12-08.

## Mục lục

TC-WTL-01 Vị trí dưới menu Workflow · TC-WTL-02 Workspace một repo · TC-WTL-03 Workspace nhiều repo · TC-WTL-04 Đổi tab · TC-WTL-05 Không có tab thì không có danh sách · TC-WTL-06 Worktree ngoài root · TC-WTL-07 Chip child · TC-WTL-08 Mở worktree · TC-WTL-09 Tạo worktree · TC-WTL-10 Menu chuột phải · TC-WTL-11 Menu tùy chọn không có bộ lọc project · TC-WTL-12 Bộ lọc project đã lưu vẫn giữ · TC-WTL-13 Tùy chọn áp dụng cả app · TC-WTL-14 Collapse all projects · TC-WTL-15 Reveal current · TC-WTL-16 Cmd+1 tới Cmd+9 · TC-WTL-17 Menu giữ chiều cao · TC-WTL-18 Workspace lồng nhau · TC-WTL-19 Header không có Add project · TC-WTL-20 Những chỗ vẫn tính cả máy

---

### TC-WTL-01 Vị trí dưới menu Workflow

**Chuẩn bị:** mở `one-repo/` thành tab.
**Các bước:** Nhìn thanh trái.
**Kết quả mong đợi:** thứ tự là **Search**, **Bots**, **Workflow** (**Overview**, **Project Docs**, **Project Setup**), rồi header **Projects** và các thẻ worktree. Header không có chuông Activity.

### TC-WTL-02 Workspace một repo

**Chuẩn bị:** TC-WTL-01, có thêm một worktree.
**Các bước:** Đọc danh sách.
**Kết quả mong đợi:** một nhóm, mang tên repo. Checkout chính có nhãn **primary**; worktree thêm nằm dưới nó. Không có worktree nào của `multi-repo/` hay repo khác.

### TC-WTL-03 Workspace nhiều repo

**Chuẩn bị:** mở `multi-repo/` thành tab, **Group by** đặt **Project**.
**Các bước:** Đọc danh sách.
**Kết quả mong đợi:** một nhóm cho root và một nhóm cho mỗi repo con (`api`, `sso`, `admin-web`, `mobile`, `multi-repo-docs`), mỗi nhóm có checkout **primary**. Repo của `one-repo/` không có trong danh sách.

### TC-WTL-04 Đổi tab

**Chuẩn bị:** TC-WTL-02 và TC-WTL-03, mở cả hai tab.
**Các bước:** Đổi từ `one-repo` sang `multi-repo`, rồi đổi lại.
**Kết quả mong đợi:** mỗi lần đổi, danh sách đổi theo và chỉ hiện worktree của tab đang mở.

### TC-WTL-05 Không có tab thì không có danh sách

**Chuẩn bị:** đóng hết tab workspace.
**Các bước:** Nhìn thanh trái.
**Kết quả mong đợi:** không có menu **Workflow**, không có danh sách **Projects**.

### TC-WTL-06 Worktree ngoài root

**Chuẩn bị:** `one-repo/` có một worktree thêm tạo bằng **New workspace**.
**Các bước:** Chuột phải vào thẻ của worktree thêm và copy đường dẫn. So với thư mục workspace.
**Kết quả mong đợi:** đường dẫn nằm ngoài `one-repo/`, nhưng thẻ vẫn hiện trong workspace này.
**Ghi chú:** danh sách xét theo repo, không theo thư mục.

### TC-WTL-07 Chip child

**Chuẩn bị:** `one-repo/` có một worktree có worktree con (agent hay worker đã tạo từ nó).
**Các bước:** Tìm chip **1 child** trên thẻ cha và bấm hai lần.
**Kết quả mong đợi:** thẻ con gập vào dưới thẻ cha, rồi mở ra lại.

### TC-WTL-08 Mở worktree

**Chuẩn bị:** TC-WTL-02.
**Các bước:** Bấm thẻ của worktree thêm.
**Kết quả mong đợi:** worktree đó mở ra (terminal và Explorer trỏ vào nó) và thẻ được tô nổi. Tab workspace giữ nguyên.

### TC-WTL-09 Tạo worktree

**Chuẩn bị:** mở `multi-repo/`.
**Các bước:** Bấm **New workspace** (**+**) trên header **Projects** và tạo worktree trên `api`.
**Kết quả mong đợi:** worktree mới hiện dưới `api` trong danh sách này. Không có tab workspace mới.

### TC-WTL-10 Menu chuột phải

**Chuẩn bị:** TC-WTL-02.
**Các bước:** Chuột phải vào một thẻ.
**Kết quả mong đợi:** menu worktree của Orca mở ra (mở trong Finder, copy đường dẫn, xóa và các mục khác), mỗi mục tác động đúng worktree đó.

### TC-WTL-11 Menu tùy chọn không có bộ lọc project

**Chuẩn bị:** mở `multi-repo/`; app có ít nhất hai repo.
**Các bước:** Bấm **Workspace options** trên header **Projects**.
**Kết quả mong đợi:** **Group by** (**None**, **Status**, **PR**, **Project**), **Sort by**, **Project order**, **Card style**, **Card layout**, **Show properties**, và **Filters** (**Hide sleeping**, **Hide default branch**, **Hide automation-created**, **Hide CLI-created**, **Hide detached HEAD**). Không có bộ lọc project hay repo.

### TC-WTL-12 Bộ lọc project đã lưu vẫn giữ

**Chuẩn bị:** một profile đã lưu bộ lọc project từ trước bản này (ví dụ chỉ chọn `sso`).
**Các bước:** Mở `one-repo/`. Rồi mở **Workspace options**.
**Kết quả mong đợi:** worktree của `one-repo` vẫn hiện dù bộ lọc đã lưu là `sso`. Nút tùy chọn không báo có bộ lọc project.
**Ghi chú:** bộ lọc đã lưu bị bỏ qua khi đang mở tab workspace, không bị xóa.

### TC-WTL-13 Tùy chọn áp dụng cả app

**Chuẩn bị:** TC-WTL-04.
**Các bước:** Ở `one-repo`, đặt **Group by** là **Status** và bật **Hide sleeping**. Đổi sang `multi-repo`.
**Kết quả mong đợi:** `multi-repo` cũng dùng **Status** và **Hide sleeping**.

### TC-WTL-14 Collapse all projects

**Chuẩn bị:** TC-WTL-03.
**Các bước:** Bấm mũi tên cạnh **Projects** (**Collapse all projects**), rồi bấm lại (**Expand all projects**).
**Kết quả mong đợi:** mọi nhóm của workspace này gập lại, rồi mở ra. Nhóm của tab kia không bị ảnh hưởng.

### TC-WTL-15 Reveal current

**Chuẩn bị:** `multi-repo/` có đủ worktree để danh sách phải cuộn; mở một worktree ở gần cuối, rồi cuộn danh sách lên đầu.
**Các bước:** Bấm **Reveal current** ở chân thanh trái.
**Kết quả mong đợi:** nút bấm được. Danh sách cuộn tới worktree đang mở và tô nổi nó.

### TC-WTL-16 Cmd+1 tới Cmd+9

**Chuẩn bị:** TC-WTL-03.
**Các bước:** Bấm `Cmd+3`. Đổi sang `one-repo` và bấm `Cmd+1`.
**Kết quả mong đợi:** `Cmd+3` mở thẻ thứ ba theo thứ tự trong `multi-repo`. `Cmd+1` mở thẻ đầu tiên của `one-repo`. Không bao giờ đếm worktree của workspace khác.

### TC-WTL-17 Menu giữ chiều cao

**Chuẩn bị:** TC-WTL-15.
**Các bước:** Cuộn danh sách lên xuống.
**Kết quả mong đợi:** menu **Workflow** đứng yên; chỉ danh sách cuộn. Khi đang hiện **Bots**, danh sách không bao giờ đè lên **Bots**.

### TC-WTL-18 Workspace lồng nhau

**Chuẩn bị:** mở `multi-repo/` và `multi-repo/api`, mỗi cái thành một tab workspace riêng.
**Các bước:** Xem danh sách ở từng tab.
**Kết quả mong đợi:** `api` và các worktree của nó chỉ hiện ở tab `api`. Tab `multi-repo` hiện root và các repo con còn lại.

### TC-WTL-19 Header không có Add project

**Chuẩn bị:** mở `one-repo/`.
**Các bước:**

1. Xem các nút bên phải header **Projects**.
2. Bấm **+** (**Add workspace**) sau tab workspace cuối cùng, rồi hủy hộp chọn.
   **Kết quả mong đợi:**
3. Không có nút **Add project** (thư mục có dấu +). **New workspace** (**+**) vẫn còn.
4. Hộp chọn folder mở ra; đây là cách đưa một thư mục mới vào app. Hủy thì không có gì thay đổi.
   **Ghi chú:** Aurox ẩn nút **Add project** của Orca ở đây vì repo thêm bằng nút đó không có tab workspace và không hiện ở danh sách nào.

### TC-WTL-20 Những chỗ vẫn tính cả máy

**Chuẩn bị:** TC-WTL-04.
**Các bước:** Mở **Workspace board** ở chân thanh trái. Rồi bấm `Cmd+J`.
**Kết quả mong đợi:** cả hai vẫn hiện worktree của mọi repo trên máy, không chỉ của tab đang mở. **Hidden projects** (nếu có project ẩn) cũng liệt kê tất cả.
**Ghi chú:** giới hạn đã biết, giữ như Orca.
