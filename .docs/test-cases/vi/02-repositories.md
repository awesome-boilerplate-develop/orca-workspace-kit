# Test case: Repositories

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org của URL: `https://github.com/awesome-boilerplate-develop/`.

## Mục lục

TC-REPO-01 Quét thấy repo · TC-REPO-02 Role trên một dòng · TC-REPO-03 Công tắc Include · TC-REPO-04 Rescan · TC-REPO-05 Clone một URL · TC-REPO-06 Clone nhiều URL và branch · TC-REPO-07 Link trang branch · TC-REPO-08 Dòng lỗi ở lại trong ô · TC-REPO-09 Folder trùng · TC-REPO-10 Sửa dòng Will clone · TC-REPO-11 Continue thêm chữ đã dán · TC-REPO-12 Bước Repository của single repo · TC-REPO-13 Cùng một repo hai lần · TC-REPO-14 Dòng thông tin trên mỗi repo · TC-REPO-15 What it is, gõ tay · TC-REPO-16 Suggest with agent · TC-REPO-17 Khung Preview và Apply · TC-REPO-18 Dòng cũ trong instructions.md được viết lại

---

### TC-REPO-01 Quét thấy repo

**Chuẩn bị:** `multi-repo/`, chưa thêm, wizard ở **Repositories**.
**Các bước:** Đọc danh sách.
**Kết quả mong đợi:** 5 dòng: api, sso, admin-web, mobile, multi-repo-docs, mỗi dòng có gợi ý ("… suggests …" hoặc "Found on disk; no signature file suggests a role.") và thẻ (**Rule match** hoặc **Review**).

### TC-REPO-02 Role trên một dòng

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Ở `multi-repo-docs`, thêm **reference**. Ở `api`, thêm cả **automation**.
**Kết quả mong đợi:** một repo có nhiều role. Nếu có gợi ý, link **Add <role>** hiện cho tới khi bạn thêm. Role hiện lại ở Review.

### TC-REPO-03 Công tắc Include

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Tắt **Include** của `mobile`.
**Kết quả mong đợi:** dòng hiện **Left out** và không còn chip role. Review đếm 4 repo. Bật lại thì trả về như cũ.

### TC-REPO-04 Rescan

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Trong terminal đổi tên một folder con, rồi bấm **Rescan**.
**Kết quả mong đợi:** danh sách cập nhật. Nếu quét không xong, cùng khung thông báo như ở **Start** hiện dưới nút (xem TC-WIZ-17 đến TC-WIZ-19).

### TC-REPO-05 Clone một URL

**Chuẩn bị:** `multi-repo/` hoặc folder trống mới, ở **Repositories**.
**Các bước:** Dán `https://github.com/awesome-boilerplate-develop/owk-test-api.git` vào **Add by clone URL**, bấm **Add**.
**Kết quả mong đợi:** dòng `owk-test-api` hiện với thẻ **Will clone**, phần chi tiết ghi URL, role mặc định **implementation**; ô nhập trống. Chưa clone gì cho tới **Apply**.

### TC-REPO-06 Clone nhiều URL và branch

**Chuẩn bị:** folder trống, ở **Repositories**.
**Các bước:** Dán hai dòng:
`https://github.com/awesome-boilerplate-develop/owk-test-api.git`
`https://github.com/awesome-boilerplate-develop/owk-test-sso.git  main`
Bấm **Add**, rồi apply sau.
**Kết quả mong đợi:** hai dòng **Will clone**; dòng thứ hai có `· main`. Sau **Apply**, cả hai được clone vào `owk-test-api` và `owk-test-sso` và đăng ký trong Aurox. Các dòng **Clone** hiện tiến độ.

### TC-REPO-07 Link trang branch

**Chuẩn bị:** như TC-REPO-05.
**Các bước:** Dán `https://github.com/awesome-boilerplate-develop/owk-test-api/tree/main` và bấm **Add**.
**Kết quả mong đợi:** một dòng **Will clone** với branch `main`, URL không có `/tree/main`.

### TC-REPO-08 Dòng lỗi ở lại trong ô

**Chuẩn bị:** như TC-REPO-05.
**Các bước:** Dán URL hợp lệ ở dòng 1, `not a url` ở dòng 2, và `https://a.com/x.git main extra` ở dòng 3. Bấm **Add**.
**Kết quả mong đợi:** dòng 1 thành một dòng repo. Dòng 2 và 3 ở lại trong ô, mỗi dòng kèm lý do (dòng 3: "one URL and an optional branch per line").

### TC-REPO-09 Folder trùng

**Chuẩn bị:** `multi-repo/` đã có `api` trong danh sách.
**Các bước:** Dán một URL kết thúc bằng `/api.git`; bấm **Add**. Rồi dán cùng một URL hai lần.
**Kết quả mong đợi:** dòng bị từ chối: "<url>: api is already listed". Cùng URL dán hai lần chỉ ra một dòng và một lần từ chối.

### TC-REPO-10 Sửa dòng Will clone

