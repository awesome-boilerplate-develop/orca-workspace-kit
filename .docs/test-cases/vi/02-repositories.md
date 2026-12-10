# Test case: Repositories

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org của URL: `https://github.com/awesome-boilerplate-develop/`. Các case này cần một agent setup chạy được (Claude hoặc Codex) trừ khi case ghi khác.

## Mục lục

TC-REPO-01 Hai nửa và kết quả quét · TC-REPO-02 Đổi role qua chat · TC-REPO-03 Bỏ một repo · TC-REPO-04 Rescan · TC-REPO-05 Thêm repo cần clone · TC-REPO-06 Chat sau khi bỏ qua Start · TC-REPO-07 Chat nối tiếp từ Start · TC-REPO-08 Nhờ điền mô tả còn thiếu · TC-REPO-09 Sửa mô tả tại chỗ · TC-REPO-10 Mô tả của bạn được giữ (yours) · TC-REPO-11 Source và Rich Editor · TC-REPO-12 Bước Repository của single repo · TC-REPO-13 Dòng vừa đổi được tô nền · TC-REPO-14 Agent biết nhưng không hiện · TC-REPO-15 Undo · TC-REPO-16 Cửa sổ hẹp · TC-REPO-17 Apply ghi các dòng · TC-REPO-18 Dòng cũ trong instructions.md được viết lại · TC-REPO-19 Tab trong settings · TC-REPO-20 Continue khi chưa có repo · TC-REPO-21 Mô tả trống không chặn

---

### TC-REPO-01 Hai nửa và kết quả quét

**Chuẩn bị:** `multi-repo/`, mới, wizard ở **Repositories**, bỏ qua Start mà không chat.
**Các bước:** Đọc màn hình.
**Kết quả mong đợi:** bên trái: **Talk to <agent>** với dòng "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone." và một ô nhập. Bên phải: **Will be written on Apply** với hai nút bút chì và `<>` (bút chì đang chọn) và tiêu đề **Repositories**. Năm dòng (admin-web, api, mobile, multi-repo-docs, sso), mỗi dòng ``- `<path>` … : ../<path> — <role>. Clone from <url> if missing.``. Các dòng chưa có ngoặc và hiện **(add what it is)**. Không có chip role, công tắc **Include**, thẻ trạng thái hay ô dán URL. Chân khung: "Change it in the chat", **Rescan**, **Undo** (mờ).

### TC-REPO-02 Đổi role qua chat

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Trong chat gõ "Make multi-repo-docs a reference repository and give api the automation role too."
**Kết quả mong đợi:** chat báo agent đang làm, rồi xong. `multi-repo-docs` ghi `— reference`, `api` ghi `— implementation, automation`. Các dòng đã đổi có nền nhạt. **Undo** dùng được.

### TC-REPO-03 Bỏ một repo

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Gõ "Leave mobile out of the workspace." Rồi bấm **Continue** và đọc bước **Review & Apply**.
**Kết quả mong đợi:** dòng `mobile` biến mất ở nửa phải. Review đếm 4 repo. Nhờ chat thêm lại thì dòng quay về.

### TC-REPO-04 Rescan

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Trong terminal đổi tên một folder con, rồi bấm **Rescan**.
**Kết quả mong đợi:** các dòng cập nhật. Nếu quét không xong, cùng khung thông báo như ở **Start** hiện phía trên các dòng (xem TC-WIZ-17 đến TC-WIZ-19). **Choose another folder…** chỉ có trong wizard.

### TC-REPO-05 Thêm repo cần clone

**Chuẩn bị:** folder trống, wizard ở **Repositories** (bỏ qua Start).
**Các bước:**

1. Trong chat gõ "Add https://github.com/awesome-boilerplate-develop/owk-test-api.git and https://github.com/awesome-boilerplate-develop/owk-test-sso.git, branch main."
2. Để **Apply** ở bước sau.
   **Kết quả mong đợi:** hai dòng `owk-test-api` và `owk-test-sso`, mỗi dòng có "Clone from <url> if missing." và role mặc định **implementation**. Chưa clone gì cho tới **Apply**. Sau **Apply** cả hai folder có mặt và được đăng ký trong Aurox.
   **Ghi chú:** thử thêm link trang branch `https://github.com/awesome-boilerplate-develop/owk-test-api/tree/main`: dòng dùng URL không có `/tree/main`. URL có token thì token bị bỏ khi lưu.

### TC-REPO-06 Chat sau khi bỏ qua Start

