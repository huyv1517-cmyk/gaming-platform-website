# TEST PLAN — Website Gaming Platform (2 trang: game1 + game2)

> Bước 7 Test — Kỹ Sư Test · Đội Agent Code · Ngày soạn: **2026-12-06**
> Nhiệm vụ: task **T01** trong `tasks.md` — viết và **KHÓA** bộ test TRƯỚC khi code (Bước 8).
> Căn cứ viết test: **tiêu chí nghiệm thu spec.md mục 8** (11 tiêu chí) + 8 nhóm kiểm trong `plan.md` mục 8 + cấu trúc section `spec.md` mục 5/5.1 + `figma-notes.md`. Test viết từ spec, KHÔNG viết từ code (code chưa tồn tại).
> Trạng thái: **ĐÃ KHÓA** — xem `tests/LOCKED.md` (hash SHA-256 của `check_site.py`).

---

## 1. Bộ test gồm những gì

| Thành phần | File | Vai trò |
|---|---|---|
| Test tự động (tĩnh) | `tests/check_site.py` | Python stdlib thuần (`html.parser`, `os`, `re`), 20 mục kiểm KT-01…KT-20, chạy trên thư mục `site/` |
| Kế hoạch kiểm tay | Chính file này, mục 4 | 12 mục M1…M12 thực hiện ở Bước 9 Converge (T11) — những thứ máy không kiểm được: console, hiển thị thật ở 3 bề rộng, thao tác bấm, độ giống trực quan |
| Hồ sơ khóa test | `tests/LOCKED.md` | Hash SHA-256 + quy định không sửa test từ Bước 8 |

**Cách chạy test tự động:**

```bash
cd gaming-platform-website
python3 tests/check_site.py            # mặc định kiểm thư mục site/ cạnh tests/
python3 tests/check_site.py <đường_dẫn_site_tuỳ_chọn>
```

- Mã thoát: `0` = đạt toàn bộ · `1` = còn mục chưa đạt.
- Test chạy được ngay cả khi `site/` chưa tồn tại hoặc mới có một phần: từng mục báo FAIL kèm chi tiết, **không crash** (đã kiểm chứng với site trống và site rác dở dang — xem mục 5).

---

## 2. Ánh xạ kiểm tra tự động → tiêu chí nghiệm thu (spec mục 8)

