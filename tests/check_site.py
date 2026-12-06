#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
check_site.py — Bộ test tĩnh cho website Gaming Platform (Bước 7 SDD — BỘ TEST ĐÃ KHÓA)

Mục đích: kiểm tra tự động thư mục site/ theo tiêu chí nghiệm thu trong spec.md
và 8 nhóm kiểm trong plan.md mục 8. Chỉ dùng thư viện chuẩn của Python (stdlib),
không cần cài thêm gì. Chạy được cả khi site/ chưa tồn tại: mọi mục sẽ báo FAIL
rõ ràng thay vì crash.

Cách chạy:
    python3 tests/check_site.py              (mặc định kiểm ../site cạnh tests/)
    python3 tests/check_site.py <đường_dẫn_site>

Mã thoát (exit code): 0 = đạt toàn bộ · 1 = có mục chưa đạt.

LƯU Ý QUY CHẾ: file này đã KHÓA ở Bước 7 (xem LOCKED.md). Từ Bước 8 không ai
được sửa/xoá test; muốn đổi phải quay lại Bước 7 qua cổng QA.
"""

import html as html_lib
import os
import re
import sys
from html.parser import HTMLParser

# ---------------------------------------------------------------------------
# Hằng số cấu hình test (lấy từ spec.md + plan.md, KHÔNG lấy từ code website)
# ---------------------------------------------------------------------------

# Thư mục site mặc định: nằm cạnh thư mục tests/ chứa file test này
THU_MUC_TEST = os.path.dirname(os.path.abspath(__file__))
SITE_MAC_DINH = os.path.normpath(os.path.join(THU_MUC_TEST, "..", "site"))

# Các file bắt buộc theo cấu trúc plan.md mục 2
FILE_BAT_BUOC = [
    "index.html",
    "page-2.html",
    os.path.join("css", "style.css"),
    os.path.join("css", "responsive.css"),
    os.path.join("js", "main.js"),
]

# Mốc section trang 1 (game1) theo spec mục 5 — comment mốc trong HTML
MOC_TRANG_1 = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10"]
# Mốc section riêng của trang 2 (game2) theo spec mục 5.1
# (P2-1 = header dùng chung và P2-8 = footer dùng chung, kiểm bằng thẻ header/footer)
MOC_TRANG_2 = ["P2-2", "P2-3", "P2-4", "P2-5", "P2-6", "P2-7"]

# Chuỗi chữ khóa của mẫu — trang 1 (figma-notes + spec mục 5)
CHUOI_KHOA_TRANG_1 = [
    "Gamecamo",
    "prodesigner",
    "Work that we produce for our clients",
    "Get more details",
    "Currently Trending Games",
    "40 Followers",
    "SEE ALL",
    "Read more",
    "Services",
    "Our Recent Projects",
    "Lorem Ipsum is simply",
    "CAMOS",
    "+908 89097 890",
    "Copyright © 2022 prodesigner",
]

# Chuỗi chữ khóa của mẫu — trang 2 (figma-notes + spec mục 5.1)
CHUOI_KHOA_TRANG_2 = [
    "John smash",
    "Contact us",
    "Trusted by Thousands of Happy Customer",
    "Yessica Christy",
    "Kim Young Jou",
    "CEO Of Company",
    "Our Recent Projects",
    "SEE ALL",
]

# Chuỗi cấm: framework/thư viện/CDN (spec mục 3.2 + tiêu chí nghiệm thu số 4)
CHUOI_CAM = [
    "react", "vue", "angular", "svelte", "ember", "backbone",
    "tailwind", "bootstrap", "jquery",
    "cdn.", "unpkg.com", "jsdelivr", "cdnjs", "googleapis",
]

# Chuỗi placeholder cấm (ngoài Lorem Ipsum của mẫu vốn được giữ theo C5-a)
PLACEHOLDER_CAM = [
    "TODO", "FIXME", "placeholder.jpg", "placeholder.png",
    "placehold.co", "via.placeholder", "dummyimage", "lorempixel", "picsum",
]

DUOI_ANH = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif")


# ---------------------------------------------------------------------------
# Tiện ích đọc file / phân tích HTML
# ---------------------------------------------------------------------------

def doc_file(duong_dan):
    """Đọc file text UTF-8; trả None nếu không đọc được (không ném lỗi)."""
    try:
        with open(duong_dan, "r", encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return None


class PhanTichHTML(HTMLParser):
    """Bộ phân tích HTML tối thiểu bằng html.parser của stdlib."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.the = []        # danh sách (tên thẻ, dict thuộc tính)
        self.tieu_de = ""    # nội dung thẻ <title>
        self._trong_title = False

    def handle_starttag(self, tag, attrs):
        self.the.append((tag, dict(attrs)))
        if tag == "title":
            self._trong_title = True

    def handle_startendtag(self, tag, attrs):
        self.the.append((tag, dict(attrs)))

    def handle_endtag(self, tag):
        if tag == "title":
            self._trong_title = False

    def handle_data(self, data):
        if self._trong_title:
            self.tieu_de += data


