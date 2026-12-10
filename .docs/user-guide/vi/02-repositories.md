# Repositories

## Dùng để làm gì

Bước này cho Aurox biết workspace gồm những repo nào và mỗi repo dùng để làm gì. Agent dựa vào **role** để biết sửa code ở đâu, chạy kiểm tra ở đâu và repo nào chỉ để đọc.

Đây là bước **Repositories** của workspace multi-repo và bước **Repository** của workspace single repo.

## Khi nào dùng

- Bạn setup workspace multi-repo và muốn kiểm tra những gì Aurox tìm thấy.
- Bạn cần thêm repo chưa có trên máy (clone bằng URL).
- Bạn muốn đổi role của một repo, hoặc bỏ một repo ra.
- Bạn muốn mô tả mỗi repo trong một dòng để agent biết repo đó là gì.

## Multi-repo: màn hình trông thế nào

Bước này có hai nửa, giống bước **Rules**. Cửa sổ hẹp thì nửa phải nằm trên nửa trái.

- **Trái, Talk to <agent>:** khung chat. Nếu bạn đã chat với agent ở **Start**, đây là cùng cuộc trò chuyện, nên agent đã biết kế hoạch. Nếu bạn bỏ qua chat ở đó, chat bắt đầu khi bạn gõ tin đầu tiên hoặc bấm **Ask <agent>**. Dưới ô nhập có một dòng: "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone."
- **Phải, Will be written on Apply:** phần `## Repositories` của `.workspace/instructions.md`, đúng như Apply sẽ ghi. Mỗi repo một dòng.

Aurox đã quét folder, nên mọi repo tìm thấy đều nằm bên phải, kèm role đoán ban đầu. Các role dùng được: **implementation**, **runtime-verification**, **automation**, **reference**. Một repo có thể có nhiều role.

## Multi-repo: từng bước

1. Mở **Repositories**. Đọc các dòng bên phải. Mỗi dòng trông như sau:

   ```text
   - `api` (Main REST API): ../api — implementation. Clone from https://github.com/your-org/api.git if missing. Read its AGENTS.md first.
   ```

   Dòng cho biết tên folder, trong ngoặc là repo này là gì, role của nó, và chỗ để agent clone. "Read its AGENTS.md first." chỉ hiện với repo có `AGENTS.md`. "Clone from …" chỉ hiện khi repo có remote.

2. Mọi thay đổi khác ngoài mô tả, hãy làm **trong chat**. Gõ bằng lời của bạn, ví dụ:
   - "Make `docs` a reference repository."
   - "Leave `mobile` out."
   - "Add https://github.com/your-org/web.git, branch develop."
   - "Describe the repositories."

   Trong lúc agent làm việc, chat báo là đang cập nhật. Xong thì các dòng agent vừa đổi có nền nhạt cho tới tin nhắn kế tiếp của bạn.

