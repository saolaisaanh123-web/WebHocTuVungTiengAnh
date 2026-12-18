# Audit Kiểm kê Văn bản Hướng dẫn & Tài liệu (PHẦN 1)

> **LƯU Ý QUAN TRỌNG:** File này là **artifact của quy trình audit** (`docs-audit/inventory.md`), **KHÔNG phải** tài liệu hướng dẫn cho agent và **KHÔNG được nạp vào context mặc định** của các phiên làm việc.

- **Ngày kiểm kê:** 2026-12-18
- **Commit baseline:** `a1d6394` (`Freeze pending study answers and distinguish writing target senses`)
- **Phạm vi kiểm kê:** Toàn bộ file Markdown trong repo (27 file, `371.854` bytes), file mẫu cấu hình (`.env.example`, `353` bytes), và toàn bộ comment dài mang tính quy định/bất biến (≥ 4 dòng) trong mã nguồn (`src/`, `scripts/`, `public/sw.js` — 47 block, `16.437` bytes).
- **Quy tắc phân loại (mỗi claim thuộc đúng 1 nhóm):**
  - **A — Lặp lại code / types / lịch sử đã lỗi thời:** Đã thể hiện trực tiếp trong code, TypeScript types, JSON/manifest, git log, hoặc là số liệu/mốc lịch sử cũ -> **Xóa**.
  - **B — Có thể kiểm tra tự động:** Có thể viết lệnh/linter/type/unit test/CI script trả `pass/fail` -> **Đảm bảo cơ chế tự động xanh (và chứng minh bắt được lỗi đỏ) trước khi xóa prose**. Ghi rõ `B (đã có test/check)` vs `B (thiếu check — cần bổ sung ở Phần 2)`.
  - **C — Phán đoán không thể quy giản:** Ưu tiên sản phẩm, tông giọng UX, ranh giới trung thực về nguồn/phạm vi, quyết định chủ quan của chủ dự án, ràng buộc pháp lý/giấy phép -> **Chỉ giữ nếu ngắn gọn**.

---

## 1. Hiện trạng các file hướng dẫn dành riêng cho Agent

| Đường dẫn chuẩn | Trạng thái hiện tại | Ghi chú |
| --- | --- | --- |
| `AGENTS.md` | **Không tồn tại** | Chưa có root instruction gọn cho agent |
| `CLAUDE.md` | **Không tồn tại** | — |
| `.cursor/rules` | **Không tồn tại** | — |
| `skills/` (trong repo) | **Không tồn tại** | — |
| `docs/NEXT-SESSION.md` | **Tồn tại (`51.556` bytes)** | Đang đóng vai trò file hướng dẫn/bàn giao agent mặc định, phình to qua 12+ phiên liên tiếp |

---

## 2. Bảng kiểm kê tổng hợp

| Đường dẫn | Dung lượng (bytes) | Số claim | Phân loại (A / B / C) |
| --- | ---: | ---: | --- |
| `docs/NEXT-SESSION.md` | 51.556 | 32 | A: 14 \| B: 11 (8 đã có, 3 thiếu) \| C: 7 |
| `README.md` | 29.862 | 34 | A: 14 \| B: 16 (11 đã có, 5 thiếu) \| C: 4 |
| `public/data/SOURCES.md` | 32.293 | 22 | A: 9 \| B: 8 (6 đã có, 2 thiếu) \| C: 5 |
| `docs/services-setup.md` | 8.188 | 18 | A: 6 \| B: 6 (4 đã có, 2 thiếu) \| C: 6 |
| `data/grammar/README.md` | 5.089 | 14 | A: 4 \| B: 7 (5 đã có, 2 thiếu) \| C: 3 |
| `data/frequency/README.md` | 4.132 | 12 | A: 4 \| B: 6 (5 đã có, 1 thiếu) \| C: 2 |
| `data/usage-contexts/README.md` | 2.539 | 10 | A: 3 \| B: 5 (5 đã có, 0 thiếu) \| C: 2 |
| `data/pronunciation/README.md` | 2.376 | 9 | A: 3 \| B: 4 (4 đã có, 0 thiếu) \| C: 2 |
| `docs/learning-reliability-2026-10-23.md` | 22.617 | 12 | A: 6 \| B: 5 (5 đã có, 0 thiếu) \| C: 1 |
| `docs/audit-learning-2026-10-24.md` | 22.219 | 14 | A: 12 \| B: 1 (1 đã có, 0 thiếu) \| C: 1 |
| `docs/nang-cap-jeongyeon-2026-10-19.md` | 18.605 | 12 | A: 6 \| B: 5 (3 đã có, 2 thiếu) \| C: 1 |
| `docs/forumflashstudy-comparison-2026-10-21.md` | 14.907 | 10 | A: 5 \| B: 1 (1 đã có, 0 thiếu) \| C: 4 |
| `docs/learning-integrity-2026-10-25.md` | 14.220 | 10 | A: 5 \| B: 5 (5 đã có, 0 thiếu) \| C: 0 |
| `docs/learning-depth-and-reliability-2026-11-02.md` | 13.283 | 10 | A: 5 \| B: 4 (4 đã có, 0 thiếu) \| C: 1 |
| `docs/ime-performance-and-vocabulary-2026-11-12.md` | 12.127 | 10 | A: 5 \| B: 4 (4 đã có, 0 thiếu) \| C: 1 |
| `docs/full-vocabulary-review-2026-10-21.md` | 11.870 | 9 | A: 5 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/listening-upgrade-2026-10-28.md` | 11.584 | 9 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 1 |
| `docs/stable-release-2026-10-28.md` | 11.158 | 9 | A: 5 \| B: 3 (3 đã có, 0 thiếu) \| C: 1 |
| `docs/usage-expansion-2026-10-23.md` | 10.869 | 8 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/vocabulary-sources-2026-10-20.md` | 10.748 | 8 | A: 4 \| B: 3 (3 đã có, 0 thiếu) \| C: 1 |
| `docs/usage-and-session-upgrade-2026-10-22.md` | 10.367 | 8 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/grammar-reference-2026-10-20.md` | 9.739 | 8 | A: 4 \| B: 3 (3 đã có, 0 thiếu) \| C: 1 |
| `docs/usage-expansion-2026-10-27.md` | 9.643 | 8 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/part-of-speech-2026-10-24.md` | 9.336 | 8 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/whole-vocabulary-contexts-2026-10-30.md` | 9.336 | 8 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/study-input-and-writing-selection-2026-11-13.md` | 8.085 | 8 | A: 4 \| B: 4 (4 đã có, 0 thiếu) \| C: 0 |
| `docs/learning-fixes-2026-10.md` | 5.106 | 7 | A: 4 \| B: 3 (3 đã có, 0 thiếu) \| C: 0 |
| `.env.example` | 353 | 2 | A: 0 \| B: 2 (0 đã có, 2 thiếu) \| C: 0 |
| Inline directive comments (`src/`, `scripts/`, `public/sw.js` — 47 blocks ≥ 4 dòng) | 16.437 | 15 | A: 5 \| B: 10 (9 đã có, 1 thiếu) \| C: 0 |
| **TỔNG CỘNG (27 MD + `.env.example` + 47 comment blocks)** | **388.644** | **344** | **A: 156 (45,3%) \| B: 144 (41,9%: 124 đã có, 20 thiếu) \| C: 44 (12,8%, trùng lặp nhiều — quy gọn còn ~12 nguyên tắc gốc)** |

---

## 3. Kiểm kê chi tiết từng claim — Tài liệu hướng dẫn, README & cấu hình đang hoạt động

