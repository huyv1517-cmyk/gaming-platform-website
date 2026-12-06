# Ghi chú tham khảo hiệu ứng — Gaming Platform Website (HTML/CSS/JS thuần)

> Vai trò: tài liệu nghiên cứu cho bước Plan/Implement của Đội Agent Code.
> Ngày nghiên cứu: 2026-12-06. Phương pháp: đọc trực tiếp bằng `browser.open` + đối chiếu `browser.search`.
> Nguyên tắc xuyên suốt: **chỉ học pattern/hiệu ứng, không sao chép thiết kế, hình ảnh, video hay prompt trả phí của các site nguồn.** Mọi hiệu ứng dưới đây đều làm lại được bằng HTML/CSS/JS thuần (vanilla), không cần GSAP/Three.js/React.

## 0. Trạng thái truy cập từng nguồn

| # | Nguồn | Đọc trực tiếp được? | Ghi chú |
|---|-------|---------------------|---------|
| 1 | motionsites.ai | ✅ Đọc được (text) | Trang chủ là lưới gallery các mẫu web dạng **video preview** (Smoothie Slider, Forge Gate, Infinity Zoom, Dark Portfolio, 3D Portfolio, Particle Self…). Text fetch không xem được chuyển động thật; đã bổ sung bằng bài phân tích kỹ thuật đã giải mã cấu trúc của site (nguồn thứ cấp, xem mục 1). |
| 2 | cta.gallery | ✅ Đọc được | Đọc được trang chủ + cấu trúc danh mục. Ảnh chụp từng CTA không mô tả bằng text, nên phần pattern nút/pricing dựa trên taxonomy của site + tài liệu tổng hợp về gallery này. |
| 3 | fontshare.com | ✅ Đọc được một phần | Trang nặng JS; text fetch thấy rõ các family đầu bảng: **Satoshi, Switzer, General Sans** (đều của Indian Type Foundry, có Variable). Chi tiết weight/giấy phép của Clash Display + Satoshi đã kiểm chứng qua nhiều nguồn thứ cấp độc lập (mục 3). |
| 4 | footer.design | ✅ Đọc được một phần | Tự giới thiệu là "the only footer gallery on earth", cho lọc theo type/style; text fetch liệt kê được các footer "Editor's Choice" (TerraFirma, Baseten, Chaosmos, Trove…). Ảnh chụp footer không đọc được bằng text → pattern rút ra ở mức cấu trúc. |
| 5 | studio.motionsites.ai | ⚠️ Gần như bị chặn với text fetch | Chỉ trả về vỏ rỗng: "Product Variants / Options: Featured, Popular, Recent" — app JS thuần, không có nội dung server-render. **Không kết luận được chi tiết bên trong**; chỉ rút được ý niệm ở mức này (mục 5). Muốn xem thật phải dùng trình duyệt trực tiếp. |
| 6 | 60fps.design | ✅ Đọc được | Đọc được trang chủ (2.150+ "shots") + file `llms.txt` của chính site mô tả cấu trúc thư viện. Đây là thư viện clip tương tác từ app iOS/web thật, không phải gallery ảnh tĩnh. |

---

## 1. motionsites.ai — website hoàn chỉnh / motion tổng thể

**Học được gì cụ thể**