def phan_tich(html_text):
    """Phân tích cú pháp HTML, trả đối tượng PhanTichHTML (không crash nếu lỗi)."""
    p = PhanTichHTML()
    try:
        p.feed(html_text or "")
        p.close()
    except Exception:
        pass
    return p


def van_ban_tho(html_text):
    """Rút toàn bộ chữ hiển thị từ HTML thô: bỏ thẻ, giải mã entity, gộp khoảng trắng."""
    if not html_text:
        return ""
    khong_the = re.sub(r"<[^>]+>", " ", html_text)
    da_giai_ma = html_lib.unescape(khong_the)
    return re.sub(r"\s+", " ", da_giai_ma).strip()


def la_ngoai(ref):
    """True nếu tham chiếu trỏ ra ngoài (http/https/protocol-relative)."""
    r = ref.strip().lower()
    return r.startswith("http://") or r.startswith("https://") or r.startswith("//")


def bo_qua_ref(ref):
    """True nếu tham chiếu không phải file nội bộ cần kiểm tồn tại."""
    r = ref.strip()
    if not r:
        return True
    low = r.lower()
    for tien_to in ("#", "mailto:", "tel:", "data:", "javascript:"):
        if low.startswith(tien_to):
            return True
    return la_ngoai(r)


def trich_ref_html(parsed):
    """Lấy mọi (thẻ, thuộc tính, giá trị) src/href/poster từ HTML đã phân tích."""
    ket_qua = []
    for tag, attrs in parsed.the:
        for thuoc_tinh in ("src", "href", "poster"):
            if thuoc_tinh in attrs and attrs[thuoc_tinh] is not None:
                ket_qua.append((tag, thuoc_tinh, attrs[thuoc_tinh]))
    return ket_qua


def trich_ref_css(css_text):
    """Lấy mọi url(...) và @import trong CSS."""
    if not css_text:
        return []
    refs = re.findall(r"url\(\s*['\"]?([^'\")]+)['\"]?\s*\)", css_text)
    refs += re.findall(r"@import\s+['\"]([^'\"]+)['\"]", css_text)
    return refs


def giai_quyet(base_dir, ref):
    """Biến tham chiếu tương đối thành đường dẫn file tuyệt đối đã chuẩn hoá."""
    sach = ref.split("#")[0].split("?")[0].strip()
    if not sach:
        return None
    return os.path.normpath(os.path.join(base_dir, sach))


def loai_comment(text, loai):
    """Bỏ comment để quét chuỗi cấm không dính comment ghi nguồn."""
    if text is None:
        return ""
    sach = re.sub(r"<!--.*?-->", " ", text, flags=re.S)
    sach = re.sub(r"/\*.*?\*/", " ", sach, flags=re.S)
    if loai == "js":
        sach = re.sub(r"//[^\n]*", " ", sach)
    return sach


def trich_comment(text, loai):
    """Lấy toàn bộ comment trong CSS/JS để kiểm comment tiếng Việt."""
    if not text:
        return ""
    parts = re.findall(r"/\*(.*?)\*/", text, flags=re.S)
    if loai == "js":
        parts += re.findall(r"//[^\n]*", text)
    return "\n".join(parts)