3. Tự sửa mô tả ngay trên dòng. Xem [Sửa mô tả](#sửa-mô-tả).
4. Chuyển nửa phải giữa **Rich Editor** (nút cây bút, mặc định) và **Source** (nút `<>`). **Source** hiện markdown thô có số dòng và chỉ để đọc.
5. Bấm **Undo** ở góc dưới bên phải để lấy lại thay đổi gần nhất, dù là của bạn hay của agent. Bấm nữa để lùi tiếp. Nút mờ đi khi không còn gì để lùi.
6. Bấm **Rescan** sau khi bạn thêm hoặc xóa folder ngoài Aurox. Nếu quét không xong, cùng khung thông báo như ở **Start** hiện phía trên các dòng (hỏng, quét dở, hoặc hơn 20 repo).
7. Bấm **Continue**. Nếu có gì sai, lỗi hiện dưới các dòng.

## Sửa mô tả

Phần trong ngoặc là chỗ duy nhất bạn sửa bằng tay.

1. Ở **Rich Editor**, bấm vào mô tả (có gạch chân chấm) hoặc focus vào nó rồi nhấn **Enter**. Repo chưa có mô tả hiện **(add what it is)**.
2. Gõ một dòng, tối đa 100 ký tự.
3. Nhấn **Enter** để lưu hoặc **Esc** để hủy.

Mô tả do bạn gõ có nhãn nhỏ **yours**. Agent không bao giờ đổi nó, trừ khi bạn nói trong chat. Agent có thể viết lại những mô tả do chính nó viết.

## Repo chưa có mô tả

Nếu bạn bỏ qua chat setup, các mô tả ban đầu để trống. Đầu nửa phải có dòng "N repositories have no description." Bấm **Ask <agent>**. Aurox gửi vào chat câu "Write a one-sentence description for each repository that is missing one." Agent đọc các repo và chỉ điền những ô còn trống. Hết ô trống thì dòng này biến mất.

Bạn có thể để trống mô tả mà vẫn bấm **Continue**. Aurox không chép README, vì README thường chung chung.

## Những gì agent biết mà bạn không thấy

Với mỗi repo, Aurox báo cho agent commit cuối là khi nào, repo public hay private (hỏi GitHub, GitLab hoặc Azure DevOps bằng tài khoản Aurox đang đăng nhập), và repo có `AGENTS.md` hay không. Không có gì trong số này hiện trên màn hình. Agent có thể nhắc trong câu trả lời về repo không có commit hơn một năm hoặc repo private, để bạn quyết định có giữ lại không. Public hay private không bao giờ được ghi vào file nào. Nếu Aurox không hỏi được (chưa đăng nhập, host lạ, không có mạng) thì không nói gì và bạn đi tiếp được.

## Thêm repo chưa có trên máy

Nhờ chat: "Add https://github.com/your-org/web.git" (muốn branch thì ghi sau URL, hoặc dán link trang branch). Agent thêm một dòng cho repo đó. Chưa clone gì lúc này: **Apply** clone vào folder đặt theo tên trong URL (bỏ `.git`). Dòng của repo sắp clone cũng ghi "Clone from … if missing." như các dòng khác.

Cần biết:

- Mật khẩu hoặc token nằm trong URL bị bỏ khỏi dữ liệu Aurox lưu. Hãy dùng đăng nhập Git thông thường.
- Clone lỗi có thể thử lại ở **Apply** mà không clone lại các repo đã xong.
- Bước này không còn ô dán URL; hãy dùng chat.

## Single repo

Bước **Repository** hiện repo, branch của nó (hoặc "no branch") và remote. Nếu không có remote, bạn thấy "No remote: this history exists only on this disk." Hãy đặt role cho repo (mặc định **implementation**).

Nếu có repo khác nằm cạnh, Aurox gợi ý thêm folder cha thành workspace multi-repo bằng **+**.

## Mẹo và giới hạn

- Tab **Repositories** của trang settings hiện cùng hai nửa này. Chat nằm trong wizard, nên nửa trái có **Open Repositories chat**, bấm vào sẽ đưa bạn tới bước này. Sửa mô tả ở trang settings được tính là một thay đổi cần apply.

- Repo được tìm ở mọi độ sâu, kể cả khi folder gốc là repo Git đã ignore chúng.
- Repo bạn thêm được đăng ký trong Aurox như project bình thường, nên dùng được Source Control và pull request cho từng repo.
- Aurox không ghi file vào repo con. Chỉ các repo bạn chọn clone mới được tạo.
- Một lần quét liệt kê tối đa 20 repo; folder nhiều hơn được coi là "folder của nhiều project" và Aurox hỏi bạn muốn làm gì.

## Vấn đề thường gặp

- **Không tìm thấy repo nào.** Bấm **Rescan**, hoặc nhờ chat thêm repo cần clone.
- **"The scan could not look into every folder."** Đọc **Reason:** trong khung: folder không đọc được, quá thời gian, hoặc folder sâu hơn giới hạn. Xử lý nguyên nhân rồi **Rescan**, hoặc thêm phần thiếu bằng tay.
- **"Aurox could not scan this folder for repositories."** Làm theo **Reason:** (ví dụ cấp quyền cho Aurox ở **Files and Folders** của macOS), rồi **Rescan**.
- **"This folder has more than 20 repositories."** Một workspace thường chỉ có vài repo liên quan. Ở wizard, chọn **Choose another folder…** hoặc **Keep this folder**. Ở trang cài đặt không có **Choose another folder…** vì workspace đã setup xong.
- **Repo có trên máy nhưng giờ không còn là repo.** Rescan hoặc xóa khỏi danh sách.
- **Repo sắp clone báo folder đã bị chiếm.** Nhờ chat dùng tên folder khác.
- **Agent không trả lời.** Đọc trạng thái trong chat (ví dụ signed out hoặc stopped). Đăng nhập rồi gửi lại tin nhắn.
- **Tôi đổi ý về một thay đổi.** Bấm **Undo**.
