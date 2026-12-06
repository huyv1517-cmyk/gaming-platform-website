# SPEC — Website Gaming Platform theo mẫu Figma

> Bước 1 Specify — Thư Ký Spec · Đội Agent Code
> Ngày soạn: 2026-12-06 · PO: kasuke · Trạng thái: **BẢN NHÁP CHỜ PO DUYỆT (Cổng 1)**
> ⚠️ Đọc mục 0 trước: phần lớn nội dung Figma CHƯA kiểm chứng được. Mọi mục gắn nhãn **[GIẢ ĐỊNH]** là suy đoán theo thể loại "gaming platform landing page", KHÔNG phải sự thật đã thấy trong file Figma.

---

## 0. Kết quả truy cập Figma (ghi trung thực)

Link PO cung cấp:
`https://www.figma.com/design/Q3r4tImJ55MtxZqfrhieP1/Gaming-platform---Website-designing---FREE---Community-?node-id=0-1&p=f&t=JaLaw8t6G6wpJ7qJ-0`
Tên file (theo PO và theo slug trong link): **"Gaming platform - Website designing - FREE - Community"**

| Cách thử | Kết quả |
|---|---|
| `browser.open` trực tiếp link Figma | **THẤT BẠI** — công cụ fetch bị từ chối / không tới được nguồn, không trả HTTP status. Không kết luận được file có công khai hay không; chỉ kết luận được là *công cụ đọc trang của đội không đọc được Figma* (Figma là ứng dụng web nặng JavaScript/canvas, trang fetch dạng text thường không lấy được nội dung thiết kế). |
| `browser.search` theo file ID `Q3r4tImJ55MtxZqfrhieP1` | **Không có kết quả nào về đúng file này.** |
| `browser.search` theo tên + thể loại | Chỉ ra các template gaming **KHÁC** (eSports Figma Template, Gameco, PlayOn, Knight…) — **không dùng** các template này làm căn cứ cho spec, tránh nhầm lẫn. |

**Những gì ĐÃ biết chắc:**
- Tên file Figma và link (do PO cung cấp).
- Đây là mẫu thiết kế website cho một nền tảng game (gaming platform), thuộc nhóm file Community miễn phí của Figma.
- PO yêu cầu: code bằng **HTML/CSS/JS**, thành **website hoàn chỉnh**.
- PO chỉ thêm 6 nguồn tham khảo hiệu ứng (mục 7).

**Những gì CHƯA thấy được (không tự đoán):**
- Số trang (page) và số frame/artboard trong file; tên từng trang.
- Bố cục, thứ tự và nội dung từng section.
- Văn bản (headline, đoạn mô tả, nhãn nút) — kể cả ngôn ngữ gốc trên mẫu.
- Màu sắc, mã màu, font chữ, kích thước, khoảng cách.
- Hình ảnh/minh hoạ/icon/logo trong mẫu và việc có xuất (export) được assets hay không.

**Rào cản cần PO xử lý (điều kiện để spec chốt chính xác):** PO cần cung cấp ít nhất một trong các thứ sau — xem câu hỏi C1 trong `clarifications.md`:
1. Chụp màn hình (screenshot) toàn bộ từng trang trong Figma (cuộn/chụp full frame), hoặc
2. Xuất file Figma / xuất PDF / xuất ảnh PNG từng frame, hoặc
3. Mở quyền xem công khai (Anyone with the link can view) và xác nhận lại, để Tổng Điều Phối thử mở bằng trình duyệt trực tiếp (live browser) ở bước sau.

> Hệ quả: spec này viết theo khung section phổ biến của landing page gaming **[GIẢ ĐỊNH]** để PO dễ duyệt/sửa. Khi có ảnh chụp hoặc file xuất, Thư Ký Spec sẽ cập nhật spec thành bản khớp 1-1 với mẫu trước khi sang Plan.

---

## 1. Mục tiêu