### 3.1 `docs/NEXT-SESSION.md` (`51.556` bytes — 32 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Liệt kê thay đổi mốc 13/11 (`answer-pending`, `WritingWordPicker`, `advanceLearningView`, memo) | **A** | Lặp lại code & git commit `a1d6394` |
| 2 | Liệt kê thay đổi mốc 12/11 (`ImeInput`, tìm kiếm chia lát, `UsageContextGuide`, 256 usage `r..u`) | **A** | Lặp lại code & git commit `bd9bae0` |
| 3 | Liệt kê thay đổi mốc 02/11 (36 nghĩa mới, 12 bài nghe, 105 IPA, 28 mẫu viết, `startup-assets`) | **A** | Lặp lại code & git commit `7295273` |
| 4 | Liệt kê thay đổi mốc 30/10 (`usage-contexts`, 5.383 câu mới, giãn 60/90/180 ngày) | **A** | Lặp lại code & git commit `87dfbaf` |
| 5 | Liệt kê thay đổi mốc 28/10 listening (30 bài nghe, bước chờ đối chiếu, giới hạn phiên 40 lượt) | **A** | Lặp lại code & git commit `59f6ed3` |
| 6 | Liệt kê thay đổi mốc 28/10 stable-release (`okay`/`e-mail`, `close/shut`, cache v3) | **A** | Lặp lại code & git commit `389bb53` |
| 7 | Liệt kê thay đổi mốc 27/10 (`group-k/l/m`, 32 động từ, `writtenForms`) | **A** | Lặp lại code & git commit `3223bb1` |
| 8 | Liệt kê thay đổi mốc 25/10 (sửa audit, 5 nghĩa mới, compact gzip, UTM offline) | **A** | Lặp lại code & git commit `8b30bad` |
| 9 | Liệt kê thay đổi mốc 24/10 (POS labels, 21 động từ, danh sách 6 lỗi audit lúc đó — nay đã sửa) | **A** | Lỗi đã được sửa ở mốc 25/10; số liệu đã lỗi thời |
| 10 | Liệt kê thay đổi mốc 23/10 (`evidence.ts`, `schedule-state.ts`, `exposure-events.ts`, `like/lie`, `group-c..h`) | **A** | Lặp lại code & git history |
| 11 | Liệt kê thay đổi mốc 22/10 (`group-a/b`, mục tiêu phiên, ForumFlash) | **A** | Lặp lại code & git history |
| 12 | Liệt kê thay đổi mốc 20–21/10 (ngữ pháp 52 bài, nguồn Mỹ/OPAL, rà toàn kho 5.558 mục) | **A** | Lặp lại code & git history |
| 13 | Số lượng test lịch sử (219 → 695 unit, 12 → 60 data, 67 → 192 E2E) & SHA TXT cũ (`b6f7...`, `19fb...`, `86a5...`, `1039...`, `7b7f...`, `bfed...`) | **A** | Số liệu cũ đã bị vượt qua; SHA hiện tại được kiểm bởi `vocabulary-version.json` & test |
| 14 | Tham chiếu file ngoài checkout (`/workspace/JEONGYEON-DANH-GIA-...`) | **A** | Đường dẫn chết ngoài repo |
| 15 | TXT hiện tại 5.622 mục, `8.963.711` byte, SHA `9794ed31...`; không đổi prefix lịch sử & ID cũ | **B** | **Đã có:** `scripts/test-content-quality.py`, `scripts/test-common-senses.py`, `src/full-review.test.ts` |
| 16 | Giữ schema IndexedDB `lexi-learning`, tương thích JSON backup cũ, không xóa lịch sử/SRS/queue đang dở | **B** | **Đã có:** `src/core.test.ts`, `src/storage.test.ts`, `src/practice-data.test.ts`, `e2e/storage.spec.ts` |
| 17 | Tách lịch ôn SRS (1–3–7–14–30; khách quan giãn 60→90→180) khỏi chứng nhận nhớ độc lập (`independent`) | **B** | **Đã có:** `src/scheduling-regression.test.ts`, `src/retention-intervals.test.ts`, `src/evidence.test.ts` |
| 18 | Mọi mục `5.622` có 2 ngữ cảnh đã rà; 567 ghi chú nguồn riêng; sửa cá nhân không thừa hưởng nghĩa cũ | **B** | **Đã có:** `src/usage-context-guide.test.ts`, `src/usage-coverage.test.ts`, `scripts/check-usage-contexts.py`, `scripts/check-cached-usage.py` |
| 19 | `ImeInput/ImeTextarea` không dùng phím Enter/Escape IME làm điều khiển, giữ nháp NFD, khóa câu đang lưu | **B** | **Đã có:** `src/ImeInput.test.ts`, `src/pending-assessment.test.ts`, `e2e/ime-input.spec.ts`, `e2e/answer-pending.spec.ts` |
| 20 | Bộ chọn viết đến được mọi ID hợp lệ qua tìm kiếm/phân trang 60 mục, không đổi nháp/lựa chọn | **B** | **Đã có:** `src/writing-word-picker.test.ts`, `e2e/writing-picker.spec.ts` |
| 21 | CI dùng `--maxWorkers=2`, ngân sách 20s cho quét toàn kho; không bỏ assertion | **B** | **Đã có:** `.github/workflows/pages.yml` (Lưu ý baseline: `cloze-performance.test.ts` chạm `18,1s/20s` khi chạy lẻ và timeout khi chạy song song) |
| 22 | `writing.ts` giữ 35 mẫu giới hạn, không phát hiện lỗi vẫn báo chưa chấm tự động | **B** | **Đã có:** `src/writing.test.ts` |
| 23 | Không thêm dependency npm mới nếu không có lý do chứng minh | **B** | **Thiếu check:** Cần test/lint kiểm soát danh sách `dependencies` trong `package.json` |
| 24 | Không dùng API trả phí, không đặt secret key vào frontend, không tải Google Fonts | **B** | **Thiếu check:** Cần static lint/test quét `src/`, `index.html`, `public/sw.js` |
| 25 | Dữ liệu học & logic thuần tách khỏi UI/React; tìm kiếm/đề xuất deterministic (không `Math.random()`) | **B** | **Thiếu check:** Cần boundary/lint rule kiểm tra import & `Math.random()` |
| 26 | Ưu tiên học từ vựng đúng và hiệu quả; không mở rộng tính năng/thẻ chỉ để tăng số lượng | **C** | Phán đoán ưu tiên sản phẩm -> **Giữ (rút gọn trong `AGENTS.md`)** |
| 27 | Giữ bản sắc/giao diện Jeongyeon, local-first offline không bắt buộc đăng nhập; không xây lại website hay làm khóa nhập môn/XP | **C** | Phán đoán sản phẩm & UX -> **Giữ (rút gọn trong `AGENTS.md`)** |
| 28 | Người học đã có nền tảng; ưu tiên Anh–Mỹ; dùng British Council cho ngữ pháp và Oxford American cho từ vựng (Cambridge đang chặn 403 — không vượt challenge hay gắn nhãn giả đã xác minh Cambridge) | **C** | Quyết định nguồn đã chốt của chủ dự án -> **Giữ (rút gọn trong `AGENTS.md`)** |
| 29 | Trung thực về phạm vi kiểm chứng: không gọi cache cũ là truy cập web mới, không gọi mô phỏng/TTS/Chromium là đã kiểm Supabase thật, Safari/iPhone thật hay UniKey Windows thật; không quy đổi thành band IELTS | **C** | Chuẩn trung thực kỹ thuật/sư phạm -> **Giữ (rút gọn trong `AGENTS.md`)** |
| 30 | Đã chốt phạm vi các đợt trước: không tự mở vòng audit hoặc mở rộng nội dung hàng loạt khi chưa có yêu cầu mới | **C** | Nguyên tắc kỷ luật phạm vi -> **Giữ (rút gọn trong `AGENTS.md`)** |
| 31 | Supabase: người dùng tự tạo project Free sau — không hỏi lại cấu hình hay bật gói trả phí | **C** | Quyết định vận hành của chủ dự án -> **Giữ (rút gọn trong `AGENTS.md`)** |
| 32 | Khi sửa lỗi, thêm kiểm thử hồi quy tái hiện lỗi trước rồi mới sửa; giữ tiêu chí kiểm thử bàn giao | **C** | Trùng trực tiếp với Quy trình PHẦN 5 -> **Gộp vào quy trình chuẩn (không cần lặp ở `NEXT-SESSION.md`)** |

---

