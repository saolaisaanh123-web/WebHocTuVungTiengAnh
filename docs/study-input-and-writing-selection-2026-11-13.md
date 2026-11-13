# Khóa câu đang lưu, chọn đúng nghĩa khi luyện viết và giảm tính toán lặp

Tiếp tục trên bản `bd9bae0`, giữ thiết kế Jeongyeon và dữ liệu học hiện có. Đợt này tập trung vào lỗi thao tác có thể tái hiện và những phép tính thừa, không thay nội dung từ vựng hoặc quy tắc ghi nhớ.

## Vấn đề và cách sửa

### Câu trả lời vẫn sửa được trong khi đang lưu để chấm

Trước sửa, nút Kiểm tra đặt trạng thái bận rồi chờ lưu nháp, nhưng textarea vẫn nhận nhập liệu. Người học có thể sửa chữ trong khi hệ thống tiếp tục chấm câu đã gửi trước đó. Trong lúc tạm dừng, ô nhập và nút mở đáp án cũng chưa được khóa đồng bộ.

Đã dùng chung trạng thái chờ cho ô trả lời, phần viết câu, mở đáp án, tự đánh giá, bỏ qua, xác nhận chấm và chuyển câu. Khi đang tạm dừng, không bắt đầu chấm mới. Vùng bài học có `aria-busy`; chỉ mở lại thao tác sau khi lưu xong hoặc lỗi đã được xử lý. Không thay cách chấm, tiêu chí độc lập hoặc lịch ôn.

Hai ca kiểm thử giữ giao dịch IndexedDB thật ở trạng thái chờ đã thất bại trước sửa và đạt sau sửa. Chúng kiểm tra đúng nội dung được ghi, khóa các thao tác xung đột và khôi phục nguyên chuỗi Unicode NFD đang ghép dấu sau tải lại; không thay lịch sử, SRS hoặc hàng đợi khi chỉ tạm dừng.

### Khó chọn đúng nghĩa và từ loại để luyện viết

Danh sách cũ chỉ hiển thị đầu từ. Ví dụ nhiều nghĩa động từ *run* có cùng nhãn; người học phải chọn thử từng mục để biết nghĩa. Danh sách còn dựng hàng nghìn `<option>` cùng lúc.

Bộ chọn mới hiển thị **đầu từ — từ loại — nghĩa**, ưu tiên cách viết Mỹ theo cài đặt hiện có. Có tìm kiếm tiếng Anh, tiếng Việt có/không dấu và từ loại, nhận cách viết Mỹ/biến thể đã khai báo. Đầu từ khớp chính xác được đưa lên trước; không suy thêm dạng từ hoặc gộp các ID.

Mỗi trang tối đa 60 kết quả, có số đếm và nút chuyển trang. Nếu từ đang luyện nằm ngoài trang hoặc câu tìm mới, nó được ghim riêng với nhãn rõ ràng. Tìm kiếm hoặc chuyển trang không tự đổi từ, không xóa nháp. Toàn bộ mục đủ điều kiện đều đến được bằng tìm kiếm hoặc phân trang. Mục đã lưu trữ/không đủ điều kiện không được đưa ra làm lựa chọn luyện mới; phần viết chỉ mở cho lựa chọn hợp lệ.

### Tính lại dữ liệu không thay đổi

- Lớp ổn định dữ liệu học nay giữ cả bản đọc nguồn gần nhất và bản hiển thị đã giữ tham chiếu. So sánh hai lần đọc liên tiếp tận dụng được tham chiếu từ vựng của bộ nhớ IndexedDB, thay vì đọc lại từng trường của bản sao kho từ đầu tiên sau mỗi lần lưu nháp. Sửa nghĩa/POS/metadata/lịch sử vẫn làm mất cache đúng lúc.
- Đề xuất chọn bằng chứng một lần và dùng chung trong các nhánh của cùng lượt xếp hạng. Kiểm thử giữ nguyên ID, thứ tự và điểm của 28 tổ hợp chế độ/kỹ năng so với bản trước.
- Báo cáo không chạy năm phép phân tích kỹ năng cho mục chưa có lượt kiểm tra hợp lệ. Tiếp xúc, câu viết và hội thoại vẫn được xét theo cách cũ.
- Bộ lọc “Thường quên lại” đếm lỗi một lần theo khoảng thời gian đã chọn, thay cho quét toàn bộ lượt kiểm tra với từng mục từ. Danh sách được giữ lại khi chỉ nhập nháp.
- Xếp từ mới và lập dự kiến phiên chỉ tính khi Hôm nay đang hiển thị. Bắt đầu phiên vẫn lập kế hoạch mới từ dữ liệu vừa lưu và thời gian thực, không dùng danh sách dự phòng của màn hình ẩn.
- Số mục theo bộ từ trên các thẻ Hôm nay được tính một lần theo kho đang dùng. Nhãn trùng trong cùng một mục chỉ được đếm một lần, đúng hành vi cũ.

