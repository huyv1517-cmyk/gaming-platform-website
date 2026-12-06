/* ============================================================
   FLOW — Generative Art Studio
   3 engine sinh tạo trên Canvas 2D:
   1) Kaleidoscope  — vẽ tay, nhân bản đối xứng gương
   2) Flow Field    — hạt chảy theo trường nhiễu sin/cos
   3) Orbital       — dải lụa quay quanh tâm
   Không thư viện ngoài. Comment tiếng Việt cho đội dễ bảo trì.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Hằng số & trạng thái chung ---------- */
  var BG = '#0b0b0e';                 // màu nền than của sân khấu
  var MAX_PARTICLES = 2600;           // trần số hạt flow field để giữ 60fps
  var MAX_UNDO = 20;                  // tối đa 20 bước hoàn tác (chỉ Kaleidoscope)
  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.getElementById('artCanvas');
  var ctx = canvas.getContext('2d');
  var stage = canvas.parentElement;
  var W = 0, H = 0, DPR = 1;          // kích thước canvas theo CSS pixel

  var mode = 'kaleido';               // chế độ hiện tại: kaleido | flow | orbit
  var running = true;                 // vòng lặp đang chạy hay không (tab ẩn thì dừng)
  var rafId = null;
  var lastTime = 0;

  /* ---------- Bảng màu ---------- */
  var PALETTES = {
    sunset: ['#ff6b6b', '#ffa36c', '#ffd93d', '#ff5e8a', '#9b5de5'],
    ocean:  ['#48cae4', '#00b4d8', '#90e0ef', '#06d6a0', '#caf0f8'],
    neon:   ['#f72585', '#b5179e', '#7209b7', '#00f5d4', '#fee440'],
    mono:   ['#ffffff', '#e8e8e8', '#cfcfcf', '#8a8a8a', '#5a5a5a'],
    candy:  ['#ff8fab', '#ffc2d1', '#a2d2ff', '#bdb2ff', '#caffbf']
  };
  var palette = PALETTES.sunset.slice();
  var colorTick = 0;                  // bộ đếm để luân chuyển màu trong palette
  var hue = 0;                        // sắc độ cầu vồng tự tăng theo thời gian

  function pickColor() {
    if (rainbowOn) {
      hue = (hue + 0.7) % 360;
      return 'hsl(' + hue.toFixed(1) + ', 95%, 62%)';
    }
    colorTick += 1;
    return palette[Math.floor(colorTick / 18) % palette.length];
  }
  function paletteColor(i) { return palette[i % palette.length]; }

  /* ---------- Kích thước canvas & DPR ---------- */
  function snapshotRaw() {
    // chụp lại toàn bộ canvas (theo pixel thật) để giữ tranh khi resize
    var c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    c.getContext('2d').drawImage(canvas, 0, 0);
    return c;
  }
  function fillBG() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  function resize() {
    var rect = stage.getBoundingClientRect();
    var old = (canvas.width > 0 && W > 0) ? snapshotRaw() : null;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(50, Math.floor(rect.width));
    H = Math.max(50, Math.floor(rect.height));
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fillBG();
    if (old) {
      // vẽ lại tranh cũ, co giãn theo kích thước mới
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(old, 0, 0, old.width, old.height, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    if (!orbitCenter) orbitCenter = { x: W / 2, y: H / 2 };
  }

  /* ---------- Undo (chỉ Kaleidoscope) ---------- */
  var undoStack = [];
  var btnUndo = document.getElementById('btnUndo');
  function pushUndo() {
    undoStack.push(snapshotRaw());
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    refreshUndoBtn();
  }
  function refreshUndoBtn() {
    btnUndo.disabled = (mode !== 'kaleido' || undoStack.length === 0);
  }
  btnUndo.addEventListener('click', function () {
    if (mode !== 'kaleido' || !undoStack.length) return;
    var snap = undoStack.pop();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
    refreshUndoBtn();
  });

  /* ============================================================
     ENGINE 1 — KALEIDOSCOPE
     ============================================================ */
  var symRange = document.getElementById('symRange');
  var symVal = document.getElementById('symVal');
  var brushRange = document.getElementById('brushRange');
  var brushVal = document.getElementById('brushVal');
  var rainbowToggle = document.getElementById('rainbowToggle');
  var rainbowOn = false;
  var drawing = false;
  var lastPt = null;

  symRange.addEventListener('input', function () { symVal.textContent = symRange.value; });
  brushRange.addEventListener('input', function () { brushVal.textContent = brushRange.value; });
  rainbowToggle.addEventListener('change', function () { rainbowOn = rainbowToggle.checked; });

  // vẽ 1 đoạn thẳng rồi nhân bản đối xứng quanh tâm canvas
  function drawSegment(x1, y1, x2, y2, style, width) {
    var cx = W / 2, cy = H / 2;
    var seg = parseInt(symRange.value, 10) || 8;
    var step = (Math.PI * 2) / seg;
    var i, m;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (i = 0; i < seg; i++) {
      for (m = 0; m < 2; m++) {           // m=1 là bản lật gương của m=0
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(step * i);
        if (m === 1) ctx.scale(1, -1);
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1 - cx, y1 - cy);
        ctx.lineTo(x2 - cx, y2 - cy);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* --- Auto-draw: bot tự vẽ đường cong mượt mà --- */
  var bot = { on: false, x: 0, y: 0, ang: 0.6, t: 0 };
  var btnAuto = document.getElementById('btnAuto');
  btnAuto.addEventListener('click', function () {
    if (REDUCED) return;                    // reduced-motion: tắt auto-draw mặc định
    bot.on = !bot.on;
    btnAuto.classList.toggle('on', bot.on);
    btnAuto.textContent = bot.on ? '🤖 Drawing…' : '🤖 Auto-draw';
    if (bot.on) {
      pushUndo();                           // cho phép hoàn tác cả "tác phẩm" của bot
      bot.x = W / 2 + (Math.random() - 0.5) * W * 0.3;
      bot.y = H / 2 + (Math.random() - 0.5) * H * 0.3;
      bot.ang = Math.random() * Math.PI * 2;
    }
  });
  if (REDUCED) { btnAuto.disabled = true; btnAuto.title = 'Disabled by reduced-motion preference'; }

  function stepBot(dt) {
    if (!bot.on || mode !== 'kaleido') return;
    bot.t += dt * 0.001;
    // hướng đi uốn lượn bằng tổ hợp sin/cos nhiều lớp — đường cong mượt, không gãy khúc
    bot.ang += Math.sin(bot.t * 0.9) * 0.045 + Math.cos(bot.t * 0.37) * 0.03;
    var sp = 3.1;
    var nx = bot.x + Math.cos(bot.ang) * sp;
    var ny = bot.y + Math.sin(bot.ang) * sp;
    // chạm mép thì dội hướng vào trong
    if (nx < 30 || nx > W - 30) { bot.ang = Math.PI - bot.ang; nx = bot.x + Math.cos(bot.ang) * sp; }
    if (ny < 30 || ny > H - 30) { bot.ang = -bot.ang; ny = bot.y + Math.sin(bot.ang) * sp; }
    drawSegment(bot.x, bot.y, nx, ny, pickColor(), parseInt(brushRange.value, 10) || 4);
    bot.x = nx; bot.y = ny;
  }

  /* ============================================================
     ENGINE 2 — FLOW FIELD (hạt + trường nhiễu)
     Trường góc được tạo từ noise "giả lập": cộng nhiều lớp sin/cos
     ở tần số khác nhau → dòng chảy hữu cơ, uốn lượn tự nhiên.
     ============================================================ */
  var particles = [];
  var flowT = 0;
  var mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };

  function fieldAngle(x, y, t) {
    var s = 0.0016;
    var n = Math.sin(x * s * 1.3 + t * 0.30)
          + Math.cos(y * s * 1.7 - t * 0.22)
          + Math.sin((x + y) * s * 0.6 + t * 0.15)
          + Math.sin(Math.hypot(x - W / 2, y - H / 2) * s * 2.2 - t * 0.4) * 0.6;
    return n * Math.PI;
  }
  function newParticle(px, py) {
    return {
      x: (px !== undefined ? px : Math.random() * W),
      y: (py !== undefined ? py : Math.random() * H),
      life: 140 + Math.random() * 220,
      ci: Math.floor(Math.random() * palette.length),
      sp: 1.1 + Math.random() * 1.3
    };
  }
  function spawnParticles(n, px, py) {
    for (var i = 0; i < n; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();  // quá trần thì bỏ hạt già nhất
      particles.push(newParticle(px, py));
    }
  }
  document.getElementById('btnRelease').addEventListener('click', function () {
    spawnParticles(650);
  });

  function fadeCanvas(alpha) {
    // phủ lớp nền bán trong suốt → vệt hạt mờ dần thành vệt khói màu
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(11, 11, 14,' + alpha + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function stepFlow(dt) {
    flowT += dt * 0.00016 * (REDUCED ? 0.45 : 1);
    fadeCanvas(0.055);
    var speedK = REDUCED ? 0.45 : 1;
    ctx.lineCap = 'round';
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = fieldAngle(p.x, p.y, flowT * 10);
      var vx = Math.cos(a) * p.sp * speedK * 1.7;
      var vy = Math.sin(a) * p.sp * speedK * 1.7;
      // gió theo chuột: hạt gần con trỏ bị cuốn theo hướng chuột di chuyển
      if (mouse.active) {
        var dx = p.x - mouse.x, dy = p.y - mouse.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < 16900) {                    // bán kính ~130px
          vx += mouse.vx * 0.16;
          vy += mouse.vy * 0.16;
        }
      }
      var nx = p.x + vx, ny = p.y + vy;
      ctx.strokeStyle = paletteColor(p.ci);
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      p.x = nx; p.y = ny;
      p.life -= 1;
      // hạt chết hoặc bay ra ngoài → tái sinh ở vị trí ngẫu nhiên (giữ mật độ ổn định)
      if (p.life <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) {
        particles[i] = newParticle();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     ENGINE 3 — ORBITAL RIBBONS
     Mỗi điểm quay quanh tâm, bán kính dao động sin → các đường
     cong đan vào nhau như dải lụa chuyển màu.
     ============================================================ */
  var orbiters = [];
  var orbitCenter = null;
  var orbitT = 0;

  function initOrbiters() {
    orbiters = [];
    var maxR = Math.min(W, H) * 0.46;
    var n = 110;
    for (var i = 0; i < n; i++) {
      orbiters.push({
        a: Math.random() * Math.PI * 2,
        r: 24 + (maxR - 24) * (i / n) + (Math.random() - 0.5) * 14,
        sp: (0.0035 + Math.random() * 0.006) * (Math.random() < 0.12 ? -1 : 1),
        fq: 0.4 + Math.random() * 1.1,
        amp: 6 + Math.random() * 22,
        ph: Math.random() * Math.PI * 2,
        ci: i % 997,
        px: null, py: null
      });
    }
  }
  function stepOrbit(dt) {
    orbitT += dt * 0.001 * (REDUCED ? 0.5 : 1);
    fadeCanvas(0.05);
    var cx = orbitCenter.x, cy = orbitCenter.y;
    ctx.lineCap = 'round';
    for (var i = 0; i < orbiters.length; i++) {
      var o = orbiters[i];
      o.a += o.sp * dt * 0.06;
      var r = o.r + Math.sin(orbitT * o.fq + o.ph) * o.amp;
      var x = cx + Math.cos(o.a) * r;
      var y = cy + Math.sin(o.a) * r * 0.94;
      if (o.px !== null) {
        ctx.strokeStyle = paletteColor(Math.floor(o.ci + orbitT * 3));
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(o.px, o.py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      o.px = x; o.py = y;
    }
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     Vòng lặp chính — chỉ chạy engine của chế độ hiện tại,
     dừng khi tab bị ẩn để tiết kiệm CPU.
     ============================================================ */
  function loop(now) {
    if (!running) { rafId = null; return; }
    var dt = Math.min(50, now - (lastTime || now));
    lastTime = now;
    if (mode === 'kaleido') stepBot(dt);
    else if (mode === 'flow') stepFlow(dt);
    else if (mode === 'orbit') stepOrbit(dt);
    rafId = requestAnimationFrame(loop);
  }
  function startLoop() {
    if (rafId === null) { lastTime = 0; rafId = requestAnimationFrame(loop); }
  }
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running) startLoop();
  });

  /* ============================================================
     Tương tác pointer (chuột + cảm ứng qua Pointer Events)
     ============================================================ */
  function eventPos(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  var stageHint = document.getElementById('stageHint');
  var hintFaded = false;
  function fadeHint() {
    if (!hintFaded) { hintFaded = true; stageHint.classList.add('faded'); }
  }

  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    var p = eventPos(e);
    fadeHint();
    if (mode === 'kaleido') {
      pushUndo();
      drawing = true;
      lastPt = p;
      // chấm mở đầu để click đơn lẻ cũng để lại dấu
      drawSegment(p.x, p.y, p.x + 0.01, p.y + 0.01, pickColor(), parseInt(brushRange.value, 10) || 4);
    } else if (mode === 'flow') {
      spawnParticles(180, p.x, p.y);
      mouse.x = p.x; mouse.y = p.y; mouse.active = true;
    } else if (mode === 'orbit') {
      // bấm canvas = dời tâm quỹ đạo tới đó + đổi nhịp quay ngẫu nhiên
      orbitCenter = { x: p.x, y: p.y };
      for (var i = 0; i < orbiters.length; i++) {
        orbiters[i].fq = 0.4 + Math.random() * 1.1;
        orbiters[i].px = null; orbiters[i].py = null;
      }
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = eventPos(e);
    // vận tốc chuột cho hiệu ứng gió ở Flow Field
    mouse.vx = p.x - mouse.x; mouse.vy = p.y - mouse.y;
    mouse.x = p.x; mouse.y = p.y; mouse.active = true;
    if (mode === 'kaleido' && drawing && lastPt) {
      drawSegment(lastPt.x, lastPt.y, p.x, p.y, pickColor(), parseInt(brushRange.value, 10) || 4);
      lastPt = p;
    }
  });
  function endPointer() { drawing = false; lastPt = null; mouse.active = false; mouse.vx = 0; mouse.vy = 0; }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', function () { mouse.active = false; });

  /* ============================================================
     Điều khiển giao diện: chế độ, bảng màu, hành động chung
     ============================================================ */
  var HINTS = {
    kaleido: 'Drag on the canvas — every stroke blooms into a mandala.',
    flow: 'Particles ride an invisible current. Move your cursor to stir the wind.',
    orbit: 'Silk ribbons orbit a living center. Click anywhere to move it.'
  };
  var modeTabs = document.querySelectorAll('.mode-tab');
  var toolGroups = {
    kaleido: document.getElementById('toolsKaleido'),
    flow: document.getElementById('toolsFlow'),
    orbit: document.getElementById('toolsOrbit')
  };
  function setMode(next) {
    mode = next;
    modeTabs.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mode') === next); });
    Object.keys(toolGroups).forEach(function (k) { toolGroups[k].classList.toggle('hidden', k !== next); });
    stageHint.textContent = HINTS[next];
    stageHint.classList.remove('faded'); hintFaded = false;
    if (next === 'flow' && particles.length === 0) spawnParticles(1400);
    if (next === 'orbit' && orbiters.length === 0) initOrbiters();
    refreshUndoBtn();
  }
  modeTabs.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });

  // bảng màu preset
  var paletteBtns = document.querySelectorAll('.palette-btn');
  function setPalette(name, colors) {
    palette = colors.slice();
    paletteBtns.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-palette') === name); });
  }
  paletteBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var name = b.getAttribute('data-palette');
      if (PALETTES[name]) setPalette(name, PALETTES[name]);
    });
  });
  // bảng màu ngẫu nhiên: chọn sắc độ gốc rồi rải các màu hài hoà quanh nó
  document.getElementById('btnPaletteRandom').addEventListener('click', function () {
    var base = Math.random() * 360;
    var cols = [];
    for (var i = 0; i < 5; i++) {
      var h = (base + i * 38 + Math.random() * 22) % 360;
      cols.push('hsl(' + h.toFixed(0) + ', 88%, ' + (55 + Math.random() * 14).toFixed(0) + '%)');
    }
    setPalette('__random__', cols);
  });

  // Xoá sạch sân khấu (Kaleidoscope thì lưu undo trước)
  document.getElementById('btnClear').addEventListener('click', function () {
    if (mode === 'kaleido') pushUndo();
    fillBG();
    if (mode === 'flow') particles = [];
    if (mode === 'orbit') { for (var i = 0; i < orbiters.length; i++) { orbiters[i].px = null; orbiters[i].py = null; } }
  });

  /* --- Lưu PNG + thêm thumbnail vào gallery --- */
  var galleryStrip = document.getElementById('galleryStrip');
  var galleryEmpty = document.getElementById('galleryEmpty');
  var overlay = document.getElementById('workOverlay');
  var overlayImg = document.getElementById('overlayImg');
  document.getElementById('btnSave').addEventListener('click', function () {
    var url = canvas.toDataURL('image/png');
    // tải file xuống máy
    var a = document.createElement('a');
    a.href = url;
    a.download = 'flow-artwork-' + Date.now() + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // thêm thumbnail vào dải tác phẩm
    if (galleryEmpty) galleryEmpty.style.display = 'none';
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'Saved artwork';
    img.title = 'Click to view larger';
    img.addEventListener('click', function () {
      overlayImg.src = url;
      overlay.hidden = false;
    });
    galleryStrip.appendChild(img);
    img.scrollIntoView({ behavior: 'smooth', inline: 'end', block: 'nearest' });
  });
  document.getElementById('overlayClose').addEventListener('click', function () { overlay.hidden = true; });
  overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') overlay.hidden = true; });

  // Toàn màn hình
  document.getElementById('btnFull').addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  });
  document.addEventListener('fullscreenchange', function () { setTimeout(resize, 60); });

  /* ---------- Khởi động ---------- */
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  resize();
  setMode('kaleido');
  startLoop();
})();
