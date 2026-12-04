# Orca Project Workflow · Incremental Fork

Đặc tả sản phẩm · Phase 1 đã chốt theo spec riêng · Phase 2–5 chờ review từng chức năng

**Hướng đã chọn** · Dùng [Orca Workspace Kit](https://github.com/awesome-boilerplate-develop/orca-workspace-kit), fork của [Orca upstream](https://github.com/stablyai/orca), làm ứng dụng desktop. Fork **chỉ có chế độ workflow**: giao diện gốc của Orca được thay ở những chỗ workflow cần, phần còn lại giữ nguyên. Mốc giao diện: [Prototype](workspace-kit-prototype.html) cho app shell, Add Workspace, Project Setup và Overview; [HTML final](workspace-kit-orca-workflow-final-sample.html) cho Board, Story Plan, Local Board, Handoff. Prototype và HTML final là bản xem tạm UI: chỉ chốt luồng, bố cục, nội dung và trạng thái; giao diện thật theo [STYLEGUIDE](../../docs/STYLEGUIDE.md), token và primitive shadcn của Orca. Các quyết định chi tiết được review theo từng chức năng trước khi triển khai. Tiến độ và phần cần brainstorm tiếp nằm ở [progress.md](../progress.md).

**Nguồn tham chiếu** · Bố cục app đã đối chiếu với Orca đang chạy. Các đường dẫn mã nguồn trong tài liệu đã được kiểm tra ở [upstream a203f84](https://github.com/stablyai/orca/tree/a203f84f97bc373ac6b0187237204c0549d94331). Đối chiếu lại ở commit thực tế sẽ dùng để triển khai.

## 1. Thành quả mà người dùng cần

Trong một workspace nhiều repo, member nhận một story, phân tích với Claude Code hoặc Codex, chốt kế hoạch, giao các bước cho đúng repo và quay lại làm tiếp từ một phiên khác. Ở cuối luồng cần lần được **work item và revision → kết luận đã chốt → local task → checkout và phiên → kết quả hoặc blocker**.

Một **workspace** là folder gốc do member chọn, được thêm vào Orca thành một Repo ở root (git hoặc folder). Có hai kiểu: **nhiều repo** (root là folder thường hoặc chứa repo con) và **một repo** (root chính là repo của team). Repo con được đăng ký với Orca như project bình thường và dùng để sửa, chạy hoặc chỉ tra cứu. Agent luôn chạy ở root nên thấy được tài liệu và skill dùng chung.

Phần của workflow nằm trong hai folder ở root: **`.workspace/`** là setting (`instructions.md` gồm cấu hình và chỉ dẫn cho agent, cùng `rules/`), **`.personal-docs/`** là tài liệu cá nhân (story, analysis, plan, NOW.md, evidence). `AGENTS.md` ở root có một khối Orca yêu cầu agent đọc `.workspace/instructions.md` trước. Workflow không ghi gì khác vào repo con.

Một **work item** đến từ một nguồn ngoài hoặc từ dữ liệu đã import. Một **local task** là một bước thuộc plan đã duyệt. Một **attempt** là một lần chạy hoặc kiểm chứng task. Định danh workspace, repo, worktree và phiên lấy từ Orca khi Orca đã có định danh tương ứng.

Mô hình đích gồm nhiều workspace (mỗi workspace một tab), một nguồn công việc cho mỗi workspace, Story Plan và Local Board. Phiên làm việc và truy cập file đi qua Orca gốc. Phạm vi ban đầu là desktop local; remote host dùng cùng luồng qua runtime của Orca. UI dùng tiếng Anh, dữ liệu story và trao đổi giữ ngôn ngữ gốc.

## 2. Danh mục giao diện cần duyệt

**Spec theo chức năng đã chốt** · [Workspace Tabs + Khôi phục ngữ cảnh](2026-11-30-workspace-tabs-context.md) (1.1, 1.3) · [Thanh trái, menu workflow, Overview](2026-11-30-sidebar-overview.md) (1.4–1.6) · [Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md) (1.2, 1.7–1.9, 1.11 phần đăng ký repo con, phần kết nối của 5.4–5.5e) · [Story và Analysis](2026-11-30-story-analysis.md) (Phase 2, 2.1–2.9). Mục 3 dưới đây tóm tắt; chi tiết và nghiệm thu nằm trong các spec đó.

- **Prototype · App shell và setup** — [Mở prototype](workspace-kit-prototype.html). Bắt đầu ở workspace **A1H**. Bấm **+** để thêm workspace và đi qua Project Setup.

- **Final · Workspace Workflow** — [Mở HTML final](workspace-kit-orca-workflow-final-sample.html). Mốc cho Board, Story Plan, Local Board và Handoff. Phần header, thanh trái, Add Workspace và Project Setup trong bản này đã được thay bằng prototype. Bản này bắt đầu tại **Story #1001** ở **Sample Workspace**.
- **V1 · Project Docs / Story Folder** là mốc bố cục cho **Story Plan → Local Tasks** và **Local Board**. Bản final đã đưa hai màn này vào cùng luồng.
- **Dữ liệu xem thử** gồm **Sample Workspace** với Azure DevOps, story **#1001 · Checkout · Address Validation**, task nguồn **#1002**, các repo `storefront-web`, `checkout-e2e`, `checkout-test-tools`; và **Commerce Portal** với Jira **STORE-762 · Apply a discount code**. Kết nối, repo, chat, kết quả và file trong HTML đều là mô phỏng.

**Đường đi để duyệt bản final** · **Board** → **Analyze & Plan** → **Analyze with Codex / Claude Code** → **Use Analysis** → **Save Analysis** → **Create Draft Plan** → **Approve & Create Local Tasks** → **Local Board** → bấm thẻ để chọn đúng task trong **Story Plan → Local Tasks**. Từ đó dùng **Open Story Folder** để xem Markdown trong editor hoặc mở agent từ task Ready. Trên header, chuyển sang workspace Jira để kiểm việc tách ngữ cảnh. Để duyệt kết nối, mở **Manage Connection** trong **Board** hoặc **Project Setup → Work Source**. Một workspace mới có **Connect Board**. Dùng **Use Sample Details** để xác minh mô phỏng và chọn phạm vi.

### Phần giữ, phần mở rộng và nội dung riêng

| Khu vực Orca                       | Quyết định UI                                                             | Phần của workflow                                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Header Orca**                    | Giữ điều khiển cửa sổ ở cột trái như Orca.                                | Hàng tab workspace và dấu **+** ở đầu cột giữa. Work tabs ở hàng thứ hai. **+** gọi picker folder gốc để Add Workspace.                                                                                       |
| **Thanh trái của Orca**            | Giữ **Search**, **Bots** và Settings/Help ở chân.                         | Menu workflow thay chỗ section Projects. Các mục gốc khác (Projects, Tasks, Artifacts, Skills, Automations…) bị bỏ. Mục chưa tới phase thì ẩn.                                                                |
| **Tasks**                          | Giữ trang Tasks và các tích hợp tracker native.                           | Thêm Azure DevOps khi đến phase provider. Board dùng tab/phạm vi nguồn trong Tasks. Mở story bằng **Analyze & Plan**. Mục **Board** ở thanh trái dẫn vào bề mặt **Tasks**, có tab **Tasks** ở hàng work tabs. |
| **Vùng làm việc giữa**             | Giữ hàng work tabs và cơ chế mở/đóng tab.                                 | Nội dung riêng gồm **Story Plan**, **Local Board**, **Handoff**. Chúng xuất hiện trong tab công việc khi người dùng mở. Form **Use Analysis** dùng dialog trên phiên.                                         |
| **Claude Code, Codex và Terminal** | Giữ picker, native chat/terminal, tab và launcher.                        | Thêm ngữ cảnh story/task, repo, nút quay về story hoặc ghi kết quả.                                                                                                                                           |
| **Panel phải**                     | Giữ **Explorer, Agents, Source Control, Checks** và nút ẩn/hiện của Orca. | Mở đúng thư mục, phiên hoặc repo bằng native action. Không nhân đôi các panel.                                                                                                                                |
| **Project Docs**                   | Giữ Explorer và native editor cho đọc file.                               | `.personal-docs/` cùng nút **Open Story Folder**. Nút chọn story folder trong Explorer, file mở trong editor tab.                                                                                             |
| **Project (Repo)**                 | Giữ cơ chế Repo, worktree, Source Control của Orca.                       | Workspace là một Repo ở root. Repo con đăng ký như project bình thường nhưng không hiện thành danh sách. Project cũ tự thành tab workspace lần đầu mở fork.                                                   |

Thanh trái chỉ còn Search, Bots, menu workflow và Settings. Các màn workflow (Overview, Story Plan…) mở như một work tab cùng các tab native, còn Explorer, Agents, Source Control và Checks tiếp tục dùng panel gốc, dùng chung cho mọi workspace.

| Màn hoặc khu vực                   | Cần thấy                                                                                                                                                                                                                                                                                       | Tương tác cần duyệt                                                                                                                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **App shell Orca**                 | Hàng tab workspace ở đầu cột giữa, work tabs ở hàng thứ hai. Thanh trái có Search, Bots, menu workflow, Settings. Panel Orca ở bên phải.                                                                                                                                                       | Đổi workspace rồi quay lại đúng màn hoặc phiên. Dấu chấm khi agent chờ trả lời. Đóng tab khi còn phiên chạy thì hỏi xác nhận. Dấu **+** ở hàng work tabs mở tab công việc.                        |
| **Workspace Entry**                | Project đang mở ở header và hành động Analyze Story trong vùng làm việc.                                                                                                                                                                                                                       | Mở story từ hành động workspace hoặc từ Tasks.                                                                                                                                                    |
| **Add Workspace và Project Setup** | Work tab Project Setup có hướng dẫn: Phase 1 nhiều repo 9 bước (Choose AI → Start → Repositories → Workspace Git → Rules → Docs → Work Source → Agent Instructions → Review & Apply), một repo 8 bước (Local files thay Workspace Git, không có Start); Work Source vào Phase 1 từ 2026-12-04. | Chat với AI để mô tả workspace. Không ghi gì cho tới Apply. Finish later giữ câu trả lời. Setup xong, Project Setup là trang cấu hình: mỗi config là một form sửa tại chỗ, Apply changes mới ghi. |
| **Connect Board**                  | Bước Work Source của Project Setup, hoặc dialog từ Board: chọn Azure DevOps hoặc Jira, xác minh, chọn phạm vi đọc. Tự gợi ý từ remote của repo.                                                                                                                                                | Nếu đã kết nối, dùng **Manage Connection**. Skip được và kết nối sau. Cancel hoặc xác minh lỗi giữ nguồn đang dùng.                                                                               |
| **Board**                          | List/Kanban cùng dữ liệu. Bộ lọc My Work, source và trạng thái kết nối. Ticket hiện AC, parent và revision khi có.                                                                                                                                                                             | Azure DevOps và Jira dùng cùng bố cục. Mở story từ ticket. Mở bản cached rõ ngày lấy.                                                                                                             |
| **Story Intake và Analysis**       | Story, AC, snapshot, gap và khu vực ghi chú. Nút Analyze with Claude Code/Codex.                                                                                                                                                                                                               | Xem ngữ cảnh gửi đi, trao đổi với agent, xem trước và chọn **Use Analysis**.                                                                                                                      |
| **Agent session**                  | Phiên phân tích hoặc thực thi nằm ở hàng tab làm việc. Thấy story/task, repo và thư mục chạy.                                                                                                                                                                                                  | Quay về Story Plan, mở lại phiên, chuyển workspace. Hiện lối tiếp tục nếu agent chưa nhận prompt.                                                                                                 |
| **Draft Plan**                     | Các task Implement, Test, Review và repo đích. Hiện phụ thuộc, blocker và đầu ra.                                                                                                                                                                                                              | Sửa plan, xác nhận repo hoặc checkout, rồi **Approve & Create Local Tasks**.                                                                                                                      |
| **Approved Plan và Local Board**   | Cùng task ID, repo và trạng thái Ready, Running, Waiting, Done.                                                                                                                                                                                                                                | Lọc theo repo, mở chi tiết blocker, xem vì sao Review chưa sẵn sàng.                                                                                                                              |
| **Task Launch và Results**         | Preview repo, checkout/worktree, agent, context và đầu ra. Checkpoint để ghi kết quả.                                                                                                                                                                                                          | Chọn đích, mở hoặc resume phiên, ghi pass/fail/blocked qua cùng task.                                                                                                                             |
| **Evidence và Handoff**            | Kết quả theo task và snapshot. Bàn giao có việc tiếp theo, đang chờ ai và link đọc tiếp.                                                                                                                                                                                                       | Mở kết quả hoặc phiên từ Handoff. Nhận ra evidence cũ khi code đã thay đổi.                                                                                                                       |
| **Project Docs và Story Folder**   | .personal-docs/ trong Explorer native, Markdown trong editor tab.                                                                                                                                                                                                                              | Mở thư mục từ Story Plan, chọn file trong Explorer hoặc mở Markdown trực tiếp.                                                                                                                    |
| **Panel phải của Orca**            | **Explorer · Agents · Source Control · Checks**, cùng nút ẩn/hiện.                                                                                                                                                                                                                             | Duyệt cây file, danh sách phiên, diff và trạng thái kiểm chứng. Dùng panel gốc khi kết hợp với fork.                                                                                              |

Khi duyệt UI, ghi vấn đề theo **màn · thao tác · kết quả mong muốn**. Chốt đường đi chính và các trạng thái trống/chờ trước khi viết plan.

## 3. Hành vi giao diện theo từng màn

Các mã dưới đây dùng để tham chiếu trong plan và khi review. Mở màn tương ứng bằng điều hướng của bản Final. Mục **Chưa minh họa** ghi hành vi cần review bổ sung trước khi thực hiện.

### W01–W04 · App shell, thêm workspace và setup

Đã chốt. Phần dưới là tóm tắt; hành vi đầy đủ và nghiệm thu nằm trong các spec theo chức năng.

**W01 · Header, thanh trái và menu workflow** · [Workspace Tabs](2026-11-30-workspace-tabs-context.md), [Thanh trái + Overview](2026-11-30-sidebar-overview.md)

- Hàng tab workspace ở đầu cột giữa, mỗi tab là một workspace. Tab đang mở được tô nổi, có dấu chấm khi agent chờ trả lời, nhãn host với remote, nhãn **Setup** khi chưa setup xong. Tên trùng thì kèm thư mục cha. Nhiều tab thì có menu `»`. Thư mục không còn tồn tại thì có màn Folder not found với Locate… và Remove from tabs.
- Work tabs nằm ở hàng thứ hai. Màn workflow mở thành một work tab.
- Thanh trái: **Search** (tìm trên mọi workspace như Orca), **Bots**, menu workflow (**Overview** · Intake: **Board** · Execution: **Story Plan**, **Local Board**, **Sessions**, **Handoff** · **Project Docs** · **Project Setup**), Settings/Help ở chân. Mục chưa tới phase thì ẩn.
- Chuyển workspace thì mở lại worktree dùng gần nhất và mục menu đã chọn của workspace đó. Panel phải dùng chung. Restart mở lại đúng chỗ cũ.

**W02 · Add Workspace** · [Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md) mục 2

- **+** mở picker folder gốc. Folder đã là workspace thì chuyển sang tab đó. Folder mới thì thêm Repo ở root, xác định kiểu workspace, tạo tab nhãn **Setting up** và mở work tab Project Setup. Không ghi gì cho tới khi Apply.

**W03 · Project Setup** · [Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md) mục 3

- Project Setup là một work tab, không phải hộp thoại, bắt buộc dùng AI (agent đang bật trong Orca). Phase 1 nhiều repo 9 bước: Choose AI (bắt buộc có agent, chưa có thì hướng dẫn cài) → Start (quét + chat) → Repositories → Workspace Git → Rules (tùy chọn) → Docs → Work Source (tùy chọn) → Agent Instructions → Review & Apply. Một repo 8 bước: Choose AI → Repository → Local files → Rules → Docs → Work Source → Agent Instructions → Review & Apply. Review tóm tắt, nút Change mở lại đúng bước.
- AI hiểu và đề xuất, Orca thực thi sau khi member duyệt. Continue không bị khóa im lặng. Đi khỏi tab thì tự dừng và giữ câu trả lời. Apply chạy nền được.
- Setup xong, **Project Setup** thành trang cấu hình: mỗi config là một form sửa tại chỗ, gom thay đổi rồi **Apply changes** mới ghi. Wizard thu lại thành nút **Run guided setup again**.

**W04 · Overview** · [Thanh trái + Overview](2026-11-30-sidebar-overview.md) mục 4

- Banner Finish setup khi setup dở. Thẻ **Continue** (story đang làm, next step, waiting on, phiên gần nhất) từ Phase 2. Thẻ **Workspace** (root, Git, agent, rules, team docs, board, repo theo role). Phase 1 có thẻ **Get started**.

### B01–B04 · Board trong Tasks

| Mã                  | Dữ liệu và điều khiển                                                                                                                                                     | Đường đi hoặc trạng thái                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **B01 · List**      | Header hiện provider, project/team, phạm vi và lần sync. Có List, Kanban, My Work và tìm theo key/title. Hàng item có key, title, state, assignee và parent nếu đọc được. | Chọn hàng mở chi tiết có link gốc và AC/revision. CTA **Analyze & Plan** cho story mới, **Open Draft Plan** nếu còn draft, **Open Story Plan** khi đã duyệt. |
| **B02 · Kanban**    | Dùng cùng query và filter với List. Cột lấy từ mapping nguồn nếu có. Thẻ không làm đổi dữ liệu provider khi kéo giữa cột ở chế độ đọc.                                    | Chọn card mở cùng chi tiết của List. Chuyển view giữ filter. Khi chỉ có trạng thái và thiếu mapping, ghi rõ đang nhóm theo status.                           |
| **B03 · Jira**      | Giữ khung Board, hiển thị provider và key như STORE-762. Dữ liệu Jira có thể có sub-task/parent hoặc item độc lập.                                                        | Workflow mở story bằng cùng CTA, lưu ID nguồn ổn định dù key hiển thị thay đổi.                                                                              |
| **B04 · No Source** | Header và danh sách trống có hướng dẫn **Connect Board** hoặc **Add Item** nếu policy project cho phép.                                                                   | Mở cùng dialog kết nối như trong Project Setup hoặc nhập một item local. Mở snapshot đang lưu vẫn giữ nhãn cached.                                           |

- **My Work** lọc theo member đã xác minh. Khi bật quy tắc theo task con, Board có thể hiện story cha nếu member được giao task con của story đó. Hiện nguồn assignment và quan hệ gốc trong chi tiết.
- **Theo spec** · Nếu không đọc được parent, hiện **Parent Unavailable** và yêu cầu xác nhận scope trước khi phân tích. Offline giữ snapshot, thời gian sync và lối mở nguồn khi online. Auth lỗi chỉ đổi badge kết nối. Lớp dữ liệu đã import vẫn dùng được.
- **Chưa minh họa** · Chi tiết item độc lập trước khi vào Story Plan, tìm key/title, cached/offline/pagination và chỉnh mapping cột.

### C01–C05 · Connect Board

> **Đã chốt một phần** · Phần kết nối (chọn nhà cung cấp, verify, chọn scope, lưu kết nối) cũng chạy như bước **Work Source** trong Project Setup, tự gợi ý từ remote của các repo. Xem [Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md) mục 3.7.

| Mã                                          | Màn và dữ liệu                                                                                                                                                                          | Hành vi                                                                                                                                                                                                            |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **C01 · Connect Board / Manage Connection** | Dialog gắn với workspace đang mở. Chọn **Azure DevOps** hoặc **Jira**. Khi quản lý, hiện kết nối đang dùng và mở sẵn provider cùng loại hosting hiện tại.                               | **Cancel** và nút đóng quay về màn gọi. Trong HTML, **Use Sample Details** điền fixture và các nút Verify mô phỏng xác minh.                                                                                       |
| **C02 · Azure DevOps**                      | **Services (Cloud)** có **Organization URL** và **Verify Azure CLI Session**. **Server (Self-hosted)** có **Collection URL**, **Personal access token (PAT)** và **Verify Connection**. | Cloud xác minh member qua phiên Azure CLI/Entra theo khả năng tích hợp. Server dùng PAT nếu deployment hỗ trợ. Windows Authentication là lựa chọn để review riêng.                                                 |
| **C03 · Jira**                              | **Atlassian Cloud** có site URL, email khi kiểu token yêu cầu và API token. **Self-hosted** có server URL và PAT.                                                                       | **Verify Connection** xác minh tài khoản và site. Ưu tiên dùng luồng Jira native của Orca nếu baseline đáp ứng.                                                                                                    |
| **C04 · Choose Board Scope**                | Sau Verify, hiện tài khoản và Organization, Collection hoặc Site đã xác minh. Azure chọn **Project → Team → Board**. Jira chọn **Project → Board or filter**.                           | **Back** trở lại bước kết nối. Chỉ xác nhận được khi phạm vi đã tải đầy đủ và tài khoản có quyền đọc. **Connect Board** xác nhận và mở **Tasks** có nhãn **Read only**.                                            |
| **C05 · Manage và thay nguồn**              | Project Setup và Tasks đều hiện kết nối đang hoạt động. Có thể thử cấu hình khác trước khi xác nhận.                                                                                    | Mỗi workspace có một kết nối hiệu lực. Cancel, lỗi xác minh hoặc lỗi tải scope giữ nguồn cũ. Khi xác nhận thành công, Tasks dùng scope mới. Snapshot, Story Plan, Local Tasks và phiên đã lưu vẫn thuộc workspace. |

Trong triển khai, trạng thái xác minh và tải scope cần hiển thị rõ, lỗi gắn với bước có thể thử lại. Khi nguồn đã kết nối hết hạn hoặc offline, giữ cấu hình cùng dữ liệu đã lưu và cho xác thực lại từ **Manage Connection**. Credential đi qua cơ chế lưu trữ của runtime. HTML chỉ lưu metadata giả lập của kết nối đã xác nhận. Kết quả thử trong HTML là fixture.

Azure DevOps CLI extension hỗ trợ Services. Server có luồng xác thực riêng. [Azure DevOps CLI](https://learn.microsoft.com/en-us/azure/devops/cli/?view=azure-devops) · [Hướng dẫn xác thực của Microsoft](https://learn.microsoft.com/en-us/azure/devops/organizations/security/authentication-guidance?view=azure-devops)

### S01–S03 · Story Intake, Analysis và phiên agent

**S01 · Story Intake & Analysis**

- Header có breadcrumb nguồn / key, title, feature, source revision và ID task con. Nút **Open Story Folder** nằm trong hàng metadata ngay dưới tiêu đề, cùng revision và task nguồn. Hàng này hiện trên cả **Analysis**, **Local Tasks**, **Evidence**.
- Nội dung mở đầu gồm các Acceptance Criteria, Analysis Notes, Agent Discussion và Dependencies. AC giữ chữ gốc. Dependency ghi rõ điều đang chờ và bên phụ trách, ví dụ API xác thực địa chỉ đang chờ nhóm phụ trách dịch vụ cung cấp môi trường kiểm thử.
- **Analyze with Claude Code/Codex** cung cấp preview trước khi gửi. Preview có snapshot đã chọn, repo/document refs và folder chạy. Cho bỏ tài liệu khỏi context. Sau khi xác nhận, Orca mở tab agent gốc. Khi có phiên đã tạo, CTA đổi thành **Resume Analysis**.
- Khi revision nguồn đổi, hiện **Source Updated**. Member chọn review lại hoặc tiếp tục với snapshot đã mở và lưu quyết định. Không tự sửa plan hay xóa analysis trước đó.

**S02 · Agent Discussion**

- Phiên có tab riêng gồm agent và story key, vùng chat hoặc terminal gốc, thông tin working directory và links. Member hỏi tiếp về scope, kỹ thuật hoặc verify. Kết quả mẫu có thể đề xuất thêm kiểm thử thiếu quyền và tách tích hợp API thành bước riêng.
- **Back to Story Plan** giữ phiên ở hàng tab. **Use Analysis** mở phần xem lại trước khi lưu. Khi prompt chưa gửi được, giữ phiên đã mở và hiện hành động retry ngay tại phiên đó.
- Trong sản phẩm, chat hoặc terminal cùng dẫn vào form review. Transcript gốc mở trong phiên agent. Chỉ chọn phần kết luận để xuất vào docs.

**S03 · Accept Analysis**

| Field hoặc CTA       | Điều kiện và kết quả                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Accepted summary** | Tóm tắt phạm vi và quyết định, chỉnh sửa được. Cần có nội dung để lưu.                                                            |
| **Waiting on**       | Người/bên cần phản hồi kèm điều đang thiếu. Cho bỏ trống nếu đã rõ.                                                               |
| **Next step**        | Việc có thể tiếp tục từ một phiên mới. Ưu tiên ghi động từ và đích cụ thể.                                                        |
| **Save Analysis**    | Ghi revision và kết luận đã chốt vào analysis.md, quay về S01, hiện trạng thái **Analysis accepted** và mở **Create Draft Plan**. |
| **Cancel**           | Giữ nội dung story, phiên agent và phân tích đã lưu trước đó.                                                                     |

**Chưa minh họa** · Preview đầy đủ các attachment trước launch, xử lý prompt chưa gửi, đọc revision mới và xung đột khi ghi analysis.md. Lỗi save phải giữ input để retry.

### S04–S05 · Draft và Approved Plan

- **S04 · Draft Plan** hiển thị danh sách task theo thứ tự và phụ thuộc. Mỗi dòng có ID, loại, tên, **Target repository**, checkout policy, prerequisite, blocker, cách verify và expected result. Member được thêm, sửa, xóa task và đổi target trước khi duyệt. Việc bổ sung test quyền từ cuộc phân tích phải hiện thành dòng riêng để duyệt.
- **Approve & Create Local Tasks** chỉ khả dụng sau khi plan có target repo hợp lệ và dependency không vòng. Nếu AC mới hơn bản đang duyệt, yêu cầu xác nhận revision. Hiện lỗi ngay dòng bị thiếu, ví dụ **Select a repository**. Preview cho biết sẽ tạo bao nhiêu task.
- **S05 · Approved Plan** dùng bố cục V1. Story Plan có ba tab **Analysis**, **Local Tasks** và **Evidence**. **Local Tasks** đưa người dùng qua trạng thái chưa có plan, draft và approved. Khi đã duyệt, tab nhóm task theo repo và đặt phần chi tiết bước đang chọn phía dưới. **Local Board** chuyển sang thẻ tương ứng. Draft chưa tạo thẻ. Khi approval thành công, tạo đúng một bộ task. Chỉnh tiếp mở revision plan mới và giữ liên kết tới attempt đã chạy.
- **Đã minh họa** · Đổi target repository, phụ thuộc dạng text, duyệt plan và danh sách đã duyệt. **Chưa minh họa** · Editor task đầy đủ, revision compare, lỗi từng dòng và lịch sử plan.

### L01–L05 · Local Board, launch và evidence

| Mã                            | Bố cục                                                                                                                                                                                                    | Hành động và trạng thái                                                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L01 · Empty**               | Local Board trống, có CTA mở Story Plan.                                                                                                                                                                  | Hiện khi project chưa duyệt plan. Một draft vẫn giữ màn trống.                                                                                                                                 |
| **L02 · In Flight**           | Bốn cột **Ready**, **Running**, **Waiting**, **Done**. Board mở theo story đã chọn và hiện story key ở đầu màn. Thẻ có task ID, type và repo. Có bộ lọc repo. Khi nhiều story đã duyệt, có thể đổi story. | Bấm thẻ mở đúng bước trong **Story Plan → Local Tasks** theo bố cục V1. Waiting hiện blocker hoặc prerequisite cụ thể ngay trên thẻ. Nếu dependency chưa đạt, không có CTA launch cho task đó. |
| **L03 · Task Launch Preview** | Tên task, target repo, checkout hoặc new worktree, working directory, context và output mong đợi.                                                                                                         | **Open with Codex / Claude Code** xuất hiện khi Ready. Khi đã có phiên thì **Open Session**. **Cancel** giữ nguyên board state.                                                                |
| **L04 · Record Result**       | Native session ở giữa, đường dẫn trong header. Form Outcome, Result Summary, Evidence Reference.                                                                                                          | Ghi kết quả và quay về Local Board. Complete chỉ cập nhật Done khi có kết quả chấp nhận. Blocked hoặc Needs Changes vẫn hiện lý do.                                                            |
| **L05 · Evidence**            | Kết quả theo task và attempt, có code snapshot, môi trường và link report/diff nếu có.                                                                                                                    | Mở artifact hoặc phiên. Nếu snapshot mới hơn, badge **Stale** và link về test cần chạy lại.                                                                                                    |

- Có thể diễn lại luồng mẫu bằng cách thêm test quyền trong phiên phân tích, duyệt plan, ghi kết quả cho I1 và bắt đầu T2. Lúc đó I1 đã xong, T1/T3 sẵn sàng, T2 đang chạy, Review và I2 đang chờ. Review chỉ Ready khi các test bắt buộc có bằng chứng phù hợp cùng snapshot. Dừng phiên hoặc đóng tab không phải tín hiệu hoàn tất.
- **Đã minh họa** · Cột theo trạng thái, filter repo, blocking, launch và form ghi kết quả, Evidence của task. **Chưa minh họa** · Filter theo story, lịch sử attempt đầy đủ, stale snapshot, lỗi khởi tạo worktree và khôi phục sau khi mất phiên.

### H01 và D01 · Handoff, Project Docs và thư mục story

- **H01 · Handoff** mở từ Story Plan trong một work tab, rồi liệt kê việc tiếp theo trước. Mỗi dòng có story/task, đang chờ ai, hành động tiếp theo và link quay lại task hoặc kết quả. Nếu mọi task đã xong, hiện trạng thái hoàn tất. Khi board offline, dùng bản đã lưu và timestamp.
- **D01 · Story Folder** dùng Explorer để hiện path theo workspace ở .personal-docs/, và editor Orca để mở file đang chọn. **Open Story Folder** ở Story Plan mở đúng story. Có thể mở trực tiếp file phù hợp trong editor. story.md có sau intake, analysis.md sau khi chốt, plan.md và NOW.md sau duyệt, evidence khi có kết quả.
- File chưa được tạo có nhãn giải thích và không mở preview rỗng. Repo docs có sẵn có thể liên kết để tra cứu. Output sinh bởi workflow vẫn ở .personal-docs/.
- **Chưa minh họa** · Danh sách nhiều story folder, lỗi ghi và retry, link pipeline từ handoff, mở editor/file manager thật. Trong HTML, **Project Docs** mở trang Markdown mẫu có **Download Markdown**, còn **Open Story Folder** mở mô phỏng native editor và đặt Explorer vào đúng nhánh story. Bản triển khai dùng chung danh tính file cho cả hai điểm vào.

### A01–A02 và R01–R04 · Phiên làm việc và panel phải

- **A01 · Resume Native Session** dùng hàng work tabs và panel Agents gốc. Phiên có thể gắn với Analysis, Local Task hoặc Manual. Đóng tab làm việc vẫn có thể mở lại phiên qua cơ chế Orca. Mục **Sessions** ở menu trái cung cấp danh sách đầy đủ của workspace. Panel **Agents** của Orca vẫn dùng để mở nhanh.
- **A02 · Open a Work Tab** mở menu gọn **Claude Code / Codex / Terminal** và **Open in Another Folder…**. Từ một phiên hoặc checkout lấy cùng cwd. Từ Story Plan, Board và Project Docs dùng root workspace. Chỉ mở picker sau khi chọn **Open in Another Folder…**. Hộp chọn thư mục của HTML chỉ minh họa root và repo đã đăng ký.
- **R01 · Explorer** có **Names / Contents**, tìm file, cây thư mục, trạng thái Git mẫu và preview file. Hiện .personal-docs theo project. Explorer nằm ở cột phải. **Open Story Folder** chuyển panel sang Explorer, mở đúng nhánh story và chọn file hiện hành trong editor.
- **R02 · Agents** là danh sách gọn các phiên của project với lối mở nhanh, không thay view Sessions đầy đủ.
- **R03 · Source Control** hiển thị repo, branch, Changes, Staged Changes, commit message và diff. Prototype mô phỏng stage/unstage. Khi tích hợp fork dùng bề mặt native của Orca.
- **R04 · Checks** hiển thị build/test/runtime check và nội dung khi bung một dòng. Nút ngoài cùng ẩn/hiện panel. Khi đổi tab công việc thì panel đang mở vẫn giữ ở bên phải.
- **Chưa minh họa** · Điều khiển native chi tiết khi không có worktree hoặc check provider. Duyệt phần native trong Orca gốc trước khi cân nhắc UI bổ sung.

## 4. Lộ trình sản phẩm

| Phase                                        | Lát cắt để review                                                                                                          | Điều kiện nghiệm thu                                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **0 · Baseline Orca**                        | Chạy fork và ghi lại thao tác native sẽ dùng.                                                                              | Profile riêng chạy được folder, tabs, agent, Explorer và Markdown.                                   |
| **1 · Workspace và app shell**               | Tab workspace, thanh trái mới, Overview, Add Workspace và Project Setup, đăng ký repo con.                                 | Đổi workspace giữ đúng ngữ cảnh. Workspace dùng được trước khi nối provider. Không ghi vào repo con. |
| **2 · Story và Analysis**                    | Nhập story mẫu/local, mở Story Plan, mở agent, chốt analysis, mở Story Folder.                                             | Từ một phiên mới tìm lại đúng snapshot, kết luận và bước tiếp theo.                                  |
| **3 · Plan và Local Board**                  | Draft, repo đích, duyệt, tab Local Tasks và Board có bộ lọc.                                                               | Duyệt lặp không tạo trùng. Từ thẻ trên Board quay đúng task và repo trong Story Plan.                |
| **4 · Agent theo task, Evidence và Handoff** | Launch/resume trong repo hoặc worktree, ghi kết quả, kiểm tra snapshot và bàn giao.                                        | Hoàn thành luồng Implement → Test → Review và tiếp tục sau restart.                                  |
| **5 · Board và provider**                    | Tasks List/Kanban và Connect Board. Azure DevOps Services trước, sau đó mở rộng Azure Server và Jira theo từng mục review. | Bốn nhánh hosting cùng dùng bước chọn phạm vi và vào đúng Tasks. Snapshot còn đọc được khi offline.  |

Chi tiết phụ thuộc, điểm dừng review và thứ tự các chức năng nằm trong [Implementation Plan](../plans/2026-11-30-orca-project-workflow-implementation.md).

## 5. Phase 2 chi tiết · Story và Analysis

**Đã chốt thành spec** · [Story và Analysis](2026-11-30-story-analysis.md) (P1–P10). Khi khác với các đoạn dưới, spec đó là bản đúng: form có Fill with AI, thư mục `<key>-<slug>`, revision chờ ở `story.next.md`, Story Plan mở danh sách trước, agent ghi `analysis.draft.md` để member duyệt, Project Docs là trang gộp nguồn, Sessions nhóm theo story.

### Điểm vào

Từ một workspace đang mở, member dùng **Analyze Story** ở Overview hoặc ở mục Story Plan. Giữ một điểm vào duy nhất. Vẫn dùng tab chat hoặc terminal gốc của Orca. Phiên do Orca mở luôn được nhắc đọc `.workspace/instructions.md` trước.

### Nguồn story

- Phase 2 hỗ trợ chọn fixture dev hoặc import **một bản Markdown đã lấy về**. Form xem trước cho member xác nhận title, source, story ID/key, task con nếu có, revision, scope và link gốc. Không yêu cầu gọi Azure/Jira trực tiếp để thử.
- Dùng fixture giả lập **Checkout · Address Validation #1001**, với task con **#1002** và các repo mẫu. Gắn nhãn fixture trong bản xem thử.
- Với Azure/Jira, story folder dựa trên danh tính nguồn và ID gốc đã xác nhận. Với input local, app tạo ID tại lần import đầu. Lưu revision và origin khi import lại. Nếu revision đổi, hiện khác biệt hoặc cảnh báo trước khi làm tiếp. Thư mục không đổi khi đổi sprint hoặc key hiển thị.
- Chỉ cần map vai trò của repo liên quan đến story đang thử. Ví dụ, sửa code ở `storefront-web`, kiểm thử tích hợp ở `checkout-e2e` và đọc tài liệu từ một repo tham chiếu. Cho xác nhận repo hoặc đường dẫn tham chiếu khi cần. Không bắt buộc hoàn tất toàn bộ Project Setup.

### Phiên phân tích

1. Orca mở native Claude Code hoặc Codex trong folder workspace hiện tại. Preview story snapshot, revision và repo/tài liệu được chọn trước khi gửi.
2. Member trao đổi trong native session, rồi quay về **Analysis**. Form **Use Analysis** cho sửa và xét duyệt tóm tắt, kết luận, điều còn chờ, người cần hỏi và bước tiếp theo.
3. Phase 2 nhận phần phân tích do member dán hoặc viết trong form. Đây là đường chung cho cả native chat và terminal. Có thể thêm nhận proposal có schema sau khi có ví dụ thật từ cả hai agent.
4. **Use Analysis** lưu kết quả đã xác nhận, revision và liên kết phiên nếu launcher trả handle phù hợp. Có thể sửa và lưu phiên bản chấp nhận mới. Agent chỉ mở phiên hoặc trả lời thì chưa tự ghi đè tài liệu.
5. Nếu launch mở được tab mà prompt chưa gửi, mở lại tab đó để member thử lại. Nếu phiên cũ không khả dụng, member vẫn đọc được story/analysis và mở phiên mới từ cùng snapshot.

### Project Docs

Tài liệu cá nhân của workflow nằm ở **`.personal-docs/`** dưới root, được tạo khi Apply Project Setup. Phase 2 kiểm tra lại khi mở tính năng trên workspace đã có. Tài liệu có sẵn của team (ví dụ `.business-docs/`) và team docs là nguồn tham khảo, được liệt kê trong `.workspace/instructions.md`. Với workspace một repo, `.workspace/` và `.personal-docs/` nằm trong `.git/info/exclude`.

```text
<workspaceRoot>/
  AGENTS.md                    # khối Orca: đọc .workspace/instructions.md trước
  .workspace/
    instructions.md            # cấu hình + chỉ dẫn cho agent
    rules/
  .personal-docs/
    stories/
      azure/sample-project/1001/
        story.md               # Phase 2 · snapshot đã xác nhận
        analysis.md            # Phase 2 · phân tích đã chấp nhận
        plan.md                # Phase 3 · plan đã duyệt
        NOW.md                 # Phase 3 · theo dõi, mở rộng ở Phase 4
        evidence/              # Phase 4 · bản tóm tắt và link bằng chứng
```

**Open Story Folder** hiện ngay từ intake. Giữ đường dẫn thực dưới root đã xác minh, tái sử dụng editor/file opening của Orca. Nếu folder chưa ghi được hoặc file đã bị thay đổi bên ngoài, hiện lỗi và giữ ghi chú người dùng. Không ghi vào folder khác để né lỗi. Pha đầu có thể dùng Markdown cùng metadata nhỏ đủ để tìm lại story và correlate session. Chọn cơ chế persistence phức tạp hơn sau khi có plan/task thực tế.

### Nghiệm thu Phase 2

- **S1** · Từ một folder workspace đang mở, chạy được **Analyze Story** với fixture mà không cần tài khoản provider ngoài. Hai workspaces có thư mục story độc lập dù dùng cùng mã hiển thị.
- **S2** · Native launcher mở ở đúng folder và nhận đúng snapshot/revision. Member xem và sửa phần lưu. Khi có session handle, story link có thể dẫn về phiên.
- **S3** · **Open Story Folder** dẫn đúng tới story.md và analysis.md. Không ghi analysis khi người dùng mới mở agent. Nếu lưu thất bại vẫn giữ bản nháp form để retry.
- **S4** · Restart Orca hoặc mở phiên khác, tìm lại story và phân tích từ workspace. Người tiếp tục đọc được scope, blocker và việc sẽ làm. Thiếu phiên cũ thì hiện cách mở phiên mới từ cùng dữ liệu.
- **S5** · **+** ở hàng work tabs, Explorer, Agents, Source Control và Checks của Orca giữ hành vi gốc khi dùng cùng Story Plan.

## 6. Các phase mở rộng

### Phase 3 · Plan và Local Board

- Story Plan luôn hiện **Analysis**, **Local Tasks** và **Evidence**. Mỗi tab có trạng thái trống riêng khi chưa có dữ liệu. Draft được tạo từ phân tích đã chấp nhận. Member chỉnh task, loại, repo, checkout policy, phụ thuộc, blocker và đầu ra. Task không map được repo cần được giải quyết trước khi duyệt.
- **Approve & Create Local Tasks** validate các dependency, revision và target. Lưu cùng một plan version và bộ task. Retry cùng approval không nhân đôi thẻ. Xuất plan.md và NOW.md, giữ version đã duyệt nếu bước ghi docs tạm lỗi.
- Local Board theo project, có filter story/repo, các cột **Ready**, **Running**, **Waiting**, **Done**. Implement/Test/Review là loại task. **Waiting** có lý do. Member có thể ghi việc hoàn thành thủ công trong pha này. Kết quả không ghi sang tracker.

### Phase 4 · Native execution và evidence

- Preview repo, base ref, checkout/worktree và đầu vào. Tạo hoặc activate worktree qua Orca với folder parent đúng. Không suy đường dẫn từ tên branch. Khả năng chạy song song phụ thuộc checkout và tài nguyên dùng chung.
- Lưu attempt và launch outcome, nối về native tab/agent. Retry sau lỗi phải tìm lại worktree/tab đã tạo trước khi tạo lần nữa. Đóng tab không hoàn tất task.
- Kết quả test có pass/fail/blocked, commit hoặc diff, môi trường và link artifact. Review chỉ dùng kết quả hợp lệ với cùng snapshot. Nếu phép thử phụ thuộc nhiều repo, ghi snapshot của repo được kiểm thử và checkout của các repo tham gia chạy test. Nếu code thay đổi, kết quả cũ thành **Stale**.
- Handoff hiển thị **Work Item · Waiting On · Next Step** và link về task, phiên, docs hoặc pipeline. NOW.md giữ phần ghi chú thủ công của member. Lỗi ghi docs hiện rõ và retry không làm mất tiến độ đã lưu.

### Phase 5 · Board và provider

- Trong **Tasks** của Orca, Board dùng **List / Kanban** và filter **My Work**. Cấu hình chung chọn một provider cho mỗi project. Azure DevOps là provider đầu tiên. Jira tận dụng tích hợp sẵn của Orca khi có workspace cần dùng.
- Azure Services dùng phiên Azure CLI/Entra của member. Azure Server dùng Collection URL và PAT ở lát cắt đầu nếu có hỗ trợ. Cả hai đọc đúng phạm vi project/team/board, hydrate revision, AC và quan hệ cha–con. Nếu project bật quy tắc theo task con, **My Work** gồm cả story cha của task được giao cho member.
- Jira dùng issue client, credentials và board UI đã có. Hiển thị status của nguồn, dùng ID không đổi khi key thay. Đổi nguồn chỉ sau khi xác thực thành công. Bản cached có timestamp, mở từ Handoff không làm trạng thái kết nối đổi.
- Luồng **Analyze & Plan** từ Board dùng cùng intake của Phase 2. Không xây một luồng riêng chỉ dành cho Azure hoặc Jira. Quan hệ với tracker ở phase này là chỉ đọc.

### Phase 1 · Workspace và app shell

Đã chốt thành spec theo chức năng (xem mục 2) và [plan triển khai Phase 1](../plans/2026-11-30-phase1-implementation.md) gồm 6 bước triển khai. **1.10** (dấu **+** của work tabs) đã chốt ở [spec Workspace Tabs](2026-11-30-workspace-tabs-context.md) mục 5. Phần hiển thị repo con trong panel phải của **1.11** đã chốt ở cùng spec, mục 6. Bổ sung điều phối dựa trên Orca Orchestration chỉ khi việc mở task thủ công đã chạy đúng.

## 7. Phần Orca dùng lại

| Thành phần          | Điểm tích hợp tại baseline                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace và repo   | `addRepoPath` (`store/repos/repo-add-actions.ts`), `repos:pickFolder`, [nested repo discovery](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/project-groups/nested-repo-discovery.ts) (cần thêm option quét trong root git và repo bị ignore), `repos:clone`. Cần thêm `git init` cho folder có sẵn và ghi `.git/info/exclude`.                                                                                            |
| Agent               | [Native launcher](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/lib/agent-session/launch/new-tab/launch-agent-in-new-tab.ts), agent picker, native chat/terminal                                                                                                                                                                                                                                                   |
| Docs                | `writeRuntimeFile` / `readRuntimeFileContent` (tự chọn local hay runtime, chỉ dưới root đã đăng ký), [editor file opening](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/store/slices/editor/opening/open-file-action.ts)                                                                                                                                                                                          |
| Execution           | [Native worktrees](https://orca.dev/docs/model/worktrees), Source Control, check/artifact surfaces                                                                                                                                                                                                                                                                                                                                                                   |
| Provider            | [Jira board](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/components/task-page/jira/boards/task-page-jira-board.tsx). [Azure DevOps client](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/azure-devops/client.ts) tại baseline phục vụ Git/PR, cần bổ sung Azure Boards.                                                                                                |
| Chrome và điều phối | `components/sidebar/index.tsx` (thanh trái), tab group trong `AppWorkspaceShell.tsx` (`TabGroupSplitNodeTree`), `TabContentType` cho work tab mới (theo tiền lệ `git-graph`), [right activity items](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/components/right-sidebar/activity-bar/right-sidebar-default-activity-items.ts), [Orca Orchestration](https://orca.dev/docs/cli/orchestration) cho giai đoạn sau |

Dữ liệu và đường dẫn được xác minh trong main/runtime theo quyền Orca. Prompt nhận tài liệu và ticket như dữ liệu. Không lưu token, PAT hoặc cookie trong Markdown, evidence hay prompt. Tác vụ có tác động tới board, môi trường chia sẻ, commit hoặc push cần hành động có chủ ý của member.

## 8. Khi nào cần dừng để chỉnh hướng

Nếu Phase 2 chưa giúp phiên sau tiếp tục đúng, ưu tiên sửa intake, lưu kết luận hoặc cách resume trước khi thêm task board. Nếu phần lớn thời gian mất ở việc lấy dữ liệu Azure, ưu tiên một reader nhỏ trong Tasks. Đối chiếu việc chuyển workspace qua header để giữ đúng trạng thái của từng project. Chạy cùng luồng trên hai workspace mẫu có cấu trúc repo khác nhau trước khi quyết định mở rộng.

## 9. Quyết định đề xuất để review theo chức năng

| Phần         | Mốc HTML final                                                         | Phần cần chốt khi review                                                                                                    |
| ------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Workspace    | Prototype: tab workspace, Project Setup, Overview.                     | **Đã chốt** ở các spec 1.1–1.11.                                                                                            |
| Agent        | Chat và phản hồi demo nằm trong work tab.                              | Dùng phiên native. Chốt preview context và thao tác lưu kết luận ở 2.4–2.6.                                                 |
| Story Folder | Project Docs có preview. Open Story Folder mở editor mẫu với Explorer. | Hai điểm vào dùng cùng đường dẫn canonical theo scope nguồn và ID story. Chốt chọn file mặc định và lỗi ghi ở 2.2, 2.7–2.8. |
| Local Tasks  | Draft đổi repo, Approved Plan có inspector theo bước.                  | Chốt phạm vi editor, kiểm dependency, revision và retry approval ở 3.1–3.5.                                                 |
| Kết quả      | Launch và evidence là mô phỏng.                                        | Chốt ràng buộc attempt, checkout và freshness của kết quả ở 4.1–4.6.                                                        |
| Work Source  | Bước Work Source trong Project Setup, Connect Board từ Board.          | Phần kết nối **đã chốt**. Còn auth thật, cache và rule My Work ở 5.5–5.9.                                                   |
