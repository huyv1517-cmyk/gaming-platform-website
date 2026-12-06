/* ============================================================
   ORBIT — mô phỏng hệ Mặt Trời trên Canvas 2D.
   - 8 hành tinh quay theo chu kỳ tương đối thật, vẽ gradient.
   - Camera: xem tự do hoặc "follow" một hành tinh (giữ nó ở tâm
     và phóng to mượt); click hành tinh để chọn, Free view để thoát.
   - Hai chế độ kích thước (scale): dễ nhìn / tương đối thật.
   - Sao nền 2 lớp nhấp nháy, sao băng ngẫu nhiên.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Dữ kiện thật của 8 hành tinh ---------- */
  var PLANETS = [
    { name: "Mercury", diameterKm: 4879, diameter: "4,879 km", distance: "57.9M km", period: "88 days", periodDays: 88, moons: "0", temp: "167°C",
      orbit: 70, angle: 0.6, colors: ["#e8dcc8", "#a89a80", "#4c4438"],
      desc: "The smallest planet and the closest to the Sun. Its cratered surface swings between scorching days and freezing nights." },
    { name: "Venus", diameterKm: 12104, diameter: "12,104 km", distance: "108.2M km", period: "225 days", periodDays: 225, moons: "0", temp: "464°C",
      orbit: 100, angle: 2.4, colors: ["#ffe9bb", "#e0a458", "#7a4a1e"],
      desc: "Wrapped in thick acid clouds, Venus is the hottest planet of all. It spins backwards, and a single day there lasts longer than its year." },
    { name: "Earth", diameterKm: 12742, diameter: "12,742 km", distance: "149.6M km", period: "365 days", periodDays: 365, moons: "1", temp: "15°C",
      orbit: 134, angle: 4.2, colors: ["#bfe3ff", "#3d7bd6", "#0d2b57"],
      desc: "Our home — the only known world with liquid-water oceans and life. Its atmosphere and magnetic field shield a remarkably stable climate." },
    { name: "Mars", diameterKm: 6779, diameter: "6,779 km", distance: "227.9M km", period: "687 days", periodDays: 687, moons: "2", temp: "−65°C",
      orbit: 168, angle: 1.2, colors: ["#ffc9a3", "#c65a2e", "#5e2410"],
      desc: "The red planet hosts the tallest volcano in the solar system. Ancient riverbeds hint that Mars was once warm, wet and possibly habitable." },
    { name: "Jupiter", diameterKm: 139820, diameter: "139,820 km", distance: "778.5M km", period: "11.9 years", periodDays: 4333, moons: "95", temp: "−110°C",
      orbit: 226, angle: 5.3, colors: ["#ffe8c9", "#c89b6a", "#6b4526"],
      desc: "A gas giant more massive than every other planet combined. Its Great Red Spot is a storm wider than Earth that has raged for centuries." },
    { name: "Saturn", diameterKm: 116460, diameter: "116,460 km", distance: "1.43B km", period: "29.4 years", periodDays: 10759, moons: "146", temp: "−140°C",
      orbit: 286, angle: 3.1, colors: ["#fdf0cd", "#d9b878", "#7d6030"], ring: true,
      desc: "Famous for its dazzling rings of ice and rock, some only metres thick. Saturn is so light that it would float in a big enough ocean." },
    { name: "Uranus", diameterKm: 50724, diameter: "50,724 km", distance: "2.87B km", period: "84 years", periodDays: 30687, moons: "28", temp: "−195°C",
      orbit: 336, angle: 0.2, colors: ["#dcfbff", "#7fc9cf", "#2c5f6e"],
      desc: "An ice giant tipped almost completely on its side, rolling around the Sun like a barrel. Methane in its air gives it a pale cyan glow." },
    { name: "Neptune", diameterKm: 49244, diameter: "49,244 km", distance: "4.50B km", period: "164.8 years", periodDays: 60190, moons: "16", temp: "−200°C",
      orbit: 380, angle: 4.8, colors: ["#cfe0ff", "#3f66d4", "#12275e"],
      desc: "The most distant planet, a deep-blue world of supersonic winds — the fastest in the solar system, topping 2,000 km/h." }
  ];

  /* ---------- Tham chiếu DOM ---------- */
  var canvas = document.getElementById("orbitCanvas");
  var ctx = canvas.getContext("2d");
  var speedRange = document.getElementById("speedRange");
  var speedVal = document.getElementById("speedVal");
  var btnPause = document.getElementById("btnPause");
  var tglLabels = document.getElementById("tglLabels");
  var tglOrbits = document.getElementById("tglOrbits");
  var btnScale = document.getElementById("btnScale");
  var card = document.getElementById("planetCard");
  var cardName = document.getElementById("cardName");
  var cardDesc = document.getElementById("cardDesc");
  var cardStats = document.getElementById("cardStats");
  var pills = Array.prototype.slice.call(document.querySelectorAll("[data-planet]"));

  /* Người dùng giảm chuyển động: mặc định chậm lại, tắt sao băng */
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Trạng thái mô phỏng ---------- */
  var SUN_DIAMETER = 1392700;              // km — mẫu số cho chế độ kích thước thật
  var simTime = 0;                          // thời gian mô phỏng (giây)
  var speed = REDUCED ? 0.3 : parseFloat(speedRange.value);
  var paused = false;
  var realScale = false;                    // false = dễ nhìn, true = tương đối thật
  var scaleBlend = 0;                       // 0..1 — nội suy mượt giữa hai chế độ scale
  var following = null;                     // hành tinh đang được camera theo dõi
  var EARTH_W = (Math.PI * 2) / 26;         // Trái Đất quay 1 vòng trong 26 giây ở tốc độ 1x

  if (REDUCED) { speedRange.value = "0.3"; }
  speedVal.textContent = speed.toFixed(1) + "×";

  /* Mỗi hành tinh: bán kính hiển thị ở hai chế độ + vị trí hiện tại */
  PLANETS.forEach(function (p) {
    p.rEasy = 3 + Math.sqrt(p.diameterKm) / 15;
    p.rReal = Math.max(1.4, 170 * p.diameterKm / SUN_DIAMETER);
    p.rCur = p.rEasy;
    p.x = 0; p.y = 0;
  });

  /* ---------- Camera ---------- */
  var cam = { x: 0, y: 0, zoom: 1 };
  var baseFit = 1; // hệ số co giãn để vừa màn hình, tính khi resize

  /* ---------- Sao nền 2 lớp ---------- */
  function lamSao(n, rMin, rMax) {
    var arr = [];
    for (var i = 0; i < n; i++) {
      arr.push({ x: Math.random() * 2400, y: Math.random() * 2400,
                 r: rMin + Math.random() * (rMax - rMin),
                 phase: Math.random() * Math.PI * 2, tw: 0.4 + Math.random() * 1.4 });
    }
    return arr;
  }
  var starsFar = lamSao(150, 0.5, 1.1);
  var starsNear = lamSao(80, 0.9, 1.9);

  /* ---------- Sao băng ---------- */
  var meteors = [];
  var meteorTimer = 5 + Math.random() * 6;

  /* ---------- Kích thước canvas ---------- */
  var W = 0, H = 0;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    baseFit = (Math.min(W, H) / 2) / 440;
  }
  window.addEventListener("resize", resize);
  resize();

  /* Chuyển đổi toạ độ thế giới -> màn hình */
  function toScreen(wx, wy) {
    return [W / 2 + (wx - cam.x) * baseFit * cam.zoom,
            H / 2 + (wy - cam.y) * baseFit * cam.zoom];
  }

  /* ---------- Chọn hành tinh / thoát theo dõi ---------- */
  function selectPlanet(p) {
    following = p;
    cardName.textContent = p.name;
    cardDesc.textContent = p.desc;
    var rows = [["Diameter", p.diameter], ["Distance from Sun", p.distance],
                ["Orbital period", p.period], ["Moons", p.moons],
                ["Avg. temperature", p.temp]];
    cardStats.innerHTML = rows.map(function (r) {
      return '<div class="row"><dt>' + r[0] + "</dt><dd>" + r[1] + "</dd></div>";
    }).join("");
    card.classList.add("open");
    card.setAttribute("aria-hidden", "false");
    pills.forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-planet") === p.name); });
  }
  function freeView() {
    following = null;
    card.classList.remove("open");
    card.setAttribute("aria-hidden", "true");
    pills.forEach(function (b) { b.classList.remove("active"); });
  }
  document.getElementById("btnFreeView").addEventListener("click", freeView);
  document.getElementById("btnCloseCard").addEventListener("click", freeView);
  pills.forEach(function (b) {
    b.addEventListener("click", function () {
      var p = PLANETS.filter(function (x) { return x.name === b.getAttribute("data-planet"); })[0];
      if (p) selectPlanet(p);
    });
  });

  /* Click lên canvas: hit-test bằng khoảng cách tới từng hành tinh */
  canvas.addEventListener("click", function (e) {
    var wx = (e.clientX - W / 2) / (baseFit * cam.zoom) + cam.x;
    var wy = (e.clientY - H / 2) / (baseFit * cam.zoom) + cam.y;
    var best = null, bestD = Infinity;
    PLANETS.forEach(function (p) {
      var d = Math.hypot(wx - p.x, wy - p.y);
      var vung = Math.max(p.rCur, 18 / (baseFit * cam.zoom)); // phóng đại vùng bấm cho mobile
      if (d < vung && d < bestD) { best = p; bestD = d; }
    });
    if (best) { selectPlanet(best); return; }
    /* Bấm trúng Mặt Trời -> quay về xem tự do */
    var sunR = (30 + (170 - 30) * scaleBlend);
    if (Math.hypot(wx, wy) < sunR) freeView();
  });

  /* ---------- Điều khiển ---------- */
  speedRange.addEventListener("input", function () {
    speed = parseFloat(speedRange.value);
    speedVal.textContent = speed.toFixed(1) + "×";
  });
  btnPause.addEventListener("click", function () {
    paused = !paused;
    btnPause.textContent = paused ? "Play" : "Pause";
  });
  btnScale.addEventListener("click", function () {
    realScale = !realScale;
    btnScale.textContent = "Real scale: " + (realScale ? "On" : "Off");
  });

  /* ---------- Vẽ ---------- */
  function veSaoLop(stars, factor, t) {
    var ox = cam.x * baseFit * cam.zoom * factor;
    var oy = cam.y * baseFit * cam.zoom * factor;
    ctx.fillStyle = "#ffffff";
    stars.forEach(function (s) {
      var sx = ((s.x - ox) % W + W) % W;
      var sy = ((s.y - oy) % H + H) % H;
      var a = 0.25 + 0.55 * Math.abs(Math.sin(t * s.tw + s.phase));
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function veSaoBang(dt) {
    if (REDUCED) return;
    meteorTimer -= dt;
    if (meteorTimer <= 0) {
      meteorTimer = 6 + Math.random() * 8; // ngẫu nhiên mỗi 6–14 giây
      var goc = Math.PI * (0.65 + Math.random() * 0.3);
      var v = 520 + Math.random() * 260;
      meteors.push({ x: Math.random() * W * 0.8 + W * 0.15, y: Math.random() * H * 0.3,
                     vx: Math.cos(goc) * v, vy: -Math.sin(goc) * v * 0.6, life: 1 });
    }
    meteors = meteors.filter(function (m) { return m.life > 0; });
    meteors.forEach(function (m) {
      m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt * 1.1;
      var tx = m.x - m.vx * 0.14, ty = m.y - m.vy * 0.14;
      var g = ctx.createLinearGradient(m.x, m.y, tx, ty);
      g.addColorStop(0, "rgba(255,255,255," + (0.9 * Math.max(m.life, 0)) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
    });
  }

  function veMatTroi(t) {
    var s = toScreen(0, 0);
    var r = (30 + (170 - 30) * scaleBlend) * baseFit * cam.zoom;
    var pulse = 1 + Math.sin(t * 1.6) * 0.02;
    var glow = ctx.createRadialGradient(s[0], s[1], r * 0.4, s[0], s[1], r * 3.4 * pulse);
    glow.addColorStop(0, "rgba(255,190,70,0.55)");
    glow.addColorStop(0.5, "rgba(255,140,40,0.16)");
    glow.addColorStop(1, "rgba(255,120,30,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s[0], s[1], r * 3.4 * pulse, 0, Math.PI * 2); ctx.fill();
    var body = ctx.createRadialGradient(s[0] - r * 0.25, s[1] - r * 0.25, r * 0.1, s[0], s[1], r);
    body.addColorStop(0, "#fff6d8"); body.addColorStop(0.55, "#ffd23e"); body.addColorStop(1, "#f08c00");
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, Math.PI * 2); ctx.fill();
  }

  function veHanhTinh(p) {
    var s = toScreen(p.x, p.y);
    var r = p.rCur * baseFit * cam.zoom;
    /* Vành Sao Thổ: nửa sau vẽ trước thân hành tinh */
    if (p.ring) {
      ctx.save();
      ctx.translate(s[0], s[1]); ctx.rotate(-0.42); ctx.scale(1, 0.36);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(216,186,138,0.45)"; ctx.lineWidth = r * 0.55; ctx.stroke();
      ctx.restore();
    }
    /* Gradient với phía sáng hướng về Mặt Trời (tâm hệ) */
    var ang = (p.aCur !== undefined ? p.aCur : p.angle);
    var dx = -Math.cos(ang), dy = -Math.sin(ang);
    var g = ctx.createRadialGradient(s[0] + dx * r * 0.45, s[1] + dy * r * 0.45, r * 0.12, s[0], s[1], r * 1.05);
    g.addColorStop(0, p.colors[0]); g.addColorStop(0.55, p.colors[1]); g.addColorStop(1, p.colors[2]);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, Math.PI * 2); ctx.fill();
    /* Vành Sao Thổ: nửa trước phủ lên thân */
    if (p.ring) {
      ctx.save();
      ctx.translate(s[0], s[1]); ctx.rotate(-0.42); ctx.scale(1, 0.36);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI);
      ctx.strokeStyle = "rgba(226,198,150,0.75)"; ctx.lineWidth = r * 0.55; ctx.stroke();
      ctx.restore();
    }
    /* Nhãn tên đi theo hành tinh */
    if (tglLabels.checked) {
      ctx.font = "500 11px Satoshi, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(230,238,255,0.85)";
      ctx.fillText(p.name, s[0], s[1] - r - 7);
    }
    /* Vòng highlight khi đang được theo dõi */
    if (following === p) {
      ctx.beginPath(); ctx.arc(s[0], s[1], r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,179,64,0.8)"; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }

  /* ---------- Vòng lặp chính ---------- */
  var lastTime = 0, rafId = null;
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    var dt = Math.min((now - lastTime) / 1000 || 0, 0.05);
    lastTime = now;
    var t = now / 1000;
    if (!paused) simTime += dt * speed;

    /* Nội suy chế độ scale cho mượt */
    scaleBlend += ((realScale ? 1 : 0) - scaleBlend) * 0.06;

    /* Cập nhật vị trí hành tinh theo chu kỳ tương đối */
    PLANETS.forEach(function (p) {
      var w = EARTH_W * 365 / p.periodDays;
      var a = p.angle + w * simTime;
      p.x = Math.cos(a) * p.orbit;
      p.y = Math.sin(a) * p.orbit;
      p.aCur = a;
      p.rCur = p.rEasy + (p.rReal - p.rEasy) * scaleBlend;
    });

    /* Camera: follow hành tinh hoặc về tâm hệ */
    var tx = 0, ty = 0, tz = 1;
    if (following) {
      tx = following.x; ty = following.y;
      tz = Math.max(1.2, Math.min(7, 34 / (following.rCur * baseFit)));
    }
    cam.x += (tx - cam.x) * 0.07;
    cam.y += (ty - cam.y) * 0.07;
    cam.zoom += (tz - cam.zoom) * 0.06;

    /* Vẽ nền vũ trụ */
    var bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    bg.addColorStop(0, "#070b1d"); bg.addColorStop(1, "#02030a");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    veSaoLop(starsFar, 0.015, t);
    veSaoLop(starsNear, 0.04, t * 1.3);

    /* Quỹ đạo mờ */
    if (tglOrbits.checked) {
      ctx.strokeStyle = "rgba(150,170,230,0.13)"; ctx.lineWidth = 1;
      PLANETS.forEach(function (p) {
        var s = toScreen(0, 0);
        ctx.beginPath(); ctx.arc(s[0], s[1], p.orbit * baseFit * cam.zoom, 0, Math.PI * 2); ctx.stroke();
      });
    }

    veMatTroi(t);
    /* Hành tinh vẽ theo thứ tự xa -> gần tâm màn hình cho lớp phủ tự nhiên */
    PLANETS.forEach(veHanhTinh);
    veSaoBang(dt);
  }

  /* Dừng vòng lặp khi tab ẩn để tiết kiệm tài nguyên */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  });

  rafId = requestAnimationFrame(frame);
})();