| Mã | Kiểm tra | Ánh xạ tiêu chí / căn cứ |
|---|---|---|
| KT-01 | Cấu trúc `site/` đủ: `index.html`, `page-2.html`, `css/style.css`, `css/responsive.css`, `js/main.js`, thư mục `assets/`, `SOURCES.md` | Plan mục 2 · nền của tiêu chí 3, 8 |
| KT-02 | Trang 1 đủ mốc section `<!-- S1 -->`…`<!-- S10 -->` đúng thứ tự | **Tiêu chí 1** · spec mục 5 |
| KT-03 | Trang 2 đủ mốc `<!-- P2-2 -->`…`<!-- P2-7 -->` đúng thứ tự + có `<header>` (P2-1) và `<footer>` (P2-8) | **Tiêu chí 1** · spec mục 5.1 |
| KT-04 | Khối `<header>` và `<footer>` của 2 trang khớp nhau sau chuẩn hoá (bỏ qua class `active`, `aria-current`, href menu) | **Tiêu chí 1** · plan mục 1, rủi ro R9 |
| KT-05 | Menu trang 1 có link sang `page-2.html`, menu trang 2 có link về `index.html`, file đích tồn tại | **Tiêu chí 1 + 10** |
| KT-06 | 0 tham chiếu nội bộ vỡ: mọi `src`/`href`/`poster` trong HTML và `url()`/`@import` trong CSS đều trỏ tới file tồn tại | **Tiêu chí 3 + 8** |
| KT-07 | Mọi `<img>` ở cả 2 trang có `alt` không rỗng; mỗi trang có ít nhất 1 ảnh | **Tiêu chí 8** |
| KT-08 | Mọi file ảnh trong `site/assets/` và mọi ảnh được `<img>` dùng đều có tên trong `SOURCES.md` | **Tiêu chí 8** · C3-d |
| KT-09 | Cả 2 trang có `<html lang>`, `<title>`, `<meta name="viewport" content="width=device-width...">` | **Tiêu chí 5** (nền kỹ thuật) |
| KT-10 | Cả 2 trang đủ thẻ ngữ nghĩa `header/main/footer/nav` | Spec mục 4 · **tiêu chí 3** |
| KT-11 | Không framework/CDN: (a) thẻ nạp tài nguyên không trỏ http(s) ngoài, không chứa chuỗi cấm; (b) quét chuỗi cấm (`react`, `vue`, `tailwind`, `bootstrap`, `jquery`, `cdn.`…) trong code đã loại comment; (c) không `package.json`/`node_modules`/file `.jsx/.tsx/.vue` | **Tiêu chí 4** |
| KT-12 | CSS có `:root`, `--bg`, `--text`, `--accent` và mã màu `#FA9021` + `#DC7000` | Plan mục 5 · **tiêu chí 2** (màu chủ đạo khớp mẫu trong biên ước lượng) |
| KT-13 | CSS có `@font-face`, `Clash Display`, `Satoshi` và fallback hệ thống (`system-ui`/`Segoe UI`) | C8-a · **tiêu chí 9** |
| KT-14 | `responsive.css` có đủ 3 `@media` breakpoint `1024px`, `768px`, `480px` | Plan mục 6 · **tiêu chí 5** |
| KT-15 | `main.js` có `IntersectionObserver` + xử lý `reveal` + dấu vết menu mobile (`hamburger`/`menu-toggle`… trong JS hoặc HTML) + `classList.toggle` + `addEventListener` | **Tiêu chí 6** · hiệu ứng E1, E7 |
| KT-16 | `prefers-reduced-motion` xuất hiện trong CSS **và** trong JS | Hiệu ứng E9 · **tiêu chí 7** |
| KT-17 | Chuỗi khóa trang 1 xuất hiện: `Gamecamo`, `prodesigner`, "Work that we produce for our clients", "Get more details", "Currently Trending Games", "40 Followers", "SEE ALL", "Read more", "Services", "Our Recent Projects", "Lorem Ipsum is simply", "CAMOS", "+908 89097 890", "Copyright © 2022 prodesigner" | **Tiêu chí 1 + 2 + 9** · figma-notes game1 |
| KT-18 | Chuỗi khóa trang 2 xuất hiện: "John smash", ".5min", "Contact us", "Trusted by Thousands of Happy Customer", "Yessica Christy", "Kim Young Jou", "liezh" (tên card 1 theo đúng phần đọc được), "CEO Of Company", "Our Recent Projects", "SEE ALL" | **Tiêu chí 1 + 2 + 9** · figma-notes game2 |
| KT-19 | Không chuỗi placeholder cấm (`TODO`, `FIXME`, `placeholder.jpg`, `placehold.co`, `picsum`…) trong HTML/CSS/JS — **Lorem Ipsum của mẫu được phép** (giữ theo C5-a) | **Tiêu chí 8 + 9** · plan mục 8 #8 |
| KT-20 | Comment tiếng Việt có trong cả 3 file chính (`style.css`, `responsive.css`, `main.js`) + có file font `.woff2` trong `assets/fonts/` | **Tiêu chí 11** · C8-a |

### Ánh xạ ngược: 11 tiêu chí spec → được kiểm ở đâu

