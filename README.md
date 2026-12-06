# Gaming Platform Website

Website nền tảng game dựng bằng **HTML/CSS/JS thuần** (không framework) từ thiết kế Figma
"Gaming platform - Website designing - FREE - Community", do **Đội Agent Code** thực hiện
theo quy trình Spec-Driven Development 9 bước (THAM MƯU → THỰC THI, test khoá cứng trước khi code).

## Xem website

- Mở trực tiếp: nháy đúp `site/index.html` (không cần mạng, không cần cài gì).
- Hoặc chạy localhost: mở terminal trong thư mục `site`, chạy `python -m http.server 8000`,
  rồi vào `http://localhost:8000`.
- Trang 2: `site/page-2.html` (hoặc bấm liên kết chuyển trang ngay trên website).

## Cấu trúc

- `site/` — website hoàn chỉnh: 2 trang HTML, `css/` (desktop + responsive 1024/768/480),
  `js/` (menu mobile, scroll-reveal, hiệu ứng), `assets/` (ảnh Unsplash có ghi nguồn, font
  Clash Display + Satoshi self-host từ Fontshare).
- `spec.md`, `plan.md`, `checklist.md`, `tasks.md`, `analysis.md` — hồ sơ THAM MƯU.
- `figma-notes.md` — ghi chép thiết kế Figma thật đã đọc bằng trình duyệt.
- `reference-notes.md` — nghiên cứu hiệu ứng (MotionSites, CTA Gallery, Fontshare, Footer Design, 60fps).
- `tests/` — bộ test đã KHOÁ ở Bước 7 (`check_site.py`, 20 kiểm tra tự động) + `LOCKED.md` ghi hash.
- `converge-report.md` — báo cáo Bước 9: **ĐẠT có sai lệch chấp nhận được**, test độc lập 20/20.
- `lessons.md` — bài học của dự án.

## Chạy test

```bash
python3 tests/check_site.py
```

Kết quả kỳ vọng: 20/20 ĐẠT, exit code 0.
