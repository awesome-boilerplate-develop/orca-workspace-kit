# Test case: Board

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Chạy `./seed-kanban.sh` một lần (xem README của fixture). `multi-repo/` đọc GitHub Project **Owk multi-repo** (22 mục, 3 feature story); `one-repo/` đọc **Owk one-repo** (7 mục). Cả hai workspace phải đã setup và nối board, trừ khi case nói khác. Các case áp dụng từ bản build có tab Board (spec chốt 2026-12-05).

## Mục lục

TC-BOARD-01 Vị trí mục menu · TC-BOARD-02 Chưa có board thì không có mục menu · TC-BOARD-03 Mở từ menu · TC-BOARD-04 Open Tasks và Overview mở cùng tab · TC-BOARD-05 Dòng đầu và Change board · TC-BOARD-06 Không có chip scope · TC-BOARD-07 Workspace đã lưu với nhiều board · TC-BOARD-08 Open, Done, All · TC-BOARD-09 Mine · TC-BOARD-10 Search và phím / · TC-BOARD-11 Group theo Status · TC-BOARD-12 Group theo Feature · TC-BOARD-13 Lựa chọn Group thứ ba theo provider · TC-BOARD-14 Nội dung dòng và Open · TC-BOARD-15 Cửa sổ hẹp · TC-BOARD-16 Đang tải, Load more, Refresh · TC-BOARD-17 Tải lỗi và Retry · TC-BOARD-18 Đăng nhập hết hạn · TC-BOARD-19 Disconnect khi tab đang mở · TC-BOARD-20 Hai workspace, hai board · TC-BOARD-21 Không có Start, trang Tasks chung giữ nguyên · TC-BOARD-22 Bàn phím

---

### TC-BOARD-01 Vị trí mục menu

**Chuẩn bị:** `multi-repo/` đã setup và nối board.
**Các bước:** Mở menu **Workflow**.
**Kết quả mong đợi:** thứ tự là **Overview**, **Board**, **Personal docs**, **Project Setup**. Không thấy mục của Phase 2 trở đi.

### TC-BOARD-02 Chưa có board thì không có mục menu

**Chuẩn bị:** `one-repo/` đã setup với **Skip · connect later** ở Work Source.
**Các bước:** Mở menu **Workflow**. Sau đó nối board ở **Project Setup → Work Source** và **Apply changes**.
**Kết quả mong đợi:** trước khi nối không có mục **Board**. Sau khi apply nó hiện giữa **Overview** và **Personal docs**.

### TC-BOARD-03 Mở từ menu

**Chuẩn bị:** TC-BOARD-01.
**Các bước:** Chọn **Board**. Sang tab khác, rồi chọn **Board** lần nữa.
**Kết quả mong đợi:** mở work tab **Board**. Chọn lại thì focus đúng tab đó; không bao giờ có hai tab Board trong một workspace.

### TC-BOARD-04 Open Tasks và Overview mở cùng tab

**Chuẩn bị:** TC-BOARD-01.
**Các bước:** Mở **Project Setup → Work Source** và bấm **Open Tasks**. Sau đó mở **Overview** và bấm dòng **Board**.
**Kết quả mong đợi:** cả hai mở (hoặc focus) cùng tab **Board**, không phải trang Tasks chung.

### TC-BOARD-05 Dòng đầu và Change board

**Chuẩn bị:** TC-BOARD-01.
**Các bước:** Đọc dòng đầu. Bấm **Change board**.
**Kết quả mong đợi:** dòng ghi dạng "GitHub · @account · Owk multi-repo · read only". Không có thanh chọn nguồn GitHub/GitLab/Linear/Jira và không có ô chọn repo hay project. **Change board** mở **Project Setup** ở tab **Work Source**.

### TC-BOARD-06 Không có chip scope

**Chuẩn bị:** `multi-repo/` với board duy nhất (**Owk multi-repo**).
**Các bước:** Nhìn hàng bộ lọc.
**Kết quả mong đợi:** không có chip **All scopes**. Chỉ có **Open / Done / All**, **Mine**, **Search** và **Group**.

### TC-BOARD-07 Workspace đã lưu với nhiều board

**Chuẩn bị:** workspace đã lưu hai scope trở lên (xem TC-WS-28).
**Các bước:** Mở **Board**. Bấm **Open Project Setup**.
**Kết quả mong đợi:** tab chỉ liệt kê board đầu và hiện cảnh báo "This workspace was saved with N boards; showing the first." kèm **Open Project Setup**. Không có chip scope. **Open Project Setup** mở **Work Source**.
**Ghi chú:** cần workspace Azure DevOps hoặc Jira thật đã lưu trước khi đổi sang một board.

### TC-BOARD-08 Open, Done, All

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Ghi nhận mặc định. Chọn **Done**, rồi **All**.
**Kết quả mong đợi:** lúc đầu chọn **Open** và ẩn mục đã đóng. **Done** chỉ hiện mục đã xong (ví dụ feature "Pet profile with photo" và các phần đã đóng). **All** hiện đủ 22 mục.

### TC-BOARD-09 Mine

**Chuẩn bị:** `multi-repo/`; có ít nhất một mục giao cho tài khoản đã nối.
**Các bước:** Rê chuột vào chip **Mine**, rồi chọn nó.
**Kết quả mong đợi:** tooltip ghi "Assigned to me". Chỉ còn mục giao cho tài khoản đã nối. Chọn lần nữa thì bỏ lọc.

