# CLARIFICATIONS — Website Gaming Platform theo mẫu Figma

> Bước 2 Clarify — Thám Tử Mơ Hồ · Đội Agent Code
> Ngày soạn: 2026-12-06 · Trạng thái: **PO ĐÃ DUYỆT (Cổng 2, 2026-12-06)**
> Quyết định của PO: "Theo gợi ý hết — tôi mở quyền view, đội tự thử mở Figma" → C1-c, còn lại theo mặc định gợi ý: C2-b (~80–90%) · C3-d · C4-a (1 trang) · C5-a (giữ tiếng Anh) · C6-a · C7-b (hiệu ứng vừa) · C8-a (Fontshare) · C9-a (mở file trực tiếp) · C10-a (ưu tiên giống mẫu)
> Cách trả lời nhanh: ghi mã câu + chữ cái phương án, ví dụ `C1-a, C2-b, C3-c…`. Câu nào PO không trả lời, đội sẽ dùng phương án **gợi ý (mặc định)** được in đậm.

---

## ⚠️ Việc cần PO làm trước (không phải câu hỏi trắc nghiệm)

Đội đã thử đọc link Figma bằng công cụ fetch và tìm kiếm web: **không đọc được nội dung file** (Figma chạy bằng canvas/JavaScript, công cụ đọc trang text bị chặn; tìm kiếm cũng không có dữ liệu về đúng file này). Vì vậy đội **chưa thấy** bố cục, chữ, màu, hình trong mẫu. Các câu dưới đây — đặc biệt C1 — là điều kiện để đội code khớp mẫu thay vì đoán mò.

---

## Nhóm A — Truy cập mẫu & tài sản (assets) — QUAN TRỌNG NHẤT

### C1. PO cung cấp nội dung Figma cho đội bằng cách nào?
- **a) (Gợi ý) Chụp màn hình toàn bộ từng trang/frame trong Figma rồi gửi vào chat** — nhanh nhất, đội đối chiếu trực quan được ngay.
- b) Xuất file từ Figma (Export PNG/PDF từng frame, hoặc tải file .fig) rồi gửi cho đội — chính xác nhất, kèm được cả thông số.
- c) Mở quyền "Anyone with the link can view" trên file Figma và báo lại, để Tổng Điều Phối thử mở bằng trình duyệt trực tiếp ở bước sau (chưa chắc chắn đọc được hết, nhưng thử được).
- d) Kết hợp a + b: chụp màn hình để đối chiếu + xuất assets (hình, icon, logo) để dùng thật.

### C2. Mức độ giống Figma yêu cầu là bao nhiêu?
- a) Giống tối đa có thể (~95–100%): đúng bố cục, màu, khoảng cách, chữ — tốn thời gian nhất, bắt buộc phải có assets/số đo từ Figma (đi cùng C1-b hoặc C1-d).
- **b) (Gợi ý) Giống về bố cục + màu + tinh thần (~80–90%)**: section nào ra section đó, màu và thứ tự khớp, chi tiết nhỏ (khoảng cách, bóng đổ) cho phép xê dịch — cân bằng tốc độ/độ giống.
- c) Chỉ lấy ý tưởng (~50–60%): cùng chủ đề gaming và các section chính, còn lại đội tự thiết kế lại cho đẹp/mượt.

### C3. Nếu không xuất được hình ảnh từ Figma, lấy hình từ đâu?
- a) Đội dùng ảnh game/nhân vật miễn phí có giấy phép rõ ràng (ví dụ Unsplash/Pexels) gần với mẫu nhất.
- b) Đội tạo hình bằng AI theo mô tả của mẫu.
- c) Dùng khối màu/gradient + icon làm placeholder, ghi rõ "chỗ này chờ ảnh thật", PO bổ sung sau.
- **d) (Gợi ý) Kết hợp: ưu tiên assets xuất từ Figma (nếu C1 cho phép); phần nào thiếu thì dùng a, và ghi rõ trong báo cáo phần nào là ảnh thay thế.**

## Nhóm B — Phạm vi & nội dung

### C4. Làm 1 trang hay nhiều trang?
- **a) (Gợi ý) Chỉ trang chủ (landing page) như phần lớn mẫu Figma dạng này** — nếu mẫu có nhiều trang thì các mục menu trỏ `#` hoặc cuộn tới section.
- b) Làm tất cả các trang có trong file Figma (cần PO cho biết/cung cấp đủ các trang qua C1; thời gian tăng tương ứng số trang).
- c) Trang chủ + một số trang chính PO chỉ định (PO ghi tên các trang).