## Bảo toàn và phạm vi nguồn

Kho TXT vẫn 5.622 mục, 8.963.711 byte, SHA256 `9794ed3133b22f9fd44adcf4982dba6d59f46885804d43886c6cdfd713911dd8`. Không sửa ID, nghĩa, POS, ví dụ, nguồn, lịch ôn, lịch sử, snapshot câu hỏi, định dạng TXT/JSON hoặc schema IndexedDB. Không thêm thư viện hay dịch vụ có phí.

Vẫn có 5.622 hướng dẫn theo hai ngữ cảnh và 567 mục cách dùng riêng theo nguồn. Độ phủ nguồn của bản trước giữ nguyên: 5.055 mục còn lại có hướng dẫn ngữ cảnh, không tự được gọi là đã xác minh mọi quy tắc Oxford/Cambridge.

## Kiểm thử

- 695 kiểm thử mã trong 51 tệp đạt, gồm phát hiện sửa nghĩa/POS/metadata, không quét lại corpus cũ, xếp hạng tương đương và khả năng đến được mọi ID trong bộ chọn.
- Hai ca chờ IndexedDB thật đạt sau khi xác nhận thất bại trước sửa.
- Bộ chọn đạt trên Chromium ở 320 và 1280 px, có kiểm offline, giữ nháp, lựa chọn, corpus, lịch sử, lịch ôn và phiên đang dở. Bảy hồi quy giao diện liên quan cũng đạt.
- Lượt Chromium toàn bộ đạt 191/192; một ca bị tải lại do lưu mã trong lúc chạy bộ kiểm thử. Sau khi chốt mã, cả hai tệp liên quan chạy lại đạt 13/13, giữ nguyên mọi assertion về từ loại, sáu kỹ năng, dữ liệu và khôi phục.
- Production đạt tại `/` và `/pages-test/`, online/offline, bookmark có UTM, tra ngữ pháp/cách dùng, lưu luyện nghĩa; không cache auth/API. Thiếu JavaScript có thông báo lỗi, không để trang trắng. CI và triển khai được xác nhận riêng khi bàn giao.

Phép đo CPU 4×/Chromium Pixel 5 giả lập dùng cùng bộ 5.622 từ và hai mức 0/2.500 lượt lịch sử; một mẫu/cấu hình, máy chủ cục bộ không giới hạn mạng. Trên bản mã chốt:

| Lưu/tạm dừng về Hôm nay | Trước | Sau | Tác vụ dài nhất trước → sau |
| --- | --- | --- | --- |
| Chưa có lịch sử | 676 ms | 250 ms | 192 ms → không ghi nhận tác vụ trên 50 ms |
| 2.500 lượt lịch sử | 1.052 ms | 1.070 ms | 602 ms → 580 ms |

Với lịch sử lớn, mẫu này **chưa chứng minh nhanh hơn**. Nhãn chờ vẫn phản hồi sớm, nhưng chi phí lưu/phân tích còn tồn tại. Không suy rằng mọi nút đã tức thì. Vết CPU xác định được việc đọc lại corpus và quét số lượng bộ từ; số đo mô phỏng không thay thế điện thoại thật.

## Tệp thay đổi

- `src/main.tsx`: khóa thao tác xung đột, tích hợp bộ chọn, memo danh sách từ hay quên/số lượng bộ từ, chỉ lập dự kiến ở Hôm nay.
- `src/learning-view.ts` và test: tách nguồn vừa đọc với bản hiển thị ổn định, vẫn phát hiện sửa dữ liệu.
- `src/analytics.ts`, `src/recommendations.ts` và test: giảm quét lặp, giữ nguyên kết quả bằng chứng và xếp hạng.
- `src/WritingWordPicker.tsx`, `writing-word-picker.ts`, CSS và test: bộ chọn đúng nghĩa, tìm kiếm, phân trang và giữ lựa chọn.
- `e2e/answer-pending.spec.ts`, `e2e/writing-picker.spec.ts`: hồi quy thao tác chờ lưu và bộ chọn trên điện thoại/máy tính.

Giới hạn hiện tại giữ rõ: chưa chạy UniKey Windows hoặc Safari/iPhone thật; phản hồi viết vẫn là kiểm tra cấu trúc giới hạn, không chấm mọi câu; Supabase thật chờ dự án của người dùng. Những phần này không được gắn nhãn đã kiểm thử thực tế.
