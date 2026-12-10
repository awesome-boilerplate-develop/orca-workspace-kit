# Test case: Thêm workspace và wizard

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases` (README ở đó ghi folder, URL, branch). Chạy `./reset-test-cases.sh` trước mỗi build mới. "Mới" nghĩa là folder chưa từng được thêm vào Aurox.

## Mục lục

TC-WIZ-01 Thêm folder single repo · TC-WIZ-02 Thêm folder multi-repo · TC-WIZ-03 Hủy hộp chọn folder · TC-WIZ-04 Thêm folder đã là workspace · TC-WIZ-05 Continue không bao giờ bị khóa · TC-WIZ-06 Choose AI: cài đặt và đăng nhập · TC-WIZ-07 Danh sách bước: quay lại, bước khóa, thu gọn · TC-WIZ-08 Finish later · TC-WIZ-09 Cancel setup · TC-WIZ-10 Review: nút Change · TC-WIZ-11 Apply với single repo · TC-WIZ-12 Apply với multi-repo · TC-WIZ-13 Run in background · TC-WIZ-14 Apply lỗi: Retry, Skip · TC-WIZ-15 Apply hai lần không thêm gì · TC-WIZ-16 Folder trống · TC-WIZ-17 Quét hỏng · TC-WIZ-18 Quét dở · TC-WIZ-19 Hơn 20 repo · TC-WIZ-20 Choose another folder · TC-WIZ-21 Đọc tên bước cho trình đọc màn hình

---

### TC-WIZ-01 Thêm folder single repo

**Chuẩn bị:** `one-repo/` (clone của owk-test-api), chưa thêm.
**Các bước:**

1. Bấm **+** (**Add workspace**) sau tab cuối.
2. Chọn `one-repo` và xác nhận.
3. Xem tab mới và danh sách bước.
   **Kết quả mong đợi:** tab `one-repo` có nhãn **Setting up**; **Project Setup** mở ra. Danh sách bước là **Choose AI, Repository, Local files, Knowledge, Rules, Work Source, Agent Instructions, Review & Apply** (8 bước, không có **Start**). Folder không bị đổi (`git status` sạch).

### TC-WIZ-02 Thêm folder multi-repo

**Chuẩn bị:** `multi-repo/` (5 repo con), chưa thêm.
**Các bước:** Bấm **+**, chọn `multi-repo`, xác nhận.
**Kết quả mong đợi:** danh sách bước là **Choose AI, Start, Repositories, Workspace Git, Knowledge, Skills & subagents, Rules, Work Source, Agent Instructions, Review & Apply** (10 bước). Tab có nhãn **Setting up**. Chưa ghi gì.

### TC-WIZ-03 Hủy hộp chọn folder

**Chuẩn bị:** trạng thái bất kỳ.
**Các bước:** Bấm **+**, rồi hủy hộp chọn.
**Kết quả mong đợi:** không có tab mới, workspace đang xem giữ nguyên.

### TC-WIZ-04 Thêm folder đã là workspace

**Chuẩn bị:** `one-repo/` đã được thêm.
**Các bước:** Bấm **+** và chọn lại `one-repo`.
**Kết quả mong đợi:** Aurox chuyển sang tab có sẵn và báo "one-repo is already a workspace". Không có tab thứ hai.

### TC-WIZ-05 Continue không bao giờ bị khóa

**Chuẩn bị:** một folder trống tự tạo, chưa thêm.
**Các bước:**

1. Thêm folder trống. Ở **Start**, bấm **Continue** mà chưa mô tả gì.
   **Kết quả mong đợi:** **Continue** bấm được. Đầu màn hình báo "At least one repository is needed. Describe the workspace with the setup chat, or add clone URLs on Repositories." kèm nút **Add clone URLs on Repositories**. Bấm nút này mở **Repositories**, nơi bạn nhờ chat thêm repo (bước này không có ô dán URL).
   **Ghi chú:** mọi bước thiếu dữ liệu đều như vậy: lý do ở đầu màn, lỗi từng ô nằm dưới ô.

### TC-WIZ-06 Choose AI: cài đặt và đăng nhập

**Chuẩn bị:** workspace đang setup; đã cài ít nhất một agent.
**Các bước:**

1. Ở **Choose AI**, đọc **Detected on this computer**.
2. Bấm thẻ khác, rồi bấm **Refresh**.
3. Nếu có agent ghi **Not signed in · Chat**, thử chọn nó.
4. Mở **Not installed — install one**.
   **Kết quả mong đợi:** thẻ đang chọn có dấu ✓; agent mặc định được chọn sẵn nếu dùng được. Agent chưa đăng nhập không chọn được và có **Sign in…**. Danh sách cài đặt có nút **Install**. **Continue** với agent chưa đăng nhập báo "<agent> is signed out. Sign in, or choose another AI."
   **Ghi chú:** nếu không có agent nào dùng được, danh sách cài đặt mở sẵn và **Continue** báo "Install and sign in to at least one coding agent, then Check again."

### TC-WIZ-07 Danh sách bước: quay lại, bước khóa, thu gọn

**Chuẩn bị:** `multi-repo/`, wizard ở **Repositories** (bước 3).
**Các bước:**

1. Thử bấm **Knowledge** (chưa tới).
2. Bấm **Choose AI**.
3. Bấm nút nhỏ cạnh tên folder để thu gọn.
4. Rê chuột vào một số.
   **Kết quả mong đợi:** các bước sau bị khóa, không mở được. **Choose AI** mở ra và câu trả lời vẫn còn. Khi thu gọn, danh sách chỉ còn số / dấu ✓; rê chuột hiện tên bước. Bấm một số vẫn chuyển bước.

### TC-WIZ-08 Finish later

**Chuẩn bị:** `multi-repo/`, wizard ở **Rules**, đã trả lời vài thứ.
**Các bước:**

1. Bấm **Finish later**.
2. Xem tab và Overview.
3. Mở lại **Project Setup**.
   **Kết quả mong đợi:** Overview có banner **Finish setup** và tab ghi **Setup**. Chưa ghi gì (không có `.workspace/`). Mở lại thì về đúng bước với mọi câu trả lời còn nguyên. Chuyển sang tab hoặc workspace khác cũng như vậy.

### TC-WIZ-09 Cancel setup

**Chuẩn bị:** như TC-WIZ-08.
**Các bước:**

1. Bấm **Cancel setup**.
2. Bấm **Keep setting up**. Bấm **Cancel setup** lần nữa.
3. Bấm **Discard answers**.
   **Kết quả mong đợi:** hộp thoại "Cancel setup?" nói chưa ghi gì. **Keep setting up** về lại wizard. **Discard answers** bỏ câu trả lời; không có file nào được tạo.

### TC-WIZ-10 Review: nút Change

**Chuẩn bị:** `multi-repo/`, wizard ở **Review & Apply**.
**Các bước:** Bấm **Change** ở dòng **Knowledge**, đổi gì đó, rồi **Continue** tới **Review & Apply**.
**Kết quả mong đợi:** **Change** mở đúng bước **Knowledge**. Dòng Review hiện giá trị mới. Các dòng: **Choose AI, Repositories, Workspace Git, Knowledge, Rules, Board, Agent Instructions** (single repo: **Local files** thay cho **Workspace Git**).

### TC-WIZ-11 Apply với single repo

**Chuẩn bị:** `one-repo/`, đã đi tới **Review & Apply** với giá trị mặc định.
**Các bước:**

1. Đọc **What Apply does**.
2. Bấm **Apply**.
3. Khi xong bấm **Done**.
4. Trong terminal tại `one-repo/` chạy `git status` và `cat .git/info/exclude`.
   **Kết quả mong đợi:** các dòng chạy **Waiting**, **Running**, rồi **Done**. `git status` chỉ báo `M AGENTS.md`. `.workspace/` và `.personal-docs/` nằm trong `.git/info/exclude`. Tab mất nhãn. **Project Setup** giờ mở trang cài đặt.

### TC-WIZ-12 Apply với multi-repo

**Chuẩn bị:** `multi-repo/`, cho `multi-repo-docs` role **reference**, còn lại mặc định.
**Các bước:** Bấm **Apply**, rồi **Done**.
**Kết quả mong đợi:** `git init` đã chạy ở folder gốc; `.gitignore` có một khối giữa các marker của Aurox; có `.workspace/instructions.md`, `.workspace/rules/` (có `.gitkeep` nếu rỗng), `.personal-docs/stories/.gitkeep` và `AGENTS.md` (khối Aurox ở đầu). Repo con không có file nào mới hoặc bị sửa. Aurox không commit hay push.

### TC-WIZ-13 Run in background

**Chuẩn bị:** workspace có ít nhất một repo cần clone (xem TC-REPO-05).
**Các bước:** Bấm **Apply**, rồi **Run in background** khi đang chạy. Mở màn hình khác.
**Kết quả mong đợi:** tab hiện **Applying…**; Overview có **View progress**. Xong có thông báo "Workspace set up". Nếu có dòng lỗi, banner **Needs attention** dẫn tới dòng lỗi.

### TC-WIZ-14 Apply lỗi: Retry và Skip

**Chuẩn bị:** thêm clone URL của repo bạn không truy cập được (hoặc URL sai) ở **Repositories**.
**Các bước:** **Apply**. Khi một dòng lỗi, thử **Open terminal at root**, **Retry** và **Skip**.
**Kết quả mong đợi:** dòng lỗi hiện thông báo kèm **Retry**, **Open terminal at root**, **Skip**. Dòng đã **Done** không chạy lại. Dòng mà các dòng khác phụ thuộc ghi "Required: the rest of setup depends on it." và không có **Skip**. Sau **Skip**, kết quả báo setup chưa hoàn tất và có **Retry skipped steps**.

### TC-WIZ-15 Apply hai lần không thêm gì

**Chuẩn bị:** workspace đã apply (TC-WIZ-12).
**Các bước:** **Update with wizard**, tới **Review & Apply**, **Apply** mà không đổi gì.
**Kết quả mong đợi:** các dòng là **Unchanged** hoặc không ghi gì. `AGENTS.md` vẫn đúng một khối Aurox; `.gitignore` không lặp dòng.

### TC-WIZ-16 Folder trống

**Chuẩn bị:** tạo một folder trống mới.
**Các bước:** Thêm bằng **+**.
**Kết quả mong đợi:** được coi là multi-repo (10 bước). **Start** báo không tìm thấy repo và có **Describe with <agent>**. Dòng quét ghi "Found 0 Git repositories under the root." và **không** có khung cảnh báo (folder mới trống không phải lỗi). Continue hiện lý do (xem TC-WIZ-05).

### TC-WIZ-17 Quét hỏng

**Chuẩn bị:** copy `multi-repo/` ra một folder tạm và thêm bằng **+**, rồi **Finish later**. Trong terminal chạy `chmod 000` trên bản copy. (Cách khác: dùng folder trong Desktop, Documents hoặc ổ ngoài mà macOS đã chặn Aurox.) Mở lại setup.
**Các bước:** Đọc bước **Start**, rồi bấm **Rescan**.
**Kết quả mong đợi:** dòng quét ghi "Scan failed." Một khung đỏ ghi "Aurox could not scan this folder for repositories." kèm dòng **Reason:** (lỗi quyền: "macOS blocked access to this folder. Allow Aurox in System Settings → Privacy & Security → Files and Folders, then Rescan.") và lỗi gốc của hệ thống bên dưới, bôi đen được. Câu dẫn nói Aurox chưa biết folder có repo nào và gợi ý **Rescan** hoặc tiếp tục. **Continue** bấm được; nếu chưa có repo nào thì báo "At least one repository is needed". Trả quyền (`chmod 755`) rồi bấm **Rescan**: khung biến mất và các repo hiện ra.
**Ghi chú:** folder bị dời hoặc xóa cho "The folder no longer exists at this path…"; ổ bị rút cho "The disk holding this folder did not respond…".

### TC-WIZ-18 Quét dở

**Chuẩn bị:** copy `multi-repo/` ra folder tạm, rồi `chmod 000` một folder con không phải repo (ví dụ `mkdir multi-repo/locked && chmod 000 multi-repo/locked`). Thêm folder bằng **+**.
**Các bước:** Đọc **Start**, rồi bấm **Rescan**.
**Kết quả mong đợi:** các repo tìm được vẫn hiện. Một khung vàng ghi "The scan could not look into every folder. Some repositories may be missing." với **Reason:** "1 folder could not be read: …/locked. Rescan, or add it on the Repositories step." và lỗi gốc. Có từ 6 folder không đọc được trở lên thì danh sách hiện năm tên rồi "and N more". Folder lồng sâu hơn 3 cấp cho "Some folders are deeper than 3 levels and were not scanned."; **Rescan** quét sâu hơn (tới 8 cấp) và khung biến mất khi đọc hết. **Continue** vẫn bấm được.
**Ghi chú:** nếu chưa có repo nào, câu dẫn ở **Start** ghi "Aurox found no repositories in the folders it could read…".

### TC-WIZ-19 Hơn 20 repo

**Chuẩn bị:** một folder tạm trống có từ 21 folder con trở lên, mỗi folder chạy `git init` (ví dụ `for i in $(seq 1 25); do git init proj$i; done`).
**Các bước:** Thêm folder bằng **+**, đọc **Start**, rồi bấm **Rescan**.
**Kết quả mong đợi:** dòng quét ghi "Stopped after 20 Git repositories." Chỉ 4 repo đầu hiện dạng chip, theo sau là "+16 more". Khung ghi "This folder has more than 20 repositories." kèm đoạn khuyên chọn folder của một project, cùng **Choose another folder…** và **Keep this folder**. **Rescan** cho kết quả y vậy. **Keep this folder** ẩn khung; thoát và mở lại Aurox vẫn ẩn. Ở **Repositories** có tối đa 20 dòng, và Rescan ở đó hiện cùng khung.

### TC-WIZ-20 Choose another folder

**Chuẩn bị:** như TC-WIZ-19.
**Các bước:**

1. Bấm **Choose another folder…** rồi đóng hộp chọn folder mà không chọn.
2. Bấm lại và chọn `one-repo/`.

**Kết quả mong đợi:** sau bước 1 không có gì đổi. Sau bước 2 workspace 25 repo rời Aurox (chưa ghi gì xuống đĩa) và hộp thêm workspace mở với `one-repo/`. Nếu Aurox không đóng được workspace, hiện toast "Aurox could not close this workspace".
**Ghi chú:** ở trang cài đặt, Rescan hiện cùng khung nhưng không có **Choose another folder…**.

### TC-WIZ-21 Đọc tên bước cho trình đọc màn hình

**Chuẩn bị:** folder multi-repo bất kỳ, bật trình đọc màn hình (VoiceOver).
**Các bước:** Bấm **Continue** từ **Start**.
**Kết quả mong đợi:** VoiceOver đọc "Step 3 of 8, Repositories" (số thứ tự, tổng và tên bước). Lúc wizard vừa mở thì không đọc gì. Focus vẫn ở nút chính.
