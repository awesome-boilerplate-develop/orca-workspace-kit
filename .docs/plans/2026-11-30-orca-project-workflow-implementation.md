# Orca Project Workflow Implementation Plan

> Bản nháp để review và brainstorm từng chức năng. Trạng thái của mọi mục là **Chờ review**. Sau khi một mục được duyệt và có yêu cầu triển khai riêng, dùng `superpowers:executing-plans` hoặc `superpowers:subagent-driven-development` theo phương thức đã thống nhất.

**Mục tiêu** · Tích hợp dần Workspace Workflow vào fork Orca, từ chọn workspace đến phân tích story, giao task theo repo, ghi kết quả và bàn giao.

**Kiến trúc đề xuất** · Tái sử dụng bề mặt native của Orca cho folder, tabs, agent, editor, worktree và panel phải. Workflow sở hữu snapshot story, bản phân tích đã chốt, plan, local task và evidence. Azure DevOps và Jira đưa dữ liệu qua cùng đầu vào story, còn Local Board đọc task đã duyệt trong workspace.

**Nền tảng** · Desktop Orca, TypeScript/React, Electron và test runner của checkout thực tế.

**Tài liệu gốc** · [Spec theo HTML final](../specs/2026-11-29-orca-project-workflow-design.md). Mã màn trong ngoặc vuông ở mỗi mục đối chiếu với mục 3 của spec.

## Cách dùng plan khi review

1. Chọn một mã chức năng. Mở màn liên quan trong HTML final và diễn lại cả đường chính lẫn tình huống lỗi trong cột nghiệm thu.
2. Brainstorm câu hỏi ở hàng đó. Ghi quyết định, phạm vi và thay đổi so với HTML ngay cạnh mã. Có thể duyệt, sửa hoặc hoãn từng mục.
3. Sau khi được giao triển khai, xác nhận file tích hợp, interface và lệnh test tại checkout của fork. Kiểm chứng độc lập mục đó với fixture giả lập trước khi chuyển sang mục phụ thuộc. Mỗi mục có thể được review riêng.
4. Khi kết thúc phase, diễn lại demo cuối phase. Những chức năng ở phase sau chỉ xuất hiện trong menu khi đã có đích đến phù hợp.

Phase 0–5 đi theo thứ tự làm việc. Phụ thuộc trong bảng là điều kiện kỹ thuật gần nhất, bên cạnh các phần đã hoàn thành của phase trước. Một hàng nhỏ có thể được duyệt thiết kế trước dù còn chờ phụ thuộc triển khai.

## Hợp đồng dữ liệu giữa các chức năng

Điểm tích hợp cụ thể với Orca (file, IPC, store) nằm trong plan triển khai của từng phase, bắt đầu từ [Phase 1 · Plan triển khai](2026-11-30-phase1-implementation.md). Ký hiệu dưới đây diễn tả hợp đồng cần giữ giữa các chức năng.

- **Workspace** là một Repo của Orca ở folder gốc, kiểu nhiều repo hoặc một repo. Cấu hình (repo, role, agent mặc định, team docs, tối đa một provider) nằm trong `.workspace/instructions.md`. Trạng thái điều hướng được lưu theo workspace trên máy.
- **Story snapshot** dùng provider, scope nguồn, ID bất biến và revision trong workspace. Key hiển thị có thể đổi. Với story local, app cấp ID lúc tạo.
- **Analysis → approved plan** gắn revision nguồn đã chọn. Approval nhận diện bằng story và plan revision. Mỗi local task có ID duy nhất trong plan và repo đích. Plan mới giữ lịch sử task và attempt cũ.
- **Attempt** gắn một task, checkout thực, phiên native nếu có, và kết quả. Evidence gắn code snapshot cùng các checkout tham gia test. Story Plan, Local Board và Handoff đọc cùng trạng thái.
- **Personal docs** dùng `.personal-docs/` của workspace. Main/runtime resolve path và quyền. Markdown là phần nhìn thấy được của người dùng. Cách lưu workflow và cơ chế xuất lại Markdown khi lỗi sẽ được chốt ở 2.2 và 3.4.
- Dùng label tiếng Anh trong UI, fixture tổng hợp và profile dev riêng. Board ngoài chỉ đọc. Việc ghi nhận kết quả là thao tác chủ ý của member.

