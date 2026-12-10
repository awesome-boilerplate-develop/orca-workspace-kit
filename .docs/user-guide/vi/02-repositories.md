# Repositories

## Dùng để làm gì

Bước này cho Aurox biết workspace gồm những repo nào và mỗi repo dùng để làm gì. Agent dựa vào **role** để biết sửa code ở đâu, chạy kiểm tra ở đâu và repo nào chỉ để đọc.

Đây là bước **Repositories** của workspace multi-repo và bước **Repository** của workspace single repo.

## Khi nào dùng

- Bạn setup workspace multi-repo và muốn kiểm tra những gì Aurox tìm thấy.
- Bạn cần thêm repo chưa có trên máy (clone bằng URL).
- Bạn muốn đổi role của một repo, hoặc bỏ một repo ra.
- Bạn muốn mỗi repo có mô tả một dòng để agent biết repo đó là gì. Bấm **✦ Suggest descriptions with AI** (nhãn tiếng Việt: "Gợi ý mô tả bằng AI") và agent sẽ viết giúp bạn.

## Multi-repo: màn hình trông thế nào

Bước này có hai nửa, giống bước **Rules**. Cửa sổ hẹp thì nửa phải nằm trên nửa trái.

- **Trái, Talk to <agent>:** khung chat. Nếu bạn đã chat với agent ở **Start**, đây là cùng cuộc trò chuyện, nên agent đã biết kế hoạch. Nếu bạn bỏ qua chat ở đó, chat bắt đầu khi bạn gõ tin đầu tiên hoặc bấm **✦ Suggest descriptions with AI**. Dưới ô nhập có nút đó và một dòng: "Ask <agent> to describe the repositories, change roles, leave one out, or add one to clone."
- **Phải, Will be written on Apply:** phần `## Repositories` của `.workspace/instructions.md`, đúng như Apply sẽ ghi. Mỗi repo một mục.

Aurox đã quét folder, nên mọi repo tìm thấy đều nằm bên phải, kèm role đoán ban đầu. Các role dùng được: **implementation**, **runtime-verification**, **automation**, **reference**. Một repo có thể có nhiều role.

## Agent mô tả các repo giúp bạn

Aurox không tự gửi gì khi bạn mở **Repositories**. Dưới ô nhập của chat có một nút: **✦ Suggest descriptions with AI** (nhãn đổi theo Prompt language; nếu là tiếng Việt thì hiện "Gợi ý mô tả bằng AI"). Khi còn repo chưa có mô tả, nút có viền màu nổi bật và các ô mô tả trống hiện **(add what it is)**.

Bấm nút:

- Chat hiện nhãn của nút như tin nhắn của bạn. Kèm theo là một bộ chỉ dẫn riêng cho việc mô tả, được gập lại dưới "setup instructions ›". Bạn mở ra đọc được.
- Agent đọc team knowledge trước, rồi xem từng repo đang được đưa vào (README, `package.json` và các file tương tự, các thư mục chính). Repo chưa có mô tả thì được một câu. Khi repo nào cũng có mô tả rồi, agent chỉ viết lại mô tả của chính nó ở chỗ nào nói rõ hơn được. Agent không bao giờ đổi mô tả có nhãn **yours**, và không đổi role, **Stack** hay danh sách repo trừ khi bạn nhờ.
- Agent trả lời hai, ba câu ngắn bằng Prompt language. Nó không nhắc lại các mô tả vì chúng đã ở nửa phải. Nó có thể nhắc một repo là private hoặc đã hơn một năm không có commit.

Trong lượt agent đang làm:

- Những gì Aurox đã biết (**Path**, **Role**, **Stack**, **Remote**) hiện ngay. Chỗ sắp có mô tả là một thanh mờ chạy.
- Đầu nửa phải có dải "<agent> is describing N repositories…" kèm nút **Stop**. **Stop** dừng lượt của agent, giống nút dừng trong chat.
- Nút bị mờ cho tới khi lượt kết thúc.
- Bạn không phải chờ. **Continue** dùng được bất cứ lúc nào. Tin bạn gõ thêm trong lúc đó được gửi sau khi agent xong lượt này.

Agent xong thì các mô tả hiện ra và những mục nó vừa viết có nền nhạt. Bạn bấm lại nút bất cứ lúc nào, ví dụ sau khi thêm một repo.

Nếu agent chạy trong terminal thì ở đây không có chat. Nút vẫn dùng được và gửi yêu cầu vào terminal, giống các nút của **Rules**.

## Multi-repo: từng bước

