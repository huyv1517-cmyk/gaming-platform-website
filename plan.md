# PLAN — Website Gaming Platform (2 trang: game1 + game2) theo mẫu Figma

> Bước 3 Plan — Kiến Trúc Sư · Đội Agent Code · Ngày soạn: 2026-12-06 · **Đã cập nhật phạm vi 2 trang theo quyết định PO 2026-12-06**
> Nguồn sự thật: `spec.md` (mục 5 đã cập nhật theo figma-notes 2026-12-06) + `figma-notes.md` + `reference-notes.md` + `clarifications.md` (Cổng 2 đã duyệt).
> Quyết định đã khóa: HTML/CSS/JS thuần, không framework/build · giống mẫu 80–90% (C2-b) · **2 trang — trang 1 = game1, trang 2 = game2 (PO quyết định 2026-12-06, thay C4-a cũ chỉ 1 trang)** · giữ tiếng Anh/Lorem như mẫu (C5-a) · ảnh theo C3-d · hiệu ứng mức vừa (C7-b) · font Fontshare (C8-a) · mở trực tiếp `index.html` (C9-a) · ưu tiên giống mẫu > hiệu ứng > tốc độ (C10-a) · đội tự thiết kế responsive (PO xác nhận 2026-12-06).

---

## 1. Kiến trúc tổng thể

- **Hai trang tĩnh dùng chung tài nguyên**: `index.html` dựng frame `game1` 1440 × 5356 (10 section S1–S10) và `page-2.html` dựng frame `game2` 1440 × 4155 (8 mục P2-1–P2-8), đúng thứ tự spec mục 5 + 5.1.
- **Header/footer dùng chung**: cùng một cấu trúc HTML và cùng class CSS cho cả 2 trang (không có build step nên không dùng include — mỗi trang chứa bản sao markup header/footer giống hệt, chỉ khác mục menu `active` và liên kết; mọi sửa header/footer phải sửa đồng bộ ở 2 file, test tĩnh sẽ kiểm tra 2 khối này khớp nhau). Menu 2 trang có liên kết qua lại: mục tương ứng trong menu trỏ `index.html` ↔ `page-2.html` bằng đường dẫn tương đối, phần menu còn lại trỏ `#`/section như trang 1.
- **Không backend, không build step, không thư viện ngoài.** Mọi đường dẫn là tương đối (`css/`, `js/`, `assets/`) để mở bằng `file://` trên Windows vẫn chạy (C9-a).
- Tách trách nhiệm: HTML giữ cấu trúc/ngữ nghĩa · CSS giữ toàn bộ trình bày + responsive + hiệu ứng · JS chỉ giữ hành vi (menu mobile, scroll-reveal, hover nâng cao, nút Play giả lập).
- Comment tiếng Việt ở các khối chính trong CSS/JS (tiêu chí nghiệm thu số 11).

## 2. Cấu trúc thư mục / file

```
gaming-platform-website/
  site/                         ← thư mục website bàn giao (mở index.html là xem)
    index.html                  ← trang 1 (game1), 10 section S1–S10
    page-2.html                 ← trang 2 (game2), 8 mục P2-1–P2-8, dùng chung css/js/assets và header/footer với index.html
    css/
      style.css                 ← biến màu, font, layout desktop, từng section
      responsive.css            ← toàn bộ media query 1024 / 768 / 480 (tách riêng cho dễ soát)
    js/
      main.js                   ← menu hamburger, scroll-reveal (IntersectionObserver), magnetic CTA hero, Play giả lập
    assets/
      fonts/                    ← file woff2 Fontshare NGUYÊN BẢN (Clash Display, Satoshi) — xem mục 4
      img/                      ← toàn bộ ảnh thay thế (bảng mục 3), tên file theo section
      icons/                    ← SVG nội tuyến ưu tiên inline trong HTML; file riêng chỉ khi tái dùng (social, check, play)
  tests/
    check_site.py               ← bộ test tĩnh bằng Python stdlib (mục 8) — viết & KHÓA ở Bước 7
    test-plan.md
  README.md                     ← cách mở site, nguồn ảnh, ghi chú sai lệch (viết ở Implement)
```