## Phase 0 · Baseline Orca

**Đã xong** · App chạy headless với profile riêng qua fixture e2e, chụp UI qua CDP. Lệnh chạy, bố cục thật và các điểm tích hợp đã kiểm nằm ở mục 0 và 2 của [Phase 1 · Plan triển khai](2026-11-30-phase1-implementation.md). Phần còn mở của 0.3 (nhúng phiên agent vào Project Setup, cách agent trả plan về cho Orca) chuyển thành spike của bước 6.

## Phase 1 · Workspace và app shell

**Trạng thái review** · Mốc giao diện: [Prototype](../specs/workspace-kit-prototype.html).

| Mã                 | Trạng thái                                                                                                          | Spec                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1, 1.3           | Đã chốt spec                                                                                                        | [Workspace Tabs + Khôi phục ngữ cảnh](../specs/2026-11-30-workspace-tabs-context.md)                                                                       |
| 1.2, 1.7, 1.8, 1.9 | Đã chốt spec. 1.7–1.9 nay là Project Setup có hướng dẫn                                                             | [Add Workspace + Project Setup](../specs/2026-11-30-add-workspace-project-setup.md)                                                                        |
| 1.4, 1.5, 1.6      | Đã chốt spec                                                                                                        | [Thanh trái, menu workflow và Overview](../specs/2026-11-30-sidebar-overview.md)                                                                           |
| 1.10               | Đã chốt spec: agent và New Terminal luôn ở root, thêm New Terminal in… ▸ repo con, không có Open in Another Folder  | [Workspace Tabs](../specs/2026-11-30-workspace-tabs-context.md) mục 5                                                                                      |
| 1.11               | Đã chốt: repo con đăng ký như project bình thường (D14); panel phải dùng thẻ từng repo cho Source Control và Checks | [Add Workspace + Project Setup](../specs/2026-11-30-add-workspace-project-setup.md), [Workspace Tabs](../specs/2026-11-30-workspace-tabs-context.md) mục 6 |

**Plan triển khai** · [Phase 1 · Plan triển khai](2026-11-30-phase1-implementation.md), chia thành 6 bước triển khai. Các mục còn chờ review:

| Mã   | Chức năng và phụ thuộc                         | Kiểm chứng khi triển khai                                                                                                                                | Trọng tâm brainstorm                             |
| ---- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1.10 | **Dấu + của work tabs** [A02] · 1.3.           | Menu mở Claude Code, Codex hoặc Terminal. Từ phiên native giữ cwd, từ workflow dùng root. **Open in Another Folder…** mới mở picker, Cancel giữ các tab. | Thứ tự launcher và context checkout đang active. |
| 1.11 | **Repo con trong panel phải** [R01–R04] · 1.2. | Source Control và Checks hiện được thay đổi của repo con đã đăng ký khi đang ở workspace. Đổi tab panel hoặc ẩn/hiện giữ tab giữa.                       | Cách nhóm nhiều repo con trong panel.            |

**Demo cuối phase** · Thêm một workspace nhiều repo và một workspace một repo từ header, đi hết Project Setup, chuyển qua lại giữa hai tab rồi restart. Mở agent ở root và kiểm agent đọc `.workspace/instructions.md` trước.

## Phase 2 · Story và Analysis

**Trạng thái review** · Đã chốt spec 2.1–2.9 ở [Story và Analysis](../specs/2026-11-30-story-analysis.md) (P1–P10). Cột "Kiểm chứng" dưới đây là bản trước brainstorm; khi lên plan triển khai sẽ lấy theo spec đó.

