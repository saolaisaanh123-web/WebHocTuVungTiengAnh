# IPA Anh–Mỹ bổ sung, không thay dữ liệu học

`verified-us.json` là lớp hiển thị riêng cho các mục đang thiếu IPA. Mỗi dòng
ràng buộc **ID + đầu từ + từ loại + nghĩa Việt**; sửa riêng nghĩa/từ loại không
được nhận nhầm phiên âm cũ. Giữ nguyên IPA người dùng/corpus đã có, byte TXT,
content key, câu đang học, lịch sử và lịch ôn.

Nguồn là **Oxford Advanced American Dictionary**: lấy nguyên chuỗi phiên âm
`NAmE` ở nhóm phát âm chính của đúng bài, kèm ID phần tử và neo nghĩa đã đối
chiếu. Không suy phiên âm từ cách viết; không lấy từ cụm động từ/biến tố/đầu mục
liên quan, không sao chép audio. Nhiều phiên âm còn lại là các biến thể mà nguồn
liệt kê; không khẳng định giọng tổng hợp của thiết bị đọc đúng mọi biến thể.

Đã kiểm tra lại thân HTML lưu sẵn bằng SHA-256 gốc. `checkedAt` là **ngày đọc
nguồn ban đầu**, không phải ngày truy cập mới; đợt này không gọi cache cũ là một
lần mở web mới. 105 dòng đạt điều kiện trích xuất an toàn. 35 dòng có các dạng
rút gọn/nối âm chưa được nguồn lưu phân loại và giải thích điều kiện rõ ràng
(đặc biệt `and`, `would`, `of`, v.v.) được giữ ngoài lớp hiển thị; không tự gán
nhãn mạnh/yếu. Đây chưa phải IPA cho toàn bộ kho từ.

Công cụ biên tập có thể tái lập từ registry và HTML cache đã giữ:

```sh
python3 scripts/build-verified-us-pronunciation.py --source-registry /path/to/source-registry.json
python3 scripts/check-verified-us-pronunciation.py --source-registry /path/to/source-registry.json
```

Lệnh tạo chỉ ghi khi thêm `--write`, và luôn tạo **draft**, không tự cấp phê
chuẩn. Sau khi người rà độc lập kiểm tra phạm vi, toàn bộ ánh xạ và nội dung,
metadata `review` mới được chuyển sang `reviewed`, với tác giả/người rà khác
nhau và SHA của canonical JSON toàn bộ `entries`. Runtime không dùng bản draft;
unit kiểm tra SHA, danh tính, IPA có sẵn và tính bất biến. Kiểm tra nguồn cần
cache bên ngoài; không tuyên bố CI đã tải/đọc lại những trang đang bị chặn.