- Bản thân motionsites.ai bán "prompt tạo web chuyển động", nhưng bài phân tích đã giải mã cho thấy **chính site của họ lại animation-rất-nhẹ**: không GSAP, không Three.js. Cảm giác "điện ảnh" đến từ **video AI chạy dưới một UI tĩnh, tối, kỷ luật** — đây là bài học quan trọng nhất: motion đắt tiền thường là *một lớp trang trí duy nhất làm tốt*, không phải hiệu ứng khắp nơi.
- Ngữ pháp thiết kế rút ra được:
  - Một nền tối duy nhất (gần đen `#0a0a0a`–`#171717`), chữ trắng, **đúng 1 màu accent**, bo góc ~1rem, chrome dạng pill.
  - Video hero full-bleed: `autoplay muted playsinline loop`, có **poster + crossfade poster→video 300ms** khi video load xong (không bao giờ chớp đen), lớp scrim đen ~30% và gradient fade ở đáy để video "tan" vào nền trang.
  - Hệ reveal khi cuộn: **IntersectionObserver, threshold 0.15**, phần tử đi từ `translateY(8) + opacity 0` → hiện, **700ms ease-out, stagger ~100ms**. Đây là pattern rẻ nhất mà hiệu quả nhất.
  - Marquee vô hạn có **mask mờ 2 đầu** (`mask-image: linear-gradient(...)`), chạy rất chậm, nội dung nhân đôi và `translateX(-50%)` lặp vòng.
  - **Một từ duy nhất** trong headline được tô gradient động (kỹ thuật CSS `@property` + blurred duplicate tạo glow) — điểm nhấn tập trung, không rải.
  - Eyebrow label mono, uppercase, 10–11px, giãn chữ rộng; headline đậm, uppercase, tracking âm — typography gánh thương hiệu thay cho hiệu ứng.
- Trong gallery của họ còn các pattern mẫu đáng chú ý cho gaming: headline **scramble** (chữ chạy loạn rồi chốt), **pixel-block dissolve** (chuyển cảnh bằng ô vuông), thẻ card nghiêng (tilted cards) cạnh danh sách đánh số 01–04, scroll-scrubbed video.

**Áp dụng vào Gaming Platform (vanilla) — độ phức tạp**

| Pattern | Cách làm thuần | Độ phức tạp |
|---|---|---|
| Scroll reveal toàn site | 1 IntersectionObserver dùng chung + 2 class CSS (`.reveal`, `.revealed`), stagger bằng `transition-delay` theo index | **Thấp** — nên là nền móng |
| Hero có lớp media + scrim + gradient fade đáy | Video (nếu có asset) hoặc ảnh + `::after` gradient; poster/crossfade nếu dùng video | Thấp–Trung bình |
| Marquee logo/đối tác/game | Nhân đôi list, keyframes `translateX(-50%)`, mask 2 đầu, tốc độ chậm (30–60s/vòng) | **Thấp** |
| 1 từ gradient động trong headline hero | `background-clip: text` + keyframes đổi vị trí gradient (bản đơn giản không cần `@property`) | Thấp |
| Card nghiêng nhẹ + hover thẳng lại | `transform: rotate(-2deg)` → hover `rotate(0) scale(1.03)` | Thấp |
| Headline scramble | JS ~40 dòng, chạy 1 lần khi hero xuất hiện | Trung bình — dùng tiết chế, chỉ hero |
| Pixel dissolve / scroll-scrub video / WebGL | Canvas/video scrub theo scroll | **Cao — tránh** (xem mục 7) |

---

## 2. cta.gallery — CTA: nút bấm, bảng giá, khối đăng ký

**Học được gì cụ thể**

- Gallery phân loại CTA thành 8 nhóm rõ ràng: **Button, Call-to-Buy, Download, Form, Modal/Pop-up, Navigation, Newsletter, Pricing/Subscription** — và lọc theo industry + dark/light mode. Bài học: mỗi loại CTA có "ngữ pháp" riêng, đừng dùng một kiểu nút cho mọi chỗ.
- Rút ra từ taxonomy + tài liệu phân tích gallery:
  - **Button:** hình dạng nhất quán (pill hoặc bo vừa), **1 màu accent duy nhất**, nhãn ngắn **2–4 từ**, hover có phản hồi rõ (lift / glow / đổi màu).
  - **Form CTA:** input + nút submit **cùng một hàng, dính nhau**, có placeholder copy, helper text và trạng thái lỗi — thay vì nút đứng một mình.
  - **Pricing prompt:** cách đặt khung lời mời ("Start free", "Get a demo", "Talk to sales") và việc gói "có gì đi kèm" ngay cạnh nút.
  - **Modal:** phân cấp hành động rõ — 1 nút chính, nút phụ/dismiss mờ hơn hẳn.
