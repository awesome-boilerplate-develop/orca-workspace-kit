# Orca Project Workflow

Đặc tả triển khai cho fork Orca · 29/11/2026

**Baseline đã đọc** [stablyai/orca tại a203f84](https://github.com/stablyai/orca/tree/a203f84f97bc373ac6b0187237204c0549d94331). Các đường dẫn upstream dưới đây trỏ về commit này. Đối chiếu với commit thực tế của fork trước khi sửa. **Prototype tham chiếu** là bản Orca có Project Docs mặc định, dùng dữ liệu mô phỏng. Tài liệu này mô tả hành vi cần có trong sản phẩm.

## 1. Mục tiêu và phạm vi

Cho member trên một workspace nhiều repo thực hiện trọn luồng **nhận work item → phân tích với agent → duyệt plan → chạy task theo repo → kiểm chứng và bàn giao**. Desktop có thể mở nhiều project cùng lúc. Mỗi project có tập repo riêng, một nguồn công việc đang hoạt động và thư mục **.project-docs/** ngay dưới folder gốc. UI và thông báo của tính năng viết tiếng Anh. Nội dung ticket, docs và chat giữ ngôn ngữ nguồn.

Một **project** ở đây là folder cấp dự án mà member chọn, ví dụ A1H. Nó gắn với một **folder workspace** của Orca và có thể dùng **project group** Orca để tổ chức repo con. **Worktree** là một checkout Git cho repo. **Work item** đến từ Azure DevOps hoặc Jira. **Local task** là một bước trong plan đã duyệt. Một local task có thể có nhiều lần chạy, mỗi lần chạy giữ liên kết đến phiên **Claude Code** hoặc **Codex** tương ứng.

**MVP** gồm desktop trên host local, thiết lập project, Azure DevOps Services và Jira Cloud ở chế độ đọc, phân tích có hội thoại agent, plan nháp cần duyệt, Local Board, mở và tiếp tục phiên agent, Project Docs và handoff. Member bấm chạy từng task đủ điều kiện. Có thể mở song song những task độc lập. Tự giao việc, retry theo policy hoặc điều phối bằng Orca Orchestration là lớp sau MVP.

MVP chỉ ghi trạng thái local. Cập nhật board ngoài, gửi tin, mở PR, commit, push, deploy và test có tác động lên môi trường chia sẻ cần thao tác chủ động của người dùng theo quyền hiện có. Project workflow hiện rõ trạng thái chưa hỗ trợ trên SSH, managed server và mobile. Các luồng gốc của Orca trên những host đó vẫn dùng đường dẫn upstream. Dùng danh tính workspace và host trong dữ liệu ngay từ đầu để có thể mở rộng sau.

## 2. Tái sử dụng từ upstream

| Phần                          | Đã xác minh trong Orca                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Cách dùng trong fork                                                                                                                                                                                                                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Folder và repo                | Có [folder workspace handlers](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/ipc/repos/folder-workspace-handlers.ts), [FolderWorkspace](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/shared/folder-workspaces/folder-workspace-types.ts), [ProjectGroup](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/shared/project/groups/project-group-types.ts) và [nested repo discovery](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/project-groups/nested-repo-discovery.ts). | Dùng picker, importer, catalog và ID hiện có. Gắn cấu hình workflow vào folder workspace. Thêm vai trò repo và quy tắc thực thi theo loại việc.                                                                                      |
| Hai hàng tab                  | Có [TitlebarMainStrip](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/app-shell/chrome/TitlebarMainStrip.tsx) và [menu tạo tab](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/components/tab-bar/create-menu/TabBarNewTabMenuContent.tsx).                                                                                                                                                                                                                                                                                          | Thêm project tabs vào app shell. Dùng lại dải work tabs, menu **+**, điều khiển cửa sổ và các cách tạo tab Orca đang hỗ trợ. Bổ sung cách chọn folder theo context.                                                                  |
| Jira                          | Có kết nối, [đọc issue](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/jira/jira-issue-read.ts), [tìm issue](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/jira/jira-issue-search.ts) và [Jira board](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/components/task-page/jira/boards/task-page-jira-board.tsx).                                                                                                                                                                                   | Dùng auth, lớp đọc và thành phần board phù hợp. Scope theo project hiện tại, dùng hành vi chỉ đọc và gắn CTA tạo plan ở chi tiết issue.                                                                                              |
| Azure DevOps                  | [Azure client](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/azure-devops/client.ts) và [request layer](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/azure-devops/azure-devops-api-request.ts) tại baseline phục vụ chủ yếu repo và PR. Chưa thấy luồng Azure Boards tương ứng trong Tasks.                                                                                                                                                                                                                                                       | Dùng phần URL, request và xử lý lỗi tương thích. Bổ sung Azure Boards, xác thực quyền đọc Boards, team/scope, work item, quan hệ cha–con và revision.                                                                                |
| Worktree và Source Control    | Có [worktree theo repo và worktree gắn với folder workspace](https://orca.dev/docs/model/worktrees), base ref, Source Control và danh sách attached worktrees.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Tạo hoặc activate bằng API gốc với repo, base ref và folder parent đã xác minh. Repo runtime có thể dùng checkout riêng.                                                                                                             |
| Claude Code và Codex          | Có [launchAgentInNewTabWithOutcome](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/lib/agent-session/launch/new-tab/launch-agent-in-new-tab.ts), agent picker, native chat và terminal.                                                                                                                                                                                                                                                                                                                                                                                               | Dùng launcher gốc cho Analysis và Local Task. Lưu launch outcome cùng handle trả về. Tôn trọng cài đặt chat/terminal và quyền thực thi.                                                                                              |
| File và editor                | Có [filesystem write handlers](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/ipc/filesystem/mutations/filesystem-write-handlers.ts) và [editor open file](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/store/slices/editor/opening/open-file-action.ts).                                                                                                                                                                                                                                                                                  | Dùng quyền truy cập file và editor Markdown hiện có. Main process ghi file quản lý bởi tính năng.                                                                                                                                    |
| Restore                       | Có [profile state database](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/main/persistence/profile-state/database/profile-state-database.ts) và [workspace session persistence](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/src/renderer/src/lib/workspace/persistence/workspace-session.ts).                                                                                                                                                                                                                                                                  | Dùng persistence của main process với schema có version. Tham chiếu ID Orca để mở lại phiên và worktree. Dùng cơ chế restore upstream cho các tab gốc.                                                                               |
| Skills, điều phối và evidence | Có [Skills/MCP](https://orca.dev/docs/cli/skills), [Orca CLI](https://orca.dev/docs/cli/overview), [Orchestration](https://orca.dev/docs/cli/orchestration) với Run, worker, task, decision gate và [Artifacts](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/skill-guides/orca-cli/references/artifacts.md).                                                                                                                                                                                                                                                                                         | Nạp skill setup, analyse, verify hoặc handoff theo cấu hình project. Dẫn link artifact/ảnh/diff vào evidence. Khi cần tự động điều phối, map local task ID với Run/worker ID và dùng lại lifecycle, mailbox, decision gate của Orca. |

Renderer gọi runtime qua bridge/preload, sử dụng hàm Orca đã có nếu phù hợp. CLI và skill vẫn là điểm vào cho member hoặc agent trong terminal. Các câu trả lời agent của prototype là ví dụ. Bản triển khai dùng session thật và nhận đề xuất qua định dạng có kiểm tra.

## 3. App shell và nhận việc

### App shell

- Hàng trên là project tabs. **+** gọi luồng thêm folder native. Nếu folder đã đăng ký, activate project đó. Đóng hoặc bỏ pin một tab project không xóa dữ liệu, repo hay folder. Giữ vùng kéo cửa sổ, menu và keyboard behavior upstream.
- Hàng dưới là work tabs của project đã chọn. Gồm agent, Terminal, editor và màn workflow đang mở. Chuyển project rồi quay lại khôi phục tab và lựa chọn trước đó. Đóng work tab theo semantics Orca.
- **+** ở hàng dưới dùng menu mới của Orca. Từ agent session, Terminal hoặc checkout, lấy đúng thư mục thực thi đang xem. Từ Overview, Work Items, Story Plan, Local Board và Project Docs, dùng folder gốc. **Open in Another Folder…** mới hỏi chọn đích. Resolve từ ID/owner/path của Orca, không ghép chuỗi từ tên branch để đoán đường dẫn.
- Menu **Overview → Work Items → Story Plan → Local Board → Sessions → Handoff**, với **Project Docs** và **Project Setup** cuối thanh bên. **My Work** là bộ lọc Work Items. Cây Repositories nằm trong Project Setup. Task và session hiện repo/worktree liên quan theo ngữ cảnh.

### Project Setup

1. **Add Workspace** nhận folder local và dùng catalog Orca phát hiện repo con. Member xác nhận repo nào cần import, kể cả khi folder chưa có Git. Dùng danh tính folder workspace theo host để tránh duplicate. Cho thêm project workflow vào folder workspace Orca đã đăng ký.
2. Tạo **.project-docs/** idempotent khi folder sẵn sàng. Nếu không ghi được, giữ workspace đã thêm và đưa lối **Retry**. Folder có sẵn phải giữ nội dung người dùng. Không tự init Git, thay ignore, stage hay cấu hình remote.
3. **Workspace Setup** hỏi về thành phần dự án, repo đã có hoặc cần lấy, nơi nhận việc, nguồn AC/tài liệu, cách verify và bàn giao. Cho nhập repo local, repo tham khảo từ xa, repo chỉ đọc và quan hệ như Dashboard chạy qua Shell. Tự đề xuất thông tin đọc được. Member xác nhận các quy ước theo team.
4. Cấu hình chung giữ mapping repo/loại việc, base ref, runtime, lệnh test và nguồn tài liệu. Hồ sơ member giữ team, vai trò, cách lọc việc, quyền thao tác và agent mặc định. Việc member nhận qua trao đổi có thể ghi ngoại lệ trong scope local kèm lý do.
5. **Work Source** có **Not Connected**, **Connected**, **Needs Sign-in** và **Offline**. Mỗi project có tối đa một nguồn đang hoạt động. Đổi provider trong Project Setup. Chỉ thay cấu hình sau khi preview bằng tài khoản và scope mới thành công. Story đã lưu vẫn mở qua source ID và folder cũ.

### Work Items

- Dùng chung tên Work Items cho Azure DevOps và Jira. Hiện provider, project/team/board, scope và lần refresh cuối. Có **List** và **Kanban**, lọc **My Work**, loại item, trạng thái và sprint/iteration nếu provider hỗ trợ. Nhớ filter theo project.
- Giữ status gốc. Khi chưa có mapping cột của board, nhóm theo status và ghi rõ view đang dùng. Azure cho cấu hình **My Work** theo assignee của task con. Jira dùng assignee/parent theo cấu hình project. Thành viên xác nhận account của chính mình qua provider.
- Chi tiết hiển thị yêu cầu, AC, parent/children trong phạm vi quyền, revision hoặc mốc cập nhật và link gốc. Khi mở từ task con, giữ cả task nguồn và story cha. Nếu cha không đọc được, hiện **Parent Unavailable** và cho member xác nhận scope theo dữ liệu hiện có.
- CTA chính là **Analyze & Plan**, **Open Draft Plan** hoặc **Open Story Plan** tùy trạng thái. Đi từ CTA này vào luồng có quản lý task. Nút **+** vẫn mở phiên tự do.
- Bản đã lưu có badge **Cached** và thời điểm lấy. Khi offline vẫn mở snapshot từ Handoff. Việc mở snapshot không đổi trạng thái kết nối. Work Items ở MVP không chỉnh status hoặc assignee trên provider.

### Adapter Azure DevOps và Jira

Contract nội bộ có **getConnectionStatus**, **listScopes**, **listWorkItems**, **getWorkItem** và **openOriginal**. Kết quả list mang pagination token và cột/status nếu có. Kết quả detail mang ID, display key, parent, AC hoặc nguồn thay thế, revision, timestamp và links. Phân biệt lỗi auth, thiếu quyền, item mất, mạng và rate limit. Trả dữ liệu cache cùng timestamp.

- **Azure DevOps Services**. Ưu tiên phiên Azure CLI/Entra của member. Chạy credential flow trong main process, có timeout và hủy. Xác nhận scope trên đúng org/project. Dùng WIQL hoặc saved query trả ID, hydrate chi tiết theo batch và chuẩn hóa relations/revision. Dùng board/team settings nếu có để map cột và iteration. AC field theo process/project. [WIQL](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/wiql?view=azure-devops-rest-7.1) · [Work item quickstart](https://learn.microsoft.com/en-us/azure/devops/integrate/quickstarts/work-item-quickstart?view=azure-devops) · [Boards API](https://learn.microsoft.com/en-us/rest/api/azure/devops/work/boards/get?view=azure-devops-rest-7.1)
- **Jira Cloud**. Dùng credential store, client, issue mapping và board hiện có của Orca. Chọn site, project, board hoặc filter. Dùng issue ID ổn định, giữ key để hiển thị. Chọn description/custom field theo cấu hình AC. Kiểm revision dựa trên dữ liệu API thực có. [Orca Jira](https://orca.dev/docs/review/jira) · [Jira issue search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/) · [Jira board API](https://developer.atlassian.com/cloud/jira/software/rest/api-group-board/)

## 4. Story Plan và agent phân tích

1. **Story Intake** hiện snapshot, nguồn, scope và **Open Story Folder**. Ghi revision và thời điểm lấy. Cùng project và cùng story gốc mở lại workflow hiện có. Cho nhiều task nguồn trỏ về cùng một story khi thuộc cùng phạm vi làm việc.
2. **Analysis** có ghi chú và **Analyze with Claude Code / Codex**. Phiên mở ở folder workspace, để agent có thể đọc nhiều repo. Preview phần gửi đi gồm story, AC, repo liên quan, mockup/LLD và tài liệu. Với tài liệu ngoài quyền đọc, hiện link và đánh dấu thiếu. Agent phân tích mặc định đọc và đề xuất, giữ preset quyền của Orca.
3. Agent trả dữ kiện đã đối chiếu, phần code có sẵn, gap, người cần hỏi, hướng triển khai và việc cần kiểm. Member hỏi thêm trong phiên. **Use Analysis** hiển thị phần sẽ lưu, cho sửa rồi ghi **analysis.md** cùng revision và link phiên. Đề xuất mới cần người dùng chấp nhận mới thay kết quả đã dùng.
4. **Create Draft Plan** tạo đề xuất từ phân tích đã chấp nhận. Cho thêm, bớt, sắp xếp và sửa type, repo, checkout policy, dependency, blocker, đầu vào, verify và đầu ra. Nếu agent lỗi hoặc trả sai schema, cho chỉnh hoặc nhập tay. Main process validate dữ liệu trước khi duyệt.
5. **Approve & Create Local Tasks** kiểm repo và quyền, dependency graph, ID trùng, source revision và đầu ra. Duyệt plan version và tạo task trong cùng transaction. Plan nháp không tạo thẻ chạy được. Bấm lặp hoặc retry sau restart dùng lại kết quả của cùng lần duyệt. Chỉnh plan đã duyệt tạo version mới và giữ lịch sử task đã chạy.
6. Nếu source revision đổi trước khi duyệt, hiện **Source Updated** và cho cập nhật phân tích hoặc chấp nhận giữ snapshot. Sau khi duyệt, revision mới chỉ cảnh báo. Mỗi attempt và evidence vẫn gắn revision/version mà nó đã dùng.

### Trao đổi và nhận dữ liệu từ agent

- Bản đầu dùng native chat hoặc terminal tùy launcher Orca. Hiện **Resume Analysis** nếu phiên còn mở. Danh sách phiên có thể ghi nhiều lần phân tích, mỗi lần giữ snapshot và context riêng. Nếu phiên cũ không khả dụng, mở phiên mới từ snapshot và phần phân tích đã chấp nhận.
- Hợp đồng trả về của Analysis gồm tóm tắt, yêu cầu đã hiểu, liên kết bằng chứng, gap/owner, quyết định và đề xuất task. Plan proposal gồm ID tạm, title, kind, repo candidate, checkout policy, dependencies, blocker, verification và expected outputs. Đối chiếu repo candidate với catalog của workspace. Đề xuất chưa map được repo hiện **Select a repository**.
- Cách nhận kết quả tương thích cả chat và CLI là cho agent ghi đề xuất có schema version vào vị trí draft được cấp riêng, hoặc member dán/chọn nội dung qua review form. Chỉ đọc proposal trong project/analysis session khớp định danh. Validate trước khi hiển thị. **Use Analysis** và **Approve & Create Local Tasks** là hai hành động xác nhận riêng. Khi không lấy được kết quả có cấu trúc, dùng form thủ công và giữ link phiên.
- Prompt theo vai nhận đúng phần dữ liệu cần thiết. Analysis nhận snapshot nguồn và repo map. Implement nhận scope, checkout và đầu ra. Test nhận đúng code snapshot và recipe verify. Review nhận AC, diff và kết quả test. Skill dự án bổ sung yêu cầu đặc thù như xác định môi trường, host/runtime, cách báo blocker hay nơi lưu report. Việc cài hoặc chọn skill dùng cơ chế Orca hiện có.

## 5. Local Board, phiên agent và bằng chứng

### Local task

Task có ID local, story, plan version, tên, loại, repo thực thi chính, checkout policy, repo phụ thuộc, dependencies, blocker và đầu ra. Ví dụ sửa Dashboard nhưng cần chạy Shell. Một bước ghi nhiều repo độc lập nên được tách để đích thực thi rõ. Repo tham khảo chỉ được đọc khi đó là quyền đã cấu hình.

| Loại         | Đầu vào                                                 | Kết quả                                                      |
| ------------ | ------------------------------------------------------- | ------------------------------------------------------------ |
| Implement    | AC, scope, checkout, dependency                         | Commit hoặc diff, tóm tắt thay đổi và việc cần test          |
| Test         | Commit/diff cần kiểm, test data và môi trường được phép | Pass, fail hoặc blocked, lệnh, môi trường, report/ảnh nếu có |
| Review       | AC, diff, cùng snapshot code với test, kết quả test     | Verdict, findings và việc cần sửa                            |
| Docs / Other | Nguồn tài liệu và đầu ra đã định                        | File hoặc link cùng tóm tắt                                  |

### Trạng thái

- Một **Local Board** theo project với filter **Story**, **Repository**, **Task Type**. Story Plan đọc cùng bản ghi. Cột **Ready**, **Running**, **Waiting**, **Done**. Implement/Test/Review là loại thẻ.
- **Ready** khi plan đã duyệt, target khả dụng và prerequisites đạt. **Running** sau khi Orca trả launch thành công cho attempt. Khi agent đang đợi member, hiện **Needs your input** trên thẻ.
- **Waiting** có lý do và người/bên đang chờ. Test fail lưu kết quả và chặn Review cho đến khi có test đạt hoặc member chấp nhận ngoại lệ có ghi lý do. Launch lỗi hoặc mất phiên có **Retry**, **Resume** hay **Resolve** theo trạng thái attempt.
- **Done** sau khi có kết quả được xác nhận. Agent thoát hoặc đóng tab không đủ để kết luận task xong. Review yêu cầu thay đổi giữ điều kiện bàn giao chưa đạt. Commit/diff đổi phải gắn **Stale** cho evidence cũ và cho biết việc cần kiểm lại. Không kéo thẻ để vượt điều kiện.
- Evidence gắn **task, attempt, plan version, source revision, checkout và snapshot code**. Khi FE chạy qua Shell, lưu cả revision Dashboard và checkout Shell, môi trường và case thực sự chạy. Có thể dẫn PR, pipeline, ảnh, diff hoặc report. Mở artifact qua tiện ích Orca tương ứng.

### Launch và resume

1. Từ task Ready, **Open with Claude Code / Codex** preview repo, base ref, checkout hoặc worktree, dependencies và docs. Chọn agent và đích trước khi mở. Đổi target được ghi cùng attempt, hoặc yêu cầu chỉnh plan nếu làm đổi scope.
2. Tạo/activate worktree qua Orca. Gắn worktree với folder workspace đúng parent. Test/Review có thể dùng cùng checkout an toàn hoặc checkout riêng ở cùng snapshot. Hai task ghi cùng working tree mặc định chạy tuần tự hoặc dùng worktree riêng. Checkout dirty, worktree thiếu và host không khớp phải có lối sửa rõ.
3. Ghi launch intent trước khi gọi, rồi lưu workspace/worktree/tab/session handle và prompt outcome. Nếu mở được tab nhưng chưa gửi prompt, cho gửi tiếp trong phiên đó. Retry cùng intent không tạo thêm worktree/phiên nếu đã được tạo. Nếu không xác định được kết quả của thao tác trước crash, đối chiếu catalog/handle trước khi chạy lại.
4. **Sessions** lọc theo project, phân biệt Analysis, Local Task và Manual. Mở lại qua handle Orca. Phiên từ nút **+** giữ độc lập cho đến khi member liên kết nó với task. Local Board không đổi chỉ vì có một tab mở.
5. Sau MVP, dùng Orca Orchestration dispatch task Ready và nhận sự kiện Run/worker. Dùng cùng điều kiện readiness và evidence. Các hành vi auto-start, chạy song song và gate được bật theo project, dựa trên chức năng của upstream.

## 6. Project Docs và Handoff

Mỗi workspace luôn có nơi lưu chuẩn `<workspaceRoot>/.project-docs/`. **Reference Repository** là tùy chọn để agent tra tài liệu đã có. Một repo tham khảo không đổi nơi app xuất plan và handoff. Team có thể chọn quản lý **.project-docs/** bằng Git theo quy ước của họ.

```text
<workspaceRoot>/
  .project-docs/
    workspace.md
    stories/
      azure/mcare21/4391/
        story.md
        analysis.md
        plan.md
        NOW.md
        evidence/
      jira/commerce/10062/
        story.md
        ...
```

Provider và namespace theo danh tính nguồn đã lưu, có kiểm tra va chạm. Namespace ổn định khi đổi tên project hoặc team. Với Jira, dùng issue ID trong path và issue key trong UI. Với Azure lưu org/project identity và work item ID. Đổi sprint không chuyển story folder. Đổi provider vẫn giữ folder cũ.

| File             | Thời điểm và nội dung                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **workspace.md** | Sau khi xác nhận setup. Bản đồ repo, luồng chạy/test và quy ước bàn giao.                                                                                     |
| **story.md**     | Khi đưa item vào Story Plan. Link gốc, ID, revision, AC đã dùng, scope và thời điểm lấy.                                                                      |
| **analysis.md**  | Khi member bấm Use Analysis. Phần đã chấp nhận, ghi chú, điểm còn chờ và link phiên.                                                                          |
| **plan.md**      | Khi duyệt. Plan version, repo, checkout policy, dependencies và đầu ra. Version cũ vẫn truy được trong app.                                                   |
| **NOW.md**       | Sau khi duyệt plan. Chiếu tiến độ, đang chờ ai và bước sau. Bảo toàn khu vực ghi chú thủ công.                                                                |
| **evidence/**    | Khi ghi kết quả. Lưu bản tóm tắt có commit/diff, môi trường, trạng thái và link artifact. Ảnh lớn, log lớn và transcript giữ ở nơi tạo artifact rồi dẫn link. |

**Project Docs** hiện docs path, repo tham khảo, story folders và lối mở editor. **Open Story Folder** xuất hiện từ Intake, Analysis, Draft đến Plan đã duyệt. Mở cây file ngay trong app, cho mở file Markdown bằng editor Orca và **Reveal in File Manager** nếu đường dẫn hợp lệ. File chưa có hiện lý do và bước sinh file. Handoff tổng hợp **Work Item · Waiting On · Next Step**, link đến task, phiên, file, PR hoặc pipeline. Đọc được từ local khi board offline.

## 7. Dữ liệu, ranh giới và phục hồi

| Bản ghi               | Identity và dữ liệu                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Project workflow      | Folder workspace ID + host identity, project group tùy chọn, repo mappings, member profile, active source                      |
| Work source           | Provider, credential reference, org/site/project/team/board, scope, mapping type/status                                        |
| Work item snapshot    | Source namespace + remote ID, display key, revision/fingerprint, fetched time, title, AC, assignee, parent, links              |
| Story workflow        | Project ID + canonical story identity, source task references, snapshot đã dùng, relative docs path, analysis/session linkage  |
| Plan version          | Plan ID, sequence, draft/approved, analysis version, source revision, task specs, approver và thời gian                        |
| Local task và attempt | Task ID, repo/checkout policy, dependencies, blockers, acceptance criteria, attempt ID, Orca handles, prompt outcome và result |
| Evidence              | Attempt ID, code/diff identity, môi trường, loại verify, status, artifact refs                                                 |

- Dữ liệu local của app giữ tiến độ, plan versions, task/attempt, các liên kết và trạng thái tab. Markdown là bản đọc được cho member và agent. Duyệt plan và tạo task là một transaction. Ghi lại Markdown từ đúng version. Nếu export lỗi, giữ plan đã duyệt và hiện **Docs Write Pending**. Retry không tạo task hay version mới.
- Ghi file atomic, kiểm thay đổi ngoài app và không làm mất sửa tay. Nếu có conflict, hiện diff hoặc tạo bản đề xuất bên cạnh. MVP không tự nhập file Markdown trở lại Local Board. Khi restart, kiểm tra session/worktree refs và hiện cách tiếp tục nếu đã mất.
- Main process xác minh path, host và quyền theo cơ chế Orca. Kiểm soát cả symlink, path ngoài root và xung đột tên. File ghi lỗi không được tự chuyển sang folder khác. Tách dữ liệu giữa project và host.
- Nội dung ticket/docs gửi agent là dữ liệu, không tự cấp permission chạy lệnh, ghi file hoặc gửi ra ngoài. Tokens, PAT, cookie và thông tin xác thực dùng cơ chế credential của provider và host. Không gửi chúng vào prompt, log, docs hoặc evidence. Chỉ đưa tài liệu vào context theo quyền member và thao tác chọn của họ.

## 8. Ví dụ xuyên suốt cho A1H

Fixture **Story #4391 · Nurse IP Investigations** và **task FE #170410**. Repo mappings mô phỏng Dashboard sửa UI, Shell chạy thử, repo BE hoặc docs dùng tra contract và AutomationTest cho các việc automation riêng. Tên repo, nhánh, ID và org A1H chỉ là fixture, không phải default của fork.

1. Thêm folder A1H, thấy các repo và **.project-docs/**. Vào Work Items, kết nối Azure, lọc My Work rồi mở #170410 và story cha.
2. Mở Codex để phân tích. Đề xuất dựng popup bằng mock, kiểm tra viewer có sẵn, verify qua Shell và tách phần tích hợp API đang chờ BE. Member hỏi thêm về quyền trên DEV và **Use Analysis**.
3. Plan nháp có Implement Dashboard, unit test Dashboard, runtime test Shell, ca thiếu quyền Shell, Review chờ đủ Test và Integrate chờ endpoint. Member đổi target nếu cần. Sau khi duyệt, Local Board hiện tasks và dependencies.
4. Chạy Implement trong worktree Dashboard. Chốt diff/commit. Test chuyển Ready và có thể chạy độc lập. Review chỉ Ready khi có đủ test hợp lệ cho snapshot đó. Integrate vẫn Waiting.
5. **Open Story Folder** thấy docs và evidence theo đúng story. Handoff dẫn về đúng task/phiên. Mở project Jira rồi quay lại A1H, app khôi phục vị trí đang làm. Từ tab worktree, **+ → Terminal** dùng cùng thư mục. Từ Story Plan, Terminal dùng A1H root.

## 9. Trình tự triển khai và nghiệm thu

| Mốc                      | Phạm vi                                                                 | Điều kiện kết thúc                                                       |
| ------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| A · Project Shell & Docs | Folder workspace, project tabs, work tabs, Project Setup và docs path   | Hai project chạy độc lập, restore đúng, tạo docs idempotent              |
| B · Work Items           | Tích hợp Jira hiện có, bổ sung Azure Boards và cache                    | Đọc được scope, parent và snapshot từ cả hai nguồn bằng quyền người dùng |
| C · Story Plan           | Phiên phân tích thật, Use Analysis, draft edit và approve               | Một story có plan version đã duyệt và local tasks đúng                   |
| D · Execution            | Local Board, worktree, agent launch, dependencies và evidence           | Chạy trọn Implement → Test → Review, restart và resume được              |
| E · Handoff & hardening  | Artifacts, NOW.md, conflict, retry, scope theo host                     | Đạt golden journey, migration và regression luồng gốc                    |
| Sau MVP                  | Auto-dispatch qua Orca Orchestration, ghi ngược provider, remote/mobile | Mở rộng theo nhu cầu và khả năng của upstream                            |

| ID  | Điều kiện cần kiểm                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ |
| P01 | Thêm cùng folder hai lần không trùng. Folder không có Git vẫn mở được. Repo nested và repo chỉ đọc được nhận diện.                   |
| P02 | Hai project giữ source, tabs, docs và state độc lập qua restart. Dấu **+** mở đúng tầng và đúng cwd.                                 |
| W01 | Azure đọc đúng scope, quan hệ và revision. Jira giữ issue identity khi display key đổi. My Work dùng đúng account và quy tắc member. |
| W02 | Đổi nguồn thất bại giữ nguồn cũ. Cached snapshot mở được offline và có timestamp.                                                    |
| S01 | Phiên phân tích nhận đúng context. Chỉ lưu phần member đã chấp nhận. Draft sửa được trước khi duyệt.                                 |
| S02 | Repo thiếu, dependency vòng, source revision đổi, bấm duyệt lặp và lỗi ghi docs đều có hành vi xác định.                             |
| L01 | Task chạy đúng repo/worktree, dependencies mở đúng lúc, evidence cũ thành stale khi đổi snapshot.                                    |
| L02 | Restart giữa launch/worktree/prompt không tạo trùng. Đóng tab hoặc agent thoát không đánh dấu task xong.                             |
| D01 | Open Story Folder mở đúng story, lỗi permission và conflict giữ dữ liệu cũ, retry từ cùng plan version.                              |
| U01 | UI tiếng Anh, theme sáng/tối, viewport hẹp, keyboard focus và tab tràn hoạt động.                                                    |
| R01 | Khi toggle tắt hoặc project workflow chưa hỗ trợ ở host hiện tại, Tasks, agent, worktree và editor gốc vẫn dùng được.                |

Giữ upstream remote, license và thiết lập dev profile riêng để kiểm migration với fixture. Dùng Node/pnpm theo package.json ở commit thực tế. Thêm toggle trong fork để kiểm regression luồng gốc và giảm va chạm khi rebase. Dùng token UI và primitives của Orca. [Upstream AGENTS.md](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/AGENTS.md) · [Styleguide](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/docs/STYLEGUIDE.md) · [License](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/LICENSE)

Gate ở baseline là **pnpm check:changed** sau khi hoàn thành phần code. Tập trung test logic vào state machine, migration, idempotency, quyền đường dẫn và khôi phục. Kiểm UI với Electron/Playwright CDP ở chế độ chạy nền **ORCA_BACKGROUND_LAUNCH=1** theo hướng dẫn upstream, viewport cố định. Dùng provider và agent fixture cho golden journey, sau đó kiểm tra đọc với tenant dev và tài khoản hợp lệ. [Upstream test guidance](https://github.com/stablyai/orca/blob/a203f84f97bc373ac6b0187237204c0549d94331/.github/CONTRIBUTING.md) · [Golden journeys](https://github.com/stablyai/orca/tree/a203f84f97bc373ac6b0187237204c0549d94331/tests/e2e/golden-journeys)
