# Repositories

## Dùng để làm gì

Bước này cho Aurox biết workspace gồm những repo nào và mỗi repo dùng để làm gì. Agent dựa vào **role** để biết sửa code ở đâu, chạy kiểm tra ở đâu và repo nào chỉ để đọc.

Đây là bước **Repositories** của workspace multi-repo và bước **Repository** của workspace single repo.

## Khi nào dùng

- Bạn setup workspace multi-repo và muốn kiểm tra những gì Aurox tìm thấy.
- Bạn cần thêm repo chưa có trên máy (clone bằng URL).
- Bạn muốn đổi role của một repo.

## Multi-repo: từng bước

1. Mở **Repositories**. Aurox đã quét folder, nên mọi repo tìm thấy đều có trong danh sách, kèm đường dẫn và gợi ý ngắn như "package.json suggests …" hoặc "Found on disk; no signature file suggests a role."
2. Đọc thẻ trạng thái trên mỗi dòng:
   - **Rule match**: role khớp với những gì Aurox đoán từ file tìm thấy.
   - **Review**: bạn tự kiểm tra role.
   - **Will clone**: chưa có trên máy; Apply sẽ clone.
   - **From chat**: do setup chat đề xuất.
   - **Left out**: bạn đã tắt repo này.
3. Đặt role bằng các chip trên dòng. Role mặc định: **implementation**, **runtime-verification**, **automation**, **reference**. Một repo có thể có nhiều role. Nếu Aurox gợi ý một role, sẽ có link **Add <role>**.
4. Đọc dòng thông tin dưới tên mỗi repo: branch, **commit cuối** (ví dụ "8 days ago"), **Public** hoặc **Private**, và remote. Repo **Will clone** ghi "not cloned yet". Commit cuối hơn một năm thì chữ đổi sang màu cảnh báo; rê chuột vào để xem "No commits in over a year. Keep it in this workspace?".
5. Điền **What it is** cho từng repo: một dòng, tối đa 100 ký tự, nói repo dùng để làm gì. Nhãn nhỏ bên phải là **From chat** (chat setup đề xuất) hoặc **Edited** (bạn đã sửa). Để trống vẫn bấm **Continue** được.
6. Muốn bỏ một repo đã quét, tắt công tắc **Include**. Dòng do bạn thêm thì có nút thùng rác thay vào đó.
7. Bấm **Rescan** sau khi bạn thêm hoặc xóa folder ngoài Aurox. Nếu quét không xong, cùng khung thông báo như ở **Start** hiện dưới nút (hỏng, quét dở, hoặc hơn 20 repo).

Bạn sẽ thấy: khi bấm **Continue**, Aurox kiểm tra từng dòng. Lỗi hiện ngay dưới dòng đó, và đầu màn hình báo "Fix the repositories marked below."

## What it is và khung Preview

- Nếu bạn bỏ qua chat setup, **What it is** ban đầu để trống. Đầu danh sách có dòng "N repositories have no description. <agent> can read them and suggest one line each." Bấm **Suggest with <agent>**: agent chỉ điền các ô còn trống và không đè chữ bạn đã gõ. Hết ô trống thì dòng này biến mất. Aurox không lấy README, vì README thường chỉ là mô tả chung chung.
- **Public / Private** được hỏi từ host của repo bằng tài khoản Aurox đang đăng nhập. Repo không có remote hiện **Local only**. Chưa đăng nhập, host lạ hoặc lỗi mạng thì không hiện gì và bạn vẫn đi tiếp được. Nhãn này chỉ để xem trên màn hình, không ghi vào file nào. Nó được hỏi khi mở bước và sau **Rescan**, không hỏi lại mỗi lần gõ.
- Khung **Preview** bên cạnh danh sách hiện các dòng `## Repositories` mà Aurox sẽ ghi vào `instructions.md`. Khung đổi ngay khi bạn sửa **What it is** hoặc role. Cửa sổ hẹp thì khung nằm dưới danh sách.

## Clone bằng URL

Dùng **Add by clone URL** để thêm repo chưa có trên máy.

1. Dán mỗi URL một dòng vào ô. Sau URL có thể thêm branch, cách nhau bằng dấu cách:

   ```text
   https://github.com/your-org/api.git
   https://github.com/your-org/web.git  develop
   ```

2. Bạn cũng có thể dán link trang branch, ví dụ `https://github.com/your-org/api/tree/main`. Aurox lấy repo và branch từ link đó.
3. Bấm **Add**. Mỗi dòng hợp lệ thành một dòng có thẻ **Will clone**. Dòng có lỗi ở lại trong ô kèm lý do (ví dụ "web is already listed").
4. Muốn sửa một dòng, bấm **Edit**. Bạn đổi được **Clone URL**, **Folder in the workspace** và **Branch (optional)**, rồi **Save** hoặc **Cancel**.

Cần biết:

- Mỗi repo được clone vào folder đặt theo tên trong URL (bỏ `.git`).
- Nếu bấm **Continue** khi trong ô còn chữ, các dòng hợp lệ sẽ được thêm giúp bạn.
- Mật khẩu hoặc token nằm trong URL bị bỏ khỏi dữ liệu Aurox lưu. Hãy dùng đăng nhập Git thông thường.
- Clone chạy lúc **Apply**, không phải bây giờ. Clone lỗi có thể thử lại mà không clone lại các repo đã xong.
- Chữ đã dán được giữ lại nếu bạn rời setup rồi quay lại.

## Single repo

Bước **Repository** hiện repo, branch của nó (hoặc "no branch") và remote. Nếu không có remote, bạn thấy "No remote: this history exists only on this disk." Hãy đặt role cho repo (mặc định **implementation**).

Nếu có repo khác nằm cạnh, Aurox gợi ý thêm folder cha thành workspace multi-repo bằng **+**.

## Mẹo và giới hạn

- **What it is** và dòng thông tin cũng hiện ở tab **Repositories** của trang settings.

- Repo được tìm ở mọi độ sâu, kể cả khi folder gốc là repo Git đã ignore chúng.
- Repo bạn thêm được đăng ký trong Aurox như project bình thường, nên dùng được Source Control và pull request cho từng repo.
- Aurox không ghi file vào repo con. Chỉ các repo bạn chọn clone mới được tạo.
- Một lần quét liệt kê tối đa 20 repo; folder nhiều hơn được coi là "folder của nhiều project" và Aurox hỏi bạn muốn làm gì.

## Vấn đề thường gặp

- **Không tìm thấy repo nào.** Bấm **Rescan**, hoặc thêm clone URL.
- **"The scan could not look into every folder."** Đọc **Reason:** trong khung: folder không đọc được, quá thời gian, hoặc folder sâu hơn giới hạn. Xử lý nguyên nhân rồi **Rescan**, hoặc thêm phần thiếu bằng tay.
- **"Aurox could not scan this folder for repositories."** Làm theo **Reason:** (ví dụ cấp quyền cho Aurox ở **Files and Folders** của macOS), rồi **Rescan**.
- **"This folder has more than 20 repositories."** Một workspace thường chỉ có vài repo liên quan. Ở wizard, chọn **Choose another folder…** hoặc **Keep this folder**. Ở trang cài đặt không có **Choose another folder…** vì workspace đã setup xong.
- **Repo có trên máy nhưng giờ không còn là repo.** Rescan hoặc xóa khỏi danh sách.
- **Dòng clone báo folder đã bị chiếm.** Đổi **Folder in the workspace** bằng **Edit**.
