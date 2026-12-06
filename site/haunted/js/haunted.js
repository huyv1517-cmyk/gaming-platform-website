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

  /* Lưu chữ gốc của mọi phần tử .corruptible để trả lại sau mỗi lần hỏng */
  var corruptibles = Array.prototype.slice.call(document.querySelectorAll(".corruptible"));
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
    /* Mức 4 trở lên: tiêu đề tab tự đổi */
    if (corruption >= 4) {
      document.title = "don't look back";
      startDrone();
    } else {
      document.title = originalTitle;
    }
    /* Đạt mức 3 thì bắt đầu hẹn các cú tắt phụt */
    if (corruption >= 3) scheduleBlackout();
    /* Đạt mức 5: chuẩn bị cú kết */
    if (corruption >= MAX_LEVEL && !finaleStarted) {
      finaleStarted = true;
      setTimeout(triggerFinale, 1600);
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

  /* ---------- Cú kết ở mức 5 ---------- */
  function triggerFinale() {
    if (finished) return;
    finished = true;
    figure.className = "show stage-3";
    blackout.classList.add("on");
    if (!reducedMotion) {
      /* Mặt ma chớp hiện + rung mạnh + tiếng rít */
      scareFace.classList.add("show");
      body.classList.add("shake");
      playScreech();
    }
    setTimeout(function () {
      body.classList.remove("shake");
      scareFace.classList.remove("show");
      figure.className = "";
      blackout.classList.remove("on");
      /* Trang "chết": ẩn nội dung chính, chỉ còn màn hình đen */
      normalWorld.style.display = "none";
      deadScreen.hidden = false;
      stopDrone();
    }, reducedMotion ? 500 : 1200);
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
    window.scrollTo(0, 0);
  }

  btnLeave.addEventListener("click", resetHaunt);
  btnRestart.addEventListener("click", resetHaunt);
})();