**Chuẩn bị:** `multi-repo/`, bỏ qua Start mà không chat.
**Các bước:** Gõ "Describe the repositories." và nhấn **Enter**.
**Kết quả mong đợi:** chat khởi động ("Starting <agent>…", rồi working) và sau đó điền các mô tả trong ngoặc. Phần còn lại của app không bị chặn.

### TC-REPO-07 Chat nối tiếp từ Start

**Chuẩn bị:** `multi-repo/`. Ở chat của **Start**: "These are the 5 repositories of the booking product." Đợi **Plan ready**, rồi **Continue** tới **Repositories**.
**Các bước:** Đọc nửa trái, rồi hỏi "Which repository is the API?".
**Kết quả mong đợi:** nửa trái hiện đúng cuộc trò chuyện ở **Start**, không phải chat trống. Agent trả lời bằng ngữ cảnh đã có.

### TC-REPO-08 Nhờ điền mô tả còn thiếu

**Chuẩn bị:** như TC-REPO-01.
**Các bước:**

1. Đọc đầu nửa phải.
2. Tự sửa mô tả của `api` (TC-REPO-09).
3. Bấm **Ask <agent>**.
   **Kết quả mong đợi:** dòng "5 repositories have no description." kèm **Ask <agent>** (4 sau bước 2). Sau bước 3 chat hiện "Write a one-sentence description for each repository that is missing one.", và agent chỉ điền các mô tả còn trống. `api` giữ chữ của bạn. Hết ô trống thì dòng biến mất.
   **Ghi chú:** Aurox không chép README vào mô tả.

### TC-REPO-09 Sửa mô tả tại chỗ

**Chuẩn bị:** sau bước 3 của TC-REPO-08 (mô tả đã điền), đang chọn **Rich Editor**.
**Các bước:**

1. Bấm mô tả của `sso`. Gõ mô tả mới rồi nhấn **Enter**.
2. Bấm một mô tả khác, gõ chữ rồi nhấn **Esc**.
3. Bấm một mô tả, gõ 110 ký tự.
4. Chọn hết chữ của một mô tả, xóa rồi nhấn **Enter**.
   **Kết quả mong đợi:** bước 1 lưu chữ và hiện **yours**. Bước 2 giữ chữ cũ. Ở bước 3 ô dừng ở 100 ký tự. Ở bước 4 dòng hiện **(add what it is)** và cặp ngoặc biến mất. Tên repo, đường dẫn, role, "Clone from" và "Read its AGENTS.md first." không sửa được. Mỗi lần lưu có thể lấy lại bằng **Undo**.

### TC-REPO-10 Mô tả của bạn được giữ (yours)

**Chuẩn bị:** sau bước 1 của TC-REPO-09.
**Các bước:** Trong chat gõ "Rewrite all repository descriptions to be shorter."
**Kết quả mong đợi:** các mô tả do agent viết thì đổi; mô tả có nhãn **yours** giữ nguyên như bạn gõ. Sau đó gõ "Replace the description of sso with 'Login service'": lần này nó đổi, vì bạn yêu cầu.

### TC-REPO-11 Source và Rich Editor

**Chuẩn bị:** như TC-REPO-10.
**Các bước:** Bấm nút `<>`, rồi nút bút chì. Thử gõ chữ ở **Source**.
**Kết quả mong đợi:** **Source** hiện `## Repositories` và các dòng dưới dạng markdown có số dòng, chỉ đọc. Nội dung giống với những gì **Apply** ghi. **Rich Editor** hiện cùng các dòng đã định dạng: folder dạng code, mô tả sửa được. Sửa ở một chế độ thì chế độ kia cũng đổi.

### TC-REPO-12 Bước Repository của single repo

**Chuẩn bị:** `one-repo/`, wizard ở **Repository**.
**Các bước:** Đọc bước này.
**Kết quả mong đợi:** **Language** ở trên cùng; bên dưới là repo với branch, remote, thẻ **Git** và role **implementation**. Folder cha `owk-test-cases/` có các repo anh em nên có thể hiện "N other repositories sit next to this one…". Không có chat và không có ô clone.

### TC-REPO-13 Dòng vừa đổi được tô nền

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Nhờ chat đổi một role. Nhìn các dòng. Rồi gửi một tin nhắn khác.
**Kết quả mong đợi:** chỉ những dòng agent vừa đổi có nền nhạt. Nền mất đi khi agent bắt đầu câu trả lời kế tiếp.

