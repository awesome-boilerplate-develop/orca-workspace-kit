# Test case: Work Source

Fixture: `/Volumes/Data/itsme/study/ai/owk-test-cases`. Các repo fixture nằm trên github.com nên Aurox đoán nguồn là **GitHub**. Các case này cần tài khoản thật: `gh` đã đăng nhập trên máy test và (với các nguồn khác) một Azure DevOps organization, một Jira site, một GitLab host và một Linear workspace mà bạn được đọc. Dùng tài khoản test chỉ đọc. README của fixture không có dữ liệu board; project nào bạn đọc được đều dùng được.

## Mục lục

TC-WS-01 Vị trí bước và mặc định · TC-WS-02 Skip · connect later · TC-WS-03 Continue khi chưa xong · TC-WS-04 Nguồn được đoán · TC-WS-05 GitHub: tài khoản và Project · TC-WS-06 Một board, không có Add another · TC-WS-07 Azure CLI chưa đăng nhập directory · TC-WS-08 Khung Ready và Change · TC-WS-09 Azure DevOps: tài khoản Azure CLI · TC-WS-10 Azure DevOps: token và All teams · TC-WS-11 Jira Cloud · TC-WS-12 Linear · TC-WS-13 GitLab với glab · TC-WS-14 Sai thông tin đăng nhập, form được giữ · TC-WS-15 Danh sách lỗi và Retry · TC-WS-16 Dòng Review · TC-WS-17 Apply ghi board và không ghi bí mật · TC-WS-18 Dòng Board ở Overview · TC-WS-19 Nhóm trong trang cài đặt · TC-WS-20 Disconnect và Undo · TC-WS-21 Connect board từ trang cài đặt · TC-WS-22 Sign-in expired · TC-WS-23 Finish later giữ bước · TC-WS-24 Hai workspace, hai tài khoản · TC-WS-25 Update with wizard · TC-WS-26 GitHub: chưa có Project, hoặc token không đọc được project · TC-WS-27 GitHub: workspace chỉ lưu với repository · TC-WS-28 Workspace đã lưu với nhiều board · TC-WS-29 Key được lưu ở đâu

---

### TC-WS-01 Vị trí bước và mặc định

**Chuẩn bị:** `multi-repo/`, mới; đã qua **Choose AI**, **Start**, **Repositories**, **Workspace Git**, **Knowledge**, **Rules**.
**Các bước:** Bấm **Continue** ở **Knowledge**.
**Kết quả mong đợi:** bước **Work Source** mở ra (bước 7 trên 9, sau **Rules**, trước **Agent Instructions**). Nút gạt đang chọn **Connect board**. Đoạn mô tả mở đầu "Connect where your team tracks work. Aurox only reads it". Năm thẻ nguồn: **Azure DevOps**, **Jira**, **GitHub**, **GitLab**, **Linear**. Chưa ghi gì.
**Ghi chú:** với `one-repo/` đây là bước 6 trên 8.

### TC-WS-02 Skip · connect later

**Chuẩn bị:** TC-WS-01.
**Các bước:** Chọn **Skip · connect later**. Bấm **Continue**. Mở **Review & Apply**.
**Kết quả mong đợi:** các thẻ nguồn biến mất; một dòng vàng ghi "Skipped. You can connect a board later from Project Setup → Work Source; nothing about boards is written." Danh sách bước hiện **Skipped** màu vàng ở **Work Source**. **Continue** chạy được. Dòng **Board** ở Review ghi "No board connected — skipped".

### TC-WS-03 Continue khi chưa xong

**Chuẩn bị:** TC-WS-01.
**Các bước:** Giữ **Connect board**, chọn **GitHub** rồi bấm **Continue** mà không làm tiếp.
**Kết quả mong đợi:** bạn ở lại bước này. Dòng ở đầu màn ghi "Finish connecting the board, or choose Skip · connect later." Chọn **Skip · connect later** thì **Continue** đi tiếp.

### TC-WS-04 Nguồn được đoán

**Chuẩn bị:** `multi-repo/` có các repo với remote github.com.
**Các bước:** Mở **Work Source**.
**Kết quả mong đợi:** nhãn **Detected** và dòng kiểu "GitHub · the remote of … is …" nêu repo và remote. Thẻ **GitHub** có chữ **Detected**. Chọn **Azure DevOps**: dấu **Detected** vẫn chỉ ở thẻ **GitHub**.
**Ghi chú:** làm lại nếu có repo remote `dev.azure.com` (đoán Azure DevOps) hoặc một gitlab host.