| Tiêu chí spec mục 8 | Kiểm tự động | Kiểm tay (mục 4) |
|---|---|---|
| 1. Đủ section 2 trang, đúng thứ tự, menu qua lại | KT-02, KT-03, KT-04, KT-05, KT-17, KT-18 | M3 |
| 2. Độ giống mẫu 80–90% ở 1440px | KT-12, KT-17, KT-18 (kiểm gián tiếp: màu + chữ khóa) | **M8** (đối chiếu trực quan — phần chính) |
| 3. Chạy thuần tĩnh, 0 lỗi Console | KT-01, KT-06, KT-10 (nền) | **M1** (console — phần chính), M11 |
| 4. Không framework | KT-11 | — |
| 5. Responsive 1440/768/375, không tràn ngang, menu mobile chạy | KT-09, KT-14 | **M2, M4** (phần chính) |
| 6. Tương tác JS hoạt động | KT-15 | **M3, M4, M5** (phần chính) |
| 7. Hiệu ứng đúng mức C7-b, cuộn mượt | KT-16 | **M6, M7** (phần chính) |
| 8. Hình ảnh đủ, không ảnh vỡ, có ghi nguồn | KT-06, KT-07, KT-08, KT-19 | M1, M8 |
| 9. Font & chữ đúng phương án | KT-13, KT-17, KT-18 | M12 |
| 10. Footer & CTA đúng bố cục, link bấm được | KT-04, KT-05 | M10 |
| 11. Comment tiếng Việt | KT-20 | — |

> ⚠️ **Điểm cần QA/PO lưu ý về tiêu chí 9:** câu cuối của tiêu chí 9 trong spec viết "không còn chữ lorem ipsum sót lại ở bản cuối" — **mâu thuẫn** với C5-a (giữ nguyên tiếng Anh + Lorem Ipsum như mẫu) và figma-notes (hầu hết nội dung mẫu là Lorem). Bộ test này đi theo C5-a + figma-notes: KT-17 còn *yêu cầu* có chuỗi "Lorem Ipsum is simply" như mẫu, KT-19 chỉ cấm placeholder ngoài Lorem. Đã ghi chú ở cuối spec.md trong đợt đồng bộ T12 để QA xử lý khi qua cổng Bước 7 — Kỹ Sư Test **không tự ý sửa tiêu chí nghiệm thu**.
>
> Ghi chú phạm vi kiểm tay: tiêu chí 6 nhắc "form (nếu có)" — thiết kế thật **không có form** (figma-notes), nên phần form không áp dụng.

---

## 3. Phần kiểm TỰ ĐỘNG vs phần kiểm TAY — phân chia

- **Tự động (20 mục KT):** mọi thứ đếm được bằng máy — cấu trúc, thứ tự section, link vỡ, alt, nguồn ảnh, meta, chuỗi cấm framework/CDN, breakpoint, biến màu, chuỗi chữ khóa, comment tiếng Việt. Chạy lại được bất cứ lúc nào, kết quả khách quan.
- **Kiểm tay (12 mục M):** mọi thứ cần mắt người/trình duyệt thật — console, hiển thị ở 3 bề rộng, thao tác bấm thật, độ giống trực quan so với Figma, chuyển động có mượt không. Thực hiện ở Bước 9 (T11), ghi kết quả vào `converge-report.md`.

---

## 4. Checklist kiểm TAY (thực hiện ở Converge — T11)