- Lý do tách `responsive.css` riêng: mẫu không có responsive, phần này là sáng tạo của đội → tách file để Converge phân biệt được "phần bám mẫu" và "phần đội tự thiết kế".
- Trang 2 nằm cùng cấp với `index.html` (không đặt trong thư mục con) để đường dẫn tương đối tới `css/`, `js/`, `assets/` giống hệt trang 1 và liên kết qua lại chỉ là `index.html` ↔ `page-2.html` — mở bằng `file://` không lỗi đường dẫn.

## 3. Ảnh thay thế — phương án cho TỪNG ảnh trong mẫu (theo C3-d)

Nguyên tắc: file Figma ở chế độ view-only, **không xuất được assets gốc**; ảnh gốc lại là tài sản có bản quyền (Fortnite, Call of Duty/Ghost, PlayStation). Vì vậy: **không hotlink, không dùng ảnh gốc**; mỗi ảnh dùng 1 trong 2 đường — (A) ảnh miễn phí có giấy phép rõ ràng (Unsplash/Pexels, ghi nguồn vào README + `assets/img/SOURCES.md`), hoặc (B) ảnh AI tạo theo mô tả mẫu cho các ảnh quá đặc thù không có ảnh miễn phí tương đương. Mọi ảnh nén về bề rộng hiển thị ×2 (retina), định dạng JPG/WebP, tổng dung lượng mục tiêu < 4 MB.

| # | Ảnh trong mẫu | Vị trí | Phương án | Ghi chú thay thế (báo cáo Converge) |
|---|---|---|---|---|
| 1 | Tay cầm game kim loại vàng/cam lớn, nghiêng | S2 Hero (phải) | **(B) AI tạo** PNG nền trong/đen: tay cầm generic vàng–cam kim loại, không logo hãng | Ảnh miễn phí hiếm có tay cầm vàng đúng tông; tay cầm phải generic, tránh logo PlayStation/Xbox |
| 2 | Ảnh Fortnite 1 (chữ "FORNITE CHAPITRE 3 - SAISON 5") | S3 trái | **(A)** ảnh esports/battle-royale tông tím–xanh từ Unsplash/Pexels | Bỏ chữ Fortnite (thương hiệu Epic) — ghi rõ là ảnh thay thế, không giữ text thương hiệu |
| 3 | Ảnh Fortnite 2 | S3 phải | **(A)** ảnh gaming/FPS miễn phí, tông khớp ảnh 1 | Như trên |
| 4–7 | 4 ảnh card Trending Games | S4 | **(A)** 4 ảnh game/gaming đa dạng (đua xe, phiêu lưu, FPS, thể thao điện tử) từ Unsplash/Pexels | Card mẫu chỉ có ảnh + "40 Followers", không tên game → không cần khớp game cụ thể |
| 8 | Lính mặt nạ đầu lâu (Ghost — CoD) | S5 trái | **(B) AI tạo**: lính đặc nhiệm đeo mặt nạ đầu lâu generic, tông tối | Nhân vật CoD có bản quyền — chỉ lấy ý tưởng "mặt nạ đầu lâu", không sao chép tạo hình Ghost |
| 9 | Thumbnail video FPS + nút Play | S7 trái | **(A)** ảnh FPS/góc nhìn súng từ Unsplash/Pexels (hoặc ảnh AI nếu không có ảnh FPS miễn phí phù hợp) | Nút Play là HTML/CSS chồng lên, không nằm trong ảnh |
| 10–15 | 6 ảnh Our Recent Projects: arcade neon, game thủ PC, PC RGB, TV "PLAY HAS NO LIMITS", sảnh arcade, máy arcade đỏ | S8 lưới 3×2 | **(A)** 6 ảnh arcade/PC gaming/RGB từ Unsplash/Pexels theo đúng từng chủ đề | Riêng ảnh TV: chọn ảnh TV/phòng khách gaming, **bỏ khẩu hiệu "PLAY HAS NO LIMITS"** (slogan PlayStation) |
| 16 | Watermark tay cầm PlayStation mờ lớn | S9 | **Vẽ lại bằng SVG/CSS**: silhouette tay cầm generic dạng outline mờ (tự vẽ path đơn giản) hoặc tái dùng ảnh số 1 giảm opacity + grayscale | Không dùng hình tay cầm DualSense/DualShock của Sony |
| 17 | Họa tiết topographic xám mờ (nền nhiều section) + watermark chữ "camos" | Nền trang / S9 | **Tự sinh bằng SVG pattern** (đường đồng mức) nhúng trong CSS + chữ "camos" là text HTML/CSS opacity thấp | Không phải ảnh — không tốn dung lượng, co giãn theo responsive |
| 18 | Logo "Gamecamo{}" + icon thanh dọc (Steam, Home, shop, tay cầm, phim, live) + icon MXH footer | S1, S10 | **Icon SVG tự vẽ dạng generic** (đầu tay cầm, nhà, giỏ, phim, sóng live); logo là text + dấu `{}` theo mẫu | Icon Steam/MXH là thương hiệu: dùng glyph đơn giản tự vẽ, không chép file logo chính thức; riêng 4 icon MXH footer dùng hình dạng vòng tròn + chữ/glyph tối giản |

