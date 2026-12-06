# GHI CHÉP FIGMA — đọc bằng trình duyệt trực tiếp 2026-12-06

> Nguồn: Tổng Điều Phối mở file Figma sau khi PO mở quyền view. Đọc được ~95%, KHÔNG cần đăng nhập, chế độ view-only, không sửa gì trong file.
> File: "Gaming platform - Website designing (FREE) (Community)"
> Hạn chế: không xem được tên font và mã màu chính xác (cần Dev Mode/inspect); màu dưới đây là ước lượng bằng mắt.

## Cấu trúc file
- Pages: COVER (không có nội dung dùng được) và PAGE 1.
- PAGE 1 có đúng 2 frame, đều rộng 1440px:
  - `game1` (node 12-434): 1440 × 5356 — TRANG CHÍNH
  - `game2` (node 69-2): 1440 × 4155 — trang thứ hai
- Phong cách chung: nền đen gần tuyệt đối, chữ trắng, chữ phụ xám, điểm nhấn cam đậm (~#FA9021 / #DC7000, ước lượng), font sans-serif tiêu đề đậm cỡ lớn. Họa tiết nền topographic xám mờ + watermark chữ "camos" rất lớn. Hầu hết chữ nội dung là Lorem Ipsum mẫu.

## Frame game1 (trang chính) — thứ tự section
1. Header: logo "Gamecamo{}" (icon kiểu Steam) bên trái; menu phải: Home (active), About us, Portfolio, ... Thanh icon dọc mép trái (Steam, Home, shop, tay cầm, phim, live).
2. Hero: dòng cam nhỏ "Proved By prodesigner"; tiêu đề "Work that we produce for our clients"; đoạn Lorem Ipsum; nút cam bo tròn "Get more details"; bên phải là tay cầm game kim loại vàng/cam lớn, nghiêng.
3. Hai ảnh lớn kề nhau (ảnh Fortnite, có chữ "FORNITE CHAPITRE 3 - SAISON 5").
4. Currently Trending Games: tiêu đề trái + nút cam "SEE ALL" phải; 4 card ngang, mỗi card ảnh + "40 Followers".
5. Section ảnh + chữ: ảnh lính mặt nạ đầu lâu bên trái; phải là Lorem Ipsum + nút cam "Read more". Breadcrumb "Home > Services" (Services màu cam).
6. Tiêu đề giữa trang (Lorem Ipsum) + mô tả ngắn.
7. Section video: thumbnail FPS có nút Play tròn trắng ở giữa (trái); phải: tiêu đề + mô tả + 4 mục checklist tick xanh lá.
8. Our Recent Projects: tiêu đề giữa + lưới ảnh 3 cột × 2 hàng (arcade neon, game thủ PC, PC RGB, TV "PLAY HAS NO LIMITS", sảnh arcade, máy arcade đỏ) + nút "SEE ALL".
9. Cuối trang: watermark tay cầm PlayStation mờ lớn trên nền topographic.
10. Footer đen: cột logo "CAMOS / LAB" + mô tả + "@Lorem"; cột About us (Zeus, Portfolio, Careers, Contact us); cột Contact us (Lorem + "+908 89097 890"); cột icon MXH tròn (Facebook/Instagram/Twitter/LinkedIn); dòng cuối "Copyright © 2022 prodesigner. All rights reserved".

## Frame game2 (trang thứ hai) — khác biệt chính
- Header giống game1.
- Hai card lớn: ảnh neon + tag cam "John smash" + ".5min" + tiêu đề/mô tả Lorem.
- Hai cột văn bản song song (tiêu đề + Lorem).
- Our Recent Projects: giống game1 (cùng lưới 6 ảnh).
- Breadcrumb "Home > Contact us"; tiêu đề cam lớn + mô tả.
- Bản đồ thế giới nền đen, bản đồ xám, nhiều ghim đỏ.
- Testimonials: "Trusted by Thousands of Happy Customer"; 3 card (tên: ...liezh Robert [bị cắt], Yessica Christy, Kim Young Jou; 4.5 sao vàng; "CEO Of Company"; Lorem).
- Footer giống game1.

## Những gì KHÔNG có trong thiết kế (đính chính spec giả định)
- KHÔNG có Pricing/bảng giá, KHÔNG có Features/Categories riêng, KHÔNG có form đăng ký/newsletter, KHÔNG có giỏ hàng/thanh toán.
- → Spec mục 5 (S6 Categories, S7 Pricing, S9 CTA/Newsletter dạng form) phải sửa theo ghi chép này ở bước Plan/Analyze.

## Quyết định phạm vi đang có hiệu lực (PO duyệt Cổng 2)
- C4 ĐÃ SỬA (PO quyết 2026-12-06): làm CẢ 2 trang — trang 1 = game1, trang 2 = game2 (thay cho C4-a ban đầu chỉ 1 trang).
- Responsive: mẫu chỉ có desktop 1440px — đội tự thiết kế responsive (PO xác nhận 2026-12-06).
- Ảnh trong mẫu là ảnh game có bản quyền (Fortnite, CoD...) — khi code, theo C3-d: ưu tiên ảnh miễn phí giấy phép gần nhất / ảnh thay thế tương tự, ghi rõ trong báo cáo, không hotlink tài sản gốc.