| Mã  | Chức năng và phụ thuộc                                                                                                                        | Kiểm chứng khi triển khai                                                                                                                                                                       | Trọng tâm brainstorm                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 2.1 | **Intake local và story fixture** [B04, S01] · 1.6. Mở từ **Analyze Story**, hỗ trợ nhập tay hoặc chọn Markdown/fixture và xác nhận metadata. | Nhập #1001 với task con #1002, AC, revision và scope. Hai workspace có cùng key vẫn tạo hai story độc lập. Cancel không tạo snapshot.                                                           | Các trường bắt buộc và rules khi import lại.                                        |
| 2.2 | **Lưu snapshot và nhận revision mới** [S01, D01] · 2.1, 1.9.                                                                                  | Snapshot đã xác nhận sinh story.md. Import revision mới hiện **Source Updated** và giữ analysis/plan gắn revision cũ cho tới khi member quyết định.                                             | Định danh scope, lưu phiên bản, cơ chế xung đột khi Markdown đã được sửa ngoài app. |
| 2.3 | **Story Plan và tab Analysis** [S01] · 2.2.                                                                                                   | Header và metadata giống final. Có ba tab **Analysis**, **Local Tasks**, **Evidence**. Analysis hiện AC, notes, agent discussion và blocker. Các tab chưa có dữ liệu có empty state.            | Autosave notes và hiển thị snapshot/revision.                                       |
| 2.4 | **Preview ngữ cảnh gửi agent** [S01] · 2.3, 1.8.                                                                                              | Preview hiện root, revision, repo và docs được chọn. Bỏ một tài liệu làm tài liệu đó vắng khỏi context thực tế. Cancel giữ story.                                                               | Nội dung mặc định, attachment và cách thể hiện nội dung sẽ gửi.                     |
| 2.5 | **Mở phiên Analysis native** [S02] · 2.4, 0.3.                                                                                                | Mở đúng agent, cwd, story và revision. **Back to Story Plan** giữ phiên. Lỗi gửi prompt sau khi tab đã mở cho retry trên cùng tab.                                                              | Handoff prompt trên chat/terminal, trạng thái chỉ mở tab nhưng chưa gửi.            |
| 2.6 | **Use Analysis và Save Analysis** [S03] · 2.5, 2.2.                                                                                           | Lưu đúng revision, tóm tắt, Waiting on, Next step và session ref nếu có. Lỗi ghi giữ input cho Retry. Cancel giữ phân tích đã lưu trước đó.                                                     | Member nhập/dán kết luận, xem lại các bản phân tích đã chốt.                        |
| 2.7 | **Open Story Folder** [D01, R01] · 2.2, 1.11.                                                                                                 | Mở Explorer đúng thư mục và Markdown trong work tab. Trước khi duyệt plan, mở story.md; khi có plan.md, mở plan.md. Đường dẫn thoát root, symlink ngoài root và file chưa tạo có trạng thái rõ. | File mặc định, quy tắc path và hành vi khi panel đang ẩn.                           |
| 2.8 | **Project Docs** [D01] · 2.7.                                                                                                                 | Menu mở docs theo story hoặc workspace. Liệt kê file đã có, có thể mở cùng file trong editor từ cả hai điểm vào. Repo docs tham chiếu nằm trong context khi đã được chọn.                       | Danh sách story folders, nhu cầu Download Markdown ngoài demo.                      |
| 2.9 | **Sessions và resume phân tích** [A01, R02] · 2.5, 1.10.                                                                                      | Sessions phân biệt Analysis với Manual. Tab đóng mở lại từ Sessions hoặc Agents. Phiên không còn khả dụng cho đọc dữ liệu đã lưu và mở phiên mới đúng snapshot.                                 | Dùng session reference native nào để khôi phục sau restart.                         |

**Demo cuối phase** · Nhập #1001, làm việc trong native agent, lưu kết luận, restart và mở đúng Story Folder cùng bước tiếp theo.

## Phase 3 · Plan và Local Board

