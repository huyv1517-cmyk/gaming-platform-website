/* ============================================================
   HÀNH VI 3 TRANG MỚI — Thư viện Games, Chi tiết game, About Us.
   Dữ liệu lấy từ biến toàn cục GAMES (js/games-data.js).
   Mỗi khối đều tự kiểm tra phần tử có tồn tại hay không, nên file
   này nạp ở trang nào cũng an toàn. Comment tiếng Việt theo quy ước.
   ============================================================ */
(function () {
  'use strict';

  /* Chống lỗi HTML khi chèn dữ liệu vào chuỗi giao diện */
  function thoatHTML(chuoi) {
    return String(chuoi)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Định dạng số người theo dõi kiểu 41,200 */
  function dinhDangSo(so) {
    return Number(so).toLocaleString('en-US');
  }

  /* Icon ngọn lửa dùng cho dòng Followers (giống trang chủ) */
  var iconLua = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="#FA9021" d="M12 2s1 3-1.5 5.5C8 10 8 12 9.5 13.5c.8-.8 1.2-1.7 1.3-2.7 1.7 1.2 3.2 3 3.2 5.2A5 5 0 0 1 9 20.5c-2.5-.4-5-2.6-5-6C4 8 9 5 12 2Z"/></svg>';

  /* Icon dấu tick xanh cho checklist tính năng (giống mục S7 trang chủ) */
  var iconTick = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#2ecc71"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

  var coDuLieu = (typeof GAMES !== 'undefined') && Array.isArray(GAMES);

  /* ==========================================================
     A. TRANG THƯ VIỆN — render lưới, lọc genre, tìm kiếm, sắp xếp
     ========================================================== */
  var luoiGame = document.getElementById('gameGrid');
  if (luoiGame && coDuLieu) {
    var oTimKiem = document.getElementById('gameSearch');
    var oSapXep = document.getElementById('gameSort');
    var khoiRong = document.getElementById('gameEmpty');
    var cacNutLoc = document.querySelectorAll('[data-genre]');
    var genreDangChon = 'All';

    /* Dựng HTML cho một thẻ game — cả thẻ là link sang trang chi tiết */
    function theGame(game) {
      return '<a class="game-card lib-card" href="game-detail.html?id=' + thoatHTML(game.id) + '">' +
        '<img src="' + thoatHTML(game.img) + '" alt="' + thoatHTML(game.title) + ' game artwork" loading="lazy">' +
        '<div class="lib-card-body">' +
          '<h3>' + thoatHTML(game.title) + '</h3>' +
          '<p class="lib-meta"><span class="genre-chip">' + thoatHTML(game.genre) + '</span>' +
          '<span class="lib-rating" aria-label="Rated ' + game.rating + ' out of 5">&#9733; ' + Number(game.rating).toFixed(1) + '</span>' +
          '<span class="lib-year">' + game.year + '</span></p>' +
          '<p class="followers">' + iconLua + ' ' + dinhDangSo(game.followers) + ' Followers</p>' +
        '</div></a>';
    }

    /* Lọc theo genre + từ khoá, sắp xếp, rồi vẽ lại lưới */
    function veLuoi() {
      var tuKhoa = oTimKiem ? oTimKiem.value.trim().toLowerCase() : '';
      var kieuSapXep = oSapXep ? oSapXep.value : 'followers';

      var danhSach = GAMES.filter(function (game) {
        var khopGenre = (genreDangChon === 'All' || game.genre === genreDangChon);
        var khopTuKhoa = !tuKhoa ||
          game.title.toLowerCase().indexOf(tuKhoa) !== -1 ||
          game.genre.toLowerCase().indexOf(tuKhoa) !== -1;
        return khopGenre && khopTuKhoa;
      });

      /* Sắp xếp trên bản sao để không đổi thứ tự gốc của dữ liệu */
      danhSach = danhSach.slice().sort(function (a, b) {
        if (kieuSapXep === 'rating') { return b.rating - a.rating; }
        if (kieuSapXep === 'newest') { return b.year - a.year; }
        return b.followers - a.followers; /* mặc định: followers giảm dần */
      });

      luoiGame.innerHTML = danhSach.map(theGame).join('');
      if (khoiRong) { khoiRong.hidden = danhSach.length > 0; }
      luoiGame.hidden = danhSach.length === 0;
    }

    /* Bấm tab thể loại: đổi trạng thái active rồi vẽ lại */
    cacNutLoc.forEach(function (nut) {
      nut.addEventListener('click', function () {
        cacNutLoc.forEach(function (n) { n.classList.remove('active'); });
        nut.classList.add('active');
        genreDangChon = nut.getAttribute('data-genre') || 'All';
        veLuoi();
      });
    });
    /* Gõ tới đâu lọc tới đó */
    if (oTimKiem) { oTimKiem.addEventListener('input', veLuoi); }
    if (oSapXep) { oSapXep.addEventListener('change', veLuoi); }

    veLuoi();
  }

  /* ==========================================================
     B. TRANG CHI TIẾT — đọc ?id= trên URL và render game tương ứng
     ========================================================== */
  var khoiChiTiet = document.getElementById('gameDetail');
  if (khoiChiTiet && coDuLieu) {
    var thamSo = new URLSearchParams(window.location.search);
    var idCanTim = thamSo.get('id');
    var game = null;
    for (var i = 0; i < GAMES.length; i++) {
      if (GAMES[i].id === idCanTim) { game = GAMES[i]; break; }
    }

    if (!game) {
      /* id lạ hoặc thiếu: hiện khối báo không tìm thấy + nút về thư viện */
      khoiChiTiet.innerHTML =
        '<div class="detail-notfound">' +
          '<h1>Game not found</h1>' +
          '<p>We could not find the game you are looking for. It may have been moved or the link is broken.</p>' +
          '<a class="btn btn-primary" href="games.html">Back to Game Library <span class="btn-arrow" aria-hidden="true">&rarr;</span></a>' +
        '</div>';
    } else {
      document.title = game.title + ' — Gamecamo{}';

      /* Checklist tính năng suy theo thể loại của game */
      var tinhNangTheoGenre = {
        'Action':    ['Fluid combo combat with unlockable skills', 'Epic boss encounters in every chapter', 'New Game+ mode with harder enemy patterns', 'Full controller support and remappable keys'],
        'Shooter':   ['Tactical squad-based multiplayer modes', 'Ranked seasons with exclusive rewards', 'Destructible cover and dynamic maps', 'Anti-cheat protected dedicated servers'],
        'Racing':    ['30+ circuits with day and night variants', 'Deep tuning: gear, aero and nitro setups', 'Split-screen and online leagues up to 12 players', 'Photo-finish replays and ghost rivals'],
        'RPG':       ['Branching story shaped by your choices', 'Party of companions with personal quests', 'Crafting, guilds and player housing', 'Post-launch expansions included in season pass'],
        'Strategy':  ['Deep build-order and resource systems', 'Campaign plus endless skirmish mode', 'Asymmetric factions with unique tech trees', 'Replay theatre and mod support'],
        'Adventure': ['Hand-crafted world full of secrets', 'Puzzle design that respects your time', 'Dynamic soundtrack that responds to your play', 'Collectibles and a hidden true ending']
      };
      var tinhNang = tinhNangTheoGenre[game.genre] || tinhNangTheoGenre['Adventure'];
      var mucTinhNang = tinhNang.map(function (dong) {
        return '<li>' + iconTick + ' ' + thoatHTML(dong) + '</li>';
      }).join('');

      /* Bảng cấu hình tối thiểu: số liệu suy chung theo năm phát hành */
      var cauHinh = [
        ['OS', 'Windows 10 64-bit or later'],
        ['Processor', game.year >= 2023 ? 'Intel Core i5-11400 / Ryzen 5 5600' : 'Intel Core i5-8400 / Ryzen 5 2600'],
        ['Memory', game.year >= 2023 ? '16 GB RAM' : '8 GB RAM'],
        ['Graphics', game.year >= 2023 ? 'GeForce RTX 3060 / Radeon RX 6600' : 'GeForce GTX 1060 / Radeon RX 580'],
        ['Storage', (20 + (game.year - 2019) * 5) + ' GB available space']
      ];
      var hangCauHinh = cauHinh.map(function (hang) {
        return '<tr><th scope="row">' + hang[0] + '</th><td>' + hang[1] + '</td></tr>';
      }).join('');

      khoiChiTiet.innerHTML =
        '<p class="breadcrumb"><a href="index.html">Home</a> &gt; <a href="games.html">Games</a> &gt; <span>' + thoatHTML(game.title) + '</span></p>' +
        '<figure class="detail-banner"><img src="' + thoatHTML(game.img) + '" alt="' + thoatHTML(game.title) + ' key artwork"></figure>' +
        '<div class="detail-head">' +
          '<div>' +
            '<h1>' + thoatHTML(game.title) + '</h1>' +
            '<p class="lib-meta detail-meta"><span class="genre-chip">' + thoatHTML(game.genre) + '</span>' +
            '<span class="lib-rating">&#9733; ' + Number(game.rating).toFixed(1) + ' / 5</span>' +
            '<span>' + game.year + '</span></p>' +
          '</div>' +
          '<p class="followers detail-followers">' + iconLua + ' ' + dinhDangSo(game.followers) + ' Followers</p>' +
        '</div>' +
        '<p class="detail-desc">' + thoatHTML(game.desc) + '</p>' +
        '<div class="detail-cols">' +
          '<div><h2>Key Features</h2><ul class="checklist">' + mucTinhNang + '</ul></div>' +
          '<div><h2>Minimum Requirements</h2>' +
            '<table class="spec-table"><tbody>' + hangCauHinh + '</tbody></table></div>' +
        '</div>' +
        '<p class="detail-cta"><button class="btn btn-primary" id="playNowBtn" type="button">Play Now <span class="btn-arrow" aria-hidden="true">&rarr;</span></button></p>' +
        '<p class="detail-note" id="playNowNote" hidden>Full game download is not included in this static version.</p>';

      /* Nút Play Now tĩnh: bấm để hiện ghi chú, giống nút Play ở trang 1 */
      var nutPlayNow = document.getElementById('playNowBtn');
      var ghiChuPlay = document.getElementById('playNowNote');
      if (nutPlayNow && ghiChuPlay) {
        nutPlayNow.addEventListener('click', function () {
          ghiChuPlay.hidden = !ghiChuPlay.hidden;
        });
      }
    }
  }

  /* ==========================================================
     C. TRANG ABOUT — đếm số lên khi cuộn tới (data-count)
     ========================================================== */
  var cacSoLieu = document.querySelectorAll('[data-count]');
  if (cacSoLieu.length) {
    var giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Gán giá trị đích kèm hậu tố (ví dụ "M+", "+") khai báo ở data-suffix */
    function ganGiaTri(phanTu, giaTri) {
      phanTu.textContent = Math.round(giaTri) + (phanTu.getAttribute('data-suffix') || '');
    }
    function demLen(phanTu) {
      var dich = parseFloat(phanTu.getAttribute('data-count')) || 0;
      if (giamChuyenDong || !('requestAnimationFrame' in window)) {
        ganGiaTri(phanTu, dich);
        return;
      }
      var thoiGianBatDau = null;
      var thoiLuong = 1400; /* mili-giây cho một lượt đếm */
      function buoc(thoiGian) {
        if (!thoiGianBatDau) { thoiGianBatDau = thoiGian; }
        var tienDo = Math.min((thoiGian - thoiGianBatDau) / thoiLuong, 1);
        /* Hàm easing ease-out cho cảm giác chậm dần về cuối */
        ganGiaTri(phanTu, dich * (1 - Math.pow(1 - tienDo, 3)));
        if (tienDo < 1) { requestAnimationFrame(buoc); }
      }
      requestAnimationFrame(buoc);
    }

    if (!('IntersectionObserver' in window)) {
      cacSoLieu.forEach(demLen);
    } else {
      var nguoiQuanSatSo = new IntersectionObserver(function (mucVao) {
        mucVao.forEach(function (muc) {
          if (muc.isIntersecting) {
            demLen(muc.target);
            nguoiQuanSatSo.unobserve(muc.target);
          }
        });
      }, { threshold: 0.4 });
      cacSoLieu.forEach(function (phanTu) { nguoiQuanSatSo.observe(phanTu); });
    }
  }
})();
