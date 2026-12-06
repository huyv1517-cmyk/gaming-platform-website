/* ============================================================
   TRẠM HIỆU ỨNG ĐIÊN — toàn bộ logic hiệu ứng, JS thuần, 1 IIFE.
   Gồm: (a) hệ hạt con trỏ, (b) vật lý trọng lực tự viết,
   (c) hành lang cuộn ngang, (d) nút nam châm.
   ============================================================ */
(function () {
  'use strict';

  /* Người dùng giảm chuyển động: tắt đuôi hạt + nam châm, khối xếp yên */
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tabVisible = !document.hidden;
  document.addEventListener('visibilitychange', function () {
    tabVisible = !document.hidden;
  });

  var NEON = ['#fa9021', '#a855f7', '#22d3ee', '#f472b6', '#facc15'];

  /* ==========================================================
     (a) HỆ HẠT CON TRỎ — canvas cố định toàn màn hình.
     Giới hạn MAX_PARTICLES hạt sống cùng lúc để giữ 60fps.
     ========================================================== */
  var MAX_PARTICLES = 180;
  var canvas = document.getElementById('fxCanvas');
  var ctx = canvas.getContext('2d');
  var particles = [];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  /* Sinh hạt tại (x, y): count = số hạt, power = độ mạnh của vụ nổ */
  function spawnParticles(x, y, count, power) {
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = (0.4 + Math.random() * 0.6) * power;
      particles.push({
        x: x, y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        life: 0,
        maxLife: 45 + Math.random() * 40,
        size: 1.5 + Math.random() * 2.8,
        color: NEON[(Math.random() * NEON.length) | 0]
      });
    }
    /* Vượt giới hạn thì cắt bỏ hạt già nhất */
    if (particles.length > MAX_PARTICLES) {
      particles.splice(0, particles.length - MAX_PARTICLES);
    }
  }

  /* Vụ nổ lớn dùng chung: click chuột + nút nam châm gọi vào đây */
  function explode(x, y, count, power) {
    if (reducedMotion) return;
    spawnParticles(x, y, count || 24, power || 3.2);
  }

  var lastTrail = 0;
  window.addEventListener('mousemove', function (e) {
    if (reducedMotion) return;
    var now = performance.now();
    if (now - lastTrail < 24) return; /* tiết lưu: tối đa ~40 lần/giây */
    lastTrail = now;
    spawnParticles(e.clientX, e.clientY, 3, 1.1);
  });
  window.addEventListener('click', function (e) {
    explode(e.clientX, e.clientY, 24, 3.4);
  });

  function particleLoop() {
    requestAnimationFrame(particleLoop);
    if (!tabVisible || reducedMotion) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life++;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;              /* ma sát: hạt chậm dần */
      p.vy = p.vy * 0.96 - 0.012; /* và bay nhẹ lên trên */
      if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
      var alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  requestAnimationFrame(particleLoop);

  /* ==========================================================
     (b) TRỌNG LỰC — vật lý tự viết cho các khối chữ neon.
     Mỗi khối: vị trí (x, y), vận tốc (vx, vy); trọng lực kéo
     xuống, va chạm sàn (floor) thì nảy, rơi trúng khối khác
     thì xếp chồng lên trên nó.
     ========================================================== */
  var stage = document.getElementById('gravity-stage');
  var btnSpawn = document.getElementById('btnSpawn');
  var btnQuake = document.getElementById('btnQuake');
  var btnGravity = document.getElementById('btnGravity');
  var WORDS = ['BOOM', 'WOW', 'FX', 'NEON', 'GRAVITY', 'POP', 'ZOOM', 'WILD', 'CRAZY', 'SPARK', 'ORBIT', 'LASER'];
  var blocks = [];
  var gravity = 0.5;        /* gia tốc trọng lực mỗi khung hình */
  var gravityOn = true;
  var stageVisible = false;
  var MAX_BLOCKS = 42;

  function stageW() { return stage.clientWidth; }
  function stageH() { return stage.clientHeight; }

  function createBlock(x, y) {
    var el = document.createElement('div');
    el.className = 'g-block';
    el.textContent = WORDS[(Math.random() * WORDS.length) | 0];
    el.style.color = NEON[(Math.random() * NEON.length) | 0];
    el.style.fontSize = (0.95 + Math.random() * 0.55) + 'rem';
    stage.appendChild(el);
    var b = {
      el: el,
      x: x, y: y,
      vx: (Math.random() - 0.5) * 1.6,
      vy: 0,
      w: el.offsetWidth,
      h: el.offsetHeight,
      phase: Math.random() * Math.PI * 2 /* pha trôi riêng khi tắt trọng lực */
    };
    blocks.push(b);
    if (blocks.length > MAX_BLOCKS) {
      var old = blocks.shift();
      stage.removeChild(old.el);
    }
    return b;
  }

  function spawnBlocks(n, fromTop) {
    for (var i = 0; i < n; i++) {
      var x = 8 + Math.random() * Math.max(10, stageW() - 150);
      createBlock(x, fromTop ? (-50 - i * 56) : (Math.random() * 120));
    }
  }

  function stepPhysics(now) {
    var W = stageW(), H = stageH();
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var floor = H - b.h; /* mặt sàn riêng của khối này */

      if (gravityOn) {
        b.vy += gravity;
      } else {
        /* Không trọng lực: trôi lơ lửng, lắc nhẹ theo sóng sin */
        b.vy += Math.sin(now / 900 + b.phase) * 0.012;
        b.vx += Math.cos(now / 1100 + b.phase) * 0.008;
        b.vx *= 0.995;
        b.vy *= 0.995;
      }

      var prevBottom = b.y + b.h;
      b.x += b.vx;
      b.y += b.vy;

      /* Va chạm 2 tường bên */
      if (b.x < 0) { b.x = 0; b.vx = -b.vx * 0.6; }
      if (b.x > W - b.w) { b.x = W - b.w; b.vx = -b.vx * 0.6; }
      /* Trần: chỉ nảy khi tắt trọng lực (bật thì khối luôn từ trên rơi vào) */
      if (!gravityOn && b.y < 0) { b.y = 0; b.vy = -b.vy * 0.6; }

      if (gravityOn) {
        /* Xếp chồng gần đúng: đáy khối quét qua đỉnh khối khác trong
           khung hình này và chồng lấn theo chiều ngang -> đáp lên nó */
        var landed = false;
        for (var j = 0; j < blocks.length; j++) {
          if (j === i) continue;
          var o = blocks[j];
          var overlapX = b.x + b.w > o.x + 4 && b.x < o.x + o.w - 4;
          if (overlapX && b.vy >= 0 && prevBottom <= o.y + 1 && b.y + b.h >= o.y) {
            b.y = o.y - b.h;
            b.vy = Math.abs(b.vy) > 1.4 ? -b.vy * 0.3 : 0;
            b.vx *= 0.8;
            landed = true;
            break;
          }
        }
        /* Va chạm sàn: nảy với hệ số 0.45, yếu dần thì nằm yên */
        if (!landed && b.y >= floor) {
          b.y = floor;
          if (Math.abs(b.vy) > 1.4) { b.vy = -b.vy * 0.45; }
          else { b.vy = 0; }
          b.vx *= 0.86; /* ma sát sàn */
          if (Math.abs(b.vx) < 0.05) b.vx = 0;
        }
      } else {
        /* Tắt trọng lực: nảy mềm cả ở sàn */
        if (b.y > floor) { b.y = floor; b.vy = -Math.abs(b.vy) * 0.55; }
      }

      b.el.style.transform = 'translate(' + b.x + 'px,' + b.y + 'px)';
    }
  }

  function gravityLoop(now) {
    requestAnimationFrame(gravityLoop);
    /* Chỉ chạy vật lý khi sân khấu đang trong tầm nhìn và tab đang mở */
    if (!stageVisible || !tabVisible) return;
    stepPhysics(now || 0);
  }

  if (stage) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        stageVisible = entries[0].isIntersecting;
      }, { threshold: 0.05 }).observe(stage);
    } else {
      stageVisible = true;
    }

    if (reducedMotion) {
      /* Giảm chuyển động: xếp sẵn vài khối nằm yên ở đáy */
      spawnBlocks(6, false);
      blocks.forEach(function (b, idx) {
        b.x = 10 + idx * (b.w + 14);
        b.y = stageH() - b.h;
        b.el.style.transform = 'translate(' + b.x + 'px,' + b.y + 'px)';
      });
    } else {
      spawnBlocks(8, true); /* mở màn: 8 khối rơi xuống */
      requestAnimationFrame(gravityLoop);
    }

    btnSpawn.addEventListener('click', function () { spawnBlocks(5, true); });
    btnQuake.addEventListener('click', function () {
      /* Động đất: mọi khối bật lên mạnh + văng ngang ngẫu nhiên */
      blocks.forEach(function (b) {
        b.vy = -(9 + Math.random() * 7);
        b.vx = (Math.random() - 0.5) * 9;
      });
    });
    btnGravity.addEventListener('click', function () {
      gravityOn = !gravityOn;
      btnGravity.textContent = gravityOn ? 'Gravity: ON' : 'Gravity: OFF';
      if (!gravityOn) {
        /* Vừa tắt trọng lực: cho mỗi khối một cú hích trôi lên */
        blocks.forEach(function (b) {
          b.vy = -(0.6 + Math.random() * 1.6);
          b.vx = (Math.random() - 0.5) * 1.4;
        });
      }
    });
    window.addEventListener('resize', function () {
      /* Co cửa sổ: kẹp các khối lại trong khung */
      blocks.forEach(function (b) {
        b.w = b.el.offsetWidth; b.h = b.el.offsetHeight;
        if (b.x > stageW() - b.w) b.x = Math.max(0, stageW() - b.w);
        if (b.y > stageH() - b.h) b.y = Math.max(0, stageH() - b.h);
      });
    });
  }

  /* ==========================================================
     (c) HÀNH LANG NGANG — cuộn dọc trong .gallery-wrap (300vh)
     được dịch thành trượt ngang .gallery-track bằng translateX.
     ========================================================== */
  var wrap = document.querySelector('.gallery-wrap');
  var track = document.querySelector('.gallery-track');
  var galleryTicking = false;

  function updateGallery() {
    galleryTicking = false;
    if (!wrap || !track) return;
    var rect = wrap.getBoundingClientRect();
    var total = wrap.offsetHeight - window.innerHeight;
    var progress = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
    var maxShift = Math.max(0, track.scrollWidth - window.innerWidth);
    track.style.transform = 'translateX(' + (-progress * maxShift) + 'px)';
  }
  window.addEventListener('scroll', function () {
    if (!galleryTicking) { galleryTicking = true; requestAnimationFrame(updateGallery); }
  }, { passive: true });
  window.addEventListener('resize', updateGallery);
  updateGallery();

  /* ==========================================================
     (d) NÚT NAM CHÂM — chuột tới gần thì nút bị "hút" theo,
     rời ra thì transition CSS đàn hồi nó về chỗ cũ.
     Chỉ bật với chuột thật (pointer: fine).
     ========================================================== */
  var magnetBtn = document.getElementById('magnetBtn');
  var magnetWrap = document.querySelector('.magnet-wrap');
  var survived = document.getElementById('survived');

  if (magnetBtn && magnetWrap && !reducedMotion &&
      window.matchMedia('(pointer: fine)').matches) {
    magnetWrap.addEventListener('mousemove', function (e) {
      /* Tâm gốc của nút (không bị ảnh hưởng bởi transform hiện tại) */
      var wrapRect = magnetWrap.getBoundingClientRect();
      var centerX = wrapRect.left + magnetBtn.offsetLeft + magnetBtn.offsetWidth / 2;
      var centerY = wrapRect.top + magnetBtn.offsetTop + magnetBtn.offsetHeight / 2;
      var dx = e.clientX - centerX;
      var dy = e.clientY - centerY;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 200) {
        /* Hút: nút dịch 35% quãng đường về phía con trỏ */
        magnetBtn.style.transform = 'translate(' + (dx * 0.35) + 'px,' + (dy * 0.35) + 'px)';
      } else {
        magnetBtn.style.transform = '';
      }
    });
    magnetWrap.addEventListener('mouseleave', function () {
      magnetBtn.style.transform = '';
    });
  }

  if (magnetBtn) {
    magnetBtn.addEventListener('click', function () {
      /* Pháo hạt lớn ngay tại nút + hiện dòng chữ kết */
      var r = magnetBtn.getBoundingClientRect();
      explode(r.left + r.width / 2, r.top + r.height / 2, 70, 5);
      if (survived) survived.hidden = false;
    });
  }
})();
