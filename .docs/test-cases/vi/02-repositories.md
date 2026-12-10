# Test case: Repositories

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Org của URL: `https://github.com/awesome-boilerplate-develop/`. Các case này cần một agent setup chạy được (Claude hoặc Codex) trừ khi case ghi khác.

## Mục lục

TC-REPO-01 Hai nửa và kết quả quét · TC-REPO-02 Đổi role qua chat · TC-REPO-03 Bỏ một repo · TC-REPO-04 Rescan · TC-REPO-05 Thêm repo cần clone · TC-REPO-06 Chat sau khi bỏ qua Start · TC-REPO-07 Chat nối tiếp từ Start · TC-REPO-08 Gợi ý mô tả cho các ô trống · TC-REPO-09 Sửa mô tả tại chỗ · TC-REPO-10 Mô tả của bạn được giữ (yours) · TC-REPO-11 Source và Rich Editor · TC-REPO-12 Bước Repository của single repo · TC-REPO-13 Dòng vừa đổi được tô nền · TC-REPO-14 Agent biết nhưng không hiện · TC-REPO-15 Undo · TC-REPO-16 Cửa sổ hẹp · TC-REPO-17 Apply ghi các dòng · TC-REPO-18 Dòng cũ trong instructions.md được viết lại · TC-REPO-19 Tab trong settings · TC-REPO-20 Continue khi chưa có repo · TC-REPO-21 Mô tả trống không chặn · TC-REPO-22 Stack được tự nhận ra · TC-REPO-23 Đổi stack qua chat · TC-REPO-24 Mô tả nói gì · TC-REPO-25 Chip mô tả các repo · TC-REPO-26 Vào bước không gửi gì · TC-REPO-27 Stop khi đang mô tả · TC-REPO-28 Nhãn Will clone · TC-REPO-29 Chip với agent trong terminal · TC-REPO-30 Continue và gõ tin khi đang mô tả

---

### TC-REPO-01 Hai nửa và kết quả quét

**Chuẩn bị:** `multi-repo/`, mới, wizard ở **Repositories**, bỏ qua Start mà không chat. Bấm **Stop** ở dải phía trên ngay khi nó hiện (xem TC-REPO-25), để màn hình giữ nguyên như lúc quét xong.
**Các bước:** Đọc màn hình.
**Kết quả mong đợi:** bên trái: **Talk to <agent>** với dòng "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone." một nút **✦ Suggest descriptions with AI** có viền màu nổi bật (vì mọi mô tả đều trống) và một ô nhập. Bên phải: **Will be written on Apply** với hai nút bút chì và `<>` (bút chì đang chọn) và tiêu đề **Repositories**. Năm mục (admin-web, api, mobile, multi-repo-docs, sso), mỗi mục là tên in đậm, dấu hai chấm và **(add what it is)**, kèm các dòng con **Path: [<path>/](../<path>) · Role: <role>**, thường có **Stack**, và **Remote: <url>** ở cuối dòng con **Path**. Dưới tiêu đề **Repositories** có một câu: "If a folder is missing, clone its Remote into that path from the workspace root." Path trong dòng con là link nhưng bấm vào không rời khỏi bước. Không có chip role, công tắc **Include**, thẻ trạng thái hay ô dán URL. Chân khung: "Change it in the chat", **Rescan**, **Undo** (mờ).

### TC-REPO-02 Đổi role qua chat

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Trong chat gõ "Make multi-repo-docs a reference repository and give api the automation role too."
**Kết quả mong đợi:** chat báo agent đang làm, rồi xong. dòng con **Role** của `multi-repo-docs` ghi `Role: reference`, của `api` ghi `Role: implementation, automation`. Các mục đã đổi có nền nhạt. **Undo** dùng được.

### TC-REPO-03 Bỏ một repo

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Gõ "Leave mobile out of the workspace." Rồi bấm **Continue** và đọc bước **Review & Apply**.
**Kết quả mong đợi:** mục `mobile` biến mất ở nửa phải. Review đếm 4 repo. Nhờ chat thêm lại thì mục quay về.