### 3.2 `README.md` (`29.862` bytes — 34 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Stack React + TypeScript + Vite, giao diện tiếng Việt, URL GitHub Pages | **A** | Lặp `package.json`, `index.html`, `.github/workflows/pages.yml` (giữ 1–2 dòng giới thiệu user-facing) |
| 2 | Các đoạn tóm tắt đợt cập nhật 13/11, 12/11, 02/11, 30/10, 28/10, 24/10, 23/10, 21/10 | **A** | Nhật ký phát hành lặp lại `docs/*.md` và git log -> xóa khỏi README |
| 3 | Mô tả chi tiết 52 bài ngữ pháp / 8 nhóm / nguồn British Council | **A** | Lặp `src/grammar-data.ts` và `data/grammar/*.json` |
| 4 | Mô tả chi tiết 5.622 mục, Oxford 3000/5000, OPAL, 23 Cambridge Blog, OEWN, 567 usage, 56 hội thoại | **A** | Lặp dữ liệu trong `public/data/*` và `data/*` |
| 5 | Hướng dẫn lệnh chạy trên máy (`npm ci`, `dev`, `test`, `build`, `test:production`, `preview`, `test:e2e`, `CHROMIUM_PATH`) | **A** | Lặp `package.json` và `playwright.config.ts` (giữ bảng lệnh ngắn cho người dùng/dev mới) |
| 6 | Mục "Cấu trúc" liệt kê 14 file (`src/core.ts`, `storage.ts`, `main.tsx`, ...) — thực tế đã lỗi thời (hiện có 46 file `.ts/.tsx` non-test trong `src/`) | **A** | Lặp và lỗi thời so với cây thư mục thật -> xóa |
| 7 | Mô tả chi tiết cấu trúc 6 kỹ năng, giao diện nút bấm, phân trang 60/24 mục | **A** | Lặp `src/core.ts` (`skills`) và `src/main.tsx` |
| 8 | Mô tả chi tiết cách hoạt động JSON Merge vs Replace và IndexedDB v2 migration | **A** | Lặp `src/storage.ts` và `src/core.ts` |
| 9 | Mô tả chi tiết Supabase 3-way merge, CAS, gzip | **A** | Lặp `src/sync.ts`, `supabase/schema.sql`, `docs/services-setup.md` |
| 10 | Mô tả chi tiết Service Worker cache & font đóng gói cục bộ | **A** | Lặp `public/sw.js` và `package.json` (`@fontsource/be-vietnam-pro`) |
| 11 | Hướng dẫn bật GitHub Pages Actions trong Settings | **A** | Ops note 1 lần (đã deploy live) |
| 12 | Mô tả chi tiết `test:production`, `test:e2e`, `test:data` kiểm những gì | **A** | Lặp `scripts/check-production.mjs`, `e2e/`, `package.json` |
| 13 | Mô tả chi tiết các overlay lịch sử (`full-review-2026-10.json`, 38 sửa ban đầu, 9 video PBS) | **A** | Lặp `public/data/*-provenance.json` và `scripts/` |
| 14 | Giới hạn đã kiểm viewport 320–430/768/844×390 trên Chromium | **A** | Lặp `e2e/*.spec.ts` |
| 15 | Định dạng `public/data/vocabulary.txt`: UTF-8, phân tách `---`, `key: value`, hỗ trợ CRLF/BOM, không xuống dòng trong giá trị, bắt buộc `id`, `word`, `meaning_vi`, `example_en`, `example_vi` | **B** | **Thiếu check đầy đủ:** `core.test.ts` test roundtrip BOM/CRLF nhưng chưa có schema validator toàn diện kiểm mọi trường/enum/không multiline trên cả 5.622 mục |
| 16 | `topics`/`collections` phân cách `,`; `accepted_answers`/`spelling_variants` phân cách `|`; `audio_word`/`audio_example` chỉ nhận URL HTTP/HTTPS | **B** | **Thiếu check đầy đủ:** Cần đưa vào vocabulary schema test chạy trong `npm test` / `test:data` |
| 17 | `content_status` (`reviewed`/`dictionary`/`reference`), `learning_status` (`ready`/`lookup`), `expression_type` (`idiom`/`slang`/`colloquialism`/`abbreviation`/`term`), `definition_source` (`oewn`/`authored`), `news_source_type` (`reporting`/`language-lesson`) | **B** | **Thiếu check đầy đủ:** Cần enum validator cho toàn bộ `vocabulary.txt` |
| 18 | Mục `reference` / `lookup` không tạo bài kiểm tra; `no-cloze` và `a, an` không tạo bài điền thiếu ngữ cảnh | **B** | **Đã có:** `src/core.test.ts`, `src/learning-engine.test.ts`, `e2e/audit-regressions.spec.ts` |
| 19 | Thứ tự kho: CEFR A1–C2 → tần suất giảm dần → A–Z; tìm kiếm ưu tiên khớp chính xác không đổi thứ tự phiên | **B** | **Đã có:** `src/learning-order.test.ts`, `src/usage-search.test.ts` |
| 20 | Slang có trang riêng, không tự chen vào kế hoạch từ mới Oxford, không gán CEFR khi chưa có căn cứ | **B** | **Đã có:** `src/recommendations.test.ts`, `scripts/test-content-quality.py` |
| 21 | Nhập `.txt` lỗi bị từ chối toàn bộ với số dòng/mục; bản cá nhân ưu tiên khi trùng ID | **B** | **Đã có:** `src/core.test.ts`, `e2e/app.spec.ts` |
| 22 | Mặc định 5 từ mới/ngày, giảm còn 2 khi tồn > 20 lượt ôn | **B** | **Đã có:** `src/learning-engine.test.ts`, `src/session-planning.test.ts` (bổ sung bảng contract test rõ ràng ở Phần 2) |
| 23 | SRS: 1–3–7–14–30 ngày; sai về 1 ngày; khách quan giãn 60→90→180 khi ≥3 ngày sạch & khoảng nghỉ đủ; tự đánh giá tối đa 30 ngày; đúng có hỗ trợ giữ bậc + mai; đúng trước hạn giữ lịch; quên hỏi lại sau tối đa 3 câu | **B** | **Đã có:** `src/scheduling-regression.test.ts`, `src/retention-intervals.test.ts`, `src/core.test.ts` |
| 24 | "Nhớ khá vững": ≥3 lần đúng đầu không hỗ trợ trên 3 ngày khác nhau, ≥1 lần sau ≥7 ngày `exposureGap`, không tiếp xúc 24h trước, khớp nghĩa hiện tại, không dùng tự đánh giá | **B** | **Đã có:** `src/evidence.test.ts`, `src/analytics.test.ts`, `src/practice-data.test.ts` |
| 25 | Tiếp xúc chỉ ghi khi hiện ≥60% liên tục 700ms, tab visible, không bị che | **B** | **Đã có:** `e2e/visible-exposure.spec.ts`, `e2e/visible-written-forms.spec.ts` |
| 26 | Bài nghe chỉ ghi nhận sau khi âm thanh phát xong thành công; lỗi/chưa phát không tạo điểm | **B** | **Đã có:** `src/conversations.test.ts`, `e2e/audit-regressions.spec.ts` |
| 27 | Hội thoại chỉ ghi "phù hợp từ đã học" khi ≥3 từ khớp dữ liệu học thực tế; không đổi SRS | **B** | **Đã có:** `src/conversations.test.ts`, `src/conversation-accuracy.test.ts` |
| 28 | JSON backup không chứa token đăng nhập | **B** | **Đã có:** `src/sync.test.ts`, `src/core.test.ts` |
| 29 | Vite `base: './'`, tài nguyên dùng `BASE_URL`, không đưa `dist/` hay `node_modules/` lên Git, không gọi Google Fonts | **B** | **Thiếu check:** Cần static repo invariant test kiểm `vite.config.ts`, `.gitignore`, `src/`, `index.html` |
| 30 | Các lệnh tạo dữ liệu (`apply-*.py`, `build-full-corpus.py`) mặc định chỉ xem trước, chỉ ghi khi có `--write` | **B** | **Đã có:** `scripts/test-content-quality.py`, `scripts/test-full-review.py`, `scripts/test-common-senses.py` |
| 31 | Nguyên tắc bảo toàn ID: giữ nguyên ID khi sửa diễn đạt, tạo ID mới cho nghĩa mới | **C** | Chính sách biên tập nội dung (một phần kiểm được khi replay, nhưng quyết định "cùng nghĩa hay nghĩa mới" là phán đoán biên tập) |
| 32 | Chính sách miễn phí, không AI chấm tổng quát, không tự động thu thập tin mới khi mở web | **C** | Ưu tiên sản phẩm / chi phí |
| 33 | Ranh giới trung thực: không phải chứng nhận nhà xuất bản, không quy đổi band IELTS, tự đánh giá ≠ kiểm tra khách quan | **C** | Phán đoán sư phạm & tông giọng UX |
| 34 | Hồ sơ mới ưu tiên Anh–Mỹ nhưng giữ nguyên lựa chọn giọng đã lưu của hồ sơ cũ | **C** | Đánh đổi UX (hành vi default đã có test `american-english.test.ts`, nguyên tắc không ép đổi profile cũ là ưu tiên UX) |

---

### 3.3 `public/data/SOURCES.md` (`32.293` bytes — 22 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Các mục nhật ký đợt nhập lịch sử: 02/11, 30/10, 21/10, 20/10, 23/10, 24/10, số lượng cũ (`5162`, `5558`, `5560`, `5581`, `5586`) | **A** | Lặp `public/data/*-provenance.json` và lịch sử Git |
| 2 | Liệt kê 2 PDF American Oxford & 2 PDF British Oxford + SHA256 | **A** | Lặp `public/data/oxford-provenance.json` và `data/lexicons/*.json` |
| 3 | Liệt kê 4 mục sửa 20/10 (`hardly`, `sensible`, `execution`, `pants`) & 38 mục sửa ban đầu & `diplomatic` | **A** | Lặp `data/authoring/*` và `scripts/test-content-quality.py` |
| 4 | Mô tả cấu trúc `data/authoring/*.txt`, `scripts/build-full-corpus.py`, `vocabulary.sample.txt` | **A** | Lặp code/scripts |
| 5 | Mô tả `news-provenance.json`, 27 bài báo/đài Mỹ, 9 URL PBS VideoObject | **A** | Lặp `public/data/news-provenance.json` |
| 6 | Mô tả `frequency-provenance.json` và `wordfreq 3.1.1` (4.921 đầu mục) | **A** | Lặp `public/data/frequency-provenance.json` và `data/frequency/README.md` |
| 7 | Mô tả `essential-senses` 22/10 (`like`, `lie`) và 24/10 (21 động từ) | **A** | Lặp `data/authoring/essential-senses-*.json` và `public/data/essential-senses-provenance.json` |
| 8 | Mô tả nhãn từ loại hiển thị Việt–Anh | **A** | Lặp `src/part-of-speech.ts` |
| 9 | Mô tả 567 mục usage (311 + 256) và 5.622 ngữ cảnh | **A** | Lặp `data/usage/*` và `data/usage-contexts/coverage.json` |
| 10 | Không sao chép định nghĩa/âm thanh có bản quyền Oxford; chỉ `definition_source: oewn` dùng gloss theo CC BY 4.0 | **B** | **Đã có:** `src/full-review.test.ts` (kiểm OEWN gloss vs authored), `scripts/test-content-quality.py` |
| 11 | Giữ nguyên prefix byte lịch sử và ID ổn định qua các đợt bổ sung | **B** | **Đã có:** `scripts/test-common-senses.py`, `scripts/test-full-review.py`, `src/source-update.test.ts` |
| 12 | `spelling_variants` chỉ dành cho biến thể rà riêng theo nghĩa/POS (vd: `practise` verb ≠ `practice` noun), không đổi `accepted_answers`/`contentKey` | **B** | **Đã có:** `scripts/corpus_policy.py`, `scripts/test-content-quality.py`, `src/spelling-variants.test.ts` |
| 13 | Các homograph loại trừ (`IT`, `May`, `March`, `found`) giữ trống `frequency_zipf` | **B** | **Đã có:** `scripts/corpus_policy.py`, `scripts/test-content-quality.py` |
| 14 | Không tự sinh quy tắc ngữ pháp/tính đếm được cho 5.055 mục chỉ có nguồn nghĩa | **B** | **Đã có:** `src/usage-coverage.test.ts`, `scripts/check-usage-contexts.py` |
| 15 | 105 IPA Mỹ loại 35 ứng viên rút gọn thiếu nhãn; giữ nguyên 372 IPA trong TXT | **B** | **Đã có:** `src/verified-pronunciation.test.ts`, `scripts/build-verified-us-pronunciation.py` |
| 16 | Giữ đủ tệp giấy phép bắt buộc (`GPL-2.0.txt`, `CC-BY-SA-4.0.txt`, `OEWN-CC-BY-4.0.txt`, `OEWN-NOTICE.txt`, `Princeton-WordNet.txt`, `wordfreq-NOTICE.txt`, `wordfreq-upstream-attribution.txt`) | **B** | **Thiếu check:** Chưa có test xác minh đủ 7 file giấy phép tồn tại và không rỗng trong `public/data/licenses/` |
| 17 | Không gán nhãn `verified`/`Cambridge` giả cho nguồn đang bị chặn 403 trong dữ liệu provenance/authoring | **B** | **Thiếu check:** Có thể kiểm tự động trong audit script (không có `cambridge` dictionary definition URL nào mang status verified/200 trừ Cambridge Blog) |
| 18 | **Ghi công & thông báo bản quyền pháp lý bắt buộc** (FVDP GPL-2.0, OVDP GPL-2.0, Wiktionary/MinhQND CC BY-SA 4.0, OEWN CC BY 4.0 + Princeton WordNet, wordfreq CC BY-SA 4.0, OUP PDF copyright) | **C** | **Ràng buộc pháp lý/license bắt buộc phải giữ** (có thể thu gọn `SOURCES.md` thành tài liệu pháp lý + provenance ngắn ~3–4 KB) |
| 19 | Không coi bản dịch/ví dụ tự biên soạn là chứng nhận của nhà xuất bản; không coi tần suất chữ là tần suất từng nghĩa | **C** | Chuẩn trung thực biên tập |
| 20 | Không khuyến khích đưa slang thân mật vào IELTS Writing trang trọng; phân biệt thuật ngữ mạng với slang | **C** | Phán đoán biên tập nội dung |
| 21 | Không dùng bài dạy thành ngữ giả làm tin thời sự; trích dẫn báo chí giữ nguyên dạng gốc | **C** | Tiêu chuẩn biên tập nguồn |
| 22 | Không suy CEFR/tần suất/IPA cho nghĩa mới khi nguồn chưa xác nhận riêng | **C** | Nguyên tắc biên tập dữ liệu |

