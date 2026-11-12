# Hoàn thiện nhập liệu, độ phản hồi và hướng dẫn học từ

Đợt này xử lý yêu cầu nhập được khi bật UniKey, giảm khựng khi gõ/bấm nút và hoàn thiện cách tra cứu để học cách dùng từ. Người dùng đã chọn **bổ sung hướng dẫn theo hai ngữ cảnh đã rà, ghi rõ phạm vi nguồn** khi các trang từ điển chưa truy cập được. Giữ thiết kế Jeongyeon và các luồng học hiện có.

## Những vấn đề được xác nhận

- Ô nhập có `value/onChange` phụ thuộc hoàn toàn vào React có thể bỏ sót chuỗi thay thế/xóa ký tự do bộ gõ gửi; render lại còn có thể ghi giá trị cũ lên vùng đang ghép dấu. Enter/Escape mã 229 chưa được tách khỏi phím điều khiển của trang.
- Khi gõ tìm kiếm, App thực hiện lại nhiều phép lọc/sắp xếp, đề xuất học và phân tích lịch sử. Lần dựng chỉ mục đầu dùng một tác vụ dài, khiến bàn phím/nút chờ dù trang đã mở.
- Lưu nháp trả về các object mới từ IndexedDB. Những phần dữ liệu học thực tế không đổi vẫn có thể làm mất cache và tính lại toàn bộ báo cáo.
- Trước đợt này có 311 mục cách dùng riêng theo nguồn; những mục còn lại có nghĩa/từ loại và hai ngữ cảnh đã rà nhưng phần trình bày chưa giúp so sánh, vận dụng hoặc phân biệt các nghĩa thuận tiện.

## Các thay đổi đã triển khai

| Phần | Thay đổi và tác dụng |
| --- | --- |
| Nhập liệu | `ImeInput/ImeTextarea` để trình duyệt giữ vùng soạn thảo và con trỏ; nhận `input` thay thế/xóa/dán, chờ kết thúc ghép chữ trước khi tìm kiếm hoặc xử lý câu trả lời. |
| Khôi phục và chuyển câu | Tôn trọng giá trị khôi phục từ chủ sở hữu ô nhập; bỏ sự kiện cũ đến muộn, không gọi callback sau unmount, khóa textarea theo câu đang học. |
| Phím và lưu nháp | Enter/Escape khi IME đang hoạt động không bị dùng để đóng trình biên tập. Phần đang ghép được giữ trong nháp; blur/tạm dừng lưu đúng chuỗi Unicode, không tự bỏ dấu. Khi lưu đang chờ, nút báo “Đang lưu phiên…” và chặn bấm trùng, chỉ báo thành công sau khi lưu xong. |
| Các ô đã tích hợp | Tìm kho từ, câu trả lời, biên tập TXT, luyện viết, tra ngữ pháp, Slang/cụm động từ, hội thoại, email/mã đăng nhập/cấu hình đồng bộ. |
| Tìm kiếm | Dựng chỉ mục đầy đủ theo các lát ngắn, nhường luồng chính cho nhập/bấm. Chỉ công bố khi đủ cả kho; hủy kết quả cũ khi đổi corpus. Dùng query trì hoãn cho tính toán, giữ chữ đang gõ cập nhật ngay. |
| Kết quả đang chờ | Hiển thị đang tìm; không cho mở thẻ hoặc bắt đầu luyện từ danh sách của query cũ. Bộ lọc và xếp hạng khớp chính xác vẫn giữ. |
| Tính toán App | Memo các dữ liệu dẫn xuất theo đầu vào thật; không tính lại đề xuất khi chỉ gõ trong Kho từ. Giữ báo cáo đã tính khi rời trang và chỉ dùng lại nếu dữ liệu/mốc thời gian còn đúng. |
| Lưu nháp | Tránh lặp các vòng kiểm tra/tái tạo metadata không thay đổi. Vẫn giữ giao dịch, hợp nhất giữa tab, phát hiện xung đột và tính tương thích của lịch ôn. |
| Hướng dẫn toàn kho | Cả 5.622 mục mặc định có mục “Hướng dẫn vận dụng qua hai ngữ cảnh”: hai câu Anh–Việt, tô sáng cách viết khai báo, cụm cần chú ý và lời giải thích đã rà, link/ngày nguồn. |
| Bảo toàn giải thích cũ | Khi thêm mẫu dùng chuyên biệt, vẫn giữ cụm và giải thích ngữ cảnh cũ trong hướng dẫn và chỉ mục tìm kiếm. Không mất câu từng học hoặc thay câu đang làm. |
| Phân biệt nghĩa | Từ điển cho mở các nghĩa/từ loại khác của cùng đầu từ hoặc cách viết Mỹ được khai báo; không gộp biến tố hay từ riêng phân biệt hoa/thường như May/may. |
| Vận dụng | Nút “Viết câu với từ này” mở phần viết/nhận phản hồi hiện có, giữ phiên đang dở và lịch ôn; không tạo phiên mới đè lên phiên cũ. |
| Nội dung đối chiếu mới | Thêm 256 mục/344 mẫu dùng từ 232 URL nguồn lưu; tổng hướng dẫn riêng theo nguồn tăng 311→567. Không thêm cột dạng từ, tính đếm được hoặc lỗi giả khi nguồn chưa chứng minh. |

