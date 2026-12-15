# Prompt cho session mới (cập nhật 2026-12-08)

Dán nguyên phần dưới vào session mới.

---

Mình tiếp tục dự án **Aurox**, một ADE fork từ Orca.

- Repo: `/Volumes/Data/itsme/study/ai/orca-workspace-kit`
- Nhánh: `dev`. Đã push lên `origin/dev` ngày 2026-12-08. Lần sau vẫn chỉ push khi mình đồng ý.
- Đang làm: **Phase 1**, gồm Project Setup wizard, trang cấu hình, Work Source và Board.

## Đọc trước

1. `AGENTS.md` và `docs/STYLEGUIDE.md`.
2. `.docs/progress.md`: mục **Việc tiếp theo** và danh sách việc Work Source.
3. `.docs/specs/2026-11-30-add-workspace-project-setup.md`: spec Phase 1, các quyết định D1–D19 và mục 3.x.
4. Memory của dự án, đặc biệt các mục: UI cần mockup HTML trước, trả lời câu hỏi trước khi sửa, config theo workspace, quy trình build DMG, test fixtures `owk-test-cases`.

## Trạng thái hiện tại

- **DMG mới nhất:** `.outputs/aurox-ca48869c2ae-macos-arm64.dmg`. Mình đang test bản này.
- **Đã xong gần đây** (chi tiết và commit trong `progress.md`):
  - Mỗi workspace một kanban.
  - Azure CLI lấy token theo tenant của org.
  - GitHub đọc đúng một GitHub Project.
  - Azure báo khi URL không khớp Hosting, có nút Switch cả hai chiều.
  - Docs đứng trước Rules. Khi nhờ gợi ý rule, agent đọc thêm team docs đọc được, rule lấy từ docs ghi _from \<file\>_.
  - Khóa (PAT, token) lưu giống Orca.
  - Danh sách worktree dưới menu Workflow: workspace hiện như một project Orca (như A1H), chỉ project root; header Worktrees · N (spec thanh trái S7, mockup bản 2).
  - Bước Repositories: chip _Gợi ý mô tả bằng AI_ do mình bấm (thay bản tự gửi khi vào bước), dòng Path có Remote, nhãn Will clone.
  - Prompt setup gửi cho AI thành file mẫu `.md` trong app (`src/shared/workspace-kit/setup-prompts/`), prompt v10.
  - Chữ theo D20: menu Personal docs (trước là Project Docs), prompt `team-knowledge update`.
- **Bộ test kanban có sẵn:**
  - GitHub Project #3 (68 mục) và #4 (21 mục), có 6 mục bất thường X1–X6 (bảng trong README của `owk-test-cases`).
  - Jira `thanhluanbkhn.atlassian.net`: OWKM (board 3, 68 mục), OWKO (board 4, 23 mục).
  - Azure org `thanhluanbkhn`: project `owk-test`, team `multi-repo` (68 mục), `one-repo` (21 mục).
  - Nội dung mẫu ở `/Volumes/Data/itsme/study/ai/owk-test-cases/kanban/`.

## Việc tiếp theo, theo thứ tự

1. **Nhận góp ý của mình** sau khi test DMG `ca48869c2ae`:
   - Ghi góp ý vào mục "Góp ý sau dùng thử" trong `progress.md`.
   - Sửa từng điểm theo quy trình: giải thích → mockup (nếu có UI) → mình OK → giao worker → review, gate, merge.
2. **Kiểm chứng còn mở, cần mình thao tác:**
   - Org Azure dùng tài khoản Microsoft cá nhân (`thanhluanbkhn`):
     - Thử `az login --tenant 9188040d-6c67-4c5b-b112-36a304b66dad --allow-no-subscriptions` rồi bấm Check again.
     - Nếu không được thì đổi sang khuyên dùng PAT cho org cá nhân.
   - Jira: chạy thật bằng API token mình tạo. Board OWKM/OWKO.
   - Linear và GitLab: chưa có token, chưa chạy thật.
3. **Phase 1 đã xong phần sửa giới hạn.** Tự gửi cho agent chạy trong terminal để sau (mục Làm sau trong `progress.md`).
4. **Phase 2:**
   - Rà lại `.docs/specs/2026-11-30-story-analysis.md` theo góp ý dùng thử, rồi lên plan, rồi triển khai.
   - Sau đó brainstorm Phase 3–5, từng phase một. Phase 3 đang dừng ở câu 3.1: draft plan tạo từ đâu.
5. **Để sau khi xong mọi phase:**
   - SSH và Orca server ghép đôi.
   - Link về Orca gốc ở menu Help.

## Quy tắc làm việc (bắt buộc)

- **Trả lời và hỏi:**
  - Trả lời bằng tiếng Việt.
  - Mỗi lần hỏi một câu.
  - Câu hỏi của mình **không phải** yêu cầu sửa: giải thích, đề xuất, rồi chờ "ok".
- **Thay đổi UI/UX:** làm mockup HTML, publish artifact, chờ mình duyệt rồi mới giao worker.
- **Code giao cho worker Orca:**
  - Lệnh khởi tạo: `orca orchestration worker-start … --worktree new-child --base-branch dev --agent claude --model claude-sonnet-5-5 --setup skip`.
  - Tự chạy `pnpm install --frozen-lockfile && pnpm ensure:electron-runtime` trong worktree rồi mới báo worker "Worktree ready".
  - Review ảnh và code.
  - Chạy gate `ORCA_CODE_QUALITY_BASE=<dev cũ> pnpm check:changed`. Các lỗi đã biết, không liên quan: server-turn-edge-persistence, server-last-status-migration.
  - Merge `--ff-only`.
  - Ghi `progress.md`.
  - Dọn worker, worktree và nhánh.
- **Docs:**
  - Spec và progress trong `.docs/` cần `git add -f` và `pnpm exec oxfmt --write`.
  - `.docs/notes.md` chỉ ghi quy trình, không ghi quyết định.
- **Build DMG:** chỉ khi mình bảo. Trước khi build:
  - Rebase và merge nhánh bot `x302502/p1-user-guide`.
  - Gỡ sạch Aurox **không đụng Orca**:
    - Xóa app, `~/Library/Application Support/Aurox`, `~/.aurox`, plist, cache và keychain "Aurox Safe Storage".
    - Không đụng Orca.app, `~/.orca` và keychain của Orca.
  - Chạy `owk-test-cases/reset-test-cases.sh`.
  - Build ra `.outputs/aurox-<sha11>-macos-arm64.dmg`, rồi chạy `hdiutil verify`. Chỉ giữ bản mới nhất.
- **Máy chung:**
  - Tối đa 2 việc nặng cùng lúc; vitest `--maxWorkers=2`.
  - Kiểm `memory_pressure` và swap trước.
- **Bảo mật:**
  - Org Azure `CASoftwareDevelopment` của công ty: **chỉ đọc**.
  - Không tự chạy `az login` thay mình.
  - Không nhập mật khẩu hay token thay mình.
- **Git:**
  - Không `--no-verify`.
  - Commit message kết thúc bằng dòng Co-Authored-By của Claude.
  - Không push khi chưa được đồng ý.

Bắt đầu bằng việc hỏi mình đã test DMG `ca48869c2ae` chưa và có góp ý gì không.