### TC-REPO-14 Agent biết nhưng không hiện

**Chuẩn bị:** `multi-repo/` có một repo với commit cuối hơn 12 tháng (làm bản sao và đặt ngày commit) và một repo private trên GitHub, đã đăng nhập GitHub trong Aurox.
**Các bước:**

1. Nhờ "Describe the repositories."
2. Đọc cả hai nửa.
3. Đăng xuất GitHub, **Rescan**, nhờ lại.
   **Kết quả mong đợi:** màn hình không bao giờ hiện ngày commit cuối, **Public** hay **Private**, hay branch. Câu trả lời của agent có thể nhắc repo lâu không commit và repo private. Cả hai thông tin đều không có trong các dòng hay `instructions.md`. Sau khi đăng xuất không có lời nào về public hay private và không có lỗi; **Continue** dùng được.
   **Ghi chú:** không kiểm được bằng agent giả lập (stub).

### TC-REPO-15 Undo

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Làm ba thay đổi: nhờ chat đổi một role, tự sửa một mô tả, nhờ chat bỏ `mobile`. Bấm **Undo** ba lần, rồi thêm một lần nữa.
**Kết quả mong đợi:** mỗi lần bấm lùi thay đổi gần nhất, dù của ai, theo thứ tự ngược. Sau lần thứ ba, danh sách như lúc đầu. Lần thứ tư không làm gì vì **Undo** đã mờ.

### TC-REPO-16 Cửa sổ hẹp

**Chuẩn bị:** như TC-REPO-08.
**Các bước:** Thu hẹp cửa sổ.
**Kết quả mong đợi:** nửa phải nằm trên chat. Cả hai nửa vẫn dùng được.

### TC-REPO-17 Apply ghi các dòng

**Chuẩn bị:** như TC-REPO-09.
**Các bước:** Hoàn tất setup, **Apply**, mở `.workspace/instructions.md`.
**Kết quả mong đợi:** `## Repositories` có một dòng cho mỗi repo, ``- `<path>` (<what>): ../<path> — <roles>. Clone from <remote> if missing.``, và kết thúc bằng "Read its AGENTS.md first." chỉ với repo có `AGENTS.md`. Mô tả trống thì không có ngoặc, không có remote thì không có "Clone from". Nội dung giống với **Source** đã hiện. Frontmatter có `what` và `remote` cho từng repo. Apply lại không đổi gì.

### TC-REPO-18 Dòng cũ trong instructions.md được viết lại

**Chuẩn bị:** workspace đã Apply trước thay đổi này, có các dòng như ``- `api` — implementation``.
**Các bước:** Mở settings, sửa một thay đổi nhỏ bất kỳ rồi **Apply**.
**Kết quả mong đợi:** các dòng repo được viết lại một lần theo dạng mới. Aurox không báo là sửa tay.

### TC-REPO-19 Tab trong settings

**Chuẩn bị:** workspace multi-repo đã Apply, trang settings.
**Các bước:**

1. Mở tab **Repositories**.
2. Sửa một mô tả tại chỗ.
3. Bấm **Open Repositories chat**.
4. Bấm **Ask <agent>** (dùng workspace có mô tả trống).
   **Kết quả mong đợi:** cùng hai nửa. Nửa trái có **Talk to <agent>**, dòng gợi ý và **Open Repositories chat**, không có ô nhập. Bước 2 được tính là thay đổi chưa lưu (tab có chấm và thanh dưới hiện số). Bước 3 và 4 mở bước **Repositories** trong wizard. **Undo changes** ở đầu nhóm trả lại chữ đã lưu.

### TC-REPO-20 Continue khi chưa có repo

**Chuẩn bị:** folder trống, ở **Start** bấm **Continue** mà không mô tả gì, rồi **Add clone URLs on Repositories**.
**Các bước:** Ở **Repositories** đọc nửa phải, rồi bấm **Continue**.
**Kết quả mong đợi:** nửa phải ghi "None yet." Thông báo ở đầu nói cần ít nhất một repo. Nhờ chat thêm một repo thì **Continue** dùng được.
**Ghi chú:** nút vẫn tên "Add clone URLs on Repositories" dù bước này không còn ô dán URL (xem báo cáo).

### TC-REPO-21 Mô tả trống không chặn

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Bấm **Continue** mà không có mô tả nào.
**Kết quả mong đợi:** bạn sang bước tiếp. Các dòng được ghi không có ngoặc.