## Phạm vi nội dung và độ kiểm chứng

| Nội dung | Độ phủ và ý nghĩa |
| --- | --- |
| Nghĩa/từ loại và hướng dẫn hai ngữ cảnh | **5.622/5.622 mục mặc định**. Câu và lời giải thích được tái sử dụng đúng nội dung đã biên soạn/rà; không phải 5.622 bài quy tắc ngữ pháp riêng vừa được Oxford chứng nhận. |
| Mẫu dùng riêng có đối chiếu bài nguồn | **567 mục**, gồm 311 mục giữ nguyên và 256 mục mới. |
| Những mục chỉ có hướng dẫn ngữ cảnh | **5.055 mục**. Nguồn xác nhận nghĩa/từ loại, không tự suy mọi giới từ, tính đếm được hoặc biến tố. Đây là phạm vi người dùng đã chọn cho phần chưa có tài liệu quy tắc riêng. |
| Dữ liệu cá nhân | Sửa nghĩa/POS sẽ không thừa hưởng hướng dẫn cũ. Câu cá nhân không được tự gắn nhãn đã rà chỉ vì giữ nguyên đầu từ. |

256 mục mới nằm ở r36/s91/t83/u46, có tác giả/người rà độc lập khác nhau, hash nội dung và chứng cứ từng trường. Giữ nguyên các câu Anh–Việt thứ hai; không tạo thêm câu hỏi giống hệt hoặc tự cộng bằng chứng nhớ. Lượt rà phrasal verbs đã thu hẹp cách diễn đạt ở *break down*, *come up with*, *put off*, *turn up* để tránh tổng quát hóa sai. Những nhóm khác cũng được sửa giới hạn nguồn trước khi duyệt.

Các yêu cầu truy cập Oxford, Cambridge US, Merriam-Webster, Collins, Longman, Britannica và những nguồn khác trong đợt này gặp proxy CONNECT 403, không có body từ nhà xuất bản. Phần bổ sung đọc từ HTML lưu, khớp SHA với phiếu truy cập gốc; giữ ngày nguồn thật. Có lượt tải lại 25 tệp OEWN chính thức đã khóa phiên bản, nhưng không dùng dữ liệu đó để giả xác nhận mọi quy tắc ngữ pháp. Các frame động từ và ví dụ nguồn còn cần rà riêng không được tự động xuất bản.

## Bảo toàn dữ liệu

- TXT vẫn **5.622 mục /8.963.711 byte**, SHA256 `9794ed3133b22f9fd44adcf4982dba6d59f46885804d43886c6cdfd713911dd8`, không đổi byte so với bản bàn giao trước.
- Giữ nguyên các nhóm a–q, ID, thứ tự corpus, nghĩa/POS, đáp án, CEFR/tần suất, IPA, phiên bản nội dung, lịch ôn và lịch sử cũ.
- Hướng dẫn ngữ cảnh là phần đọc thêm; không ghi kết quả học hay cấp thành thạo. Sửa ảnh hưởng cá nhân vẫn qua quy trình hiện có.
- Tối ưu lưu nháp không bỏ kiểm xung đột, ghi đè dữ liệu tab khác hoặc bỏ giao dịch. Có hồi quy nhiều tab, khôi phục, migration và giao dịch lỗi.
- Không thêm dependency, API trả phí hoặc khóa bí mật. Cấu hình Supabase vẫn chờ dự án của người dùng; các kiểm thử đồng bộ dùng phản hồi giả, không gửi email thật.

## Kiểm thử và phép đo

Đã đạt TypeScript/build, 688 unit/50 tệp, 60 kiểm thử dữ liệu Python cùng audit độ phủ/sourcehash. Đã đọc lại 256 HTML nguồn mới và đoạn chứng cứ, khớp hash; đây là kiểm nguồn lưu, không phải tải lại nhà xuất bản. Các luồng IME, hướng dẫn, viết và nhiều tab được kiểm cả khi offline.