| Mã | Việc kiểm | Đạt khi | Tiêu chí |
|---|---|---|---|
| M1 | Mở `site/index.html` và `site/page-2.html` trên Chrome/Edge (mở trực tiếp file), xem tab Console | **0 lỗi đỏ** liên quan file của dự án ở cả 2 trang | 3, 8 |
| M2 | Đổi bề rộng cửa sổ/Device Toolbar thành **1440 / 768 / 375** ở cả 2 trang | Không tràn ngang, chữ không bị cắt, ảnh không vỡ layout ở cả 3 mức × 2 trang | 5 |
| M3 | Bấm menu qua lại: trang 1 → trang 2 → trang 1; bấm các mục menu còn lại | Chuyển trang đúng file, mục `active` đổi đúng trang đang đứng | 1, 6 |
| M4 | Ở bề rộng ≤768: bấm nút hamburger | Menu mở/đóng được, icon đổi trạng thái, bấm 1 mục thì menu đóng | 5, 6 |
| M5 | Bấm nút Play ở S7 (trang 1); bấm/hover các nút CTA ("Get more details", "SEE ALL", "Read more") | Play hiện lớp thông báo giả lập (không nhúng video ngoài, không gửi dữ liệu); CTA có phản hồi nhìn thấy được (hover lift/glow) | 6 |
| M6 | Bật `prefers-reduced-motion` (DevTools Rendering hoặc cài đặt OS) rồi tải lại 2 trang | Scroll-reveal/magnetic/pulse tắt hoặc giảm rõ rệt; nội dung vẫn đọc đủ (không bị ẩn vì reveal chưa kích hoạt) | 7 |
| M7 | Cuộn chậm toàn trang ở cả 2 trang trên máy thật | Cuộn mượt, không giật lag rõ rệt; hiệu ứng đúng mức "vừa" C7-b, không thừa hiệu ứng ngoài E1–E9 | 7 |
| M8 | Đối chiếu trực quan bản web ở 1440px với figma-notes + ảnh chụp Figma, từng section 2 trang | Bố cục/màu/thứ tự khớp trong biên 80–90%; mọi sai lệch còn lại đã có trong danh sách sai lệch của T09 | 2 |
| M9 | Trang 2: co/giãn bề rộng khi đang ở khối bản đồ thế giới | Bản đồ co đúng tỉ lệ, ghim đỏ không lệch vị trí tương đối so với lục địa | 1, 5 |
| M10 | Bấm thử link ở footer 2 trang + kiểm khối CTA | Link có đích thì đi đúng; link chưa có đích trỏ `#` và đã ghi chú trong README/báo cáo | 10 |
| M11 | Ngắt mạng rồi mở lại site bằng `file://` | Trang vẫn hiển thị đủ, font self-host chạy (hoặc fallback hệ thống), không phụ thuộc CDN | 3, 9 |
| M12 | Nhìn thực tế font chữ tiêu đề/body ở 2 trang | Tiêu đề ra chất Clash Display, body ra Satoshi (hoặc fallback đã ghi nhận); chữ không vỡ dấu/không lỗi font | 9 |

---

## 5. Kết quả chạy thử ở Bước 7 (test-first)

**Lần chạy chính thức:** 2026-12-06 · lệnh `python3 tests/check_site.py` trên thư mục dự án (site/ chưa tồn tại):

- **Kết quả: FAIL — 0/20 mục đạt · 20/20 mục chưa đạt · exit code = 1.**
- Từng mục FAIL đều kèm lý do rõ ràng ("Thư mục site/ CHƯA TỒN TẠI", "Chưa có file HTML của trang 1"…) — đúng hành vi yêu cầu của T01: *script chạy được và báo lỗi đúng trên thư mục site chưa có gì*.
- **FAIL ở giai đoạn này là ĐÚNG quy trình test-first**: test viết từ spec và khóa trước, Bước 8 code tới khi bộ test này xanh toàn bộ. Không được sửa test để cho qua.

**Chạy kiểm độ bền (bổ sung):** chạy test với 1 thư mục site rác dở dang (HTML thiếu thẻ đóng, ảnh trỏ file không tồn tại, thiếu page-2/CSS/JS): test vẫn chạy hết 20 mục, báo 2/20 đạt · 18/20 chưa đạt · exit code = 1, **không crash, không traceback**.

---

## 6. Quy định khóa test (tóm tắt — bản đầy đủ ở LOCKED.md)

- Từ Bước 8, **không ai được sửa/xoá** `tests/check_site.py` và các ánh xạ trong file này.
- Muốn đổi test: quay lại **Bước 7**, qua **cổng QA**, cập nhật hash trong `LOCKED.md` và ghi lý do.
- Ở Bước 9, nếu Converge phát hiện thiếu mục: vòng về task Implement tương ứng để sửa **code**, không sửa test.

---
*Hết test plan. Bước tiếp theo: Tổng Điều Phối tuyên bố khóa test (LOCKED.md), sau đó Bước 8 bắt đầu từ T02/T03.*
