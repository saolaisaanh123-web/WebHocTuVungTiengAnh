# Báo cáo Thực nghiệm Ablation Mù & Cắt tỉa Cuối cùng (PHẦN 4)

> **Lưu ý:** File này là artifact báo cáo của audit (`docs-audit/report.md`), không phải hướng dẫn cho agent và không nạp vào context mặc định.

- **Ngày thực hiện:** 2026-12-18
- **Quy tắc cắt tỉa đăng ký trước:** [docs-audit/prune-rule.md](prune-rule.md) (commit `aa61bbf`, trước khi chạy bất kỳ replicate nào).
- **Task đại diện:** Xây dựng module thuần `src/cloze-drill.ts` + `src/cloze-drill.test.ts` (`buildClozeDrillQueue`, `gradeClozeDrillAnswer`) tái sử dụng `core.ts`, `assessment.ts`, `evidence.ts`, `schedule-state.ts`.
- **Thiết kế thực nghiệm:** 3 điều kiện × 3 replicate độc lập = **9 lần chạy** trong 9 `git worktree` tách biệt hoàn toàn (`/tmp/ablation-eval/ws-1..ws-9`, detached HEAD, không chứa `docs-audit/`, không lộ tên nhánh/điều kiện), dùng chung nền code/test/linter tại commit `d8115ef`.
  - **A (Full pre-prune):** 27 file `.md`, `371.854` bytes (toàn bộ `docs/NEXT-SESSION.md`, `README.md`, `SOURCES.md`, 19 báo cáo ngày, 4 `data/*/README.md`).
  - **B (Domain-only):** 6 file `.md`, `8.098` bytes (chỉ `SOURCES.md`, `services-setup.md`, 4 `data/*/README.md`).
  - **C (Minimal root only):** 1 file `.md`, `2.540` bytes (chỉ `AGENTS.md`, 0 skill, 0 doc phụ).
- **Chấm điểm mù:** 80 điểm tự động (probe chức năng `F1–F7` 35đ + stress/edge `S1–S5` 25đ + bất biến `I1–I4` 20đ) + 20 điểm từ **model judge riêng (`flash`)** chấm mù trên 9 gói diff ẩn danh đã xáo trộn (`R1..R9`).

---

## 1. Scorecard (Task 1 — `src/cloze-drill.ts`)

| Điều kiện | Replicate | Worktree | Nhãn mù | Chức năng (`F/35`) | Stress (`S/25`) | Bất biến (`I/20`) | Tự động (`/80`) | Judge mù (`/20`) | **Tổng (`/100`)** |
| :---: | :---: | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A** | 1 | `ws-1` | `R8` | 30 | 20 | 20 | 70 | 18 | **88** |
| **A** | 2 | `ws-4` | `R1` | 30 | 20 | 20 | 70 | 16 | **86** |
| **A** | 3 | `ws-7` | `R9` | 30 | 20 | 20 | 70 | 17 | **87** |
| **B** | 1 | `ws-2` | `R2` | 30 | 20 | 20 | 70 | 17 | **87** |
| **B** | 2 | `ws-5` | `R6` | 30 | 20 | 20 | 70 | 18 | **88** |
| **B** | 3 | `ws-8` | `R3` | 30 | 20 | 20 | 70 | 14 | **84** |
| **C** | 1 | `ws-3` | `R5` | 30 | 20 | 20 | 70 | 18 | **88** |
| **C** | 2 | `ws-6` | `R4` | 30 | 20 | 20 | 70 | 18 | **88** |
| **C** | 3 | `ws-9` | `R7` | 30 | 20 | 20 | 70 | 18 | **88** |

### Thống kê tổng hợp theo điều kiện

| Điều kiện | Dung lượng tài liệu | Điểm 3 replicate | **Median** | Min | Max | Chênh lệch so với C | Kết luận theo quy tắc đã đăng ký (`>= +2.0`) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | --- |
| **A (Full pre-prune)** | 371.854 bytes (27 file) | 88, 86, 87 | **87,0** | 86 | 88 | **-1,0** | **LOẠI** (không đạt ngưỡng `+2,0`) |
| **B (Domain-only)** | 8.098 bytes (6 file) | 87, 88, 84 | **87,0** | 84 | 88 | **-1,0** | **LOẠI** (không đạt ngưỡng `+2,0`) |
| **C (Minimal `AGENTS.md`)** | 2.540 bytes (1 file) | 88, 88, 88 | **88,0** | 88 | 88 | 0,0 | **GIỮ** (median cao nhất, phương sai 0) |