| 19 | 2 ảnh neon trong 2 card lớn "John smash" | P2-2 (trang 2) | **(A)** 2 ảnh neon/gaming miễn phí từ Unsplash/Pexels, khác 6 ảnh projects | Tag cam "John smash" + ".5min" là chữ HTML chồng lên ảnh, không nằm trong ảnh |
| 20 | Bản đồ thế giới xám + ghim đỏ | P2-6 (trang 2) | **Tự vẽ SVG** — xem mục 7.1 | Không dùng ảnh bản đồ có bản quyền (Google Maps…); ghim là SVG/CSS định vị % |
| 21 | Avatar 3 người trong Testimonials | P2-7 (trang 2) | **Vòng tròn chữ cái đầu (CSS)** theo tên từng người, nền xám/cam | figma-notes không ghi rõ ảnh avatar; tránh dùng ảnh chân dung người thật cho tên mẫu — vòng chữ cái giữ đúng bố cục card, ghi vào báo cáo sai lệch |

- Mỗi ảnh bắt buộc có `alt` tiếng Anh mô tả đúng nội dung thay thế.
- File `assets/img/SOURCES.md` liệt kê từng file: nguồn (Unsplash/Pexels/AI/SVG tự vẽ), link nguồn, giấy phép — đây là bằng chứng C3-d cho Converge.

## 4. Font chữ — Clash Display + Satoshi

- **Chốt cặp font** (theo reference-notes mục 3, đã kiểm chứng ITF Free Font License, miễn phí thương mại): **Clash Display 600/700** cho tiêu đề lớn (hero, tiêu đề section) · **Satoshi 400/500/700** cho body/UI/nav/nút.
- **Cách nạp: self-host là chính.** Tải file woff2 **nguyên bản** từ Fontshare về `assets/fonts/`, khai báo `@font-face` với `font-display: swap`.
  - Lý do: C9-a mở bằng `file://` offline — CDN Fontshare (`api.fontshare.com`) cần mạng và không cam kết uptime; self-host thì mở offline vẫn đúng font.
  - ⚠️ Giấy phép ITF **cấm sửa/subset/convert** file font → dùng đúng file gốc tải về, không chạy tool subset. Chỉ tải đúng 5 weight cần dùng để nhẹ trang.
- **Fallback stack:** `"Clash Display", "Satoshi", "Segoe UI", system-ui, sans-serif` — mất file font thì trang vẫn đọc tốt bằng font hệ thống Windows của PO.
- Nội dung trang là tiếng Anh (C5-a) nên không có rủi ro dấu tiếng Việt với 2 font này; nếu sau này PO dịch, phải test lại dấu (ghi vào rủi ro).

## 5. Hệ màu & token thiết kế

Màu trong figma-notes là **ước lượng bằng mắt** (chưa có Dev Mode) — chấp nhận được ở mức giống 80–90% (C2-b), khai báo tập trung thành CSS variables để sửa 1 chỗ nếu PO đối chiếu thấy lệch:

```css
:root{
  --bg:        #050505;  /* nền đen gần tuyệt đối */
  --bg-soft:   #101010;  /* nền khối/card nhô nhẹ */
  --surface:   #1a1a1a;  /* nền card */
  --text:      #ffffff;  /* chữ chính */
  --muted:     #a6a6a6;  /* chữ phụ xám (ước lượng) */
  --line:      #262626;  /* viền mờ */
  --accent:    #fa9021;  /* cam chủ đạo (~#FA9021 theo figma-notes) */
  --accent-2:  #dc7000;  /* cam đậm cho gradient CTA (~#DC7000) */
  --check:     #2ecc71;  /* xanh lá tick checklist S7 (ước lượng) */
  /* motion tokens theo 60fps (reference-notes mục 6) */
  --dur-fast: 150ms; --dur-med: 300ms;
  --ease-out: cubic-bezier(0.16,1,0.3,1);
  --ease-spring: cubic-bezier(0.34,1.56,0.64,1);
}
```

- Kích thước khung: container tối đa **1200px**, trang tham chiếu bề rộng frame 1440px (padding ngang co theo viewport). Cỡ chữ hero/tiêu đề dùng `clamp()` để co mượt xuống mobile thay vì nhảy bậc cứng.

## 6. Responsive TỰ THIẾT KẾ (mẫu chỉ có desktop)

Đội tự thiết kế theo xác nhận của PO 2026-12-06; bản tablet/mobile khác desktop là **đúng yêu cầu**, không tính lệch mẫu.

| Breakpoint | Quy tắc chính |
|---|---|
| **> 1024px** (desktop) | Đúng mẫu 1440: hero 2 cột, trending 4 cột, projects 3×2, thanh icon dọc hiện, menu ngang đầy đủ |
| **≤ 1024px** (tablet ngang / laptop nhỏ) | Trending 4 → 2 cột; projects 3 → 2 cột; hero giữ 2 cột nhưng ảnh tay cầm thu nhỏ; S5/S7 đổi tỉ lệ cột 50/50 → 45/55; giảm padding ngang |
| **≤ 768px** (tablet dọc / mobile lớn) | Hero gập 1 cột (chữ trên, tay cầm dưới); S3 hai ảnh xếp dọc hoặc giữ 2 cột nhỏ tùy tỉ lệ; S5, S7 gập 1 cột (ảnh trên, chữ dưới); **menu ngang → hamburger** (nút 3 gạch, panel trượt xuống, có hiệu ứng 300ms); **thanh icon dọc ẩn** (hoặc thu thành hàng ngang dưới header — chốt khi code: ẩn để tránh rối, ghi vào README); footer 4 cột → 2 cột |
| **≤ 480px** (mobile nhỏ, gồm bề rộng kiểm 375px) | Trending 2 → 1 cột; projects 2 → 1 cột; nút CTA full-width ở hero; footer 2 → 1 cột; cỡ chữ theo `clamp()` về mức tối thiểu; icon MXH giữ 1 hàng |
| Trang 2 (mọi breakpoint) | Cùng quy tắc gập: 2 card lớn P2-2: 2 cột → 1 cột ở ≤768 · 2 cột văn bản P2-3: 2 → 1 cột ở ≤768 · Testimonials P2-7: 3 card → 1 cột ở ≤768 (2 cột không dùng vì 3 card lẻ) · bản đồ P2-6 co theo tỉ lệ SVG, ghim giữ nguyên vị trí % ở mọi bề rộng · lưới projects P2-4 theo đúng quy tắc S8 |

- Bắt buộc: `<meta name="viewport">`, không tràn ngang ở 1440/768/375 (tiêu chí nghiệm thu số 5), ảnh `max-width:100%`, lưới dùng CSS Grid `fr` thay vì bề rộng cứng px.

## 7. Hiệu ứng mức VỪA (C7-b) — danh sách chốt & vị trí

Chỉ bật hiệu ứng ở đúng vị trí mẫu đã có (nguyên tắc reference-notes mục 7). **Không** thêm section/hiệu ứng ngoài mẫu.

