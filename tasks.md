# TASKS — Website Gaming Platform (2 trang: game1 + game2)

> Bước 5 Tasks — Kế Hoạch Viên · Đội Agent Code · Ngày soạn: 2026-12-06 · **Đã cập nhật phạm vi 2 trang theo quyết định PO 2026-12-06**
> Căn cứ: `spec.md` mục 5 + 5.1 (bản thật theo figma-notes) + `plan.md` + `checklist.md`.
> Quy ước: mỗi task làm gọn trong **1 phiên agent** · cột "Song song" cho biết task chạy đồng thời được với task nào · **T01 (test) thuộc Bước 7 và phải XONG + KHÓA trước mọi task code (Bước 8)** theo quy chế · **phạm vi chính thức: 2 trang (game1 + game2)** theo quyết định PO 2026-12-06.

---

## Thứ tự thực thi tổng thể

```
Bước 7:  T01 (viết & khóa test — cả 2 trang)
            │
Bước 8:  T02 (font) ─┐
         T03 (ảnh cả 2 trang) ─► T04 (HTML trang 1) ─► T05 (CSS desktop trang 1) ─┐
                     │            │                                                 ├─► T06 (responsive 2 trang) ─► T09 (rà soát giống mẫu 2 trang) ─► T10 (README) ─► T11 (Converge, Bước 9)
                     │            └─► T04b (HTML trang 2) ─► T05b (CSS trang 2:    │
                     │                     bản đồ SVG + testimonials) ────────────┘
                     └─► T07 (JS hành vi, dùng chung 2 trang) ─► T08 (hiệu ứng, áp cả 2 trang)
Ngoài luồng chính: T12 (đồng bộ số câu spec) — không chặn các task còn lại
```

---

## T01 — Viết & KHÓA bộ test (Bước 7 · Kỹ Sư Test)
- **Phụ thuộc:** không (làm đầu tiên ở THỰC THI). **Song song:** không — cổng khóa test.
- **Việc:** viết `tests/test-plan.md` và `tests/check_site.py` (Python stdlib) đúng 8 nhóm kiểm trong plan mục 8, áp cho **cả 2 trang**: trang 1 đủ 10 section + trang 2 đủ 8 mục P2-1–P2-8 đúng thứ tự · header/footer 2 trang khớp nhau (trừ `active`/href menu) và menu có link qua lại 2 trang, file đích tồn tại · 0 link nội bộ vỡ · mọi `<img>` có alt + có dòng trong SOURCES.md · meta viewport + thẻ ngữ nghĩa ở cả 2 file HTML · quét chuỗi cấm framework/CDN bắt buộc · đủ 3 breakpoint trong responsive.css · các chuỗi chữ khóa của mẫu ở cả 2 trang (gồm "John smash", "Trusted by Thousands of Happy Customer") · không còn placeholder cấm. Thêm phần kiểm tay vào test-plan (console, 1440/768/375, hamburger/Play/CTA, chuyển trang qua menu, bản đồ co tỉ lệ, reduced-motion).
- **Xong khi:** script chạy được và **báo lỗi đúng** trên thư mục site chưa có gì (test đỏ là đúng ở giai đoạn này); test-plan liệt kê đủ 11 tiêu chí nghiệm thu của spec; Tổng Điều Phối tuyên bố **KHÓA test** — từ đây không sửa test, muốn đổi phải qua cổng QA quay lại Bước 7.

## T02 — Chuẩn bị font Fontshare (Bước 8)
- **Phụ thuộc:** T01 đã khóa. **Song song:** ✅ với T03.
- **Việc:** tải woff2 **nguyên bản, không subset/convert** từ Fontshare: Clash Display 600, 700 + Satoshi 400, 500, 700 → `site/assets/fonts/`; ghi giấy phép ITF vào `site/assets/fonts/LICENSE-note.md`; khai báo sẵn đoạn `@font-face` + fallback stack vào đầu `css/style.css` (phần khung do task này tạo, T05 hoàn thiện tiếp).
- **Xong khi:** đủ 5 file font đúng weight, mở thử 1 trang HTML tối thiểu thấy font hiển thị, không có file font bị chuyển đổi định dạng.