- Dựng lại thiết kế "Gaming platform" từ Figma thành **một website tĩnh hoàn chỉnh**, chạy được bằng HTML/CSS/JS thuần, mở xem được trên máy của PO.
- Website phải giống mẫu ở mức PO chốt trong Clarify (mặc định gợi ý: bám sát bố cục + màu + thứ tự section của mẫu; chi tiết xem câu C2).
- Áp dụng hiệu ứng/chuyển động tham khảo từ các nguồn PO đưa (mục 7) ở mức PO chốt (câu C7).

## 2. Người dùng

- **Người xem cuối [GIẢ ĐỊNH]:** game thủ / người quan tâm nền tảng game — đối tượng mà mẫu thiết kế hướng tới.
- **Người nghiệm thu:** PO kasuke — mở file trên máy Windows của mình, so với mẫu Figma, duyệt qua các cổng của quy trình 9 bước.

## 3. Phạm vi

### 3.1. LÀM (trong phạm vi)
- Code **HTML/CSS/JS thuần** (1 bộ file tĩnh, cấu trúc dự kiến chốt ở bước Plan): **2 trang theo mẫu — trang 1 (game1) là trang chính `index.html`, trang 2 (game2) là trang thứ hai** — đầy đủ các section ở mục 5. **Cập nhật phạm vi 2026-12-06: PO quyết định LÀM CẢ frame game2 thành trang 2, thay cho C4-a cũ (chỉ 1 trang).** Header/footer dùng chung cho 2 trang, menu có liên kết qua lại giữa 2 trang.
- Responsive: hiển thị đúng trên desktop, tablet và mobile (tiêu chí đo ở mục 8). **PO xác nhận 2026-12-06: mẫu Figma CHƯA có responsive (chỉ có bản desktop) — đội TỰ thiết kế responsive cho tablet/mobile** (gập lưới, menu mobile, co chữ/hình theo breakpoint 768px và 375px); bản mobile/tablet khác desktop là đúng yêu cầu, không tính là lệch mẫu khi Converge.
- Hiệu ứng cơ bản bằng CSS/JS thuần: hover nút/card, hiệu ứng xuất hiện khi cuộn (scroll reveal), menu mobile, các micro-interaction tham khảo 60fps.design — trong giới hạn mức hiệu ứng PO chọn (câu C7).
- Hình ảnh: theo phương án PO chọn ở câu C3 (xuất từ Figma / ảnh placeholder có ghi rõ / ảnh miễn phí đúng giấy phép / AI tạo).
- Font: theo phương án PO chọn ở câu C8 (mặc định gợi ý: font miễn phí thương mại từ Fontshare hoặc Google Fonts gần nhất với mẫu).

### 3.2. KHÔNG LÀM (ngoài phạm vi)
- **Không** dùng framework/thư viện build (không React/Vue/Tailwind/Bootstrap, không Node/npm) — trừ khi PO đổi ý ở Clarify.
- **Không** có backend, cơ sở dữ liệu, đăng nhập/đăng ký thật, thanh toán thật, giỏ hàng thật. Các nút CTA/form (nếu mẫu có) chỉ là giao diện + hành vi JS phía client (ví dụ hiện thông báo), không gửi dữ liệu đi đâu.
- **Không** sao chép nguyên văn nội dung/hình ảnh của các site tham khảo hiệu ứng (motionsites.ai, cta.gallery, footer.design, 60fps.design…) — chỉ học *cách làm hiệu ứng/bố cục*, không lấy tài sản của họ.
- **Không** đăng/host công khai website nếu PO chưa duyệt đích danh việc đăng (theo quy chế an toàn).
- **Không** tự ý thêm trang/section ngoài mẫu, trừ các phần PO đồng ý ở Clarify.

## 4. Công nghệ & ràng buộc kỹ thuật

- HTML5 ngữ nghĩa (semantic), CSS3 (Flexbox/Grid, CSS variables cho bảng màu), JavaScript thuần (ES6), **không phụ thuộc build step**.
- Mở được bằng cách: mở trực tiếp file `index.html` trên trình duyệt **hoặc** chạy server tĩnh đơn giản — phương án cuối do PO chọn ở câu C9.
- Tương thích: Chrome/Edge bản mới trên Windows (máy PO); kiểm tra thêm Firefox nếu PO yêu cầu.
- Toàn bộ comment trong code bằng **tiếng Việt** (theo thói quen của PO).
- Không dùng tài nguyên CDN bắt buộc để trang chạy (trừ font web nếu PO chọn phương án font online — khi đó phải có font dự phòng hệ thống khi mất mạng).

