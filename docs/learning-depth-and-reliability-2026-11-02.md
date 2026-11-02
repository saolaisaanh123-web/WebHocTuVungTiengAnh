# Jeongyeon — sửa độ tin cậy và tăng chiều sâu học từ, 02/11/2026

Đợt này xử lý các vấn đề đã xác nhận: trang chờ mạng quá lâu, khởi động chậm trên CPU điện thoại, ít hướng dẫn dùng từ và nghĩa thông dụng, phản hồi viết bỏ sót cấu trúc rõ ràng, cùng thiếu bài phân biệt nghĩa trong tình huống khác. Không xây lại website hoặc bổ sung dịch vụ trả phí.

## Những gì thay đổi

| Vấn đề trước đây | Hành vi sau sửa |
| --- | --- |
| Kết nối mở nhưng không trả HTML/TXT hoặc đứng giữa body | Có hạn chờ; dùng cache hợp lệ khi có, hoặc hiển thị thử lại/khôi phục. Không yêu cầu xóa tiến độ. |
| HTML mới tải nhanh nhưng JS mới bị treo | Chỉ chọn bản HTML mới khi các tệp phụ thuộc đã chuẩn bị đủ. Hết hạn dùng bản cũ hoàn chỉnh; cập nhật muộn giữ tài nguyên của trang đang dùng. |
| Khởi động quét toàn kho và biên dịch nhiều regex Unicode không cần thiết | Chỉ dựng chỉ mục khi tìm kiếm cần dùng; kiểm tra kỹ năng dừng sớm khi đủ điều kiện; đường ASCII tương đương trong cloze. |
| Mới có 203 mục hướng dẫn sâu | Thêm 108 mục có chứng cứ theo từng trường, thành 311. Thêm 41 ghi chú tính đếm được, 11 bảng dạng động từ và 5 lỗi cụ thể. Không điền cột chưa có chứng cứ. |
| Một số động từ thường gặp chỉ có một nghĩa | Thêm 36 nghĩa của 13 động từ: run, take, get, go, keep, leave, find, give, bring, come, make, mean, have. Không thay nghĩa hoặc ID cũ. |
| Chỉ luyện các câu cố định của một nghĩa | Có 36 câu nhận biết nghĩa trong ngữ cảnh khác với hai câu học; ba nghĩa của cùng đầu từ được biên soạn riêng, không lấy đáp án nhiễu ngẫu nhiên. |
| Thêm mục cách dùng có thể che câu thứ hai trước đó | Giữ mọi câu đã rà của đúng nghĩa, bỏ câu trùng, luân phiên câu gốc → câu thứ hai → câu thứ ba khi có. Chỉ áp dụng khi tạo phiên mới. |
| Bộ phản hồi viết bỏ sót “I avoid to drive…” | Giữ 7 quy tắc cũ và thêm 28 mẫu giới hạn, có span lỗi, giải thích Việt và link nguồn. Không có lỗi được phát hiện vẫn là “Chưa thể chấm tự động”. |
| 44 bài hội thoại/nghe | Thêm 12 bài nghe tự biên soạn Anh–Mỹ, 120 lượt thoại, 48 câu hỏi và 12 câu trả lời mở chưa chấm. 56 bài tổng cộng, trong đó 42 bài nghe; 12 bài mới áp dụng đủ 36 nghĩa mới. |
| Ít IPA và câu ví dụ còn cách viết Anh–Anh | Thêm 105 phiên âm Mỹ đọc nguyên dạng từ vùng NAmE, thành 477 mục hiển thị IPA. Có 19 ghi chú cách viết Mỹ của câu gốc hợp lệ, không sửa TXT/đáp án/câu đang học. |
| Chưa rõ giọng thiết bị có dùng được hay không | Có bước phát câu kiểm tra trong Luyện tập, hướng dẫn cài giọng English và cảnh báo giọng khác vùng. Không ghi bài kiểm tra âm thanh thành kết quả học. |

## Nội dung và phạm vi nguồn

Kho hiện có **5.622 ID/nghĩa/từ loại**, tất cả có hai ngữ cảnh Anh–Việt. Đây không phải 5.622 đầu từ Oxford khác nhau hoặc mọi nghĩa của từng từ. 5.419 ngữ cảnh đóng gói mới cùng 203 bài sâu gốc bảo đảm độ phủ; 108 bài sâu bổ sung thêm câu cho những ID đã có.

36 nghĩa mới bám đúng đoạn nghĩa Oxford American, đã đọc và rà độc lập 72 câu học Anh–Việt. Một lỗi thiếu nhãn *informal* cho `get = hiểu` được phát hiện và sửa trước khi duyệt. 36 câu trắc nghiệm và 12 bài nghe có lượt rà riêng, gắn hash nội dung. Câu hỏi trong bài đi dạo mùa đông được sửa để hỏi đúng lý do đeo găng tay, thay vì ghi bằng chứng cho `keep warm` từ một câu hỏi về đường đi.