**Chuẩn bị:** sau TC-REPO-05.
**Các bước:** Bấm **Edit**, đổi **Folder in the workspace** và **Branch (optional)**, bấm **Save**. Rồi **Edit** và **Cancel**.
**Kết quả mong đợi:** **Save** cập nhật dòng; **Cancel** giữ nguyên. Nút thùng rác xóa dòng.

### TC-REPO-11 Continue thêm chữ đã dán

**Chuẩn bị:** như TC-REPO-05 nhưng chưa bấm **Add**.
**Các bước:** Bấm **Continue**.
**Kết quả mong đợi:** các dòng hợp lệ thành dòng **Will clone** (quay lại sẽ thấy).

### TC-REPO-12 Bước Repository của single repo

**Chuẩn bị:** `one-repo/`, wizard ở **Repository**.
**Các bước:** Đọc bước này.
**Kết quả mong đợi:** **Language** ở trên cùng; bên dưới là repo với branch, remote, thẻ **Git** và role **implementation**. Folder cha `owk-test-cases/` có các repo anh em nên có thể hiện "N other repositories sit next to this one…". Không có chat và không có ô clone.

### TC-REPO-13 Cùng một repo hai lần

**Chuẩn bị:** folder trống, ở **Repositories**.
**Các bước:**

1. Dán `https://github.com/awesome-boilerplate-develop/owk-test-api.git` và bấm **Add**.
2. Dán `https://github.com/awesome-boilerplate-develop/owk-test-sso.git`, bấm **Add**, rồi **Edit** dòng đó, đặt **Clone URL** thành URL của owk-test-api và **Folder in the workspace** thành `api-copy`. **Save**, rồi bấm **Continue**.
   **Kết quả mong đợi:** lỗi hiện dưới dòng ("… already clones this repository") và đầu màn hình cũng báo; sửa bằng cách đổi lại URL hoặc xóa dòng.

### TC-REPO-14 Dòng thông tin trên mỗi repo

**Chuẩn bị:** `multi-repo/`, mới, wizard ở **Repositories**. Một lần đăng nhập GitHub trong Aurox, một lần chưa đăng nhập.
**Các bước:**

1. Đọc dòng dưới tên mỗi repo.
2. Thêm một clone URL (dòng **Will clone**) và đọc dòng của nó.
3. Đăng xuất GitHub, bấm **Rescan**, đọc lại.
   **Kết quả mong đợi:** mỗi dòng có branch · commit cuối (như "8 days ago") · **Public** hoặc **Private** · remote. Dòng **Will clone** ghi "not cloned yet". Repo không có remote hiện **Local only**. Khi chưa đăng nhập: không có **Public / Private** và không báo lỗi, **Continue** vẫn dùng được.
   **Ghi chú:** repo có commit cuối hơn 12 tháng thì chữ màu cảnh báo, tooltip "No commits in over a year. Keep it in this workspace?".

### TC-REPO-15 What it is, gõ tay

**Chuẩn bị:** như TC-REPO-14, bỏ qua chat setup.
**Các bước:**

1. Gõ một dòng vào **What it is** của `api`. Gõ 110 ký tự ở một dòng khác.
2. Bấm **Continue** khi các dòng còn lại để trống.
   **Kết quả mong đợi:** dòng đã gõ hiện **Edited**. Ô dừng ở 100 ký tự. Ô trống không chặn **Continue**.

### TC-REPO-16 Suggest with agent

**Chuẩn bị:** như TC-REPO-14, bỏ qua chat setup, có một agent.
**Các bước:**

1. Đọc đầu danh sách.
2. Gõ chữ của bạn vào **What it is** của `api`.
3. Bấm **Suggest with <agent>**.
   **Kết quả mong đợi:** dòng "5 repositories have no description. <agent> can read them and suggest one line each." hiện (4 sau bước 2). Sau bước 3 chỉ ô trống được điền, `api` giữ chữ của bạn, ô mới hiện **From chat**, và dòng biến mất khi hết ô trống.
   **Ghi chú:** Aurox không chép README vào các ô.

### TC-REPO-17 Khung Preview và Apply

**Chuẩn bị:** như TC-REPO-16.
**Các bước:**

1. Xem **Preview** khi sửa **What it is** và một role.
2. Thu hẹp cửa sổ.
3. Hoàn tất setup và **Apply**, rồi mở `.workspace/instructions.md`.
   **Kết quả mong đợi:** Preview đổi ngay. Cửa sổ hẹp thì khung nằm dưới danh sách. Mỗi dòng repo có dạng ``- `<path>` (<what>): ../<path> — <roles>. Clone from <remote> if missing.``, và kết thúc bằng "Read its AGENTS.md first." chỉ với repo có `AGENTS.md`. Không có ngoặc khi **What it is** trống; không có "Clone from" khi không có remote.

### TC-REPO-18 Dòng cũ trong instructions.md được viết lại

**Chuẩn bị:** workspace đã Apply trước thay đổi này, có các dòng như ``- `api` — implementation``.
**Các bước:** Mở settings, sửa một thay đổi nhỏ bất kỳ rồi **Apply**.
**Kết quả mong đợi:** các dòng repo được viết lại một lần theo dạng mới. Aurox không báo là sửa tay.