Lượt Chromium toàn bộ có 188 ca: 183 đạt, 5 ca dùng bộ chọn hoặc giả định đồng bộ cũ cần cập nhật. Đã giữ nguyên kiểm tra nội dung/dữ liệu, chờ kết quả query cuối và chọn đúng khối liên kết nguồn; chạy lại cả bốn tệp liên quan đạt 25/25. Hai ca hiệu năng và ba ca hướng dẫn/ngừng phiên cũng đạt trên mã cuối. Kết quả CI toàn lượt và triển khai được xác nhận riêng khi bàn giao.

Bản production tĩnh đạt tại gốc và `/pages-test/`: đủ 5.622 mục, hướng dẫn, 52 bài ngữ pháp, 56 hội thoại/nghe, lưu bài phân biệt nghĩa, tải lại offline/UTM và không cache auth/API. Khi đổi sang tìm kiếm chia lát, kiểm tra production được cập nhật để chờ kết quả query cuối trước khi kiểm đúng một kết quả; không bỏ assertion.

Phép đo trên **bản production cuối**, Chromium giả lập Pixel 5, CPU 4×, máy chủ cục bộ không giới hạn mạng; một mẫu/cấu hình. Với 2.500 lượt lịch sử:

| Thao tác | Trước | Sau | Lần chặn UI dài nhất trước→sau |
| --- | --- | --- | --- |
| Mở Kho từ | 508 ms | 403 ms | 264→197 ms |
| Có kết quả tìm đầu tiên | 1.981 ms | 2.381 ms | 1.804→86 ms |
| Gõ liên tiếp từ tìm kiếm | 2.973 ms | 1.108 ms | 490→50 ms |
| Gõ câu trả lời | 868 ms | 487 ms | Không có longtask trong mẫu cuối |
| Lưu/tạm dừng và về Hôm nay | 3.765 ms | 1.554 ms | 1.202→486 ms |

Nhãn “Đang lưu phiên…” thay đổi trong DOM sau click khoảng 5,2 ms, có cơ hội vẽ frame kế tiếp khoảng 9,1 ms. Đây là phản hồi ban đầu, khác với thời gian lưu bền hoàn tất. Với lịch sử trống, lưu/tạm dừng 2.360→585 ms. Phép đo lưu nháp tách riêng với 5.622 từ/2.500 lượt/500 lịch ôn cho median 187,4→129,7 ms; không ghi lại kho từ hoặc sửa lịch sử/lịch ôn.

**Không gọi mọi thao tác là tức thì:** tìm đầu vẫn mất khoảng 2,38 giây tổng, và trên CPU yếu còn có tác vụ dài khi trở về Hôm nay. Cải thiện chính là để gõ/bấm được trong lúc dựng chỉ mục, giảm tính lại và báo tiến trình lưu ngay. Các số đo mô phỏng không thay thế điện thoại hoặc UniKey Windows thật. Kích thước JS khoảng 6,285 MB/gzip 1,663 MB do nội dung học offline; chưa tách tải mọi bộ dữ liệu.

## Các tệp quan trọng

- `src/ImeInput.tsx`: vùng soạn thảo, sự kiện native/composition và phím229; tích hợp vào các màn hình nhập liệu hiện có.
- `src/main.tsx`, `learning-view.ts`, `visible-memo.ts`, `useVocabularyLookup.ts`, `vocabulary-search.ts`: ổn định dữ liệu dẫn xuất, cache phân tích và chỉ mục tìm kiếm chia lát.
- `src/storage.ts`: tối ưu nhánh lưu nháp vẫn bảo toàn tính đúng của giao dịch.
- `src/UsageContextGuide.tsx`, `usage-context-guide.ts`, `UsageNotes.tsx`, `DictionaryEntry.tsx`: so sánh hai tình huống, nguồn, các nghĩa khác và mở viết câu.
- `data/usage/group-r..u.json`, `data/authoring/cached-*`:256 mục đã rà và chứng cứ nguồn/hash.
- `scripts/check-cached-usage.py`: audit portable; có chế độ đọc lại body cache. Các test tương ứng kiểm độ phủ, Unicode, nhiều tab, lịch ôn và phiên đang dở.

## Giới hạn cần giữ rõ

Hướng dẫn ngữ cảnh đã phủ toàn bộ kho, nhưng **không phải mọi từ đã có đầy đủ quy tắc riêng do Oxford/Cambridge xác nhận**. Bộ phản hồi viết vẫn chỉ hỗ trợ 35 mẫu giới hạn và không tự kết luận mọi câu đúng. UniKey Windows thật, Safari/iPhone thật và Supabase của người dùng chưa được thử trong môi trường Linux này.