| # | Hiệu ứng | Vị trí | Cách làm | Nguồn tham khảo |
|---|---|---|---|---|
| E1 | Scroll-reveal toàn trang (fade + trượt lên 700ms ease-out, stagger 100ms, threshold 0.15) | Mọi section S2–S10 | 1 IntersectionObserver dùng chung trong `main.js` + class `.reveal/.revealed` | motionsites + 60fps |
| E2 | Xuất hiện hero khi tải trang (tiêu đề/nút/tay cầm vào theo nhịp) | S2 | Animation CSS khi load, dùng cùng motion tokens | motionsites |
| E3 | CTA gradient cam + hover lift/glow + mũi tên trượt (nếu nút có mũi tên) | Nút "Get more details" (S2), "SEE ALL" (S4, S8), "Read more" (S5) | CSS `:hover` translateY(-2px) + box-shadow cam, transition 200–300ms | cta.gallery |
| E4 | Magnetic button — **chỉ** CTA chính hero, chỉ thiết bị có chuột, tắt trên touch | S2 | JS `pointermove` ~30 dòng trong `main.js` | cta.gallery |
| E5 | Card hover: card nâng nhẹ + ảnh phóng 1.08 + bóng sâu dần; `:active` scale 0.97 | Card S4, ảnh S8 | CSS transform/opacity (giữ 60fps) | 60fps |
| E6 | Nút Play pulse (vòng lan tỏa) + hover phóng nhẹ | S7 thumbnail | CSS keyframes vòng `box-shadow`/scale; click → JS hiện lớp thông báo "trailer chưa có trong bản tĩnh" (giả lập, không nhúng video ngoài) | 60fps |
| E7 | Menu mobile trượt + đổi icon hamburger ↔ X | S1 ở ≤768px | JS toggle class, transition 300ms | 60fps |
| E8 | Thanh icon dọc: icon hover sáng cam + tooltip chữ nhỏ | S1 (desktop) | CSS `:hover` + `::after` | 60fps micro |
| E9 | Tôn trọng `prefers-reduced-motion`: tắt reveal/magnetic/pulse | Toàn trang | Media query CSS + kiểm tra trong JS | 60fps |

**Chủ động KHÔNG làm** (dù reference-notes có gợi ý — vì mẫu không có chỗ đặt, ưu tiên giống mẫu C10-a): marquee (mẫu không có dải chạy), counter số liệu (mẫu không có stats), tab lọc game (mẫu không có tab), khối pricing cột giữa & form newsletter dính (mẫu không có pricing/form), CTA banner trên footer & wordmark khổng lồ kiểu footer.design (footer mẫu đã chốt bố cục riêng — chỉ học cấu trúc cột/bottom-bar), headline scramble, WebGL/parallax/scroll-jacking (mức "nhiều" đã bị loại ở C7).

## 7.1. Trang 2 (game2) — kỹ thuật riêng

- **Cấu trúc:** `page-2.html` theo thứ tự P2-1 → P2-8 (spec mục 5.1). Header (P2-1) và Footer (P2-8) sao chép nguyên markup từ trang 1, chỉ đổi: mục menu `active` và các liên kết menu trỏ qua lại 2 trang. Our Recent Projects (P2-4) **tái dùng nguyên** markup pattern + 6 file ảnh + class CSS của S8 — không tạo bộ ảnh/CSS thứ hai.
- **Bản đồ thế giới (P2-6) bằng SVG/CSS thuần — không dùng ảnh, không dùng thư viện bản đồ:**
  1. Một `<svg>` nội tuyến `viewBox="0 0 1000 500"` chứa đường outline đơn giản hoá của các lục địa (path tự vẽ mức khái quát: Bắc Mỹ, Nam Mỹ, Âu–Á, Phi, Úc) tô màu xám (`--surface`/xám đậm) trên nền đen — chỉ cần đúng *ấn tượng* bản đồ thế giới trong biên giống 80–90%, không cần chính xác địa lý mức bản đồ học.
  2. Phương án dự phòng nếu path lục địa quá thô: **bản đồ chấm (dot-matrix)** — lưới chấm SVG sinh bằng JS từ ma trận ký tự thô của các lục địa; chọn phương án nào thì ghi vào README. Ưu tiên path đơn giản trước vì không cần JS.
  3. **Ghim đỏ:** các phần tử HTML/SVG định vị tuyệt đối bằng toạ độ % trên khung chứa bản đồ (khoảng 6–8 ghim rải các lục địa như mẫu), hình giọt pin vẽ bằng CSS/SVG, màu đỏ (màu duy nhất ngoài hệ đen–xám–cam, vì mẫu có ghim đỏ — khai báo thêm biến `--pin: #e33` ước lượng). Ghim có hiệu ứng pulse nhẹ cùng hệ E6, tắt theo `prefers-reduced-motion`. Vì định vị % + SVG co theo tỉ lệ, bản đồ không vỡ ở mọi breakpoint.
  4. Không nhúng Google Maps/iframe bản đồ ngoài: vi phạm ràng buộc offline `file://` và giấy phép.
