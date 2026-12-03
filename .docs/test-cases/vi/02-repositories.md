# Test case: Repositories

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org của URL: `https://github.com/awesome-boilerplate-develop/`.

## Mục lục

TC-REPO-01 Quét thấy repo · TC-REPO-02 Role trên một dòng · TC-REPO-03 Công tắc Include · TC-REPO-04 Rescan · TC-REPO-05 Clone một URL · TC-REPO-06 Clone nhiều URL và branch · TC-REPO-07 Link trang branch · TC-REPO-08 Dòng lỗi ở lại trong ô · TC-REPO-09 Folder trùng · TC-REPO-10 Sửa dòng Will clone · TC-REPO-11 Continue thêm chữ đã dán · TC-REPO-12 Bước Repository của single repo · TC-REPO-13 Cùng một repo hai lần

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