| Mã  | Chức năng và phụ thuộc                                 | Kiểm chứng khi triển khai                                                                                                                                            | Trọng tâm brainstorm                                                          |
| --- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 3.1 | **Create Draft Plan** [S04] · 2.6.                     | Dùng phân tích đã chốt để tạo draft với Implement/Test/Review. Bấm lại mở cùng draft. Local Board vẫn trống.                                                         | Nguồn đề xuất task và mức quyết định do member giữ.                           |
| 3.2 | **Chỉnh task và repo đích** [S04] · 3.1, 1.7.          | Thêm, sửa, xóa task, chọn repo, checkout policy, blocker và đầu ra. Dòng thiếu repo chỉ rõ lỗi, repo đã mất không được duyệt.                                        | Trường bắt buộc tối thiểu và cách chọn repo theo role.                        |
| 3.3 | **Sửa và kiểm dependency** [S04] · 3.2.                | Hiện prerequisite và thứ tự. Tự phụ thuộc, tham chiếu task mất và chu trình đều báo tại task liên quan.                                                              | Cách sửa dependency khi xóa task, thể hiện task chờ ngoài plan.               |
| 3.4 | **Approve & Create Local Tasks** [S04–S05] · 3.3, 2.2. | Kiểm lại target và source revision. Bấm đúp hoặc retry tạo một bộ task cho cùng revision. Lỗi xuất plan.md/NOW.md giữ approval và cho xuất lại.                      | Điểm lưu approval, version tiếp theo, xử lý sự cố giữa approval và xuất docs. |
| 3.5 | **Local Tasks theo repo** [S05] · 3.4.                 | Sau duyệt, nhóm đúng repo, giữ ID và trạng thái. Chọn bước đổi inspector, hiện prerequisite/blocker. Plan mới giữ lịch sử plan cũ.                                   | Hành vi với task đang chạy khi duyệt revision mới.                            |
| 3.6 | **Local Board và cột trạng thái** [L01–L02] · 3.4.     | Trạng thái trống có CTA. Bốn cột **Ready**, **Running**, **Waiting**, **Done** dùng cùng dữ liệu với Story Plan. Các trạng thái có dữ liệu thật dần theo Phase 4.    | Quy tắc ưu tiên blocker, dependency và kết quả đã ghi.                        |
| 3.7 | **Lọc story, repo và mở đúng task** [L02] · 3.5, 3.6.  | Board giới hạn theo workspace. Chọn story đã duyệt, lọc repo; bấm thẻ mở đúng **Story Plan → Local Tasks** và task inspector, kể cả hai story có task I1 giống nhau. | Phạm vi mặc định và điểm quay về sau khi đổi filter.                          |
| 3.8 | **Ghi Verify thủ công** [L02, L05] · 3.6.              | Member ghi kết quả xác minh cho task đủ điều kiện. Task bị chặn vẫn hiện lý do. Cả hai view cập nhật cùng kết quả, tracker giữ trạng thái nguồn.                     | Kết quả tối thiểu và ai xác nhận trước khi dùng agent execution.              |

**Demo cuối phase** · Tạo draft với repo `storefront-web` và `checkout-e2e`, thử duyệt sai dependency, sửa và duyệt. Lọc Board theo repo rồi mở đúng bước trong Local Tasks.

## Phase 4 · Agent theo task, Evidence và Handoff

| Mã  | Chức năng và phụ thuộc                                    | Kiểm chứng khi triển khai                                                                                                                                                                                                                                            | Trọng tâm brainstorm                                                |
| --- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 4.1 | **Task Launch Preview** [L03] · 3.5, 1.8.                 | Hiện repo, checkout, cwd, context, output. Task Waiting hiện lý do và thiếu hành động launch. Cancel giữ task.                                                                                                                                                       | Mặc định agent, chọn checkout có sẵn và base ref.                   |
| 4.2 | **Launch trên checkout có sẵn** [L03, A01] · 4.1, 2.5.    | Task Ready mở native agent tại repo đúng và tạo attempt. Retry cùng yêu cầu sau lỗi nửa chừng nối lại tab đã mở.                                                                                                                                                     | Trạng thái pending launch và cách gỡ phiên trùng.                   |
| 4.3 | **Launch trong worktree mới** [L03, R03] · 4.2.           | Native Orca tạo hoặc tái dùng worktree đúng repo và ref. Cwd do Orca trả về. Lỗi tạo/lỗi mở phiên có thể retry mà không nhân đôi worktree. Agent theo H1 hướng A (spec Project Setup mục 8): tab thuộc worktree, cwd là root, `--add-dir <worktree>`; B là dự phòng. | Quy tắc tái sử dụng, base branch và worktree bị xóa.                |
| 4.4 | **Resume và lịch sử attempt** [A01, L04, R02] · 4.2, 2.9. | Mở đúng phiên từ task hoặc Sessions. Đóng tab không đánh Done. Phiên mất vẫn giữ attempt và cho mở tiếp theo chính sách retry.                                                                                                                                       | Khi nào resume phiên cũ hoặc tạo attempt mới.                       |
| 4.5 | **Record Result** [L04] · 4.4, 3.8.                       | Ghi **Complete**, **Blocked**, **Needs Changes** cùng summary, evidence ref nếu có. Chỉ attempt hiện hành được ghi kết quả. Retry giữ kết quả cũ trong lịch sử.                                                                                                      | Điều kiện tối thiểu để Complete, cách quay lại task bị chặn.        |
| 4.6 | **Evidence theo snapshot** [L05] · 4.5.                   | Hiện kết quả, môi trường và link. Test nhiều repo giữ checkout tương ứng. Đổi snapshot đánh **Stale** và Review chờ bằng chứng phù hợp.                                                                                                                              | Định nghĩa snapshot khi có diff chưa commit và test qua nhiều repo. |
| 4.7 | **Handoff và NOW.md** [H01, D01] · 4.6, 3.7.              | Liệt kê việc tiếp theo, Waiting On và link về task/phiên/docs. Restart vẫn tìm đúng bước. Export lại giữ phần ghi chú thủ công.                                                                                                                                      | Thứ tự việc cần làm, liên kết pipeline và trạng thái hoàn tất.      |

