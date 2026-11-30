# Quy trình review và triển khai từng tính năng

Dùng [plan tổng](plans/2026-11-30-orca-project-workflow-implementation.md) để chọn thứ tự và xem phụ thuộc. Với mỗi tính năng, brainstorm và duyệt spec chi tiết trước khi viết plan triển khai riêng. Chỉ bắt đầu code sau khi plan của tính năng đó được duyệt.

1. Mở [HTML final](specs/workspace-kit-orca-workflow-final-sample.html) và đi qua luồng. Chốt điểm vào, thao tác và kết quả người dùng nhìn thấy.
2. Đối chiếu Orca gốc. Xác định phần dùng lại, phần cần mở rộng và hành vi khi lỗi hoặc hủy.
3. Chốt spec nhỏ cho tính năng. Ghi hành vi UI, phạm vi và tiêu chí nghiệm thu để review.
4. Viết plan triển khai cho tính năng đã chốt. Xác định file, điểm tích hợp và cách kiểm chứng.

## Lượt review đầu tiên

Xác nhận folder picker và cơ chế chuyển workspace của Orca ở Phase 0. Sau đó brainstorm **Workspace Header + Add Workspace** (mục 1.1–1.2). Chốt cách nhận diện và chuyển workspace trước khi thiết kế cách Board, Story Plan và agent session lấy ngữ cảnh.