## T03 — Chuẩn bị toàn bộ ảnh thay thế (Bước 8)
- **Phụ thuộc:** T01 đã khóa. **Song song:** ✅ với T02; bàn giao theo từng phần cho T04.
- **Việc:** thực hiện bảng 21 mục trong plan mục 3: tải ảnh miễn phí (Unsplash/Pexels) cho 2 ảnh S3, 4 card S4, thumbnail S7, 6 ảnh S8, **thêm 2 ảnh neon cho 2 card lớn trang 2 (P2-2)** · tạo ảnh AI generic cho tay cầm hero (S2) và lính mặt nạ đầu lâu (S5) · tự vẽ SVG pattern topographic, silhouette tay cầm watermark (S9), bộ icon SVG (S1/S10), **file/đoạn SVG outline bản đồ thế giới cho trang 2 (P2-6, theo plan mục 7.1)**. Nén ảnh (tổng < 5 MB cho cả 2 trang), đặt tên file theo section (`hero-controller.png`, `duo-1.jpg`, `p2-card-1.jpg`…). Viết `site/assets/img/SOURCES.md` đủ từng file: nguồn, link, giấy phép/loại.
- **Xong khi:** đủ 100% vị trí ảnh của mẫu ở **cả 2 trang** có file tương ứng; SOURCES.md khớp 1-1 với thư mục ảnh; không có ảnh gốc Figma/ảnh thương hiệu (Fortnite/CoD/PlayStation) hay ảnh bản đồ có bản quyền trong thư mục.

## T04 — Dựng khung HTML 10 section (Bước 8)
- **Phụ thuộc:** T03 (ít nhất danh sách tên file ảnh chốt). **Song song:** ❌ (là xương sống cho T05–T08).
- **Việc:** viết `site/index.html`: thẻ ngữ nghĩa header/main/footer, meta viewport, comment mốc `<!-- S1 -->`…`<!-- S10 -->` theo đúng thứ tự spec mục 5, toàn bộ chữ tiếng Anh/Lorem đúng mẫu (gồm "Work that we produce for our clients", "Currently Trending Games", "Our Recent Projects", footer "Copyright © 2022 prodesigner…"), gắn đúng file ảnh/icon của T03, liên kết `css/style.css`, `css/responsive.css`, `js/main.js`. Nút Play, nút CTA là phần tử thật (`<button>`/`<a>`) chưa cần hiệu ứng.
- **Xong khi:** mở index.html thấy đủ 10 section đúng thứ tự với đủ chữ/ảnh (chưa cần đẹp); test tĩnh nhóm 1, 3 (phần HTML), 7 đạt.

## T04b — Dựng khung HTML trang 2 / game2 (Bước 8)
- **Phụ thuộc:** T04 (để sao chép header/footer dùng chung) + T03 (phần ảnh trang 2). **Song song:** ✅ với T05 (khác file, nhưng T05b cần cả hai).
- **Việc:** viết `site/page-2.html`: sao chép nguyên header (P2-1) và footer (P2-8) từ `index.html`, chỉ đổi mục menu `active` và đặt liên kết menu qua lại `index.html` ↔ `page-2.html`; dựng đủ các mục riêng theo thứ tự spec 5.1 với comment mốc `<!-- P2-2 -->`…`<!-- P2-7 -->`: 2 card lớn (ảnh neon + tag cam "John smash" + ".5min" + tiêu đề/mô tả Lorem), 2 cột văn bản song song, Our Recent Projects (**tái dùng nguyên markup + 6 ảnh của S8, không làm bộ mới**), khối Contact us (breadcrumb "Home > Contact us" + tiêu đề cam lớn + mô tả, **không thêm form**), khung bản đồ (chỗ đặt SVG + ghim — nội dung SVG hoàn thiện ở T05b/T03), Testimonials (3 card: avatar vòng chữ cái đầu, tên theo figma-notes, 4.5 sao, "CEO Of Company", Lorem). Liên kết cùng `css/style.css`, `css/responsive.css`, `js/main.js` bằng đường dẫn tương đối giống trang 1.
- **Xong khi:** mở page-2.html thấy đủ P2-1–P2-8 đúng thứ tự; bấm menu chuyển qua lại 2 trang được; test tĩnh nhóm 1 (phần trang 2), 3, 7 đạt.

## T05 — CSS desktop bám mẫu 1440px (Bước 8)
- **Phụ thuộc:** T04. **Song song:** ❌ với T06 (cùng hệ CSS), ✅ có thể song song T07 (khác file).
- **Việc:** hoàn thiện `css/style.css`: biến màu/token theo plan mục 5, layout từng section đúng mẫu (hero 2 cột, trending 4 cột, projects 3×2, thanh icon dọc cố định mép trái, footer 4 cột), họa tiết topographic + watermark "camos", kiểu chữ Clash Display/Satoshi, nút cam bo tròn/gradient cơ bản. Comment tiếng Việt theo khối.
- **Xong khi:** ở bề rộng 1440px, bố cục/màu/thứ tự khớp mẫu trong biên 80–90% (tự đối chiếu figma-notes + ảnh chụp Figma); không tràn ngang.