- Một gallery phụ thực nghiệm về CTA (20 biến thể nút bằng CSS thuần) cho thấy các tương tác nút chia 3 tầng chi phí: (a) thuần CSS `:hover/:focus-visible` — rẻ nhất; (b) CSS + JS theo dõi con trỏ (magnetic, tilt) — magnetic chỉ ~30 dòng `pointermove`; (c) CSS + timing (hold-to-confirm, progress fill).

**Áp dụng vào Gaming Platform — độ phức tạp**

| Pattern | Áp dụng cụ thể | Độ phức tạp |
|---|---|---|
| Nút chính gradient accent + hover lift + glow | `transform: translateY(-2px)` + `box-shadow` màu accent, transition 200–300ms | **Thấp** |
| Mũi tên trong nút trượt khi hover | `→` translateX 4px khi hover — chi tiết rất "gaming landing" | **Thấp** |
| Fill sweep / shimmer pass | `::before` quét ngang khi hover | Thấp |
| Magnetic button (chỉ cho CTA chính ở hero) | JS `pointermove` tính lệch tâm, translate tỉ lệ, trả về bằng transition khi rời chuột; **tắt trên touch** | Trung bình |
| Khối pricing: cột giữa nổi bật | Scale 1.03–1.05, viền gradient, badge "Most Popular", nút ở cột nổi bật dùng gradient, 2 cột còn lại nút outline | **Thấp** (thuần CSS) |
| Khối đăng ký/newsletter dạng form dính | Input + nút chung 1 pill container, focus ring cho cả khối, thông báo lỗi/thành công inline | Thấp |
| Ripple / hold-to-confirm / glitch | — | Tránh cho CTA thường (xem mục 7) |

> Copy CTA gợi ý theo chuẩn gallery: động từ + lợi ích, 2–4 từ — kiểu "Play Free Now", "Join the Beta", "Get the Game". Tránh nhãn chung chung kiểu "Click here" / "Submit".

---

## 3. fontshare.com — font miễn phí thương mại (Indian Type Foundry)

**Đã kiểm chứng được**

- Fontshare là dịch vụ font **miễn phí** của Indian Type Foundry (ITF): ~100 họ font, tải trực tiếp từ fontshare.com, có **CSS API** dùng như Google Fonts: một thẻ `<link>` tới `api.fontshare.com/v2/css?f[]=ten-font@weights&display=swap`.
- **Clash Display** — ✅ kiểm chứng: display sans của ITF trên Fontshare, **200–700 (Extralight→Bold) + bản variable, không có italic**, license **ITF Free Font License — miễn phí cho cả mục đích thương mại** (kể cả logo). Nét chữ góc cạnh, rất hợp headline game. Chỉ dùng ở cỡ lớn, **không dùng cho body**.
- **Satoshi** — ✅ kiểm chứng: modernist/grotesk sans, **300–900 (Light→Black) + italic + variable**, cùng license ITF Free Font License, miễn phí thương mại. Được nhiều nguồn xếp là lựa chọn UI/body tốt nhất của Fontshare.
- **General Sans** — thấy trực tiếp trên trang chủ Fontshare (Extralight→Bold + italic, variable): phương án dự phòng nếu Satoshi lệch tông Figma.
- **Font pairing chốt (đã có nguồn pairing độc lập xác nhận cặp này hợp nhau):**
  - Headline / logo / số liệu lớn: **Clash Display 600–700**, tracking hơi âm, uppercase cho hero.
  - Body / UI / nav / nút: **Satoshi 400–500–700**.
  - (Tuỳ chọn) Nhãn mono/eyebrow kiểu motionsites: Fontshare không phải nguồn mono mạnh — nếu Figma không yêu cầu mono thì bỏ qua, đừng thêm họ font thứ ba.

**⚠️ Lưu ý giấy phép & kỹ thuật (quan trọng khi implement)**