- **Testimonials (P2-7):** 3 card ngang (gập 1 cột ở ≤768): mỗi card gồm avatar vòng tròn chữ cái đầu (plan mục 3 #21), tên, dòng "CEO Of Company", hàng **4.5 sao vàng** vẽ bằng SVG sao (4 sao đầy + 1 sao nửa, tô `--accent`/vàng ước lượng), đoạn Lorem. Hover card theo cùng hiệu ứng E5. Tên card 1 theo đúng ghi chép figma-notes "…liezh Robert" (bị cắt) — hiển thị theo phần đọc được và ghi chú trong báo cáo, không tự bịa họ đầy đủ.
- **Hiệu ứng trang 2:** dùng chung hệ E1 (scroll-reveal), E3 (nút SEE ALL của P2-4), E5 (hover card P2-2/P2-7), E7 (menu mobile) — không thêm hiệu ứng riêng cho trang 2, giữ 1 nhịp motion toàn site.

## 8. Bộ test cho website tĩnh (đề xuất cho Bước 7)

Không có backend/build nên test = **script kiểm tra tĩnh tự động + checklist kiểm tay**, viết từ tiêu chí nghiệm thu spec mục 8, viết & **KHÓA** ở Bước 7 trước khi code (quy chế):

- `tests/check_site.py` — chỉ dùng Python stdlib (`html.parser`, `os`, `re`), chạy được trên máy đội và máy PO, kiểm tự động:
  1. Đủ section đúng thứ tự ở **cả 2 trang**: trang 1 đủ S1–S10; trang 2 đủ P2-1–P2-8 (theo `id`/comment mốc section); khối header/footer của 2 trang khớp nhau (chuẩn hoá bỏ qua class `active` và href của menu); menu 2 trang đều có link trỏ sang trang còn lại và file đích tồn tại.
  2. Mọi `src`/`href` nội bộ (ảnh, CSS, JS, font) đều trỏ tới file tồn tại — 0 link vỡ nội bộ.
  3. Mọi `<img>` có `alt` không rỗng; mọi ảnh trong `assets/img/` đều có dòng tương ứng trong `SOURCES.md`.
  4. Có `<meta name="viewport">`; HTML có đủ thẻ ngữ nghĩa `header/main/footer`.
  5. Không chứa chuỗi cấm: `react`, `vue`, `tailwind`, `bootstrap`, `cdn.` bắt buộc (trừ comment ghi nguồn) — tiêu chí "không framework".
  6. `responsive.css` chứa đủ 3 breakpoint `1024px`, `768px`, `480px`.
  7. Nội dung chữ khóa của mẫu xuất hiện đúng: trang 1 — "Work that we produce for our clients", "Currently Trending Games", "Our Recent Projects", "Copyright © 2022 prodesigner"…; trang 2 — "John smash", "Home > Contact us", "Trusted by Thousands of Happy Customer", tên 3 người trong testimonials…
  8. Không còn chuỗi placeholder cấm ngoài Lorem của mẫu (ví dụ "TODO", "placeholder.jpg").
- Kiểm tay (ghi vào `test-plan.md`, thực hiện ở Converge): mở `index.html` **và** `page-2.html` trên Chrome/Edge — 0 lỗi Console; đổi bề rộng 1440/768/375 không tràn ngang ở cả 2 trang; bấm qua lại giữa 2 trang bằng menu, bấm hamburger, Play, các nút CTA; kiểm bản đồ trang 2 co đúng tỉ lệ và ghim không lệch vị trí tương đối; bật `prefers-reduced-motion` kiểm hiệu ứng tắt.
- JS cú pháp: nếu máy có Node thì `node --check js/main.js` là kiểm phụ, **không** biến Node thành phụ thuộc bắt buộc.

## 9. Phạm vi game2 — ĐÃ CHỐT: làm trang 2 trong cùng nhiệm vụ

- **PO đã quyết định ngày 2026-12-06: làm cả frame game2 thành trang 2** (`page-2.html`) trong chính nhiệm vụ này, thay cho C4-a cũ. Đây không còn là "mở rộng ngoài phạm vi" hay điểm chờ quyết — spec mục 5.1, plan mục 7.1 và tasks (T04b, T05b và các cập nhật ở T01/T03/T06/T09/T11) đã bao phủ đầy đủ trang 2.
- Hệ quả khối lượng: tăng so với bản 1 trang ở các phần riêng của trang 2 (2 card lớn, 2 cột văn bản, khối Contact us, bản đồ SVG, testimonials); phần dùng chung (header/footer, projects, font, hệ màu, responsive, JS) không tăng gấp đôi.
- Điều kiện giữ nguyên: giống mẫu 80–90% cũng áp cho trang 2; bản đồ là SVG tự vẽ mức khái quát (mục 7.1), không phải bản đồ địa lý chính xác.

## 10. Rủi ro kỹ thuật & cách phòng

| # | Rủi ro | Mức | Cách phòng |
|---|---|---|---|
| R1 | Mã màu/tên font gốc không có Dev Mode → màu chỉ ước lượng, có thể lệch tông cam | Trung bình | Token CSS tập trung (mục 5) sửa 1 chỗ; mức giống cam kết là 80–90% (C2-b); liệt kê sai lệch dự kiến trong báo cáo Converge |
| R2 | Ảnh gốc có bản quyền (Fortnite/CoD/PlayStation) — dùng trực tiếp là vi phạm | Cao | Bảng thay thế mục 3 + `SOURCES.md`; tay cầm/Ghost dùng AI generic; bỏ chữ thương hiệu/slogan khỏi ảnh thay thế |
| R3 | Self-host font sai cách (subset/convert) vi phạm ITF Free Font License | Trung bình | Chỉ dùng file woff2 nguyên bản, không qua tool chuyển đổi; ghi giấy phép trong README |
| R4 | Mở `file://` bị chặn tài nguyên nếu dùng đường dẫn tuyệt đối hoặc CDN bắt buộc | Trung bình | 100% đường dẫn tương đối; 0 phụ thuộc CDN để chạy; test mở offline là mục kiểm tay bắt buộc |
| R5 | Ảnh thay thế nặng làm trang chậm, cuộn giật (mâu thuẫn mục tiêu 60fps) | Trung bình | Nén ảnh, `loading="lazy"` cho ảnh dưới hero, tổng ảnh < 4 MB, chỉ animate transform/opacity |
| R6 | Responsive tự thiết kế bị coi là "lệch mẫu" khi nghiệm thu | Thấp | PO đã xác nhận trước (spec mục 3.1); tách `responsive.css` riêng; Converge chỉ đối chiếu desktop 1440 với mẫu |
| R7 | Thanh icon dọc + watermark "camos"/topographic khó dựng lại bằng CSS/SVG, tốn giờ | Trung bình | Làm bằng SVG pattern + text opacity (mục 3 #17–18); nếu chi tiết nào vượt ngân sách, hạ độ tinh xảo nhưng giữ đúng vị trí/tinh thần (trong biên 80–90%) và ghi vào báo cáo |
| R8 | Nội dung mẫu phần lớn là Lorem Ipsum — PO có thể tưởng lỗi sót chữ | Thấp | Giữ nguyên theo C5-a (đúng mẫu); README ghi rõ "chữ Lorem là nguyên trạng mẫu Figma" |
| R9 | Header/footer 2 trang bị lệch nhau khi sửa một bên quên bên kia (không có cơ chế include trong HTML tĩnh) | Trung bình | Test tĩnh kiểm 2 khối header/footer khớp nhau (plan mục 8 #1); quy ước sửa header/footer phải sửa cả 2 file trong cùng task |
| R10 | Bản đồ thế giới tự vẽ SVG quá thô hoặc tốn giờ nếu cầu toàn địa lý | Trung bình | Chốt mức khái quát trong biên 80–90% (plan mục 7.1); có phương án dự phòng dot-matrix; ghim định vị % nên không vỡ layout dù outline đơn giản |

---
*Hết plan. Bước tiếp theo: Checklist (Bước 4) đối chiếu plan này với spec.*