def chuan_hoa_khoi(raw_html, ten_the):
    """Chuẩn hoá khối <header>/<footer> để so 2 trang: bỏ qua class active và href menu."""
    if not raw_html:
        return None
    m = re.search(r"<%s\b.*?</%s>" % (ten_the, ten_the), raw_html, flags=re.S | re.I)
    if not m:
        return None
    khoi = m.group(0)
    # Bỏ mọi href (menu 2 trang khác nhau ở link qua lại là đúng thiết kế)
    khoi = re.sub(r"href\s*=\s*\"[^\"]*\"", 'href="X"', khoi, flags=re.I)
    khoi = re.sub(r"href\s*=\s*'[^']*'", "href='X'", khoi, flags=re.I)
    # Bỏ aria-current và từ 'active' trong class
    khoi = re.sub(r"\s*aria-current\s*=\s*\"[^\"]*\"", "", khoi, flags=re.I)

    def _bo_active(m):
        cac_lop = [c for c in m.group(2).split() if c != "active"]
        return m.group(1) + " ".join(cac_lop) + m.group(3)

    khoi = re.sub(r"(class\s*=\s*\")([^\"]*)(\")", _bo_active, khoi, flags=re.I)
    khoi = re.sub(r"(class\s*=\s*')([^']*)(')", _bo_active, khoi, flags=re.I)
    return re.sub(r"\s+", " ", khoi).strip()


def tim_sources_md(site_dir):
    """Tìm file SOURCES.md ở bất cứ đâu trong site/ (plan chốt: assets/img/SOURCES.md)."""
    tim_duoc = []
    for goc, _dirs, files in os.walk(site_dir):
        for ten in files:
            if ten.lower() == "sources.md":
                tim_duoc.append(os.path.join(goc, ten))
    return tim_duoc


# ---------------------------------------------------------------------------
# Khung chạy test: mỗi mục kiểm tra ghi 1 dòng kết quả, lỗi bất ngờ = FAIL
# ---------------------------------------------------------------------------

KET_QUA = []  # (mã, tên, đạt hay không, [chi tiết])


def ghi(ma, ten, dat, chi_tiet=None):
    KET_QUA.append((ma, ten, bool(dat), chi_tiet or []))


def chay(ma, ten, ham):
    """Chạy 1 hàm kiểm tra; mọi ngoại lệ đều thành FAIL có chi tiết, không crash."""
    try:
        dat, chi_tiet = ham()
    except Exception as loi:  # test không được crash dù site lỗi thế nào
        dat, chi_tiet = False, ["Lỗi khi kiểm tra: %r" % (loi,)]
    ghi(ma, ten, dat, chi_tiet)


# ---------------------------------------------------------------------------
# Chương trình chính
# ---------------------------------------------------------------------------

