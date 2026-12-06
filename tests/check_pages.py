#!/usr/bin/env python3
# Kiểm thử tự động cho 3 trang mới (games / game-detail / about) — bộ test mở rộng.
# Chạy: python3 tests/check_pages.py — in PASS/FAIL từng mục KP, thoát 0 khi đạt hết.
import os, re, sys

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(GOC, "site")
ket_qua = []

def kiem(ten, dat, ghi_chu=""):
    ket_qua.append((ten, bool(dat), ghi_chu))

def doc(rel):
    p = os.path.join(SITE, rel)
    return open(p, encoding="utf-8").read() if os.path.isfile(p) else ""

games_html = doc("games.html")
detail_html = doc("game-detail.html")
about_html = doc("about.html")
data_js = doc("js/games-data.js")
pages_js = doc("js/pages.js")

# KP-01: games.html tồn tại, có header/footer chung
kiem("KP-01 games.html + header/footer chung",
     games_html and 'class="site-header"' in games_html and 'class="site-footer"' in games_html)

# KP-02: games.html có đủ điều khiển lọc/tìm/sắp xếp + vùng lưới
kiem("KP-02 games.html có #gameSearch, #gameSort, tab data-genre, #gameGrid",
     'id="gameSearch"' in games_html and 'id="gameSort"' in games_html
     and 'data-genre' in games_html and 'id="gameGrid"' in games_html)

# KP-03: dữ liệu game >= 10 mục, đủ trường chính
ids = re.findall(r'id:\s*"([^"]+)"', data_js)
kiem("KP-03 games-data.js có >= 10 game, mỗi mục có title/genre/img/followers",
     len(ids) >= 10 and data_js.count("title:") >= 10 and data_js.count("genre:") >= 10
     and data_js.count("img:") >= 10 and data_js.count("followers:") >= 10,
     f"tim thay {len(ids)} id")

# KP-04: mọi ảnh trong dữ liệu đều tồn tại trong assets/img
imgs = re.findall(r'img:\s*"assets/img/([^"]+)"', data_js)
thieu = [i for i in imgs if not os.path.isfile(os.path.join(SITE, "assets/img", i))]
kiem("KP-04 mọi ảnh game đều tồn tại", imgs and not thieu, f"thieu: {thieu}")

# KP-05: games.html nạp đúng 2 file JS của thư viện
kiem("KP-05 games.html nạp games-data.js và pages.js",
     'src="js/games-data.js"' in games_html and 'src="js/pages.js"' in games_html)

# KP-06: game-detail.html có vùng render + nạp dữ liệu + xử lý id lạ
kiem("KP-06 game-detail.html có #gameDetail, nạp games-data.js, có 'Game not found'",
     'id="gameDetail"' in detail_html and 'src="js/games-data.js"' in detail_html
     and "Game not found" in (detail_html + pages_js))

# KP-07: pages.js đọc tham số URL cho trang chi tiết
kiem("KP-07 pages.js dùng URLSearchParams", "URLSearchParams" in pages_js)

# KP-08: about.html có số liệu đếm lên + thẻ đội ngũ + CTA
kiem("KP-08 about.html có >= 4 data-count, section team, CTA",
     about_html.count("data-count") >= 4 and 'id="team"' in about_html and "btn" in about_html)

# KP-09: pages.js có hiệu ứng đếm số cho about
kiem("KP-09 pages.js xử lý data-count", "data-count" in pages_js)

# KP-10: menu mọi trang trỏ About -> about.html, Portfolio -> games.html
trang = ["index.html", "page-2.html", "games.html", "game-detail.html", "about.html"]
thieu_link = []
for t in trang:
    h = doc(t)
    if 'href="about.html"' not in h or 'href="games.html"' not in h:
        thieu_link.append(t)
kiem("KP-10 cả 5 trang đều có link about.html và games.html", not thieu_link,
     f"trang thieu: {thieu_link}")

# KP-11: trang chủ có >= 4 link sang chi tiết game
idx = doc("index.html")
kiem("KP-11 index.html có >= 4 link game-detail.html?id=",
     idx.count("game-detail.html?id=") >= 4, f"co {idx.count('game-detail.html?id=')} link")

# KP-12: 3 trang mới đều nạp responsive.css + main.js (menu mobile dùng chung)
kem = all('href="css/responsive.css"' in doc(t) and 'src="js/main.js"' in doc(t)
          for t in ["games.html", "game-detail.html", "about.html"])
kiem("KP-12 trang mới nạp responsive.css + main.js", kem)

# KP-13: pages.js có logic lọc theo thể loại + tìm kiếm
kiem("KP-13 pages.js có lọc genre + tìm kiếm (gameSearch/data-genre/filter)",
     "gameSearch" in pages_js and "genre" in pages_js and "filter" in pages_js)

print("=" * 64)
for ten, dat, gc in ket_qua:
    print(("[PASS] " if dat else "[FAIL] ") + ten + (f"  ({gc})" if gc else ""))
print("-" * 64)
tong = len(ket_qua); dat = sum(1 for _, d, _ in ket_qua if d)
print(f"Tổng: {dat}/{tong} mục đạt · {tong - dat} mục chưa đạt")
print("KẾT QUẢ: " + ("PASS — toàn bộ kiểm tra đạt." if dat == tong else "FAIL — còn mục chưa đạt."))
sys.exit(0 if dat == tong else 1)