---

### 3.4 `docs/services-setup.md` (`8.188` bytes — 18 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Liệt kê tính năng adapter REST, email/Google, 3-way merge, CAS đã có trong mã | **A** | Lặp `src/sync.ts` và `supabase/schema.sql` |
| 2 | Mô tả 2 IndexedDB `lexi-learning` & `jeongyeon-sync` tách theo project + account | **A** | Lặp `src/storage.ts` và `src/sync.ts` |
| 3 | Mô tả lịch sử cộng dồn theo ID, xung đột trường yêu cầu chọn, lịch ôn giữ hạn sớm/bước thấp | **A** | Lặp `src/sync.ts` |
| 4 | Mô tả schema SQL 1 hàng/`auth.uid()`, cấm INSERT/UPDATE trực tiếp, RPC CAS tối đa 3 lần | **A** | Lặp `supabase/schema.sql` và `src/sync.ts` |
| 5 | Mô tả debounce 15s, poll revision 1 phút, gzip CompressionStream, fallback JSON < 512 KiB | **A** | Lặp `src/sync.ts` |
| 6 | Mô tả giới hạn snapshot 20 MiB, không lưu audio trong backend | **A** | Lặp `supabase/schema.sql` và `src/sync.ts` |
| 7 | Website từ chối `service_role` / `sb_secret_` key; không đặt mật khẩu/secret vào frontend hoặc `VITE_*` | **B** | **Thiếu check một phần:** Runtime `src/sync.ts` có kiểm (có `sync.test.ts`), nhưng cần thêm static lint kiểm không có secret key lọt vào `src/` / `.env.example` / bundle |
| 8 | Bản đám mây không chứa phiên mở/nháp hoặc hash cập nhật kho; đăng nhập không tự tải lên nếu chưa liên kết | **B** | **Đã có:** `src/sync.test.ts`, `e2e/sync.spec.ts` |
| 9 | Lịch sử trùng ID khác nội dung bị chặn; đổi tài khoản/đăng xuất hủy response đang bay | **B** | **Đã có:** `src/sync.test.ts` |
| 10 | Giải nén gzip có giới hạn đầu ra chống zip-bomb; kích thước wire ≤ 20 MiB | **B** | **Đã có:** `src/sync.test.ts` |
| 11 | Không dùng email thật trong test tự động | **B** | **Thiếu check:** Có thể thêm static check trong `e2e/` và `src/*.test.ts` đảm bảo chỉ dùng domain giả (`example.com`, `example.test`, `invalid`) |
| 12 | `supabase/schema.sql` bật RLS và thu hồi quyền ghi trực tiếp từ `anon`/`authenticated` | **B** | **Đã có:** kiểm trực tiếp file `supabase/schema.sql` (có thể thêm assert trong repo invariant test) |
| 13 | Chỉ dùng Supabase Free, không bật gói Pro hay yêu cầu thẻ thanh toán | **C** | Chính sách chi phí sản phẩm |
| 14 | Hướng dẫn thiết lập thủ công 7 bước trên Supabase Dashboard (tạo project, SQL editor, Site/Redirect URL đúng subpath, tắt public signup, tạo user, bật email/Google OAuth, nhập cấu hình trên thiết bị) | **C** | Tài liệu vận hành cho con người (human runbook — không cần nạp cho agent, giữ riêng cho người dùng) |
| 15 | Danh sách kịch bản kiểm thử thủ công sau khi tạo project Supabase thật (2 thiết bị, RLS thật, mất mạng) | **C** | Checklist kiểm thử thủ công cho con người |
| 16 | Không tuyên bố đã kiểm thử cloud/RLS/Google/email thật khi chưa có project | **C** | Nguyên tắc trung thực kiểm chứng |
| 17 | Khuyên người dùng xuất JSON dự phòng trước khi liên kết và đăng xuất trên máy dùng chung | **C** | Hướng dẫn an toàn người dùng |
| 18 | Ghi rõ phần viết tại máy có giới hạn, không cần AI trả phí | **C** | Lặp chính sách sản phẩm (trùng `README.md`) |

---

### 3.5 `data/grammar/README.md` (`5.089` bytes — 14 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Liệt kê 5 file JSON nội dung & `research/*-sources.json` | **A** | Lặp cấu trúc thư mục `data/grammar/` |
| 2 | `src/grammar-data.ts` nạp tĩnh JSON, định nghĩa thứ tự 8 nhóm | **A** | Lặp `src/grammar-data.ts` |
| 3 | Liệt kê các trường JSON (`id`, `groupId`, `title`, `aliases`, `summary`, `whenToUse`, `structures`, `examples`, `notes`, `mistakes`, `comparisons`, `details`, `sources`) | **A** | Lặp type `GrammarArticle` trong `src/grammar-reference.ts` |
| 4 | Liệt kê lệnh & tên file test (`grammar-data.test.ts`, `grammar-reference.test.ts`, `e2e/grammar-reference*.spec.ts`, `check-grammar-sources.py`) | **A** | Lặp cây thư mục và `scripts/` |
| 5 | 52 bài trong 8 nhóm, không trùng ID, đủ trường, không nhóm/bài rỗng, mọi nguồn khớp `research/*-sources.json` | **B** | **Đã có:** `src/grammar-data.test.ts` |
| 6 | Không có bài nào gắn nguồn Cambridge (chỉ dùng British Council đã đọc) | **B** | **Đã có:** `src/grammar-data.test.ts` |
| 7 | Tách dữ liệu khỏi `GrammarReference.tsx`; không đọc/ghi IndexedDB, không nhập vào kho TXT | **B** | **Thiếu check tĩnh:** E2E kiểm state không đổi (`e2e/grammar-reference.spec.ts`), nhưng thiếu static import-boundary test cấm `grammar-*` import `storage.ts` / `indexedDB` |
| 8 | Mobile giữ 7 nút điều hướng thao tác được (≥44px), không đè nội dung | **B** | **Đã có:** `e2e/grammar-reference.spec.ts` |
| 9 | Đọc & tìm kiếm hoạt động offline ở bản production | **B** | **Đã có:** `scripts/check-production.mjs`, `e2e/grammar-reference.spec.ts` |
| 10 | `research/*-sources.json` chỉ lưu metadata (URL/title/date/hash), không lưu toàn văn HTML nguồn | **B** | **Thiếu check:** Có thể assert kích thước/khóa JSON trong `grammar-data.test.ts` |
| 11 | Không thêm bài tập, điểm số hay truy vấn mạng khi tra cứu | **B** | **Đã có:** `src/grammar-reference.ts` không gọi `fetch`; bổ sung vào static boundary check |
| 12 | Nguồn chính British Council LearnEnglish theo quyết định ngày 20/10/2026; chỉ đọc bài nhà xuất bản, không dùng bình luận người học làm quy tắc | **C** | Chính sách biên tập nguồn |
| 13 | Giải thích Việt & ví dụ Anh–Việt tự biên soạn, không giả là bản dịch British Council chứng nhận; chỉ đánh dấu lỗi khi sai trong ngữ cảnh nêu rõ (`mistakes.context`), tránh quy tắc tuyệt đối hóa | **C** | Phán đoán sư phạm & biên tập |
| 14 | Mục tra cứu ngữ pháp chỉ để đọc lại kiến thức, không thêm quiz/điểm số | **C** | Quyết định thiết kế sản phẩm |