## 5. Cấu trúc trang / section

> ✅ **Đã cập nhật theo figma-notes 2026-12-06** — danh sách dưới đây là section THẬT của frame `game1` (1440 × 5356, trang chính) đã đọc được bằng trình duyệt trực tiếp (~95%), thay thế toàn bộ danh sách [GIẢ ĐỊNH] trước đây. Nguồn sự thật: `figma-notes.md`.
> ⚠️ **Đính chính so với bản giả định cũ:** trong thiết kế thật **KHÔNG có** Pricing/bảng giá, **KHÔNG có** Categories/thể loại riêng, **KHÔNG có** Features dạng lưới icon riêng, **KHÔNG có** form đăng ký/Newsletter, **KHÔNG có** Testimonials ở game1, **KHÔNG có** dải logo đối tác/thống kê (stats). Các mục giả định cũ S6 Categories, S7 Pricing, S9 CTA/Newsletter dạng form đã bị **loại bỏ**; pattern pricing/form của cta.gallery và split-band newsletter của footer.design trong `reference-notes.md` **không áp dụng** cho trang này (xem plan.md).

| # | Section (THẬT, theo thứ tự game1) | Nội dung trong mẫu | Ghi chú |
|---|---|---|---|
| S1 | Header / Thanh điều hướng + thanh icon dọc | Logo "Gamecamo{}" (icon kiểu Steam) bên trái; menu phải: Home (active), About us, Portfolio, …; thanh icon dọc mép trái (Steam, Home, shop, tay cầm, phim, live) | Thanh icon dọc là chi tiết đặc trưng, phải giữ; trên mobile đội tự xử lý (xem mục 3.1 responsive) |
| S2 | Hero | Dòng cam nhỏ "Proved By prodesigner"; tiêu đề "Work that we produce for our clients"; đoạn Lorem Ipsum; nút cam bo tròn "Get more details"; bên phải: tay cầm game kim loại vàng/cam lớn, nghiêng | Section quan trọng nhất về độ giống |
| S3 | Hai ảnh lớn kề nhau | 2 ảnh Fortnite cạnh nhau, có chữ "FORNITE CHAPITRE 3 - SAISON 5" | Ảnh gốc có bản quyền → thay thế theo C3-d (xem plan.md) |
| S4 | Currently Trending Games | Tiêu đề bên trái + nút cam "SEE ALL" bên phải; 4 card ngang, mỗi card: ảnh + "40 Followers" | Không có tên game/giá/rating trên card theo ghi chép |
| S5 | Section ảnh + chữ (Services) | Breadcrumb "Home > Services" (Services màu cam); ảnh lính mặt nạ đầu lâu (Ghost) bên trái; bên phải: Lorem Ipsum + nút cam "Read more" | Đây là khối giới thiệu duy nhất — không phải section Features riêng |
| S6 | Tiêu đề giữa trang + mô tả | Tiêu đề Lorem Ipsum canh giữa + đoạn mô tả ngắn | Section chuyển tiếp, ngắn |
| S7 | Section video + checklist | Trái: thumbnail FPS có nút Play tròn trắng ở giữa; phải: tiêu đề + mô tả + 4 mục checklist có tick xanh lá | Nút Play chỉ là giao diện (không có video thật trong phạm vi) |
| S8 | Our Recent Projects | Tiêu đề canh giữa; lưới ảnh 3 cột × 2 hàng (arcade neon, game thủ PC, PC RGB, TV "PLAY HAS NO LIMITS", sảnh arcade, máy arcade đỏ); nút "SEE ALL" bên dưới | 6 ảnh đều cần ảnh thay thế hợp giấy phép |
| S9 | Dải kết trang / watermark | Watermark tay cầm PlayStation mờ rất lớn trên nền topographic xám mờ + watermark chữ "camos" | Là họa tiết nền trang trí, không phải CTA/form |
| S10 | Footer | Nền đen; cột logo "CAMOS / LAB" + mô tả + "@Lorem"; cột About us (Zeus, Portfolio, Careers, Contact us); cột Contact us (Lorem + "+908 89097 890"); cột icon MXH tròn (Facebook/Instagram/Twitter/LinkedIn); dòng cuối "Copyright © 2022 prodesigner. All rights reserved" | Trình bày học theo footer.design ở mức cấu trúc, giữ đúng nội dung mẫu |