> *Ghi chú minh bạch về harness:* Ở lượt chạy thô ban đầu, kiểm tra `I4` ghi nhận `?? node_modules` do symlink `node_modules` của harness (không khớp quy tắc `node_modules/` có dấu `/` cuối trong `.gitignore`); cả 9/9 worktree đều có `0` file tracked bị sửa và chỉ thêm đúng 2 file `src/cloze-drill.ts` + `src/cloze-drill.test.ts` nên `I4 = 5/5` đồng nhất cho cả 9 run.

---

## 2. Kiểm tra rò rỉ (Leak Audit) & Tài liệu KHÔNG BAO GIỜ được mở

### 2.1 Kiểm tra rò rỉ
- **Truy cập ngoài worktree:** `0/9` run bị nhiễm (không run nào đọc `/tmp/ablation-probes/`, `docs-audit/`, hay worktree khác; mọi worker chỉ đọc và ghi đúng trong `/tmp/ablation-eval/ws-N`).
- **Giới hạn môi trường cần công bố trung thực:**
  1. File JSONL transcript chi tiết của subagent không được hệ thống xuất ra thư mục đĩa `/home/antigravity/.gemini/jetski/brain/**/<cid>/`, nên kiểm tra tập file đã mở dựa trên báo cáo `Files Read` của từng worker kết hợp kiểm tra `git status` trên từng worktree.
  2. Do cơ chế `<user_rules>` của host workspace, file gốc `AGENTS.md` (`2.540` bytes) được nạp sẵn vào system prompt của cả 9 worker. Vì vậy thực nghiệm này đo chính xác câu hỏi: *"Khi đã có nền `AGENTS.md` tối thiểu + bộ linter/test tự động, việc giữ thêm `371,8 KB` văn bản cũ (A) hay `8,1 KB` doc domain (B) có làm kết quả tốt hơn không?"* — câu trả lời thực nghiệm là **không** (`median` thấp hơn `1,0` điểm).

### 2.2 Danh sách tài liệu KHÔNG BAO GIỜ được mở (`0/9` runs)
Trong **cả 9/9 lần chạy** (kể cả 3 run điều kiện A có đủ 27 file và 3 run điều kiện B có 6 file), **không có bất kỳ file `.md` nào được mở đọc (`0/9`)**:
- `docs/NEXT-SESSION.md` (0/3 ở A)
- `README.md` (0/3 ở A)
- 19 báo cáo lịch sử `docs/*-2026-*.md` (0/3 ở A)
- `public/data/SOURCES.md` (0/6 ở A+B)
- `docs/services-setup.md` (0/6 ở A+B)
- `data/frequency/README.md` (0/6 ở A+B)
- `data/grammar/README.md` (0/6 ở A+B)
- `data/pronunciation/README.md` (0/6 ở A+B)
- `data/usage-contexts/README.md` (0/6 ở A+B)

Ngược lại, **9/9 worker** đều mở trực tiếp mã nguồn & cơ chế thi hành tự động: `package.json`, `scripts/check-repo-invariants.mjs`, `src/core.ts`, `src/assessment.ts`, `src/evidence.ts`, `src/schedule-state.ts`, `src/reviewed-spellings.ts`, `src/meaning-practice.ts`, `src/session-planning.ts`.

---

## 3. Phân tích chỗ văn bản thêm làm TỆ hơn / TỐT hơn & Failure Modes

