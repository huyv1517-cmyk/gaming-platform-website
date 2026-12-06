# CONVERGE REPORT — Website Gaming Platform (Bước 9, task T11)

> Thẩm Định Viên · Đội Agent Code · Ngày: 2026-12-06
> Nguyên tắc: Thẩm Định Viên **tự chạy lại, tự kiểm lại**, không chỉ tin báo cáo của Coder.
> Sản phẩm đối chiếu: `site/` (index.html = game1, page-2.html = game2) ↔ `spec.md` mục 8 (11 tiêu chí) + `figma-notes.md` + `plan.md`.

## Kết luận tổng

**ĐẠT CÓ SAI LỆCH CHẤP NHẬN ĐƯỢC** — trong biên giống mẫu 80–90% mà PO đã duyệt (C2-b).

- Bộ test khóa: **20/20 đạt, exit code 0** khi Thẩm Định Viên tự chạy lại; hash của file test **khớp** hồ sơ khóa (mục 1).
- Không phát hiện thiếu sót nghiêm trọng nào trái spec; **không cần quay lại Implement**.
- Các sai lệch còn lại đều đã được liệt kê trước ở README mục 6 (kế thừa ở mục 4) — đúng yêu cầu của tiêu chí 2 là "sai lệch phải được liệt kê trước, không để PO tự phát hiện".
- Một phần kiểm tay (nhìn trực tiếp trên trình duyệt thật) nằm ngoài khả năng công cụ của Thẩm Định Viên — đã phân tách rõ ở mục 3 và để lại cho PO khi mở file. Kết luận trên dựa trên toàn bộ bằng chứng kiểm được bằng máy; nếu PO mở file và thấy lỗi hiển thị ở các mục M để lại, đó là căn cứ để mở vòng Implement mới — không sửa test.

---

## 1. Kiểm chứng độc lập bộ test khóa (Bước 7)

| Việc | Kết quả thật (tự chạy ngày 2026-12-06) |
|---|---|
| Chạy `python3 tests/check_site.py` | **20/20 mục đạt (KT-01…KT-20 PASS) · 0 mục chưa đạt · exit code = 0** |
| SHA-256 của `tests/check_site.py` (tự tính) | `131e708ef97a81f87066dee2c68815a89b054d78df81b5a54e60e72e304176c7` |
| Đối chiếu `tests/LOCKED.md` | **KHỚP 100%** — bộ test không bị sửa/xoá từ Bước 8 tới nay, đúng quy chế khóa test |
| Kiểm phụ ngoài bộ test | `node --check site/js/main.js` → cú pháp JS hợp lệ; parse HTML bằng `html.parser` cả 2 trang không lỗi cấu trúc; 17/17 file ảnh mở và giải mã được bằng PIL (đều là JPEG thật, có kích thước cụ thể); 5/5 file font có chữ ký `wOF2` đúng định dạng |

---

## 2. Đối chiếu từng tiêu chí nghiệm thu (spec mục 8)

