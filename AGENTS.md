# AGENTS.md — Jeongyeon

Chỉ chứa các phán đoán không thể kiểm tra tự động (loại C). Mọi quy tắc kỹ thuật, schema, SRS, bảo mật và biên giới module được thi hành qua `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:data`.

## Ưu tiên sản phẩm & UX
- Ưu tiên học từ vựng **đúng và hiệu quả** cho người đã có nền tảng; không thêm khóa nhập môn, XP, chuỗi streak giả, cổng đăng nhập bắt buộc hay mở rộng thẻ/tính năng chỉ để tăng số lượng.
- Giữ bản sắc Jeongyeon và trải nghiệm **local-first, offline, miễn phí** (chỉ Supabase Free do người dùng tự tạo sau; không bật gói trả phí hay AI chấm tổng quát).
- Hồ sơ mới ưu tiên Anh–Mỹ, nhưng không tự ghi đè lựa chọn giọng đã lưu của hồ sơ cũ.
- Giữ ổn định ID khi sửa diễn đạt cùng nghĩa; tạo ID mới cho nghĩa mới. Không tự mở rộng phạm vi/audit hàng loạt khi chưa có yêu cầu.

## Nguồn & chuẩn trung thực
- Nguồn đã chốt: **British Council LearnEnglish** cho ngữ pháp (chỉ đọc tra cứu, không thêm quiz/điểm), **Oxford American** cho từ vựng. Cambridge Dictionary đang chặn 403 — không vượt challenge và không gắn nhãn đã xác minh Cambridge.
- Khi nhà xuất bản bị chặn, dùng hướng dẫn hai ngữ cảnh đã rà và ghi rõ phạm vi nguồn; không bịa quy tắc ngữ pháp/tính đếm được/IPA/CEFR/tần suất khi chưa có căn cứ.
- Trung thực về giới hạn kiểm chứng: không gọi cache cũ là truy cập web mới; không gọi mô phỏng/TTS/Chromium là đã kiểm Supabase thật, Safari/iPhone thật hay UniKey Windows thật; không quy đổi thành band IELTS; không coi tự đánh giá hay bộ kiểm viết giới hạn là chứng nhận thành thạo.

## Quy trình sửa lỗi & tối ưu (bắt buộc)
Trước khi sửa code, luôn trình bày đủ chuỗi:
`[Triệu chứng] -> [Bằng chứng tái hiện (test fail / đo đạc)] -> [Vì sao hướng cũ sai & giả định ban đầu] -> [Chuỗi 3–5 lần "tại sao"] -> [Nguyên nhân gốc (file/dòng/luồng dữ liệu)] -> [Tối thiểu 2 phương án + đánh đổi] -> [Quyết định + tự phản biện rủi ro]`.
Sửa nhỏ nhất có thể, giữ test hồi quy, và chuyển mọi bài học tái diễn thành test/lint — không thêm prose mới vào file này.