### TC-REPO-04 Rescan

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Trong terminal đổi tên một folder con, rồi bấm **Rescan**.
**Kết quả mong đợi:** các dòng cập nhật. Nếu quét không xong, cùng khung thông báo như ở **Start** hiện phía trên các dòng (xem TC-WIZ-17 đến TC-WIZ-19). **Choose another folder…** chỉ có trong wizard.

### TC-REPO-05 Thêm repo cần clone

**Chuẩn bị:** folder trống, wizard ở **Repositories** (bỏ qua Start).
**Các bước:**

1. Trong chat gõ "Add https://github.com/awesome-boilerplate-develop/owk-test-api.git and https://github.com/awesome-boilerplate-develop/owk-test-sso.git, branch main."
2. Để **Apply** ở bước sau.
   **Kết quả mong đợi:** hai dòng `owk-test-api` và `owk-test-sso`, mỗi mục có nhãn **Will clone** cạnh tên (xem TC-REPO-28), **Remote: <url>** ở dòng con **Path** và role mặc định **implementation**. Chưa clone gì cho tới **Apply**. Sau **Apply** cả hai folder có mặt và được đăng ký trong Aurox.
   **Ghi chú:** thử thêm link trang branch `https://github.com/awesome-boilerplate-develop/owk-test-api/tree/main`: dòng dùng URL không có `/tree/main`. URL có token thì token bị bỏ khi lưu.

### TC-REPO-06 Chat sau khi bỏ qua Start

**Chuẩn bị:** `multi-repo/`, bỏ qua Start mà không chat.
**Các bước:** Mở **Repositories** và chờ vài giây. Rồi gõ "Make api the only implementation repository."
**Kết quả mong đợi:** sau khi mở, không có gì được gửi và agent chưa khởi động; các mô tả đang trống. Sau khi bạn gõ, chat khởi động ("Starting <agent>…", rồi working) và thay đổi được làm. Bấm **✦ Suggest descriptions with AI** sau đó (TC-REPO-25) thì nó chạy trong cùng cuộc trò chuyện. Phần còn lại của app không bị chặn.

### TC-REPO-07 Chat nối tiếp từ Start

**Chuẩn bị:** `multi-repo/`. Ở chat của **Start**: "These are the 5 repositories of the booking product." Đợi **Plan ready**, rồi **Continue** tới **Repositories**.
**Các bước:** Đọc nửa trái, rồi hỏi "Which repository is the API?".
**Kết quả mong đợi:** nửa trái hiện đúng cuộc trò chuyện ở **Start**, không phải chat trống. Agent trả lời bằng ngữ cảnh đã có.

### TC-REPO-08 Gợi ý mô tả cho các ô trống

**Chuẩn bị:** như TC-REPO-01 (mọi mô tả đang trống).
**Các bước:**

1. Tự sửa mô tả của `api` (TC-REPO-09).
2. Bấm **✦ Suggest descriptions with AI**.
   **Kết quả mong đợi:** chat hiện "Suggest descriptions with AI" như tin của bạn, kèm bộ chỉ dẫn setup được gập lại. Agent điền bốn mô tả còn trống. `api` giữ chữ của bạn và nhãn **yours**. Không có dòng "N repositories have no description." ở đâu cả, và không có nút **Ask <agent>**.
   **Ghi chú:** Aurox không chép README vào mô tả.

### TC-REPO-09 Sửa mô tả tại chỗ

**Chuẩn bị:** sau bước 3 của TC-REPO-08 (mô tả đã điền), đang chọn **Rich Editor**.
**Các bước:**