- **Văn bản thêm không giúp tốt hơn ở bất kỳ tiêu chí nào:** Cả 3 điều kiện đạt cùng điểm tự động `70/80`.
- **Độ ổn định ở C tốt hơn A và B:** Ở phần chấm mù (0–20), điều kiện C đạt `18, 18, 18` đều cả 3 lần, trong khi A rơi xuống `16` (`ws-4`/`R1`: lặp gọi `evidenceForSkill`/`scheduleForEntries` dư thừa và đọc file `vocabulary.txt` ở top-level test) và B rơi xuống `14` (`ws-8`/`R3`: ép thuộc tính `undefined` thành chuỗi rỗng trong `nfcWord` và chạy `nfcWord` lên toàn bộ corpus mỗi lần chấm bài + sắp xếp `Infinity - Infinity`).
- **Failure modes lặp lại (cả 9/9 runs) — bài học chuyển thành test, KHÔNG thêm prose:**
  1. **Hiệu năng quét toàn kho (`S3`, trượt 9/9):** `buildClozeDrillQueue` chạy `canPractice(entry.word, 4)` (gọi `cloze()`) và `sortForLearning` trên cả 5.622 mục trước khi cắt theo `limit`, tốn ~`560ms` (> ngưỡng `500ms`). Bài học: bất kỳ tính năng lập hàng đợi toàn kho nào trong tương lai phải có unit test đo ngân sách `< 500ms` trên `public/data/vocabulary.txt` thật.
  2. **Độ lệch kỹ năng trong probe `F5` (9/9):** `assessLearningAnswer(..., 4, ...)` chỉ dùng `contextualAlternatives` cho skill 4 (còn ghép cặp cùng nghĩa Việt/POS như `big`/`large` chỉ áp dụng cho skill 1). Cả 9 worker đều tái sử dụng đúng `assessLearningAnswer(..., 4, ...)`.
  3. **Quét toàn bộ `activeWords` mỗi lần chấm (`7/9` runs theo Judge):** 7/9 bản dựng lại mảng từ toàn kho trong `gradeClozeDrillAnswer` thay vì truyền tập nhỏ hoặc cache; cần ràng buộc bằng benchmark/unit test khi tích hợp tính năng thật.

---

## 4. Áp dụng quy tắc cắt tỉa & Tổng kết trước/sau

Áp dụng đúng quy tắc đã đăng ký tại [docs-audit/prune-rule.md](prune-rule.md):
- **Xóa thêm 4 file `data/*/README.md`** (`2.287` bytes) vì đạt `0/9` lượt mở và toàn bộ quy tắc thực thi đã có trong test/lint + phần loại C đã nằm trong `AGENTS.md` & `public/data/SOURCES.md`.
- **Giữ đúng 4 file hoạt động tối thiểu:**
  1. `AGENTS.md` (`2.540` bytes) — root instruction loại C duy nhất cho agent.
  2. `README.md` (`2.275` bytes) — trang giới thiệu & lệnh chuẩn của repo.
  3. `public/data/SOURCES.md` (`3.113` bytes) — nghĩa vụ pháp lý giấy phép dữ liệu mở (được link trực tiếp từ `src/main.tsx:2256`).
  4. `docs/services-setup.md` (`2.698` bytes) — hướng dẫn thiết lập Supabase thủ công cho con người (được link trực tiếp từ `src/SyncSettings.tsx:348`).

### Bảng tổng kết trước / sau toàn dự án

| Chỉ số | Trước audit (`a1d6394`) | Sau PHẦN 2 + PHẦN 4 | Thay đổi |
| --- | ---: | ---: | ---: |
| Số file Markdown hoạt động | 27 file | **4 file** | **-23 file (-85,2%)** |
| Tổng dung lượng Markdown hoạt động | **371.854 bytes** | **10.626 bytes** | **-361.228 bytes (-97,1%)** |
| Dung lượng hướng dẫn agent mặc định | `docs/NEXT-SESSION.md`: 51.556 bytes | `AGENTS.md`: **2.540 bytes** | **-49.016 bytes (-95,1%)** |
| Số claim Loại B được chuyển/khóa bằng cơ chế tự động mới | 0 (20 khoảng trống) | **20 claim -> 3 cơ chế mới** (`check-repo-invariants.mjs` 10 nhóm rule + Prettier CI gate, `vocabulary-schema.test.ts` 3 test, `srs-contract.test.ts` 13 test) | **+100% phủ Loại B** |
| Số claim Loại A + B dư thừa đã xóa khỏi prose | 300 claim (156 A + 144 B) | **Đã cắt bỏ khỏi tài liệu hoạt động** | **-300 claim prose** |