**Demo cuối phase** · Chạy Implement → Test → Review với repo khác nhau, ghi một kết quả Blocked, retry rồi mở Evidence và Handoff từ phiên mới.

## Phase 5 · Board trong Tasks và provider

**Trạng thái review** · Phần kết nối của 5.4–5.5e (chọn nhà cung cấp, verify, chọn scope, lưu kết nối chỉ đọc) đã chốt thành bước **Work Source** của Project Setup, xem [Add Workspace + Project Setup](../specs/2026-11-30-add-workspace-project-setup.md) mục 3.7. Phần còn lại của Phase 5 vẫn chờ review.

| Mã   | Chức năng và phụ thuộc                                              | Kiểm chứng khi triển khai                                                                                                                                                                              | Trọng tâm brainstorm                                                                       |
| ---- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| 5.1  | **Board List trong Tasks** [B01, B04] · 1.5, 2.1.                   | Sidebar **Board** mở bề mặt **Tasks** và hàng work tabs hiện **Tasks**. List tìm theo key/title, có empty state, item local và đường vào intake.                                                       | Phạm vi reuse Tasks, phần hiển thị list và detail do workflow bổ sung.                     |
| 5.2  | **Item detail và Analyze & Plan** [B01] · 5.1, 2.3.                 | Detail hiện AC, parent, revision và link nguồn khi có. Chọn CTA theo trạng thái story mới/draft/approved. Parent không truy cập được thì xác nhận scope trước.                                         | Trình bày detail và parent resolution.                                                     |
| 5.3  | **Kanban dùng cùng query** [B02] · 5.1, 5.2.                        | Chuyển List/Kanban giữ filter. Cột dùng mapping provider hoặc ghi rõ nhóm theo status. Chọn card mở cùng chi tiết.                                                                                     | Mapping cột, mục tiêu hiển thị khi thiếu mapping.                                          |
| 5.4  | **Connect Board và Manage Connection** [W03, B04, C01] · 1.7, 5.1.  | Cả Board và Project Setup mở cùng dialog gắn đúng workspace. Chưa kết nối hiện Connect Board. Đã kết nối hiện Manage Connection, provider và phạm vi. Cancel trở về điểm mở.                           | Component nào giữ form thử và component nào đọc active source.                             |
| 5.5  | **Azure DevOps Services (Cloud)** [C02] · 5.4.                      | Chọn Services hiện Organization URL và Verify Azure CLI Session. Verify trả account và org của fixture. Lỗi hoặc thiếu phiên hiện đường thử lại.                                                       | Tái sử dụng Entra/Azure CLI, phiên desktop và quyền đọc tối thiểu.                         |
| 5.5a | **Azure DevOps Server (Self-hosted)** [C02] · 5.4.                  | Chọn Server hiện Collection URL, ô PAT che giá trị và Verify Connection. Verify dùng collection và không gọi Azure CLI. PAT bị từ chối giữ nguồn cũ.                                                   | Server/version cần hỗ trợ, PAT theo deployment và thời điểm review Windows Authentication. |
| 5.5b | **Jira Atlassian Cloud** [C03] · 5.4.                               | Form có site URL, API token và email theo kiểu token. Hai kiểu token có test xác minh theo hợp đồng Orca ở baseline.                                                                                   | Dùng lại form hay mở luồng Jira native, copy theo quyền đọc thực tế.                       |
| 5.5c | **Jira Self-hosted** [C03] · 5.4.                                   | Chọn Self-hosted hiện server URL và PAT. Lỗi truy cập giữ form để thử lại và giữ cấu hình active.                                                                                                      | Triển khai được hỗ trợ, cách xử lý instance nội bộ và dùng lại Jira native.                |
| 5.5d | **Choose Board Scope** [C04] · ít nhất một nhánh verify ở 5.5–5.5c. | Cùng bước scope nhận account đã verify. Azure chọn Project → Team → Board, Jira chọn Project → Board or filter. Đổi lựa chọn cha làm mới lựa chọn con. Không xác nhận được khi thiếu scope hoặc quyền. | Thứ tự tải và default khi có duy nhất một lựa chọn. Review cùng từng nhánh đã bật.         |
| 5.5e | **Xác nhận và đổi kết nối đang dùng** [C04–C05] · 5.5d, 5.1.        | Connect Board chỉ kích hoạt khi scope hợp lệ rồi mở Tasks đúng scope ở chế độ đọc. Cancel, Back và lỗi giữa chừng giữ config cũ. Local Tasks và snapshot đã lưu không bị xóa.                          | Điểm lưu credential và config, nguyên tử khi ghi, điều hướng sau khi lưu.                  |
| 5.5f | **Xác thực lại kết nối** [C05] · 5.5e.                              | Phiên hoặc token hết hạn mở Manage Connection đúng provider/hosting. Lỗi giữ scope và tài liệu hiện có. Khôi phục kết nối đọc lại đúng phạm vi.                                                        | Trạng thái auth lỗi và offline, dữ liệu được giữ khi chưa khôi phục được.                  |
| 5.6  | **Đọc Azure work item** [B01] · 5.2, 5.5e.                          | Đọc danh sách có phân trang, AC, revision và quan hệ cha–con. Mở #1001 qua cùng intake đã dùng với fixture. Kiểm tra chỉ đọc.                                                                          | Query theo board/team, phép chuẩn hóa và quy tắc lấy revision.                             |
| 5.7  | **My Work và parent từ task con** [B01–B03] · 5.6.                  | Lọc theo member đã xác minh. Khi bật rule task con, một story được giao người khác vẫn hiện nếu có task giao member hiện tại; chi tiết giải thích vì sao.                                              | Rule theo workspace và cách hiện item thiếu identity.                                      |
| 5.8  | **Cache và offline** [B01–B04] · 5.6, 2.2.                          | Cached item hiện thời điểm lấy. Lỗi mạng/auth vẫn mở được snapshot đã lưu, không lẫn dữ liệu hai workspace. Sync lại có revision thì hiện Source Updated.                                              | TTL, pagination khi offline, phân biệt cache và snapshot đã xác nhận.                      |
| 5.9  | **Jira native vào cùng intake** [B03] · 5.2, 5.5e, 5.8.             | Jira dùng client/board sẵn có. Mở **STORE-762** bằng cùng CTA. Thay key vẫn tìm được story theo ID gốc. Đổi workspace Azure/Jira giữ filter, story và phiên riêng.                                     | API native nào cấp stable ID/scope, xử lý issue độc lập và sub-task.                       |

**Demo cuối phase** · Mở các nhánh Azure Services, Azure Server, Jira Cloud và Jira Self-hosted. Verify, chọn phạm vi, mở Tasks, thử hủy đổi nguồn và kiểm kết nối của workspace còn lại. Sau đó duyệt List/Kanban, My Work, Story Plan và khả năng mở snapshot khi offline.

## Các tình huống phải thấy trong review

| Tình huống                                                    | Mục chịu trách nhiệm |
| ------------------------------------------------------------- | -------------------- |
| Trùng display name, folder moved hoặc không có Git            | 1.1–1.3              |
| Hai workspace cùng story key, revision mới khi đã có kết luận | 2.1–2.2, 3.4         |
| Docs nằm sau symlink ngoài root hoặc quá trình ghi lỗi        | 1.9, 2.6–2.7, 3.4    |
| Đã tạo worktree nhưng mở agent lỗi hoặc retry trùng           | 4.2–4.4              |
| Hết phiên xác thực, đổi provider lỗi, cache còn đọc được      | 5.4–5.9              |
