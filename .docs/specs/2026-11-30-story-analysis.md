# Story và Analysis (Phase 2)

Spec nhỏ theo chức năng · Chờ review · Chi tiết hóa S01–S03, D01, A01 của [spec tổng](2026-11-29-orca-project-workflow-design.md) mục 5 và mục 2.1–2.9 của [plan tổng](../plans/2026-11-30-orca-project-workflow-implementation.md).

Phase 2 chưa kết nối board (board có từ Phase 5). Mọi phiên do Orca mở đều chạy ở root và được nhắc đọc `.workspace/instructions.md` trước (D2, D9).

## 1. Quyết định

| #   | Quyết định                                                                                                                                                                                                                                                                                                                                                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | **Đưa story vào bằng form có Fill with AI.** Analyze Story mở form: dán link hoặc ID work item rồi bấm **Fill with …**, agent ở root dùng tool và skill sẵn có của workspace (az CLI, MCP…) để đọc story và điền title, key, nguồn, AC, task con, revision. Member sửa và xác nhận. Vẫn nhập tay hoặc import một file Markdown được.                                        |
| P2  | **Thư mục story phẳng `<key>-<slug>`**, ví dụ `.personal-docs/stories/4391-investigations-tab/`. Slug lấy từ title lúc lưu lần đầu, không bao giờ đổi tên thư mục. Nguồn, project, key và revision nằm trong frontmatter của `story.md`. Story nhập tay không có key thì Orca cấp key `L-001`, `L-002`…                                                                     |
| P3  | **Revision mới không ghi đè.** Bản mới nằm chờ ở `story.next.md`; Story Plan hiện banner **Source Updated** kèm khác biệt (AC thêm, bớt, sửa). **Use new revision** đưa bản cũ vào `revisions/` và đánh dấu analysis cũ theo revision cũ; **Keep current** giữ nguyên. Orca không tự sửa analysis hay plan.                                                                 |
| P4  | **Story Plan mở danh sách story trước** (key, tên, trạng thái, lần sửa cuối, nút Analyze Story). Bấm một story thì vào chi tiết, có nút quay lại danh sách. Theo S5, chi tiết story ở Phase 2 chỉ có tab **Analysis**; Local Tasks thêm ở Phase 3, Evidence ở Phase 4.                                                                                                      |
| P5  | **Preview gọn trước khi mở phiên.** Analyze with … hiện: agent, chạy ở root, story và revision, các repo và docs sẽ được nhắc tới (lấy từ `instructions.md`) có checkbox để bỏ bớt, và **Show full prompt**. Cancel giữ nguyên story.                                                                                                                                       |
| P6  | **Phiên Analysis là work tab mới, gửi prompt luôn.** Tab tên `Analysis · #4391`, chạy ở root. Gửi lỗi thì có Retry ngay trong tab. Story Plan hiện **Analysis in progress** kèm Resume; **Back to Story Plan** giữ phiên.                                                                                                                                                   |
| P7  | **Agent ghi bản nháp, member duyệt.** Prompt dặn agent: khi đã thống nhất thì ghi `analysis.draft.md` trong thư mục story. Orca thấy file thì Story Plan hiện **Draft ready · Review**, mở form **Use Analysis** điền sẵn (Accepted summary, Waiting on, Next step) để member sửa rồi **Save Analysis** thành `analysis.md`. Không có bản nháp thì member tự viết hoặc dán. |
| P8  | **Open Story Folder** mở panel Files (nếu đang ẩn) đúng thư mục story, đồng thời mở file quan trọng nhất trong work tab Markdown: `analysis.md` nếu có, không thì `story.md` (Phase 3 thêm `plan.md`).                                                                                                                                                                      |
| P9  | **Project Docs thành trang tài liệu gộp nguồn**: Personal docs theo story (kèm file và lần sửa cuối), Team docs (chỉ đọc), các doc link trong `instructions.md`. Bấm file thì mở trong work tab Markdown, có **Show in Files**. Phase 1 menu này chỉ mở Explorer.                                                                                                           |
| P10 | **Sessions nhóm theo story.** Liệt kê phiên agent của workspace, nhóm theo story và nhóm **Manual** cho phiên mở tay. Mỗi phiên có loại (Analysis, Setup, Manual), agent, trạng thái. **Resume** mở lại đúng phiên gốc của Claude/Codex nếu còn; không còn thì **New session from this story** với cùng snapshot.                                                           |

## 2. File trong thư mục story

```text
.personal-docs/stories/4391-investigations-tab/
  story.md            # snapshot đang dùng; frontmatter: source, project, key, title, revision, tasks, link, importedAt
  story.next.md       # chỉ có khi đang chờ quyết định revision mới
  revisions/          # các snapshot cũ: story.r3.md…
  analysis.draft.md   # agent ghi, chờ member duyệt; xóa khi Save hoặc Discard
  analysis.md         # kết luận đã chốt; frontmatter: revision, acceptedAt, sessionRef
```

- `analysis.md` gồm **Accepted summary**, **Waiting on**, **Next step** và phần ghi chú tự do của member. Save lại khi đã có thì bản trước chuyển vào `revisions/analysis.<n>.md`.
- Mọi đường dẫn phải nằm dưới root đã xác minh; symlink trỏ ra ngoài root hoặc thư mục không ghi được thì báo lỗi và giữ nội dung form để Retry, không ghi sang chỗ khác.
- Workspace một repo: `.personal-docs/` vẫn nằm trong `.git/info/exclude`.

## 3. Trạng thái của một story

| Trạng thái           | Khi nào                                    | Story Plan hiện                                  |
| -------------------- | ------------------------------------------ | ------------------------------------------------ |
| New                  | Vừa lưu story, chưa phân tích              | Analyze with …                                   |
| Analysis in progress | Có phiên Analysis đang mở                  | Resume, Back to Story Plan                       |
| Draft ready          | Có `analysis.draft.md`                     | Review (mở Use Analysis điền sẵn)                |
| Analysis accepted    | Có `analysis.md`                           | Tóm tắt, Waiting on, Next step; Analyze again    |
| Source updated       | Có `story.next.md` (đè lên mọi trạng thái) | Banner khác biệt, Use new revision, Keep current |

Overview: thẻ **Continue** lấy story đang làm (mở gần nhất), **Other stories** liệt kê phần còn lại.

## 4. Nghiệm thu

- **SA1** · Dán link work item, Fill with AI điền đúng title, key, AC, task con; sửa rồi lưu tạo `stories/<key>-<slug>/story.md`. Cancel không tạo gì. Hai workspace cùng key vẫn có thư mục riêng.
- **SA2** · Đưa lại story có revision mới: `story.md` và `analysis.md` giữ nguyên, có `story.next.md` và banner khác biệt; Use new revision chuyển bản cũ vào `revisions/`.
- **SA3** · Preview bỏ một repo thì prompt gửi đi không nhắc repo đó. Phiên mở ở root, đúng agent, đúng story và revision; gửi lỗi thì Retry trong cùng tab.
- **SA4** · Agent ghi `analysis.draft.md` thì Story Plan hiện Draft ready; chỉ khi member Save Analysis mới có `analysis.md`. Lỗi ghi giữ nội dung form để Retry.
- **SA5** · Restart Orca: Story Plan, Project Docs và Sessions tìm lại đúng story, analysis và phiên; phiên gốc không còn thì có New session from this story.
- **SA6** · Open Story Folder mở đúng thư mục trong Files và đúng file trong work tab, kể cả khi panel đang ẩn.