**Phong cách chung (áp cho mọi section):** nền đen gần tuyệt đối, chữ trắng, chữ phụ xám, điểm nhấn cam đậm (~#FA9021 / #DC7000, ước lượng bằng mắt — chưa có mã màu chính xác vì chưa có Dev Mode), font sans-serif tiêu đề đậm cỡ lớn, họa tiết nền topographic xám mờ. Hầu hết chữ nội dung trong mẫu là Lorem Ipsum mẫu — giữ nguyên theo C5-a.

**Số trang: 2 TRANG** — theo **quyết định cập nhật của PO ngày 2026-12-06: làm cả frame game2 thành TRANG 2** (ghi đè C4-a cũ "chỉ làm 1 trang"; đây là quyết định của PO, không phải đội tự mở rộng phạm vi).

### 5.1. Trang 2 — frame `game2` (1440 × 4155)

Header và Footer **dùng chung** với trang 1 (cùng mã, cùng style); menu của 2 trang đều có liên kết qua lại (trang 1 ↔ trang 2). Các section riêng của trang 2, theo đúng thứ tự trong figma-notes:

| # | Section trang 2 (THẬT, theo thứ tự game2) | Nội dung trong mẫu | Ghi chú |
|---|---|---|---|
| P2-1 | Header (dùng chung) | Giống game1: logo "Gamecamo{}", menu, thanh icon dọc | Mục menu đang đứng ở trang 2 được đánh dấu active phù hợp |
| P2-2 | Hai card lớn | 2 card: ảnh neon + tag cam "John smash" + ".5min" + tiêu đề/mô tả Lorem Ipsum | Card bài viết/nổi bật đầu trang 2 |
| P2-3 | Hai cột văn bản song song | 2 cột, mỗi cột: tiêu đề + đoạn Lorem Ipsum | — |
| P2-4 | Our Recent Projects | Giống game1: tiêu đề canh giữa + lưới ảnh 3 cột × 2 hàng + nút "SEE ALL" | **Dùng chung** lưới 6 ảnh và style với S8 trang 1 — không làm bộ ảnh thứ hai |
| P2-5 | Khối Contact us | Breadcrumb "Home > Contact us"; tiêu đề cam lớn + đoạn mô tả | Không có form liên hệ trong mẫu — không tự thêm form |
| P2-6 | Bản đồ thế giới | Nền đen, bản đồ thế giới màu xám, nhiều ghim (pin) đỏ | Cách làm bằng SVG/CSS thuần: xem plan.md mục riêng về trang 2 |
| P2-7 | Testimonials | Tiêu đề "Trusted by Thousands of Happy Customer"; 3 card: tên (…liezh Robert [bị cắt trong ghi chép], Yessica Christy, Kim Young Jou), 4.5 sao vàng, "CEO Of Company", đoạn Lorem | Tên card 1 bị cắt trong figma-notes — ghi vào analysis.md là điểm chưa chắc, giữ theo ghi chép, không bịa thêm |
| P2-8 | Footer (dùng chung) | Giống hệt footer game1 (S10) | Cùng mã HTML/CSS với trang 1 |

> Lưu ý nhất quán: Testimonials chỉ có ở trang 2 (không có ở game1) và khối Contact us ở trang 2 **không** kèm form — đính chính ở mục 5 phần game1 (không pricing/categories/newsletter form) vẫn giữ nguyên cho cả 2 trang.

## 6. Dữ liệu vào – ra

- **Đầu vào:** (a) link Figma (đã có); (b) ảnh chụp/file xuất/assets từ Figma — **chưa có, đang chờ PO**; (c) quyết định của PO ở các câu Clarify.
- **Đầu ra:** thư mục website tĩnh hoàn chỉnh trong thư mục dự án (cấu trúc chốt ở Plan; `index.html` cho trang 1/game1 và file trang 2 cho game2, dùng chung `css/`, `js/`, `assets/`), mở xem được ngay, 2 trang liên kết qua lại bằng menu; kèm ghi chú cách mở trong README của dự án ở bước Implement.
- **Dữ liệu động:** không có. Mọi nội dung là tĩnh, ghi trực tiếp trong HTML. Danh sách game/giá (nếu có) là dữ liệu mẫu tĩnh theo mẫu Figma, không lấy từ API.

## 7. Nguồn tham khảo hiệu ứng (PO cung cấp — chỉ tham khảo, không sao chép tài sản)

| Nguồn | Dùng để học | Áp vào |
|---|---|---|
| motionsites.ai | Hiệu ứng/chuyển động tổng thể của trang | Toàn trang, mức theo câu C7 |
| cta.gallery | Thiết kế CTA nổi bật — học pattern nút bấm (pattern khối bảng giá / phần đăng ký chỉ học ở mức pattern, KHÔNG áp dụng vì thiết kế thật không có Pricing/Newsletter — xem đính chính mục 5) | Các nút CTA thật có trong mẫu: S2 (nút "Get more details" ở hero), S4 + S8 (nút "SEE ALL"), S5 (nút "Read more") |
| fontshare.com | Font miễn phí dùng thương mại | Toàn trang (câu C8) |
| footer.design | Mẫu chân trang đáng học | S10 (và P2-8 — footer dùng chung ở trang 2) |
| studio.motionsites.ai | Ý tưởng tuỳ biến thiết kế bằng AI trên trình duyệt | Chỉ tham khảo ý tưởng, không phải công cụ bắt buộc |
| 60fps.design | Micro-interaction và chuyển động mượt từ app hàng đầu | Hover, chuyển section, menu |

## 8. Tiêu chí nghiệm thu ĐO ĐƯỢC

Nghiệm thu tại bước 9 Converge, đối chiếu từng mục:

1. **Đủ section:** 100% section đã chốt trong spec bản cuối đều có mặt, đúng thứ tự, ở **cả 2 trang** (trang 1: S1–S10; trang 2: P2-1–P2-8, trong đó header/footer dùng chung); menu 2 trang liên kết qua lại bấm được; không thiếu, không thừa section ngoài spec.
2. **Độ giống mẫu:** PO so sánh trực quan bản web (ở bề rộng 1440px) với ảnh chụp Figma: bố cục, màu chủ đạo, thứ tự khối khớp mẫu; sai lệch (nếu có do thiếu assets) phải được liệt kê trước trong báo cáo, không để PO tự phát hiện.
3. **Chạy thuần tĩnh:** mở `index.html` (hoặc server tĩnh theo câu C9) trên Chrome/Edge máy PO → trang hiển thị đầy đủ, **0 lỗi đỏ trong Console** liên quan tới file của dự án.
4. **Không framework:** mã nguồn không chứa React/Vue/Tailwind/Bootstrap/npm; chỉ HTML/CSS/JS thuần (kiểm bằng tìm kiếm trong thư mục dự án).
5. **Responsive:** kiểm ở 3 bề rộng 1440px (desktop), 768px (tablet), 375px (mobile): không tràn ngang (không có thanh cuộn ngang ngoài ý muốn), chữ không bị cắt, menu mobile mở/đóng được.
6. **Tương tác JS hoạt động:** mọi phần tử tương tác đã chốt (menu mobile, scroll reveal, hover, nút CTA/form giả lập…) bấm/thao tác được và cho phản hồi nhìn thấy được; form (nếu có) không gửi dữ liệu ra ngoài.
7. **Hiệu ứng đúng mức đã chọn:** hiệu ứng thuộc đúng mức PO chọn ở câu C7 (nhẹ / vừa / nhiều); trang vẫn cuộn mượt, không giật lag rõ rệt trên máy PO.
8. **Hình ảnh:** 100% vị trí hình trong mẫu đều có hình (thật từ Figma hoặc placeholder đã ghi rõ nguồn/loại trong báo cáo); không có ô ảnh vỡ (broken image).
9. **Font & chữ:** font hiển thị đúng phương án câu C8; nội dung chữ đúng ngôn ngữ PO chọn ở câu C5, không còn chữ lorem ipsum sót lại ở bản cuối.
10. **Footer & CTA:** footer và các khối CTA trình bày đúng bố cục mẫu (sau đối chiếu), liên kết chân trang bấm được (liên kết chưa có trang đích thì trỏ `#` và ghi chú trong báo cáo).
11. **Comment tiếng Việt:** các file CSS/JS chính có comment tiếng Việt ở các khối chính.

## 9. Giả định đang dùng (PO sửa ở Clarify thì spec cập nhật)

- A1. Mẫu là landing page 1 trang cuộn dài cho nền tảng game. **[GIẢ ĐỊNH]**
- A2. Nội dung chữ trên mẫu là tiếng Anh. **[GIẢ ĐỊNH — chưa thấy mẫu]**
- A3. Tông màu mẫu là tối (dark theme) kiểu gaming phổ biến. **[GIẢ ĐỊNH — chưa thấy mẫu]**
- A4. PO chỉ cần website tĩnh xem được trên máy mình, chưa cần host công khai. **[GIẢ ĐỊNH]**
- A5. Assets trong mẫu Figma có thể không xuất được (file Community, quyền xem) → cần phương án ảnh thay thế (câu C3).

---
*Hết spec bản nháp. Bước tiếp theo theo quy chế: PO duyệt Cổng 1 + trả lời các câu hỏi trong `clarifications.md` (Cổng 2), sau đó mới sang Bước 3 Plan.*

---

## Phụ lục — Đồng bộ tài liệu T12 (2026-12-06, thực hiện cùng đợt Bước 7/T01)

Theo điều kiện C2 của `checklist.md` và mục L1 của `analysis.md`, đã sửa các tham chiếu sai trong spec này cho khớp `clarifications.md` thật (hiệu ứng = **C7**, font = **C8**, mở file = **C9**, ảnh = C3, ngôn ngữ = C5 — các số này vốn đã đúng ở plan/tasks):

1. Mục 1: "mức PO chốt (câu C6)" → **C7** (hiệu ứng).
2. Mục 3.1: hiệu ứng "câu C6" → **C7**; font "câu C7" → **C8**.
3. Mục 4: cách mở file "câu C8" → **C9**.
4. Mục 7 (bảng nguồn tham khảo): motionsites "mức theo câu C6" → **C7**; fontshare "câu C7" → **C8**; footer.design ghi rõ áp cho cả P2-8 (footer dùng chung trang 2).
5. Mục 7, dòng cta.gallery: **sửa ánh xạ** — bản cũ ghi áp vào "S2, S7, S9" kèm "khối bảng giá, phần đăng ký", nhưng S7/S9 hiện tại là section video/watermark và thiết kế thật **không có Pricing/Newsletter** (đính chính mục 5). Nay ánh xạ đúng vào các nút CTA thật: S2 "Get more details", S4 + S8 "SEE ALL", S5 "Read more"; pattern bảng giá/đăng ký chỉ học ở mức pattern, không áp dụng.
6. Mục 8: tiêu chí 3 "theo câu C8" → **C9**; tiêu chí 7 "câu C6" → **C7**; tiêu chí 9 "câu C7" → **C8**.

**Điểm phát hiện thêm (chưa tự sửa, chờ QA/PO qua cổng Bước 7):** tiêu chí 9 còn câu "không còn chữ lorem ipsum sót lại ở bản cuối" — mâu thuẫn với C5-a (giữ Lorem Ipsum như mẫu) và figma-notes. Bộ test khóa ở Bước 7 (`tests/test-plan.md` mục 2) đi theo C5-a; đề xuất QA sửa câu chữ của tiêu chí 9 khi qua cổng, Kỹ Sư Test không tự ý đổi tiêu chí nghiệm thu.
