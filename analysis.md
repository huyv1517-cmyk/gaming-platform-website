# ANALYSIS — Đối chiếu 3 chiều Spec ↔ Plan ↔ Tasks (phạm vi 2 trang)

> Bước 6 Analyze — Kiểm Toán Viên · Đội Agent Code · Ngày soạn: 2026-12-06
> Phạm vi đối chiếu: **2 trang** theo quyết định PO 2026-12-06 (trang 1 = game1, trang 2 = game2 — thay C4-a cũ).
> Tài liệu đối chiếu: `spec.md` (mục 5 + 5.1 bản thật) · `plan.md` (đã cập nhật 2 trang) · `tasks.md` (14 task) · căn cứ gốc: `figma-notes.md`, `clarifications.md`, `checklist.md`, `reference-notes.md`.
> Kết luận nhanh: **không còn lệch/thiếu/thừa nào ở mức chặn Implement.** Còn 2 việc đồng bộ tài liệu (đã thành task T12) và 3 khoảng trống dữ liệu từ khâu đọc Figma (xử lý bằng nguyên tắc "không bịa", ghi ở mục 4 — không phải đoán mò).

---

## 1. Chiều 1 — Spec có gì, Plan + Tasks có làm không? (thiếu)

### 1.1. Trang 1 (game1) — spec mục 5, S1–S10

| Section spec | Plan xử lý | Task thực hiện | Kết quả |
|---|---|---|---|
| S1 Header + thanh icon dọc | Plan mục 2, 3 #18, 5, 7 (E7/E8) | T03 (icon), T04, T05, T07, T08 | ✅ Đủ |
| S2 Hero (tay cầm vàng/cam) | Plan mục 3 #1, 7 (E2/E3/E4) | T03, T04, T05, T08 | ✅ Đủ |
| S3 Hai ảnh lớn | Plan mục 3 #2–3 | T03, T04, T05 | ✅ Đủ |
| S4 Trending Games (4 card) | Plan mục 3 #4–7, 7 (E5) | T03, T04, T05, T08 | ✅ Đủ |
| S5 Ảnh Ghost + chữ (Services) | Plan mục 3 #8 | T03, T04, T05 | ✅ Đủ |
| S6 Tiêu đề giữa + mô tả | Plan mục 1 (trong cấu trúc trang) | T04, T05 | ✅ Đủ |
| S7 Video + checklist 4 mục | Plan mục 3 #9, 7 (E6) | T03, T04, T05, T07, T08 | ✅ Đủ |
| S8 Our Recent Projects (6 ảnh) | Plan mục 3 #10–15 | T03, T04, T05 | ✅ Đủ |
| S9 Watermark tay cầm + topographic | Plan mục 3 #16–17 | T03, T05 | ✅ Đủ |
| S10 Footer 4 cột + MXH + copyright | Plan mục 3 #18, 7 | T03, T04, T05 | ✅ Đủ |

### 1.2. Trang 2 (game2) — spec mục 5.1, P2-1–P2-8

| Section spec | Plan xử lý | Task thực hiện | Kết quả |
|---|---|---|---|
| P2-1 Header dùng chung | Plan mục 1 (header/footer dùng chung + quy ước sửa đồng bộ), mục 8 #1 (test khớp 2 trang) | T04b (sao chép + đổi active/link), T01 (test khớp) | ✅ Đủ |
| P2-2 Hai card lớn "John smash" | Plan mục 3 #19, 7.1 | T03 (2 ảnh neon), T04b, T05b, T08 | ✅ Đủ |
| P2-3 Hai cột văn bản | Plan mục 7.1 | T04b, T05b | ✅ Đủ |
| P2-4 Our Recent Projects (dùng chung S8) | Plan mục 7.1 (tái dùng markup + ảnh + CSS của S8) | T04b (tái dùng), không cần task ảnh/CSS riêng | ✅ Đủ — tái dùng là có chủ đích, không phải thiếu task |
| P2-5 Contact us (breadcrumb + tiêu đề cam, không form) | Plan mục 7.1 | T04b, T05b | ✅ Đủ |
| P2-6 Bản đồ thế giới + ghim đỏ | Plan mục 3 #20, **7.1 (SVG thuần + ghim % + dự phòng dot-matrix)**, R10 | T03 (SVG outline), T05b (định vị ghim + pulse), T06 (co tỉ lệ) | ✅ Đủ |
| P2-7 Testimonials 3 card | Plan mục 3 #21, 7.1 (avatar chữ cái, sao 4.5 SVG) | T04b, T05b, T08 | ✅ Đủ (1 dữ kiện chưa chắc — xem mục 4) |
| P2-8 Footer dùng chung | Như P2-1 | T04b, T01 | ✅ Đủ |
| Liên kết qua lại 2 trang bằng menu | Plan mục 1, 2, 8 #1 | T04b, T01 (test link đích), T11 (kiểm tay) | ✅ Đủ |

### 1.3. Yêu cầu ngang (không thuộc section)