---

### 3.6 `data/frequency/README.md` (`4.132` bytes — 12 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Lệnh pip install vào `/tmp` và chạy `scripts/add-frequency.py`, `build-full-corpus.py` | **A** | Lặp docstring đầu `scripts/add-frequency.py` (dòng 1–11) |
| 2 | Công thức Zipf `9 + log10(proportion)` làm tròn 2 chữ số, ý nghĩa điểm 6 | **A** | Định nghĩa chuẩn của thư viện `wordfreq` |
| 3 | Mô tả cơ chế fallback mượn điểm cùng mặt chữ trong `recommendations.ts` | **A** | Lặp `src/recommendations.ts` (dòng 110–150) |
| 4 | App build dùng TXT trực tiếp, không cần cài Python/wordfreq | **A** | Lặp `package.json` (`build` script) |
| 5 | `add-frequency.py` kiểm phiên bản `wordfreq==3.1.1` và SHA256 `large_en.msgpack.gz`; mặc định không sửa TXT | **B** | **Đã có:** `scripts/add-frequency.py`, `scripts/test-content-quality.py` |
| 6 | `--apply` chỉ thêm/thay `frequency_zipf` & `frequency_source`, giữ ID/thứ tự/UTF-8 LF + final newline, idempotent | **B** | **Đã có:** `scripts/test-content-quality.py` (`test_frequency_attachment_cannot_replace_reviewed_content`) |
| 7 | Giữ trống homograph loại trừ (`IT`, `May`, `March`, `found`) | **B** | **Đã có:** `scripts/corpus_policy.py`, `scripts/test-content-quality.py` |
| 8 | Chỉ chấm đầu từ Oxford khớp exact casefold; không chấm multiword/slang từ nghĩa đen | **B** | **Đã có:** `scripts/add-frequency.py`, `scripts/test-content-quality.py` |
| 9 | Fallback chỉ dùng donor mặc định cùng mặt chữ có `wordfreq-3.1.1-en-large`, loại trừ personal/slang/conflations/conflicts | **B** | **Đã có:** `src/recommendation-frequency.test.ts` |
| 10 | Giữ `public/data/licenses/wordfreq-NOTICE.txt`, upstream attribution và CC BY-SA 4.0 khi phân phối lại | **B** | **Thiếu check:** Gộp vào license-presence test ở Phần 2 |
| 11 | Điểm trống là "unknown", không phải khẳng định từ hiếm; không trình bày là điểm Oxford hay tần suất riêng của nghĩa/tin Mỹ | **C** | Nguyên tắc diễn giải dữ liệu & UX |
| 12 | Nghĩa vụ bản quyền CC BY-SA 4.0 cho giá trị dẫn xuất từ `wordfreq` | **C** | Ràng buộc pháp lý (hợp nhất vào `public/data/SOURCES.md`) |

---

### 3.7 `data/usage-contexts/README.md` (`2.539` bytes — 10 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Cấu trúc file `range-*.json`, `evidence.json`, `coverage.json` | **A** | Lặp cấu trúc dữ liệu trong `data/usage-contexts/` |
| 2 | Lệnh chạy `scripts/compile-usage-contexts.py` và cấu trúc JSONL phiếu rà (`AUTHOR_KEYS`, canonical JSON UTF-8 sorted keys) | **A** | Lặp `scripts/compile-usage-contexts.py` |
| 3 | Nội dung đóng gói offline, không ghi đè TXT/ID/contentKey/IndexedDB | **A** | Lặp `src/usage.ts` và `vite.config.ts` |
| 4 | Tác giả và người rà phải khác nhau; SHA256 ràng buộc phiếu rà với đúng nội dung | **B** | **Đã có:** `scripts/check-usage-contexts.py`, `src/usage-coverage.test.ts` |
| 5 | 203 bài sâu cũ ở `data/usage` giữ nguyên; tổng phủ 5.622/5.622 mục | **B** | **Đã có:** `scripts/check-usage-contexts.py`, `src/usage-coverage.test.ts` |
| 6 | Không có phiếu khớp thì không xuất thành nội dung sẵn sàng luyện | **B** | **Đã có:** `scripts/compile-usage-contexts.py`, `scripts/check-usage-contexts.py` |
| 7 | `evidence.json` dùng `scope: lexical-meaning-only`; `verification` phân biệt cache khớp SHA với phiếu lịch sử | **B** | **Đã có:** `scripts/check-usage-contexts.py`, `src/usage-coverage.test.ts` |
| 8 | Luân phiên ngữ cảnh chỉ ở phiên mới theo lịch sử thực tế, không đổi khi reload | **B** | **Đã có:** `src/usage.test.ts`, `e2e/whole-usage-context.spec.ts` |
| 9 | Hai lượt biên tập bằng mô hình — không giả là chuyên gia nhà xuất bản; kiểm cấu trúc không chứng minh tiếng Anh đúng | **C** | Chuẩn trung thực biên tập |
| 10 | Không tự bịa "lỗi thường gặp", tính đếm được hay quy tắc giới từ cho mục chỉ có nguồn nghĩa; không đổi ngày đọc cũ thành truy cập mới | **C** | Nguyên tắc biên tập dữ liệu |

---

### 3.8 `data/pronunciation/README.md` (`2.376` bytes — 9 claims)

| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Vai trò `verified-us.json` và 2 lệnh CLI `build-verified-us-pronunciation.py` / `check-verified-us-pronunciation.py` | **A** | Lặp docstring đầu 2 script Python tương ứng |
| 2 | Số liệu 105 dòng đạt, 35 dòng rút gọn loại trừ (`and`, `would`, `of`...) | **A** | Lặp `data/pronunciation/verified-us.json` và `scripts/build-verified-us-pronunciation.py` |
| 3 | Không tuyên bố CI tải lại trang đang bị chặn | **A** | Lặp `scripts/check-verified-us-pronunciation.py` |
| 4 | Ràng buộc ID + đầu từ + POS + nghĩa Việt; sửa nghĩa/POS cá nhân không thừa hưởng IPA cũ; giữ nguyên IPA đã có trong TXT | **B** | **Đã có:** `src/verified-pronunciation.test.ts` |
| 5 | Lệnh tạo chỉ ghi với `--write` và luôn tạo `draft`; runtime từ chối bản `draft` | **B** | **Đã có:** `src/verified-pronunciation.test.ts`, `scripts/build-verified-us-pronunciation.py` |
| 6 | Metadata `review` yêu cầu `reviewed`, tác giả ≠ người rà, SHA khớp canonical JSON toàn bộ `entries` | **B** | **Đã có:** `src/verified-pronunciation.test.ts` |
| 7 | Kiểm SHA-256 thân HTML cache gốc bằng `check-verified-us-pronunciation.py` | **B** | **Đã có:** `scripts/check-verified-us-pronunciation.py` |
| 8 | Lấy nguyên chuỗi `NAmE` chính, không suy IPA từ cách viết/biến tố, không sao chép audio, không tự gán nhãn mạnh/yếu cho dạng rút gọn | **C** | Chính sách biên tập phát âm |
| 9 | `checkedAt` giữ ngày đọc nguồn ban đầu; không gọi cache cũ là lần mở web mới; không khẳng định TTS đọc đúng mọi biến thể | **C** | Chuẩn trung thực nguồn & giới hạn TTS |

---

### 3.9 `.env.example` & Comment dài trong mã nguồn

#### `.env.example` (`353` bytes — 2 claims)
| # | Tóm tắt claim | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | Chỉ dùng publishable hoặc legacy anon key cho `VITE_SUPABASE_ANON_KEY` | **B** | **Thiếu check tĩnh:** Thêm static check (và giữ validation runtime ở `src/sync.ts`) |
| 2 | Cấm đưa `service_role`, `sb_secret_`, database password hoặc Google OAuth client secret vào `VITE_*` | **B** | **Thiếu check tĩnh:** Thêm static secret-pattern check trong `npm run lint` |

#### Comment dài mang tính quy định (`src/`, `scripts/`, `public/sw.js` — 47 blocks, `16.437` bytes — 15 nhóm claim)
> Ghi chú: Toàn bộ 47 comment block đều ngắn (4–19 dòng), đặt ngay cạnh hàm/module liên quan để giải thích invariant cục bộ (không phải file rule rời). Phân loại để xác nhận mức độ phủ tự động:

| # | Vị trí & nội dung chính | Loại | Căn cứ / Cơ chế thay thế |
| --- | --- | :---: | --- |
| 1 | `scripts/add-frequency.py:1-11`, `apply-*.py`, `build-full-corpus.py:1-10` — hướng dẫn CLI và default preview read-only | **A** | Trùng trực tiếp với `argparse` CLI & các test replay (giữ docstring 1–2 dòng chuẩn Python, không cần xóa docstring ngắn hữu ích) |
| 2 | `scripts/check-*.py` (6 docstrings) — mô tả mục đích offline metadata audit vs live check | **A** | Lặp CLI flags của chính script |
| 3 | `src/core.ts:433-436` — giải thích tối ưu ASCII fast path của `cloze()` | **A** | Giải thích lý do tối ưu cục bộ (giữ comment kỹ thuật ngắn) |
| 4 | `src/visible-memo.ts:5-8` — giải thích cơ chế memo khi màn hình ẩn | **A** | Lặp trực tiếp chữ ký & logic 45 dòng trong `src/visible-memo.ts` |
| 5 | `src/startup-assets.ts:1-4` — giải thích timeout cả header lẫn body | **A** | Lặp logic `AbortController` ngay bên dưới |
| 6 | `src/core.ts:476-480`, `671-675`, `687-690`, `846-850` — contentKey theo nghĩa, SRS tách independent, giãn 60/90/180 bảo thủ | **B** | **Đã có:** `src/scheduling-regression.test.ts`, `src/retention-intervals.test.ts`, `src/schedule-safety.test.ts` |
| 7 | `src/assessment.ts:185-189` — không fuzzy matching, đáp án mơ hồ giữ neutral | **B** | **Đã có:** `src/assessment.test.ts` |
| 8 | `src/conversations.ts:1562-1565`, `1593-1596`, `1635-1638` — exposure trước bài nghe, không cá nhân hóa trong cùng render, cần 24h mới gỡ yếu | **B** | **Đã có:** `src/conversations.test.ts`, `src/conversation-accuracy.test.ts` |
| 9 | `src/recommendations.ts:110-114`, `362-366`, `399-402` — không mutate, không random, tần suất donor cùng mặt chữ, recency ≠ mastery | **B** | **Thiếu 1 phần:** Hành vi có `recommendations.test.ts` & `recommendation-frequency.test.ts`; **cấm `Math.random()`** nên khóa thêm bằng lint rule |
| 10 | `src/session-planning.ts:54-59`, `168-171` — dùng chung Home/Start, giới hạn chỉ phiên mới, luân phiên kỹ năng đầu | **B** | **Đã có:** `src/session-planning.test.ts` |
| 11 | `src/usage.ts:586-590` — không lấy câu sai/ví dụ/alternatives/URL làm alias tìm kiếm | **B** | **Đã có:** `src/usage-search.test.ts` |
| 12 | `src/pronunciation.ts:32-36` — dùng câu ngữ cảnh khi nhiều từ loại, ưu tiên audio HTTPS | **B** | **Đã có:** `src/pronunciation.test.ts` |
| 13 | `src/writing.ts:110-113` — quy tắc `discuss about` không sửa nhầm số lượng xấp xỉ | **B** | **Đã có:** `src/writing.test.ts` |
| 14 | `public/sw.js:155-158`, `284-287` — `Cache.put` atomic cho TXT+manifest, giữ asset tab cũ | **B** | **Đã có:** `src/offline-worker.test.ts` |
| 15 | `scripts/corpus_policy.py:10-13`, `29-33`, `scripts/build-verified-us-pronunciation.py:17-20` — danh sách spelling tường minh & loại trừ dạng rút gọn | **B** | **Đã có:** `scripts/test-content-quality.py`, `src/verified-pronunciation.test.ts` |

---

## 4. Kiểm kê chi tiết — 19 báo cáo lịch sử trong `docs/*-2026-*.md` (`235.889` bytes)

> Toàn bộ 19 file này là **báo cáo bàn giao / đối chiếu / audit theo mốc thời gian** từ 18/10/2026 đến 13/11/2026. Chúng **không nên nằm trong đường dẫn mặc định mà agent hay quét** (hoặc cần gom/xóa các phần trùng lặp), vì phần lớn lặp lại code, git history, số lượng test cũ và lỗi đã sửa xong.

### 4.1 `docs/learning-reliability-2026-10-23.md` (`22.617` bytes — 12 claims)
- **A (6):** Bảng tóm tắt 12 sửa đổi; mô tả cấu trúc 4 chế độ & `evidence.ts`; mô tả `like/lie` 23/10 & SHA cũ `1039...`; bảng nhóm file; số liệu test cũ (`333 unit / 37 data / 100 E2E`); giới hạn cũ (`48` usage, `12` hội thoại, `346` IPA — nay đã tăng lên `567` / `56` / `477`).
- **B (5 — đều đã có test):** Lịch gắn `contentVersion` (`schedule-safety.test.ts`); hợp nhất `exposureEvents` rút ngắn quiet gap (`exposure-events.test.ts`); nháp viết IndexedDB + tombstone (`writing-drafts.test.ts`); luân phiên kỹ năng đầu phiên mới (`session-planning.test.ts`); ưu tiên audio HTTPS & câu ngữ cảnh khi nhiều POS (`pronunciation.test.ts`).
- **C (1):** Đồng bộ cloud về lâu dài nên thiết kế kiến trúc delta theo sự kiện, không tự xóa lịch sử để né giới hạn 20 MiB.

