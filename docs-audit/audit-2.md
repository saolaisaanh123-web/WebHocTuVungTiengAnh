# Audit Kỹ Thuật, SRS & Sư Phạm Lần 2 — Jeongyeon

- **Ngày kiểm định:** 2026-12-20
- **Commit nền (`HEAD`):** `00c068a` (`origin/main`, GitHub Actions deploy [`50503859518`](https://github.com/saolaisaanh123-web/WebHocTuVungTiengAnh/actions/runs/50503859518) — `build: success`, `deploy: success`)
- **Phạm vi:** Chỉ đọc, đo đạc, chạy mô phỏng offline (`scripts/simulate-srs.ts`); **chưa sửa code ứng dụng hay `public/data/vocabulary.txt`**.
- **Baseline đã xác minh:** `npm run build` PASS (7,29s); `npm test -- --maxWorkers=2` PASS (93 file / 726 test); `npm audit` = **0 lỗ hổng**.

---

## 1. Bảng tóm tắt phát hiện & xếp hạng ưu tiên

| ID | Mục | Mức độ | Công sức | Tác động | Độ chắc chắn bằng chứng |
|---|---|---:|---:|---|---|
| **B-01** | 3 consumer đọc `word.topics` thô bỏ qua `normalizeTopic` (`daily life` vs `daily-life`) | **P1** | S | Trung bình (lệch lọc chủ đề & hiển thị) | **Cao** (file:dòng trực tiếp) |
| **E-01** | `grade()` dùng `toLocaleLowerCase()` không cố định locale & không chuẩn hóa `’‘` khi `case_sensitive=true`, dấu gạch nối `–/—`, zero-width | **P1** | S | Cao (chấm sai oan trên iOS / locale không phải en / từ ghép) | **Cao** (file:dòng + corpus thật) |
| **E-02** | Thiếu `spelling_variants` Anh–Anh/Anh–Mỹ cho các từ phổ biến (`colour`, `behaviour`, `analyse`, `organize`, `licence`, `programme`…) | **P1** | M | Cao (người học Việt gõ đúng chính tả Anh–Mỹ hoặc Anh–Anh nhưng bị báo mismatch) | **Cao** (quét 5.622 mục thật) |
| **C-01** | `public/sw.js` precache 14,93 MB raw / 2,72 MB gzip tuần tự 1-by-1 (gồm 1,52 MB `evidence.json` + 12 file `.woff` thừa), mất 14–57s + ~11s RTT trên 3G | **P1** | M | Cao (tỷ lệ cài offline thất bại/treo trên di động 3G/4G yếu) | **Cao** (đo trực tiếp trên `dist/`) |
| **A-01** | `SRS-2` (`dueNow > 40` đảo sang newest-due-first) làm tăng `MaxOverdue` gần gấp đôi (13d vs 5–7d) và tạo điểm gãy ở ngưỡng 40 | **P1** | S | Cao (thẻ quá hạn cũ bị đói khi học dồn / nghỉ 7 ngày) | **Vừa** (mô phỏng 90 ngày, chưa có log người dùng thật) |
| **F-01** | Chưa gọi `navigator.storage.persist()` & chưa có CSP header/meta trên `index.html` | **P1** | S | Cao (nguy cơ iOS Safari/Chrome xóa IndexedDB sau 7 ngày không mở) | **Cao** (grep toàn repo) |
| **C-02** | 237 kB dữ liệu hội thoại (`conversations.ts` + 3 JSON) vẫn rò vào main bundle `index.js` do import tĩnh ở `main.tsx` & `PracticeHubView.tsx` | **P2** | S | Trung bình (giảm ~25% main bundle raw) | **Cao** (Vite bundle analyzer) |
| **C-03** | `dist/data/` phát hành 10+ MB file `*-provenance.json` không dùng lúc runtime | **P2** | S | Thấp–Trung bình (gọn artifact deploy Pages) | **Cao** (`ls -lhS dist/data/`) |
| **C-04** | `src/main.tsx` vẫn 2.591 dòng với 42 `useState`, 15 `useEffect`, 0 `useCallback` | **P2** | L | Trung bình (rủi ro re-render toàn cây & khó bảo trì) | **Cao** (đo AST/regex) |
| **A-02** | `Result` đã log đủ `time/correct/elapsed`, nhưng thiếu `prevStep` / `scheduledDue` để hiệu chỉnh SRS/FSRS sau này | **P2** | S | Trung bình (mở đường đo retention thật & calibrate SRS) | **Cao** (`src/core.ts:104-127`) |
| **D-01** | 29 file test đọc & parse lại 8,8 MB `vocabulary.txt` độc lập; `cloze-performance.test.ts` tốn 19,5s | **P2** | S | Trung bình (tăng tốc CI & vòng lặp dev) | **Cao** (profile Vitest JSON) |
| **D-02** | Chưa cài `@vitest/coverage-v8` và Stryker nên chưa đo được branch coverage / mutation score tự động | **P2** | S | Trung bình (chưa định lượng điểm mù nhánh ở `core.ts`) | **Cao** (chạy thực tế báo thiếu gói) |
| **B-02** | Quy trình sửa `public/data/vocabulary.txt` đang bị kẹt bởi SHA-256 cố định; chưa có data changelog chuẩn | **P2** | M | Trung bình (khó gộp 12 nghĩa đa nghĩa IELTS & 7 tinh chỉnh) | **Cao** (`full-review.test.ts`, `usage-coverage.test.ts`) |
| **G-01** | `AGENTS.md` gọn (20 dòng), nhưng 19 báo cáo handoff xóa ở `804b911` không có tag/nhánh archive tường minh | **P3** | S | Thấp (dễ mất ngữ cảnh quyết định cũ nếu không biết SHA) | **Cao** (`git show --stat 804b911`) |

---

## 2. Phân tích chi tiết từng trục (A – G)

### A. SRS và Sư phạm (`src/core.ts`, `src/session-planning.ts`)

#### A.1 Máy trạng thái SRS đầy đủ
Trạng thái lịch ôn được lưu theo từng cặp `(wordId, skill)` trong `state.schedules["${wordId}:${skill}"] = { due, last, step, contentVersion }` (`src/core.ts:128-133, 870-915`).

```mermaid
stateDiagram-v2
    [*] --> New: "Chưa có schedule"
    New --> Step0: "Lượt đúng đầu (canAdvance) -> +1d"
    New --> Step0: "Sai hoặc có gợi ý (hint) -> +1d"
    Step0 --> Step1: "Đúng, không hint, first, dueForReview -> +3d"
    Step1 --> Step2: "canAdvance & dueForReview -> +7d"
    Step2 --> Step3: "canAdvance & dueForReview -> +14d"
    Step3 --> Step4_30: "canAdvance & dueForReview -> +30d"
    Step4_30 --> Step4_60: "skill in {1,3,4}, >=3 ngày sạch độc lập, planned>=30d & quiet>=30d -> +60d"
    Step4_60 --> Step4_90: "planned>=60d & quiet>=60d -> +90d"
    Step4_90 --> Step4_180: "planned>=90d & quiet>=90d -> +180d"

    Step0 --> Step0: "Sai -> lapseStep=0 (+1d)"
    Step1 --> Step0: "Sai -> lapseStep=0 (+1d)"
    Step2 --> Step0: "Sai -> lapseStep=0 (+1d)"
    Step3 --> Step1: "Sai (SRS-1) -> lapseStep=1 (+3d)"
    Step4_30 --> Step2: "Sai (SRS-1) -> lapseStep=2 (+7d)"
    Step4_60 --> Step2: "Sai (SRS-1) -> lapseStep=2 (+7d)"
    Step4_90 --> Step2: "Sai (SRS-1) -> lapseStep=2 (+7d)"
    Step4_180 --> Step2: "Sai (SRS-1) -> lapseStep=2 (+7d)"
```

- **Điều kiện lên bậc (`canAdvance`, `src/core.ts:883-893`):** `r.correct && !r.hint && r.first && dueForReview` (`!old || r.time >= old.due`). Nếu làm đúng sớm hơn `due`, lịch ôn **không đổi** (`src/core.ts:886`).
- **Trả lời đúng nhưng có `hint` (hoặc `first === false`):** giữ nguyên `step` hiện tại nhưng đặt `interval = 1` ngày (`src/core.ts:893, 905`).
- **Lapse (`!r.correct`, kể cả khi làm sớm):** `lapseStep = (old?.step ?? 0) >= 3 ? Math.max(1, (old?.step ?? 0) - 2) : 0`; khoảng cách mới là `[1, 3, 7, 14][lapseStep]` (`src/core.ts:887-905`).
- **Mốc dài hạn (`matureReviewInterval`, `src/core.ts:708-760`):** chỉ áp dụng cho kỹ năng khách quan `[1, 3, 4]`, `old?.step === 4`, có $\ge 3$ ngày độc lập sạch sau lần lỗi/hint gần nhất (`isDelayedEvidence` + `exposureGap >= 24h`), tiến dần `30d -> 60d -> 90d -> 180d`.

#### A.2 Đánh giá SRS-1 / SRS-2 / SRS-3 & các hằng số tự đặt
| Thành phần | Vị trí | Hằng số hiện tại | Đánh giá căn cứ |
|---|---|---|---|
| **SRS-1 (Soft mature lapse)** | `src/core.ts:887-905` | `step >= 3 -> step - 2` (`14d->3d`, `30–180d->7d`) | Hợp lý về sư phạm (tránh "ease hell" và giảm chi phí tái học cho thẻ mature). Hằng số `-2` là heuristic chưa hiệu chỉnh trên log thật, nhưng an toàn vì quên lần 2 liên tiếp sẽ tụt về `step 0 / +1d`. |
| **SRS-2 (Overflow sort flip)** | `src/session-planning.ts:86-93` | `dueNow.length > 40` -> đảo từ `a.due - b.due` sang `b.due - a.due` | **Có vấn đề.** Lưu ý làm rõ: SRS-2 **không** nạp từ mới chưa học khi `dueNow > 40` (từ mới đã bị chặn bởi `if (!remainingReviews && !remainingContinuing)` ở dòng 146), mà đảo thứ tự **thẻ ôn quá hạn** thành *mới quá hạn trước* (LIFO). Hệ quả: (1) thẻ quá hạn lâu bị đẩy xuống đáy và "đói" kéo dài nếu mỗi ngày có thẻ mới đến hạn; (2) tồn tại điểm gãy đột ngột tại `dueNow = 40` vs `41`. |
| **SRS-3 (Staged new word)** | `src/session-planning.ts:143-162` | `initialSkillsPerFreshWord = 2` | Tốt về tải nhận thức (giảm từ 6 xuống 2 kỹ năng/từ mới trong phiên đầu; 4 kỹ năng còn lại đi qua `pendingScheduledTasks`). |
| **Giới hạn phiên & từ mới** | `src/session-planning.ts:68-71, 138-142` | `sessionTaskLimit = 40`, `sessionBudgetMinutes = 20`, `allReviews.length > 20 ? 2 : state.daily` | Các ngưỡng `40`, `20 phút`, `> 20 -> 2` đều là heuristic tự đặt, chưa gắn với tỷ lệ tồn đọng thực tế (khi `dueNow = 25`, vẫn có thể nạp thêm 2 từ mới = +12 kỹ năng tương lai). |

#### A.3 Kết quả mô phỏng 90 ngày (`scripts/simulate-srs.ts`)
- **Cách chạy offline:** `node --experimental-strip-types scripts/simulate-srs.ts`
- **Mô hình giả lập:** Đường cong quên chuẩn FSRS $R(t, S) = 0.9^{t / S}$ (với $S$ là số ngày tại $R = 90\%$), PRNG cố định `seed = 20261220`, 90 ngày, 3 hồ sơ (`steady`: 1 phiên/ngày; `break-7d`: nghỉ ngày 31–37 rồi học lại; `binge-weekend`: 3 phiên/ngày vào Thứ 7 & Chủ nhật, nghỉ Thứ 2–Thứ 6). **Lưu ý:** tham số trí nhớ là giả định mô phỏng, *chưa hiệu chỉnh từ log người học thật*.

| Profile | Policy | Words | AvgRev/Day | PeakBacklog | EndBacklog | MaxOverdue(d) | Starved(>=14d) | PassRate | MeanR@D90 | Retained>=80% |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| steady | `current` | 74 | 29.5 | 53 | 18 | 2 | 0 | 92.1% | 92.9% | 429/436 |
| steady | `oldest-first` | 75 | 29.5 | 49 | 29 | 1 | 0 | 92.5% | 92.9% | 442/446 |
| steady | `backlog-capped` | 75 | 29.2 | 57 | 31 | 1 | 0 | 92.7% | 92.9% | 445/448 |
| steady | `fsrs-like` | 64 | 29.1 | 50 | 25 | 4 | 0 | 94.4% | 95.7% | 378/378 |
| break-7d | `current` | 71 | 29.7 | 131 | 28 | **13** | 0 | 92.4% | 93.2% | 416/420 |
| break-7d | `oldest-first` | 72 | 29.4 | 131 | 47 | 8 | 0 | 92.1% | 93.0% | 416/420 |
| break-7d | `backlog-capped` | 68 | 28.7 | **124** | 31 | **7** | 0 | 92.2% | 93.3% | 393/400 |
| break-7d | `fsrs-like` | 59 | 28.9 | 159 | 32 | 14 | 0 | 94.0% | 95.7% | 354/354 |
| binge-weekend | `current` | 60 | 82.6 | **182** | 52 | **13** | 0 | 88.7% | 92.4% | 333/355 (93.8%) |
| binge-weekend | `oldest-first` | 61 | 82.7 | 141 | 61 | 5 | 0 | 88.1% | 93.8% | 339/346 (98.0%) |
| binge-weekend | `backlog-capped` | 62 | 82.0 | **142** | 56 | **5** | 0 | **89.4%** | **94.1%** | **347/352 (98.6%)** |
| binge-weekend | `fsrs-like` | 57 | 81.0 | 178 | 29 | 13 | 0 | 87.9% | 93.4% | 305/322 (94.7%) |

- **Phát hiện [A-01]:**
  - **Vấn đề:** `SRS-2` (`current`) làm tăng `PeakBacklog` trên hồ sơ học dồn từ `142` lên `182` (+28%) và đẩy `MaxOverdue` từ `5–7 ngày` lên `13 ngày` ở cả `break-7d` lẫn `binge-weekend`.
  - **Bằng chứng:** `src/session-planning.ts:86-93` và bảng mô phỏng `scripts/simulate-srs.ts`.
  - **Vì sao là vấn đề:** Đảo thứ tự sang mới-quá-hạn-trước giúp tỷ lệ pass ngắn hạn nhỉnh hơn nhẹ ở phiên đầu, nhưng đẩy thẻ cũ quá hạn chìm sâu; khi quay lại học sau kỳ nghỉ hoặc học cuối tuần, người học tích tụ nợ cũ lâu hơn và giảm tỷ lệ thẻ giữ được $R \ge 80\%$ (93,8% vs 98,6% của `backlog-capped`).
  - **Giải pháp cụ thể:** Thay đổi `planScheduledStudy`: giữ `oldest-first` (hoặc trộn xen kẽ 70% gần hạn / 30% quá hạn lâu nhất thay vì lật cứng 100% ở ngưỡng 40), kết hợp hạ `freshLimit = 0` khi `dueNow > 25` và `min(freshLimit, 2)` khi `dueNow > 15`.
  - **Cách kiểm chứng sau sửa:** Chạy lại `scripts/simulate-srs.ts` + cập nhật unit test bảng hợp đồng ở `src/session-planning.test.ts` + E2E.
  - **Rủi ro khi sửa:** Cần cập nhật các test kỳ vọng hành vi `SRS-2` mới thêm ở commit `4ef919f`; không ảnh hưởng dữ liệu đã lưu trong IndexedDB.

#### A.4 Log lịch sử từng lần ôn
- **Hiện trạng (`src/core.ts:104-127`):** Hệ thống **ĐÃ ghi log cục bộ** mọi lượt ôn trong `state.history: Result[]` (lưu trong IndexedDB, không gửi ra ngoài trừ khi người dùng bật Supabase sync tự chọn), gồm: `time` (thời điểm), `correct` (kết quả), `elapsed` (thời gian trả lời ms), `gap`, `exposureGap`, `hint`, `first`, `independent`, `scheduled`, `skill`, `method`.
- **Phát hiện [A-02]:**
  - **Vấn đề:** `Result` chưa ghi `prevStep?: number` và `scheduledDue?: number` tại thời điểm ôn, khiến việc phân tích retention theo bậc SRS hoặc chuẩn bị tham số FSRS về sau phải replay toàn bộ lịch sử (và sai lệch nếu người dùng từng sửa/nhập backup).
  - **Bằng chứng:** `src/core.ts:104-127` và `src/core.ts:876-913`.
  - **Giải pháp cụ thể:** Bổ sung 2 trường tùy chọn additive trên `Result`: `prevStep?: number` (0..4) và `scheduledDue?: number` (ms), cập nhật `validateBackup` cho phép `undefined` để tương thích ngược 100% với bản sao lưu cũ.
  - **Cách kiểm chứng:** Unit test trong `src/core.test.ts` xác nhận backup cũ (không có 2 trường này) vẫn pass `validateBackup`, lượt mới ghi đủ 2 trường.
  - **Rủi ro:** Rất thấp (chỉ thêm trường optional, tăng ~35 byte/lượt ôn).

---

### B. Dữ liệu

#### B.1 Các điểm "vá lúc runtime" và consumer đọc dữ liệu thô
Toàn bộ 3 điểm vá runtime hiện tại:
1. `normalizeTopic` (`src/core.ts:416-419`): đổi `"daily life"` -> `"daily-life"`.
2. `formatDisplayIpa` (`src/core.ts:420-425`): bọc `/.../` và đổi `y` -> `j`.
3. `reviewedSpellingVariants` (`src/reviewed-spellings.ts:34-46`): bổ sung `okay`/`Okay` cho `OK`, `e-mail` cho `email`.

**Phát hiện [B-01] — 4 consumer đọc dữ liệu thô chưa qua hàm chuẩn hóa:**
- **Vấn đề & Bằng chứng:**
  1. `src/DictionaryEntry.tsx:602`: `{w.topics && <p className="dict-muted">Chủ đề: {w.topics}</p>}` — hiển thị chuỗi thô `"daily life"` thay vì `"daily-life"`.
  2. `src/LibraryView.tsx:278`: `{e.word.topics?.split(",")[0] || "Cá nhân"}` — nhãn chủ đề trên thẻ thư viện hiển thị `"daily life"`, lệch với bộ lọc `"daily-life"` ở `src/main.tsx:873`.
  3. `src/recommendations.ts:521`: `topic: firstTag(entry.word.topics)` — gán tag gợi ý bằng chuỗi thô `"daily life"`, làm phân mảnh nhóm gợi ý theo chủ đề.
  4. `src/verified-pronunciation.ts:58`: `if (!reviewed || word.ipa?.trim()) return undefined;` — kiểm tra `word.ipa?.trim()` thay vì `formatDisplayIpa(word.ipa)` (nếu dữ liệu bẩn là `"/"`, `formatDisplayIpa` trả `""` nhưng `verified-pronunciation` lại tưởng đã có IPA).
- **Vì sao là vấn đề:** "Vá lúc runtime" chỉ an toàn nếu 100% consumer đi qua đúng một hàm truy cập; bỏ sót khiến UI và thuật toán gợi ý thấy hai giá trị khác nhau cho cùng một chủ đề.
- **Giải pháp cụ thể:** Áp dụng `normalizeTopic` ở cả 3 chỗ (`DictionaryEntry.tsx:602`, `LibraryView.tsx:278`, `recommendations.ts:521`), dùng `formatDisplayIpa(word.ipa)` ở `verified-pronunciation.ts:58`, và thêm rule/test kiểm tra không còn `.topics` thô chưa chuẩn hóa.
- **Cách kiểm chứng:** Unit test cho `recommendations.ts` với entry có `topics: "daily life"` phải trả `topic: "daily-life"`; kiểm tra UI `DictionaryEntry` và `LibraryView`.
- **Rủi ro:** Rất thấp (chỉ thống nhất hiển thị/lọc).

#### B.2 Quy trình sửa dữ liệu gốc `public/data/vocabulary.txt` an toàn [B-02]
- **Vấn đề & Bằng chứng:** `src/full-review.test.ts` và `src/usage-coverage.test.ts` khóa cứng SHA-256 của prefix 8.916.954 byte (`bfedc903...`) và toàn file (`9794ed3133b2`) của `public/data/vocabulary.txt`. Vì vậy đợt trước không thể sửa 28 IPA sai hay hợp nhất `"daily life"` trong file gốc mà phải vá runtime (`7ee3c6c`).
- **Giải pháp đề xuất (quy trình chuẩn):**
  1. Tạo file nhật ký dữ liệu `data/vocabulary-changelog.jsonl` (mỗi dòng JSON ghi: `date`, `author`, `id`, `action`: `add|edit|deprecate`, `field`, `before`, `after`, `source`, `reason`).
  2. Viết script `scripts/apply-vocabulary-patch.mjs` đọc bản vá đã duyệt -> kiểm tra giữ ổn định ID (không đổi nghĩa trên ID cũ; nghĩa mới bắt buộc tạo ID mới) -> cập nhật `public/data/vocabulary.txt` -> chạy `scripts/build-vocabulary-manifest.mjs` -> cập nhật hash trong file provenance tương ứng (ghi nhận rõ commit & lý do).
  3. Chạy `npm run test:data` + `npm test` + kiểm tra `contentKey()` ảnh hưởng bao nhiêu lịch ôn (nếu sửa `ipa`/`topics`/`note`/`definition_en`, `contentKey` ở `src/core.ts:493-502` **không đổi**, nên **không xóa lịch ôn** của người học cũ; chỉ sửa `meaning_vi`/`example_en` mới reset schedule skill liên quan).
- **Rủi ro:** Sửa `meaning_vi` trên ID đang học sẽ làm `merge()` xóa `schedules` của skill đó (`src/core.ts:394-398`), do đó mọi bản vá `meaning_vi` phải báo rõ tác động trước khi gộp.

#### B.3 Kiểm tra `data/review-pending/*` — Checklist duyệt & tiêu chí merge
Hai file hiện có:
- `data/review-pending/ielts-polysemy-draft.json` (12 nghĩa đa nghĩa mới: `matter`, `bear`, `draw`, `charge`, `watch`, `issue`, `fair`).
- `data/review-pending/sample-refinements-draft.json` (7 đề xuất sửa trên ID cũ: `knee`, `sexuality`, `fasten`, `empty`, `weapon`, `technical`, `whip`).

**Checklist & tiêu chí bắt buộc trước khi merge:**
1. **Đối chiếu nguồn Oxford American:** Điền `ipa`, `level` (CEFR), `source`, `definition_source` từ Oxford American thật (hiện cả 12 mục ở `ielts-polysemy-draft.json` đều đang để trống `ipa: ""` và `level: ""` — **chưa đủ điều kiện merge**).
2. **Kiểm tra `topics` hợp lệ:** Trong `ielts-polysemy-draft.json` dòng 66 & 83 đang dùng `"topics": "Học thuật"` (tiếng Việt) lẫn với `"daily-life"`, `"society"`, `"economy"` (tiếng Anh) — cần thống nhất danh sách `topics` chuẩn trong `src/vocabulary-schema.test.ts` trước khi gộp.
3. **Kiểm tra `cloze()` & `canPractice()`:** `example_en` của cả 12 mục phải chứa đúng dạng trong `accepted_answers` (ví dụ `matter-verb-important-01` dòng 35 dùng `"matters"` nhưng `accepted_answers` dòng 37 chỉ ghi `"matter"` -> `cloze()` sẽ **không ẩn được từ** trong câu và `canPractice(w, 4)` trả `false`! Tương tự: `bears`, `charged`, `issued`!).
4. **Phân tách ảnh hưởng `contentKey` cho `sample-refinements-draft.json`:**
   - 2 mục an toàn không đổi `contentKey`: `knee` (`definition_en`), `whip` (`note`).
   - 5 mục **đổi `contentKey`** (sẽ reset schedule skill tương ứng ở người học cũ khi `merge()`): `sexuality`, `fasten`, `weapon`, `technical` (`meaning_vi`), `empty` (`example_vi`, chỉ đổi skill 4). Cần chủ dự án xác nhận có chấp nhận reset schedule 5 mục này hay giữ nguyên bản cũ.

---

### C. Kiến trúc và Hiệu năng

#### C.1 Phân tích `src/main.tsx` còn lại [C-04]
- **Bằng chứng đo đạc:** `src/main.tsx` dài **2.591 dòng**, chứa **42 `useState`**, **15 `useEffect`**, **21 `useMemo`**, **0 `useCallback`**, **11 `useRef`**, **40 hàm/handler** (`10 function` + `30 const =>`).
- **Vì sao là vấn đề:** Toàn bộ state phiên học (`session`, `answer`, `hint`, `revealed`, `pendingAssessment`, `studyFeedback`), state điều hướng (`tab`, `detail`, `editor`, `settings`, `backup`), state đồng bộ/offline đều nằm chung trong 1 root component `App`. Mọi lần gõ 1 ký tự vào ô `answer` kích hoạt re-render toàn bộ `App`, tạo mới toàn bộ callback prop (vì `0 useCallback`) và truyền xuống `TodayView`, `LibraryView`, `ProgressView`, `AppModals`.
- **Khối nên tách (theo mức lợi ích / rủi ro):**
  1. `StudySessionView` + hook `useStudySession` (tách riêng state `answer/hint/revealed/pendingAssessment` để việc gõ phím không re-render toàn bộ `App`).
  2. `useAppPersistence` (gom `read/save/commit/subscribeStorage`, sync binding, backup state).
  3. `useAudioPlayback` (gom `voice`, `rate`, `speechSynthesis`, audio check).
- **Cách kiểm chứng:** React DevTools Profiler hoặc test đếm số lần render của `LibraryView`/`ProgressView` khi gõ vào ô đáp án phiên học; chạy đủ 192 E2E.
- **Rủi ro:** Cao nếu tách ồ ạt; phải tách từng khối nhỏ 1 commit/khối.

#### C.2 `usage-data.ts` (5,02 MB JS) & chi phí precache Service Worker trên 3G [C-01]
- **Bằng chứng đo thực tế:**
  - `dist/assets/usage-data-lFMo7fSP.js`: **5.020,2 kB raw / 1.305,2 kB gzip** (trong đó riêng `data/usage-contexts/evidence.json` chiếm **1.517,4 kB** raw — kiểm tra `src/usage.ts:112-184` cho thấy runtime dùng `evidence.json` để tra `sourceId -> receiptId`, chủ yếu là metadata đối chiếu nguồn!).
  - **Thời gian parse/eval đo tại Node 22 (median 5 lần chạy):**
    - V8 compile + eval chunk JS `usage-data-*.js` (4,86 MB): **43,6 ms** (các lần chạy: `26.5, 32.3, 43.6, 46.5, 134.6 ms` — lần lạnh đầu tiên 134,6 ms; trên điện thoại Android tầm trung ước tính gấp 3–5×, khoảng **130–220 ms** main-thread block).
    - `JSON.parse()` 30 file JSON nguồn (5,47 MB): **29,1 ms** (nhanh hơn ~33%, ổn định `26.4–32.5 ms`).
  - **Tổng kích thước precache khi cài SW lần đầu (`public/sw.js` `prepare()`):**
    - **36 file = 14,93 MB raw / 2,72 MB gzip** (`data/vocabulary.txt` 827,3 kB gzip + `usage-data-*.js` 1.305,2 kB gzip + `index-*.js` 252,6 kB gzip + 24 file font `.woff` & `.woff2`).
    - **Lãng phí rõ rệt:** `public/sw.js:51-58` tải **cả 12 file `.woff` (~133 kB) lẫn 12 file `.woff2` (~187 kB)** dù mọi trình duyệt hỗ trợ Service Worker đều hỗ trợ `.woff2`.
    - **Thời gian tải precache ước tính trên 3G (chỉ riêng truyền tải gzip + RTT tuần tự):**
      - Fast 3G (1,6 Mbps): **14,3 giây** truyền tải + ~3–5s RTT.
      - Regular 3G (750 kbps): **30,5 giây** truyền tải + **~10,8 giây RTT** (do `storeShell` ở `public/sw.js:121-131` `await publicFetch(url)` **tuần tự từng file một** trong vòng `while`!).
      - Slow 3G (400 kbps): **57,1 giây** truyền tải + ~15s RTT.
    - *Lưu ý:* Đây là ước tính tính từ payload gzip thật của `dist/`; chưa chạy throttle CDP Chromium thực tế ("chưa kiểm chứng trên thiết bị 3G thật").
- **Giải pháp cụ thể:**
  1. Tách `data/usage/*.json` và `data/usage-contexts/range-*.json` thành JSON tĩnh (hoặc fetch theo nhóm chữ cái / chỉ mục khi mở chi tiết từ hoặc luyện ngữ cảnh), lưu vào Cache API / IndexedDB thay vì gộp 1 chunk JS 5 MB.
  2. Tách `evidence.json` (1,52 MB) khỏi luồng nạp mặc định — chỉ nạp khi người dùng bấm xem bằng chứng/nguồn gốc câu ví dụ.
  3. Trong `public/sw.js`: bỏ precache `.woff` (chỉ giữ `.woff2`), và song song hóa `storeShell` theo lô (concurrency = 4–6) thay vì tải tuần tự 36 file.
  4. Di chuyển 10+ MB `public/data/*-provenance.json` [C-03] sang thư mục `data/provenance/` (không copy vào `dist/data/`) nếu runtime không fetch (đã xác minh `rg` chỉ thấy `vocabulary.txt` và `vocabulary-version.json` được fetch lúc runtime).

#### C.3 Service Worker (`public/sw.js`, `src/offline.ts`)
- **Điểm đã làm rất tốt:**
  - Namespace cache theo scope + version (`jeongyeon-offline:<scope>:v3`, `public/sw.js:3-5`).
  - Xác thực SHA-256 + byte length + `entryCount` trước khi ghi nguyên tử (`cacheCorpus`, `public/sw.js:83-97, 161-178`).
  - Không `skipWaiting()` đột ngột giữa phiên học (`public/sw.js:258-261`): chờ đóng các tab cũ và thông báo `update-waiting` qua `src/offline.ts:70-78`.
  - Chỉ dọn asset cũ khi không còn cửa sổ app khác đang dùng (`public/sw.js:139-159, 276-307`).
- **Điểm cần cải thiện:**
  1. Vòng tải tuần tự 1-by-1 trong `storeShell` (`public/sw.js:121-131`) làm chậm cài đặt SW trên mạng di động.
  2. `cssAssets` (`public/sw.js:51-58`) bắt cả `.woff` lẫn `.woff2`.
  3. Chưa có nút "Cập nhật ngay (khi không trong phiên học)" — hiện người dùng phải tự đóng tất cả tab rồi mở lại (`src/offline.ts:76`), trên PWA cài màn hình chính di động thao tác "đóng hẳn app" kém trực quan.

#### C.4 Bundle Analyzer — Top 10 module nặng nhất
Đo trực tiếp qua Vite Production Build API (`renderedLength` trước nén):

**Top 10 module nặng nhất toàn bộ build:**
1. `data/usage-contexts/evidence.json` — **1.517,4 kB** (`assets/usage-data-*.js`)
2. `node_modules/react-dom/cjs/react-dom-client.production.js` — **629,5 kB** (`assets/index-*.js`)
3. `data/usage-contexts/range-6.json` — **445,9 kB** (`assets/usage-data-*.js`)
4. `data/usage-contexts/range-2.json` — **443,7 kB** (`assets/usage-data-*.js`)
5. `data/usage-contexts/range-5.json` — **437,7 kB** (`assets/usage-data-*.js`)
6. `data/usage-contexts/range-3.json` — **437,2 kB** (`assets/usage-data-*.js`)
7. `data/usage-contexts/range-1.json` — **434,9 kB** (`assets/usage-data-*.js`)
8. `data/usage-contexts/range-4.json` — **425,8 kB** (`assets/usage-data-*.js`)
9. `data/usage/group-s.json` — **166,8 kB** (`assets/usage-data-*.js`)
10. `data/usage/group-t.json` — **154,8 kB** (`assets/usage-data-*.js`)

**Top 10 module nặng nhất trong main chunk (`assets/index-*.js` — 886,53 kB raw / 258,66 kB gzip):**
1. `node_modules/react-dom/cjs/react-dom-client.production.js` — **629,5 kB**
2. `src/main.tsx` — **80,1 kB**
3. `data/pronunciation/verified-us.json` — **77,1 kB**
4. `data/conversations/listening-b.json` — **69,3 kB** ← *[C-02] rò từ import tĩnh!*
5. `data/conversations/listening-a.json` — **65,2 kB** ← *[C-02] rò từ import tĩnh!*
6. `data/conversations/listening-common-senses.json` — **52,9 kB** ← *[C-02] rò từ import tĩnh!*
7. `src/conversations.ts` — **49,6 kB** ← *[C-02] rò từ import tĩnh!*
8. `src/DictionaryEntry.tsx` — **33,8 kB**
9. `src/sync.ts` — **27,4 kB**
10. `src/writing.ts` — **26,6 kB**

- **Phát hiện [C-02]:** Dù `ConversationPractice.tsx` đã được lazy-load, `src/main.tsx:117` và `src/PracticeHubView.tsx:10` vẫn `import { dialogues, listeningDialogues } from "./conversations"` tĩnh, kéo theo **237,0 kB** dữ liệu hội thoại vào main chunk ngay khi mở trang chủ! Tách metadata đếm số bài hội thoại (hoặc dynamic import `conversations`) sẽ giảm ngay ~200+ kB khỏi main bundle.

---

### D. Chất lượng Test

#### D.1 Mẫu ngẫu nhiên 30 test (`seed = 20261220` trên 726 unit test)
Phân loại 30 test lấy mẫu ngẫu nhiên có seed từ kết quả JSON Vitest:
- **Kiểm tra hành vi / hợp đồng miền (Behavior-focused): 28 / 30 (93,3%)** — bao gồm: `recommendations.test.ts` (#1, #24), `deep-usage.test.ts` (#2), `usage-coverage.test.ts` (#3), `offline-worker.test.ts` (#4, #16, #30), `writing.test.ts` (#5, #6, #11, #17, #21, #26, #29), `recommendation-frequency.test.ts` (#7), `meaning-practice.test.ts` (#8), `sync.test.ts` (#9), `usage-search.test.ts` (#12), `assessment.test.ts` (#13, #14, #15, #20, #25, #27), `conversations.test.ts` (#18), `vocabulary-schema.test.ts` (#19), `practice-data.test.ts` (#22, #23), `retention-intervals.test.ts` (#28).
- **Khóa chặt chi tiết cài đặt / nhạy cảm khi refactor (Implementation-coupled): 2 / 30 (6,7%)**:
  - #10 (`src/cloze-performance.test.ts`): chia cứng `slice 2/4` của toàn bộ 5.622 bản ghi để so khớp đầu ra với oracle cũ (cồng kềnh, chạy chậm 19,5s).
  - #6 (`src/writing.test.ts`): khóa tập URL tham chiếu của `writing.ts` khớp đúng bộ JSON hiện tại (hữu ích cho tính trung thực nguồn, nhưng sẽ vỡ nếu chuyển vị trí lưu nguồn mà không cập nhật test).
- **Nhận xét:** Chất lượng thiết kế test của dự án **rất cao** — đa số test mô tả đúng bất biến sư phạm/dữ liệu thay vì mock nội bộ.

#### D.2 Độ phủ nhánh (Branch Coverage) & Mutation Testing [D-02]
- **Kết quả kiểm tra:**
  - Chạy `npx vitest run ... --coverage` báo thiếu gói `@vitest/coverage-v8` (`MISSING DEPENDENCY Cannot find dependency '@vitest/coverage-v8'`).
  - Thử `NODE_V8_COVERAGE` trực tiếp với Vitest không map được source TypeScript vì Vite transform trong bộ nhớ (`0/0` range khớp URL gốc).
  - Stryker (`@stryker-mutator/core`) cũng chưa được cài trong `devDependencies`.
- **Trạng thái:** **Chưa kiểm chứng** độ phủ nhánh định lượng và mutation score của `core.ts`, `session-planning.ts`, `assessment.ts`.
- **Đề xuất:** Nếu bạn duyệt, ở Giai đoạn 2 có thể thêm `@vitest/coverage-v8` vào `devDependencies` (chỉ dev, không ảnh hưởng runtime bundle) để đo branch coverage chính xác và đặt ngưỡng tối thiểu >= 85% cho 3 module cốt lõi.

#### D.3 Test chậm nhất & trùng lặp [D-01]
Top 7 file unit test chậm nhất (đo trên `vitest --maxWorkers=2`):
1. `src/cloze-performance.test.ts`: **19.452 ms** (7 test) — chạy `cloze()` trên toàn bộ 5.622 mục ở cả 4 slice.
2. `src/conversations.test.ts`: **9.608 ms** (18 test) — parse `vocabulary.txt` **2 lần** trong cùng file (`dòng 26` và `dòng 466`)!
3. `src/sync.test.ts`: **6.955 ms** (31 test) — parse `vocabulary.txt` 2 lần (`dòng 322`, `358`).
4. `src/core.test.ts`: **5.234 ms** (18 test).
5. `src/full-review.test.ts`: **5.146 ms** (11 test).
6. `src/usage-context-guide.test.ts`: **4.284 ms** (5 test).
7. `src/usage-coverage.test.ts`: **3.560 ms** (6 test).

- **Nguyên nhân gốc:** Có tới **29 chỗ** trong `src/*.test.ts` tự gọi `parse(readFileSync("public/data/vocabulary.txt", "utf8"))` lặp đi lặp lại (8,8 MB × 29 lần!).
- **Giải pháp:** Dùng 1 module helper cache bộ nhớ `src/test-helpers/corpus.ts` (đọc & parse 1 lần mỗi worker) và gộp 4 slice oracle của `cloze-performance.test.ts` thành 1 lần quét duy nhất trong cùng worker (ước tính giảm thời gian `npm test` đi 35–50%, không bỏ test nào).

---

### E. Chấm chính tả và Nhập liệu (`src/assessment.ts`, `src/core.ts`, `src/study-input.ts`)

Quét toàn bộ 5.622 mục trong `public/data/vocabulary.txt` kết hợp kiểm tra mã nguồn `src/core.ts:412-441` và `src/assessment.ts:190-325`:

| Trường hợp | Hiện trạng (`file:dòng`) | Kết quả & Ca lỗi cụ thể |
|---|---|---|
| **Dấu nháy thẳng/cong (`'`, `’`, `‘`)** | `normalize()` (`src/core.ts:414-415`) đổi `[’‘]` -> `'`. Nhưng `canonicalText()` (`src/core.ts:412-413`) **KHÔNG** đổi. | **Lỗi [E-01]:** (a) Nếu từ `case_sensitive=true` có dấu nháy (hiện 0/29 trong corpus, nhưng có thể xuất hiện ở từ người dùng tự thêm như `New Year’s Day`) -> chấm sai oan trên iOS Smart Punctuation. (b) Ký tự nháy modifier `ʼ` (`\u02BC`) hoặc backtick `` ` `` chưa được xử lý. |
| **Khoảng trắng thừa & ký tự ẩn** | `canonicalText()` gọi `.trim().replace(/\s+/g, " ")`. | Xử lý tốt khoảng trắng thường/NBSP, nhưng **chưa loại ký tự zero-width** (`\u200B`, `\u200C`, `\uFEFF`) thường lẫn khi dán từ từ điển web/điện thoại. |
| **Hoa/thường (`toLocaleLowerCase`)** | `src/core.ts:415` và `src/assessment.ts:294, 303` dùng `.toLocaleLowerCase()` **không truyền locale**. | **Lỗi [E-01]:** Trên máy cài locale Thổ Nhĩ Kỳ (`tr-TR`) hoặc Azerbaijan (`az`), `"I".toLocaleLowerCase()` -> `"ı"` (không khớp `"i"`). Nên dùng `.toLowerCase()` hoặc `.toLocaleLowerCase("en-US")`. |
| **Dấu gạch nối (`-`, `–`, `—`, `‑`)** | Không chuẩn hóa trong `canonicalText`/`normalize`. | Corpus có **26 từ có dấu gạch nối** (`e-mail`, `well-known`, `up-to-date`…). Gõ en-dash `–` hoặc non-breaking hyphen `‑` trên mobile bị chấm sai. |
| **Ký tự ghép tổ hợp (Unicode NFD/NFC)** | `canonicalText()` gọi `.normalize("NFC")` (`2f565c4`). | **Tốt** (`résumé` NFD và NFC chấm giống nhau). Tuy nhiên `exposeWrittenForms` (`src/core.ts:536`) dùng `NFKC`, còn `canonicalText` dùng `NFC` — nên thống nhất hoặc ghi rõ lý do. |
| **Biến thể chính tả Anh–Anh / Anh–Mỹ** | `answerForms()` đọc `spelling_variants` (chỉ có **16 mục**) & `preferred_us_spelling` (**63 mục**). | **Lỗi [E-02]:** Quét thực tế `vocabulary.txt` cho thấy `colour`, `behaviour`, `analyse`, `organize`, `defence`, `licence`, `programme`, `program`, `license` đều có `spelling_variants = []`! Người học gõ `color` cho mục `colour` (hoặc `organise` cho `organize`, `behavior` cho `behaviour`, `analyze` cho `analyse`) bị báo **mismatch**! |
| **IME tiếng Việt (Telex/VNI)** | `src/study-input.ts:44` kiểm `isImeKeyboardEvent(event)` trước khi nhận phím `Enter`. | **Tốt ở desktop Chromium** (đã có E2E `e2e/ime-input.spec.ts`), nhưng **chưa kiểm chứng trên UniKey Windows thật & iOS Safari thật** (đúng như ghi chú trung thực ở `AGENTS.md`). |

- **Test đề xuất cho [E-01]:**
  - `grade("New Year’s Day", { word: "New Year's Day", case_sensitive: "true" }) === true`
  - `grade("well\u2013known", { word: "well-known" }) === true`
  - `grade("apple\u200B", { word: "apple" }) === true`
  - Kiểm tra `normalize("IELTS")` không phụ thuộc locale hệ thống.

---

### F. Bảo mật, Quyền riêng tư & Độ bền dữ liệu người dùng

- **Export / Import / Backup tiến độ:** **ĐÃ CÓ ĐẦY ĐỦ.**
  - Export JSON (`jeongyeon-backup.json`) tại `src/AppModals.tsx:441-442` (`downloadFile`).
  - Import & Merge an toàn (giữ lịch sử 2 bên, validate toàn bộ schema bằng `validateBackup` tại `src/core.ts:936-1152`, merge lịch bằng `mergeBackupSchedules` tại `src/AppModals.tsx:526-575`).
  - Có tùy chọn đồng bộ Supabase Free (`src/sync.ts`) với RLS + RPC `cas_learning_snapshot` (khóa bởi `scripts/check-repo-invariants.mjs:174-195`).
- **Dữ liệu có rời máy không?**
  - **Không** ở chế độ mặc định. Quét toàn bộ `fetch|sendBeacon|WebSocket|XMLHttpRequest` chỉ thấy:
    1. `public/sw.js` & `src/startup-assets.ts` & `src/main.tsx:1062`: chỉ fetch tài nguyên tĩnh same-origin (`vocabulary.txt`, `vocabulary-version.json`, `assets/*`).
    2. `src/sync.ts:273`: chỉ gọi URL Supabase do chính người dùng cấu hình và bật.
  - Không có analytics, không có Google Fonts từ xa, không có API AI trả phí (đã khóa trong `scripts/check-repo-invariants.mjs:114-140`).
- **Mất dữ liệu khi xóa cache / đổi thiết bị [F-01]:**
  - Dữ liệu nằm trong IndexedDB (`lexi-learning` v2, `src/storage.ts:369`), độc lập với Cache API của SW (nên cập nhật SW không xóa tiến độ).
  - **Điểm yếu:** Nếu người dùng xóa dữ liệu site hoặc trình duyệt tự dọn storage do thiếu bộ nhớ (đặc biệt **Safari/iOS WebKit xóa IndexedDB sau 7 ngày không tương tác** nếu không cài ra Home Screen / không được cấp persistent storage), dữ liệu sẽ mất nếu chưa export JSON hoặc bật Supabase sync. Hiện repo **chưa gọi `navigator.storage.persist()`** và chưa có nhắc sao lưu định kỳ (ví dụ sau mỗi N phiên học nếu chưa bật sync).
- **CSP, Dependencies & `dev-loopback-only` [F-01]:**
  - `npm audit`: **0 lỗ hổng** (Critical/High/Moderate/Low = 0).
  - `dev-loopback-only`: Đã kiểm chứng hoạt động tại `scripts/check-repo-invariants.mjs:262-271` và `package.json:6,12`.
  - **Thiếu CSP (`Content-Security-Policy`):** `index.html` chưa có `<meta http-equiv="Content-Security-Policy">` và đang dùng inline `<script>` (dòng 46–57) + inline `onclick="location.reload()"` (dòng 27), làm tăng bề mặt rủi ro nếu phát sinh XSS sau này. (Chuyển sang script ngoài hoặc hash CSP sẽ cho phép bật CSP chặt `default-src 'self'; object-src 'none'; base-uri 'self'`).

---

### G. Quy trình và Tài liệu

#### G.1 Đánh giá từng quy tắc trong `AGENTS.md` (20 dòng, 2.540 byte)
| Quy tắc trong `AGENTS.md` | Có thể tự động hóa không? | Đánh giá |
|---|---|---|
| Không thêm khóa nhập môn, XP, streak giả, login bắt buộc (`dòng 6`) | **Không** (phán đoán sản phẩm — loại C) | **Giữ** |
| Giữ bản sắc local-first, offline, miễn phí (`dòng 7`) | Một phần đã tự động hóa (`no-paid-ai-api`, `no-google-fonts`, `dependency-budget`), phần đánh đổi sản phẩm là loại C | **Giữ ngắn gọn** |
| Hồ sơ mới ưu tiên Anh–Mỹ, không ghi đè hồ sơ cũ (`dòng 8`) | **Có thể tự động hóa 100%** (đã/nên khóa bằng unit test `empty().voice === "en-US"` + migration test giữ nguyên `voice` cũ) | Có thể chuyển sang test rồi bỏ dòng này |
| Giữ ổn định ID khi sửa cùng nghĩa; tạo ID mới cho nghĩa mới (`dòng 9`) | Một phần có thể lint qua `data/vocabulary-changelog.jsonl` (mục B-02), nhưng phán đoán "cùng nghĩa vs nghĩa mới" là loại C | **Giữ** |
| Nguồn British Council / Oxford American; không vượt 403 Cambridge (`dòng 12–13`) | Kiểm tra URL Cambridge đã tự động hóa (`no-blocked-cambridge`), nhưng nguyên tắc trích nguồn/không bịa là loại C | **Giữ** |
| Trung thực về giới hạn kiểm chứng (`dòng 14`) | **Không** (chuẩn giao tiếp/trung thực — loại C) | **Giữ** |
| Quy trình sửa lỗi 7 bước bắt buộc (`dòng 16–19`) | **Không** (quy trình tư duy/báo cáo của agent — loại C) | **Giữ** |

#### G.2 Kiểm tra việc xóa 19 báo cáo handoff ở commit `804b911` [G-01]
- Commit `804b911` xóa 19 file `docs/*-2026-10-*.md` / `docs/*-2026-11-*.md` (1.570 dòng).
- **Thông tin vẫn còn trong git history** (`git show 804b911^:<path>`), KHÔNG bị mất vĩnh viễn, và các bất biến kỹ thuật đã được chuyển thành test.
- **Tuy nhiên**, theo nguyên tắc *"Không xóa tài liệu lịch sử; nếu cần dọn thì chuyển vào tag/nhánh archive"*: hiện chưa có git tag hay nhánh `archive/handoff-reports-2026` trỏ tới `804b911^`, nên người mới tiếp quản repo sẽ khó tìm lại lý do lịch sử (ví dụ quyết định thiết kế bằng chứng độc lập 24h/7 ngày trong `docs/learning-integrity-2026-10-25.md` hay so sánh đối thủ ở `docs/forumflashstudy-comparison-2026-10-21.md`).
- **Đề xuất:** Tạo tag nhẹ hoặc nhánh archive `archive/docs-2026-11` trỏ tại `804b911~1` (không làm phình cây thư mục hiện tại nhưng dễ tra cứu vĩnh viễn).

---

## 3. Những điều tôi KHÔNG chắc / cần bạn xác nhận

1. **Dữ liệu log người học thật:** Toàn bộ mô phỏng ở Mục A.3 chạy trên đường cong quên tổng hợp $R(t, S) = 0.9^{t/S}$. Bạn đã có file `jeongyeon-backup.json` thật nào (của chính bạn hoặc người thử nghiệm) để hiệu chỉnh mô phỏng sát thực tế hơn chưa?
2. **Thái độ với 5 mục sửa `meaning_vi` / `example_vi` trong `sample-refinements-draft.json`:** Sửa các trường này trên ID cũ sẽ làm đổi `contentKey()` và reset lịch ôn của riêng 5 từ đó ở người học cũ. Bạn muốn (a) chấp nhận reset 5 từ này khi vá, hay (b) chỉ vá 2 mục không đổi `contentKey` (`knee`, `whip`)?
3. **Thay đổi `public/data/vocabulary.txt` & SHA-256 provenance:** Bạn có đồng ý mở quy trình patch có `data/vocabulary-changelog.jsonl` và cập nhật hash ở `full-review.test.ts` / `usage-coverage.test.ts` (để sửa tận gốc 28 IPA, `"daily life"`, và bổ sung `spelling_variants` Anh–Anh/Anh–Mỹ như `colour`/`color`), hay muốn tiếp tục giữ bất biến file gốc và xử lý bằng bảng ánh xạ runtime?
4. **Cài thêm `@vitest/coverage-v8` (devDependency):** Bạn có duyệt thêm `@vitest/coverage-v8` vào `devDependencies` (không ảnh hưởng bundle production) để đo branch coverage tự động cho `core.ts`, `session-planning.ts`, `assessment.ts` không? (Lưu ý: Stryker mutation testing khá nặng trên repo có 5.622 mục dữ liệu — nên chỉ chạy cục bộ khi cần hoặc bỏ qua nếu không cần thiết).
5. **Thử nghiệm trên thiết bị thật:** Chưa kiểm chứng thời gian cài SW trên 3G thật, Safari/iPhone thật (7-day ITP eviction), và UniKey Windows thật.

---

## 4. Những thứ đang tốt, ĐỪNG ĐỤNG VÀO

1. **Cơ chế bảo vệ bằng chứng học tập độc lập (`src/evidence.ts`, `src/exposure-events.ts`):** Tách bạch giữa lịch ôn và bằng chứng độc lập ($\ge 24\text{h}$ yên tĩnh, $\ge 3$ ngày sạch, khoảng trống $\ge 7$ ngày, lọc nhiễu tự đánh giá và audio chưa phát). Thiết kế rất chặt và trung thực.
2. **Kiến trúc offline nguyên tử (`public/sw.js` `cacheCorpus`, `verifyCorpus`):** Kiểm tra SHA-256 + độ dài byte + số mục trước khi ghi 1 bước nguyên tử, không `skipWaiting()` cắt ngang phiên học, giữ cache cũ nếu tải lỗi.
3. **Độ bền & hợp nhất bản sao lưu (`src/core.ts` `validateBackup`, `src/storage.ts` IndexedDB v2, `src/AppModals.tsx` merge):** Chặn prototype pollution, validate chặt từng trường, merge không làm mất lịch sử 2 thiết bị.
4. **Cổng bất biến tự động (`scripts/check-repo-invariants.mjs`):** 11 nhóm rule rõ ràng, chạy nhanh, bảo vệ ranh giới module, quyền riêng tư (không Google Fonts ngoài, không paid AI API), RLS Supabase, `dev-loopback-only`.
5. **Thiết kế test hướng hành vi (~93% trên mẫu 30 test):** Bộ 726 unit test + 60 data test + 192 E2E test kiểm soát hồi quy rất vững.
6. **SRS-1 (hạ mềm thẻ mature) & SRS-3 (2 kỹ năng đầu/từ mới):** Đã có cơ sở sư phạm tốt và không gây tác dụng phụ tiêu cực trong mô phỏng 90 ngày.

---

## 5. Kế hoạch sửa chia 3 đợt (chờ duyệt trước khi thực hiện)

### Đợt 1 — Tuần 1 (Quick wins tác động cao, rủi ro thấp)
Thứ tự commit:
1. `fix(data): normalize topics across DictionaryEntry, LibraryView, recommendations, and verified-pronunciation` (**[B-01]**)
2. `fix(grading): fix locale-safe lowercase, case-sensitive curly apostrophes, hyphens, and zero-width chars` (**[E-01]**)
3. `fix(srs): replace SRS-2 cliff flip with starvation-safe backlog ordering and dynamic fresh-word cap` (**[A-01]**)
4. `feat(durability): request navigator.storage.persist() and add non-intrusive backup reminder` (**[F-01]**)
5. `chore(archive): create archive tag for pre-804b911 historical handoff docs` (**[G-01]**)

### Đợt 2 — Tuần 2–3 (Hiệu năng tải/SW, dữ liệu & tốc độ test)
Thứ tự commit:
1. `perf(bundle): decouple static conversations import from main.tsx and PracticeHubView.tsx (-237 kB main chunk)` (**[C-02]**)
2. `perf(sw): drop redundant .woff precaching and parallelize storeShell fetches (concurrency=4)` (**[C-01 phần 1]**)
3. `perf(data): split usage-contexts/evidence.json out of default usage-data chunk (-1.5 MB precache)` (**[C-01 phần 2]**)
4. `chore(build): move non-runtime *-provenance.json out of public/data/ (-10 MB deploy artifact)` (**[C-03]**)
5. `perf(test): share parsed vocabulary.txt corpus across unit tests and unify cloze-performance scan` (**[D-01]**)
6. `feat(srs): record optional prevStep and scheduledDue on Result for future calibration` (**[A-02]**)
7. `feat(grading): add reviewed UK/US spelling_variants for high-frequency corpus pairs` (**[E-02]**)

### Đợt 3 — Tuần 4+ (Kiến trúc dài hạn, dữ liệu gốc & CSP)
Thứ tự commit:
1. `security(csp): externalize index.html startup fallback script and add strict CSP meta` (**[F-01 phần 2]**)
2. `feat(data): add vocabulary-changelog.jsonl + patch script and merge approved review-pending items` (**[B-02, B-03]** — sau khi bạn duyệt từng mục)
3. `refactor(main): extract StudySessionView + useStudySession hook to isolate typing re-renders` (**[C-04]**)
4. `test(coverage): add @vitest/coverage-v8 and enforce >=85% branch coverage on core/session-planning/assessment` (**[D-02]** — nếu bạn duyệt thêm devDependency)

---

## 6. Nhật ký thực hiện Giai đoạn 2

### Đợt 1 — Hoàn thành (2026-12-20)
Tất cả 5 hạng mục Đợt 1 đã hoàn tất theo quy trình test đỏ → sửa tối thiểu → kiểm chứng toàn diện:

| Commit / Tag | Hạng mục | Đo trước → sau |
|---|---|---|
| `bd68051` | Audit deliverables | Thêm `docs-audit/audit-2.md` + `scripts/simulate-srs.ts` |
| `bbee234` | **B-01** (`DictionaryEntry`, `LibraryView`, `recommendations`, `verified-pronunciation`) | Consumer đọc `topics`/`ipa` thô: `4 → 0` |
| `eda8311` | **E-01** (`core.ts` `canonicalText`/`normalize`, `assessment.ts`) | Ca biên dấu nháy cong (`case_sensitive=true`), gạch nối `–/—/‑`, zero-width, `toLowerCase()` độc lập locale: `0/6 → 6/6` |
| `cbe590b` | **A-01** (`session-planning.ts`) | Bỏ lật LIFO ở ngưỡng 40, khóa `freshLimit = 0` khi `dueNow > 25`; mô phỏng 90 ngày hồ sơ học dồn: `MaxOverdue 13d → 5d`, `PeakBacklog 182 → 142` |
| `a68f1f3` | **F-01 phần 1** (`storage.ts`) | Yêu cầu `navigator.storage.persist()` một lần khi lưu tiến độ lần đầu: `0 → 1` lần/phiên (an toàn, không chặn lưu) |
| Tag `archive/docs-2026-11` | **G-01** | Gắn tag lưu trữ tại `804b911~1` cho 19 báo cáo handoff lịch sử |

**Kết quả kiểm chứng toàn bộ sau Đợt 1:**
- `npm run lint`: **PASS** (11 nhóm rule + Prettier)
- `npm run typecheck`: **PASS**
- `npm test -- --maxWorkers=2`: **55/55 file · 731/731 PASS** (tăng từ 726 → 731 test, +5 test hồi quy mới)
- `npm run test:data`: **60/60 PASS** (không sửa `public/data/vocabulary.txt`)
- `npm run test:production`: **PASS** (online + offline reload trên `/` và `/pages-test/`)
- `npm run test:e2e`: **192/192 PASS** (6,7 phút)

**Việc còn lại sau Đợt 1:** Đợt 2 và Đợt 3.

### Đợt 2 — Hoàn thành (2026-12-20)
5 hạng mục Đợt 2 đã hoàn tất, đo trước/sau, kiểm chứng toàn bộ bộ test và push lên `origin/main`:

| Commit | Hạng mục | Đo trước → sau |
|---|---|---|
| `1b4b483` | **C-01** (`public/sw.js`) | Bỏ precache 12 file `.woff` thừa khi có `.woff2`, song song hóa `storeShell` (`maxConcurrent = 4`): **36 → 24 file precache**, **-133 kB**, RTT tải nối tiếp giảm ~4× |
| `c1d330d` | **C-03** (`vite.config.ts`) | Lọc `*-provenance.json` không dùng lúc runtime khỏi `dist/data/` (giữ nguyên `public/data/`): `dist/data/` **19 MB → 9,0 MB** (-10 MB) |
| `4023a04` | **A-02** (`src/core.ts`, `src/srs-contract.test.ts`) | Ghi thêm `prevStep?: number` và `scheduledDue?: number` vào `Result` trên lượt ôn có lịch (tương thích ngược 100% backup cũ): **0 → 2 trường hiệu chỉnh SRS** |
| `41dbe10` | **E-02** (`src/reviewed-spellings.ts`, `src/reviewed-spellings.test.ts`) | Thêm **29 biến thể UK `-ise`/`-isation`** gắn chặt ID/nghĩa/POS cho các mục US `-ize`/`-ization` IELTS (giữ nguyên SHA-256 `vocabulary.txt` & `contentKey`): **2 → 31 mục** |
| `047d911` | **D-01** (`src/test-helpers/corpus.ts`, `src/conversations.test.ts`, `src/sync.test.ts`) | Cache `vocabulary.txt` theo worker: `conversations.test.ts` **9,61s → 4,34s (-55%)**; tổng `npm test -- --maxWorkers=2` **53,08s → 50,98s** |

**Hạng mục hoãn/giữ nguyên có lý do trong Đợt 2:**
- **C-02** (tách 237 kB `conversations` khỏi main chunk): `src/analytics.ts` cần `conversationPracticeIds` đồng bộ ngay trên màn hình Home/Progress; tách sạch cần chuyển `dialogues` sang async hoặc tách index chỉ chứa `{ id, targets }` (chuyển sang Đợt 3 cùng refactor `main.tsx`).
- **C-01 phần `evidence.json`**: `src/usage.ts:116-129` cần `evidence.json` đồng bộ để dựng `contextEntries` (`headword`, `partOfSpeech`, `meaningVi`, `receipt`); tách mà không đổi cấu trúc `range-*.json` sẽ không giảm được lần nạp.

**Kết quả kiểm chứng toàn bộ sau Đợt 2:**
- `npm run lint`: **PASS** (11 nhóm rule + Prettier)
- `npm run typecheck`: **PASS**
- `npm test -- --maxWorkers=2`: **55/55 file · 734/734 PASS** (tăng từ 726 → 734 test)
- `npm run test:data`: **60/60 PASS**
- `npm run test:production`: **PASS** (online + offline reload trên `/` và `/pages-test/` với SW mới)
- `npm run test:e2e`: **192/192 PASS** (7,2 phút)

**Việc còn lại sau Đợt 2:** Đợt 3.

### Đợt 3 — Hoàn thành (2026-12-20)
3 hạng mục cốt lõi Đợt 3 + 1 lỗi race E2E phát hiện lúc kiểm chứng đã hoàn tất, đo trước/sau và push lên `origin/main`:

| Commit | Hạng mục | Đo trước → sau |
|---|---|---|
| `7949fe4` | **F-01 phần 2** (`index.html`, `scripts/check-repo-invariants.mjs`) | Bật `Content-Security-Policy` chặt theo mã băm SHA-256 (bỏ `onclick` inline, cấm `unsafe-inline`/`unsafe-eval` trong `script-src`, khóa `object-src 'none'`) + rule lint #12 `strict-csp`: **0 → 1 CSP chặt, 0 inline onclick** |
| `a1175ed` | **B-02 / B-03** (`data/vocabulary-changelog.jsonl`, `scripts/apply-vocabulary-patch.mjs`, `data/review-pending/ielts-polysemy-draft.json`) | Tạo nhật ký thay đổi dữ liệu append-only + script `--dry-run` kiểm tra trùng ID / `cloze()` / `contentKey` schedule-reset; sửa 6 lỗi `cloze()` & topic `"Học thuật"` → `"academic"` trong bản nháp: **6 → 0 lỗi kỹ thuật trên bản nháp** (vẫn chặn merge trung thực đến khi bổ sung IPA/CEFR Oxford American thật) |
| `72436c8` | **C-04** (`src/StudySessionView.tsx`, `src/main.tsx`) | Tách toàn bộ giao diện phiên học ra `src/StudySessionView.tsx` (giữ nguyên hành vi 100%, bỏ thêm 6 import thừa ở `main.tsx`): `src/main.tsx` **2.591 → 2.158 dòng (-433 dòng)** |
| *(tiếp theo)* | **E2E race fix** (`e2e/stable-release.spec.ts`) | Đợi nút `Lưu & tạm dừng` / `Tiếp tục phiên học` hiển thị trước khi đọc IndexedDB/reload, chặn flaky CI (**5/5 lần chạy lặp PASS**) |

**Hạng mục tùy chọn chưa cài thêm theo nguyên tắc không tự thêm dependency:**
- **D-02** (`@vitest/coverage-v8`): Chưa cài vào `devDependencies` để tôn trọng nguyên tắc không thêm gói mới khi chưa có xác nhận tường minh.

**Kết quả kiểm chứng toàn bộ sau Đợt 3:**
- `npm run lint`: **PASS** (12 nhóm rule + Prettier)
- `npm run typecheck`: **PASS**
- `npm test -- --maxWorkers=2`: **55/55 file · 734/734 PASS**
- `npm run test:data`: **60/60 PASS**
- `npm run test:production`: **PASS** (online + offline reload trên `/` và `/pages-test/` + missing-JS fallback dưới CSP chặt, 0 lỗi console/CSP)
- `npm run test:e2e`: **191/192 PASS + 5/5 PASS trên test `stable-release.spec.ts` sau khi vá race IndexedDB**