1. Mở **Repositories**. Đọc các mục bên phải. Mỗi mục trông như sau:

   ```text
   If a folder is missing, clone its Remote into that path from the workspace root.

   - **api**: Main REST API that serves the booking apps
     - Path: [api/](../api) · Role: implementation · Stack: NestJS, Express · Remote: https://github.com/your-org/api.git
     - Read its `AGENTS.md` first.
   ```

   Câu ở trên cùng được ghi một lần, dưới tiêu đề **Repositories**, khi có ít nhất một repo có remote. Câu này bảo agent làm gì khi thiếu một folder. Sau đó mỗi repo có một mục. Dòng đầu là tên in đậm, sau dấu hai chấm là một câu mô tả repo làm gì. Bên dưới là mấy dòng ngắn cho agent:
   - **Path** là link tới folder, kèm **Role**, **Stack**, kiến thức riêng của repo và **Remote** (URL để clone) nếu có.
   - **Read its `AGENTS.md` first.** chỉ hiện với repo có `AGENTS.md`.
   - **Stack** là 2–3 framework chính (ví dụ "Angular, Module Federation"). Aurox đọc từ `package.json` và các file cấu hình tương tự. Không tìm thấy gì thì bỏ trống, và repo chỉ chứa tài liệu cũng không có. Bạn nhờ chat sửa được.

2. Mọi thay đổi khác ngoài mô tả, hãy làm **trong chat**. Gõ bằng lời của bạn, ví dụ:
   - "Make `docs` a reference repository."
   - "Leave `mobile` out."
   - "Add https://github.com/your-org/web.git, branch develop."
   - "Describe the repositories."

   Trong lúc agent làm việc, chat báo là đang cập nhật. Xong thì các mục agent vừa đổi có nền nhạt cho tới tin nhắn kế tiếp của bạn. Repo bạn nhờ chat thêm có nhãn **Will clone** cạnh tên (xem [Thêm repo chưa có trên máy](#thêm-repo-chưa-có-trên-máy)).

3. Tự sửa mô tả ngay trong mục. Xem [Sửa mô tả](#sửa-mô-tả).
4. Chuyển nửa phải giữa **Rich Editor** (nút cây bút, mặc định) và **Source** (nút `<>`). **Source** hiện markdown thô có số dòng và chỉ để đọc.
5. Bấm **Undo** ở góc dưới bên phải để lấy lại thay đổi gần nhất, dù là của bạn hay của agent. Bấm nữa để lùi tiếp. Nút mờ đi khi không còn gì để lùi.
6. Bấm **Rescan** sau khi bạn thêm hoặc xóa folder ngoài Aurox. Nếu quét không xong, cùng khung thông báo như ở **Start** hiện phía trên các dòng (hỏng, quét dở, hoặc hơn 20 repo).
7. Bấm **Continue**. Nếu có gì sai, lỗi hiện dưới các dòng.

## Sửa mô tả

Phần mô tả sau tên in đậm là chỗ duy nhất bạn sửa bằng tay. Nó là chữ nằm liền trong dòng, nên tự xuống dòng theo dòng.

1. Ở **Rich Editor**, bấm vào mô tả (có gạch chân chấm) hoặc focus vào nó rồi nhấn **Enter**. Repo chưa có mô tả hiện **(add what it is)**.
2. Gõ một dòng, tối đa 100 ký tự.
3. Nhấn **Enter** để lưu hoặc **Esc** để hủy.

Mô tả do bạn gõ có nhãn nhỏ **yours**. Agent không bao giờ đổi nó, trừ khi bạn nói trong chat. Agent có thể viết lại những mô tả do chính nó viết.

### Một mô tả tốt nói gì

Khi agent viết mô tả, nó nhắm tới một câu khoảng 12 từ, bằng File language, nói repo **làm gì cho sản phẩm và ai dùng**. Ví dụ: "Admin console where clinic staff manage bookings, pets and schedules". Không dùng từ quảng cáo, không liệt kê thư viện (đó là việc của **Stack**). Agent đọc team knowledge của bạn trước nên dùng đúng tên sản phẩm. Chưa ưng thì bạn sửa tay hoặc nhờ chat.

## Repo chưa có mô tả

Bạn có thể để trống mô tả mà vẫn bấm **Continue**. Aurox không chép README, vì README thường chung chung. Nếu bạn đã bấm **Stop**, hoặc agent bỏ sót vài repo, bấm lại **✦ Suggest descriptions with AI**; agent chỉ điền những ô còn trống.

## Những gì agent biết mà bạn không thấy

Với mỗi repo, Aurox báo cho agent commit cuối là khi nào, repo public hay private (hỏi GitHub, GitLab hoặc Azure DevOps bằng tài khoản Aurox đang đăng nhập), và repo có `AGENTS.md` hay không. Không có gì trong số này hiện trên màn hình. Agent có thể nhắc trong câu trả lời về repo không có commit hơn một năm hoặc repo private, để bạn quyết định có giữ lại không. Public hay private không bao giờ được ghi vào file nào. Nếu Aurox không hỏi được (chưa đăng nhập, host lạ, không có mạng) thì không nói gì và bạn đi tiếp được.

## Thêm repo chưa có trên máy

Nhờ chat: "Add https://github.com/your-org/web.git" (muốn branch thì ghi sau URL, hoặc dán link trang branch). Agent thêm một mục cho repo đó. Chưa clone gì lúc này: **Apply** clone vào folder đặt theo tên trong URL (bỏ `.git`). Mục của repo sắp clone có nhãn **Will clone** cạnh tên và **Remote** trên dòng **Path**, như các mục khác. Nhãn chỉ hiện ở **Rich Editor**, không ghi vào file. **Stack** của nó để trống cho tới khi clone xong.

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
