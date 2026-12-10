/* Preview UI mới YUME (2026-12-10, chờ PO duyệt):
   mở/đóng panel Âm thanh, ẩn/hiện giao diện, Esc hiện lại.
   Chỉ đụng lớp UI — không đổi pha, không ngắt âm thanh,
   không đặt lại bộ đếm; logic cảnh/mixer cũ giữ nguyên. */
(function () {
  var panel = document.getElementById('mixerPanel');
  var soundBtn = document.getElementById('soundPanelBtn');
  var closeBtn = document.getElementById('soundPanelClose');
  var hideBtn = document.getElementById('hideUiBtn');
  var showBtn = document.getElementById('showUiBtn');
  if (!panel || !soundBtn) return;

  function setPanel(open) {
    panel.classList.toggle('open', open);
    soundBtn.setAttribute('aria-expanded', String(open));
  }
  soundBtn.addEventListener('click', function () {
    setPanel(!panel.classList.contains('open'));
  });
  if (closeBtn) closeBtn.addEventListener('click', function () {
    setPanel(false);
    soundBtn.focus();
  });

  function setUiHidden(hidden) {
    document.body.classList.toggle('ui-hidden', hidden);
    if (hidden && showBtn) showBtn.focus();
    if (!hidden && hideBtn) hideBtn.focus();
  }
  if (hideBtn) hideBtn.addEventListener('click', function () { setUiHidden(true); });
  if (showBtn) showBtn.addEventListener('click', function () { setUiHidden(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('ui-hidden')) {
      setUiHidden(false);
    }
  });

  /* Hàng pha: đồng bộ aria-pressed với mục đang chọn (logic đổi pha
     vẫn của yume.js; ở đây chỉ phản ánh trạng thái cho bàn phím/đọc màn hình) */
  var pills = document.querySelectorAll('.time-pills .pill');
  function syncPills() {
    pills.forEach(function (p) {
      p.setAttribute('aria-pressed', String(p.classList.contains('active')));
    });
  }
  pills.forEach(function (p) { p.addEventListener('click', function () { setTimeout(syncPills, 0); }); });
  syncPills();
})();
