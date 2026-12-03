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
4. Muốn bỏ một repo đã quét, tắt công tắc **Include**. Dòng do bạn thêm thì có nút thùng rác thay vào đó.
5. Bấm **Rescan** sau khi bạn thêm hoặc xóa folder ngoài Aurox.

Bạn sẽ thấy: khi bấm **Continue**, Aurox kiểm tra từng dòng. Lỗi hiện ngay dưới dòng đó, và đầu màn hình báo "Fix the repositories marked below."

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

- Repo được tìm ở mọi độ sâu, kể cả khi folder gốc là repo Git đã ignore chúng.
- Repo bạn thêm được đăng ký trong Aurox như project bình thường, nên dùng được Source Control và pull request cho từng repo.
- Aurox không ghi file vào repo con. Chỉ các repo bạn chọn clone mới được tạo.

## Vấn đề thường gặp

- **Không tìm thấy repo nào.** Bấm **Rescan**, hoặc thêm clone URL.
- **"The scan could not look into every folder."** Folder quá sâu hoặc có quá nhiều folder. Hãy thêm phần thiếu bằng tay.
- **Repo có trên máy nhưng giờ không còn là repo.** Rescan hoặc xóa khỏi danh sách.
- **Dòng clone báo folder đã bị chiếm.** Đổi **Folder in the workspace** bằng **Edit**.