| # | Tiêu chí | Kết luận | Bằng chứng (tự kiểm) |
|---|---|---|---|
| 1 | Đủ section cả 2 trang, đúng thứ tự, menu qua lại | **ĐẠT** | KT-02 (đủ mốc S1–S10 đúng thứ tự), KT-03 (đủ P2-2…P2-7 + header/footer), KT-04 (header/footer 2 trang khớp nhau), KT-05 (menu có link index.html ↔ page-2.html, file đích tồn tại), KT-17/KT-18 (đủ chuỗi khóa 2 trang). Parse tay: mỗi trang có đúng 1 header/main/footer, 2 nav |
| 2 | Độ giống mẫu 80–90% ở 1440px, sai lệch liệt kê trước | **ĐẠT CÓ SAI LỆCH** (trong biên đã duyệt) | Phần kiểm được bằng máy: KT-12 (đúng biến màu #FA9021/#DC7000), KT-17/KT-18 (chữ khóa khớp figma-notes). Phần nhìn trực quan từng section = mục kiểm tay M8, để lại cho PO (mục 3). Danh sách sai lệch: mục 4 của báo cáo này |
| 3 | Chạy thuần tĩnh, 0 lỗi Console | **ĐẠT ở mức mã; console để PO xác nhận (M1)** | KT-01/KT-06/KT-10 đạt; quét tay: **không có** `src`/`href` nào trỏ http(s) ngoài trong cả 2 trang (chỉ có namespace SVG w3.org, không tải mạng); JS qua `node --check`. Máy của Thẩm Định Viên không có trình duyệt headless nên không tự xem được tab Console — xem mục 3 |
| 4 | Không framework | **ĐẠT** | KT-11: không React/Vue/Tailwind/Bootstrap/jQuery, không CDN bắt buộc, không package.json/node_modules/file .jsx/.tsx/.vue |
| 5 | Responsive 1440/768/375, không tràn ngang, menu mobile chạy | **ĐẠT ở mức mã; nhìn trực tiếp để PO (M2, M4, M9)** | KT-09 (lang/title/viewport đủ 2 trang), KT-14 (responsive.css có đủ @media 1024px, 768px, 480px — tự grep xác nhận 3 dòng @media); ảnh có `object-fit: cover` + tỉ lệ khung cố định nên không phá lưới |
| 6 | Tương tác JS hoạt động | **ĐẠT ở mức mã; thao tác thật để PO (M3, M4, M5)** | KT-15 (IntersectionObserver + reveal + menu mobile + classList.toggle + addEventListener); JS hợp lệ cú pháp; nút Play/CTA là phần tử thật trong HTML (2 button ở trang 1, 1 ở trang 2). Thiết kế thật không có form nên phần "form không gửi dữ liệu" không áp dụng |
| 7 | Hiệu ứng đúng mức C7-b (mức vừa), cuộn mượt | **ĐẠT ở mức mã; cảm nhận cuộn để PO (M6, M7)** | KT-16: `prefers-reduced-motion` có trong CSS (style.css dòng 363) **và** JS (main.js dòng 14, `matchMedia`); hiệu ứng giới hạn trong E1–E9 của plan, không có marquee/counter/tab/pricing (đã loại chủ động) |
| 8 | Hình ảnh đủ, không ảnh vỡ, có ghi nguồn | **ĐẠT** | KT-06 (0 tham chiếu nội bộ vỡ), KT-07 (trang 1: 15/15 img có alt; trang 2: 8/8), KT-08 (17/17 file ảnh có dòng trong SOURCES.md), KT-19 (không placeholder cấm). Tự kiểm thêm: **17/17 ảnh giải mã được bằng PIL**, tổng dung lượng ảnh ~1,24 MB (dưới mục tiêu 4–5 MB của plan), 14 ảnh trang 1 + 8 ảnh trang 2 có `loading="lazy"` cho ảnh dưới hero |
| 9 | Font & chữ đúng phương án C8-a/C5-a | **ĐẠT CÓ GHI NHẬN** (xem ghi chú Lorem bên dưới) | KT-13 (@font-face Clash Display + Satoshi + fallback system-ui/Segoe UI), KT-20 (5 file woff2 trong assets/fonts — tự kiểm chữ ký `wOF2` cả 5), KT-17/KT-18 (chữ khóa tiếng Anh đúng mẫu). Nhìn thực tế font render = M12 để PO |
| 10 | Footer & CTA đúng bố cục, link bấm được | **ĐẠT** | KT-04 (footer 2 trang khớp), KT-05 (link menu qua lại thật). Ghi chú theo đúng yêu cầu của tiêu chí: mỗi trang có **6 link `href="#"`** vì chưa có trang đích — 2 link cột About us (Zeus, Careers) và 4 icon mạng xã hội (Facebook, Instagram, Twitter, LinkedIn); các link còn lại trỏ trang/section thật (index.html, page-2.html, #trending, #projects, page-2.html#contact…) |
| 11 | Comment tiếng Việt ở các file chính | **ĐẠT** | KT-20: comment tiếng Việt đủ trong style.css, responsive.css, main.js |

### Ghi chú về tiêu chí 9 và Lorem Ipsum (vấn đề câu chữ của spec, KHÔNG phải lỗi code)

Câu cuối của tiêu chí 9 trong spec viết *"không còn chữ lorem ipsum sót lại ở bản cuối"* — câu này **mâu thuẫn** với quyết định C5-a đã duyệt (giữ nguyên tiếng Anh + Lorem Ipsum như mẫu) và với figma-notes (hầu hết nội dung mẫu vốn là Lorem Ipsum). Kỹ Sư Test ở Bước 7 đã nêu điểm này và bộ test khóa đi theo C5-a (KT-17 còn yêu cầu *phải có* chuỗi "Lorem Ipsum is simply" như mẫu). Thẩm Định Viên **thống nhất với cách xử lý đó**: sản phẩm giữ Lorem là **đúng quyết định đã duyệt**, không tính là lỗi code, không hạ kết luận vì mục này. Đề xuất sửa câu chữ spec ghi ở mục 5.

---

## 3. Kiểm tay M1–M12: đã làm được bằng máy vs để lại cho PO

Máy của Thẩm Định Viên **không có trình duyệt headless** (không có Chromium/Firefox/Playwright trên máy) nên các mục cần "mắt nhìn trình duyệt thật" không thực hiện được bằng công cụ. Phân tách trung thực:

### Đã kiểm bằng máy (bằng chứng thay thế tương đương)

| Mã | Cách kiểm bằng máy đã làm |
|---|---|
| M11 (ngắt mạng, mở file://) | Quét toàn bộ HTML/CSS/JS: 0 tham chiếu http(s) ngoài trong src/href/url nạp tài nguyên; mọi đường dẫn tương đối và trỏ tới file tồn tại (KT-06); font self-host có thật trên đĩa (5 file wOF2 hợp lệ) → cơ sở kỹ thuật của M11 đã đạt, chỉ còn thao tác tắt mạng thật |
| M1 (một phần) | JS qua `node --check`; HTML parse không lỗi; 0 link nội bộ vỡ — giảm thiểu khả năng lỗi đỏ Console, nhưng **không thay thế** việc nhìn Console thật |
| M9 (một phần) | Bản đồ trang 2 là SVG `viewBox="0 0 1000 500"` + 7 ghim `.map-pin` định vị bằng % (left/top %) trong page-2.html → về cấu trúc, ghim giữ nguyên vị trí tương đối khi co giãn; việc nhìn thực tế vẫn thuộc M9 bên dưới |
| M3/M10 (một phần) | Kiểm href bằng máy: link qua lại 2 trang và link section đều trỏ đích tồn tại; các link `#` đã liệt kê ở tiêu chí 10 |

### Để lại cho PO khi mở file (cần mắt người / trình duyệt thật)

| Mã | Việc PO cần nhìn | Thuộc tiêu chí |
|---|---|---|
| M1 | Mở cả 2 trang trên Chrome/Edge, nhìn tab Console có 0 lỗi đỏ không | 3, 8 |
| M2 | Thu bề rộng về 1440 / 768 / 375 ở cả 2 trang: không tràn ngang, chữ không bị cắt | 5 |
| M3 | Bấm menu qua lại trang 1 ↔ trang 2, mục active đổi đúng | 1, 6 |
| M4 | Ở bề rộng ≤768 bấm hamburger: menu mở/đóng, bấm 1 mục thì menu đóng | 5, 6 |
| M5 | Bấm nút Play (S7) và hover các nút CTA: Play hiện thông báo giả lập, CTA có lift/glow | 6 |
| M6 | Bật prefers-reduced-motion rồi tải lại: hiệu ứng tắt/giảm, nội dung vẫn đọc đủ | 7 |
| M7 | Cuộn chậm toàn trang 2 trang: mượt, không giật | 7 |
| M8 | Đối chiếu trực quan ở 1440px với Figma từng section — **đây là phần chính của tiêu chí 2** | 2 |
| M9 | Nhìn bản đồ khi co/giãn: ghim không lệch khỏi lục địa | 1, 5 |
| M10 | Bấm thử link footer/CTA trên trình duyệt thật | 10 |
| M12 | Nhìn font tiêu đề/body có ra chất Clash Display/Satoshi không | 9 |

---

## 4. Kiểm tra SOURCES.md và giấy phép

- **Đủ nguồn:** `site/assets/img/SOURCES.md` liệt kê đủ **17/17 file ảnh** (KT-08 xác nhận khớp), mỗi file có URL nguồn Unsplash + ghi chú vị trí/ghi chú thay thế; phần tử tự vẽ (topographic, watermark "camos", silhouette tay cầm S9, bản đồ P2-6, icon, sao, avatar chữ cái) được khai riêng là tự vẽ, không cần nguồn ngoài.
- **Font:** `site/assets/fonts/LICENSE-note.md` ghi rõ Clash Display + Satoshi của Indian Type Foundry qua Fontshare, ITF Free Font License, file nguyên bản không subset/convert (chỉ đổi tên file quản lý) — phù hợp ràng buộc giấy phép trong plan.
- **Không ảnh thương hiệu:** quét chuỗi trong HTML/CSS/JS của site — **không xuất hiện** Fortnite / Call of Duty / PlayStation / Epic Games / Steam / DualSense trong code hiển thị. Các tên này chỉ xuất hiện trong tài liệu (README, SOURCES.md) ở vai trò *giải thích ảnh gốc đã bị thay thế*, không nằm trên trang web.
- **Không hotlink:** mọi ảnh/font đều là file trong `site/assets/`; 0 URL ngoài được nạp khi mở trang (xem tiêu chí 3).

## 5. Danh sách sai lệch so với mẫu

### Kế thừa từ README mục 6 (đã liệt kê trước, Thẩm Định Viên xác nhận còn đúng)

1. Mã màu và font gốc là ước lượng (cam ~#FA9021/#DC7000) vì không có quyền Dev Mode/inspect trong Figma; màu tập trung ở biến `:root` nên chỉnh 1 chỗ.
2. Ảnh là ảnh thay thế generic của Unsplash — bố cục/vị trí/tông màu bám mẫu, nội dung không phải ảnh gốc có bản quyền.
3. Tay cầm hero: ảnh tay cầm generic nhuộm tông vàng–cam, không phải tay cầm kim loại vẽ riêng của mẫu (kế hoạch AI tạo đã đổi sang ảnh thật cho đồng nhất chất ảnh — đã ghi trong README).
4. Lính mặt nạ S5: ảnh lính tông tối của Unsplash thay nhân vật Ghost (CoD) và thay phương án AI tạo ban đầu.
5. Avatar testimonials là vòng tròn chữ cái đầu tên, không dùng ảnh chân dung người thật.
6. Tên người testimonial đầu tiên giữ đúng phần đọc được "liezh Robert" (bị cắt khi đọc Figma).
7. Menu gồm Home / About us / Portfolio / News / Contact us (phần menu trong mẫu bị cắt ở mép phải khi đọc); News và Contact us dẫn sang trang 2.
8. Ảnh project-2.jpg là ảnh dọc, được CSS cắt theo khung 4:3 khi hiển thị.

### Phát hiện bổ sung của Thẩm Định Viên (mức nhỏ, không ảnh hưởng kết luận)

9. Mỗi trang có 6 link footer `href="#"` chưa có đích (Zeus, Careers + 4 icon MXH) — đã được phép theo tiêu chí 10 với điều kiện ghi chú, và báo cáo này là nơi ghi chú đó (README chưa liệt kê riêng điểm này).
10. Hai ảnh có tỉ lệ gốc khác khung hiển thị (ghost-soldier.jpg dọc 1000×1500 hiển thị khung 4:5; hero-controller.jpg 1000×1106) — đều được xử lý bằng `object-fit: cover` nên không vỡ layout, nhưng PO đối chiếu trực quan (M8) nên để ý phần ảnh bị cắt ở hai vị trí này.

## 6. Đề xuất sửa câu chữ spec (không sửa trong Bước 9 — chờ cổng QA/PO)

Sửa câu cuối của **tiêu chí 9, spec mục 8** từ:

> "…không còn chữ lorem ipsum sót lại ở bản cuối."

thành câu khớp C5-a, ví dụ:

> "…nội dung chữ đúng như mẫu Figma (giữ nguyên tiếng Anh và cả Lorem Ipsum ở những chỗ mẫu dùng Lorem, theo C5-a); không có placeholder ngoài mẫu (TODO, ảnh placeholder…)."

Lý do: câu hiện tại mâu thuẫn với quyết định đã duyệt và với chính figma-notes; giữ nguyên sẽ làm mọi lần Converge sau đều "fail giả tạo". Việc sửa thuộc thẩm quyền cổng QA/PO theo quy chế đồng bộ tài liệu (như phụ lục T12 đã ghi), Thẩm Định Viên không tự sửa spec trong báo cáo này.

---

*Hết converge-report. Kết luận: ĐẠT CÓ SAI LỆCH CHẤP NHẬN ĐƯỢC — sẵn sàng bàn giao cho PO mở file kiểm các mục M ở mục 3.*