1. Bấm mô tả của `sso`. Gõ mô tả mới rồi nhấn **Enter**.
2. Bấm một mô tả khác, gõ chữ rồi nhấn **Esc**.
3. Bấm một mô tả, gõ 110 ký tự.
4. Chọn hết chữ của một mô tả, xóa rồi nhấn **Enter**.
   **Kết quả mong đợi:** bước 1 lưu chữ và hiện **yours**. Bước 2 giữ chữ cũ. Ở bước 3 ô dừng ở 100 ký tự. Ở bước 4 mục hiện **(add what it is)**. Mô tả là chữ nằm liền trong dòng: mô tả dài thì xuống dòng theo dòng, ô sửa không bị căn giữa hay tách thành khối riêng. Tên repo, **Path**, **Role**, **Stack**, **Remote** và **Read its `AGENTS.md` first.** không sửa được. Mỗi lần lưu có thể lấy lại bằng **Undo**.

### TC-REPO-10 Mô tả của bạn được giữ (yours)

**Chuẩn bị:** sau bước 1 của TC-REPO-09.
**Các bước:** Trong chat gõ "Rewrite all repository descriptions to be shorter."
**Kết quả mong đợi:** các mô tả do agent viết thì đổi; mô tả có nhãn **yours** giữ nguyên như bạn gõ. Sau đó gõ "Replace the description of sso with 'Login service'": lần này nó đổi, vì bạn yêu cầu.

### TC-REPO-11 Source và Rich Editor

**Chuẩn bị:** như TC-REPO-10.
**Các bước:** Bấm nút `<>`, rồi nút bút chì. Thử gõ chữ ở **Source**.
**Kết quả mong đợi:** **Source** hiện `## Repositories` và các dòng dưới dạng markdown có số dòng, chỉ đọc. Nội dung giống với những gì **Apply** ghi. **Rich Editor** hiện cùng các mục đã định dạng: tên in đậm, dòng con trong danh sách nhỏ hơn, link có gạch chân nhưng không bấm đi đâu được, lệnh dạng code, chỉ mô tả sửa được. Sửa ở một chế độ thì chế độ kia cũng đổi.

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
**Kết quả mong đợi:** `## Repositories` có một mục cho mỗi repo: `- **<path>**: <what>` rồi `  - Path: [<path>/](../<path>) · Role: <roles> · Stack: <stack> · Remote: <remote>` và ``  - Read its `AGENTS.md` first.``. Dưới tiêu đề có một câu "If a folder is missing, clone its Remote into that path from the workspace root." Phần `: <what>` không có khi mô tả trống, **Stack** không có khi không tìm thấy, **Remote** không có khi repo không có remote, câu clone không có khi không repo nào có remote, dòng cuối chỉ có với repo có `AGENTS.md`. Không có dòng **Missing?** và không có chữ **Will clone**. Mô tả không nằm trong ngoặc. Nội dung giống với **Source** đã hiện. Frontmatter có `what`, `stack` và `remote` cho từng repo (mỗi trường chỉ khi có giá trị). Apply lại không đổi gì.

### TC-REPO-18 Dòng cũ trong instructions.md được viết lại

**Chuẩn bị:** workspace đã Apply trước thay đổi này, có các dòng như ``- `api` — implementation`` (trước đổi định dạng) dạng một dòng ``- `api` (Main REST API): ../api — implementation. Clone from … if missing.``, hoặc dạng có dòng con ``  - Missing? From the workspace root: `git clone …` ``.
**Các bước:** Mở settings, sửa một thay đổi nhỏ bất kỳ rồi **Apply**.
**Kết quả mong đợi:** các dòng repo được viết lại một lần thành dạng mục (tên in đậm, dòng con **Path**/**Role**/**Remote**, câu clone dưới tiêu đề). **Apply** lần hai không đổi gì. Aurox không báo là sửa tay.

### TC-REPO-19 Tab trong settings

**Chuẩn bị:** workspace multi-repo đã Apply, trang settings.
**Các bước:**

1. Mở tab **Repositories**.
2. Sửa một mô tả tại chỗ.
3. Bấm **Open Repositories chat**.
4. Tìm nút **✦ Suggest descriptions with AI** (dùng workspace có mô tả trống).
   **Kết quả mong đợi:** cùng hai nửa. Nửa trái có **Talk to <agent>**, dòng gợi ý và **Open Repositories chat**, không có ô nhập. Bước 2 được tính là thay đổi chưa lưu (tab có chấm và thanh dưới hiện số). Bước 3 mở bước **Repositories** trong wizard, nơi có nút này. Bước 4: trang settings không có nút. **Undo changes** ở đầu nhóm trả lại chữ đã lưu.

