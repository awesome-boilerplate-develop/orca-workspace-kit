# Test case: Danh sách worktree

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Mở `one-repo/` và `multi-repo/` thành hai tab workspace; đã setup hay chưa đều được, danh sách không phụ thuộc setup. Vài case cần thêm một worktree: tạo bằng **New worktree** (**+**) trên header **Worktrees** (Aurox đặt nó ngoài thư mục workspace). Spec chốt 2026-12-08, sửa 2026-12-09: một workspace hiện như một project của Orca.

## Mục lục

TC-WTL-01 Vị trí và header · TC-WTL-02 Workspace một repo · TC-WTL-03 Workspace nhiều repo chỉ hiện root · TC-WTL-04 Đổi tab · TC-WTL-05 Không có tab thì không có danh sách · TC-WTL-06 Worktree ngoài root · TC-WTL-07 Chip child · TC-WTL-08 Worktree của repo con nằm dưới thẻ root · TC-WTL-09 Dòng agent · TC-WTL-10 Mở worktree · TC-WTL-11 Tạo worktree · TC-WTL-12 Menu chuột phải · TC-WTL-13 Gập và mở · TC-WTL-14 Không có header Projects, tùy chọn hay Add project · TC-WTL-15 Cài đặt đã lưu vẫn giữ · TC-WTL-16 Reveal current · TC-WTL-17 Cmd+1 tới Cmd+9 · TC-WTL-18 Menu giữ chiều cao · TC-WTL-19 Workspace lồng nhau · TC-WTL-20 Những chỗ vẫn tính cả máy

---

### TC-WTL-01 Vị trí và header

**Chuẩn bị:** mở `one-repo/` thành tab.
**Các bước:** Nhìn thanh trái.
**Kết quả mong đợi:** thứ tự là **Search**, **Bots**, **Workflow** (**Overview**, **Personal docs**, **Project Setup**), rồi header **Worktrees · N** và các thẻ. N bằng số thẻ. Header có mũi tên gập bên trái và **+** bên phải. Không có header **Projects** và không có chuông Activity.

### TC-WTL-02 Workspace một repo

**Chuẩn bị:** TC-WTL-01, có thêm một worktree.
**Các bước:** Đọc danh sách.
**Kết quả mong đợi:** thẻ checkout chính đứng đầu, có dấu nhà (⌂); worktree thêm theo sau. Không có tiêu đề nhóm và không có header **All**. Số trên header khớp số thẻ. Không có worktree nào của `multi-repo/`.

### TC-WTL-03 Workspace nhiều repo chỉ hiện root

**Chuẩn bị:** mở `multi-repo/` thành tab. Repo con là `api`, `sso`, `admin-web`, `mobile`, `multi-repo-docs`.
**Các bước:** Đọc danh sách.
**Kết quả mong đợi:** một thẻ cho checkout chính của root (như một project). Không có thẻ, nhóm hay tiêu đề nào cho repo con. `one-repo/` không có trong danh sách.
**Ghi chú:** trong Orca repo con cũng không phải project.

### TC-WTL-04 Đổi tab

**Chuẩn bị:** TC-WTL-02 và TC-WTL-03, mở cả hai tab.
**Các bước:** Đổi từ `one-repo` sang `multi-repo`, rồi quay lại.
**Kết quả mong đợi:** danh sách và số trên header đổi theo mỗi lần và chỉ có worktree của tab đang mở.

### TC-WTL-05 Không có tab thì không có danh sách

**Chuẩn bị:** đóng mọi tab workspace.
**Các bước:** Nhìn thanh trái.
**Kết quả mong đợi:** không có menu **Workflow**, không có header **Worktrees** hay danh sách.

### TC-WTL-06 Worktree ngoài root

**Chuẩn bị:** `one-repo/` có một worktree thêm tạo bằng **New worktree**.
**Các bước:** Chuột phải thẻ worktree thêm, copy đường dẫn. So với thư mục workspace.
**Kết quả mong đợi:** đường dẫn nằm ngoài `one-repo/`, nhưng thẻ vẫn hiện ở workspace này.
**Ghi chú:** danh sách xét theo repo, không theo thư mục.

### TC-WTL-07 Chip child

**Chuẩn bị:** `one-repo/` có một worktree với worktree con (agent hay worker tạo từ nó).
**Các bước:** Tìm chip **1 child** trên thẻ cha và bấm hai lần.
**Kết quả mong đợi:** thẻ con gập vào dưới thẻ cha rồi mở lại. Số trên header theo số thẻ đang hiện.

### TC-WTL-08 Worktree của repo con nằm dưới thẻ root

**Chuẩn bị:** `multi-repo/` có worktree của `api` do agent hay worker tạo từ một thẻ của repo root. Nếu không dựng được, ghi case này là chưa chạy.
**Các bước:** Nhìn thẻ root và mở chip **1 child** của nó.
**Kết quả mong đợi:** worktree của `api` chỉ hiện dưới thẻ root. Nếu không có thẻ cha trong các thẻ của root thì worktree `api` không được liệt kê.
**Ghi chú:** giới hạn đã biết của thiết kế: worktree của repo con không có danh sách riêng ở đây.

### TC-WTL-09 Dòng agent

**Chuẩn bị:** một agent đang chạy ở checkout chính của `one-repo/`.
**Các bước:** Nhìn thẻ, bấm dòng agent (ví dụ **1 agent**, hoặc **2 agents** khi có hai agent), rồi bấm một agent.
**Kết quả mong đợi:** dòng này mở danh sách agent kèm trạng thái; bấm một agent thì mở tab của nó. Bấm lại dòng thì danh sách đóng.