### C5. Nội dung chữ: giữ nguyên hay dịch?
- **a) (Gợi ý) Giữ nguyên tiếng Anh như mẫu** (đúng với thiết kế gốc; khán giả gaming thường dùng tiếng Anh).
- b) Dịch toàn bộ sang tiếng Việt.
- c) Giữ tiêu đề tiếng Anh, phần mô tả dịch tiếng Việt.
- *Lưu ý: phương án nào cũng cần đội thấy được chữ gốc trên mẫu qua C1 trước.*

### C6. Tên thương hiệu / logo / tên game trên mẫu xử lý sao?
- **a) (Gợi ý) Giữ nguyên như mẫu** (đây là bản dựng lại để xem/học, chưa phải thương hiệu thật của PO).
- b) Thay bằng tên thương hiệu của PO (PO ghi tên + có logo thì gửi kèm).
- c) Đổi thành tên trung tính do đội đề xuất.

## Nhóm C — Hiệu ứng & kỹ thuật

### C7. Mức hiệu ứng/chuyển động (tham khảo motionsites.ai, cta.gallery, 60fps.design) tới đâu?
- a) Nhẹ: chỉ hover + hiện dần khi cuộn (scroll reveal), trang tĩnh là chính.
- **b) (Gợi ý) Vừa: thêm chuyển động mượt cho hero, card nghiêng/phóng nhẹ khi hover, menu mobile có hiệu ứng, CTA nổi bật kiểu cta.gallery — vẫn giữ trang nhẹ, cuộn mượt.**
- c) Nhiều: hiệu ứng gần mức motionsites.ai (parallax, chuyển cảnh, con trỏ tuỳ biến…) — đẹp nhưng nặng, tốn thời gian và dễ giật trên máy yếu.
- *Ghi chú: các site tham khảo chỉ để học cách làm hiệu ứng/bố cục/footer/font, đội không sao chép nội dung hay tài sản của họ.*

### C8. Font chữ dùng phương án nào?
- **a) (Gợi ý) Font miễn phí thương mại từ Fontshare (theo nguồn PO đưa), chọn font gần nhất với font trong mẫu; nếu mẫu dùng font khác hẳn thì đội báo lại trước khi chốt.**
- b) Google Fonts gần nhất với mẫu.
- c) Đúng font trong mẫu bằng mọi giá (chỉ khả thi nếu biết tên font qua C1 và font đó miễn phí/được phép dùng).

### C9. PO sẽ mở/xem thử website bằng cách nào?
- **a) (Gợi ý) Chỉ cần mở file `index.html` trực tiếp trên máy Windows của PO (nháy đúp là xem)** — đội sẽ đóng gói để mở offline được như vậy.
- b) Đội chạy thử và gửi link xem trước (host tạm) cho PO mở trên trình duyệt/điện thoại.
- c) Cả hai: file mở offline + link xem trước.
- d) PO muốn đưa lên hosting/domain thật sau này — ghi nhận để Plan chừa đường, **chưa làm trong nhiệm vụ này**.

## Nhóm D — Ưu tiên khi phải đánh đổi

### C10. Nếu không đạt được mọi thứ cùng lúc, PO ưu tiên thứ tự nào?
- **a) (Gợi ý) Giống mẫu > hiệu ứng > tốc độ hoàn thành.**
- b) Hiệu ứng mượt/ấn tượng > giống mẫu > tốc độ.
- c) Xong nhanh để xem thử > giống mẫu > hiệu ứng (làm bản v1 nhanh, tinh chỉnh sau).

---

## Tổng hợp mặc định nếu PO chỉ nói "cứ làm theo gợi ý"

`C1-a (vẫn cần PO gửi ảnh chụp) · C2-b (~80–90%) · C3-d · C4-a (1 trang) · C5-a (giữ tiếng Anh) · C6-a (giữ tên mẫu) · C7-b (hiệu ứng vừa) · C8-a (Fontshare) · C9-a (mở file trực tiếp) · C10-a (ưu tiên giống mẫu)`

> Lưu ý: riêng **C1 không có mặc định thay thế được** — nếu chưa có ảnh chụp/file xuất từ Figma, đội chỉ có thể code theo giả định (đã đánh dấu trong spec.md) và độ giống mẫu sẽ không kiểm chứng được ở bước Converge.