- ITF Free Font License **không phải open-source**: được *dùng* miễn phí thương mại, nhưng **không được sửa, subset, convert hay phân phối lại file font**. Hệ quả: không chạy tool subset font trong build.
- CSS API của Fontshare **không có cam kết uptime** → production nên cân nhắc **self-host file woff2 nguyên bản** (license cho phép nhúng cho site của mình) kèm `font-display: swap` và fallback stack (`'Clash Display', 'Satoshi', system-ui, sans-serif`) để API/CDN lỗi thì trang vẫn đẹp.
- Chỉ tải đúng weight cần (Clash 500/600/700 + Satoshi 400/500/700) để nhẹ trang.
- Fontshare chủ yếu là hệ Latin: nếu trang có nhiều **tiếng Việt có dấu**, phải test thực tế dấu với Clash Display/Satoshi trước khi chốt (một nguồn tra cứu ghi Clash Display có dải Vietnamese, nhưng không nên tin tuyệt đối — kiểm chứng bằng mắt trên bản dựng).

**Độ phức tạp: Thấp** — chỉ là 1 link API hoặc vài file `@font-face`.

---

## 4. footer.design — mẫu footer

**Học được gì cụ thể**

- Gallery footer duy nhất chuyên biệt, lọc theo type/style; các mẫu được chọn (Editor's Choice) cho thấy xu hướng footer hiện nay không còn là "dải link nhỏ cuối trang" mà là **một section kết bài có thiết kế riêng**.
- Các pattern cấu trúc lặp lại ở footer tốt (đối chiếu thêm các tổng hợp footer design phổ biến):
  1. **CTA banner ngay trên footer** — một khối kêu gọi lớn ("sẵn sàng chơi chưa?" + nút) rồi mới xuống footer; footer và CTA là một cụm kết bài.
  2. **Wordmark/logo khổng lồ** chiếm chiều ngang đáy footer, dạng outline, **hover thì fill màu** — dấu ấn thương hiệu cuối trang rất hợp gaming.
  3. **Split band đăng ký**: headline + form newsletter nằm cạnh nhau trong một dải, phía dưới mới là cột link.
  4. Cột link rõ nhóm (Game / Company / Support / Legal) + social icons + dải bottom bar (copyright, Privacy, Terms).
  5. Footer "reveal": nội dung chính cuộn trượt để lộ footer đứng yên phía dưới — hiệu ứng đẹp nhưng tốn kỹ thuật.

**Áp dụng vào Gaming Platform — độ phức tạp**

| Pattern | Cách làm | Độ phức tạp |
|---|---|---|
| CTA banner trên footer (gradient + nút magnetic nhẹ/arrow slide) | Section riêng trước `<footer>` | **Thấp** |
| Wordmark khổng lồ outline → hover fill | Text cỡ `clamp()` lớn, `-webkit-text-stroke` + `color: transparent`, hover đổi `color` | Thấp–Trung bình |
| Split band newsletter | Grid 2 cột: headline trái, form dính (input+nút) phải — mượn pattern form CTA ở mục 2 | Thấp |
| Cột link + social + bottom bar | Grid responsive chuẩn | **Thấp** |
| Footer reveal (trượt lộ) | `position: sticky` / clip-path theo scroll | Trung bình–Cao — **chỉ làm nếu Figma có ý đồ này**, mặc định tránh |

---

## 5. studio.motionsites.ai — MotionSites Studio

**Trạng thái: ⚠️ không đọc được nội dung thật bằng text fetch** (app JS, chỉ thấy "Product Variants" và các tab lọc "Featured / Popular / Recent"). Không bịa chi tiết bên trong.

**Học được gì (ở mức kiểm chứng được)**

- Đây là công cụ của cùng hệ MotionSites: tuỳ chỉnh một thiết kế mẫu bằng AI ngay trên trình duyệt (đổi thương hiệu, nội dung, hình ảnh). Giá trị tham khảo cho dự án này **không nằm ở hiệu ứng mới**, mà ở 2 ý:
  1. **Pattern tab lọc Featured / Popular / Recent** — áp dụng thẳng cho khu vực thư viện game / danh sách game của Gaming Platform: tab chuyển nội dung bằng fade/slide nhẹ 200–300ms.
  2. Nhắc nhở về quy trình: mẫu đẹp sẵn + thay nội dung/brand = nhanh. Với dự án này, "mẫu" chính là **file Figma kasuke đưa** — bám Figma trước, hiệu ứng tham khảo chỉ là gia vị.
- Độ phức tạp của tab lọc: **Thấp** (JS đổi class + transition opacity/transform; tránh layout thrash bằng cách chỉ animate transform/opacity).

---

## 6. 60fps.design — micro-interactions / chuyển động mượt

**Học được gì cụ thể**

- Thư viện 2.150+ clip tương tác thật từ các app hàng đầu (Airbnb, Revolut, Duolingo, App Store…), phân loại theo *loại tương tác*: Card Split, Card Scale Morph, Text Flip, Counter, Meter Fill, Bottom Sheet Open, Tab Scroll, Splash, Hold-to-Commit, Drag-to-Adjust… Mỗi "shot" là một chi tiết nhỏ được làm cực mượt — đúng tinh thần "60fps": **nhiều chi tiết nhỏ đúng nhịp** hơn là một hiệu ứng lớn.
- Bộ **số đo motion** rút ra được (từ tài liệu interaction-design đối chiếu cùng hệ tư tưởng):
  - Thời lượng: **100–150ms** micro-feedback (hover, click) · **200–300ms** chuyển đổi nhỏ (toggle, dropdown, tab) · **300–500ms** chuyển đổi vừa (modal, mở sheet) · 500ms+ chỉ cho choreography đặc biệt.
  - Easing chuẩn: vào `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out mạnh), ra `cubic-bezier(0.55, 0, 1, 0.45)`, qua lại `cubic-bezier(0.65, 0, 0.35, 1)`, nảy vui `cubic-bezier(0.34, 1.56, 0.64, 1)` (spring overshoot — rất hợp gaming, dùng cho badge/pop).
  - Chỉ animate **`transform` và `opacity`** để giữ 60fps; tránh animate `width/height/top/left`.
  - Luôn tôn trọng **`prefers-reduced-motion`**: người dùng tắt chuyển động thì tắt theo.

**Áp dụng vào Gaming Platform — độ phức tạp**

| Pattern từ 60fps | Áp dụng cụ thể | Độ phức tạp |
|---|---|---|
| Card Scale Morph / hover card | Card game hover: scale 1.03 + ảnh trong card scale 1.08 (overflow hidden) + bóng đổ sâu dần | **Thấp** |
| Counter animation | Số liệu (người chơi, giải thưởng, rating) đếm lên khi cuộn tới — JS `requestAnimationFrame` ~30 dòng | Thấp–Trung bình |
| Meter/Progress fill | Thanh XP / thanh phần trăm lấp đầy khi vào viewport (kết hợp IntersectionObserver mục 1) | Thấp |
| Text Flip (đổi chữ theo vòng) | Chữ trong hero tự lật đổi vai trò/loại game mỗi ~2.5s | Trung bình — dùng 1 chỗ |
| Tab Scroll / chuyển tab mượt | Tab lọc game (mục 5): indicator trượt dưới tab đang chọn | Thấp–Trung bình |
| Bottom Sheet / Modal mở | Modal trailer/đăng ký: overlay fade + panel trượt lên 300–400ms ease-out | Trung bình |
| Splash / pop với spring overshoot | Badge "NEW", icon khi cộng điểm, nút khi click (`:active` scale 0.97) | **Thấp** |
| Hold-to-Commit | Giữ nút để xác nhận | Tránh cho web này (xem mục 7) |

> Đề xuất kỹ thuật: khai báo **motion tokens** dùng chung trong CSS (`--dur-fast: 150ms; --dur-med: 300ms; --ease-out: cubic-bezier(0.16,1,0.3,1); --ease-spring: cubic-bezier(0.34,1.56,0.64,1)`) để mọi hiệu ứng của trang cùng một "nhịp" — đây chính là bài học lớn nhất của 60fps.

---

## 7. Đề xuất chốt cho dự án

### ✅ NÊN ÁP DỤNG (đủ "wow", vẫn nhẹ, bám Figma)

1. **Nền móng motion:** IntersectionObserver scroll-reveal toàn site (700ms ease-out, stagger 100ms, threshold 0.15) + motion tokens của 60fps + `prefers-reduced-motion`. *(motionsites + 60fps — Thấp)*
2. **Font pairing:** Clash Display (headline) + Satoshi (body/UI) qua Fontshare, chỉ nạp weight cần, có fallback stack; cân nhắc self-host woff2 nguyên bản cho production. *(fontshare — Thấp)*
3. **Hero:** media full-bleed + scrim + gradient fade đáy; 1 từ gradient trong headline; CTA chính có arrow-slide (+ magnetic nếu muốn, chỉ hero, tắt trên touch). *(motionsites + cta.gallery — Thấp/Trung bình)*
4. **Marquee** logo/đối tác hoặc dải chữ chạy, mask mờ 2 đầu, chạy chậm. *(motionsites — Thấp)*
5. **Hệ CTA thống nhất:** nút gradient accent, hover lift+glow, nhãn 2–4 từ; form đăng ký dạng input+nút dính một pill. *(cta.gallery — Thấp)*
6. **Pricing (nếu Figma có mục giá/gói):** cột giữa nổi bật — viền gradient, badge "Most Popular", nút gradient; cột phụ nút outline. *(cta.gallery — Thấp)*
7. **Card game:** hover scale + zoom ảnh + bóng đổ; counter số liệu đếm lên; thanh meter fill khi cuộn tới. *(60fps — Thấp)*
8. **Tab lọc game** Featured/Popular/Recent với indicator trượt + fade nội dung. *(studio.motionsites — Thấp)*
9. **Footer lớn:** CTA banner phía trên + wordmark khổng lồ outline (hover fill) + cột link + bottom bar; split band newsletter nếu Figma có chỗ. *(footer.design — Thấp/Trung bình)*
10. **Micro-feedback khắp nơi:** `:active` scale 0.97, focus-visible rõ, hover 100–150ms — rẻ mà làm trang "mượt như app". *(60fps — Thấp)*

### 🚫 TRÁNH (nặng, rủi ro, hoặc lệch thiết kế Figma)

1. **WebGL/Three.js, hero 3D, particle** kiểu các mẫu "3D Portfolio / Particle Self" — nặng, dễ vỡ mobile, lệch hẳn layout Figma tĩnh.
2. **Scroll-scrubbed video / scroll-jacking / horizontal scroll** — kiểm soát scroll của người dùng, khó khớp Figma, hại trải nghiệm.
3. **Pixel-block dissolve, scramble ở nhiều chỗ** — chỉ tối đa 1 điểm nhấn ở hero nếu thật cần; rải khắp nơi sẽ rối và "rẻ" đi.
4. **Video hero dung lượng lớn không poster** — chớp đen, chậm LCP; nếu dùng video phải có poster + crossfade + bản nén.
5. **Footer reveal toàn màn hình / footer chiếm nguyên viewport** — ấn tượng nhưng phá cấu trúc Figma nếu Figma không vẽ vậy.
6. **Hold-to-confirm, glitch, ripple** cho CTA thường — sai ngữ cảnh gaming platform bán hàng/giới thiệu, gây khó hiểu.
7. **Nhiều màu accent / nhiều font** — motionsites chỉ dùng 1 accent; Fontshare chỉ chốt 2 họ. Thêm nữa là loãng thương hiệu.
8. **Copy nguyên mẫu/prompt/video của MotionSites hay template sponsor trên cta.gallery** — vấn đề bản quyền và cũng không khớp Figma; chỉ học pattern.
9. **Subset/convert file font Fontshare trong build** — vi phạm ITF Free Font License (dù font miễn phí thương mại).

### Nguyên tắc quyết định khi Plan/Implement

> **Figma là nguồn sự thật về bố cục và nội dung.** Danh sách "nên áp dụng" chỉ được bật ở đúng vị trí Figma đã có sẵn (hero, card, pricing, footer…), theo thứ tự ưu tiên: nền móng reveal + font + CTA (bắt buộc) → marquee, counter, tab, footer lớn (nên có) → magnetic, text flip (điểm nhấn tuỳ chọn, tối đa 1–2 chỗ).