Nguồn Oxford/Merriam-Webster được đọc từ HTML lưu, kiểm SHA khớp phiếu truy cập gốc; giữ nguyên ngày nguồn. Truy cập publisher gần đây bị proxy 403, không gọi việc đọc cache là lần tải web mới. Dữ kiện cách viết chỉ còn phiếu cũ được ghi `historical-receipt-only`. Nguồn xác nhận nghĩa/POS/cấu trúc trong phạm vi ghi rõ; ví dụ và bản dịch là nội dung Jeongyeon tự biên soạn, được rà độc lập bằng mô hình, không giả nhà xuất bản hay chuyên gia duyệt.

105 IPA mới lấy từ phần phát âm chính của đúng đầu từ/POS, không lấy phát âm của biến tố hoặc mục liên quan. Loại 35 ứng viên chứa dạng rút gọn thiếu nhãn ngữ cảnh, như các dạng `/t/`, `/d/` của *and*, thay vì trình bày như các cách đọc độc lập. IPA không phải bản thu và không chứng nhận TTS đọc giống phiên âm.

## Chọn từ, phiên học và bằng chứng

Bốn chế độ chọn từ, thứ tự kho, ưu tiên từ đến hạn và SRS hiện có được giữ. Tối ưu hiệu năng không đổi tập mục đủ điều kiện, thứ tự kỹ năng hoặc cách chấm; đối chiếu cloze cũ/mới trên toàn bộ corpus và các trường hợp Unicode.

Bài phân biệt nghĩa ưu tiên từ yếu/đã học, nhường câu vừa làm trong 24 giờ khi còn câu khác và chọn ổn định theo lịch sử. Đổi câu chuyển sang câu khác, không tạo điểm hoặc sửa lịch. Câu đang mở giữ bản chụp riêng qua reload. Tab lưu câu cũ chỉ xóa đúng nháp của mình, không xóa câu mới từ tab khác.

Kết quả nhận biết nghĩa ghi skill 0, `method: rule`, `scheduled: false`, cùng câu/ba lựa chọn/đáp án/lời giải thích và thời điểm trình bày. Đây là nhận biết qua lựa chọn, không phải tự viết, dùng chủ động hoặc band IELTS. Thời gian nghỉ tính trước lúc đề xuất hiện: để câu mở qua đêm không tạo bằng chứng nhớ lâu. Tiếp xúc muộn được hợp nhất từ thiết bị khác có thể làm mất tín nhiệm khoảng nghỉ trong dữ liệu dẫn xuất; không viết lại câu trả lời gốc.

## Bảo toàn và đồng bộ

5.586 mục cũ vẫn là tiền tố **8.916.954 byte** không đổi, SHA256 `bfedc90307e912b5dd19f2620f92a45e0704b67054ef7a1070273fe2464209bb`. Chỉ nối thêm 36 ID. TXT hiện tại có 8.963.711 byte, SHA256 `9794ed3133b22f9fd44adcf4982dba6d59f46885804d43886c6cdfd713911dd8`.

Giữ nguyên ID, lịch sử, lịch ôn, queue/nháp đang dở, 203 bài sâu gốc và byte/version của 44 bài hội thoại cũ. Những overlay nguồn cũ chạy lại vẫn tạo đúng canonical mới, không cắt mất 36 mục nối thêm. Ghi chú cách viết/IPA là lớp hiển thị theo đúng ID/POS/nghĩa; bản sửa cá nhân không thừa hưởng nhầm.

IndexedDB vẫn là nơi lưu chính, schema State vẫn version 1 và các trường mới là tùy chọn. Kết quả nhận biết nghĩa nằm trong lịch sử bất biến, được kiểm định dạng, xuất/nhập JSON và hợp nhất cloud như các kết quả cũ. Câu trắc nghiệm đang mở lưu riêng trên trình duyệt; kết quả đã gửi mới thuộc bản sao lưu/đồng bộ lịch sử.

Theo lựa chọn của người dùng, **chưa tạo hoặc kích hoạt Supabase thật**. Đã chuẩn bị `.env.example`, schema RLS/CAS, hướng dẫn email/Google, URL Pages đúng đường dẫn con và liên kết hướng dẫn ngay trong Cài đặt. Chỉ dùng Supabase Free, không đặt secret/service_role trong frontend. Xem [hướng dẫn cấu hình](services-setup.md). Kiểm thử giao thức và hợp nhất bằng dữ liệu giả không thay thế thử đăng nhập, RLS và hai thiết bị trên project thật.

## Các tệp quan trọng

