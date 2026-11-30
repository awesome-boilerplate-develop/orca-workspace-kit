# Workspace Tabs + Khôi phục ngữ cảnh

Spec nhỏ theo chức năng · Chờ review · Chi tiết hóa W01 (header) và mục 1.1, 1.3 của plan. Dựa trên D1 của [spec Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md): workspace là một Repo của Orca ở folder gốc.

**Mốc giao diện** · [Prototype](workspace-kit-prototype.html). Header hai hàng, tab workspace có dấu chấm báo hiệu, nút × có hộp thoại xác nhận, panel phải dùng chung.

## 1. Hiện trạng Orca

| Điểm                  | Hiện trạng                                                                                                                                                                           | Hệ quả                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| Work tabs             | Thanh tab terminal/editor/browser được đẩy vào `#titlebar-tabs` (`TerminalTitlebarTabs.tsx:66-117`). Khi chia đôi màn hình, mỗi nhóm tự vẽ thanh tab của mình.                       | Tab workspace và work tabs tranh nhau chỗ trên titlebar. |
| Nhớ ngữ cảnh          | Lưu xuống đĩa theo **worktree**: tab, file, layout, tab đang chọn (`workspace-session-state-types.ts:48-118`). `lastVisitedAtByWorktreeId` cũng được lưu.                            | Phần lớn của 1.3 đã có sẵn.                              |
| Repo `kind: 'folder'` | Có worktree gốc với id `${repo.id}::${repo.path}` (`repo-worktrees.ts:36-45`, `worktree/id.ts:16-22`).                                                                               | Tab gắn vào được y như repo git.                         |
| Còn thiếu             | Không có "worktree gần nhất theo repo". `activeView` là một giá trị chung cho cả app. Repo không có trạng thái "thư mục không còn tồn tại" (chỉ FolderWorkspace và ProjectGroup có). | Ba việc phải làm thêm.                                   |

## 2. Quyết định

| #   | Quyết định                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1  | **Hai hàng.** Hàng tab workspace và nút **+** nằm ở đầu cột giữa (Orca không có titlebar chạy ngang cả cửa sổ: cột trái giữ điều khiển cửa sổ). Work tabs vốn đã nằm trong tab group, nay ở hàng thứ hai. Tắt hai cờ khiến tab group tự làm titlebar (`reserveCollapsedSidebarHeaderSpace`, `reserveClosedExplorerToggleSpace` trong `TabGroupSplitNodeTree.tsx:63-64`). |
| T2  | Chỉ hiện các workspace thêm qua **+ Add Workspace**, không phải mọi repo trong Orca. Repo con đã đăng ký của một workspace không thành tab riêng. Lần đầu mở fork, project cũ tự thành tab theo D16 của [spec Add Workspace + Project Setup](2026-11-30-add-workspace-project-setup.md).                                                                                 |
| T3  | Thứ tự tab kéo thả được, lưu trên máy (Orca userData), không ghi vào `.workspace/instructions.md`.                                                                                                                                                                                                                                                                       |
| T4  | Bấm **×** khi workspace còn phiên agent hoặc terminal đang chạy thì **hỏi xác nhận**: dừng các phiên rồi đóng, hoặc Cancel. Không có phiên nào đang chạy thì đóng luôn. Đóng tab không đụng tới file trên ổ đĩa. Mở lại bằng **+** là có đủ cấu hình.                                                                                                                    |
| T5  | Panel phải **dùng chung** cho mọi workspace, như Orca hiện tại và spec R04. Chuyển workspace thì giữ nguyên tab panel đang xem, chỉ nội dung đổi theo workspace mới.                                                                                                                                                                                                     |

## 3. Tab workspace (1.1)

- **Tên tab:** tên workspace, sửa được trong Project Setup. Hai workspace trùng tên thì tab ghi thêm tên thư mục cha bằng chữ mờ, ví dụ `A1H · fpt`. Rê chuột luôn thấy đường dẫn đầy đủ.
- **Workspace trên remote host:** tab có thêm nhãn host.
- **Tab đang mở:** được tô nổi.
- **Dấu chấm báo hiệu:** khi trong workspace có agent đang chờ trả lời, dùng lại hệ thống attention của Orca.
- **Nhiều tab quá:** tab co lại tới độ rộng tối thiểu, tên cắt bớt `…`. Vẫn không đủ chỗ thì các tab dư vào menu `»`. Tab đang mở luôn được hiện.
- **Thư mục không còn tồn tại:** tab mờ đi và có icon cảnh báo. Bấm vào thì mở màn _Folder not found_ với **Locate…** (chọn lại đường dẫn, cập nhật đường dẫn của Repo) và **Remove from tabs**. Cần thêm trạng thái đường dẫn cho Repo, mở rộng từ `folder-workspace-path-status`.
- **Bàn phím và trình đọc màn hình:** hàng tab là `tablist`, chuyển tab bằng phím mũi tên. Nút **×** là nút thật, có tên _Close <workspace>_, tới được bằng Tab và hiện khi tab được focus, không chỉ khi rê chuột. Dấu chấm báo hiệu có tên _An agent is waiting for you_, không chỉ dựa vào màu. Nút **+** và nút ẩn/hiện panel phải có tên và `Tooltip`.
- **Phím tắt chuyển workspace:** đi qua hệ thống phím tắt của Orca để đúng trên cả ba hệ điều hành. Tổ hợp cụ thể chốt ở plan.

## 4. Khôi phục ngữ cảnh (1.3)

| Tình huống                                           | Hành vi                                                                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Chuyển sang một workspace                            | Kích hoạt worktree dùng gần nhất trong workspace đó, suy ra từ `lastVisitedAtByWorktreeId`; mặc định là worktree gốc. Orca tự khôi phục tab, file và layout. |
| Mục đang chọn ở menu trái                            | Lưu riêng cho từng workspace (Overview, Board, Story Plan…), giữ qua cả lúc restart. Đây là state mới của workflow, không đổi `activeView` chung của Orca.   |
| Mở workspace lần đầu, hoặc tab/worktree cũ không còn | Về **Overview**, không báo lỗi.                                                                                                                              |
| Restart Orca                                         | Mở lại đúng workspace và đúng mục đang xem lần trước.                                                                                                        |

## 5. Nghiệm thu

- **H1** · Hai workspace có tab và mục menu khác nhau. Chuyển qua lại và restart đều khôi phục đúng.
- **H2** · Hai workspace trùng tên vẫn phân biệt được trên tab và qua tooltip.
- **H3** · Đổi tên hoặc xóa thư mục gốc ngoài app thì tab hiện cảnh báo. **Locate…** khôi phục được mà không mất tab, file đang mở hay cấu hình.
- **H4** · Đóng tab khi còn phiên đang chạy thì có hỏi xác nhận. Cancel giữ nguyên mọi thứ.
- **H5** · Work tabs ở hàng thứ hai vẫn mở, đóng, kéo thả và chia đôi màn hình như Orca gốc. Điều khiển cửa sổ trên mac, Windows và Linux vẫn dùng được.
- **H6** · Lần đầu mở fork trên profile có sẵn project: tab hiện đúng theo D16, không có file nào bị ghi.
