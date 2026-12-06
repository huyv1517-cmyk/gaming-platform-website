/* ============================================================
   TRANG WEB BỊ MA ÁM — logic chính (1 IIFE, comment tiếng Việt)

   Mức hỏng (corruption) 0 → 5 tăng theo thời gian + độ sâu cuộn.
   Mức càng cao: chữ càng hay bị thay bằng câu rùng rợn, trang càng
   tối/lệch, bắt đầu có tắt phụt + bóng ma, và mức 5 là cú kết.
   Âm thanh CHỈ chạy sau khi người dùng bấm bật (nút Sound).
   Tôn trọng prefers-reduced-motion: không rung/chớp/khói.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Phần tử trang ---------- */
  var body = document.body;
  var normalWorld = document.getElementById("normalWorld");
  var blackout = document.getElementById("blackout");
  var figure = document.getElementById("figure");
  var scareFace = document.getElementById("scareFace");
  var deadScreen = document.getElementById("deadScreen");
  var btnSound = document.getElementById("btnSound");
  var btnLeave = document.getElementById("btnLeave");
  var btnRestart = document.getElementById("btnRestart");
  var smudge = document.querySelector(".hero-smudge");
  var smokeCanvas = document.getElementById("smokeCanvas");
  var smokeCtx = smokeCanvas.getContext("2d");

  /* ---------- Trạng thái ---------- */
  var corruption = 0;              // mức hỏng hiện tại 0..5
  var MAX_LEVEL = 5;
  var blackoutCount = 0;           // số lần đã tắt phụt (quyết định stage bóng ma)
  var finished = false;            // đã tới màn hình chết hay chưa
  var finaleStarted = false;       // chống gọi cú kết 2 lần
  var tabHidden = false;           // tab đang ẩn thì dừng mọi hiệu ứng
  var scrollMilestones = { m40: false, m75: false }; // mỗi mốc cuộn chỉ cộng 1 lần
  var originalTitle = document.title;
  var blackoutTimer = null;
  var knockTimer = null;

  /* Người dùng xin giảm chuyển động → chế độ nhẹ, không jumpscare chớp */
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Kho chữ rùng rợn để thay vào chữ thường ---------- */
  var CREEPY = [
    "he is standing behind you",
    "he is standing behind the text",
    "don't turn around",
    "i can see your cursor",
    "you scrolled too far",
    "the page remembers you",
    "stop reading this",
    "it knows your name, Alex"
  ];
  var GLITCH_CHARS = "¥#%@&/\\|<>~^_=+";

  /* Lưu chữ gốc của mọi phần tử .corruptible để trả lại sau mỗi lần hỏng.
     V2: loại tiêu đề hero (#heroTitle) khỏi danh sách — chữ của nó là các
     span rời để rụng ở mức 5, không được ghi đè bằng textContent. */
  var corruptibles = Array.prototype.slice.call(document.querySelectorAll(".corruptible")).filter(function (el) {
    return el.id !== "heroTitle";
  });
  corruptibles.forEach(function (el) {
    el.setAttribute("data-original", el.textContent);
  });

  function restoreText(el) {
    el.textContent = el.getAttribute("data-original");
  }

  /* Thay 1–2 ký tự ngẫu nhiên bằng ký tự lạ (mức thấp) */
  function glitchChars(el) {
    var original = el.getAttribute("data-original");
    if (!original || original.length < 4) return;
    var chars = original.split("");
    var soKyTu = corruption >= 2 ? 2 : 1;
    for (var i = 0; i < soKyTu; i++) {
      var viTri = Math.floor(Math.random() * chars.length);
      if (chars[viTri] !== " ") {
        chars[viTri] = GLITCH_CHARS.charAt(Math.floor(Math.random() * GLITCH_CHARS.length));
      }
    }
    el.textContent = chars.join("");
  }

  /* Vòng hỏng chữ: tần suất và độ nặng tăng theo mức hỏng */
  function corruptTick() {
    if (tabHidden || finished || corruption === 0) return;
    /* Mức 1 chỉ thỉnh thoảng mới hỏng 1 ký tự */
    var xacSuat = corruption * 0.22;
    if (Math.random() > xacSuat) return;
    var el = corruptibles[Math.floor(Math.random() * corruptibles.length)];
    if (!el || el.getAttribute("data-busy") === "1") return;
    el.setAttribute("data-busy", "1");
    if (corruption >= 2 && Math.random() < 0.6) {
      /* Mức >= 2: thay cả câu rùng rợn trong tích tắc */
      el.textContent = CREEPY[Math.floor(Math.random() * CREEPY.length)];
    } else {
      glitchChars(el);
    }
    setTimeout(function () {
      restoreText(el);
      el.removeAttribute("data-busy");
    }, 900);
  }
  setInterval(corruptTick, reducedMotion ? 5200 : 2400);

  /* ---------- Tăng mức hỏng ---------- */
  function setCorruption(level) {
    if (finished) return;
    var moi = Math.max(0, Math.min(MAX_LEVEL, level));
    if (moi === corruption) return;
    corruption = moi;
    for (var i = 1; i <= MAX_LEVEL; i++) {
      body.classList.toggle("haunted-" + i, i === corruption);
    }
    /* Mức 4 trở lên: tiêu đề tab tự đổi (V3: luân phiên cả biến thể gọi tên) */
    if (corruption >= 4) {
      startTitleHaunt();
      startDrone();
    } else {
      stopTitleHaunt();
      document.title = originalTitle;
    }
    /* Đạt mức 3 thì bắt đầu hẹn các cú tắt phụt */
    if (corruption >= 3) scheduleBlackout();
    /* V2: mức 3 mở đèn pin/đôi mắt/nhịp tim, mức 4 mở sự kiện nhập hồn */
    if (corruption >= 3) {
      scheduleDarkEyes();
      startHeartbeat();
      /* V3: mức 3 mở thêm chữ chớp loé subliminal */
      scheduleSubliminal();
    }
    if (corruption >= 4) {
      schedulePossession();
      /* V3: mức 4 mở thêm trò gọi tên + tải file giả + xin vị trí giả */
      callNameHeading();
      scheduleFakeDownload();
      scheduleFakeLocate();
    }
    /* V2: mức 5 — chữ hero rụng dần, giữ nguyên mức 5 một lúc rồi mới sập hẳn */
    if (corruption >= 5 && !finaleStarted) {
      finaleStarted = true;
      dropHeroLetters();
      /* V3: trước finale ~12 giây, chớp màn hình lỗi trình duyệt giả */
      scheduleFakeError();
      finaleTimer = setTimeout(triggerFinale, reducedMotion ? 6000 : 20000);
    }
  }

  /* Tăng theo thời gian: mỗi 18 giây +1 mức */
  setInterval(function () {
    if (!tabHidden && !finished) setCorruption(corruption + 1);
  }, 18000);

  /* Tăng theo độ sâu cuộn: mốc 40% và 75%, mỗi mốc chỉ 1 lần */
  window.addEventListener("scroll", function () {
    if (finished) return;
    var chieuCao = document.documentElement.scrollHeight - window.innerHeight;
    if (chieuCao <= 0) return;
    var tiLe = window.scrollY / chieuCao;
    if (tiLe >= 0.4 && !scrollMilestones.m40) {
      scrollMilestones.m40 = true;
      setCorruption(corruption + 1);
    }
    if (tiLe >= 0.75 && !scrollMilestones.m75) {
      scrollMilestones.m75 = true;
      setCorruption(corruption + 1);
    }
  }, { passive: true });

  /* ---------- Tắt phụt + bóng ma ---------- */
  function scheduleBlackout() {
    if (blackoutTimer !== null || finished || corruption < 3 || corruption >= MAX_LEVEL) return;
    var cho = 25000 + Math.random() * 20000; // 25–45 giây
    blackoutTimer = setTimeout(function () {
      blackoutTimer = null;
      if (tabHidden || finished || corruption < 3 || corruption >= MAX_LEVEL) {
        scheduleBlackout();
        return;
      }
      doBlackout();
      scheduleBlackout();
    }, cho);
  }

  function doBlackout() {
    blackoutCount++;
    var stage = Math.min(blackoutCount, 3);
    figure.className = "show stage-" + stage;
    blackout.classList.add("on");
    /* Sau lần tắt phụt đầu tiên, hero luôn còn một vệt tối mờ */
    if (smudge) smudge.classList.add("on");
    setTimeout(function () {
      blackout.classList.remove("on");
      figure.className = "";
    }, reducedMotion ? 180 : 350);
  }

  /* ---------- Cú kết ở mức 5 (v2: xé + rụng trước, rồi mới tắt phụt) ---------- */
  function triggerFinale() {
    if (finished) return;
    finished = true;
    stopHeartbeat();
    if (!reducedMotion) {
      /* Giai đoạn 1: trang bị "xé" (rung giật ngang) và mọi section rụng xuống */
      body.classList.add("tearing");
      body.classList.add("shake");
      var fallTargets = document.querySelectorAll(
        "#normalWorld .site-header, #normalWorld main section, #normalWorld .site-footer");
      fallTargets.forEach(function (el, idx) {
        setTimeout(function () { el.classList.add("fall"); }, idx * 130);
      });
      setTimeout(function () { body.classList.remove("shake"); }, 650);
    }
    /* Giai đoạn 2: tắt phụt + bóng ma + mặt ma + rít như v1 */
    setTimeout(function () {
      body.classList.remove("tearing");
      figure.className = "show stage-3";
      blackout.classList.add("on");
      if (!reducedMotion) {
        scareFace.classList.add("show");
        playScreech();
      }
      setTimeout(function () {
        scareFace.classList.remove("show");
        figure.className = "";
        blackout.classList.remove("on");
        /* Trang "chết": ẩn nội dung chính, chỉ còn màn hình đen */
        normalWorld.style.display = "none";
        deadScreen.hidden = false;
        stopDrone();
        /* V2: dòng chữ chết được "nó" gõ từng ký tự */
        typeDeadText();
      }, reducedMotion ? 500 : 1200);
    }, reducedMotion ? 100 : 1250);
  }

  /* ============================================================
     ÂM THANH — tự sinh bằng Web Audio, chỉ chạy khi người dùng bật.
     Mọi gain đều <= 0.15 để an toàn cho tai.
     ============================================================ */
  var audioCtx = null;
  var soundOn = false;
  var droneNodes = null;

  function ensureAudio() {
    if (audioCtx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = new AC();
    return true;
  }

  /* Drone trầm 55Hz — chỉ ở mức >= 4 và khi tiếng đang bật */
  function startDrone() {
    if (!soundOn || !audioCtx || droneNodes || corruption < 4 || finished) return;
    var osc1 = audioCtx.createOscillator();
    var osc2 = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc1.type = "sine";
    osc1.frequency.value = 55;
    osc2.type = "sine";
    osc2.frequency.value = 55.6; // lệch nhẹ tạo cảm giác rền bất an
    gain.gain.value = 0.04;
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(audioCtx.destination);
    osc1.start();
    osc2.start();
    droneNodes = { osc1: osc1, osc2: osc2, gain: gain };
  }

  function stopDrone() {
    if (!droneNodes) return;
    try {
      droneNodes.osc1.stop();
      droneNodes.osc2.stop();
      droneNodes.gain.disconnect();
    } catch (e) { /* đã dừng rồi thì thôi */ }
    droneNodes = null;
  }

  /* Một tiếng gõ: xung sine 180Hz tắt nhanh */
  function knockOnce(thoiDiem) {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, thoiDiem);
    osc.frequency.exponentialRampToValueAtTime(65, thoiDiem + 0.09);
    gain.gain.setValueAtTime(0.0001, thoiDiem);
    gain.gain.exponentialRampToValueAtTime(0.12, thoiDiem + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, thoiDiem + 0.11);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(thoiDiem);
    osc.stop(thoiDiem + 0.13);
  }

  /* Gõ cửa 3 tiếng, hẹn ngẫu nhiên khi mức >= 2 */
  function scheduleKnock() {
    if (knockTimer !== null) return;
    var cho = 20000 + Math.random() * 15000; // 20–35 giây
    knockTimer = setTimeout(function () {
      knockTimer = null;
      if (soundOn && audioCtx && !tabHidden && !finished && corruption >= 2) {
        var t = audioCtx.currentTime + 0.05;
        knockOnce(t);
        knockOnce(t + 0.32);
        knockOnce(t + 0.64);
      }
      scheduleKnock();
    }, cho);
  }

  /* Tiếng rít kết: noise qua bandpass trượt tần, 0.8 giây, gain <= 0.15 */
  function playScreech() {
    if (!soundOn || !audioCtx) return;
    var thoiLuong = 0.8;
    var buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * thoiLuong, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    var source = audioCtx.createBufferSource();
    source.buffer = buffer;
    var filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 9;
    var t = audioCtx.currentTime;
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(280, t + thoiLuong);
    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + thoiLuong);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    source.start(t);
    source.stop(t + thoiLuong);
  }

  /* Nút bật/tắt tiếng */
  btnSound.addEventListener("click", function () {
    if (!soundOn) {
      if (!ensureAudio()) return;
      audioCtx.resume();
      soundOn = true;
      btnSound.textContent = "Sound: On";
      startDrone();
      scheduleKnock();
      startHeartbeat();
    } else {
      soundOn = false;
      btnSound.textContent = "Sound: Off";
      stopDrone();
      audioCtx.suspend();
    }
  });

  /* ============================================================
     VỆT KHÓI — con trỏ để lại khói đen từ mức 3 trở đi
     ============================================================ */
  var smokeParticles = [];
  var SMOKE_MAX = 130;

  function resizeSmoke() {
    smokeCanvas.width = window.innerWidth;
    smokeCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeSmoke);
  resizeSmoke();

  document.addEventListener("mousemove", function (e) {
    if (reducedMotion || tabHidden || finished || corruption < 3) return;
    for (var i = 0; i < 2; i++) {
      if (smokeParticles.length >= SMOKE_MAX) smokeParticles.shift();
      smokeParticles.push({
        x: e.clientX + (Math.random() * 14 - 7),
        y: e.clientY + (Math.random() * 14 - 7),
        vx: Math.random() * 0.5 - 0.25,
        vy: -(0.35 + Math.random() * 0.6), // khói bay lên
        r: 7 + Math.random() * 13,
        life: 1
      });
    }
  });

  function smokeLoop() {
    smokeCtx.clearRect(0, 0, smokeCanvas.width, smokeCanvas.height);
    if (!tabHidden && !finished) {
      for (var i = smokeParticles.length - 1; i >= 0; i--) {
        var p = smokeParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.25;
        p.life -= 0.014;
        if (p.life <= 0) {
          smokeParticles.splice(i, 1);
          continue;
        }
        smokeCtx.beginPath();
        smokeCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        smokeCtx.fillStyle = "rgba(10, 9, 8," + (p.life * 0.16).toFixed(3) + ")";
        smokeCtx.fill();
      }
    }
    requestAnimationFrame(smokeLoop);
  }
  requestAnimationFrame(smokeLoop);

  /* ---------- Dừng hiệu ứng khi tab ẩn ---------- */
  document.addEventListener("visibilitychange", function () {
    tabHidden = document.hidden;
    if (tabHidden) {
      /* Tab ẩn thì xoá khói tồn đọng, các interval tự kiểm tabHidden để nghỉ */
      smokeParticles.length = 0;
    }
  });

  /* ============================================================
     V2 — BẢN NHẬP HỒN
     Đèn pin theo chuột, đôi mắt trong tối, bóng ma đứng trong trang,
     nhịp tim tự sinh, ma giành điều khiển (con trỏ ma / tự cuộn /
     tự gõ form / kéo con trỏ), nút Leave bỏ chạy, ESC thoát thật.
     ============================================================ */
  var flashlight = document.getElementById("flashlight");
  var figureInPage = document.getElementById("figureInPage");
  var phantomCursor = document.getElementById("phantomCursor");
  var dragLine = document.getElementById("dragLine");
  var dragLineEl = dragLine ? dragLine.querySelector("line") : null;
  var deadTextEl = document.getElementById("deadText");
  var heroLetters = Array.prototype.slice.call(document.querySelectorAll(".hero-letter"));
  var nameInput = document.querySelector('.contact-form [name="name"]');
  var msgInput = document.querySelector('.contact-form [name="message"]');
  var pageSections = Array.prototype.slice.call(document.querySelectorAll("#normalWorld main section"));

  var lastMouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  var finaleTimer = null;        // hẹn giờ cú kết sau khi đạt mức 5
  var eyesTimer = null;          // hẹn giờ đôi mắt trong tối
  var possessionTimer = null;    // hẹn giờ sự kiện nhập hồn
  var heartbeatTimer = null;     // vòng nhịp tim
  var deadTypeTimer = null;      // gõ chữ ở màn hình chết
  var figureHideTimer = null;
  var dodgeCount = 0;            // số lần nút Leave đã bỏ chạy (tối đa 4)
  var dodgeCooldown = false;     // chống vòng lặp khi nút đang ở vị trí mới
  var figureAppearances = 0;     // số lần bóng ma đã đứng trong trang
  var lastFigureSection = -1;    // section cuối cùng đã hiện bóng ma
  var lettersDropped = false;
  var autoScrollState = null;    // trạng thái ma tự cuộn (null = không chạy)

  /* ---------- Đèn pin + theo dõi chuột + nút Leave bỏ chạy ---------- */
  document.addEventListener("mousemove", function (e) {
    lastMouse.x = e.clientX;
    lastMouse.y = e.clientY;
    /* Đèn pin: tâm vòng sáng bám theo con trỏ (biến --fx/--fy theo %) */
    if (flashlight && corruption >= 3 && !reducedMotion && !finished) {
      flashlight.style.setProperty("--fx", (e.clientX / window.innerWidth * 100).toFixed(2) + "%");
      flashlight.style.setProperty("--fy", (e.clientY / window.innerHeight * 100).toFixed(2) + "%");
    }
    /* V3: con ngươi của bóng ma trong trang dõi theo con trỏ */
    trackPupils(e);
    dodgeLeave(e);
  });

  /* Nút Leave bỏ chạy khi chuột tiến vào trong ~70px (từ mức 3, tối đa 4 lần) */
  function dodgeLeave(e) {
    if (reducedMotion || finished || corruption < 3 || dodgeCount >= 4 || dodgeCooldown) return;
    var rect = btnLeave.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = e.clientX - cx;
    var dy = e.clientY - cy;
    if (Math.sqrt(dx * dx + dy * dy) >= 70) return;
    dodgeCount++;
    dodgeCooldown = true;
    var tx = Math.round((60 + Math.random() * 100) * (Math.random() < 0.5 ? -1 : 1));
    var ty = Math.round((20 + Math.random() * 40) * (Math.random() < 0.5 ? -1 : 1));
    btnLeave.style.transform = "translate(" + tx + "px, " + ty + "px)";
    btnLeave.textContent = dodgeCount % 2 === 1 ? "no escape" : "too late";
    setTimeout(function () {
      btnLeave.style.transform = "";
      btnLeave.textContent = "Leave";
      setTimeout(function () { dodgeCooldown = false; }, 350);
    }, 1600);
  }

  /* ---------- Đôi mắt trong bóng tối (mức >= 3) ---------- */
  function scheduleDarkEyes() {
    if (eyesTimer !== null || reducedMotion) return;
    eyesTimer = setTimeout(function () {
      eyesTimer = null;
      if (!tabHidden && !finished && corruption >= 3) spawnDarkEyes();
      if (corruption >= 3) scheduleDarkEyes();
    }, 9000 + Math.random() * 9000);
  }

  function spawnDarkEyes() {
    var eyes = document.createElement("div");
    eyes.className = "dark-eyes";
    eyes.setAttribute("aria-hidden", "true");
    eyes.style.left = (5 + Math.random() * 80).toFixed(1) + "vw";
    eyes.style.top = (10 + Math.random() * 75).toFixed(1) + "vh";
    document.body.appendChild(eyes);
    requestAnimationFrame(function () { eyes.classList.add("show"); });
    setTimeout(function () {
      eyes.classList.remove("show");
      setTimeout(function () { eyes.remove(); }, 900);
    }, 2600);
  }

  /* ---------- Bóng ma đứng trong trang khi cuộn qua section mới (mức >= 3) ---------- */
  window.addEventListener("scroll", function () {
    if (reducedMotion || tabHidden || finished || corruption < 3 || !figureInPage) return;
    var mid = window.innerHeight * 0.55;
    for (var i = 0; i < pageSections.length; i++) {
      var r = pageSections[i].getBoundingClientRect();
      if (r.top < mid && r.bottom > mid) {
        if (i !== lastFigureSection) {
          lastFigureSection = i;
          showFigureInPage(pageSections[i]);
        }
        break;
      }
    }
  }, { passive: true });

  function showFigureInPage(section) {
    figureAppearances++;
    /* Mỗi lần xuất hiện lại tiến gần trung tâm section hơn: 4% → 18% → 32% */
    var lefts = ["4%", "18%", "32%"];
    figureInPage.style.left = lefts[Math.min(figureAppearances - 1, lefts.length - 1)];
    section.appendChild(figureInPage);
    figureInPage.classList.add("show");
    if (figureHideTimer !== null) clearTimeout(figureHideTimer);
    figureHideTimer = setTimeout(function () {
      figureInPage.classList.remove("show");
    }, 4000);
  }

  /* ---------- Nhịp tim tự sinh (lub-dub) — nhịp tăng theo mức hỏng ---------- */
  function thump(t, vol) {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /* Tiếng thở rất nhẹ bằng noise qua lowpass (chỉ mức >= 4) */
  function breathOnce() {
    if (!audioCtx) return;
    var dur = 1.4;
    var buffer = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
    var d = buffer.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var src = audioCtx.createBufferSource();
    src.buffer = buffer;
    var filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 480;
    var gain = audioCtx.createGain();
    var t = audioCtx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.025, t + dur * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(t);
    src.stop(t + dur);
  }

  function heartbeatPulse() {
    var t = audioCtx.currentTime + 0.03;
    thump(t, 0.14);        // "lub"
    thump(t + 0.17, 0.09); // "dub"
    if (corruption >= 4) breathOnce();
  }

  function scheduleHeartbeat() {
    if (heartbeatTimer !== null) return;
    /* bpm theo mức: 3 → 55, 4 → 82, 5 → 110 */
    var bpm = corruption >= 5 ? 110 : corruption === 4 ? 82 : 55;
    heartbeatTimer = setTimeout(function () {
      heartbeatTimer = null;
      if (soundOn && audioCtx && !tabHidden && !finished && corruption >= 3) {
        heartbeatPulse();
      }
      if (corruption >= 3 && !finished) scheduleHeartbeat();
    }, 60000 / bpm);
  }

  function startHeartbeat() { scheduleHeartbeat(); }

  function stopHeartbeat() {
    if (heartbeatTimer !== null) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  /* ============================================================
     SỰ KIỆN NHẬP HỒN — từ mức 4, mỗi 12–20 giây chọn ngẫu nhiên 1 trò
     (V3: nhịp dồn dập hơn bản v2 là 18–30 giây)
     ============================================================ */
  function schedulePossession() {
    if (possessionTimer !== null || reducedMotion) return;
    possessionTimer = setTimeout(function () {
      possessionTimer = null;
      if (!tabHidden && !finished && corruption >= 4) {
        var events = [phantomClickEvent, autoScrollEvent, ghostTypeEvent, phantomDragEvent];
        events[Math.floor(Math.random() * events.length)]();
      }
      if (corruption >= 4 && !finished) schedulePossession();
    }, 12000 + Math.random() * 8000);
  }

  /* Con trỏ ma trượt theo đường cong Bezier tới điểm (x, y) rồi gọi done */
  function movePhantomTo(x, y, duration, done) {
    var startX = typeof phantomCursor._x === "number" ? phantomCursor._x : window.innerWidth * 0.15;
    var startY = typeof phantomCursor._y === "number" ? phantomCursor._y : window.innerHeight * 0.2;
    var ctrlX = (startX + x) / 2 + (Math.random() * 160 - 80);
    var ctrlY = Math.min(startY, y) - 60 - Math.random() * 60;
    var t0 = null;
    phantomCursor.classList.add("show");
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / duration);
      var q = 1 - p;
      var px = q * q * startX + 2 * q * p * ctrlX + p * p * x;
      var py = q * q * startY + 2 * q * p * ctrlY + p * p * y;
      phantomCursor._x = px;
      phantomCursor._y = py;
      phantomCursor.style.transform = "translate(" + px.toFixed(1) + "px, " + py.toFixed(1) + "px)";
      if (p < 1 && !finished) {
        requestAnimationFrame(frame);
      } else if (done) {
        done();
      }
    }
    requestAnimationFrame(frame);
  }

  function hidePhantom(delay) {
    setTimeout(function () { phantomCursor.classList.remove("show"); }, delay || 0);
  }

  /* Thay chữ tạm thời của 1 phần tử (tôn trọng cơ chế data-busy của hỏng chữ) */
  function flashText(el, text, ms) {
    if (!el || el.getAttribute("data-busy") === "1") return;
    var original = el.getAttribute("data-original") || el.textContent;
    el.setAttribute("data-busy", "1");
    el.textContent = text;
    setTimeout(function () {
      el.textContent = original;
      el.removeAttribute("data-busy");
    }, ms);
  }

  /* Trò 1: con trỏ ma tự đi "click" một phần tử ngẫu nhiên đang hiện trên màn hình */
  function phantomClickEvent() {
    var targets = Array.prototype.slice.call(
      document.querySelectorAll("#normalWorld h2, #normalWorld .work-card h3, .logo, #hero .btn")
    ).filter(function (el) {
      var r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
    });
    if (!targets.length) return;
    var el = targets[Math.floor(Math.random() * targets.length)];
    var r = el.getBoundingClientRect();
    movePhantomTo(r.left + r.width / 2, r.top + r.height / 2, 1300, function () {
      el.classList.add("phantom-clicked");
      flashText(el, "stop using my page.", 1200);
      setTimeout(function () { el.classList.remove("phantom-clicked"); }, 1200);
      hidePhantom(700);
    });
  }

  /* Trò 2: trang tự cuộn 3–5 giây; người dùng cuộn ngược thì bị kéo lại tối đa 2 lần */
  function autoScrollEvent() {
    if (autoScrollState) return;
    var dir = Math.random() < 0.5 ? 1 : -1;
    var state = {
      dir: dir,
      pullbacks: 0,
      until: Date.now() + 3000 + Math.random() * 2000,
      timer: null
    };
    autoScrollState = state;
    state.timer = setInterval(function () {
      if (tabHidden || finished || Date.now() > state.until) {
        clearInterval(state.timer);
        if (autoScrollState === state) autoScrollState = null;
        return;
      }
      window.scrollBy(0, dir * 3);
    }, 40);
  }

  window.addEventListener("wheel", function (e) {
    if (!autoScrollState || finished) return;
    var nguocHuong = (autoScrollState.dir > 0 && e.deltaY < 0) ||
                     (autoScrollState.dir < 0 && e.deltaY > 0);
    if (!nguocHuong) return;
    if (autoScrollState.pullbacks < 2) {
      autoScrollState.pullbacks++;
      window.scrollBy(0, autoScrollState.dir * 140);
    } else {
      /* Kéo lại đủ 2 lần rồi thì ma buông, để người dùng thắng vòng này */
      clearInterval(autoScrollState.timer);
      autoScrollState = null;
    }
  }, { passive: true });

  /* Trò 3: form liên hệ tự gõ chữ (V3: luân phiên biến thể gọi tên kasuke) */
  var ghostTypeCount = 0;
  function typeInto(el, text, speed, done) {
    el.value = "";
    var i = 0;
    var timer = setInterval(function () {
      if (finished) { clearInterval(timer); return; }
      if (i >= text.length) {
        clearInterval(timer);
        if (done) done();
        return;
      }
      el.value += text.charAt(i);
      i++;
    }, speed);
  }

  function ghostTypeEvent() {
    if (!msgInput || !nameInput) return;
    ghostTypeCount++;
    if (ghostTypeCount % 2 === 0) {
      /* V3 — biến thể gọi tên: gõ "kasuke" vào ô tên, dừng, xoá, gõ lại thân phận thật */
      typeInto(nameInput, "kasuke", 120, function () {
        setTimeout(function () {
          if (finished) return;
          nameInput.value = "";
          typeInto(nameInput, "the one behind you", 110, null);
        }, 900);
      });
      return;
    }
    typeInto(msgInput, "help me", 95, function () {
      setTimeout(function () {
        if (finished) return;
        msgInput.value = "";
        typeInto(msgInput, "behind you", 95, function () {
          nameInput.value = "the one behind you";
        });
      }, 750);
    });
  }

  /* Trò 4: con trỏ ma "nắm" con trỏ thật (vẽ đường nối) + trang tự cuộn nhẹ 60px */
  function phantomDragEvent() {
    var sx = lastMouse.x;
    var sy = lastMouse.y;
    phantomCursor._x = sx - 90 - Math.random() * 60;
    phantomCursor._y = sy + 40;
    phantomCursor.style.transform = "translate(" + phantomCursor._x + "px, " + phantomCursor._y + "px)";
    phantomCursor.classList.add("show");
    if (dragLine && dragLineEl) {
      dragLineEl.setAttribute("x1", phantomCursor._x + 4);
      dragLineEl.setAttribute("y1", phantomCursor._y + 4);
      dragLineEl.setAttribute("x2", sx);
      dragLineEl.setAttribute("y2", sy);
      dragLine.classList.add("show");
    }
    var dir = Math.random() < 0.5 ? 60 : -60;
    setTimeout(function () {
      movePhantomTo(sx + 130, sy + 30, 1500, function () { hidePhantom(200); });
      window.scrollBy({ top: dir, left: 0, behavior: "smooth" });
      setTimeout(function () {
        if (dragLine) dragLine.classList.remove("show");
      }, 1500);
    }, 350);
  }

  /* ---------- Chữ hero rụng từng chữ ở mức 5 ---------- */
  function dropHeroLetters() {
    if (lettersDropped) return;
    lettersDropped = true;
    heroLetters.forEach(function (letter, idx) {
      setTimeout(function () {
        letter.style.setProperty("--dx", Math.round(Math.random() * 160 - 80) + "px");
        letter.style.setProperty("--rot", Math.round(Math.random() * 160 - 80) + "deg");
        letter.classList.add("fallen");
      }, idx * 110);
    });
  }

  /* ---------- Dòng chữ chết được gõ từng ký tự ở cú kết (V3: thêm dòng hai gọi tên) ---------- */
  var deadText2El = document.getElementById("deadText2");

  function typeLine(el, text, done) {
    if (!el) { if (done) done(); return; }
    el.textContent = "";
    var i = 0;
    if (deadTypeTimer !== null) clearInterval(deadTypeTimer);
    deadTypeTimer = setInterval(function () {
      if (i >= text.length) {
        clearInterval(deadTypeTimer);
        deadTypeTimer = null;
        if (done) done();
        return;
      }
      el.textContent += text.charAt(i);
      i++;
    }, 45);
  }

  function typeDeadText() {
    if (!deadTextEl) return;
    typeLine(deadTextEl, "thank you for visiting. i live here now.", function () {
      /* Nó còn biết cả tên người đang xem trang */
      setTimeout(function () {
        typeLine(deadText2El, "i know your name now, kasuke.", null);
      }, 700);
    });
  }

  /* ============================================================
     V3 — NÓ BIẾT TÊN + TRÒ GIẢ + CHỮ CHỚP LOÉ + DẤU TAY + MẮT DÕI
     Mọi "hộp thoại/tải file/lỗi" đều là phần tử trong trang,
     không gọi bất kỳ API thật nào của trình duyệt.
     ============================================================ */
  var subliminalEl = document.getElementById("subliminalWord");
  var fakeDownload = document.getElementById("fakeDownload");
  var dlFill = fakeDownload ? fakeDownload.querySelector(".dl-fill") : null;
  var dlPct = fakeDownload ? fakeDownload.querySelector(".dl-pct") : null;
  var dlDone = fakeDownload ? fakeDownload.querySelector(".dl-done") : null;
  var fakeLocate = document.getElementById("fakeLocate");
  var locateNote = document.getElementById("locateNote");
  var fakeError = document.getElementById("fakeError");
  var errorNote = document.getElementById("errorNote");
  var nameHeadingEl = document.querySelector("#works h2") || document.querySelector("#testimonials h2");
  var pupils = figureInPage ? Array.prototype.slice.call(figureInPage.querySelectorAll(".pupil")) : [];

  var titleTimer = null;         // luân phiên tiêu đề tab ở mức >= 4
  var titleFlip = false;
  var nameHeadingDone = false;   // trò gọi tên ở tiêu đề section chỉ chạy 1 lần
  var nameHeadingTimer = null;
  var subliminalTimer = null;
  var downloadStarted = false;
  var downloadRunning = false;
  var downloadTimer = null;
  var downloadInterval = null;
  var locateStarted = false;
  var locateTimer = null;
  var errorStarted = false;
  var errorTimer = null;
  var errorHideTimer = null;
  var lastFakeUiAt = 0;          // lần gần nhất một hộp giả xuất hiện (chống chồng nhau)
  var handprints = [];

  /* ---------- Tiêu đề tab luân phiên: "don't look back" <-> "kasuke. i see you" ---------- */
  function startTitleHaunt() {
    if (titleTimer !== null) return;
    document.title = "don't look back";
    titleTimer = setInterval(function () {
      if (finished || corruption < 4) return;
      titleFlip = !titleFlip;
      document.title = titleFlip ? "kasuke. i see you" : "don't look back";
    }, 4000);
  }

  function stopTitleHaunt() {
    if (titleTimer !== null) {
      clearInterval(titleTimer);
      titleTimer = null;
    }
  }

  /* ---------- Nó gọi tên ở một tiêu đề section (mức >= 4, một lần) ---------- */
  function callNameHeading() {
    if (nameHeadingDone || !nameHeadingEl) return;
    nameHeadingDone = true;
    nameHeadingTimer = setTimeout(function () {
      nameHeadingTimer = null;
      if (finished || corruption < 4) return;
      flashText(nameHeadingEl, "Welcome back, kasuke", 5000);
    }, 6000);
  }

  /* ---------- Tải file GIẢ: your_reflection.jpg, 0→100% trong ~6 giây ---------- */
  function setDownloadPct(pct) {
    if (dlFill) dlFill.style.width = pct + "%";
    if (dlPct) dlPct.textContent = pct + "%";
  }

  function stopFakeDownload() {
    if (downloadInterval !== null) {
      clearInterval(downloadInterval);
      downloadInterval = null;
    }
    if (fakeDownload) fakeDownload.hidden = true;
    downloadRunning = false;
  }

  function scheduleFakeDownload() {
    if (downloadStarted || !fakeDownload) return;
    downloadStarted = true;
    /* Vào mức 4 khoảng 10 giây thì thanh tải mới lẳng lặng xuất hiện */
    downloadTimer = setTimeout(runFakeDownload, 10000);
  }

  function runFakeDownload() {
    downloadTimer = null;
    if (finished || corruption < 4) return;
    if (tabHidden) {
      downloadTimer = setTimeout(runFakeDownload, 5000);
      return;
    }
    downloadRunning = true;
    lastFakeUiAt = Date.now();
    if (dlDone) dlDone.hidden = true;
    setDownloadPct(0);
    fakeDownload.hidden = false;
    var pct = 0;
    downloadInterval = setInterval(function () {
      if (finished) { stopFakeDownload(); return; }
      pct += 1 + Math.floor(Math.random() * 3);
      if (pct >= 100) {
        setDownloadPct(100);
        clearInterval(downloadInterval);
        downloadInterval = null;
        if (dlDone) dlDone.hidden = false; // "saved to your nightmares"
        setTimeout(function () {
          if (fakeDownload) fakeDownload.hidden = true;
          downloadRunning = false;
          lastFakeUiAt = Date.now();
        }, 2500);
        return;
      }
      setDownloadPct(pct);
    }, 60);
  }

  /* ---------- Xin vị trí GIẢ: bấm Block hay Allow thì nó cũng "đã biết rồi" ---------- */
  function scheduleFakeLocate() {
    if (locateStarted || !fakeLocate) return;
    locateStarted = true;
    locateTimer = setTimeout(showFakeLocate, 24000);
  }

  function showFakeLocate() {
    locateTimer = null;
    if (finished || corruption < 4) return;
    /* Không chồng lên thanh tải file: hai hộp giả phải cách nhau ít nhất 8 giây */
    if (downloadRunning || Date.now() - lastFakeUiAt < 8000) {
      locateTimer = setTimeout(showFakeLocate, 8000);
      return;
    }
    lastFakeUiAt = Date.now();
    fakeLocate.hidden = false;
  }

  document.querySelectorAll(".locate-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      /* Bấm nút nào cũng vậy thôi — it already knows. */
      if (fakeLocate) fakeLocate.hidden = true;
      if (locateNote) locateNote.hidden = false;
    });
  });

  /* ---------- Chữ chớp loé (subliminal): hiện 120ms ở vị trí ngẫu nhiên ---------- */
  var SUBLIMINAL_WORDS = ["behind you", "turn around", "kasuke", "don't blink"];

  function scheduleSubliminal() {
    if (subliminalTimer !== null || reducedMotion || !subliminalEl) return;
    subliminalTimer = setTimeout(function () {
      subliminalTimer = null;
      if (!tabHidden && !finished && corruption >= 3) flashSubliminal();
      if (corruption >= 3 && !finished) scheduleSubliminal();
    }, 12000 + Math.random() * 8000);
  }

  function flashSubliminal() {
    subliminalEl.textContent = SUBLIMINAL_WORDS[Math.floor(Math.random() * SUBLIMINAL_WORDS.length)];
    subliminalEl.style.left = (15 + Math.random() * 70).toFixed(1) + "vw";
    subliminalEl.style.top = (15 + Math.random() * 65).toFixed(1) + "vh";
    subliminalEl.classList.add("show");
    setTimeout(function () { subliminalEl.classList.remove("show"); }, 120);
  }

  /* ---------- Dấu bàn tay để lại tại chỗ click (mức >= 4, xác suất 60%, tối đa 5) ---------- */
  var HANDPRINT_SVG =
    '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="rgba(5,5,5,0.9)">' +
    '<ellipse cx="50" cy="63" rx="20" ry="24"/>' +
    '<ellipse cx="21" cy="43" rx="6" ry="14" transform="rotate(-18 21 43)"/>' +
    '<ellipse cx="37" cy="30" rx="6" ry="17" transform="rotate(-6 37 30)"/>' +
    '<ellipse cx="54" cy="27" rx="6" ry="18"/>' +
    '<ellipse cx="70" cy="33" rx="6" ry="15" transform="rotate(12 70 33)"/>' +
    '<ellipse cx="83" cy="51" rx="6" ry="12" transform="rotate(28 83 51)"/>' +
    "</g></svg>";

  document.addEventListener("click", function (e) {
    if (reducedMotion || tabHidden || finished || corruption < 4) return;
    if (Math.random() > 0.6) return;
    spawnHandprint(e.clientX, e.clientY);
  });

  function spawnHandprint(x, y) {
    var el = document.createElement("div");
    el.className = "handprint";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = HANDPRINT_SVG;
    el.style.left = (x - 46) + "px";
    el.style.top = (y - 46) + "px";
    el.style.transform = "rotate(" + Math.round(Math.random() * 70 - 35) + "deg)";
    document.body.appendChild(el);
    handprints.push(el);
    /* Tối đa 5 dấu cùng lúc — dấu cũ nhất bị xoá ngay */
    if (handprints.length > 5) {
      var old = handprints.shift();
      old.remove();
    }
    /* Mỗi dấu tồn tại ~6 giây rồi tan dần */
    setTimeout(function () {
      el.classList.add("fade");
      setTimeout(function () {
        el.remove();
        var i = handprints.indexOf(el);
        if (i >= 0) handprints.splice(i, 1);
      }, 1500);
    }, 6000);
  }

  /* ---------- Mắt ma dõi theo con trỏ: con ngươi (.pupil) lệch tối đa 3px ---------- */
  function trackPupils(e) {
    if (!pupils.length || !figureInPage || !figureInPage.classList.contains("show")) return;
    var r = figureInPage.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height * 0.115; // tầm chiều cao của đôi mắt trong hình
    var dx = e.clientX - cx;
    var dy = e.clientY - cy;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var mx = (dx / len * 3).toFixed(2);
    var my = (dy / len * 3).toFixed(2);
    pupils.forEach(function (p) {
      p.style.transform = "translate(" + mx + "px, " + my + "px)";
    });
  }

  /* ---------- Lỗi trình duyệt GIẢ ở mức 5, trước finale chính ---------- */
  function scheduleFakeError() {
    if (errorStarted || reducedMotion || !fakeError) return;
    errorStarted = true;
    errorTimer = setTimeout(function () {
      errorTimer = null;
      if (finished || tabHidden || corruption < 5) return;
      fakeError.hidden = false;
      errorHideTimer = setTimeout(hideFakeError, 1600);
    }, 8000);
  }

  function hideFakeError() {
    if (errorHideTimer !== null) {
      clearTimeout(errorHideTimer);
      errorHideTimer = null;
    }
    if (fakeError) fakeError.hidden = true;
    /* Màn hình lỗi biến mất nhưng dòng chữ nhỏ ở footer thì ở lại */
    if (errorNote) errorNote.hidden = false;
  }

  var fakeReloadBtn = document.getElementById("fakeReload");
  if (fakeReloadBtn) fakeReloadBtn.addEventListener("click", hideFakeError);

  /* Dọn toàn bộ trạng thái v3 — resetV2() gọi hàm này */
  function resetV3() {
    stopTitleHaunt();
    if (nameHeadingTimer !== null) { clearTimeout(nameHeadingTimer); nameHeadingTimer = null; }
    nameHeadingDone = false;
    ghostTypeCount = 0;
    if (subliminalTimer !== null) { clearTimeout(subliminalTimer); subliminalTimer = null; }
    if (subliminalEl) subliminalEl.classList.remove("show");
    if (downloadTimer !== null) { clearTimeout(downloadTimer); downloadTimer = null; }
    stopFakeDownload();
    downloadStarted = false;
    setDownloadPct(0);
    if (dlDone) dlDone.hidden = true;
    if (locateTimer !== null) { clearTimeout(locateTimer); locateTimer = null; }
    locateStarted = false;
    if (fakeLocate) fakeLocate.hidden = true;
    if (locateNote) locateNote.hidden = true;
    if (errorTimer !== null) { clearTimeout(errorTimer); errorTimer = null; }
    if (errorHideTimer !== null) { clearTimeout(errorHideTimer); errorHideTimer = null; }
    errorStarted = false;
    if (fakeError) fakeError.hidden = true;
    if (errorNote) errorNote.hidden = true;
    handprints.forEach(function (el) { el.remove(); });
    handprints.length = 0;
    pupils.forEach(function (p) { p.style.transform = ""; });
    if (deadText2El) deadText2El.textContent = "";
    lastFakeUiAt = 0;
  }

  /* ---------- ESC = lối thoát THẬT, ma không chặn được ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") resetHaunt();
  });

  /* Dọn toàn bộ trạng thái v2 — resetHaunt() gọi hàm này */
  function resetV2() {
    if (finaleTimer !== null) { clearTimeout(finaleTimer); finaleTimer = null; }
    if (eyesTimer !== null) { clearTimeout(eyesTimer); eyesTimer = null; }
    if (possessionTimer !== null) { clearTimeout(possessionTimer); possessionTimer = null; }
    if (figureHideTimer !== null) { clearTimeout(figureHideTimer); figureHideTimer = null; }
    if (deadTypeTimer !== null) { clearInterval(deadTypeTimer); deadTypeTimer = null; }
    stopHeartbeat();
    if (autoScrollState) {
      clearInterval(autoScrollState.timer);
      autoScrollState = null;
    }
    body.classList.remove("tearing");
    document.querySelectorAll("#normalWorld .fall").forEach(function (el) {
      el.classList.remove("fall");
    });
    document.querySelectorAll(".phantom-clicked").forEach(function (el) {
      el.classList.remove("phantom-clicked");
    });
    if (phantomCursor) phantomCursor.classList.remove("show");
    if (dragLine) dragLine.classList.remove("show");
    if (figureInPage) figureInPage.classList.remove("show");
    document.querySelectorAll(".dark-eyes").forEach(function (el) { el.remove(); });
    /* Nút Leave về đúng chỗ, chữ lại là "Leave", bộ đếm lần trốn về 0 */
    btnLeave.style.transform = "";
    btnLeave.textContent = "Leave";
    dodgeCount = 0;
    dodgeCooldown = false;
    /* Chữ hero đứng dậy lại */
    lettersDropped = false;
    heroLetters.forEach(function (letter) {
      letter.classList.remove("fallen");
      letter.style.removeProperty("--dx");
      letter.style.removeProperty("--rot");
    });
    /* Xoá chữ ma đã gõ vào form */
    if (nameInput) nameInput.value = "";
    if (msgInput) msgInput.value = "";
    /* Trả dòng chữ chết về câu gốc v1 */
    if (deadTextEl) deadTextEl.textContent = "it's behind you now.";
    lastFigureSection = -1;
    /* V3: dọn luôn trạng thái của các trò mới */
    resetV3();
  }

  /* ============================================================
     RESET — nút Leave và nút Run it back đều đưa trang về bình thường
     ============================================================ */
  function resetHaunt() {
    corruption = 0;
    blackoutCount = 0;
    finished = false;
    finaleStarted = false;
    scrollMilestones.m40 = false;
    scrollMilestones.m75 = false;
    for (var i = 1; i <= MAX_LEVEL; i++) {
      body.classList.remove("haunted-" + i);
    }
    body.classList.remove("shake");
    document.title = originalTitle;
    /* Trả lại toàn bộ chữ gốc */
    corruptibles.forEach(function (el) {
      restoreText(el);
      el.removeAttribute("data-busy");
    });
    /* Ẩn mọi lớp phủ */
    blackout.classList.remove("on");
    figure.className = "";
    scareFace.classList.remove("show");
    if (smudge) smudge.classList.remove("on");
    deadScreen.hidden = true;
    normalWorld.style.display = "";
    smokeParticles.length = 0;
    /* Tắt hẳn âm thanh, đưa nút về Sound: Off */
    stopDrone();
    if (soundOn && audioCtx) {
      soundOn = false;
      btnSound.textContent = "Sound: Off";
      audioCtx.suspend();
    }
    /* V2: dọn sạch mọi trạng thái nhập hồn (đèn pin, con trỏ ma, vết nứt...) */
    resetV2();
    window.scrollTo(0, 0);
  }

  btnLeave.addEventListener("click", resetHaunt);
  btnRestart.addEventListener("click", resetHaunt);
})();