| Yêu cầu spec | Plan | Task | Kết quả |
|---|---|---|---|
| Giống mẫu 80–90% (C2-b), ưu tiên giống mẫu (C10-a) | Plan mục 5 (token màu), mục 9 | T09 (rà + lập danh sách sai lệch) | ✅ |
| Ảnh thay thế hợp giấy phép (C3-d) + ghi nguồn | Plan mục 3 (21 mục) | T03 + SOURCES.md, T11 kiểm | ✅ |
| Font Fontshare (C8-a), mở offline được (C9-a) | Plan mục 4 (self-host woff2 nguyên bản) | T02 | ✅ |
| Hiệu ứng mức vừa (C7-b), không thừa hiệu ứng | Plan mục 7 + 7.1 (E1–E9, danh sách không làm) | T08 | ✅ |
| Responsive tự thiết kế 1024/768/480 | Plan mục 6 (gồm quy tắc riêng trang 2) | T06 | ✅ |
| 11 tiêu chí nghiệm thu đo được (spec mục 8) | Plan mục 8 (test tĩnh + kiểm tay cho 2 trang) | T01 (viết & khóa), T11 (chạy + Converge) | ✅ |
| Comment tiếng Việt, không framework/backend/host công khai | Plan mục 1, 8 #5 | T05/T05b/T07 (comment), T01 (quét chuỗi cấm) | ✅ |

**Kết luận chiều 1: 0 mục thiếu.**

---

## 2. Chiều 2 — Plan/Tasks có gì ngoài Spec không? (thừa)

