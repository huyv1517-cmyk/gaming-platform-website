# README — Website Gaming Platform (bản dựng từ mẫu Figma)

Website tĩnh 2 trang dựng lại từ file Figma "Gaming platform - Website designing (FREE) (Community)"
bằng **HTML/CSS/JS thuần** — không framework, không cần cài đặt, không cần mạng khi xem.

## 1. Cách mở xem

- **Nháy đúp file `index.html`** trong thư mục này là xem được trang 1 (game1) trên Chrome/Edge.
- Sang **trang 2 (game2)**: bấm mục **News** hoặc **Contact us** trên menu, hoặc mở thẳng file `page-2.html`.
- Mọi đường dẫn đều tương đối nên mở bằng `file://` offline vẫn chạy đủ font/ảnh/hiệu ứng.

## 2. Cấu trúc file

```
site/
  index.html            ← trang 1 (game1): 10 section S1–S10
  page-2.html           ← trang 2 (game2): P2-1–P2-8, dùng chung header/footer với trang 1
  css/
    style.css           ← trình bày desktop + hiệu ứng (comment tiếng Việt theo khối)
    responsive.css      ← responsive tự thiết kế: breakpoint 1024 / 768 / 480
  js/
    main.js             ← menu hamburger, scroll-reveal, nút Play giả lập, magnetic CTA hero
  assets/
    fonts/              ← Clash Display + Satoshi dạng woff2 nguyên bản từ Fontshare (xem LICENSE-note.md)
    img/                ← 17 ảnh thay thế hợp giấy phép (xem SOURCES.md để biết nguồn từng ảnh)
  README.md             ← file này
```

## 3. Nguồn ảnh & font

- **Ảnh:** toàn bộ là ảnh miễn phí **Unsplash License** tải về máy (không hotlink), liệt kê từng file
  trong `assets/img/SOURCES.md`. Ảnh gốc trong mẫu là tài sản có bản quyền (Fortnite, Call of Duty,
  PlayStation) nên được thay bằng ảnh generic tương tự; chữ thương hiệu/slogan trên ảnh gốc đã bỏ.
- **Font:** Clash Display (tiêu đề) + Satoshi (nội dung) của Indian Type Foundry qua Fontshare,
  giấy phép ITF Free Font License (miễn phí thương mại), file woff2 **nguyên bản — không subset/convert**.

## 4. Cách chạy test

Từ thư mục dự án (`gaming-platform-website/`):

```bash
python3 tests/check_site.py
```

Kết quả kỳ vọng: **20/20 mục đạt, exit code 0**. Bộ test đã khóa ở Bước 7 (`tests/LOCKED.md`) —
không sửa test khi test đỏ, chỉ sửa code.

## 5. Ghi chú quan trọng

- **Chữ Lorem Ipsum là nguyên trạng mẫu Figma** (C5-a: giữ tiếng Anh + Lorem như mẫu), không phải lỗi sót nội dung.
- **Responsive là đội tự thiết kế** (mẫu chỉ có desktop 1440px): ≤1024 lưới gập 2 cột; ≤768 menu thành
  hamburger và **thanh icon dọc được ẩn** để tránh rối; ≤480 mọi lưới về 1 cột, nút hero full-width.
- **Bản đồ thế giới (trang 2) là SVG tự vẽ mức khái quát** (outline lục địa đơn giản hoá + ghim đỏ định vị %),
  không dùng ảnh/thư viện bản đồ ngoài.
- Nút Play ở mục video chỉ hiện thông báo giả lập — bản tĩnh không nhúng video.

## 6. Sai lệch so với mẫu (đã biết trước, trong biên giống 80–90% đã duyệt)

1. **Mã màu và font gốc là ước lượng** (cam ~#FA9021/#DC7000) vì không có quyền Dev Mode/inspect trong Figma;
   màu tập trung ở biến `:root` trong `style.css` nên sửa 1 chỗ là xong nếu cần chỉnh.
2. **Ảnh là ảnh thay thế generic** (xem mục 3) — bố cục/vị trí/tông màu bám mẫu, nội dung ảnh không phải ảnh gốc.
3. **Tay cầm hero:** mẫu là tay cầm kim loại vàng/cam dựng riêng; bản này dùng ảnh tay cầm generic của Unsplash
   đã nhuộm tông vàng–cam (kế hoạch ban đầu định tạo bằng AI — đổi sang ảnh thật cho đồng nhất chất ảnh toàn trang).
4. **Lính mặt nạ ở S5:** dùng ảnh lính tông tối của Unsplash thay cho phương án AI tạo và thay nhân vật Ghost (CoD).
5. **Avatar testimonials** là vòng tròn chữ cái đầu tên (theo plan), không dùng ảnh chân dung người thật.
6. **Tên người testimonial đầu tiên** giữ đúng phần đọc được trong Figma là "liezh Robert" (bị cắt khi đọc mẫu).
7. **Menu:** phần menu trong mẫu bị cắt ở mép phải khi đọc; bản này gồm Home / About us / Portfolio / News / Contact us,
   trong đó News và Contact us dẫn sang trang 2.
8. Ảnh `project-2.jpg` là ảnh dọc, được CSS cắt theo khung 4:3 khi hiển thị.
