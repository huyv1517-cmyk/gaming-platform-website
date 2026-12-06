# SPEC MỞ RỘNG — 3 trang mới (PO chốt 2026-12-06)

## Phạm vi
Thêm vào site/ hiện có (giữ nguyên phong cách: nền tối, cam #FA9021, font Clash Display + Satoshi, header/footer chung, responsive 1024/768/480, comment tiếng Việt):

1. **games.html — Thư viện Games**: lưới game render bằng JS từ `js/games-data.js` (≥10 game: 4 ảnh trend-*.jpg + 6 ảnh project-*.jpg, mỗi game có id slug, title, genre, img, followers, rating, year, desc tiếng Anh). Điều khiển: ô tìm kiếm `#gameSearch`, tab lọc thể loại (data-genre: All + các genre có trong dữ liệu), select sắp xếp `#gameSort` (followers giảm dần / rating cao nhất / mới nhất). Mỗi card bấm sang `game-detail.html?id=<slug>`. Trạng thái rỗng khi lọc không ra kết quả.
2. **game-detail.html — Chi tiết game**: đọc `?id=` bằng URLSearchParams, render banner ảnh, title, genre chip, rating, followers, mô tả, checklist tính năng (theo thể loại), bảng cấu hình tối thiểu, CTA cam "Play Now" (nút tĩnh, hiện ghi chú như nút Play trang 1). id không tồn tại → khối "Game not found" + nút về thư viện.
3. **about.html — About Us**: breadcrumb Home > About Us, đoạn giới thiệu, 4 số liệu có hiệu ứng đếm lên (data-count: 12 Years, 48 Games, 2M Players hiển thị dạng số + hậu tố, 26 Awards), 3 thẻ giá trị, 4 thẻ thành viên đội ngũ (avatar vòng tròn chữ cái đầu như testimonials), CTA cuối trang.

## Cập nhật liên kết (mọi trang: index, page-2, games, game-detail, about)
- Menu: "About us" → about.html, "Portfolio" → games.html (bỏ neo #about/#projects ở menu).
- index.html: 4 card Trending + 6 card Projects bấm được sang trang chi tiết đúng id; nút SEE ALL của Trending → games.html.
- Footer: link Portfolio → games.html.

## Không làm
Không sửa tests/check_site.py (đã khoá); không đổi ảnh/font hiện có; không thêm ảnh ngoài mới (dùng lại 17 ảnh sẵn có); Careers/Services để nhiệm vụ sau.

## Nghiệm thu
- tests/check_pages.py (bộ mới, khoá riêng) đạt toàn bộ.
- tests/check_site.py cũ vẫn 20/20.