### TC-REPO-20 Continue khi chưa có repo

**Chuẩn bị:** folder trống, ở **Start** bấm **Continue** mà không mô tả gì, rồi **Add clone URLs on Repositories**.
**Các bước:** Ở **Repositories** đọc nửa phải, rồi bấm **Continue**.
**Kết quả mong đợi:** nửa phải ghi "None yet." Thông báo ở đầu nói cần ít nhất một repo. Nhờ chat thêm một repo thì **Continue** dùng được.
**Ghi chú:** nút vẫn tên "Add clone URLs on Repositories" dù bước này không còn ô dán URL (xem báo cáo).

### TC-REPO-21 Mô tả trống không chặn

**Chuẩn bị:** như TC-REPO-01.
**Các bước:** Bấm **Stop** khi agent đang mô tả (TC-REPO-27), rồi bấm **Continue** mà không có mô tả nào.
**Kết quả mong đợi:** bạn sang bước tiếp. Các mục được ghi không có phần mô tả (chỉ có tên in đậm).

### TC-REPO-22 Stack được tự nhận ra

**Chuẩn bị:** một folder có vài repo nhỏ (`git init` từng cái): một repo có `package.json` dùng `@angular/core`, một repo dùng `react` và `next`, một repo dùng `expo` và `react-native`, một repo chỉ có `README.md`. Wizard ở **Repositories**.
**Các bước:** Đọc dòng con **Path** của từng mục.
**Kết quả mong đợi:** repo Angular ghi `Stack: Angular`; repo Next.js ghi `Stack: Next.js` (không kèm React); repo Expo ghi `Expo` (không kèm React Native hay React). Repo chỉ có README không có phần **Stack**. Không mục nào liệt kê quá ba framework.
**Ghi chú:** Aurox đọc stack từ `package.json` và các file tương tự (Python, PHP, Ruby, Go, Rust, JVM, .NET, Flutter). Các ngôn ngữ khác theo cùng ý; thử một cái nếu có fixture.

### TC-REPO-23 Đổi stack qua chat

**Chuẩn bị:** như TC-REPO-22, agent chạy được.
**Các bước:**

1. Gõ "Set the stack of the Angular repo to Angular, Module Federation."
2. Bấm **Undo**.
   **Kết quả mong đợi:** bước 1 đổi phần **Stack** trong dòng con **Path** của mục đó và mục có nền nhạt. Bước 2 trả lại `Stack: Angular`. Không có ô sửa stack bằng tay.

### TC-REPO-24 Mô tả nói gì

**Chuẩn bị:** `multi-repo/`, bỏ qua Start, nếu được thì đã thêm team knowledge ở bước **Docs**.
**Các bước:** Gõ "Describe the repositories." rồi đọc các mô tả và câu trả lời trong chat.
**Kết quả mong đợi:** mỗi mô tả là một câu ngắn (khoảng 12 từ) bằng File language, nói repo làm gì cho sản phẩm và ai dùng. Không có từ quảng cáo, không liệt kê thư viện. Câu trả lời trong chat ngắn, không nhắc lại từng mô tả vì chúng đã ở phần preview.
**Ghi chú:** chữ cụ thể do agent chọn; đánh giá văn phong, không so từng chữ.

### TC-REPO-25 Chip mô tả các repo

**Chuẩn bị:** `multi-repo/`, mới, bỏ qua Start mà không chat, agent chạy trong chat của Aurox (không phải terminal). Chưa có mô tả nào.
**Các bước:**