### 4.2 `docs/audit-learning-2026-10-24.md` (`22.219` bytes — 14 claims)
- **A (12):** 12 lỗi audit P1–P3 của commit `a918343` (10/12 lỗi đã được sửa ở mốc 25/10–02/11 với đầy đủ regression test; lỗi #10 trần snapshot 20 MiB đã được giảm bằng compact+gzip nhưng vẫn là giới hạn dài hạn; lỗi #1–#9, #11–#12 đều đã đóng) + tham chiếu `/workspace/scratch/re-audit-2026-10-24/` (đường dẫn ngoài repo đã biến mất) + mục tóm tắt 21 động từ trùng `part-of-speech-2026-10-24.md`.
- **B (1 — đã có test):** Tất cả regression cho các lỗi P1–P3 đã nằm trong `assessment.test.ts`, `evidence.test.ts`, `analytics.test.ts`, `conversation-accuracy.test.ts`, `writing.test.ts`, `offline-worker.test.ts`, `e2e/learning-integrity-ui.spec.ts`.
- **C (1):** Ưu tiên độ phủ sư phạm: chọn cụm/nghĩa hữu ích theo lỗi thật, không nhập tự động toàn bộ khung mở OPAL thành thẻ đáp án cố định.

### 4.3 `docs/nang-cap-jeongyeon-2026-10-19.md` (`18.605` bytes — 12 claims)
- **A (6):** Vấn đề của bản cũ `be552c4`; bảng 6 tính năng mới; bảng 14 file thay đổi; mô tả thuật toán 4 chế độ; mô tả 12 hội thoại cũ & 7 quy tắc viết cũ (nay là 56 & 35); số liệu test cũ (`143 unit / 10 data / 45 E2E`).
- **B (5 — 3 đã có, 2 thiếu):** Giữ ranh giới ôn trước từ mới & tách free practice khỏi SRS (`learning-engine.test.ts`, `recommendations.test.ts`); khoảng nghỉ 1–7 / 7–30 / ≥30d + Wilson interval (`analytics.test.ts`); 7 quy tắc viết đầu tiên (`writing.test.ts`); **thiếu:** static check cấm `Math.random()` trong `recommendations.ts`; **thiếu:** static check giữ module tách khỏi `main.tsx` và không thêm dependency npm ngoài kiểm soát.
- **C (1):** Không tự chứng nhận "sử dụng chủ động" từ bộ kiểm tra cấu trúc tại máy; không quy đổi thành band IELTS.

### 4.4 `docs/forumflashstudy-comparison-2026-10-21.md` (`14.907` bytes — 10 claims)
- **A (5):** Nhật ký 10 bước thử nghiệm bản khách ForumFlash ngày 21/10/2026; bảng bằng chứng ảnh chụp ngoài repo `/workspace/scratch/forumflashstudy-review-2026-10-21/`; nhận xét hạn chế riêng của ForumFlash (320px overlap, offline fail, BrE).
- **B (1 — đã có test):** Kiểm tra mobile không chỉ dựa `scrollWidth <= innerWidth` mà đo va chạm khung thực tế (`e2e/audit-ui-fixes.spec.ts`, `e2e/usage-expansion.spec.ts`).
- **C (4):** Giữ học local-first không cổng đăng nhập bắt buộc; không thay SRS theo từ/kỹ năng bằng ngưỡng qua bài 80% hay hệ thống XP/khóa 25 chủ đề; nếu thêm giới hạn thời gian thì phải tùy chọn; giữ mặt thẻ gọn, tập trung một nghĩa.

### 4.5 `docs/learning-integrity-2026-10-25.md` (`14.220` bytes — 10 claims)
- **A (5):** Tóm tắt 5 mục mới (`work`, `fast`, `hard`, `present`, `miss`) & SHA cũ `bfedc903...`; mô tả `group-i/j` (144→155 usage); phép đo compact gzip 20k/50k lượt; bảng nhóm tệp; số liệu test cũ (`417 unit / 46 data / 131 E2E`).
- **B (5 — đều đã có test):** Chấm trung tính các cặp đã rà + nút "Bỏ qua chấm câu này" (`assessment.test.ts`, `e2e/learning-integrity-ui.spec.ts`); priming cùng mặt chữ khác ID/POS & phục hồi sau quên cần ≥24h (`exposure-events.test.ts`, `evidence.test.ts`); tần suất wordfreq cho 21 động từ (`recommendation-frequency.test.ts`); bookmark UTM offline & dọn cache cũ (`offline-worker.test.ts`); compact gzip roundtrip + giới hạn nở 64 MiB (`sync.test.ts`).
- **C (0):** Các giới hạn còn lại lặp lại `README.md` / `NEXT-SESSION.md`.

### 4.6 `docs/learning-depth-and-reliability-2026-11-02.md` (`13.283` bytes — 10 claims)
- **A (5):** Bảng 11 vấn đề/hành vi mốc 02/11; tóm tắt 36 nghĩa mới / 108 usage / 105 IPA / 12 bài nghe; bảng 10 nhóm file; số liệu test cũ (`668 unit / 60 data / 174 E2E`); benchmark Pixel 5 giả lập.
- **B (4 — đều đã có test):** Hạn chờ 3s/10s & atomic HTML+assets (`startup-assets.test.ts`, `offline-worker.test.ts`); `cloze` ASCII tương đương Unicode toàn kho (`cloze-performance.test.ts`); `MeaningPractice` snapshot + `presentedAt` quiet gap (`meaning-practice.test.ts`, `e2e/meaning-practice.spec.ts`); 36 nghĩa + 12 bài nghe + 28 mẫu viết + 105 IPA (`test-common-senses.py`, `common-sense-listening.test.ts`, `writing.test.ts`, `verified-pronunciation.test.ts`).
- **C (1):** Đóng gói offline tạo bundle JS lớn (~6,29 MB / 1,66 MB gzip) — chấp nhận đánh đổi kích thước để bảo đảm hoạt động offline toàn kho; tách gói về sau phải giữ nguyên tính toàn vẹn cache offline.

### 4.7 `docs/ime-performance-and-vocabulary-2026-11-12.md` (`12.127` bytes — 10 claims)
- **A (5):** 4 vấn đề đã xác nhận; bảng 13 thay đổi đã triển khai; bảng độ phủ `5.622` / `567` / `5.055`; bảng tệp quan trọng; số liệu test cũ (`688 unit / 188 E2E`) & benchmark Pixel 5.
- **B (4 — đều đã có test):** `ImeInput/ImeTextarea` giữ composition/con trỏ/phím 229 (`ImeInput.test.ts`, `e2e/ime-input.spec.ts`); chỉ mục tìm kiếm chia lát & khóa kết quả query cũ (`vocabulary-search.test.ts`, `e2e/interaction-performance.spec.ts`); `UsageContextGuide` 5.622 mục + giữ giải thích cũ (`usage-context-guide.test.ts`, `e2e/context-guide.spec.ts`); 256 mục `group-r..u` (`cached-usage.test.ts`, `check-cached-usage.py`).
- **C (1):** Khi nhà xuất bản chặn 403, dùng hướng dẫn theo 2 ngữ cảnh đã rà và ghi rõ phạm vi nguồn (không tự nhận là quy tắc Oxford/Cambridge).

### 4.8 `docs/full-vocabulary-review-2026-10-21.md` (`11.870` bytes — 9 claims)
- **A (5):** Bảng trước/sau `1.061 → 5.558 ready`; liệt kê lỗi cũ (`bee`, `classroom`, `clock`, `diplomatic`); quy trình 5 bước đã chạy; bảng pipeline/tệp; số liệu test cũ (`251 unit / 30 data / 76 E2E`) & SHA cũ `86a5...`.
- **B (4 — đều đã có test):** 5.558 ID không đổi, trường chưa khai báo khớp hash baseline (`full-review.test.ts`); 4.205 `oewn` gloss khớp bản gốc có giấy phép (`full-review.test.ts`); `no-cloze` không tạo bài điền (`core.test.ts`); replay các overlay cũ giữ nguyên kết quả (`test-full-review.py`).
- **C (0):** Các chuẩn trung thực nguồn đã gom vào `SOURCES.md` và `AGENTS.md`.

### 4.9 `docs/listening-upgrade-2026-10-28.md` (`11.584` bytes — 9 claims)
- **A (4):** Thống kê 30 bài nghe mới (10 B1 / 14 B2 / 6 C1, 272 lượt thoại, 120 câu hỏi); 16 mục `group-n`; bảng tệp chính; số liệu test cũ (`492 unit / 46 data / 153 E2E`).
- **B (4 — đều đã có test):** Chế độ Nghe trước ẩn lời/câu hỏi cho đến khi phát xong (`conversations.test.ts`, `e2e/listening-library.spec.ts`); bước chờ đối chiếu lưu nháp qua pause/reload/JSON (`pending-assessment.test.ts`, `e2e/assessment-decision.spec.ts`); giới hạn phiên mới 40 lượt / 20 phút (`session-planning.test.ts`); yếu tự báo Nghe nhận biết tách kỹ năng (`recommendations.test.ts`).
- **C (1):** B1–C1 của bài nghe là mức độ gợi ý do Jeongyeon biên soạn, không phải chứng nhận band IELTS hay bản thu nhà xuất bản.

### 4.10 `docs/stable-release-2026-10-28.md` (`11.158` bytes — 9 claims)
- **A (5):** Mốc đầu vào `3223bb1`; bảng 7 lỗi đã đóng; 2 URL nguồn `ok_1`/`e-mail_2`; danh sách tệp thay đổi; bảng kết quả test cũ (`468 unit / 144 E2E`).
- **B (3 — đều đã có test):** `reviewed-spellings.ts` cho `okay`/`Okay`/`e-mail` (`reviewed-spellings.test.ts`); che giá trị bộ lọc trước bài nhớ từ (`e2e/stable-release.spec.ts`); cache v3 atomic + migrate v2 (`offline-worker.test.ts`).
- **C (1):** Điểm dừng phát hành ổn định: không tự kéo dài phạm vi chỉ vì còn giới hạn phát triển dài hạn.

### 4.11 `docs/usage-expansion-2026-10-23.md` (`10.869` bytes — 8 claims)
- **A (4):** Bảng 48 mục `group-f/g/h` (96→144); chi tiết 65 URL nguồn & sửa draft; bảng tệp thay đổi; số liệu test cũ (`335 unit / 109 E2E`).
- **B (4 — đều đã có test):** 144 mục khớp canonical & 32 danh từ đếm được (`usage.test.ts`); `check-usage-sources.py --offline`; tách `.modal-controls`/`.modal-content` không che chữ & focus trap disclosure (`e2e/usage-expansion.spec.ts`); TXT giữ nguyên byte (`test-content-quality.py`).
- **C (0):** Các giới hạn lặp lại tài liệu chính.

### 4.12 `docs/vocabulary-sources-2026-10-20.md` (`10.748` bytes — 8 claims)
- **A (4):** Bảng chỉ số mốc 20/10 (`5.558` mục, `396` mới, `61` cách viết Mỹ); bảng 4 nghĩa sửa (`hardly`, `sensible`, `execution`, `pants`); bảng tệp chính; số liệu test cũ (`242 unit / 20 data / 75 E2E`) & SHA cũ `19fb...`.
- **B (3 — đều đã có test):** Bao phủ toàn bộ đầu từ American Oxford & OPAL (`source-update.test.ts`); `preferred_us_spelling` không đổi `contentKey`/lịch và giữ `en-GB` đã lưu (`american-english.test.ts`, `e2e/american-preference.spec.ts`); `apply-source-update.py` preview mặc định (`test-content-quality.py`).
- **C (1):** YouGlish chỉ làm liên kết ngoài chọn giọng Mỹ — không nhúng/cache video và không dùng làm bằng chứng chấm bài.

### 4.13 `docs/usage-and-session-upgrade-2026-10-22.md` (`10.367` bytes — 8 claims)
- **A (4):** Liệt kê 48 mục `group-a/b` & 7 danh từ tính đếm được; hướng dẫn sử dụng giao diện; bảng tệp chính; số liệu test cũ (`268 unit / 81 E2E`).
- **B (4 — đều đã có test):** Luân phiên câu thứ hai ở phiên mới & đóng băng snapshot câu hỏi (`usage.test.ts`, `e2e/usage-context.spec.ts`); tổng kết tách lượt đầu/hỗ trợ/sửa sai (`session-guidance.test.ts`); lần lặp cùng review hạ `first=false` (`core.test.ts`); bản sửa cá nhân đổi nghĩa không nhận supplement cũ (`usage.test.ts`).
- **C (0):** Các quy tắc mở rộng lặp `data/usage-contexts/README.md`.

### 4.14 `docs/grammar-reference-2026-10-20.md` (`9.739` bytes — 8 claims)
- **A (4):** Tóm tắt 52 bài/207 ví dụ & 80 URL nguồn; bảng tệp thay đổi; tóm tắt 5 sửa lỗi từ vựng đi kèm; số liệu test cũ (`219 unit / 12 data / 67 E2E`).
- **B (3 — đều đã có test):** Chuẩn hóa dấu tiếng Việt & ranh giới từ trong tìm kiếm ngữ pháp (`grammar-reference.test.ts`); đọc ngữ pháp giữ nguyên 100% IndexedDB `State` (`e2e/grammar-reference.spec.ts`); 7 nút điều hướng 44px ở 320px (`e2e/grammar-reference-ui.spec.ts`).
- **C (1):** Lặp lựa chọn nguồn British Council và thiết kế chỉ tra cứu (đã ghi ở `data/grammar/README.md`).

### 4.15 `docs/usage-expansion-2026-10-27.md` (`9.643` bytes — 8 claims)
- **A (4):** Bảng 32 động từ `group-k/l/m` (155→187); mô tả tìm kiếm dạng động từ; bảng tệp chính; số liệu test cũ (`430 unit / 138 E2E`).
- **B (4 — đều đã có test):** Tìm `went`/`drank`/tiếng Việt không dấu nhưng không đưa biến tố vào `accepted_answers` (`usage-search.test.ts`, `principal-parts-usage.test.ts`); `writtenForms` chỉ ghi ô thực sự hiện 60%/700ms (`exposure-events.test.ts`, `e2e/visible-written-forms.spec.ts`); từ chối hybrid `writtenForms + resultId` (`exposure-events.test.ts`); giữ TXT & 155 supplements cũ nguyên byte (`test-content-quality.py`).
- **C (0):** Các giới hạn lặp tài liệu chính.

### 4.16 `docs/part-of-speech-2026-10-24.md` (`9.336` bytes — 8 claims)
- **A (4):** Bảng 21 động từ A1/A2; SHA cũ `7b7f...`; bảng tệp thay đổi; số liệu test cũ (`343 unit / 45 data / 114 E2E`).
- **B (4 — đều đã có test):** 22 nhãn từ loại Việt–Anh & fallback giữ nguyên nhãn lạ (`part-of-speech.test.ts`); che chữ English trong nhãn nếu trùng đáp án như `noun` (`e2e/part-of-speech.spec.ts`); hội thoại ràng buộc POS kỳ vọng (`conversations.test.ts`); nối tiếp manifest `essential-senses` giữ prefix nguyên byte (`test-full-review.py`).
- **C (0):** Quyết định nguồn Oxford American khi Cambridge 403 đã ghi ở nhóm C chung.

### 4.17 `docs/whole-vocabulary-contexts-2026-10-30.md` (`9.336` bytes — 8 claims)
- **A (4):** Thống kê 5.383 + 203 = 5.586 mục & 836 phiếu nguồn; bảng file chính; số liệu test cũ (`517 unit / 46 data / 160 E2E`); kích thước bundle cũ `5,33 MB`.
- **B (4 — đều đã có test):** Phủ 100% ID & SHA ràng buộc phiếu rà (`usage-coverage.test.ts`, `check-usage-contexts.py`); hội thoại cho lượt mới sau ≥24h ẩn lời cũ (`conversations.test.ts`, `e2e/delayed-conversation-check.spec.ts`); giãn lịch 60→90→180 chỉ cho kỹ năng khách quan (`retention-intervals.test.ts`); tìm kiếm ưu tiên đầu từ khớp chính xác (`usage-search.test.ts`).
- **C (0):** Các giới hạn lặp tài liệu chính.

### 4.18 `docs/study-input-and-writing-selection-2026-11-13.md` (`8.085` bytes — 8 claims)
- **A (4):** Mô tả 3 vấn đề mốc `bd9bae0`; bảng benchmark Pixel 5 (0 và 2.500 lịch sử); danh sách 5 nhóm tệp thay đổi; số liệu test mốc 13/11 (`695 unit / 192 E2E`).
- **B (4 — đều đã có test):** Khóa đồng bộ ô nhập/nút khi đang lưu nháp & giữ NFD (`e2e/answer-pending.spec.ts`); bộ chọn luyện viết 60/trang, ghim từ đang chọn, đến được mọi ID (`writing-word-picker.test.ts`, `e2e/writing-picker.spec.ts`); `advanceLearningView` giữ tham chiếu không quét lại corpus cũ (`learning-view.test.ts`); đề xuất dùng chung selection giữ nguyên 28 tổ hợp (`recommendations.test.ts`).
- **C (0):** Các giới hạn lặp tài liệu chính.

### 4.19 `docs/learning-fixes-2026-10.md` (`5.106` bytes — 7 claims)
- **A (4):** Tóm tắt 38 mục sửa commit `939bcb1`; số lượng cũ (`5.162` tổng / `674` ready / `4.488` lookup); mô tả IndexedDB v2 & responsive 80 trạng thái; số liệu CI cũ (`36 unit / 10 data / 26 E2E`).
- **B (3 — đều đã có test):** Nghe chỉ chấm sau playback thành công (`e2e/audit-regressions.spec.ts`); tách free practice khỏi lịch & lưu nháp qua reload (`learning-engine.test.ts`, `e2e/app.spec.ts`); không tràn ngang 320px (`e2e/app.spec.ts`).
- **C (0):** Các nguyên tắc không sinh dữ liệu giả đã gom ở nhóm C chung.

---

## 5. Tóm tắt khoảng trống Loại B cần chuyển thành cơ chế tự động ở PHẦN 2

Hiện repo **đã có nền test rất tốt** (695 unit test, 60 Python data test, 38 E2E spec, production check), nên **124/144 claim loại B đã có kiểm tra**. Tuy nhiên có **20 claim loại B đang thiếu cơ chế tự động (hoặc chưa đưa vào lệnh chuẩn/CI)** cần xây TRƯỚC khi xóa prose:

1. **Chưa có lệnh `npm run lint` và cổng format Prettier:**
   - `prettier` đã nằm trong `devDependencies` nhưng chưa có script hay bước CI; hiện `src/common-sense-listening.test.ts` đang trượt `prettier --check`.
2. **Chưa có kiểm tra tĩnh kiến trúc & biên giới module (`scripts/check-repo-invariants.mjs` hoặc unit test):**
   - Domain modules thuần (`core.ts`, `evidence.ts`, `assessment.ts`, `recommendations.ts`, `session-planning.ts`, `schedule-state.ts`, `exposure-events.ts`, `analytics.ts`, `usage.ts`, `writing.ts`, `conversations.ts`, `sync.ts`, `grammar-reference.ts`, `grammar-data.ts`, `practice-data.ts`) không được import `react` / `react-dom`.
   - Module tra cứu ngữ pháp (`grammar-reference.ts`, `grammar-data.ts`, `GrammarReference.tsx`) không được import `storage.ts` hoặc truy cập `indexedDB` / `fetch`.
   - Chọn từ & tìm kiếm deterministic: cấm `Math.random()` trong `recommendations.ts`, `conversations.ts`, `grammar-reference.ts`, `meaning-practice.ts`, `session-planning.ts`.
   - Bảo mật & miễn phí: cấm `service_role`, `sb_secret_`, Google Fonts URL (`fonts.googleapis.com` / `fonts.gstatic.com`), endpoint AI trả phí trong `src/`, `index.html`, `public/sw.js`, `.env.example`; cấm email thật ngoài domain giả trong test; xác minh `supabase/schema.sql` bật RLS và `revoke all`.
   - Tương thích GitHub Pages subpath: `vite.config.ts` giữ `base: "./"`, không hardcode fetch đường dẫn tuyệt đối `/data/...` hay `/assets/...` trong `src/`, `.gitignore` chặn `dist/` và `node_modules/`.
   - Kiểm soát `dependencies` trong `package.json` và sự tồn tại/không rỗng của đủ 7 file giấy phép trong `public/data/licenses/`.
   - Metadata nguồn ngữ pháp (`data/grammar/research/*-sources.json`) chỉ chứa metadata, không chứa HTML toàn văn; không có URL từ điển Cambridge bị chặn gắn nhãn verified.
3. **Chưa có schema validator đầy đủ cho toàn bộ `public/data/vocabulary.txt`:**
   - Kiểm đủ 5.622 bản ghi: không trùng ID, không giá trị xuống dòng, LF + newline cuối, đủ 5 trường bắt buộc trên mọi mục `ready`, kiểm tập giá trị hợp lệ (enum) của `learning_status`, `content_status`, `expression_type`, `definition_source`, `news_source_type`, `case_sensitive`, `cefr`, định dạng URL HTTP/HTTPS cho `audio_word`/`audio_example`/`news_url`, và khớp `vocabulary-version.json`.
4. **Cần bảng unit test hợp đồng (contract table) gom rõ các thông số SRS & hạn mức ngày** (1–3–7–14–30, 60–90–180 khách quan, trần 30d tự đánh giá, 5 từ mới/ngày → 2 khi backlog > 20, giới hạn phiên 40 lượt) để kiểm trực quan 1 nơi thay cho đoạn văn dài trong `README.md`.
5. **Ổn định baseline:** `src/cloze-performance.test.ts` đang chạy `17,5s–18,2s` sát ngưỡng timeout `20s` (timeout ở `20,3s` khi CPU có tải song song) — cần ghi nhận và xử lý cẩn thận ở giai đoạn sau theo quy trình PHẦN 5 nếu được duyệt.

---

## 6. Đề xuất rút gọn tài liệu sau khi hoàn tất PHẦN 2 (chờ duyệt)

- Tạo **`AGENTS.md`** duy nhất ở root (**mục tiêu < 2 KB**), chỉ chứa đúng **~10–12 nguyên tắc loại C không thể quy giản** (ưu tiên sản phẩm, ranh giới trung thực nguồn/kiểm chứng, lựa chọn nguồn British Council / Oxford American / Supabase Free, quy trình sửa lỗi truy nguyên nhân gốc).
- **Xóa `docs/NEXT-SESSION.md`** (`51.556` bytes) sau khi mọi claim B đã được thi hành tự động và claim C đã chuyển vào `AGENTS.md`.
- **Thu gọn `README.md`** (`29.862` bytes → ~`2–3 KB`): chỉ giữ giới thiệu ứng dụng, lệnh chạy/build/test/lint chuẩn và liên kết tới `public/data/SOURCES.md` + `docs/services-setup.md`.
- **Thu gọn `public/data/SOURCES.md`** (`32.293` bytes → ~`3–4 KB`): chỉ giữ thông báo bản quyền/giấy phép bắt buộc (GPL, CC BY-SA, CC BY, OUP) và trỏ tới `*-provenance.json`.
- **Xóa hoặc gom lưu trữ 19 báo cáo lịch sử `docs/*-2026-*.md`** (`235.889` bytes) và thu gọn 4 file `data/*/README.md` (`14.136` bytes → bỏ toàn bộ phần trùng code/test, chỉ giữ chính sách biên tập ngắn loại C nếu cần).