### TC-BOARD-10 Search và phím /

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Bấm `/`. Gõ một từ trong tiêu đề, rồi một số mục, rồi tên repository.
**Kết quả mong đợi:** `/` đưa con trỏ vào **Search**. Mỗi truy vấn thu hẹp danh sách theo tiêu đề, số hoặc repository. Xóa ô thì danh sách trở lại.

### TC-BOARD-11 Group theo Status

**Chuẩn bị:** `multi-repo/`, **Group → Status**.
**Các bước:** Đọc các nhóm. Mở nhóm **Done**.
**Kết quả mong đợi:** các nhóm theo cột của board (ví dụ In Progress, Todo, Done). **Done** thu gọn sẵn. Đây là cách gom mặc định.

### TC-BOARD-12 Group theo Feature

**Chuẩn bị:** `multi-repo/`, chọn **All**.
**Các bước:** Chọn **Group → Feature**.
**Kết quả mong đợi:** mỗi feature story một nhóm: "Online booking for pet owners" (2/4 done), "Clinic staff sign in with Google", "Pet profile with photo". Các phần thụt vào dưới từng feature. Mục không có cha nằm ở **No feature**.
**Ghi chú:** số "n/m done" theo README fixture (api#1, api#2, admin-web#1, mobile#1 cho story đầu).

### TC-BOARD-13 Lựa chọn Group thứ ba theo provider

**Chuẩn bị:** `multi-repo/` (GitHub). Nếu có thể, thêm workspace Jira, Linear, Azure DevOps và GitLab.
**Các bước:** Mở menu **Group**.
**Kết quả mong đợi:** lựa chọn thứ ba là **Repository** với GitHub và GitLab (nhóm owk-test-api, owk-test-sso, …), **Area path** hoặc **Team** với Azure DevOps, **Project** với Jira, **Team** với Linear. Jira, Linear và Azure không có **Repository**.

### TC-BOARD-14 Nội dung dòng và Open

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Đọc một dòng. Bấm **Open** ở một dòng.
**Kết quả mong đợi:** mỗi dòng có ID, Title (kèm nhãn story, bug hoặc task và feature cha), **Status** (chấm màu và tên cột của board, cả khi gom theo Status), Repository, Assignee, Updated và **Open**. **Open** mở mục trên github.com trong trình duyệt. Dòng feature hiện "n/m done".

### TC-BOARD-15 Cửa sổ hẹp

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Thu hẹp cửa sổ qua hai mức: trước hết vừa phải (khoảng 760px), rồi hẹp.
**Kết quả mong đợi:** ở mức vừa phải, Updated ẩn trước, Repository và Assignee vẫn hiện. Khi hẹp, mỗi dòng chỉ còn ID, Title, **Status** và **Open**.

### TC-BOARD-16 Đang tải, Load more, Refresh

**Chuẩn bị:** board có hơn 50 mục, nếu có.
**Các bước:** Mở **Board**. Bấm **Load more**. Bấm **Refresh**.
**Kết quả mong đợi:** có dòng xương khi tải. 50 mục đầu được tải; **Load more** thêm phần còn lại. **Refresh** đọc lại.
**Ghi chú:** board fixture dưới 50 mục nên không thử được **Load more** bằng chúng.

### TC-BOARD-17 Tải lỗi và Retry

**Chuẩn bị:** `multi-repo/`, Board đã tải. Tắt mạng, bấm **Refresh**.
**Các bước:** Đọc trang, bật mạng lại và bấm **Retry**.
**Kết quả mong đợi:** danh sách trước vẫn còn, kèm thời điểm cập nhật và **Retry**. Một thanh báo ghi "<nguồn> could not read this board." **Retry** tải lại.

### TC-BOARD-18 Đăng nhập hết hạn

**Chuẩn bị:** board có đăng nhập đã lưu không còn dùng được (ví dụ `gh auth logout`).
**Các bước:** Mở **Board**. Bấm **Reconnect**.
**Kết quả mong đợi:** trang báo đăng nhập hết hạn và **Reconnect** mở **Work Source** trong Project Setup.

### TC-BOARD-19 Disconnect khi tab đang mở

**Chuẩn bị:** `multi-repo/` với tab **Board** đang mở.
**Các bước:** Ở Project Setup → Work Source bấm **Disconnect**, rồi **Apply changes**. Quay lại tab **Board**.
**Kết quả mong đợi:** tab hiện **Connect board**, bấm vào mở **Work Source**. Mục menu **Board** biến mất.

### TC-BOARD-20 Hai workspace, hai board

**Chuẩn bị:** `multi-repo/` và `one-repo/` đều đã setup và nối board.
**Các bước:** Mở **Board** ở từng workspace.
**Kết quả mong đợi:** `multi-repo/` hiện **Owk multi-repo** (22 mục); `one-repo/` hiện **Owk one-repo** (7 mục, chỉ issue của owk-test-api). Mỗi workspace giữ tab Board riêng.

### TC-BOARD-21 Không có Start, trang Tasks chung giữ nguyên

**Chuẩn bị:** `multi-repo/`.
**Các bước:** Đọc các nút trên dòng. Mở Tasks từ command palette.
**Kết quả mong đợi:** dòng chỉ có **Open** (không có **Start**, không có **Analyze & Plan**). Trang Tasks ở command palette vẫn có các nguồn GitHub, GitLab, Linear, Jira như Orca gốc.

### TC-BOARD-22 Bàn phím

**Chuẩn bị:** `multi-repo/`, **Board** đang mở.
**Các bước:** Bấm ↑ và ↓, rồi Enter.
**Kết quả mong đợi:** dòng chọn di chuyển theo phím mũi tên và Enter mở mục trên provider.