1. Mở **Repositories** và nhìn trang, không gõ gì.
2. Bấm **✦ Suggest descriptions with AI**.
3. Mở phần "setup instructions" được gập dưới tin của bạn trong chat.
   **Kết quả mong đợi:** bước 1: chat chưa có tin nào, năm mô tả hiện **(add what it is)** và nút có viền màu nổi bật. Bước 2: chat khởi động nếu cần và hiện "Suggest descriptions with AI" như tin của bạn. Năm mục hiện ngay **Path**, **Role**, **Stack** và **Remote**, chỗ mỗi mô tả là một thanh mờ chạy. Đầu nửa phải có dải "<agent> is describing 5 repositories…" kèm **Stop**, và nút bị mờ. Agent xong thì dải và thanh mờ biến mất, năm mô tả hiện ra, các mục agent viết có nền nhạt, nút mất viền màu, và câu trả lời trong chat dài hai, ba câu ngắn. Bước 3: chỉ dẫn nói về việc mô tả các repo, không phải cả workspace.
   **Ghi chú:** mỗi mô tả khoảng một câu. Chữ cụ thể do agent chọn. Bấm nút lần nữa khi đã có đủ mô tả: agent chỉ có thể cải thiện chữ của chính nó và không đụng tới mô tả **yours**.

### TC-REPO-26 Vào bước không gửi gì

**Chuẩn bị:** `multi-repo/`, agent trong chat của Aurox, mô tả đang trống.
**Các bước:**

1. Mở **Repositories**, rồi bấm **Back** và **Continue** để quay lại.
2. Tắt rồi mở lại Aurox, mở đúng workspace setup đó và tới **Repositories**.
3. Trong **Settings**, đổi AI agent rồi quay lại bước này.
   **Kết quả mong đợi:** lần nào cũng không có tin nào trong chat, không có dải, mô tả vẫn trống, nút nổi bật và bấm được.
   **Ghi chú:** workspace do bản cũ lưu, đã tự gửi yêu cầu, vẫn mở bình thường và xử sự như vậy.

### TC-REPO-27 Stop khi đang mô tả

**Chuẩn bị:** như TC-REPO-25, bước 2.
**Các bước:** Khi dải đang hiện, bấm **Stop**. Rồi bấm **✦ Suggest descriptions with AI**.
**Kết quả mong đợi:** lượt của agent dừng (giống nút dừng trong chat). Dải và thanh mờ biến mất, mô tả nào đã viết xong không bị mất. Nút bấm được lại, vẫn có viền màu nếu còn mô tả trống. Bấm nút thì yêu cầu được gửi lại và dải hiện lại.

### TC-REPO-28 Nhãn Will clone

**Chuẩn bị:** như TC-REPO-05 (repo do chat thêm).
**Các bước:**

1. Đọc mục `owk-test-api` ở **Rich Editor**.
2. Bấm nút `<>` và đọc cùng đoạn đó.
3. **Apply**, rồi mở `.workspace/instructions.md`.
   **Kết quả mong đợi:** bước 1: nhãn **Will clone** nằm cạnh tên, trước dấu hai chấm, và chưa có **Stack**. Bước 2: **Source** không có nhãn. Bước 3: file cũng không có nhãn, mục có **Remote: <url>** ở dòng **Path**. Sau khi clone, repo là một mục bình thường và có **Stack**.

### TC-REPO-29 Chip với agent trong terminal

**Chuẩn bị:** workspace có agent setup chạy trong terminal (không phải chat của Aurox). Mô tả đang trống.
**Các bước:** Mở **Repositories**, rồi bấm **✦ Suggest descriptions with AI**.
**Kết quả mong đợi:** khi mở, không có gì được gửi. Sau khi bấm, yêu cầu đi vào agent trong terminal giống các nút của **Rules**. Không có dải **Stop** của chat.

### TC-REPO-30 Continue và gõ tin khi đang mô tả

**Chuẩn bị:** như TC-REPO-25, bước 2.
**Các bước:**

1. Khi dải đang hiện, gõ "Leave mobile out." và gửi.
2. Bấm **Continue**.
   **Kết quả mong đợi:** bước 1: tin không bị mất. Nó được gửi sau lượt hiện tại của agent rồi mục `mobile` biến mất. Bước 2 sang bước tiếp ngay; dải không chặn. Quay lại sau thấy các mô tả đã viết.
