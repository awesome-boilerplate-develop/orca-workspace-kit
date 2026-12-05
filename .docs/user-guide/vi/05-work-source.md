# Work Source

## Dùng để làm gì

**Work Source** nối Aurox với nơi team theo dõi công việc: Azure DevOps, Jira, GitHub, GitLab hoặc Linear. Đây là board chứa story và ticket, không phải các repo trong workspace.

- Aurox chỉ **đọc** board. Không bao giờ ghi ngược lại.
- Sau khi apply, tab [Board](09-board.md) hiện các work item của board bạn đã nối, chỉ đọc.
- Bước này tùy chọn. Bạn có thể bỏ qua bây giờ và nối sau.

## Khi nào dùng

- Team để story và task trên board và bạn muốn xem chúng cạnh code.
- Bạn làm cho nhiều công ty trên một máy và mỗi workspace cần board và tài khoản riêng.

## Bước này nằm ở đâu

**Work Source** nằm ngay sau **Docs** và trước **Agent Instructions**. Xem danh sách bước ở [Thêm workspace và thiết lập](01-add-workspace-and-wizard.md).

## Nối một board

1. Mở bước **Work Source**. Đầu màn có mô tả bước này làm gì. Nếu Aurox đoán được nguồn từ remote của một repo, dòng **Detected** cho biết nguồn nào và vì sao, ví dụ remote nó thấy.
2. Dùng nút gạt **Skip · connect later | Connect board**. Khi vào bước, **Connect board** đang được chọn. Chọn **Skip · connect later** là bỏ qua bước (xem [Bỏ qua](#bỏ-qua)).
3. Chọn nguồn: **Azure DevOps**, **Jira**, **GitHub**, **GitLab** hoặc **Linear**. Thẻ của nguồn đoán được có chữ **Detected**.
4. Đi qua ba giai đoạn trên thanh **Account → Board → Ready**.

### 1 · Account

Bạn thấy **Saved <provider> accounts** và dòng "Pick the account this workspace uses, or add another." Tài khoản được lưu trên máy này và dùng chung cho mọi workspace. Mỗi workspace chỉ nhớ nó dùng tài khoản nào và đọc gì.

- Tài khoản khớp remote của repo được chọn sẵn và có nhãn **Matches the repository remote**.
- Dòng **Used by: …** chỉ cho biết workspace khác nào đang dùng tài khoản đó.
- Bấm **Continue with this account**. Aurox hiện **Checking access…** rồi sang giai đoạn sau nếu đọc được board.

Muốn dùng tài khoản chưa có trong danh sách, bấm **Add another …** ở cuối danh sách (ví dụ "Add another organization…"). Form tùy theo nguồn:

| Nguồn            | Bạn cung cấp                                                                                                                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Azure DevOps** | **Hosting**: **Services (cloud)** hoặc **Server (self-hosted)**. **Organization or collection URL** (tự điền từ remote khi được). **Sign in with** **Azure CLI (az login)** hoặc **Personal access token** (cần quyền Work Items (Read)). |
| **Jira**         | **Jira Cloud**: **Site URL**, **Email** và **API token**. **Self-hosted**: URL server và một personal access token.                                                                                                                       |
| **GitHub**       | Các tài khoản của GitHub CLI (`gh`) trên máy, kể cả GitHub Enterprise. Đăng nhập bằng `gh` trong terminal rồi bấm **Check sign-ins**.                                                                                                     |
| **GitLab**       | Các tài khoản của GitLab CLI (`glab`), kể cả GitLab tự host. Đăng nhập bằng `glab` rồi kiểm tra lại.                                                                                                                                      |
| **Linear**       | Một **API key** cho mỗi Linear workspace.                                                                                                                                                                                                 |

Cạnh ô token có **Create token** để mở trang của nguồn. Khi một máy dùng cho nhiều công ty, mỗi Azure organization một token dễ hơn dùng Azure CLI.

Form có hai nút:

- **Test connection** chỉ kiểm tra. Chạy được thì hiện "Connected as …".
- **Save and use for this workspace** kiểm tra nếu chưa, lưu tài khoản trên máy, chọn cho workspace này và sang giai đoạn sau. Tài khoản mới có nhãn **Just added**.

**Back to accounts** quay về danh sách.

### 2 · Board

Bạn thấy **Choose what this workspace reads**. Các ô là project hoặc team **trên board**, không phải repo. Nhãn ô ghi tên nguồn (ví dụ **Azure DevOps project**, **Jira project**).

Danh sách tải từ tài khoản, từ ô trên xuống ô dưới: đổi project thì danh sách team tải lại. Đang tải hiện **Loading…**. Tải lỗi thì có thông báo dưới ô kèm **Retry**. Ô chỉ có một lựa chọn thì tự chọn, và Aurox chọn sẵn project khớp remote của repo.

| Nguồn        | Các ô                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------- |
| Azure DevOps | **Azure DevOps project** → **Team** (**All teams** đọc cả project và khóa ô **Board**) → **Board** |
| Jira         | **Jira project** → **Board or filter** (**Whole project** đọc tất cả)                              |
| GitHub       | Một ô **GitHub Project** (xem bên dưới)                                                            |
| GitLab       | **GitLab project or group**                                                                        |
| Linear       | **Linear team** → **Linear project** (**All projects**)                                            |

Để ô hẹp hơn ở lựa chọn đầu tiên thì đọc cả project.

**GitHub đọc một GitHub Project.** GitHub chỉ có một ô, **GitHub Project**, không có ô repository. Danh sách là các Project tài khoản đọc được, gom theo organization hoặc user. Project gắn với repo của workspace này nằm trên cùng, dưới **Linked to this workspace**, và Project đầu tiên được chọn sẵn. Chọn một Project thì bạn thấy số mục, các repo gắn với nó và **Open on GitHub ↗**. Bấm **Use this project for this workspace** để đi tiếp. Đọc issue của riêng một repo không còn là lựa chọn nữa.

- Nếu token của GitHub CLI không đọc được project, dưới ô có thông báo "The GitHub CLI token cannot read projects. Run" kèm một lệnh (`gh auth refresh … -s read:project`), rồi "in a terminal, then check again." Chạy lệnh đó, rồi bấm **Check again**.
- Nếu tài khoản chưa có Project nào, bạn thấy **No GitHub Project for <account> yet**. Bấm **Create a project ↗**, thêm issue của bạn, rồi bấm **Check again**. Hoặc chọn **Skip · connect later**.

**Nhiều phạm vi, một tài khoản** (trừ GitHub: một workspace đọc một GitHub Project). Bấm **Add another team or project** để thêm Scope 2, Scope 3… Hàng mới bắt đầu ở một lựa chọn mà các hàng trên chưa dùng. Bấm **×** (**Remove scope N**) để bỏ một phạm vi; nút hiện khi có từ hai phạm vi. Cùng một phạm vi hai lần chỉ tính một. **Change account** quay về giai đoạn 1.

Khi mọi ô đã tải xong và tài khoản đọc được board, bấm **Use this scope for this workspace** (**Use these scopes for this workspace** khi có nhiều). Khi đã có một lựa chọn đầy đủ, bạn cũng có thể bấm **Continue** luôn.

### 3 · Ready

Một khung xanh ghi **This workspace reads this scope** (hoặc **This workspace reads N scopes**). Với GitHub, khung ghi **This workspace reads <tên Project>** và liệt kê **Account**, **Project** (owner, số và tên), **Items** và **Open on GitHub ↗**. Khung liệt kê **Account**, từng phạm vi và "N work items readable." (chỉ khi nguồn đếm được). Khung cũng ghi "Read only." và "Saved for this workspace when you apply." Bấm **Change** để quay lại sửa phạm vi.

## Bỏ qua

Chọn **Skip · connect later**. Bước có nhãn **Skipped** màu vàng trong danh sách bước và một dòng ghi chú: "Skipped. You can connect a board later from Project Setup → Work Source; nothing about boards is written." Chọn lại **Connect board** thì phần bạn đã làm quay lại.

## Khi bấm Continue

**Continue** không bao giờ bị khóa. Nếu bạn chọn **Connect board** mà chưa xong, một dòng báo "Finish connecting the board, or choose Skip · connect later." Hãy hoàn tất ba giai đoạn hoặc chọn **Skip**.

## Review & Apply

- **Review** có dòng **Board** với một dòng tóm tắt, ví dụ "Azure DevOps · account · project / team; … · read only". Bước bị bỏ qua thì ghi "No board connected — skipped". **Change** mở lại bước.
- **Apply** lưu lựa chọn board vào cài đặt của workspace, trong `.workspace/instructions.md`: nguồn, tên hoặc địa chỉ tài khoản và các phạm vi. **Không có password, token hay key nào được ghi vào workspace.** Chúng nằm trong kho bảo mật của máy.
- Trang **Overview** hiện dòng **Board** trên thẻ Workspace khi đã nối board.

## Đổi sau này

Sau khi setup, mở **Project Setup** và tìm nhóm **Work Source**. Nhóm hiện nguồn, tài khoản, nhãn **Read only** và từng phạm vi. Với GitHub thì hiện một dòng **Project** thay cho phạm vi.

- **Open Tasks** mở tab [Board](09-board.md) của workspace này.
- **Change board** mở wizard ở bước **Work Source**.
- **Disconnect** chỉ gỡ board khỏi workspace **này**. Tài khoản vẫn được lưu trên máy cho workspace khác. Chưa ghi gì cho tới khi bấm **Apply changes**.
- Workspace GitHub đã lưu từ trước chỉ với một repo thì hiện "Choose a GitHub Project in Project Setup. This workspace was saved with a repository only." kèm nút **Choose a project**. Tab [Board](09-board.md) cũng báo như vậy cho tới khi bạn chọn Project.
- Chưa có board? Nhóm hiện "No board connected. Connect one to read its stories and tasks in Tasks." kèm **Connect board**.
- Nếu đăng nhập đã lưu không còn dùng được, bạn thấy **Sign-in expired** và **Reconnect**. Đăng nhập lại một tài khoản đã lưu thì mọi workspace dùng nó đều chạy lại.

**Undo changes** ở đầu nhóm trả step về giá trị đã lưu, giống các nhóm khác ([Trang cài đặt](07-settings-and-update.md)). **Update with wizard** cũng có bước này.

## Mẹo và giới hạn

- Chỉ đọc. Bạn không tạo hay sửa work item từ Aurox được.
- Một workspace có **một** tài khoản của **một** nguồn, tối đa 20 phạm vi (GitHub: đúng một GitHub Project).
- Tab [Board](09-board.md) hiện các work item, chỉ đọc. Kanban, "My work" và cache offline sẽ có sau.
- Remote host qua SSH chưa được hỗ trợ.

## Vấn đề thường gặp

- **"Finish connecting the board, or choose Skip · connect later."** Bước chưa xong. Hoàn tất hoặc bỏ qua.
- **GitHub báo "gh has no account on <host> yet".** Chạy lệnh được hiện trong terminal, rồi bấm **Check sign-ins**. Dùng **Open terminal at root** nếu muốn terminal ngay trong workspace.
- **GitLab báo "glab is not installed. Install it, then sign in."** Cài GitLab CLI, đăng nhập rồi kiểm tra lại. "The GitLab CLI is signed out. Sign in again with glab." cũng vậy: đăng nhập lại.
- **Danh sách không tải.** Bấm **Retry** dưới ô. Kiểm tra mạng hoặc đăng nhập lại.
- **Test báo lỗi.** Thông báo nằm ngay dưới ô gây lỗi, và form giữ những gì bạn đã gõ để bạn sửa rồi thử lại.
- **Sign-in expired.** Bấm **Reconnect** trên trang cài đặt.