## T05b — CSS trang 2: bản đồ SVG + testimonials (Bước 8)
- **Phụ thuộc:** T04b + T05 (dùng chung token/layout của trang 1). **Song song:** ✅ với T06/T07.
- **Việc:** viết phần CSS riêng cho trang 2 trong `css/style.css` (khối comment "Trang 2"): layout 2 card lớn P2-2 (tag cam chồng ảnh), 2 cột văn bản P2-3, tiêu đề cam khối Contact P2-5; **bản đồ thế giới P2-6 theo plan mục 7.1**: SVG outline lục địa đơn giản hoá tô xám trên nền đen (hoặc dot-matrix dự phòng), 6–8 ghim đỏ định vị % + pulse nhẹ (tắt theo reduced-motion), khung bản đồ giữ tỉ lệ ở mọi bề rộng; **Testimonials P2-7**: 3 card, avatar vòng chữ cái, sao vàng 4.5 (SVG), hover theo E5. Comment tiếng Việt.
- **Xong khi:** ở 1440px trang 2 khớp tinh thần mẫu (bản đồ xám + ghim đỏ nhận ra ngay, 3 card testimonials đều nhau); ghim không lệch vị trí tương đối khi đổi bề rộng; không dùng ảnh/thư viện bản đồ ngoài.

## T06 — CSS responsive tự thiết kế (Bước 8)
- **Phụ thuộc:** T05. **Song song:** ✅ với T07/T08.
- **Việc:** viết `css/responsive.css` đủ 3 breakpoint theo plan mục 6, cho **cả 2 trang**: ≤1024 (trending 2 cột, projects 2 cột ở cả S8 và P2-4), ≤768 (gập 1 cột S2/S3/S5/S7, chỗ cho hamburger, ẩn thanh icon dọc, footer 2 cột; **trang 2: card lớn P2-2, 2 cột văn bản P2-3 và testimonials P2-7 đều gập 1 cột**), ≤480 (trending/projects 1 cột, CTA full-width hero, footer 1 cột); cỡ chữ `clamp()` đã khai ở T05/T05b được kiểm lại ở các breakpoint; bản đồ P2-6 chỉ co tỉ lệ, không viết lại layout.
- **Xong khi:** kiểm ở 1440/768/375 không tràn ngang, không chữ bị cắt ở cả 2 trang; test tĩnh nhóm 6 đạt; quyết định "ẩn thanh icon dọc ở mobile" ghi vào README (T10).

## T07 — JS hành vi cơ bản (Bước 8)
- **Phụ thuộc:** T04 (cần cấu trúc HTML chốt). **Song song:** ✅ với T05/T06.
- **Việc:** viết `js/main.js` (comment tiếng Việt) **dùng chung cho cả 2 trang** (cùng 1 file, không viết bản sao cho trang 2): menu hamburger mở/đóng ở ≤768 (toggle class + đổi icon), nút Play S7 hiện lớp thông báo giả lập (không nhúng video ngoài, không gửi dữ liệu), trạng thái active cho menu, đóng menu khi bấm 1 mục. Không phụ thuộc thư viện nào; JS phải tự nhận biết phần tử nào tồn tại ở trang hiện tại (trang 2 không có nút Play) để không sinh lỗi Console.
- **Xong khi:** mọi tương tác trên thao tác được bằng tay trên bản desktop + mobile giả lập; tắt JS thì trang vẫn đọc được toàn bộ nội dung (JS chỉ là nâng cấp).

## T08 — Hiệu ứng mức vừa (Bước 8)
- **Phụ thuộc:** T05 + T05b + T07. **Song song:** ❌ (chạm vào cả CSS lẫn JS của T05/T05b/T07 — làm sau cùng trong nhóm code).
- **Việc:** áp đúng 9 hiệu ứng E1–E9 của plan mục 7 cho trang 1 **và các vị trí tương ứng ở trang 2** (plan mục 7.1): scroll-reveal IntersectionObserver (cả 2 trang), animation vào trang cho hero, CTA gradient + hover lift/glow, magnetic chỉ cho CTA hero trang 1 (tắt trên touch), card hover S4/S8 **và P2-2/P2-4/P2-7**, vòng pulse nút Play **và ghim bản đồ P2-6**, chuyển động menu mobile (2 trang), hover thanh icon dọc, và `prefers-reduced-motion`. Chỉ animate transform/opacity. **Không** thêm marquee/counter/tab/pricing/form (đã loại ở plan).
- **Xong khi:** từng hiệu ứng E1–E9 kiểm tay đạt; cuộn trang mượt không giật rõ rệt; bật reduced-motion thì hiệu ứng tắt đúng.

