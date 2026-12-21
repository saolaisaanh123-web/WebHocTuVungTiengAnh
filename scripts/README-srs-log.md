# Hướng dẫn xuất backup và phân tích log SRS cục bộ

Script [`scripts/analyze-srs-log.ts`](./analyze-srs-log.ts) chạy **100% offline** trên máy bạn để đánh giá tỷ lệ nhớ thật từ lịch sử ôn tập của Jeongyeon, trước khi quyết định có nên chỉnh mốc `[1, 3, 7, 14, 30]` ngày hay không.

## 1. Xuất tệp `jeongyeon-backup.json` từ ứng dụng
1. Mở ứng dụng Jeongyeon trên trình duyệt bạn đang học.
2. Mở mục **Cài đặt / Quản lý dữ liệu** → phần **Sao lưu dữ liệu**.
3. Nhấn **Sao lưu toàn bộ JSON** để tải về tệp `jeongyeon-backup.json`.
4. Đặt tệp vào thư mục gốc của repo (hoặc bất kỳ đường dẫn cục bộ nào).
   - Tệp khớp mẫu `jeongyeon-backup*.json` đã được chặn trong `.gitignore` để không bao giờ bị commit nhầm lên Git.
   - Script không gửi bất kỳ dữ liệu nào ra mạng.

## 2. Chạy phân tích offline (Node 22+, không cần cài thêm gói)

In báo cáo trực tiếp ra terminal:
```bash
node --experimental-strip-types scripts/analyze-srs-log.ts jeongyeon-backup.json
```

Hoặc xuất thẳng ra tệp Markdown:
```bash
node --experimental-strip-types scripts/analyze-srs-log.ts jeongyeon-backup.json --out docs-audit/srs-calibration.md
```

## 3. Các trường dữ liệu đang được ghi & lưu trong backup
Mỗi bản ghi `Result` trong `history` (`src/core.ts:104-129`) lưu:
- `correct`: đúng/sai của lần trả lời (`boolean`).
- `elapsed`: thời gian trả lời câu hỏi tính bằng mili-giây (`number`).
- `gap`: khoảng thời gian thực tế kể từ lần ôn trước của cùng `wordId:skill` (`ms`, dùng để tính khoảng cách ngày `gap / 86_400_000`).
- `prevStep`: bậc SRS (`0..4`) *trước* lần ôn đó (ghi từ commit `4023a04` cho mọi lần ôn đã có lịch trước đó; lần học đầu tiên hoặc log cũ trước `4023a04` sẽ là `undefined`).
- `scheduledDue`: mốc đến hạn dự kiến (`timestamp ms`) *trước* lần ôn đó (dùng để đo độ trễ `time - scheduledDue`).

Cả chức năng xuất (`AppModals.tsx:440-445`) và khôi phục (`validateBackup()` trong `src/core.ts:950-1170`) đều giữ nguyên toàn bộ các trường này.

## 4. Cách đọc kết luận 3 mức
- **không đủ dữ liệu** (`< 500` lượt ôn lặp lại hợp lệ hoặc `< 3` bậc có `≥ 30` mẫu): giữ nguyên mốc `[1, 3, 7, 14, 30]`.
- **gợi ý, cần thêm dữ liệu**: đã có tín hiệu nhưng các bậc dài (14–30 ngày) còn ít mẫu hoặc chênh lệch nhỏ; tiếp tục học để tích lũy log.
- **đủ bằng chứng để đổi**: có thể cân nhắc chỉnh mốc sau feature flag và migration tương thích dữ liệu cũ.
