# LESSONS — Bài học dự án Gaming Platform website

> Ghi ở Bước 9 Converge (Thẩm Định Viên) theo quy chế vận hành — để dự án sau không lặp lại.
> Dự án: dựng website tĩnh 2 trang từ mẫu Figma "Gaming platform - Website designing (FREE) (Community)", quy trình SDD 9 bước, kết luận Converge: ĐẠT CÓ SAI LỆCH CHẤP NHẬN ĐƯỢC, test khóa 20/20.

## 1. Đọc Figma: trình duyệt trực tiếp thắng fetch text

- Lần thử đầu bằng công cụ đọc trang dạng text (fetch) **thất bại hoàn toàn**: Figma là ứng dụng canvas/JavaScript nặng, fetch không lấy được nội dung thiết kế và cũng không trả HTTP status rõ ràng. Tìm kiếm web theo file ID cũng không có dữ liệu về file Community cụ thể.
- Cách hiệu quả: nhờ PO mở quyền **"Anyone with the link can view"**, rồi mở file bằng **trình duyệt trực tiếp** (live browser, chế độ view-only, không cần đăng nhập) — đọc được ~95%: đủ 2 frame, thứ tự section, chữ, màu ước lượng.
- **Bài học cho dự án sau:** với link Figma, đi thẳng tới phương án "PO mở quyền view + trình duyệt trực tiếp" ngay từ Clarify, đừng tốn vòng thử fetch/search. Đồng thời ghi rõ giới hạn của view-only ngay từ đầu: không có Dev Mode/inspect thì **không lấy được tên font và mã màu chính xác** — phải dự trù sẵn biên giống 80–90% và khai báo màu dạng biến tập trung để sửa 1 chỗ.

## 2. Spec giả định ban đầu sai lệch lớn — và cách xử lý đúng

- Spec Bước 1 được viết khi chưa thấy mẫu, theo khuôn landing page gaming phổ biến: có Pricing, Categories, Features dạng lưới, form Newsletter, Testimonials ở trang chính… Thiết kế thật **không có bất kỳ mục nào trong số đó**, và còn có frame thứ hai (game2) mà spec không hề biết.
- Cách xử lý đã làm đúng và nên lặp lại:
  1. Mọi mục chưa kiểm chứng trong spec đều gắn nhãn **[GIẢ ĐỊNH]** ngay từ đầu — nhờ vậy khi có dữ kiện thật, biết chính xác chỗ nào phải thay.
  2. Ngay khi đọc được mẫu thật, viết `figma-notes.md` thành **nguồn sự thật riêng** và cập nhật spec mục 5 theo nó, kèm dòng đính chính công khai (mục nào bị loại bỏ, vì sao).
  3. Các pattern tham khảo bị kéo theo bởi giả định sai (pricing nổi bật, form newsletter của cta.gallery/footer.design) được **loại chủ động ở Plan**, không để lọt xuống code.
  4. Phạm vi thay đổi giữa chừng (PO quyết làm cả game2 thành trang 2, thay C4-a "chỉ 1 trang") được ghi thành quyết định có ngày tháng trong spec/plan/tasks — không sửa lặng lẽ.
- **Bài học:** spec viết trước khi thấy mẫu chỉ nên là khung để hỏi (Clarify), không bao giờ là căn cứ để code. Thứ tự an toàn là: *thấy mẫu thật → chốt spec → mới Plan*. Nếu buộc phải viết spec sớm, nhãn [GIẢ ĐỊNH] + điều kiện cập nhật là bắt buộc.

## 3. Fontshare API: mỗi truy vấn chỉ trả 1 họ font

- API Fontshare (`api.fontshare.com`) **mỗi truy vấn chỉ trả về 1 họ font** — muốn lấy nhiều họ/nhiều weight thì phải gọi riêng từng họ và tự gom file. Khi tải font cho dự án này (Clash Display + Satoshi, 5 weight), đội phải xử lý theo từng họ một.
- Kèm theo: Fontshare **không cam kết uptime cho API** → với yêu cầu mở offline bằng `file://` (C9-a), phương án đúng là **self-host file woff2 nguyên bản** + fallback stack hệ thống, không nạp font qua CDN lúc chạy trang.
- Ràng buộc giấy phép ITF cần nhớ: **cấm subset/convert/sửa file font** — chỉ dùng file gốc tải về (đổi tên file để quản lý thì được), và ghi giấy phép vào `LICENSE-note.md` cạnh thư mục font.

## 4. Các điểm cần nhớ khác cho dự án sau

- **Test khóa phát huy tác dụng:** bộ test viết từ spec ở Bước 7 và khóa bằng SHA-256; ở Converge, Thẩm Định Viên tự chạy lại (20/20) và tự tính hash đối chiếu LOCKED.md — khớp. Đây là bằng chứng khách quan rẻ nhất để chống "báo cáo miệng". Nên giữ nguyên nghi thức: chạy lại + tính hash trong mọi Converge.
- **Câu chữ tiêu chí nghiệm thu phải rà chéo với quyết định Clarify:** tiêu chí 9 của spec còn câu "không còn lorem ipsum sót lại" mâu thuẫn với C5-a (giữ Lorem như mẫu). Lỗi này được phát hiện ở Bước 7 nhưng chỉ được *ghi chú* chứ không ai có thẩm quyền sửa giữa chừng — mất thêm một vòng đề xuất ở Converge. Lần sau: ở Checklist (Bước 4) thêm một mục rà riêng "từng tiêu chí nghiệm thu có mâu thuẫn với đáp án Clarify nào không".
- **Header/footer dùng chung trong HTML tĩnh là điểm dễ lệch:** không có cơ chế include, sửa một trang quên trang kia là lỗi kinh điển. Cách phòng đã hiệu quả: test tĩnh kiểm 2 khối khớp nhau (chuẩn hoá bỏ qua active/href) + quy ước sửa đồng bộ 2 file trong cùng task. Dự án tĩnh nhiều trang sau nên áp dụng ngay từ Plan.
- **Ảnh có bản quyền trong mẫu Figma Community là bẫy mặc định:** mẫu dùng ảnh Fortnite/CoD/PlayStation. Quy trình thay thế bằng ảnh miễn phí (Unsplash) + `SOURCES.md` liệt kê từng file + quét chuỗi thương hiệu trong code ở Converge là bộ ba nên tái dùng. Lưu ý: tên thương hiệu vẫn xuất hiện trong *tài liệu giải thích* (README/SOURCES) — khi quét phải phân biệt "chữ hiển thị trên web" với "chữ trong tài liệu".
- **Phân tách "kiểm bằng máy" vs "cần mắt người" ngay trong test-plan:** 20 mục KT tự động + 12 mục M kiểm tay giúp Converge trung thực về giới hạn công cụ (máy của đội không có trình duyệt headless nên console/hiển thị thật phải để PO). Dự án sau nên ghi rõ từ Bước 7 mục M nào có thể không tự làm được, thay vì để Converge mới phát hiện.
- **Responsive tự thiết kế phải được PO xác nhận TRƯỚC và ghi vào spec:** nhờ câu xác nhận "mẫu chưa có responsive, đội tự làm" ghi trong spec mục 3.1, phần tablet/mobile khác desktop không bị tranh cãi ở nghiệm thu. Mọi phần "đội tự sáng tạo ngoài mẫu" đều cần một dòng xác nhận tương tự.

---
*Hết lessons. Tổng Điều Phối nạp các bài học này vào dự án tiếp theo của đội.*