| Mục trong plan/tasks | Có trong spec không | Xử lý |
|---|---|---|
| Responsive tablet/mobile (gập lưới, hamburger, ẩn icon dọc) | Có — spec mục 3.1 (PO xác nhận đội tự thiết kế) | ✅ Không phải thừa |
| Hiệu ứng E1–E9 (reveal, magnetic, pulse…) | Có — spec mục 3.1 + C7-b | ✅ Không phải thừa |
| Avatar testimonials dạng vòng chữ cái đầu | Spec chỉ ghi card có tên/sao/chức danh; figma-notes không mô tả avatar | ⚠️ **Thừa có kiểm soát:** là giải pháp thay thế khi dữ kiện avatar không có (tránh ảnh chân dung người thật) — đã ghi là sai lệch dự kiến cho Converge (plan mục 3 #21, T09). Giữ lại, không coi là vi phạm |
| Màu ghim đỏ `--pin` ngoài hệ đen–xám–cam | Spec mục 5.1 ghi bản đồ có ghim đỏ | ✅ Đúng mẫu, không phải thừa |
| Pattern của reference-notes: pricing nổi bật, form newsletter dính, marquee, counter, tab lọc, CTA banner trên footer, wordmark khổng lồ | **Không** có trong mẫu Figma | ✅ Đã **loại chủ động** ở plan mục 7 — không task nào làm các mục này. Đây là điểm từng có nguy cơ "thừa" lớn nhất và đã được xử lý |
| Section giả định cũ của spec (Categories, Pricing, Testimonials ở trang 1, form Newsletter) | Đã xoá khỏi spec mục 5 | ✅ Không còn task/plan nào bám theo |
| `page-2.html`, task T04b/T05b | Có — quyết định PO 2026-12-06, spec mục 5.1 | ✅ Là phạm vi chính thức, **không còn là mở rộng ngoài phạm vi** |

**Kết luận chiều 2: 0 mục thừa trái spec; 1 mục thừa có kiểm soát (avatar chữ cái) đã ghi nhận minh bạch.**

---

## 3. Chiều 3 — Thứ tự & phụ thuộc trong Tasks có vô lý không?

- **Đúng quy chế:** T01 (Bước 7, viết & **khóa** test) đứng trước mọi task code Bước 8; T11 (Bước 9 Converge) đứng cuối, không sửa test khi Converge thiếu mục.
- **Chuỗi chính hợp lý:** T03 (ảnh) → T04 (HTML trang 1) → T05 (CSS trang 1); T04b cần T04 (sao chép header/footer) — không thể song song hoàn toàn với T04, tasks đã ghi đúng phụ thuộc này; T05b cần cả T04b lẫn T05 (token/layout chung) — đúng.
- **Song song hợp lệ:** T02 ∥ T03 (font ∥ ảnh, khác tài nguyên); T07 ∥ T05/T06 (khác file); T05b ∥ T06/T07.
- **Điểm nghẽn đã biết:** T08 chạm cả CSS và JS nên xếp sau T05/T05b/T07 — đúng, tránh 2 agent sửa cùng file. T09 là vòng rà soát duy nhất trước Converge, tuân thủ giới hạn 3 vòng sửa/task rồi leo thang (ghi trong T09).
- **Rủi ro phụ thuộc còn lại:** header/footer dùng chung nhưng HTML tĩnh không có include → nguy cơ sửa lệch 2 trang. Đã phòng bằng: quy ước ở plan mục 1 + test khớp header/footer ở T01 + rủi ro R9 trong plan. Đủ chặt.

**Kết luận chiều 3: thứ tự khả thi, không có phụ thuộc vòng tròn hay task "mồ côi" (mọi task đều truy được về 1 mục plan + 1 mục spec).**

---

## 4. Điểm mơ hồ gốc rễ — ghi rõ, KHÔNG tự đoán (để Tổng Điều Phối xử lý)

Ba khoảng trống dưới đây **không phải** do spec/plan/tasks mâu thuẫn nhau, mà do dữ liệu gốc từ khâu đọc Figma (figma-notes tự ghi đọc được ~95%). Đội không bịa thêm; cách xử lý hiện tại và đường vòng về Clarify như sau:

1. **Tên người thứ nhất trong Testimonials bị cắt** ("…liezh Robert") — plan/tasks chốt hiển thị theo phần đọc được + ghi sai lệch. Nếu PO muốn tên chính xác 100% thì đây là việc **đọc lại Figma** (không phải câu hỏi sở thích cho PO) → đề xuất Tổng Điều Phối cho kiểm tra lại frame game2 khi Implement (trong T09), trước Converge.
2. **Danh sách menu đầy đủ** — figma-notes ghi "Home, About us, Portfolio, …" (còn mục chưa liệt kê hết). Plan/tasks làm theo các mục đã đọc được. Cùng xử lý như mục 1: đối chiếu lại Figma ở T09, không tự thêm/bớt mục menu.
3. **Vị trí chính xác của các ghim trên bản đồ + hình dạng avatar testimonials** — figma-notes chỉ ghi "nhiều ghim đỏ" và không mô tả avatar. Plan xử lý trong biên 80–90% (6–8 ghim rải lục địa, avatar chữ cái). Đây là **quyết định trong biên độ giống đã duyệt (C2-b)**, không cần vòng Clarify — trừ khi PO nâng yêu cầu giống lên trên 90%, khi đó phải quay lại Cổng Clarify để chốt lại C2.

**Không phát hiện điểm mơ hồ nào làm thay đổi phạm vi/công nghệ/nghiệm thu** đến mức phải dừng đội để vòng về Clarify ngay. Nếu ở T09 việc đọc lại Figma cho kết quả khác figma-notes ở mức section (thêm/bớt section), đó mới là điểm bắt buộc vòng về Clarify/Spec trước khi code tiếp.

---

## 5. Lệch tài liệu nhỏ đã phát hiện & cách xử lý

| # | Lệch | Mức độ | Xử lý |
|---|---|---|---|
| L1 | Spec mục 1/3/4/7 vẫn tham chiếu số câu Clarify cũ (hiệu ứng "C6", font "C7", mở file "C8", ảnh "C3" thì đúng) trong khi clarifications.md thật là C7/C8/C9; spec mục 7 còn ánh xạ cta.gallery vào "S7 Pricing, S9 Newsletter" — các section không còn tồn tại | Nhỏ — gây nhầm khi tra cứu, không đổi phạm vi (nội dung quyết định đã được plan/tasks dùng đúng bản clarifications.md) | Đã thành **task T12** (đồng bộ số câu + cập nhật mục 7 của spec). Không chặn Implement |
| L2 | Checklist bản đầu ghi điều kiện A4 "chờ quyết game2" | Đã hết hiệu lực sau quyết định PO 2026-12-06 | Đã sửa checklist: A4 = ĐẠT, tổng kết còn 2 điều kiện (B3 màu/font ước lượng, C2→T12) |
| L3 | Tiêu đề plan/tasks bản đầu ghi "(game1)" / "phạm vi chỉ game1" | Đã hết hiệu lực | Đã sửa toàn bộ sang 2 trang trong lần cập nhật này (kiểm bằng tìm kiếm chuỗi "chỉ game1/ngoài phạm vi" — xem mục 6) |

---

## 6. Kiểm tra cuối của Kiểm Toán Viên

- Đã rà soát lại cả 4 file sau cập nhật: không còn câu nào coi game2 là "ngoài phạm vi / chờ PO quyết" trong spec, plan, tasks (các câu còn nhắc C4-a đều ghi rõ đã bị quyết định 2026-12-06 thay thế).
- Số liệu nhất quán giữa các file: trang 1 = 10 section (S1–S10) · trang 2 = 8 mục (P2-1–P2-8) · ảnh = 21 mục (plan mục 3) · hiệu ứng = 9 (E1–E9) · task = 14 (T01–T12 gồm T04b, T05b) · breakpoint = 3 (1024/768/480) · tiêu chí nghiệm thu = 11.
- **Khuyến nghị của Kiểm Toán Viên: THAM MƯU đạt — chuyển sang Bước 7 (T01 viết & khóa test) được.** Hai việc T12 và đọc-lại-Figma-ở-T09 chạy song song, không chặn.

---
*Hết analysis. Theo quy chế: nếu PO/ Tổng Điều Phối không phản đối các xử lý ở mục 2 và 4, đội sang THỰC THI từ T01.*