## T09 — Rà soát độ giống mẫu & sửa lệch (Bước 8, vòng Implement)
- **Phụ thuộc:** T05, T05b, T06, T08. **Song song:** ❌.
- **Việc:** đối chiếu bản dựng (desktop 1440) với figma-notes + ảnh chụp Figma từng section ở **cả 2 trang** (trang 1: S1–S10; trang 2: P2-1–P2-8): thứ tự, màu cam/đen, tỉ lệ cột, vị trí watermark/icon dọc, hình thế bản đồ + ghim, độ đều 3 card testimonials; kiểm riêng header/footer 2 trang có giống nhau và menu qua lại đúng; sửa các lệch trong biên cho phép; lập danh sách **sai lệch còn lại** (màu ước lượng, ảnh thay thế, font gần đúng, avatar chữ cái thay ảnh, tên testimonials 1 bị cắt…) để đưa vào báo cáo Converge — không để PO tự phát hiện.
- **Xong khi:** danh sách sai lệch đã lập xong và mọi lệch "sửa được trong biên 80–90%" đã sửa; các task sửa phát sinh thêm tuân thủ giới hạn 3 vòng/task của quy chế, quá 3 vòng thì leo thang về Plan.

## T10 — README & đóng gói bàn giao (Bước 8)
- **Phụ thuộc:** T09. **Song song:** ✅ một phần với T11 (README chốt sau khi test chạy xong thì cập nhật kết quả).
- **Việc:** viết `README.md` ở thư mục dự án: cách mở site (nháy đúp `site/index.html`, sang trang 2 bằng menu hoặc mở thẳng `site/page-2.html`), cấu trúc thư mục 2 trang, nguồn ảnh/font + giấy phép, ghi chú chữ Lorem là nguyên trạng mẫu, ghi chú responsive là đội tự thiết kế, ghi chú bản đồ là SVG tự vẽ mức khái quát, danh sách sai lệch từ T09.
- **Xong khi:** người không biết dự án đọc README là mở xem được site và hiểu mọi chỗ khác mẫu là có chủ đích.

## T11 — Chạy test khóa & lập báo cáo Converge (Bước 9 · Thẩm Định Viên)
- **Phụ thuộc:** T09 + T10. **Song song:** ❌.
- **Việc:** chạy `tests/check_site.py` (phải xanh 100% cho cả 2 trang), thực hiện đủ mục kiểm tay trong test-plan ở cả 2 trang, đối chiếu từng tiêu chí trong 11 tiêu chí nghiệm thu của spec mục 8 (tiêu chí 1 đã cập nhật cho 2 trang) → viết `converge-report.md` (đạt/thiếu/thừa từng mục) và ghi `lessons.md` của dự án. Thiếu mục nào → vòng về đúng task Implement tương ứng, không sửa test.
- **Xong khi:** converge-report.md kết luận rõ đạt hay chưa đạt theo từng tiêu chí; Tổng Điều Phối báo PO kèm sản phẩm.

## T12 — Đồng bộ tài liệu (ngoài luồng chính, không chặn T01–T11)
- **Phụ thuộc:** không. **Song song:** ✅ với mọi task.
- **Việc:** Thư Ký Spec đồng bộ số hiệu câu Clarify trong spec.md theo điều kiện C2 của checklist (hiệu ứng C7, font C8, mở file C9). *(Phần game2 của task này đã huỷ: PO đã quyết làm cả game2 thành trang 2 ngày 2026-12-06, đã phản ánh vào spec/plan/tasks — không còn việc chờ PO về game2.)*
- **Xong khi:** số câu trong spec đã đồng bộ, không còn tham chiếu số câu sai.

---

## Bảng tổng kết

| Task | Bước quy trình | Phụ thuộc | Song song được với |
|---|---|---|---|
| T01 Test khóa | 7 Test | — | — (cổng) |
| T02 Font | 8 Implement | T01 | T03 |
| T03 Ảnh (2 trang) | 8 Implement | T01 | T02 |
| T04 HTML trang 1 | 8 Implement | T03 | — |
| T04b HTML trang 2 | 8 Implement | T04, T03 | T05 |
| T05 CSS desktop trang 1 | 8 Implement | T04 | T07, T04b |
| T05b CSS trang 2 + bản đồ + testimonials | 8 Implement | T04b, T05 | T06, T07 |
| T06 Responsive (2 trang) | 8 Implement | T05, T05b | T07, T08 |
| T07 JS hành vi (chung 2 trang) | 8 Implement | T04 | T05, T06 |
| T08 Hiệu ứng (2 trang) | 8 Implement | T05, T05b, T07 | — |
| T09 Rà giống mẫu (2 trang) | 8 Implement | T05, T05b, T06, T08 | — |
| T10 README | 8 Implement | T09 | T11 (một phần) |
| T11 Converge | 9 Converge | T09, T10 | — |
| T12 Đồng bộ tài liệu | Xuyên suốt | — | Tất cả |

**Tổng: 14 task** (13 task trong luồng chính + 1 task đồng bộ tài liệu ngoài luồng). So với bản 1 trang: thêm T04b, T05b và mở rộng T01/T03/T06/T08/T09/T11 cho trang 2.
