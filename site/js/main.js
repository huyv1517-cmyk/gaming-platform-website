/* ============================================================
   HÀNH VI TRANG — menu mobile, hiện dần khi cuộn, nút Play giả lập,
   hiệu ứng nam châm cho nút chính ở hero. Dùng chung cho cả 2 trang:
   mọi đoạn mã đều tự kiểm tra phần tử có tồn tại hay không trước
   khi gắn sự kiện, để trang không có phần tử đó cũng không lỗi.
   ============================================================ */
(function () {
  'use strict';

  /* Đánh dấu trang đã có JS để CSS bật trạng thái ẩn của hiệu ứng reveal */
  document.documentElement.classList.add('js');

  /* Người dùng có yêu cầu giảm chuyển động hay không */
  var giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coChuot = window.matchMedia('(pointer: fine)').matches;

  /* --- Menu mobile: nút hamburger mở/đóng panel điều hướng --- */
  var nutMenu = document.getElementById('menuToggle');
  var thanhMenu = document.getElementById('mainNav');
  if (nutMenu && thanhMenu) {
    /* Hàm đóng menu dùng chung cho mọi cách đóng */
    function dongMenu() {
      thanhMenu.classList.remove('open');
      nutMenu.classList.remove('active');
      nutMenu.setAttribute('aria-expanded', 'false');
    }
    nutMenu.addEventListener('click', function () {
      var dangMo = thanhMenu.classList.toggle('open');
      nutMenu.classList.toggle('active', dangMo);
      nutMenu.setAttribute('aria-expanded', dangMo ? 'true' : 'false');
    });
    /* Bấm vào một mục trong menu thì tự đóng menu lại */
    thanhMenu.addEventListener('click', function (suKien) {
      if (suKien.target.closest('a')) {
        dongMenu();
      }
    });
    /* Bấm ra ngoài menu (và ngoài nút hamburger) thì đóng menu */
    document.addEventListener('click', function (suKien) {
      if (thanhMenu.classList.contains('open') &&
          !thanhMenu.contains(suKien.target) &&
          !nutMenu.contains(suKien.target)) {
        dongMenu();
      }
    });
    /* Bấm phím Escape thì đóng menu */
    document.addEventListener('keydown', function (suKien) {
      if (suKien.key === 'Escape' && thanhMenu.classList.contains('open')) {
        dongMenu();
      }
    });
  }

  /* --- Hiệu ứng hiện dần khi cuộn tới (scroll-reveal, E1) --- */
  var cacKhoi = document.querySelectorAll('.reveal');
  if (giamChuyenDong || !('IntersectionObserver' in window)) {
    /* Không chuyển động hoặc trình duyệt cũ: hiện hết ngay, không ẩn nội dung */
    cacKhoi.forEach(function (khoi) { khoi.classList.add('revealed'); });
  } else {
    var nguoiQuanSat = new IntersectionObserver(function (mucVao) {
      mucVao.forEach(function (muc, chiSo) {
        if (muc.isIntersecting) {
          /* Tạo nhịp so le nhẹ giữa các khối xuất hiện cùng lúc */
          muc.target.style.transitionDelay = (chiSo % 4) * 100 + 'ms';
          muc.target.classList.add('revealed');
          nguoiQuanSat.unobserve(muc.target);
        }
      });
    }, { threshold: 0.15 });
    cacKhoi.forEach(function (khoi) { nguoiQuanSat.observe(khoi); });
  }

  /* --- Nút Play ở mục video (S7): chỉ hiện thông báo giả lập, không nhúng video --- */
  var nutPlay = document.getElementById('playBtn');
  var dongThongBao = document.getElementById('playNote');
  if (nutPlay && dongThongBao) {
    nutPlay.addEventListener('click', function () {
      dongThongBao.hidden = !dongThongBao.hidden;
    });
  }

  /* --- Hiệu ứng nam châm: chỉ cho nút CTA chính ở hero, chỉ khi có chuột xịn --- */
  var nutNamCham = document.querySelector('.magnetic');
  if (nutNamCham && coChuot && !giamChuyenDong) {
    nutNamCham.addEventListener('pointermove', function (suKien) {
      var khung = nutNamCham.getBoundingClientRect();
      var lechX = suKien.clientX - (khung.left + khung.width / 2);
      var lechY = suKien.clientY - (khung.top + khung.height / 2);
      nutNamCham.style.transform = 'translate(' + lechX * 0.18 + 'px,' + lechY * 0.28 + 'px)';
    });
    nutNamCham.addEventListener('pointerleave', function () {
      nutNamCham.style.transform = '';
    });
  }
})();
