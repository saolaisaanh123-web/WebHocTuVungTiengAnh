# Jeongyeon — Góc học từ vựng IELTS cá nhân

Website: [Jeongyeon](https://saolaisaanh123-web.github.io/WebHocTuVungTiengAnh/)

Ứng dụng học từ vựng chạy cục bộ tại trình duyệt (React + TypeScript + Vite, local-first, offline, giao diện tiếng Việt), không cần tài khoản hay API trả phí. Hỗ trợ học theo nghĩa/từ loại, ôn tập giãn cách, phân biệt ngữ cảnh, hội thoại/nghe, phản hồi cấu trúc viết giới hạn tại máy, tra cứu ngữ pháp, sao lưu JSON và đồng bộ tùy chọn qua Supabase Free.

## Lệnh chuẩn (Node.js 22+)

```sh
npm ci
npm run dev              # Chạy máy chủ phát triển
npm run lint             # Kiểm tra bất biến kiến trúc/bảo mật & định dạng Prettier
npm run typecheck        # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm test -- --maxWorkers=2  # Bộ unit test (bao gồm schema vocabulary.txt & SRS contract)
npm run test:data        # Kiểm tra dữ liệu nguồn bằng Python 3 stdlib
npm run test:e2e         # Kiểm thử trình duyệt Playwright (ưu tiên CHROMIUM_PATH)
npm run build            # Tạo manifest từ vựng, kiểm kiểu & build production
npm run test:production  # Kiểm tra bản dist trên máy chủ tĩnh (gốc/subpath, online/offline)
```

## Tài liệu tham chiếu

- **Nguồn dữ liệu & giấy phép bắt buộc:** [public/data/SOURCES.md](public/data/SOURCES.md) và các tệp `public/data/*-provenance.json`, `public/data/licenses/*`.
- **Thiết lập đồng bộ Supabase Free (thủ công):** [docs/services-setup.md](docs/services-setup.md).
- **Dữ liệu từ vựng chuẩn:** `public/data/vocabulary.txt` (sửa trực tiếp hoặc nhập/xuất trong ứng dụng; giữ nguyên ID khi sửa diễn đạt, tạo ID mới cho nghĩa mới).

## Giới hạn sản phẩm

- Không chấm tổng quát ngữ nghĩa, độ tự nhiên hay phát âm; không quy đổi kết quả thành band IELTS; không có AI trả phí.
- Âm thanh mặc định dùng giọng tổng hợp (TTS) của thiết bị khi mục từ không có URL âm thanh riêng.
- Đồng bộ nhiều thiết bị yêu cầu người dùng tự tạo và cấu hình project Supabase Free.
