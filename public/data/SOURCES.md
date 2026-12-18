# Nguồn dữ liệu, phạm vi và giấy phép — Jeongyeon

Tệp này ghi nhận **nghĩa vụ bản quyền/giấy phép** và **ranh giới nguồn** của kho từ trong `public/data/vocabulary.txt`. Mọi dấu vết chi tiết theo từng ID, URL, ngày đọc và SHA-256 nằm trong các tệp `public/data/*-provenance.json` và `data/usage-contexts/evidence.json`.

## Phạm vi và nguyên tắc nguồn

- **Đối chiếu nghĩa/đầu từ:** American Oxford 3000/5000, Oxford OPAL, Oxford Advanced American Dictionary, Open English WordNet (OEWN), Merriam-Webster và Cambridge Dictionary Blog.
- **Cambridge Dictionary bị chặn HTTP 403:** không có mục từ điển nào được gắn nhãn đã xác minh Cambridge Dictionary (trừ các bài Cambridge Dictionary Blog đã đọc trực tiếp).
- **Nội dung biên soạn:** nghĩa Việt, ví dụ Anh–Việt, ghi chú cách dùng và câu phân biệt nghĩa là nội dung Jeongyeon tự biên soạn — không phải chứng nhận của nhà xuất bản và không sao chép định nghĩa/âm thanh có bản quyền Oxford.
- **Không suy diễn ngoài nguồn:** không suy CEFR, tần suất riêng theo nghĩa hay IPA khi nguồn chưa xác nhận riêng; không dùng bài dạy thành ngữ giả làm tin thời sự; giữ nguyên trích dẫn báo chí theo dạng gốc; tránh đưa slang thân mật vào IELTS Writing trang trọng.

## Ghi công và giấy phép dữ liệu bắt buộc

Khi phân phối lại dữ liệu dẫn xuất trong `public/data/`, phải giữ nguyên các tệp giấy phép trong `public/data/licenses/`:

- **Open English WordNet (OEWN):** giải nghĩa Anh mang nhãn `definition_source: oewn` dùng theo **CC BY 4.0**, phát triển từ Princeton WordNet. Xem [OEWN-NOTICE.txt](licenses/OEWN-NOTICE.txt), [OEWN-CC-BY-4.0.txt](licenses/OEWN-CC-BY-4.0.txt), [Princeton-WordNet.txt](licenses/Princeton-WordNet.txt).
- **wordfreq 3.1.1 (English large):** ước lượng tần suất mặt chữ `frequency_zipf` của Robyn Speer theo **CC BY-SA 4.0**. Không phải điểm Oxford hay tần suất riêng từng nghĩa; điểm trống là chưa rõ, không có nghĩa từ hiếm. Xem [CC-BY-SA-4.0.txt](licenses/CC-BY-SA-4.0.txt), [wordfreq-NOTICE.txt](licenses/wordfreq-NOTICE.txt), [wordfreq-upstream-attribution.txt](licenses/wordfreq-upstream-attribution.txt).
- **Free Vietnamese Dictionary Project (FVDP)** (Hồ Ngọc Đức & cộng tác viên, ©1997–2003) & **Open Vietnamese Dictionary Project (OVDP):** nguồn lịch sử theo **GPL-2.0**. Xem [GPL-2.0.txt](licenses/GPL-2.0.txt).
- **Wiktionary qua MinhQND dictionary (v2.0.0):** đóng góp Wiktionary contributors/MinhQND theo **CC BY-SA 4.0**. Xem [CC-BY-SA-4.0.txt](licenses/CC-BY-SA-4.0.txt).
- **Oxford University Press (OUP):** PDF Oxford 3000/5000 (© OUP) chỉ dùng làm dữ kiện đầu từ/từ loại/CEFR, không phân phối lại PDF hay toàn văn bài từ điển. Giấy phép của các tập dữ liệu trên không áp đặt sang mã nguồn ứng dụng hay tài liệu OUP.