### TC-WS-05 GitHub: tài khoản và Project

**Chuẩn bị:** TC-WS-01, `gh` đã đăng nhập (có quyền `read:project`) bằng tài khoản đọc được ít nhất một GitHub Project, tốt nhất là Project gắn với một repo fixture.
**Các bước:**

1. Chọn **GitHub**.
2. Ở **Saved GitHub accounts** xem danh sách tài khoản. Bấm **Continue with this account**.
3. Ở **Choose what this workspace reads** xem các ô, rồi mở **GitHub Project**.
4. Chọn một Project. Xem các thông tin dưới ô.
5. Bấm **Use this project for this workspace**.
   **Kết quả mong đợi:** bước 1 hiện tài khoản `gh` được chọn, kèm **Matches the repository remote** khi host khớp. Sau bước 2: **Checking access…** rồi sang giai đoạn Board. Sau bước 3: chỉ một ô **GitHub Project** (không có ô repository, không có lựa chọn **None (repository issues)**, không có **Add another team or project**); ô hiện **Loading projects** rồi đầy. Project gắn với repo của workspace nằm trên cùng dưới **Linked to this workspace** và Project đầu tiên đã được chọn sẵn, kèm gợi ý "Projects linked to this workspace's repositories come first." Sau bước 4: số mục ("N items"), "Linked repositories: …" và **Open on GitHub ↗** (mở Project trên trình duyệt). Sau bước 5: khung xanh "This workspace reads <tên Project>" với **Account** ("GitHub · <account>"), **Project** (owner · #số tên), **Items** và **Open on GitHub ↗**, rồi "Read only.", "Saved for this workspace when you apply." Thanh **Account → Board → Ready** có Ready đang sáng.
   **Ghi chú:** nếu chỉ đọc được đúng một Project và không Project nào gắn với repo thì Project đó cũng được chọn sẵn.

### TC-WS-06 Một board, không có Add another

**Chuẩn bị:** Work Source với **Azure DevOps**, **Jira** hoặc **Linear** (xem TC-WS-09, TC-WS-11, TC-WS-12) tới giai đoạn Board, tài khoản có hai project trở lên.
**Các bước:** Đọc giai đoạn Board. Chọn một project (và team hoặc board). Đợi các danh sách tải xong. Bấm **Use this board for this workspace**.
**Kết quả mong đợi:** gợi ý ghi "The one board where your team tracks work in <nguồn>, separate from the repositories in this workspace." Không có **Add another team or project**, không có hàng Scope và không có **×**. Khi mọi ô đã tải xong bạn thấy "N work items readable." (khi nguồn đếm được) và **Open in <nguồn> ↗**, mở board trên trang của nguồn. Nút là **Use this board for this workspace**. Ready ghi **This workspace reads this board** và liệt kê **Account**, **Board**, **Items** và **Open in <nguồn> ↗**.
**Ghi chú:** GitHub cũng đọc một GitHub Project (xem TC-WS-05). Một máy có nhiều tài khoản cùng nguồn là bình thường (ví dụ hai site Jira): mỗi workspace chọn một tài khoản và một board.

### TC-WS-07 Azure CLI chưa đăng nhập directory

**Chuẩn bị:** một Azure DevOps organization mà `az` chưa đăng nhập directory của nó (hỏi lead một organization phù hợp); Work Source ở giai đoạn Account.
**Các bước:** Chọn **Azure DevOps**. Bấm **Add another organization…**. Gõ URL organization. Ở **Sign in with** chọn **Azure CLI (az login)**. Bấm **Test connection**. Chạy lệnh được hiện trong terminal. Bấm **Check again**.
**Kết quả mong đợi:** gợi ý ghi "Azure CLI signs in with the account of the organization’s directory, found from the URL. Sign in to that directory with az login if it asks." Test lỗi với thông báo đỏ dưới ô: "Azure CLI is not signed in to the directory of this organization (…). Sign in to it, or use a personal access token." Thông báo kèm lệnh (`az login --tenant … --allow-no-subscriptions`) và **Check again**. **Save and use for this workspace** bị khóa khi thông báo còn hiện. Sau khi đăng nhập và bấm **Check again**, thông báo biến mất và bạn lưu được.
**Ghi chú:** chưa xác nhận `az` có nhận lệnh này với organization gắn tài khoản Microsoft cá nhân hay không; hãy báo lại điều bạn thấy. Cùng thông báo kèm **Check again** cũng hiện ở danh sách tài khoản khi bạn bấm **Continue with this account** trên tài khoản Azure CLI đã lưu.

### TC-WS-08 Khung Ready và Change

**Chuẩn bị:** TC-WS-05 đã xong, tài khoản có hai GitHub Project.
**Các bước:** Bấm **Change**. Chọn Project kia. Bấm **Use this project for this workspace**.
**Kết quả mong đợi:** **Change** quay về giai đoạn Board với lựa chọn của bạn đã điền. Sau khi dùng, Ready hiện board mới. **Change account** (ở giai đoạn Board) quay về giai đoạn Account.

### TC-WS-09 Azure DevOps: tài khoản Azure CLI

**Chuẩn bị:** một Azure DevOps Services organization bạn đọc được; đã `az login` trên máy test.
**Các bước:** Chọn **Azure DevOps**. Bấm **Add another organization…**. Kiểm **Hosting** là **Services (cloud)**. Gõ **Organization or collection URL**, `https://dev.azure.com/<org>`. Ở **Sign in with** chọn **Azure CLI (az login)**. Bấm **Test connection**. Rồi **Save and use for this workspace**.
**Kết quả mong đợi:** ví dụ trong ô là "https://dev.azure.com/your-organization"; một gợi ý nói Azure CLI đăng nhập bằng tài khoản của directory của organization, tìm từ URL. **Test connection** hiện "Connected as …" và số project đọc được. Sau **Save and use…** giai đoạn Board mở: **Azure DevOps project** → **Team** → **Board**. Quay về danh sách thì tài khoản mới có **Just added**.

### TC-WS-10 Azure DevOps: token và All teams

**Chuẩn bị:** TC-WS-09 giai đoạn Board với tài khoản **Personal access token** (cần quyền Work Items (Read)).
**Các bước:** Ở **Add another organization…** chọn **Personal access token**. Xem gợi ý "Needs the Work Items (Read) scope." và **Create token**. Lưu. Ở giai đoạn Board chọn **All teams**.
**Kết quả mong đợi:** **Create token** mở trang của nguồn trong trình duyệt. Sau **All teams** ô **Board** bị khóa và hiện **Whole project**; **Team** liệt kê các team bạn thuộc về trước ("Teams you belong to come first"). Danh sách Board có **All work items** và board mức story được chọn sẵn.

### TC-WS-11 Jira Cloud

**Chuẩn bị:** một Jira Cloud site và API token.
**Các bước:** Chọn **Jira**, **Add Jira site**. **Jira Cloud** đang chọn: điền **Site URL** (dạng `https://acme.atlassian.net`), **Email**, **API token**. **Test connection**, **Save and use for this workspace**. Ở giai đoạn Board chọn **Jira project** và **Board or filter** (thử **Whole project**, một board và một filter hiện dạng "Filter: <name>").
**Kết quả mong đợi:** có gợi ý về Jira tự host. "Connected as …" sau khi test. Ready liệt kê board.
**Ghi chú:** **Self-hosted**: URL server và personal access token.

### TC-WS-12 Linear

**Chuẩn bị:** một Linear API key.
**Các bước:** Chọn **Linear**, **Add Linear workspace**. Điền **API key** (gợi ý "One key per Linear workspace."). **Test key**, **Save and use for this workspace**. Chọn **Linear team** và **Linear project** (**All projects**).
**Kết quả mong đợi:** nhãn tài khoản là tên Linear workspace; phạm vi hiện "team / project". Ready hiện tài khoản và board.

### TC-WS-13 GitLab với glab

**Chuẩn bị:** thử ba trạng thái: chưa cài `glab`; đã cài nhưng chưa đăng nhập host; đã đăng nhập.
**Các bước:** Chọn **GitLab**, **Add GitLab account**, kiểm **GitLab host** và bấm **Check sign-ins**.
**Kết quả mong đợi:** chưa cài: "glab is not installed. Install it, then sign in."; chưa đăng nhập host: "glab has no sign-in on <host> yet. Run the command in a terminal, then check again." kèm lệnh và **Open terminal at root**; đã đăng nhập: tài khoản hiện trong danh sách và bạn chọn được **GitLab project or group**. Sau này bị đăng xuất: "The GitLab CLI is signed out. Sign in again with glab."

### TC-WS-14 Sai thông tin đăng nhập, form được giữ

**Chuẩn bị:** nguồn có form token (ví dụ Jira).
**Các bước:** Gõ API token sai. Bấm **Test connection**, rồi **Save and use for this workspace**.
**Kết quả mong đợi:** lỗi hiện ngay dưới ô gây lỗi, không ở đầu màn. Trình đọc màn hình đọc lỗi đó. Các ô giữ những gì bạn gõ. Sửa token thì test qua. Không có text credential nào nằm trong workspace trên đĩa (xem TC-WS-17).

### TC-WS-15 Danh sách lỗi và Retry

**Chuẩn bị:** TC-WS-05 giai đoạn Board; tắt mạng sau giai đoạn Account.
**Các bước:** Mở hoặc đổi một ô để danh sách phải tải. Bật mạng lại và bấm **Retry**.
**Kết quả mong đợi:** khi tải ô hiện **Loading…**; lỗi là một thông báo dưới ô kèm **Retry**; **Use this board …** bị khóa. Sau khi **Retry** chạy được, danh sách tải xong.

### TC-WS-16 Dòng Review

**Chuẩn bị:** Work Source đã xong (TC-WS-05), wizard ở **Review & Apply**.
**Các bước:** Đọc dòng **Board**. Bấm **Change**.
**Kết quả mong đợi:** dòng là một dòng: "GitHub · <account> · <Project> · read only" (nguồn khác: nguồn · tài khoản · project / team, rồi read only). **Change** mở lại **Work Source** ở giai đoạn Ready.

### TC-WS-17 Apply ghi board và không ghi bí mật

**Chuẩn bị:** TC-WS-16.
**Các bước:** Bấm **Apply**. Khi xong mở `.workspace/instructions.md`. Tìm trong workspace token hoặc key bạn đã gõ.
**Kết quả mong đợi:** file có phần board với nguồn, tên hoặc địa chỉ tài khoản, một board và read only. Không có password, token hay key nào ở bất cứ đâu trong workspace. Apply lần hai không đổi gì thì không ghi thêm.

### TC-WS-18 Dòng Board ở Overview

**Chuẩn bị:** TC-WS-17 đã xong.
**Các bước:** Mở **Overview**.
**Kết quả mong đợi:** thẻ Workspace có dòng **Board** với nội dung giống dòng Review. Workspace đã bỏ qua bước thì không có dòng **Board**.

### TC-WS-19 Nhóm trong trang cài đặt

**Chuẩn bị:** TC-WS-17 đã xong.
**Các bước:** Mở **Project Setup** và xem **Work Source**.
**Kết quả mong đợi:** tên nguồn, tài khoản, nhãn **Read only**, **Address** (khi tài khoản có), một dòng **Board** (GitHub: một dòng **Project** gồm owner · #số tên). Các nút **Open Tasks**, **Change board** và **Disconnect**. **Open Tasks** mở tab **Board** với work item của board (xem TC-BOARD-04). **Change board** mở wizard ở **Work Source**.

### TC-WS-20 Disconnect và Undo

**Chuẩn bị:** TC-WS-19.
**Các bước:** Bấm **Disconnect**. Xem nhóm và thanh dưới. Bấm **Undo changes** ở nhóm. Bấm **Disconnect** lần nữa rồi **Apply changes**.
**Kết quả mong đợi:** sau **Disconnect** nhóm ghi "No board connected. Connect one to read its stories and tasks in Tasks." kèm **Connect board**, thanh dưới đếm thay đổi; chưa ghi gì. **Undo changes** (và **Redo** trong thông báo) trả board lại. Sau **Apply changes** board biến khỏi `.workspace/instructions.md` và Overview, còn tài khoản vẫn nằm trong **Saved <provider> accounts** ở wizard.

### TC-WS-21 Connect board từ trang cài đặt

**Chuẩn bị:** workspace đã bỏ qua Work Source.
**Các bước:** Mở **Project Setup**. Bấm **Connect board** trong nhóm **Work Source**. Hoàn tất bước, tới **Review & Apply**, rồi **Apply**.
**Kết quả mong đợi:** wizard mở ở **Work Source**. Sau khi apply, nhóm hiện board và Overview hiện dòng **Board**.

### TC-WS-22 Sign-in expired

**Chuẩn bị:** TC-WS-19 với tài khoản dùng token; thu hồi token ở phía nguồn (hoặc đăng xuất `gh`).
**Các bước:** Mở lại **Project Setup**.
**Kết quả mong đợi:** trang mở ngay, không chờ. Nhóm kiểm tra âm thầm, rồi hiện **Sign-in expired** và **Reconnect**. **Reconnect** mở wizard ở **Work Source**. Đăng nhập lại tài khoản đó thì cảnh báo mất.

### TC-WS-23 Finish later giữ bước

**Chuẩn bị:** TC-WS-05 tới giai đoạn Board.
**Các bước:** Bấm **Finish later**. Thoát và mở lại Aurox. Bấm **Finish setup** và vào **Work Source**.
**Kết quả mong đợi:** nguồn, tài khoản và board đã chọn vẫn còn, ở đúng giai đoạn bạn dừng. **Skip · connect later** rồi **Connect board** cũng đem phần đã làm quay lại.

### TC-WS-24 Hai workspace, hai tài khoản

**Chuẩn bị:** hai workspace, hai tài khoản cùng một nguồn (ví dụ hai Jira site, hoặc hai tài khoản GitHub).
**Các bước:** Ở workspace A chọn tài khoản 1. Ở workspace B mở **Work Source**.
**Kết quả mong đợi:** tài khoản 1 hiện **Used by: <A>** trong danh sách của B; B chọn tài khoản 2 và board riêng. A giữ lựa chọn của nó. **Disconnect** ở B không đổi gì ở A.

### TC-WS-25 Update with wizard

**Chuẩn bị:** workspace đã setup xong có board.
**Các bước:** **Update with wizard**; xem danh sách bước; mở **Work Source**; đổi board; sang **Review & Apply**; **Apply**.
**Kết quả mong đợi:** mọi bước đều mở và **Work Source** hiện ✓ (hoặc **Skipped** nếu đã bỏ qua). Bước hiện board đã lưu ở giai đoạn Ready. Chấm xanh đánh dấu bước đã đổi. Chỉ phần board của `.workspace/instructions.md` thay đổi.

### TC-WS-26 GitHub: chưa có Project, hoặc token không đọc được project

**Chuẩn bị:** TC-WS-01 đã chọn **GitHub** và xong giai đoạn Account. Cần (a) một tài khoản chưa có GitHub Project nào, và (b) token `gh` thiếu quyền `read:project` (ví dụ sau `gh auth refresh -h github.com -r read:project`).
**Các bước:**

1. Với tài khoản (a), tới giai đoạn Board.
2. Bấm **Create a project ↗**, tạo một Project trên trình duyệt, quay lại và bấm **Check again**.
3. Với tài khoản (b), tới giai đoạn Board. Chạy lệnh được hiện trong terminal. Bấm **Check again**.
4. Với tài khoản chưa có Project, chọn **Skip · connect later**.
   **Kết quả mong đợi:** sau bước 1: **No GitHub Project for <account> yet** kèm "Aurox reads a GitHub Project as this workspace's board. Create one for your organization, add its issues, then check again. Or choose Skip and connect later.", **Create a project ↗** và **Check again**; **Use this project …** bị khóa. Sau bước 2: Project mới hiện ra và được chọn. Sau bước 3: lỗi dưới ô "The GitHub CLI token cannot read projects. Run `gh auth refresh -h <host> -s read:project` in a terminal, then check again." kèm **Check again**; ô bị khóa. Chạy lệnh rồi **Check again** thì Project tải được. Sau bước 4: bước được bỏ qua và không ghi gì về board.

### TC-WS-27 GitHub: workspace chỉ lưu với repository

**Chuẩn bị:** một workspace đã lưu từ trước với GitHub và phạm vi là một repository (kiểu lựa chọn cũ, chưa có Project).
**Các bước:**

1. Mở tab **Board**.
2. Bấm **Choose a project**.
3. Mở **Project Setup** và xem nhóm **Work Source**.
   **Kết quả mong đợi:** sau bước 1: "Choose a GitHub Project in Project Setup" kèm "This workspace was connected to a repository. A workspace reads one GitHub Project as its board now." và **Choose a project**. Sau bước 2: Project Setup mở ở **Work Source** để bạn chọn Project. Sau bước 3 (khi chưa chọn): cảnh báo "Choose a GitHub Project in Project Setup. This workspace was saved with a repository only." và **Choose a project**. Sau khi apply một Project, nhóm hiện dòng **Project** (owner · #số tên) thay cho **Scope 1**, và dòng đầu tab Board là "GitHub · @account · <tên Project> · read only".
   **Ghi chú:** khi đã lưu một GitHub Project, **Open Tasks** và tab **Board** chạy như TC-WS-19 và TC-BOARD-04.

### TC-WS-28 Workspace đã lưu với nhiều board

**Chuẩn bị:** một workspace có `.workspace/instructions.md` lưu hai scope trở lên trên một kết nối (workspace Azure DevOps hoặc Jira từ trước khi đổi sang một board). Nếu chưa có, hỏi lead.
**Các bước:**

1. Mở tab **Board**.
2. Bấm **Open Project Setup**.
3. Nhìn tab **Work Source**. Chọn board thứ hai.
4. Bấm **Apply changes**, rồi mở `.workspace/instructions.md`.
5. Lặp lại 1–3, rồi bấm **Discard**.
   **Kết quả mong đợi:** sau 1: tab đọc board đầu và một thanh cảnh báo ghi "This workspace was saved with 2 boards; showing the first." kèm **Open Project Setup**; không có chip scope. Sau 2: Project Setup mở ở **Work Source**. Sau 3: cảnh báo "This workspace was saved with 2 boards" kèm "A workspace reads one board now. Choose the one to keep; Apply changes writes only that board.", các board là nút radio, board đầu có nhãn **First saved** và đã được chọn sẵn, cạnh mỗi board có số mục khi nguồn đếm được. Tab có chấm xanh và thanh **Apply changes** đã đếm một thay đổi, trước khi bạn bấm gì. Chọn board thứ hai thì lựa chọn chuyển sang đó. Sau 4: file chỉ còn đúng một board, board bạn chọn, và tab **Board** không còn cảnh báo. Sau 5: file giữ nguyên như đã lưu, vẫn có cả hai board.
   **Ghi chú:** không có nút **Keep this board**; lựa chọn chính là thay đổi chưa áp dụng.

### TC-WS-29 Azure DevOps: URL không khớp Hosting

**Chuẩn bị:** Work Source ở giai đoạn Account, nguồn **Azure DevOps**. Không cần organization thật: không lưu gì cả.
**Các bước:**

1. Bấm **Add another organization…**. Để **Hosting** ở **Server (self-hosted)**. Dán `https://dev.azure.com/acme` vào ô URL.
2. Nhìn dưới ô và các nút. Bấm **Switch to Services (cloud)**.
3. Xóa ô, gõ `https://dev.azure.com/acme` từng ký tự. Quan sát khung trong lúc gõ.
4. Với **Hosting** là **Services (cloud)**, thay URL bằng `https://tfs.example.com/tfs/DefaultCollection`. Bấm **Switch to Server (self-hosted)**.
5. Với **Services (cloud)** đang chọn và đã gõ token, dán URL server rồi bấm nút đổi. Lặp lại khi chưa gõ token.
6. Gõ `abc` vào ô URL.
   **Kết quả mong đợi:** sau 1: hiện khung "This is an Azure DevOps Services (cloud) address. Server (self-hosted) is for your own Azure DevOps Server." kèm **Switch to Services (cloud)**; **Test connection** và **Save and use for this workspace** bị khóa. Sau 2: **Hosting** thành **Services (cloud)**, URL giữ nguyên, khung biến mất, nút mở khóa, và có thông báo ngắn "Hosting switched to Services (cloud)." Sau 3: khung không nhấp nháy khi bạn gõ `dev.az…`; chỉ hiện sau một nhịp dừng nếu địa chỉ vẫn không khớp. Sau 4: khung "This looks like an Azure DevOps Server address. Services (cloud) is for dev.azure.com organizations." kèm **Switch to Server (self-hosted)**; đổi xong URL giữ nguyên. Sau 5: có token thì chuyển sang Services chọn **Personal access token** và giữ token; chưa có token thì chọn **Azure CLI (az login)**. Sau 6: không có khung, không khóa.
   **Ghi chú:** Aurox không tự đổi. `*.visualstudio.com` tính là Services. Loại URL chỉ đọc từ chuỗi, không gọi mạng.

### TC-WS-29 Key được lưu ở đâu

**Chuẩn bị:** workspace có tài khoản dùng token (Jira hoặc Azure DevOps), đã Apply (TC-WS-17).
**Các bước:**

1. Tìm đoạn token trong thư mục workspace, kể cả `.workspace/instructions.md`.
2. Xem nơi Aurox giữ các key đã lưu: thư mục `~/.aurox`, và keychain hoặc kho credential của máy.
3. Trên Linux không có keyring, lặp lại bước 2 và xem quyền của file và log.
   **Kết quả mong đợi:** token không có trong workspace. Nó nằm trong kho bảo mật của máy, hoặc khi không có keyring thì nằm trong file chỉ bạn đọc được (quyền 0600) kèm cảnh báo trong log.
   **Ghi chú:** giống cách `gh` và `az` giữ key. **Disconnect** chỉ gỡ board khỏi workspace này.