### TC-WTL-10 Mở worktree

**Chuẩn bị:** TC-WTL-02.
**Các bước:** Bấm thẻ của worktree thêm.
**Kết quả mong đợi:** worktree đó mở (terminal và Explorer trỏ vào nó), thẻ được tô nổi. Tab workspace không đổi.

### TC-WTL-11 Tạo worktree

**Chuẩn bị:** mở `multi-repo/`.
**Các bước:** Bấm **New worktree** (**+**) trên header **Worktrees**. Trong hộp tạo, xem repo nào được chọn. Tạo worktree.
**Kết quả mong đợi:** hộp tạo dành cho repo root của workspace. Worktree mới hiện trong danh sách và số trên header tăng một. Không có tab workspace mới. Rê chuột vào **+** thấy tooltip **New worktree**.

### TC-WTL-12 Menu chuột phải

**Chuẩn bị:** TC-WTL-02.
**Các bước:** Chuột phải vào một thẻ.
**Kết quả mong đợi:** menu worktree của Orca mở (mở trong Finder, copy đường dẫn, xóa và các mục khác), mỗi mục tác động đúng worktree đó.

### TC-WTL-13 Gập và mở

**Chuẩn bị:** TC-WTL-02 có đủ worktree để danh sách cuộn; cuộn xuống một chút.
**Các bước:** Bấm mũi tên bên trái **Worktrees** (tooltip **Collapse Worktrees**), rồi bấm lại (**Expand Worktrees**).
**Kết quả mong đợi:** các thẻ biến mất rồi hiện lại đúng vị trí cuộn cũ. Header và số vẫn hiện khi đang gập.

### TC-WTL-14 Không có header Projects, tùy chọn hay Add project

**Chuẩn bị:** mở `one-repo/`.
**Các bước:**

1. Nhìn header **Worktrees** và header của thanh trái.
2. Nhìn bên dưới danh sách.
3. Mở **Settings → Advanced → Experimental** (tìm tùy chọn về kiểu thẻ worktree mới).
4. Bấm **+** (**Add workspace**) sau tab workspace cuối, rồi hủy hộp chọn thư mục.

**Kết quả mong đợi:**

1. Header chỉ có mũi tên gập, tiêu đề, số thẻ và **+**. Không có nút tùy chọn (**Group by**, **Sort by**, **Filters**), không có header **Projects**, không có nút **Add project**.
2. Không có **Hidden projects**, **Moved projects** hay thông báo về thẻ.
3. Cài đặt kiểu thẻ worktree mới không hiện.
4. Hộp chọn thư mục mở; đây là cách đưa một thư mục mới vào. Hủy thì không có gì đổi.

### TC-WTL-15 Cài đặt đã lưu vẫn giữ

**Chuẩn bị:** profile có **Group by** là **Project**, **Sort by** khác mặc định và một bộ lọc project đã lưu (ví dụ chỉ `sso`).
**Các bước:** Mở `one-repo/` và đọc danh sách. Đóng tab, rồi nhìn app khi không có tab workspace (ví dụ **Workspace board**).
**Kết quả mong đợi:** danh sách của `one-repo` là một project không chia nhóm, bất kể cách nhóm đã lưu, và bỏ qua bộ lọc project đã lưu. Khi không có tab workspace, các màn của Orca vẫn dùng cách nhóm và bộ lọc đã lưu.
**Ghi chú:** không có gì bị xóa hay ghi đè.

### TC-WTL-16 Reveal current

**Chuẩn bị:** TC-WTL-13; mở một worktree gần cuối, cuộn danh sách lên đầu, rồi gập danh sách.
**Các bước:** Bấm **Reveal current** ở chân thanh trái.
**Kết quả mong đợi:** nút bật được. Danh sách mở ra, cuộn tới worktree đang mở và tô nổi nó.

### TC-WTL-17 Cmd+1 tới Cmd+9

**Chuẩn bị:** TC-WTL-04, mỗi workspace có ít nhất hai worktree.
**Các bước:** Nhấn `Cmd+2`. Đổi sang tab kia và nhấn `Cmd+1`.
**Kết quả mong đợi:** `Cmd+2` mở thẻ thứ hai như danh sách của tab đang mở. `Cmd+1` mở thẻ đầu của tab kia. Worktree của workspace khác và thẻ repo con không bao giờ được đếm.

### TC-WTL-18 Menu giữ chiều cao

**Chuẩn bị:** TC-WTL-13.
**Các bước:** Cuộn danh sách lên xuống.
**Kết quả mong đợi:** menu **Workflow** đứng yên; chỉ danh sách cuộn. Khi có **Bots**, danh sách không che **Bots**.

### TC-WTL-19 Workspace lồng nhau

**Chuẩn bị:** `multi-repo/` và `multi-repo/api` mở thành hai tab workspace riêng.
**Các bước:** Nhìn danh sách ở từng tab.
**Kết quả mong đợi:** tab `api` liệt kê `api` và worktree của nó. Tab `multi-repo` chỉ liệt kê root, không có thẻ `api`.

### TC-WTL-20 Những chỗ vẫn tính cả máy

**Chuẩn bị:** TC-WTL-04.
**Các bước:** Mở **Workspace board** ở chân thanh trái. Rồi nhấn `Cmd+J`.
**Kết quả mong đợi:** cả hai vẫn hiện worktree của mọi repo trên máy, không chỉ của tab đang mở.
**Ghi chú:** giới hạn đã biết, giữ như Orca.