def main():
    site_dir = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else SITE_MAC_DINH

    print("=" * 72)
    print("KIỂM TRA SITE — Gaming Platform (Bước 7 SDD · bộ test đã khóa)")
    print("Thư mục site: %s" % site_dir)
    print("=" * 72)

    # --- Nạp dữ liệu thô (thiếu file thì để None, các mục tự báo FAIL) ---
    duong = {ten: os.path.join(site_dir, ten) for ten in FILE_BAT_BUOC}
    html1 = doc_file(duong["index.html"])
    html2 = doc_file(duong["page-2.html"])
    css_chinh = doc_file(duong[os.path.join("css", "style.css")])
    css_resp = doc_file(duong[os.path.join("css", "responsive.css")])
    js_chinh = doc_file(duong[os.path.join("js", "main.js")])
    pt1 = phan_tich(html1) if html1 is not None else None
    pt2 = phan_tich(html2) if html2 is not None else None
    css_tat_ca = "\n".join(x for x in (css_chinh, css_resp) if x)

    # --- KT-01: cấu trúc thư mục/file bắt buộc ---
    def kt01():
        thieu = [t for t in FILE_BAT_BUOC if not os.path.isfile(duong[t])]
        if not os.path.isdir(os.path.join(site_dir, "assets")):
            thieu.append("assets/ (thư mục)")
        if not tim_sources_md(site_dir):
            thieu.append("SOURCES.md (ghi nguồn ảnh)")
        if not os.path.isdir(site_dir):
            return False, ["Thư mục site/ CHƯA TỒN TẠI — chưa có code (đúng kỳ vọng ở Bước 7)"]
        if thieu:
            return False, ["Thiếu: %s" % ", ".join(thieu)]
        return True, ["Đủ 5 file bắt buộc + assets/ + SOURCES.md"]
    chay("KT-01", "Cấu trúc thư mục site/ theo plan (2 trang + css + js + assets + SOURCES.md)", kt01)

    # --- KT-02: trang 1 đủ mốc S1–S10 đúng thứ tự ---
    def kt_moc(html_text, mong_doi, nhan):
        if html_text is None:
            return False, ["Chưa có file HTML của %s" % nhan]
        tim_duoc = re.findall(r"<!--\s*(S\d+|P2-\d+)\s*-->", html_text)
        if tim_duoc == mong_doi:
            return True, ["Đủ %d mốc đúng thứ tự: %s" % (len(mong_doi), ", ".join(mong_doi))]
        return False, ["Mốc tìm được: [%s] — kỳ vọng: [%s]"
                       % (", ".join(tim_duoc) or "không có", ", ".join(mong_doi))]

    chay("KT-02", "Trang 1 đủ 10 section S1–S10 đúng thứ tự (spec mục 5)",
         lambda: kt_moc(html1, MOC_TRANG_1, "trang 1"))

    # --- KT-03: trang 2 đủ mốc P2-2..P2-7 + header đầu + footer cuối ---
    def kt03():
        dat, ct = kt_moc(html2, MOC_TRANG_2, "trang 2")
        if html2 is None:
            return dat, ct
        tags = [t for t, _a in pt2.the] if pt2 else []
        them = []
        if "header" not in tags:
            them.append("thiếu <header> (P2-1 dùng chung)")
        if "footer" not in tags:
            them.append("thiếu <footer> (P2-8 dùng chung)")
        if them:
            return False, ct + them
        return dat, ct + ["Có <header> đầu trang và <footer> cuối trang"]
    chay("KT-03", "Trang 2 đủ P2-1–P2-8 đúng thứ tự (spec mục 5.1)", kt03)

    # --- KT-04: header/footer 2 trang khớp nhau ---
    def kt04():
        if html1 is None or html2 is None:
            return False, ["Chưa đủ 2 file HTML để so header/footer"]
        ct = []
        dat = True
        for ten_the in ("header", "footer"):
            k1 = chuan_hoa_khoi(html1, ten_the)
            k2 = chuan_hoa_khoi(html2, ten_the)
            if k1 is None or k2 is None:
                dat = False
                ct.append("Thiếu khối <%s> ở một trong hai trang" % ten_the)
            elif k1 != k2:
                dat = False
                # Tìm vị trí khác nhau đầu tiên để báo cho dễ sửa
                i = next((j for j in range(min(len(k1), len(k2))) if k1[j] != k2[j]),
                         min(len(k1), len(k2)))
                ct.append("<%s> lệch nhau từ ký tự %d: trang 1 «%s» ≠ trang 2 «%s»"
                          % (ten_the, i, k1[max(0, i - 20):i + 40], k2[max(0, i - 20):i + 40]))
            else:
                ct.append("<%s> 2 trang khớp (đã bỏ qua active/href menu)" % ten_the)
        return dat, ct
    chay("KT-04", "Header/footer 2 trang khớp nhau (plan mục 1, rủi ro R9)", kt04)

    # --- KT-05: menu 2 trang link qua lại, file đích tồn tại ---
    def kt05():
        if html1 is None or html2 is None:
            return False, ["Chưa đủ 2 file HTML để kiểm link qua lại"]
        ct, dat = [], True
        for nhan, parsed, dich in (("Trang 1", pt1, "page-2.html"),
                                   ("Trang 2", pt2, "index.html")):
            hrefs = [a.get("href", "") for t, a in parsed.the if t == "a"]
            co_link = any(h.split("#")[0].split("?")[0].endswith(dich) for h in hrefs)
            dich_ton_tai = os.path.isfile(os.path.join(site_dir, dich))
            if co_link and dich_ton_tai:
                ct.append("%s có link sang %s và file đích tồn tại" % (nhan, dich))
            else:
                dat = False
                ct.append("%s: link sang %s = %s · file đích tồn tại = %s"
                          % (nhan, dich, co_link, dich_ton_tai))
        return dat, ct
    chay("KT-05", "Menu 2 trang liên kết qua lại index.html ↔ page-2.html (tiêu chí 1)", kt05)

    # --- KT-06: 0 tham chiếu nội bộ vỡ (HTML + CSS) ---
    def kt06():
        if not os.path.isdir(site_dir):
            return False, ["Chưa có thư mục site/ để kiểm tham chiếu"]
        vo = []
        for ten_html, parsed in (("index.html", pt1), ("page-2.html", pt2)):
            if parsed is None:
                vo.append("%s: thiếu file" % ten_html)
                continue
            for _tag, _attr, ref in trich_ref_html(parsed):
                if bo_qua_ref(ref):
                    continue
                dich = giai_quyet(site_dir, ref)
                if dich and not os.path.exists(dich):
                    vo.append("%s → %s (không tồn tại)" % (ten_html, ref))
        for ten_css, css_text in (("css/style.css", css_chinh),
                                  ("css/responsive.css", css_resp)):
            if css_text is None:
                vo.append("%s: thiếu file" % ten_css)
                continue
            thu_muc_css = os.path.join(site_dir, os.path.dirname(ten_css))
            for ref in trich_ref_css(css_text):
                if bo_qua_ref(ref):
                    continue
                dich = giai_quyet(thu_muc_css, ref)
                if dich and not os.path.exists(dich):
                    vo.append("%s → url(%s) (không tồn tại)" % (ten_css, ref))
        if vo:
            return False, vo[:20]
        return True, ["Mọi src/href/url() nội bộ đều trỏ tới file tồn tại"]
    chay("KT-06", "0 tham chiếu nội bộ vỡ — ảnh/CSS/JS/font (tiêu chí 3 + 8)", kt06)

    # --- KT-07: mọi <img> có alt không rỗng ---
    def kt07():
        ct, dat = [], True
        for nhan, parsed in (("Trang 1", pt1), ("Trang 2", pt2)):
            if parsed is None:
                dat = False
                ct.append("%s: chưa có file" % nhan)
                continue
            imgs = [a for t, a in parsed.the if t == "img"]
            thieu_alt = [a.get("src", "?") for a in imgs if not (a.get("alt") or "").strip()]
            if not imgs:
                dat = False
                ct.append("%s: không có thẻ <img> nào (mẫu có nhiều vị trí ảnh)" % nhan)
            elif thieu_alt:
                dat = False
                ct.append("%s: %d ảnh thiếu alt: %s" % (nhan, len(thieu_alt), ", ".join(thieu_alt[:5])))
            else:
                ct.append("%s: %d ảnh đều có alt" % (nhan, len(imgs)))
        return dat, ct
    chay("KT-07", "Mọi thẻ <img> có alt không rỗng ở cả 2 trang (tiêu chí 8)", kt07)

    # --- KT-08: mọi ảnh dùng đều có dòng ghi nguồn trong SOURCES.md ---
    def kt08():
        cac_sources = tim_sources_md(site_dir) if os.path.isdir(site_dir) else []
        if not cac_sources:
            return False, ["Chưa có SOURCES.md trong site/"]
        noi_dung = "\n".join(doc_file(p) or "" for p in cac_sources)
        thieu = []
        # (a) mọi file ảnh nằm trong site/assets/ phải có tên trong SOURCES.md
        thu_muc_assets = os.path.join(site_dir, "assets")
        so_anh = 0
        for goc, _d, files in os.walk(thu_muc_assets):
            for ten in files:
                if ten.lower().endswith(DUOI_ANH):
                    so_anh += 1
                    if ten not in noi_dung:
                        thieu.append("file ảnh chưa ghi nguồn: %s" % ten)
        # (b) mọi ảnh được <img> tham chiếu cũng phải có tên trong SOURCES.md
        for parsed in (pt1, pt2):
            if parsed is None:
                continue
            for t, a in parsed.the:
                if t == "img" and a.get("src") and not bo_qua_ref(a["src"]):
                    ten_file = os.path.basename(a["src"].split("?")[0].split("#")[0])
                    if ten_file and ten_file not in noi_dung:
                        thieu.append("ảnh trong <img> chưa ghi nguồn: %s" % ten_file)
        if so_anh == 0:
            return False, ["Chưa có file ảnh nào trong site/assets/"]
        if thieu:
            return False, sorted(set(thieu))[:20]
        return True, ["%d file ảnh đều có dòng ghi nguồn trong SOURCES.md" % so_anh]
    chay("KT-08", "Ảnh dùng có ghi nguồn trong SOURCES.md (C3-d, tiêu chí 8)", kt08)

    # --- KT-09: meta viewport + title + lang ở cả 2 trang ---
    def kt09():
        ct, dat = [], True
        for nhan, parsed in (("Trang 1", pt1), ("Trang 2", pt2)):
            if parsed is None:
                dat = False
                ct.append("%s: chưa có file" % nhan)
                continue
            loi = []
            html_attrs = next((a for t, a in parsed.the if t == "html"), {})
            if not (html_attrs.get("lang") or "").strip():
                loi.append("thiếu lang ở <html>")
            if not parsed.tieu_de.strip():
                loi.append("thiếu <title>")
            co_vp = any(t == "meta" and (a.get("name") or "").lower() == "viewport"
                        and "width=device-width" in (a.get("content") or "")
                        for t, a in parsed.the)
            if not co_vp:
                loi.append('thiếu <meta name="viewport" content="width=device-width...">')
            if loi:
                dat = False
                ct.append("%s: %s" % (nhan, "; ".join(loi)))
            else:
                ct.append("%s: đủ lang + title + viewport" % nhan)
        return dat, ct
    chay("KT-09", "Meta viewport, title, lang ở cả 2 trang (tiêu chí 5 nền)", kt09)

    # --- KT-10: thẻ ngữ nghĩa header/main/footer ở cả 2 trang ---
    def kt10():
        ct, dat = [], True
        for nhan, parsed in (("Trang 1", pt1), ("Trang 2", pt2)):
            if parsed is None:
                dat = False
                ct.append("%s: chưa có file" % nhan)
                continue
            tags = {t for t, _a in parsed.the}
            thieu = [x for x in ("header", "main", "footer", "nav") if x not in tags]
            if thieu:
                dat = False
                ct.append("%s: thiếu thẻ ngữ nghĩa: %s" % (nhan, ", ".join(thieu)))
            else:
                ct.append("%s: đủ header/main/footer/nav" % nhan)
        return dat, ct
    chay("KT-10", "HTML ngữ nghĩa header/main/footer/nav ở cả 2 trang (spec mục 4)", kt10)

    # --- KT-11: không framework / không CDN bắt buộc ---
    def kt11():
        if not os.path.isdir(site_dir):
            return False, ["Chưa có thư mục site/"]
        ct = []
        # (a) src/href của thẻ nạp tài nguyên không được trỏ CDN/framework
        for nhan, parsed in (("Trang 1", pt1), ("Trang 2", pt2)):
            if parsed is None:
                continue
            for tag, attr, ref in trich_ref_html(parsed):
                if tag in ("link", "script", "img", "source", "video", "audio", "iframe", "embed"):
                    if la_ngoai(ref):
                        ct.append("%s: <%s %s> nạp từ ngoài (CDN): %s" % (nhan, tag, attr, ref))
                    elif any(cam in ref.lower() for cam in CHUOI_CAM):
                        ct.append("%s: <%s %s> chứa chuỗi cấm: %s" % (nhan, tag, attr, ref))
        # (b) quét chuỗi cấm trong toàn bộ code (đã loại comment ghi nguồn)
        for goc, _d, files in os.walk(site_dir):
            for ten in files:
                if ten.lower().endswith((".html", ".css", ".js")):
                    p = os.path.join(goc, ten)
                    loai = "js" if ten.lower().endswith(".js") else "html"
                    sach = loai_comment(doc_file(p), loai).lower()
                    for cam in CHUOI_CAM:
                        if cam in sach:
                            ct.append("%s chứa chuỗi cấm «%s»" % (os.path.relpath(p, site_dir), cam))
        # (c) không có dấu vết build/framework trong thư mục site
        for goc, dirs, files in os.walk(site_dir):
            if "node_modules" in dirs:
                ct.append("Tồn tại thư mục node_modules trong site/")
            for ten in files:
                if ten.lower() in ("package.json",) or ten.lower().endswith((".jsx", ".tsx", ".vue")):
                    ct.append("Tồn tại file cấm: %s" % os.path.relpath(os.path.join(goc, ten), site_dir))
        if ct:
            return False, sorted(set(ct))[:20]
        return True, ["Không framework, không CDN bắt buộc, không package.json/node_modules"]
    chay("KT-11", "Không framework/thư viện/CDN bắt buộc (tiêu chí 4)", kt11)

    # --- KT-12: biến màu gốc + token trong CSS ---
    def kt12():
        if not css_tat_ca:
            return False, ["Chưa có file CSS"]
        low = css_tat_ca.lower()
        ct, dat = [], True
        for can in (":root", "--accent", "#fa9021", "#dc7000", "--bg", "--text"):
            if can not in low:
                dat = False
                ct.append("CSS thiếu «%s»" % can)
        if dat:
            ct.append("Đủ :root + --accent #FA9021 + --accent-2 #DC7000 + --bg/--text")
        return dat, ct
    chay("KT-12", "Biến màu gốc CSS: --orange #FA9021 / #DC7000 (plan mục 5)", kt12)

    # --- KT-13: khai báo font Fontshare self-host + fallback ---
    def kt13():
        if not css_tat_ca:
            return False, ["Chưa có file CSS"]
        low = css_tat_ca.lower()
        ct, dat = [], True
        for can, nhan in (("@font-face", "@font-face (self-host)"),
                          ("clash display", "Clash Display"),
                          ("satoshi", "Satoshi")):
            if can not in low:
                dat = False
                ct.append("CSS thiếu %s" % nhan)
        if "system-ui" not in low and "segoe ui" not in low:
            dat = False
            ct.append("CSS thiếu font dự phòng hệ thống (system-ui / Segoe UI)")
        if dat:
            ct.append("Đủ @font-face Clash Display + Satoshi + fallback hệ thống")
        return dat, ct
    chay("KT-13", "Font Clash Display + Satoshi self-host + fallback (C8-a, tiêu chí 9)", kt13)

    # --- KT-14: responsive.css đủ 3 breakpoint theo plan ---
    def kt14():
        if css_resp is None:
            return False, ["Chưa có css/responsive.css"]
        thieu = [bp for bp in ("1024px", "768px", "480px")
                 if not re.search(r"@media[^{]*" + bp, css_resp)]
        if thieu:
            return False, ["responsive.css thiếu @media cho: %s" % ", ".join(thieu)]
        return True, ["Đủ 3 breakpoint @media 1024px / 768px / 480px"]
    chay("KT-14", "Responsive đủ 3 breakpoint 1024/768/480 (plan mục 6, tiêu chí 5)", kt14)

    # --- KT-15: JS có menu mobile + IntersectionObserver scroll-reveal ---
    def kt15():
        if js_chinh is None:
            return False, ["Chưa có js/main.js"]
        low = js_chinh.lower()
        html_low = ((html1 or "") + (html2 or "")).lower()
        ct, dat = [], True
        if "intersectionobserver" not in low:
            dat = False
            ct.append("JS thiếu IntersectionObserver (scroll-reveal E1)")
        if "reveal" not in low:
            dat = False
            ct.append("JS thiếu xử lý reveal")
        dau_menu = ("hamburger", "menu-toggle", "nav-toggle", "burger", "menu-btn", "btn-menu")
        if not any(d in low or d in html_low for d in dau_menu):
            dat = False
            ct.append("Không thấy dấu vết nút menu mobile (hamburger/menu-toggle...) trong JS/HTML")
        if "classlist" not in low or "toggle" not in low:
            dat = False
            ct.append("JS thiếu classList.toggle cho menu mobile")
        if "addeventlistener" not in low:
            dat = False
            ct.append("JS thiếu addEventListener")
        if dat:
            ct.append("Đủ IntersectionObserver + reveal + menu mobile (classList.toggle)")
        return dat, ct
    chay("KT-15", "JS: menu mobile + IntersectionObserver scroll-reveal (tiêu chí 6)", kt15)

    # --- KT-16: tôn trọng prefers-reduced-motion trong CSS và JS ---
    def kt16():
        ct, dat = [], True
        if "prefers-reduced-motion" not in css_tat_ca:
            dat = False
            ct.append("CSS thiếu @media (prefers-reduced-motion...)")
        if js_chinh is None or "prefers-reduced-motion" not in js_chinh:
            dat = False
            ct.append("JS thiếu kiểm tra prefers-reduced-motion (matchMedia)")
        if dat:
            ct.append("Cả CSS và JS đều xử lý prefers-reduced-motion (E9)")
        return dat, ct
    chay("KT-16", "prefers-reduced-motion trong CSS + JS (E9, tiêu chí 7)", kt16)

    # --- KT-17 / KT-18: chuỗi chữ khóa của mẫu đúng trang ---
    def kt_chuoi_khoa(html_text, danh_sach, them=None):
        if html_text is None:
            return False, ["Chưa có file HTML"]
        chu = van_ban_tho(html_text)
        thieu = [c for c in danh_sach if c not in chu]
        if them:
            for nhan, cac_dang in them:
                if not any(d in chu for d in cac_dang):
                    thieu.append(nhan)
        if thieu:
            return False, ["Thiếu chuỗi khóa: %s" % " · ".join(thieu)]
        return True, ["Đủ %d chuỗi khóa của mẫu" % (len(danh_sach) + len(them or []))]

    chay("KT-17", "Chuỗi khóa trang 1: hero/trending/projects/footer (tiêu chí 1+2+9)",
         lambda: kt_chuoi_khoa(html1, CHUOI_KHOA_TRANG_1))
    chay("KT-18", "Chuỗi khóa trang 2: John smash/testimonials/contact (tiêu chí 1+2+9)",
         lambda: kt_chuoi_khoa(html2, CHUOI_KHOA_TRANG_2,
                               them=[("«liezh Robert» (tên card 1 theo figma-notes)",
                                      ["liezh Robert", "liezh"]),
                                     ("«.5min» (thời gian đọc card P2-2)",
                                      [".5min", "5min"])]))

    # --- KT-19: không còn placeholder cấm ---
    def kt19():
        if not os.path.isdir(site_dir):
            return False, ["Chưa có thư mục site/"]
        ct = []
        for goc, _d, files in os.walk(site_dir):
            for ten in files:
                if ten.lower().endswith((".html", ".css", ".js")):
                    noi_dung = (doc_file(os.path.join(goc, ten)) or "")
                    for cam in PLACEHOLDER_CAM:
                        if cam.lower() in noi_dung.lower():
                            ct.append("%s chứa placeholder cấm «%s»"
                                      % (os.path.relpath(os.path.join(goc, ten), site_dir), cam))
        if ct:
            return False, sorted(set(ct))[:20]
        return True, ["Không có TODO/placeholder cấm (Lorem của mẫu được giữ theo C5-a)"]
    chay("KT-19", "Không placeholder cấm ngoài Lorem của mẫu (tiêu chí 8+9)", kt19)

    # --- KT-20: comment tiếng Việt + file font woff2 ---
    def kt20():
        ct, dat = [], True
        for nhan, noi_dung, loai in (("css/style.css", css_chinh, "css"),
                                     ("css/responsive.css", css_resp, "css"),
                                     ("js/main.js", js_chinh, "js")):
            if noi_dung is None:
                dat = False
                ct.append("%s: chưa có file" % nhan)
                continue
            comments = trich_comment(noi_dung, loai)
            co_tv = bool(re.search(r"[\u00c0-\u024f\u1e00-\u1ef9]", comments))
            if not co_tv:
                dat = False
                ct.append("%s: comment chưa có tiếng Việt" % nhan)
        thu_muc_font = os.path.join(site_dir, "assets", "fonts")
        so_font = 0
        if os.path.isdir(thu_muc_font):
            so_font = len([f for f in os.listdir(thu_muc_font) if f.lower().endswith(".woff2")])
        if so_font == 0:
            dat = False
            ct.append("Chưa có file font .woff2 trong assets/fonts/ (kỳ vọng 5 weight theo plan)")
        if dat:
            ct.append("Comment tiếng Việt đủ 3 file chính · %d file woff2" % so_font)
        return dat, ct
    chay("KT-20", "Comment tiếng Việt (tiêu chí 11) + font woff2 self-host (C8-a)", kt20)

    # --- Tổng kết ---
    print()
    print("-" * 72)
    so_dat = 0
    for ma, ten, dat, chi_tiet in KET_QUA:
        trang_thai = "PASS" if dat else "FAIL"
        if dat:
            so_dat += 1
        print("[%s] %s — %s" % (trang_thai, ma, ten))
        for dong in chi_tiet:
            print("       · %s" % dong)
    print("-" * 72)
    print("Tổng: %d/%d mục đạt · %d mục chưa đạt" % (so_dat, len(KET_QUA), len(KET_QUA) - so_dat))
    if so_dat == len(KET_QUA):
        print("KẾT QUẢ: PASS — toàn bộ kiểm tra tự động đạt.")
        return 0
    print("KẾT QUẢ: FAIL — còn mục chưa đạt (ở Bước 7 chưa có code thì FAIL là ĐÚNG quy trình).")
    return 1


if __name__ == "__main__":
    sys.exit(main())