| Nhóm tệp | Lý do |
| --- | --- |
| `public/sw.js`, `src/startup-assets.ts`, phần khởi động/chỉ mục trong `main.tsx` | Hạn chờ, cache hoàn chỉnh, thử lại và hiệu năng. |
| `src/core.ts`, `src/exposure-events.ts`, `src/learning-preferences.ts` | Snapshot nhận biết nghĩa, tính khoảng nghỉ đúng, tối ưu tương đương. |
| `src/MeaningPractice.tsx`, `meaning-practice.ts/css`, `data/meaning-checks` | Bài chọn nghĩa hoạt động offline và lưu kết quả thật. |
| `data/usage/group-o..q.json`, `data/usage-contexts/range-7.json`, `src/usage.ts` | Cách dùng sâu, ngữ cảnh mới, giữ các câu cũ. |
| `data/authoring/common-senses*`, `scripts/apply-common-senses.py`, các pipeline cũ | Nối nghĩa mới có cổng duyệt và replay bảo toàn dữ liệu. |
| `data/conversations/listening-common-senses.json`, `src/conversations.ts` | 12 bài nghe mới và giữ thư viện cũ. |
| `src/writing.ts`, `WritingFeedback.tsx` | Mẫu ngữ pháp giới hạn, giải thích và link nguồn. |
| `data/pronunciation`, `verified-pronunciation.ts`, `american-examples.ts`, `DictionaryEntry.tsx` | IPA/cách viết có nguồn, đúng nghĩa, không sửa dữ liệu học. |
| `AudioCheck.tsx`, `SyncSettings.tsx`, `.env.example` | Kiểm tra giọng và hướng dẫn dịch vụ tùy chọn miễn phí. |
| Các unit/E2E và script kiểm dữ liệu/nguồn | Hồi quy cho lỗi thực tế, bảo vệ nội dung cũ, JSON, offline và mobile. |

## Kiểm thử bàn giao

- TypeScript và build production đạt; không thêm dependency.
- 668 unit trong 44 tệp đạt; 60 kiểm thử dữ liệu Python đạt, cùng audit độ phủ 5.622/5.622 và 108 mục cách dùng sâu.
- 253/253 metadata nguồn cũ đạt; 108 body/đoạn chứng cứ mới và 105 IPA mới được kiểm lại từ cache SHA khớp. Đây là audit offline, không phải lượt truy cập publisher mới.
- Lượt Chromium toàn bộ: 170/174 đạt. Bốn ca còn lại dùng selector quá rộng hoặc số nhóm dữ liệu cũ; đã sửa kiểm thử (không bỏ assertion) và chạy lại 9/9 ca liên quan đạt. Tổng 174 ca đã có kết quả đạt; kết quả CI toàn lượt được xác nhận khi triển khai.
- Trong đó 6 ca dùng TCP bị treo thật: HTML, body TXT/JS, HTML mới nhanh nhưng JS mới treo, tại gốc/đường dẫn con và 390 px. Các luồng khác có 320/390/844/1280/1366/1440 px, offline, backup/restore và bảo toàn phiên.
- Production trên máy chủ tĩnh: gốc và `/pages-test/`, đọc đủ 5.622 mục, 52 bài ngữ pháp, 56 hội thoại/nghe; chọn nghĩa và lưu được khi offline; tải lại bookmark UTM; auth/API không vào cache; thiếu JS hiển thị khôi phục.
- Bộ test giọng dùng mô phỏng sự kiện thành công/lỗi để kiểm đường đi bằng chứng; không phải chứng nhận âm thanh thật của thiết bị người dùng.

Artifact JS: 5.793.705 byte, gzip 1.571.424 byte. Nội dung học đóng gói để offline; vẫn lớn và còn giới hạn thời gian tìm kiếm đầu tiên trên CPU yếu.

Đo trên bản production cuối bằng Chromium giả lập Pixel 5, màn hình 393 px, máy chủ cục bộ, không giới hạn mạng, mỗi cấu hình một mẫu:

| CPU | Mở lần đầu | Tải lại có dữ liệu | Tìm kiếm đầu tiên |
| --- | --- | --- | --- |
| Mặc định | 1,272 giây | 0,542 giây | 0,381 giây |
| Giới hạn 4 lần | 3,510 giây | 1,454 giây | 2,104 giây |

Ở cùng phép đo giới hạn CPU, bản trước mất 28,888 giây khi mở lần đầu; tác vụ chính dài nhất giảm 26,229→0,714 giây. Không tràn ngang trong 393 px. Các số này không phải kết quả trên điện thoại thật hoặc mạng di động; vẫn còn chờ ở lần tìm kiếm đầu tiên.


## Giới hạn còn lại

- 311 mục có hướng dẫn sâu; không phải mọi ID đã có đầy đủ tính đếm được, tất cả cấu trúc hoặc dạng bất quy tắc. Chỗ chưa có chứng cứ không được tự điền để báo đủ. Tất cả 5.622 mục vẫn có nội dung học và hai ngữ cảnh.
- 477 mục có IPA, không phải toàn bộ kho. Âm thanh chủ yếu là TTS thiết bị; chưa kiểm giọng thật trên điện thoại người dùng hoặc Safari/iPhone thật.
- Bộ viết có 35 mẫu giới hạn, không chấm mọi lỗi ngữ pháp, nghĩa hoặc độ tự nhiên. Người học cần tự kiểm tra phần chưa được chấm.
- Hội thoại và câu hỏi là thư viện cố định, không tạo AI tùy ý và không bảo đảm người học chưa từng thấy câu đó.
- Tìm kiếm đầu tiên vẫn có thể chậm trên điện thoại yếu; phép đo mô phỏng không thay thế điện thoại thật.
- Đồng bộ thật cần project Supabase của người dùng; chưa tuyên bố đã thử dịch vụ thật.
