"use strict";
/* ============================================================
   YUME ゆめ — thế giới anime chill vẽ hoàn toàn bằng Canvas 2D.
   v2: đồ hoạ điện ảnh — halo nhiều lớp, sprite tiền xử lý,
   bloom pass, hồ phản chiếu, mây tích điện, thị trấn, đoàn tàu,
   khung anh đào tiền cảnh và grade màu theo thời khắc.
   Âm thanh lofi tự sinh bằng Web Audio. Không tài nguyên ngoài.
   ============================================================ */

const canvas = document.getElementById("skyCanvas");
const ctx = canvas.getContext("2d");

/* Người dùng có yêu cầu giảm chuyển động không */
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Kích thước canvas (DPR theo bậc chất lượng thích ứng) ---------- */
let W = 0, H = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, qDpr);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sizeBloom();
  sizeReflection();
}
window.addEventListener("resize", resize);

/* ============================================================
   CHẤT LƯỢNG THÍCH ỨNG (adaptive quality) — chống lag:
   đo FPS trung bình trượt theo cửa sổ ~2s trong loop().
   - FPS < 45 → hạ 1 bậc: DPR 1.75 → 1.5 → 1.25 → 1.0, giảm
     mật độ hạt (density), bloom vẽ cách frame + hạ độ phân giải.
   - FPS > 57 liên tục 5s → nâng dần lại, tối đa mức gốc.
   Máy mạnh thì hình ảnh giữ nguyên 100% như trước.
   ============================================================ */
const QLEVELS = [
  { dpr: 1.75, density: 1,    bloomEvery: 1, bloomDiv: 2 },
  { dpr: 1.5,  density: 0.75, bloomEvery: 1, bloomDiv: 2 },
  { dpr: 1.25, density: 0.55, bloomEvery: 2, bloomDiv: 4 },
  { dpr: 1.0,  density: 0.35, bloomEvery: 2, bloomDiv: 4 }
];
let qLevel = 0;
let qDpr = QLEVELS[0].dpr;
let bloomDiv = QLEVELS[0].bloomDiv;
let frameNo = 0;
let bloomThisFrame = true;
function qDensity() { return QLEVELS[qLevel].density; }
function applyQuality() {
  qDpr = QLEVELS[qLevel].dpr;
  bloomDiv = QLEVELS[qLevel].bloomDiv;
  resize(); /* đổi DPR → resize lại canvas + bloom + reflection */
}
let fpsTime = 0, fpsFrames = 0, fpsAvg = 60, qUpTime = 0;
function trackFps(dt) {
  fpsTime += dt; fpsFrames++;
  if (fpsTime < 2) return;
  fpsAvg = fpsFrames / fpsTime;
  if (fpsAvg < 45 && qLevel < QLEVELS.length - 1) {
    qLevel++;
    applyQuality();
    qUpTime = 0;
  } else if (fpsAvg > 57) {
    qUpTime += fpsTime;
    if (qUpTime >= 5 && qLevel > 0) { qLevel--; applyQuality(); qUpTime = 0; }
  } else {
    qUpTime = 0;
  }
  fpsTime = 0; fpsFrames = 0;
}

/* ---------- Tiện ích màu ---------- */
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}
/* Phiên bản KHÔNG cấp phát của hexRgb/mix: ghi thẳng vào mảng
   đích dùng lại — dùng trong update() chạy mỗi frame. */
const _tmpRgb = [0, 0, 0];
function hexRgbInto(out, hex) {
  const n = parseInt(hex.slice(1), 16);
  out[0] = (n >> 16) & 255; out[1] = (n >> 8) & 255; out[2] = n & 255;
  return out;
}
function mixInto(out, a, b, t) {
  out[0] = Math.round(a[0] + (b[0] - a[0]) * t);
  out[1] = Math.round(a[1] + (b[1] - a[1]) * t);
  out[2] = Math.round(a[2] + (b[2] - a[2]) * t);
  return out;
}
const COLOR_KEYS = ["top", "mid", "bottom", "sun", "far", "hill"];
function css(c, alpha) {
  return alpha === undefined
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

/* ---------- Cache gradient lớn (trời / hồ / đồi) ----------
   Gradient toàn cảnh tạo mới mỗi frame rất tốn. Cache theo
   khoá màu đã lượng tử hoá bậc 4 (~0.015/kênh): chỉ tạo lại
   khi hệ số pha trộn thời khắc đổi ĐÁNG KỂ (> 0.01) hoặc khi
   resize — lúc trời ổn định thì dùng lại gradient cũ nguyên vẹn. */
function gradKey() {
  const q = (a) => Math.round(a[0] / 4) + "," + Math.round(a[1] / 4) + "," + Math.round(a[2] / 4);
  return q(cur.top) + "|" + q(cur.mid) + "|" + q(cur.bottom) + "|" + q(cur.sun) + "|" + q(cur.hill) + "|" + W + "x" + H;
}

/* ---------- Bảng màu trời bão hoà kiểu anime theo 4 thời khắc ----------
   Thêm: grade = nước phim phủ toàn cảnh, sunsetF = độ hoàng hôn
   (điều khiển god-ray + dải sáng ấm chân trời). */
const SKY = {
  dawn: {
    top: "#6a7fd7", mid: "#f5a8c0", bottom: "#ffd9a8",
    sun: "#ffd09a", far: "#7d68b0", hill: "#4f9e63",
    sunT: 0.16, nightF: 0.12, moonF: 0, sunsetF: 0.45,
    grade: [255, 170, 200], gradeA: 0.07
  },
  day: {
    top: "#2f9dff", mid: "#7ec8ff", bottom: "#e2f7ff",
    sun: "#fff3ae", far: "#6f9fd8", hill: "#2fa84f",
    sunT: 0.5, nightF: 0, moonF: 0, sunsetF: 0,
    grade: [140, 210, 255], gradeA: 0.05
  },
  sunset: {
    top: "#3d2f6e", mid: "#d6507a", bottom: "#ffb26b",
    sun: "#ff9448", far: "#553a6e", hill: "#2f7a44",
    sunT: 0.84, nightF: 0.3, moonF: 0, sunsetF: 1,
    grade: [255, 150, 60], gradeA: 0.12
  },
  night: {
    top: "#04061c", mid: "#101736", bottom: "#2a2757",
    sun: "#f4f1de", far: "#182040", hill: "#12351f",
    sunT: 0.5, nightF: 1, moonF: 1, sunsetF: 0,
    grade: [70, 90, 190], gradeA: 0.13
  }
};
const cur = {
  top: hexRgb(SKY.day.top), mid: hexRgb(SKY.day.mid), bottom: hexRgb(SKY.day.bottom),
  sun: hexRgb(SKY.day.sun), far: hexRgb(SKY.day.far), hill: hexRgb(SKY.day.hill),
  sunT: 0.5, nightF: 0, moonF: 0, sunsetF: 0,
  grade: SKY.day.grade.slice(), gradeA: SKY.day.gradeA
};
let target = SKY.day;

/* ============================================================
   NGÂN HÀ ĐẬM (v5 — PO chốt phương án "starry sky"): ở Night
   trời tối hơn hẳn, sao dày và sáng hơn, sprite Ngân Hà được
   phủ 2 lượt 'lighter' cho lõi đậm rõ; đổi lại hào quang trăng
   và alpha mây đêm GIẢM xuống để nhường sân khấu cho sao.
   Các hệ số này chỉ áp dụng tỉ lệ theo cur.nightF nên các pha
   khác (dawn/day/sunset) không đổi. Áp dụng tại: update()
   (làm tối màu trời), drawSky() (sao + ngân hà + trăng) và
   drawClouds() (alpha mây đêm).
   ============================================================ */
const milkyWayBoost = {
  skyDarken: 0.5,       /* mức làm tối thêm gradient trời đêm */
  starBoost: 1.7,       /* hệ số sáng của sao nền + sao trong dải */
  mwAlpha: 1.4,         /* độ đậm ngân hà: 1.0 lượt chính + phần dư phủ lượt 2 */
  moonHalo: 0.5,        /* hào quang trăng giảm còn một nửa */
  cloudNightAlpha: 0.36 /* alpha mây đêm (bản cũ 0.6) */
};

let timeMode = "auto";
function phaseFromClock() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 19.5) return "sunset";
  return "night";
}
function refreshTarget() {
  const name = timeMode === "auto" ? phaseFromClock() : timeMode;
  target = SKY[name];
}
refreshTarget();
setInterval(refreshTarget, 5000);

/* ---------- Trạng thái tương tác ---------- */
const mouse = { x: 0, y: 0, px: 0, py: 0 };

/* ============================================================
   GIÓ TỰ NHIÊN (v5 — PO chốt): gió KHÔNG còn theo chuột nữa.
   windNow(t) trả sức gió 0..1 từ nhiều lớp sóng chồng nhau:
   nhịp nền chậm (gió đổi mùa trong cảnh), cơn giật trung và
   rung lá nhanh — gió tự mạnh/yếu theo thời gian như gió thật,
   có lúc lặng hẳn có lúc giật mạnh. Mây trôi, cỏ lay, cánh hoa
   bay, tóc/áo nhân vật đều lấy sức gió từ đây.
   windX = windNow quy ra biên độ px dùng chung cho các hạt
   (cập nhật mỗi frame trong update()).
   ============================================================ */
function windNow(t) {
  const nen = 0.52 + 0.30 * Math.sin(t * 0.11) + 0.18 * Math.sin(t * 0.043 + 1.7);
  const giat = 0.16 * Math.sin(t * 0.9 + Math.sin(t * 0.23) * 2.0) + 0.08 * Math.sin(t * 2.3 + 0.6);
  const w = nen * nen + giat;
  return Math.max(0, Math.min(1, w));
}
let windX = 0;

/* ============================================================
   SPRITE TIỀN XỬ LÝ — vẽ 1 lần vào canvas phụ, sau đó chỉ
   drawImage trong vòng lặp chính (nhanh hơn vẽ hiệu ứng trực
   tiếp mỗi frame rất nhiều).
   ============================================================ */
function makeSpriteCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
/* Sprite quầng sáng trắng dùng chung cho mặt trời/trăng/đèn */
const spriteGlow = (() => {
  const c = makeSpriteCanvas(128, 128), g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.45)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.14)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
})();
/* Sprite quầng ấm vàng cho đom đóm + đèn cửa sổ (có dùng hiệu ứng
   làm mềm cạnh ngay ở bước tiền xử lý này) */
const spriteGlowWarm = (() => {
  const c = makeSpriteCanvas(64, 64), g = c.getContext("2d");
  g.shadowBlur = 12;
  g.shadowColor = "rgba(255,205,110,0.9)";
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,236,180,1)");
  grad.addColorStop(0.4, "rgba(255,205,110,0.5)");
  grad.addColorStop(1, "rgba(255,205,110,0)");
  g.fillStyle = grad;
  g.beginPath(); g.arc(32, 32, 30, 0, 6.29); g.fill();
  return c;
})();
/* Sprite sao sáng: lõi + quầng nhỏ */
const spriteStar = (() => {
  const c = makeSpriteCanvas(48, 48), g = c.getContext("2d");
  g.shadowBlur = 8;
  g.shadowColor = "rgba(255,255,255,0.95)";
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 22);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(230,238,255,0.5)");
  grad.addColorStop(1, "rgba(230,238,255,0)");
  g.fillStyle = grad;
  g.beginPath(); g.arc(24, 24, 22, 0, 6.29); g.fill();
  return c;
})();
/* Sprite cánh hoa anh đào (blossom petal) 3 cỡ theo lớp độ sâu */
function makePetalSprite(size) {
  const c = makeSpriteCanvas(size, size), g = c.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "#ffe3f0");
  grad.addColorStop(0.7, "#ffb7cd");
  grad.addColorStop(1, "#f78fb8");
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(size / 2, size / 2, size * 0.42, size * 0.27, 0.6, 0, 6.29);
  g.fill();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(size * 0.78, size * 0.18);
  g.lineTo(size * 0.98, size * 0.34);
  g.lineTo(size * 0.72, size * 0.44);
  g.closePath(); g.fill();
  return c;
}
const spritePetals = [makePetalSprite(20), makePetalSprite(32), makePetalSprite(48)];

/* Sprite mây tích điện MỀM: cụm puff radial-gradient 3 tông
   (đáy tint / thân / đỉnh bắt nắng), alpha tan về 0 ở rìa nên
   KHÔNG còn viền đĩa như khi chồng ellipse phẳng. Vẽ sẵn 3
   biến thể ngày / hoàng hôn / đêm để crossfade theo thời khắc. */
function makeCloudSprite(shade, body, top) {
  const c = makeSpriteCanvas(480, 320), g = c.getContext("2d");
  const puffs = [
    [110, 218, 62], [180, 228, 74], [255, 230, 80], [330, 226, 72], [392, 216, 58],
    [205, 168, 62], [272, 158, 68], [330, 176, 54],
    [238, 112, 50], [286, 96, 40]
  ];
  const puff = (x, y, r, col, a) => {
    const grad = g.createRadialGradient(x, y - r * 0.18, r * 0.1, x, y, r);
    grad.addColorStop(0, `rgba(${col},${a})`);
    grad.addColorStop(0.55, `rgba(${col},${a * 0.55})`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (const [x, y, r] of puffs) puff(x, y + r * 0.34, r * 1.12, shade, 0.75);
  for (const [x, y, r] of puffs) puff(x, y, r, body, 0.88);
  for (const [x, y, r] of puffs) puff(x - r * 0.16, y - r * 0.3, r * 0.62, top, 0.8);
  return c;
}
const spriteClouds = {
  day: makeCloudSprite("148,172,219", "255,255,255", "255,255,255"),
  sunset: makeCloudSprite("146,102,168", "255,196,186", "255,232,196"),
  night: makeCloudSprite("22,26,54", "86,96,140", "168,182,220")
};

/* Sprite chùm hoa anh đào MỀM (blossom cluster): puff radial
   3 tông hồng + điểm sáng, rìa tan hoàn toàn — thay các vòng
   tròn alpha phẳng vốn lộ viền đĩa/bong bóng. Có bản ngày và
   bản đêm (tím sẫm) để crossfade. */
function makeBlossomSprite(pal, seed) {
  const c = makeSpriteCanvas(180, 180), g = c.getContext("2d");
  let sd = seed;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const puff = (x, y, r, col, a) => {
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, `rgba(${col},${a})`);
    grad.addColorStop(0.6, `rgba(${col},${a * 0.6})`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 9; i++) {
    const ang = rnd() * 6.28, dist = rnd() * 42;
    puff(90 + Math.cos(ang) * dist, 94 + Math.sin(ang) * dist * 0.8, 30 + rnd() * 22, pal[0], 0.85);
  }
  for (let i = 0; i < 10; i++) {
    const ang = rnd() * 6.28, dist = rnd() * 46;
    puff(90 + Math.cos(ang) * dist, 90 + Math.sin(ang) * dist * 0.8, 20 + rnd() * 18, pal[1], 0.9);
  }
  for (let i = 0; i < 7; i++) {
    const ang = rnd() * 6.28, dist = rnd() * 34;
    puff(78 + Math.cos(ang) * dist, 76 + Math.sin(ang) * dist * 0.7, 12 + rnd() * 12, pal[2], 0.9);
  }
  /* Điểm sáng highlight: NHIỀU chấm NHỎ li ti, alpha thấp —
     bản cũ 5 puff to alpha 0.85 màu hồng phấn gần trắng, phóng
     to lên tán cây lúc sunset đọc thành đốm trắng bầu dục */
  for (let i = 0; i < 9; i++) puff(62 + rnd() * 40, 58 + rnd() * 32, 2.5 + rnd() * 3, pal[3], 0.55);
  return c;
}
const BLOSSOM_DAY = ["232,116,164", "247,143,184", "255,183,205", "255,209,227"];
/* Biến thể hoàng hôn: tông hồng ấm, highlight đào ấm "255,183,148"
   thay cho hồng phấn gần trắng — hết đốm trắng trên nền trời cam */
const BLOSSOM_SUNSET = ["236,110,146", "248,130,160", "255,160,166", "255,183,148"];
const BLOSSOM_NIGHT = ["96,58,104", "122,74,128", "150,102,150", "190,150,190"];
const spriteBlossom = {
  day: [makeBlossomSprite(BLOSSOM_DAY, 7), makeBlossomSprite(BLOSSOM_DAY, 1234)],
  sunset: [makeBlossomSprite(BLOSSOM_SUNSET, 7), makeBlossomSprite(BLOSSOM_SUNSET, 1234)],
  night: [makeBlossomSprite(BLOSSOM_NIGHT, 7), makeBlossomSprite(BLOSSOM_NIGHT, 1234)]
};
/* Bản MỜ SẴN của sprite hoa cho khung tiền cảnh (ngoài tiêu cự):
   làm mờ 1 lần lúc tải trang bằng kỹ thuật chồng 9 lớp lệch nhau
   (mức mờ 1 = lệch 1.5px, mức mờ 2 = lệch 3px) để vòng lặp chính
   chỉ drawImage, tuyệt đối không dùng bộ lọc mờ động mỗi frame
   (rất đắt trên nhiều trình duyệt). */
function makeBlurredSprite(src, off) {
  const c = makeSpriteCanvas(src.width, src.height);
  const g = c.getContext("2d");
  g.globalAlpha = 1 / 9;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      g.drawImage(src, dx * off, dy * off);
    }
  }
  g.globalAlpha = 1;
  return c;
}
function blurSet(set) {
  return {
    soft: set.map((s) => makeBlurredSprite(s, 1.5)),
    deep: set.map((s) => makeBlurredSprite(s, 3))
  };
}
const spriteBlossomBlur = {
  day: blurSet(spriteBlossom.day),
  sunset: blurSet(spriteBlossom.sunset),
  night: blurSet(spriteBlossom.night)
};

/* Sprite màn mây mỏng (veil) phủ qua trăng: gradient tối mềm,
   trăng vẫn hiện mờ qua thay vì bị đĩa đặc che khuất */
const spriteVeil = (() => {
  const c = makeSpriteCanvas(160, 80), g = c.getContext("2d");
  const grad = g.createRadialGradient(80, 40, 2, 80, 40, 78);
  grad.addColorStop(0, "rgba(18,22,48,0.55)");
  grad.addColorStop(0.6, "rgba(18,22,48,0.28)");
  grad.addColorStop(1, "rgba(18,22,48,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 160, 80);
  return c;
})();

/* Sprite DẢI NGÂN HÀ tiền xử lý — NGUYÊN NHÂN bản cũ không thấy
   dải dù đã tăng alpha (QA mắt lần 2): quầng chỉ là 9 đốm
   spriteGlow 300px cố định, alpha 'lighter' 0.13 (quá yếu trên
   màn lớn); sao trong dải r 0.2–1.3px, phần lớn dưới 1px nên
   bị khử răng cưa thành xám mờ, mật độ ngang sao nền → mắt đọc
   thành "sao rải rác"; cuối cùng lớp grade chàm 0.13 phủ toàn
   cảnh dập thêm một nấc. Sprite này nung sẵn: quầng tinh vân
   nhiều lớp dọc trục + ~2.400 sao li ti dày + lõi thiên hà
   sáng quanh fx 0.62 + vài sao sáng có quầng — vẽ bằng
   'lighter' alpha 1.0. Vá QA lần 3: lõi sprite đậm hơn (đốm
   tinh vân alpha cao + lớp lõi riêng + sao lõi 1–2px) nên lõi
   đạt ~0.30–0.35 sau grade, và trục dải đã đổi sang vùng trời
   thoáng (xem milkyWayTransform) — dải chéo liên tục trong
   ảnh tĩnh, vẫn nằm TRƯỚC mây tiền cảnh theo thứ tự lớp. */
const spriteMilkyWay = (() => {
  const c = makeSpriteCanvas(1500, 440), g = c.getContext("2d");
  let sd = 987654321;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const gauss = () => (rnd() + rnd() + rnd()) / 3;
  const blob = (x, y, r, col, a) => {
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, `rgba(${col},${a})`);
    grad.addColorStop(0.55, `rgba(${col},${a * 0.5})`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  /* Quầng tinh vân: 30 đốm chồng dọc trục, lõi ấm quanh fx 0.62.
     Vá QA lần 3: alpha đốm tăng mạnh (0.10 + lõi 0.12 thay cho
     0.055 + 0.055) vì bản cũ lõi chỉ đạt ~0.22 sau grade — vẫn
     mờ trong ảnh tĩnh. Thêm 1 lớp đốm lõi nhỏ đậm riêng để tích
     luỹ alpha lõi sprite lên ~0.45–0.5. */
  for (let i = 0; i < 30; i++) {
    const fx = i / 29, x = 40 + fx * 1420;
    const y = 220 + (gauss() - 0.5) * 100;
    const core = Math.exp(-Math.pow((fx - 0.62) / 0.16, 2));
    const col = core > 0.55 ? "255,238,214" : (i % 3 === 0 ? "168,158,255" : "205,220,255");
    blob(x, y, 120 + rnd() * 130 + core * 100, col, 0.10 + core * 0.12);
  }
  /* Lớp lõi đậm: đốm nhỏ alpha cao chạy sát trục, dày quanh fx 0.62 */
  for (let i = 0; i < 16; i++) {
    const fx = i / 15, x = 60 + fx * 1380;
    const y = 220 + (gauss() - 0.5) * 46;
    const core = Math.exp(-Math.pow((fx - 0.62) / 0.20, 2));
    const col = core > 0.5 ? "255,240,218" : "210,224,255";
    blob(x, y, 55 + rnd() * 55 + core * 45, col, 0.13 + core * 0.15);
  }
  /* Sao li ti dày đặc: phân bố gauss quanh trục, hẹp lại ở lõi.
     Vá QA lần 3: sao gần lõi to 1–2px rõ nét (cộng core*0.9 vào
     bán kính) và alpha sàn cao hơn, thay cho sao dưới 1px bị
     khử răng cưa thành xám mờ như bản cũ. */
  for (let i = 0; i < 2400; i++) {
    const fx = rnd();
    const core = Math.exp(-Math.pow((fx - 0.62) / 0.18, 2));
    const x = 20 + fx * 1460;
    const y = 220 + (gauss() - 0.5) * 2 * (125 - core * 58);
    const r = 0.5 + rnd() * 0.8 + core * 0.9 + (rnd() < 0.02 ? 0.7 : 0);
    g.fillStyle = `rgba(${rnd() < 0.12 ? "255,240,214" : "235,242,255"},${0.35 + core * 0.3 + rnd() * 0.35})`;
    g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
  }
  /* Vài sao sáng có quầng nhỏ làm điểm nhấn cụm sao */
  for (let i = 0; i < 42; i++) {
    const fx = rnd(), x = 30 + fx * 1440;
    const y = 220 + (gauss() - 0.5) * 170;
    blob(x, y, 9 + rnd() * 10, "220,232,255", 0.5);
    g.fillStyle = `rgba(255,255,255,${0.75 + rnd() * 0.25})`;
    g.beginPath(); g.arc(x, y, 1.3 + rnd() * 0.9, 0, 6.29); g.fill();
  }
  return c;
})();

/* Sprite QUẦNG ngân hà (chỉ tinh vân, KHÔNG sao) — dùng cho
   lượt vẽ phủ SAU lớp mây ở Night (drawMilkyWayVeil): mây đêm
   đã giảm alpha nhưng đám mây lớn giữa trời vẫn cắt đứt dải;
   phủ lại riêng phần glow alpha ~0.05 sau mây giúp mắt nối
   được dải xuyên qua mây mỏng, như sao thật sau mây. */
const spriteMilkyWayGlow = (() => {
  const c = makeSpriteCanvas(1500, 440), g = c.getContext("2d");
  let sd = 987654321;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const gauss = () => (rnd() + rnd() + rnd()) / 3;
  const blob = (x, y, r, col, a) => {
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, `rgba(${col},${a})`);
    grad.addColorStop(0.55, `rgba(${col},${a * 0.5})`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 30; i++) {
    const fx = i / 29, x = 40 + fx * 1420;
    const y = 220 + (gauss() - 0.5) * 100;
    const core = Math.exp(-Math.pow((fx - 0.62) / 0.16, 2));
    const col = core > 0.55 ? "255,238,214" : (i % 3 === 0 ? "168,158,255" : "205,220,255");
    blob(x, y, 120 + rnd() * 130 + core * 100, col, 0.10 + core * 0.12);
  }
  for (let i = 0; i < 16; i++) {
    const fx = i / 15, x = 60 + fx * 1380;
    const y = 220 + (gauss() - 0.5) * 46;
    const core = Math.exp(-Math.pow((fx - 0.62) / 0.20, 2));
    const col = core > 0.5 ? "255,240,218" : "210,224,255";
    blob(x, y, 55 + rnd() * 55 + core * 45, col, 0.13 + core * 0.15);
  }
  return c;
})();

/* Trục dải ngân hà MỚI (vá QA lần 3): (0.18W, 0) → (0.92W, 0.30H)
   — dải chạy qua vùng trời thoáng nửa trên-phải, tránh vùng mây
   lớn hay tụ giữa trời của trục cũ (0, 0.02H) → (W, 0.36H) vốn
   bị mây cắt đứt, chỉ rõ ở nửa phải. Dùng chung cho sprite chính,
   sao nhấp nháy dọc dải và lượt glow sau mây. */
function milkyWayTransform() {
  const x0 = W * 0.18, y0 = 0, x1 = W * 0.92, y1 = H * 0.30;
  return {
    cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
    ang: Math.atan2(y1 - y0, x1 - x0),
    len: Math.hypot(x1 - x0, y1 - y0) * 1.06
  };
}
/* y (theo tỉ lệ H) của trục dải tại hoành độ fx (tỉ lệ W) */
function milkyWayAxisY(fx) { return 0.30 * (fx - 0.18) / 0.74; }

/* Lượt glow ngân hà vẽ SAU mây: chỉ quầng, 'lighter' alpha
   ~0.05 — đủ cho mắt nối dải qua vùng mây mỏng ở Night mà
   không làm mây trông giả. */
function drawMilkyWayVeil() {
  if (cur.nightF <= 0.35) return;
  const mA = Math.min(1, (cur.nightF - 0.35) / 0.65);
  const mw = milkyWayTransform();
  const bandH = mw.len * (440 / 1500);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.05 * milkyWayBoost.mwAlpha * mA;
  ctx.translate(mw.cx, mw.cy);
  ctx.rotate(mw.ang);
  ctx.drawImage(spriteMilkyWayGlow, -mw.len / 2, -bandH / 2, mw.len, bandH);
  ctx.restore();
}

/* ============================================================
   BLOOM PASS — canvas phụ nửa độ phân giải: gom các nguồn
   sáng, làm mờ bằng drawImage thu/phóng nhiều nấc, rồi phủ
   'lighter' lên cảnh chính cho quầng sáng điện ảnh.
   ============================================================ */
const bloomCanvas = makeSpriteCanvas(4, 4);
const bloomCtx = bloomCanvas.getContext("2d");
const bloomSmall = makeSpriteCanvas(4, 4);
const bloomSmallCtx = bloomSmall.getContext("2d");
function sizeBloom() {
  if (!W) return;
  bloomCanvas.width = Math.max(2, Math.round(W / bloomDiv));
  bloomCanvas.height = Math.max(2, Math.round(H / bloomDiv));
  bloomSmall.width = Math.max(2, Math.round(W / (bloomDiv * 4)));
  bloomSmall.height = Math.max(2, Math.round(H / (bloomDiv * 4)));
}
function bloomDot(x, y, size, warm) {
  if (!bloomThisFrame) return; /* bậc thấp: bloom chỉ vẽ cách frame */
  const spr = warm ? spriteGlowWarm : spriteGlow;
  bloomCtx.drawImage(spr, (x - size / 2) / bloomDiv, (y - size / 2) / bloomDiv, size / bloomDiv, size / bloomDiv);
}
function compositeBloom() {
  bloomSmallCtx.clearRect(0, 0, bloomSmall.width, bloomSmall.height);
  bloomSmallCtx.drawImage(bloomCanvas, 0, 0, bloomSmall.width, bloomSmall.height);
  bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
  bloomCtx.imageSmoothingEnabled = true;
  bloomCtx.drawImage(bloomSmall, 0, 0, bloomCanvas.width, bloomCanvas.height);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.5;
  ctx.drawImage(bloomCanvas, 0, 0, W, H);
  ctx.restore();
  bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
}

/* ---------- Canvas phụ cho phản chiếu hồ ----------
   Phản chiếu (lát sin + sparkle) là phần đắt nhất của hồ, nên
   chỉ tính lại mỗi 2 frame vào canvas phụ này; các frame xen
   kẽ chỉ drawImage lại — mắt không phân biệt được độ trễ 1 frame. */
const reflCanvas = makeSpriteCanvas(4, 4);
const reflCtx = reflCanvas.getContext("2d");
let reflFrame = -1; /* frameNo gần nhất đã tính lại phản chiếu */
function sizeReflection() {
  if (!W) return;
  const dpr = Math.min(window.devicePixelRatio || 1, qDpr);
  reflCanvas.width = Math.max(2, Math.round(W * dpr));
  reflCanvas.height = Math.max(2, Math.round((lakeBotY() - horizonY()) * dpr));
  reflCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  reflFrame = -1; /* buộc tính lại sau resize */
}

/* ---------- Sao nền + sao sáng + cụm sao + dải ngân hà ---------- */
const stars = [];
for (let i = 0; i < 140; i++) {
  stars.push({ x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6.28, bright: i < 14 });
}
/* Lớp sao xa li ti (v5, cho trời đêm ĐẬM sao): 170 sao rất nhỏ,
   chỉ hiện ở Night, alpha thấp — tạo chiều sâu "bầu trời sao"
   dày đặc quanh dải ngân hà mà không tốn thêm sprite */
const starsFar = [];
for (let i = 0; i < 170; i++) {
  starsFar.push({ x: Math.random(), y: Math.random() * 0.62, r: Math.random() * 0.7 + 0.25, p: Math.random() * 6.28 });
}
const starClusters = [];
for (let c = 0; c < 3; c++) {
  const cl = { x: 0.15 + Math.random() * 0.7, y: 0.08 + Math.random() * 0.25, dots: [] };
  for (let i = 0; i < 14; i++) cl.dots.push({ dx: (Math.random() - 0.5) * 0.05, dy: (Math.random() - 0.5) * 0.04, r: Math.random() * 1.1 + 0.3, p: Math.random() * 6.28 });
  starClusters.push(cl);
}
const milkyWay = [];
for (let i = 0; i < 260; i++) {
  const fx = 0.14 + Math.random() * 0.82;
  const fy = milkyWayAxisY(fx) + (Math.random() + Math.random() - 1) * 0.055;
  milkyWay.push({ x: fx, y: fy, r: Math.random() * 1.1 + 0.2, p: Math.random() * 6.28 });
}
/* Lõi ngân hà: sao nhỏ dày đặc sát trục dải, giúp dải hiện rõ
   trong cả ảnh chụp tĩnh ban đêm */
const milkyWayCore = [];
for (let i = 0; i < 170; i++) {
  const fx = 0.14 + Math.random() * 0.82;
  const fy = milkyWayAxisY(fx) + (Math.random() + Math.random() + Math.random() - 1.5) * 0.028;
  milkyWayCore.push({ x: fx, y: fy, r: Math.random() * 0.8 + 0.2, p: Math.random() * 6.28 });
}

/* ---------- Mây tích điện (cumulus) khổng lồ kiểu anime ----------
   Mỗi mây = hàng puff đáy + các puff chồng lên đỉnh như tháp;
   vẽ 3 lớp: đáy tint, thân chính, đỉnh bắt nắng. Từ v5 mây TỰ
   TRÔI theo gió tự nhiên windNow — không kéo thả nữa. */
const clouds = [];
function makeCloud(x, y, s) {
  const puffs = [];
  const baseN = 5 + Math.floor(Math.random() * 2);
  for (let i = 0; i < baseN; i++) {
    puffs.push({ dx: (i - (baseN - 1) / 2) * 44 * s, dy: 0, r: (30 + Math.random() * 18) * s, lift: 0 });
  }
  const towerN = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < towerN; i++) {
    puffs.push({ dx: (Math.random() - 0.5) * 60 * s, dy: -(26 + i * 20) * s, r: (24 - i * 3 + Math.random() * 8) * s, lift: 1 });
  }
  puffs.push({ dx: (Math.random() - 0.5) * 30 * s, dy: -(30 + towerN * 20) * s, r: 15 * s, lift: 1 });
  return { x, y, s, puffs, speed: 3 + Math.random() * 4 };
}
for (let i = 0; i < 5; i++) {
  clouds.push(makeCloud(Math.random() * W, H * (0.07 + Math.random() * 0.2), 1.25 + Math.random() * 1.15));
}
/* Đám mây mỏng chuyên lướt qua che trăng */
const veilCloud = { x: -0.2, speed: 0.0085 };

/* ---------- Cánh hoa anh đào: 3 lớp độ sâu ----------
   V5 (PO chốt): cánh hoa CHỈ sinh ra từ vùng TÁN CÂY anh đào
   (spawnPetalFromCanopy) — không còn hoa rơi từ trời hay từ
   khung tiền cảnh nữa. Hoa rời tán, bay theo gió tự nhiên
   windNow, đáp mặt hồ thì nổi trôi như cũ. */
const MAX_PETALS = 90;
const PETAL_CAP = REDUCED ? 30 : MAX_PETALS;
const petals = [];
function spawnPetalFromCanopy() {
  const layer = Math.random() < 0.34 ? 0 : (Math.random() < 0.55 ? 1 : 2);
  /* Điểm rời ngẫu nhiên trong elip tán cây: tâm (0.80W, 0.44H),
     bán kính ngang 0.11W / dọc 0.075H — khớp vùng chùm blossom
     mà drawSakuraTree vẽ quanh ngọn cây ở đồi phải */
  const ang = Math.random() * 6.28, rad = Math.sqrt(Math.random());
  const x = W * 0.8 + Math.cos(ang) * rad * W * 0.11;
  const y = H * 0.44 + Math.sin(ang) * rad * H * 0.075;
  petals.push({
    x, y,
    vx: -6 + Math.random() * 10, vy: (15 + Math.random() * 20) * (0.55 + layer * 0.4),
    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.4,
    size: [5, 8, 12][layer] * (0.8 + Math.random() * 0.45),
    layer, ph: Math.random() * 6.28,
    state: "fall", floatT: 0,
    floatY: 0, floatLife: 0
  });
}
/* Rải sẵn 40 cánh đang bay giữa cảnh lúc tải trang (vẫn là hoa
   đã rời từ tán cây trước đó) để cảnh không trống hoa lúc đầu */
for (let i = 0; i < 40; i++) { spawnPetalFromCanopy(); petals[i].y = Math.random() * H; }

/* ---------- Đom đóm (firefly) ---------- */
const MAX_FIREFLIES = 60;
const fireflies = [];
for (let i = 0; i < MAX_FIREFLIES; i++) {
  fireflies.push({ x: Math.random(), y: 0.55 + Math.random() * 0.4, ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.7 });
}

/* ---------- Sao băng (shooting star) ---------- */
const shootingStars = [];
function spawnShooting(x, y) {
  const dir = Math.random() < 0.5 ? -1 : 1;
  shootingStars.push({ x, y, vx: dir * (260 + Math.random() * 160), vy: 150 + Math.random() * 90, life: 1 });
}

/* ---------- Gợn sóng trên hồ ---------- */
const ripples = [];
function addRipple(x, y, maxR, a) {
  ripples.push({ x, y, r: 4, maxR: maxR || 90, a: a || 0.75 });
}

/* ---------- Chim: con lẻ + đàn chữ V ---------- */
const birds = [];
let birdTimer = 5, flockTimer = 14;

/* ---------- Mưa ---------- */
const rainDrops = [];
for (let i = 0; i < 140; i++) {
  rainDrops.push({ x: Math.random(), y: Math.random(), l: 10 + Math.random() * 14, sp: 620 + Math.random() * 260 });
}
let rainOn = false;

/* ---------- Sương trôi qua thung lũng ---------- */
const fogBands = [
  { fx: 0.15, fy: 0.585, w: 0.75, sp: 0.006, a: 0.10 },
  { fx: 0.6, fy: 0.66, w: 0.9, sp: -0.004, a: 0.08 },
  { fx: 0.35, fy: 0.76, w: 0.65, sp: 0.005, a: 0.07 }
];

/* ---------- Thị trấn nhỏ ở bờ hồ xa ---------- */
const town = [];
for (let i = 0; i < 14; i++) {
  const wins = [];
  const nw = 2 + Math.floor(Math.random() * 2);
  for (let j = 0; j < nw; j++) wins.push({ on: Math.random() < 0.6, next: 2 + Math.random() * 9 });
  town.push({
    fx: 0.035 + i * 0.03 + Math.random() * 0.008,
    w: 15 + Math.random() * 11, h: 15 + Math.random() * 15,
    roof: Math.random() < 0.55 ? [176, 80, 63] : [104, 110, 128],
    chimney: Math.random() < 0.4, wins
  });
}
const smokePuffs = [];
let smokeTimer = 0;

/* ---------- Đoàn tàu chạy ngang đê cạnh hồ ---------- */
const train = { active: false, nextAt: 16, x: 0, dir: 1, speed: 95 };

/* ---------- Thuyền nhỏ + cá nhảy trên hồ ---------- */
const boat = { fx: 0.14, dir: 1, speed: 0.0055, wakeT: 0 };
const fishJumps = [];
let fishTimer = 6;

/* ---------- Hình học cảnh ---------- */
const horizonY = () => H * 0.62;
const lakeBotY = () => H * 0.845;
function hillY(x) {
  const t = x / W;
  return H * 0.9 - Math.sin(t * Math.PI * 0.85 + 0.35) * H * 0.045 - Math.pow(Math.max(0, t - 0.55), 2) * H * 0.55;
}
function sunPos() {
  /* Quỹ đạo dịch trái + THẤP xuống thêm (QA mắt lần 2): lúc
     sunset mặt trời cũ ở (0.72W, 0.40H) bị sườn núi xa (đường
     silhouette tại đó ≈ 0.40H) cắt ngang đáy và tán cây phải
     (mép trái ≈ 0.65W) che một phần. Quỹ đạo mới: sunset →
     tâm (0.60W, 0.44H) nằm trong khe sáng giữa đồi trái và cây
     phải, mép phải đĩa 0.637W < 0.65W nên không chạm tán cây,
     đáy đĩa chỉ tựa nhẹ lên sườn xa (≈ 0.48H tại 0.60W) như
     mặt trời chạm bờ hồ. Dawn đối xứng (0.17W, 0.44H). */
  const cx = W * 0.385, cy = horizonY();
  const rx = W * 0.245, ry = H * 0.373;
  return { x: cx - rx * Math.cos(Math.PI * cur.sunT), y: cy - ry * Math.sin(Math.PI * cur.sunT) };
}
resize();
mouse.x = W / 2; mouse.y = H / 2;
/* Rải lại mây sau khi đã biết kích thước thật (lúc tạo, W/H còn = 0) */
for (const c of clouds) {
  c.x = Math.random() * W;
  c.y = H * (0.07 + Math.random() * 0.2);
}
/* Polyfill roundRect cho trình duyệt cũ */
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); return this; };
}

/* ---------- Bầu trời: gradient + halo nhiều lớp + god-ray + sao ---------- */
let skyGradCache = { key: "", grad: null };
let bandGradCache = { key: "", grad: null };
function drawSky(t) {
  const gk = gradKey();
  if (skyGradCache.key !== gk) {
    const g = ctx.createLinearGradient(0, 0, 0, horizonY() * 1.25);
    g.addColorStop(0, css(cur.top));
    g.addColorStop(0.55, css(cur.mid));
    g.addColorStop(1, css(cur.bottom));
    skyGradCache = { key: gk, grad: g };
  }
  ctx.fillStyle = skyGradCache.grad;
  ctx.fillRect(0, 0, W, H);

  const sp = sunPos();
  /* Dải sáng ấm ở chân trời khi hoàng hôn (cache theo sunsetF) */
  if (cur.sunsetF > 0.03) {
    const bk = gk + "|" + Math.round(cur.sunsetF * 40);
    if (bandGradCache.key !== bk) {
      const band = ctx.createLinearGradient(0, horizonY() - H * 0.3, 0, horizonY() + 6);
      band.addColorStop(0, "rgba(255,170,80,0)");
      band.addColorStop(0.75, `rgba(255,166,77,${0.34 * cur.sunsetF})`);
      band.addColorStop(1, `rgba(255,196,110,${0.5 * cur.sunsetF})`);
      bandGradCache = { key: bk, grad: band };
    }
    ctx.fillStyle = bandGradCache.grad;
    ctx.fillRect(0, horizonY() - H * 0.3, W, H * 0.3 + 6);
  }
  /* God-ray: 3 vệt sáng chéo từ mặt trời lúc sunset */
  if (cur.sunsetF > 0.05 && cur.moonF < 0.5) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(sp.x, sp.y);
    ctx.rotate(0.62);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * H * 0.09, len = H * 0.85;
      const ray = ctx.createLinearGradient(0, 0, len, 0);
      ray.addColorStop(0, `rgba(255,190,110,${0.055 * cur.sunsetF})`);
      ray.addColorStop(1, "rgba(255,190,110,0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(0, off - 7);
      ctx.lineTo(len, off + H * 0.05);
      ctx.lineTo(len, off + H * 0.05 + 20);
      ctx.lineTo(0, off + 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  /* Mặt trời: halo 3 lớp radial + sprite quầng + đĩa sáng */
  if (cur.moonF < 0.95) {
    const R = H * 0.16, fade = 1 - cur.moonF;
    const layers = [[5.2, 0.10], [2.6, 0.26], [1.25, 0.5]];
    for (const [mult, a] of layers) {
      const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, R * mult);
      glow.addColorStop(0, css(cur.sun, a * fade));
      glow.addColorStop(1, css(cur.sun, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(sp.x - R * mult, sp.y - R * mult, R * mult * 2, R * mult * 2);
    }
    ctx.globalAlpha = 0.5 * fade;
    ctx.drawImage(spriteGlow, sp.x - R * 2.2, sp.y - R * 2.2, R * 4.4, R * 4.4);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, R * 0.42, 0, 6.29);
    ctx.fillStyle = css(cur.sun, 1 - cur.moonF * 0.9);
    ctx.fill();
    bloomDot(sp.x, sp.y, R * 3.4, true);
  }
  /* Mặt trăng: halo lạnh nhiều lớp + đĩa + miệng hố */
  if (cur.moonF > 0.05) {
    const R = H * 0.055;
    /* V5: hào quang trăng GIẢM theo milkyWayBoost.moonHalo —
       trăng dịu lại để dải ngân hà đậm là nhân vật chính của đêm */
    const layers = [[6.5, 0.10], [3.4, 0.3]];
    for (const [mult, a] of layers) {
      const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, R * mult);
      glow.addColorStop(0, `rgba(220,228,255,${a * cur.moonF * milkyWayBoost.moonHalo})`);
      glow.addColorStop(1, "rgba(220,228,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(sp.x - R * mult, sp.y - R * mult, R * mult * 2, R * mult * 2);
    }
    ctx.globalAlpha = 0.4 * cur.moonF * milkyWayBoost.moonHalo;
    ctx.drawImage(spriteGlow, sp.x - R * 3, sp.y - R * 3, R * 6, R * 6);
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, R, 0, 6.29);
    ctx.fillStyle = `rgba(244,241,222,${cur.moonF})`; ctx.fill();
    ctx.fillStyle = `rgba(190,190,175,${0.5 * cur.moonF})`;
    [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.1, -0.45, 0.12]].forEach(c => {
      ctx.beginPath(); ctx.arc(sp.x + c[0] * R, sp.y + c[1] * R, c[2] * R, 0, 6.29); ctx.fill();
    });
    /* Màn mây mỏng (moonVeil) lướt qua che trăng: dùng sprite
       veil gradient mềm, alpha thấp — trăng vẫn hiện mờ qua lớp
       mây thay vì bị các đĩa ellipse đặc che khuất vụng về */
    const vx = ((t * veilCloud.speed) % 1.6 - 0.3) * W;
    ctx.save();
    ctx.globalAlpha = 0.6 * cur.moonF;
    for (let i = 0; i < 3; i++) {
      const vw = R * (2.4 + i * 0.5), vh = vw * 0.5;
      ctx.drawImage(spriteVeil, vx + (i - 1) * R * 0.85 - vw / 2, sp.y + (i - 1) * R * 0.4 - vh / 2, vw, vh);
    }
    ctx.restore();
    bloomDot(sp.x, sp.y, R * 4.6, false);
  }
  /* Dải ngân hà + cụm sao + sao thường + sao sáng có tia chữ thập */
  if (cur.nightF > 0.03) {
    if (cur.nightF > 0.35) {
      const mA = Math.min(1, (cur.nightF - 0.35) / 0.65);
      /* Dải ngân hà: sprite tiền xử lý (tinh vân + sao dày + lõi
         sáng) vẽ xoay dọc trục MỚI (0.18W, 0) → (0.92W, 0.30H)
         qua milkyWayTransform — vùng trời thoáng nửa trên-phải,
         tránh đám mây lớn giữa trời. 'lighter' alpha 1.0 kết hợp
         sprite lõi đậm (alpha tích luỹ ~0.45–0.5) cho lõi đạt
         ~0.30–0.35 sau lớp grade: hiện RÕ trong ảnh tĩnh; lớp
         sao nhấp nháy bên dưới phủ lên trên cho dải có sức sống.
         Vẽ ở đây = sau nền trời, trước mây tiền cảnh; riêng phần
         glow được phủ lại rất nhẹ sau mây (drawMilkyWayVeil). */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1.0 * mA;
      const mw = milkyWayTransform();
      const bandH = mw.len * (440 / 1500);
      ctx.translate(mw.cx, mw.cy);
      ctx.rotate(mw.ang);
      ctx.drawImage(spriteMilkyWay, -mw.len / 2, -bandH / 2, mw.len, bandH);
      /* V5 — NGÂN HÀ ĐẬM: phủ lượt 2 cùng sprite với alpha =
         phần dư của milkyWayBoost.mwAlpha. Vì đang ở chế độ
         'lighter' nên hai lượt CỘNG sáng: lõi dải đậm lên rõ
         rệt thay vì chỉ là vệt mờ như các bản trước. */
      if (milkyWayBoost.mwAlpha > 1) {
        ctx.globalAlpha = (milkyWayBoost.mwAlpha - 1) * mA;
        ctx.drawImage(spriteMilkyWay, -mw.len / 2, -bandH / 2, mw.len, bandH);
      }
      ctx.restore();
      const starStride = qLevel >= 2 ? 2 : 1;
      for (let si = 0; si < milkyWay.length; si++) {
        if (starStride > 1 && (si + frameNo) % starStride !== 0) continue;
        const s = milkyWay[si];
        const tw = 0.6 + 0.4 * Math.sin(t * 1.3 + s.p);
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29);
        ctx.fillStyle = `rgba(235,240,255,${Math.min(1, 0.8 * tw * mA * milkyWayBoost.starBoost)})`;
        ctx.fill();
      }
      for (let si = 0; si < milkyWayCore.length; si++) {
        if (starStride > 1 && (si + frameNo) % starStride !== 0) continue;
        const s = milkyWayCore[si];
        const tw = 0.7 + 0.3 * Math.sin(t * 1.1 + s.p);
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29);
        ctx.fillStyle = `rgba(240,244,255,${Math.min(1, 0.65 * tw * mA * milkyWayBoost.starBoost)})`;
        ctx.fill();
      }
    }
    for (const cl of starClusters) {
      for (const d of cl.dots) {
        const tw = 0.5 + 0.5 * Math.sin(t * 2 + d.p);
        ctx.beginPath();
        ctx.arc((cl.x + d.dx) * W, (cl.y + d.dy) * H, d.r, 0, 6.29);
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (0.3 + 0.7 * tw) * cur.nightF * milkyWayBoost.starBoost)})`;
        ctx.fill();
      }
    }
    /* Lớp sao xa li ti (v5): phủ dày nền trời đêm, alpha nhỏ —
       cùng cơ chế stride theo bậc chất lượng như sao trong dải */
    const farStride = qLevel >= 2 ? 2 : 1;
    for (let si = 0; si < starsFar.length; si++) {
      if (farStride > 1 && (si + frameNo) % farStride !== 0) continue;
      const s = starsFar[si];
      const tw = 0.6 + 0.4 * Math.sin(t * 1.4 + s.p);
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29);
      ctx.fillStyle = `rgba(225,233,255,${0.5 * tw * cur.nightF})`;
      ctx.fill();
    }
    const starStride2 = qLevel >= 2 ? 2 : 1;
    for (let si = 0; si < stars.length; si++) {
      const s = stars[si];
      if (!s.bright && starStride2 > 1 && (si + frameNo) % starStride2 !== 0) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.p);
      const a = Math.min(1, (0.25 + 0.75 * tw) * cur.nightF * milkyWayBoost.starBoost);
      if (s.bright) {
        const sx = s.x * W, sy = s.y * H, sz = 15 + tw * 7;
        ctx.drawImage(spriteStar, sx - sz, sy - sz, sz * 2, sz * 2);
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * a})`;
        ctx.lineWidth = 1;
        const L = sz * 1.25;
        ctx.beginPath();
        ctx.moveTo(sx - L, sy); ctx.lineTo(sx + L, sy);
        ctx.moveTo(sx, sy - L); ctx.lineTo(sx, sy + L);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29);
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fill();
      }
    }
  }
  /* Cực quang (aurora): 4 dải gradient dọc + tia rủ dọc mờ.
     Ở Night luôn có nền cực quang nhìn thấy được: hệ số pulse
     không bao giờ tụt dưới 0.6 lần alpha danh định */
  if (cur.nightF > 0.2) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const auroraPulse = (0.8 + 0.2 * Math.sin(t * 0.13)) * Math.min(1, cur.nightF * 1.5);
    const bands = [
      { yBase: 0.1, amp: 16, sp: 0.24, col: "110,255,190", a: 0.2 },
      { yBase: 0.16, amp: 22, sp: 0.17, col: "90,200,255", a: 0.15 },
      { yBase: 0.06, amp: 12, sp: 0.31, col: "190,130,255", a: 0.11 },
      { yBase: 0.21, amp: 26, sp: 0.12, col: "120,255,220", a: 0.08 }
    ];
    for (const b of bands) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 14) {
        const y = H * b.yBase + Math.sin(x * 0.004 + t * b.sp) * b.amp + Math.sin(x * 0.011 - t * b.sp * 0.6) * b.amp * 0.4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 14) {
        const y = H * b.yBase + 95 + Math.sin(x * 0.004 + t * b.sp) * b.amp;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, H * b.yBase - 30, 0, H * b.yBase + 105);
      grad.addColorStop(0, `rgba(${b.col},${b.a * auroraPulse})`);
      grad.addColorStop(1, `rgba(${b.col},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
      /* Tia rủ dọc mờ dưới mép dải */
      ctx.strokeStyle = `rgba(${b.col},${b.a * 0.4 * auroraPulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 20; x < W; x += 34) {
        const yTop = H * b.yBase + Math.sin(x * 0.004 + t * b.sp) * b.amp;
        const len = 42 + 26 * Math.sin(x * 0.05 + t * 0.7);
        ctx.moveTo(x, yTop + 16);
        ctx.lineTo(x, yTop + 16 + Math.max(10, len));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  /* Sao băng */
  for (const s of shootingStars) {
    const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.22, s.y - s.vy * 0.22);
    grad.addColorStop(0, `rgba(255,255,255,${0.9 * s.life})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.22, s.y - s.vy * 0.22);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y, 2, 0, 6.29);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * s.life})`; ctx.fill();
  }
}

/* ---------- Núi xa: 2 dãy + chỏm tuyết + dải sương haze ---------- */
const ridgeCache = {};
function ridgePoints(baseY, amp, seed) {
  /* Điểm sườn núi chỉ phụ thuộc (baseY, amp, seed, W) — cache
     lại thay vì cấp phát mảng mới mỗi frame cho mỗi dãy núi. */
  const key = baseY.toFixed(1) + "|" + amp.toFixed(1) + "|" + seed + "|" + W;
  let pts = ridgeCache[key];
  if (pts) return pts;
  pts = [];
  for (let x = -20; x <= W + 20; x += 26) {
    const y = baseY - (Math.sin(x * 0.004 + seed) * 0.5 + Math.sin(x * 0.0016 + seed * 2.7) * 0.5 + 0.5) * amp - Math.sin(x * 0.02 + seed) * 4;
    pts.push([x, y]);
  }
  if (Object.keys(ridgeCache).length > 24) for (const k in ridgeCache) delete ridgeCache[k];
  ridgeCache[key] = pts;
  return pts;
}
function drawRidge(baseY, amp, seed, col, alpha, snow) {
  const pts = ridgePoints(baseY, amp, seed);
  ctx.beginPath();
  ctx.moveTo(-20, H);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(W + 20, H);
  ctx.closePath();
  ctx.fillStyle = css(col, alpha);
  ctx.fill();
  if (snow) {
    /* Chỏm tuyết bo cong mềm, alpha dịu — bản cũ vẽ răng cưa
       nhọn trông như chim giấy trắng trên nền núi */
    ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - cur.nightF * 0.55)})`;
    for (let i = 2; i < pts.length - 2; i++) {
      const [x, y] = pts[i];
      if (y < pts[i - 1][1] && y <= pts[i + 1][1] && y < baseY - amp * 0.55) {
        ctx.beginPath();
        ctx.moveTo(x - 16, y + 10 + Math.sin(x) * 1.5);
        ctx.quadraticCurveTo(x - 6, y + 2, x, y - 1);
        ctx.quadraticCurveTo(x + 6, y + 2, x + 16, y + 9 + Math.cos(x * 1.3) * 1.5);
        ctx.quadraticCurveTo(x + 5, y + 7, x, y + 11);
        ctx.quadraticCurveTo(x - 5, y + 7, x - 16, y + 10 + Math.sin(x) * 1.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}
function drawHazeBand(fy, drift, alpha) {
  const y = H * fy, hh = H * 0.075;
  const hg = ctx.createLinearGradient(0, y - hh, 0, y + hh);
  const col = mix(cur.mid, [255, 255, 255], 0.4);
  hg.addColorStop(0, css(col, 0));
  hg.addColorStop(0.5, css(col, alpha));
  hg.addColorStop(1, css(col, 0));
  ctx.fillStyle = hg;
  ctx.fillRect(-30 + drift, y - hh, W + 60, hh * 2);
}
function drawMountains(px, t) {
  ctx.save();
  ctx.translate(px * 3, 0);
  drawRidge(horizonY() + 4, H * 0.2, 1.7, mix(cur.far, cur.top, 0.35), 0.55, true);
  ctx.restore();
  drawHazeBand(0.47, Math.sin(t * 0.05) * 14, 0.16 + cur.nightF * 0.05);
  ctx.save();
  ctx.translate(px * 5, 0);
  drawRidge(horizonY() + 6, H * 0.13, 4.2, cur.far, 0.88, true);
  ctx.restore();
  drawHazeBand(0.565, Math.cos(t * 0.04) * 12, 0.13);
}

/* ---------- Đảo bay + cổng torii ---------- */
function drawIsland(t, px, py) {
  const x = W * 0.21 + px * 6, y = H * 0.3 + Math.sin(t * 0.5) * 7 + py * 4;
  const w = W * 0.085, dark = mix([40, 34, 60], cur.far, 0.4);
  ctx.save();
  ctx.translate(x, y);
  /* Thân đảo: cạnh cong mềm, đáy bo tròn + gradient sáng dần
     xuống tối — bản cũ là ngũ giác chóp nhọn trông như một
     tam giác tối lạ treo dưới mây trái */
  const rockGrad = ctx.createLinearGradient(0, 0, 0, w * 0.62);
  rockGrad.addColorStop(0, css(mix(dark, [255, 255, 255], 0.14), 0.94));
  rockGrad.addColorStop(1, css(mix(dark, [0, 0, 10], 0.35), 0.94));
  ctx.beginPath();
  ctx.moveTo(-w / 2, -1);
  ctx.quadraticCurveTo(-w * 0.47, w * 0.28, -w * 0.13, w * 0.5);
  ctx.quadraticCurveTo(0, w * 0.62, w * 0.13, w * 0.5);
  ctx.quadraticCurveTo(w * 0.47, w * 0.28, w / 2, -1);
  ctx.closePath();
  ctx.fillStyle = rockGrad; ctx.fill();
  /* Đá vụn bay lơ lửng dưới đảo — dấu hiệu "đảo bay" có chủ ý */
  ctx.fillStyle = css(dark, 0.75);
  ctx.beginPath(); ctx.ellipse(-w * 0.16, w * 0.8, w * 0.055, w * 0.035, 0.3, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(w * 0.2, w * 0.94, w * 0.04, w * 0.026, -0.2, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, w / 2, w * 0.1, 0, 0, 6.29);
  ctx.fillStyle = css(cur.hill, 0.95); ctx.fill();
  const s = w * 0.16, red = mix([216, 66, 84], [20, 16, 40], cur.nightF * 0.55);
  ctx.strokeStyle = css(red); ctx.lineWidth = s * 0.16; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-s * 0.95, -s * 1.25); ctx.quadraticCurveTo(0, -s * 1.5, s * 0.95, -s * 1.25);
  ctx.moveTo(-s * 0.62, -s * 0.92); ctx.lineTo(s * 0.62, -s * 0.92);
  ctx.moveTo(-s * 0.5, -s * 1.2); ctx.lineTo(-s * 0.5, 0);
  ctx.moveTo(s * 0.5, -s * 1.2); ctx.lineTo(s * 0.5, 0);
  ctx.stroke();
  ctx.restore();
}

/* ---------- Mây tích điện: vẽ bằng spriteCloud mềm tiền xử lý,
   crossfade 3 biến thể (ngày / hoàng hôn / đêm) theo thời khắc.
   Không còn ellipse phẳng chồng nhau lộ viền đĩa. ---------- */
function drawClouds(px, py) {
  const aNight = cur.nightF;
  const aSunset = cur.sunsetF * (1 - aNight);
  const aDay = Math.max(0, (1 - cur.sunsetF) * (1 - aNight * 0.85));
  for (const c of clouds) {
    const cxp = c.x + px * 8, cyp = c.y + py * 5 - 45 * c.s;
    const wImg = 340 * c.s, hImg = 210 * c.s;
    if (aDay > 0.01) { ctx.globalAlpha = aDay; ctx.drawImage(spriteClouds.day, cxp - wImg / 2, cyp - hImg / 2, wImg, hImg); }
    if (aSunset > 0.01) { ctx.globalAlpha = aSunset; ctx.drawImage(spriteClouds.sunset, cxp - wImg / 2, cyp - hImg / 2, wImg, hImg); }
    /* Mây đêm giảm alpha mạnh (milkyWayBoost.cloudNightAlpha,
       bản cũ 0.6): mây đêm chỉ là bóng mờ — để đặc như ban ngày
       sẽ cắt đứt dải ngân hà đậm phía sau (v5) */
    if (aNight > 0.01) { ctx.globalAlpha = aNight * milkyWayBoost.cloudNightAlpha; ctx.drawImage(spriteClouds.night, cxp - wImg / 2, cyp - hImg / 2, wImg, hImg); }
  }
  ctx.globalAlpha = 1;
}

/* ---------- Thị trấn bờ hồ: nhà tí hon, đèn cửa sổ sống, khói bếp ---------- */
function drawTown(t, dt) {
  const baseY = horizonY() + 9;
  const wallCol = mix([226, 214, 200], [22, 22, 44], cur.nightF * 0.72);
  smokeTimer -= dt;
  for (const hs of town) {
    const x = hs.fx * W, w = hs.w, h = hs.h;
    ctx.fillStyle = css(wallCol, 0.96);
    ctx.fillRect(x - w / 2, baseY - h, w, h);
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 2.5, baseY - h);
    ctx.lineTo(x, baseY - h - w * 0.42);
    ctx.lineTo(x + w / 2 + 2.5, baseY - h);
    ctx.closePath();
    ctx.fillStyle = css(mix(hs.roof, [10, 10, 26], cur.nightF * 0.6), 0.97);
    ctx.fill();
    if (hs.chimney) ctx.fillRect(x + w * 0.22, baseY - h - w * 0.42 - 4, 3.4, 6);
    hs.wins.forEach((wn, j) => {
      wn.next -= dt;
      if (wn.next < 0) { wn.on = Math.random() < 0.62; wn.next = 3 + Math.random() * 10; }
      const lit = wn.on && cur.nightF > 0.35;
      const wx = x - w / 2 + 3.5 + j * (w - 8) / Math.max(1, hs.wins.length - 1 || 1);
      const wy = baseY - h + 4.5;
      ctx.fillStyle = lit ? `rgba(255,217,138,${0.95 * cur.nightF})` : `rgba(40,38,60,${0.55 + cur.nightF * 0.2})`;
      ctx.fillRect(wx, wy, 3.2, 4.2);
      if (lit) bloomDot(wx + 1.6, wy + 2, 26, true);
    });
    if (hs.chimney && smokeTimer < 0 && (1 - cur.nightF) > 0.5) {
      smokePuffs.push({ x: x + w * 0.22 + 1.7, y: baseY - h - w * 0.42 - 6, r: 2.4, life: 1 });
    }
  }
  if (smokeTimer < 0) smokeTimer = 0.55;
  for (let i = smokePuffs.length - 1; i >= 0; i--) {
    const p = smokePuffs[i];
    p.y -= 11 * dt; p.x += Math.sin(p.y * 0.08) * 4 * dt; p.r += 5 * dt; p.life -= dt * 0.28;
    if (p.life <= 0) { smokePuffs.splice(i, 1); continue; }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, 6.29);
    ctx.fillStyle = `rgba(240,240,246,${0.16 * p.life * (1 - cur.nightF)})`;
    ctx.fill();
  }
}

/* ---------- Đoàn tàu: đầu tàu + 3 toa, cửa sổ sáng đêm, vệt sáng ---------- */
function drawTrain(t) {
  if (!train.active) return;
  const s = Math.max(0.72, Math.min(1.15, Math.min(W, H) / 640));
  const yBase = horizonY() + 7;
  const carW = 60 * s, carH = 19 * s, gap = 5 * s;
  const totalW = carW * 4 + gap * 3;
  const frontX = train.dir > 0 ? train.x : train.x + totalW;
  /* Vệt sáng kéo sau tàu */
  const trail = ctx.createLinearGradient(train.x - train.dir * 130 * s, 0, train.x, 0);
  trail.addColorStop(0, "rgba(255,220,170,0)");
  trail.addColorStop(1, `rgba(255,220,170,${0.10 + cur.nightF * 0.08})`);
  ctx.fillStyle = trail;
  ctx.fillRect(Math.min(train.x - train.dir * 130 * s, train.x), yBase - carH - 4, 130 * s + totalW, carH + 6);
  const bodyMain = mix([217, 79, 61], [24, 20, 44], cur.nightF * 0.62);
  const bodyCar = mix([243, 240, 236], [30, 28, 52], cur.nightF * 0.62);
  for (let i = 0; i < 4; i++) {
    const cx0 = train.dir > 0 ? train.x - i * (carW + gap) : train.x + i * (carW + gap);
    const isLoco = i === 0;
    ctx.fillStyle = css(isLoco ? bodyMain : bodyCar, 0.98);
    ctx.beginPath();
    ctx.roundRect(cx0, yBase - carH, carW, carH, 3 * s);
    ctx.fill();
    ctx.fillStyle = css(bodyMain, 0.95);
    ctx.fillRect(cx0, yBase - carH * 0.34, carW, carH * 0.34);
    /* Cửa sổ: sáng vàng vào ban đêm */
    const nw = isLoco ? 2 : 4;
    for (let j = 0; j < nw; j++) {
      const wx = cx0 + 6 * s + j * (carW - 12 * s) / nw;
      const lit = cur.nightF > 0.3;
      ctx.fillStyle = lit ? `rgba(255,219,140,${0.95 * cur.nightF})` : "rgba(38,44,66,0.75)";
      ctx.fillRect(wx, yBase - carH + 4.5 * s, (carW - 16 * s) / nw, 6 * s);
      if (lit) bloomDot(wx + 4, yBase - carH + 7 * s, 20, true);
    }
    ctx.fillStyle = "rgba(20,18,30,0.85)";
    ctx.beginPath(); ctx.arc(cx0 + 11 * s, yBase - 1, 3 * s, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(cx0 + carW - 11 * s, yBase - 1, 3 * s, 0, 6.29); ctx.fill();
  }
  /* Đèn pha ở mũi tàu theo hướng chạy */
  const hx = train.dir > 0 ? train.x + carW - 2 : train.x + 2;
  ctx.globalAlpha = 0.65;
  ctx.drawImage(spriteGlowWarm, hx - 17, yBase - carH - 8, 34, 34);
  ctx.globalAlpha = 1;
  bloomDot(hx, yBase - carH + 2, 66, true);
  train.frontX = frontX;
}
function drawTrack() {
  const yBase = horizonY() + 7;
  ctx.strokeStyle = `rgba(30,26,48,${0.4 + cur.nightF * 0.2})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, yBase + 1.5); ctx.lineTo(W, yBase + 1.5); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 4; x < W; x += 17) { ctx.moveTo(x, yBase + 0.5); ctx.lineTo(x, yBase + 3.4); }
  ctx.stroke();
}

/* ---------- Sương trôi ngang thung lũng / mặt hồ ---------- */
function drawFog(t, dt) {
  const boost = 0.5 + cur.nightF * 0.7 + (timeMode !== "night" && target === SKY.dawn ? 0.4 : 0);
  for (const f of fogBands) {
    f.fx += f.sp * dt;
    if (f.fx > 1.25) f.fx = -0.25;
    if (f.fx < -0.25) f.fx = 1.25;
    const cx = f.fx * W, cy = H * f.fy, rw = W * f.w, rh = H * 0.075;
    const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rw / 2);
    const col = mix(cur.mid, [255, 255, 255], 0.45);
    fg.addColorStop(0, css(col, f.a * boost));
    fg.addColorStop(1, css(col, 0));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / (rw / 2));
    ctx.translate(-cx, -cy);
    ctx.fillStyle = fg;
    ctx.fillRect(cx - rw / 2, cy - rw / 2, rw, rw);
    ctx.restore();
  }
}

/* ---------- Hồ nước + phản chiếu (reflection) ----------
   Phản chiếu mặt trời/trăng thành vệt sáng dọc méo sin theo
   từng lát ngang; núi + cây phản chiếu dạng bóng lật ngược
   bị sóng phá vỡ; sparkle lấp loáng; bóng tàu khi tàu qua. */
let lakeGradCache = { key: "", grad: null };
function drawLake(t, dt) {
  const y0 = horizonY(), y1 = lakeBotY();
  const gk = gradKey();
  if (lakeGradCache.key !== gk) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, css(mix(cur.bottom, cur.mid, 0.35), 0.92));
    g.addColorStop(0.5, css(mix(cur.mid, cur.top, 0.3), 0.95));
    g.addColorStop(1, css(mix(cur.top, cur.hill, 0.25), 0.97));
    lakeGradCache = { key: gk, grad: g };
  }
  ctx.fillStyle = lakeGradCache.grad;
  ctx.fillRect(0, y0, W, y1 - y0);
  /* Phản chiếu: tính lại mỗi 2 frame vào canvas phụ (ở bậc
     chất lượng thấp nhất là mỗi 3 frame), frame xen kẽ chỉ
     drawImage lại kết quả cũ */
  const reflEvery = qLevel >= 2 ? 3 : 2;
  if (reflFrame < 0 || frameNo - reflFrame >= reflEvery) {
    reflFrame = frameNo;
    reflCtx.save();
    reflCtx.clearRect(0, 0, W, y1 - y0);
    reflCtx.translate(0, -y0);
    drawReflection(reflCtx, t, y0, y1);
    reflCtx.restore();
  }
  ctx.drawImage(reflCanvas, 0, y0, W, y1 - y0);
  /* Gợn sóng do người dùng click + thuyền + cá */
  for (const r of ripples) {
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 6.29);
    ctx.strokeStyle = `rgba(255,255,255,${r.a})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  drawBoat(t, dt, y0, y1);
  drawFish(t, dt, y0, y1);
}
function drawReflection(g, t, y0, y1) {
  const sp = sunPos();
  /* Bóng núi lật ngược qua mặt nước (phép reflect: y' = y0 + (y0 - y) * 0.5) */
  g.save();
  g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip();
  g.globalAlpha = 0.15;
  g.translate(Math.sin(t * 1.8) * 2.5, y0 * 1.5);
  g.scale(1, -0.5);
  const rpts = ridgePoints(y0 + 6, H * 0.13, 4.2);
  g.beginPath();
  g.moveTo(-20, H);
  for (const [rx, ry] of rpts) g.lineTo(rx, ry);
  g.lineTo(W + 20, H);
  g.closePath();
  g.fillStyle = css(cur.far);
  g.fill();
  g.restore();
  /* Sóng phá vỡ bóng núi: vài dải ngang màu hồ lệch sin phủ lên */
  g.save();
  g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip();
  for (let i = 0; i < 6; i++) {
    const yy = y0 + 4 + i * (y1 - y0) / 6 + Math.sin(t * 2 + i * 1.7) * 1.5;
    g.fillStyle = css(mix(cur.mid, cur.top, 0.3), 0.22);
    g.fillRect(0, yy, W, 2.5);
  }
  g.restore();
  /* Bóng cây anh đào: cụm hồng mờ lật ngược, lắc theo sóng */
  const bx = W * 0.8;
  for (let i = 0; i < 7; i++) {
    const rx = bx + Math.sin(i * 2.4) * 52 + Math.sin(t * 2 + i) * 4;
    const ry = y0 + 8 + i * 7;
    g.beginPath();
    g.ellipse(rx, ry, 30 - i * 2.4, 3.4, 0, 0, 6.29);
    g.fillStyle = `rgba(247,143,184,${0.13 - i * 0.012})`;
    g.fill();
  }
  /* Bóng đoàn tàu lướt qua mặt hồ khi tàu chạy */
  if (train.active) {
    const s = Math.max(0.72, Math.min(1.15, Math.min(W, H) / 640));
    g.fillStyle = `rgba(30,24,50,${0.13 + cur.nightF * 0.05})`;
    for (let i = 0; i < 4; i++) {
      const cx0 = train.dir > 0 ? train.x - i * (60 * s + 5 * s) : train.x + i * (60 * s + 5 * s);
      const wob = Math.sin(t * 3 + i * 1.4) * 3;
      g.fillRect(cx0 + wob, y0 + 4, 60 * s, 5);
      if (cur.nightF > 0.3) {
        g.fillStyle = `rgba(255,219,140,${0.12 * cur.nightF})`;
        g.fillRect(cx0 + wob + 5, y0 + 10.5, 60 * s - 10, 2.4);
        g.fillStyle = `rgba(30,24,50,${0.13 + cur.nightF * 0.05})`;
      }
    }
  }
  /* Vệt sáng dọc của mặt trời/trăng: lát ngang lệch sin, càng sâu
     càng rộng. REFL_SLICE = 2px (bản cũ 4px) + biên độ sóng nhỏ
     hơn + một lớp glow mềm lót dưới → vệt liền mạch, hết ziczac */
  const REFL_SLICE = 2;
  g.save();
  g.globalCompositeOperation = "lighter";
  const depth = y1 - y0;
  g.globalAlpha = 0.1;
  const uw = 96 + depth * 0.12;
  g.drawImage(spriteGlow, sp.x - uw / 2, y0 - 6, uw, depth + 12);
  g.globalAlpha = 1;
  for (let yy = y0 + 3; yy < y1 - 2; yy += REFL_SLICE) {
    const p = (yy - y0) / depth;
    const wob = Math.sin(t * 1.7 + yy * 0.22) * (1.2 + p * 5.5);
    const ww = 7 + p * 66 * (0.82 + 0.18 * Math.sin(t * 2.3 + yy * 0.35));
    const a = (0.13 - p * 0.05) * (0.75 + 0.25 * Math.sin(t * 2.6 + yy * 0.5));
    g.beginPath();
    g.ellipse(sp.x + wob, yy, ww, 1.5, 0, 0, 6.29);
    g.fillStyle = css(cur.sun, Math.max(0.02, a));
    g.fill();
  }
  /* Sparkle: chấm sáng ngẫu nhiên lấp loáng trên mặt hồ */
  for (let i = 0; i < 26; i++) {
    const sx = (Math.sin(i * 127.1 + Math.floor(t * 2.4) * 311.7) * 43758.5) % 1;
    const px = Math.abs(sx) * W;
    const py = y0 + 4 + Math.abs((Math.sin(i * 269.5 + Math.floor(t * 2.4) * 97.3) * 28001.8) % 1) * (depth - 8);
    const tw = Math.sin(t * 3 + i * 2.7);
    if (tw < 0.55) continue;
    g.beginPath();
    g.ellipse(px, py, 3.6, 1, 0, 0, 6.29);
    g.fillStyle = `rgba(255,255,255,${0.34 * (tw - 0.55)})`;
    g.fill();
  }
  g.restore();
}
/* Thuyền nhỏ trôi chậm + vệt sóng + bóng phản chiếu */
function drawBoat(t, dt, y0, y1) {
  boat.fx += boat.dir * boat.speed * dt;
  if (boat.fx > 0.62) boat.dir = -1;
  if (boat.fx < 0.06) boat.dir = 1;
  const bx = boat.fx * W;
  const by = y0 + (y1 - y0) * 0.46 + Math.sin(t * 0.9) * 1.6;
  boat.wakeT -= dt;
  if (boat.wakeT < 0) { boat.wakeT = 0.8; addRipple(bx - boat.dir * 15, by + 3, 30, 0.3); }
  const dark = mix([52, 40, 44], [8, 8, 20], cur.nightF * 0.6);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = css(dark);
  ctx.fillRect(bx - 15, by + 5, 30, 3.4);
  ctx.restore();
  ctx.fillStyle = css(dark, 0.92);
  ctx.beginPath();
  ctx.moveTo(bx - 16, by); ctx.lineTo(bx + 16, by); ctx.lineTo(bx + 10, by + 5.5); ctx.lineTo(bx - 10, by + 5.5);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(bx - 5, by - 6.5, 10, 6.5);
  ctx.fillStyle = `rgba(255,219,140,${0.9 * cur.nightF})`;
  ctx.fillRect(bx - 2.6, by - 5, 5.2, 3.6);
  if (cur.nightF > 0.3) bloomDot(bx, by - 3, 30, true);
  ctx.strokeStyle = css(dark, 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(bx + 9, by - 6); ctx.lineTo(bx + 13, by - 1); ctx.stroke();
}
/* Cá nhảy: vệt gợn + thân cá cong theo parabol (day/dawn) */
function drawFish(t, dt, y0, y1) {
  fishTimer -= dt;
  if (fishTimer < 0) {
    fishTimer = 5 + Math.random() * 8;
    if (cur.nightF < 0.45 && !REDUCED) {
      const fx = W * (0.12 + Math.random() * 0.6), fy = y0 + (y1 - y0) * (0.3 + Math.random() * 0.5);
      fishJumps.push({ x: fx, y: fy, t0: t });
      addRipple(fx, fy, 42, 0.5);
    }
  }
  for (let i = fishJumps.length - 1; i >= 0; i--) {
    const f = fishJumps[i], p = (t - f.t0) / 0.75;
    if (p >= 1) { addRipple(f.x + 17, f.y, 36, 0.45); fishJumps.splice(i, 1); continue; }
    const jx = f.x + p * 34, jy = f.y - Math.sin(p * Math.PI) * 15;
    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(-0.7 + p * 1.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.4, 2.5, 0, 0, 6.29);
    ctx.fillStyle = `rgba(225,240,255,${0.85 * (1 - cur.nightF)})`;
    ctx.fill();
    ctx.restore();
  }
}

/* ---------- Đồi gần: cỏ 2 lớp màu + hoa li ti 2 màu ---------- */
const hillFlowers = [];
for (let i = 0; i < 130; i++) {
  hillFlowers.push({ fx: Math.random(), off: 3 + Math.random() * 30, c: i % 2, r: 1 + Math.random() * 1.3, p: Math.random() * 6.28 });
}

/* ============================================================
   CỎ VẼ LẠI (v5 — theo ảnh mẫu đã duyệt): búi cỏ nhiều LÁ CONG
   thay cho nét cỏ đơn cũ. Mỗi búi: 3–5 lá cong theo cung bậc
   hai, tông xanh dao động quanh màu đồi (búi tối/búi sáng xen
   kẽ), một số búi có hoa dại nhỏ ở đầu lá. Hai lớp độ sâu:
   búi sát đường đồi (lớp sau, tối) và búi trũng xuống tiền
   cảnh (lớp trước, sáng, lá dài hơn). Toàn bộ lay theo gió
   tự nhiên windNow — gió mạnh thì lá cúi rạp hơn.
   ============================================================ */
const grassTufts = [];
for (let i = 0; i < 132; i++) {
  grassTufts.push({
    fx: Math.random(),                 /* vị trí ngang theo tỉ lệ W */
    off: 2 + Math.random() * 46,       /* độ sâu dưới đường đồi (px) */
    tone: Math.random(),               /* tông riêng của búi 0..1 */
    blades: 3 + (i % 3),               /* 3–5 lá mỗi búi */
    h: 9 + Math.random() * 13,         /* chiều cao lá cơ sở */
    ph: Math.random() * 6.28,          /* pha lay riêng */
    flower: Math.random() < 0.15,      /* búi có hoa dại */
    fc: i % 3                          /* màu hoa: hồng / vàng / tím nhạt */
  });
}
function drawGrassTufts(t) {
  const wNow = windNow(t);
  const dayness = 1 - cur.nightF * 0.85;
  const stride = qLevel >= 2 ? 2 : 1;  /* bậc chất lượng thấp: vẽ cách búi */
  const FLOWER_COLS = ["255,178,216", "255,240,165", "206,188,255"];
  ctx.lineCap = "round";
  for (const pass of [0, 1]) {
    /* pass 0 = lớp sau (off nhỏ, tối, ngắn) · pass 1 = lớp trước */
    for (let gi = 0; gi < grassTufts.length; gi++) {
      if (stride > 1 && (gi + frameNo) % stride !== 0) continue;
      const g = grassTufts[gi];
      if ((g.off > 24) !== (pass === 1)) continue;
      const gx = g.fx * W, gy = hillY(gx) + g.off;
      if (gy > H + 8) continue;
      /* Tông búi: lớp sau chìm vào màu đồi, lớp trước bắt sáng */
      const base = pass === 0
        ? mix(cur.hill, [8, 40, 18], 0.42 - g.tone * 0.18)
        : mix(cur.hill, [235, 255, 205], 0.18 + g.tone * 0.34);
      ctx.strokeStyle = css(base, 0.92);
      ctx.lineWidth = pass === 0 ? 1.3 : 1.6;
      /* Độ cúi của lá: gió nền của búi + rung riêng theo pha */
      const lean = (wNow * 11 + Math.sin(t * 1.6 + g.ph) * 2.4) * (0.55 + g.tone * 0.5);
      const hMul = pass === 0 ? 0.8 : 1.15;
      ctx.beginPath();
      for (let b = 0; b < g.blades; b++) {
        const spread = (b - (g.blades - 1) / 2) * 2.6;
        const len = g.h * hMul * (0.75 + ((b * 37) % 10) / 22);
        const tipX = gx + spread + lean * (0.7 + b * 0.14);
        ctx.moveTo(gx + spread * 0.4, gy);
        ctx.quadraticCurveTo(gx + spread + lean * 0.4, gy - len * 0.62, tipX, gy - len);
      }
      ctx.stroke();
      /* Hoa dại: chấm 4 cánh nhỏ ở đầu một lá của búi (chỉ lớp trước) */
      if (g.flower && pass === 1) {
        const fx2 = gx + lean * 0.9, fy2 = gy - g.h * hMul * 0.95;
        ctx.fillStyle = `rgba(${FLOWER_COLS[g.fc]},${0.85 * dayness})`;
        for (let pt = 0; pt < 4; pt++) {
          ctx.beginPath();
          ctx.arc(fx2 + Math.cos(pt * 1.57 + 0.4) * 1.5, fy2 + Math.sin(pt * 1.57 + 0.4) * 1.5, 1.25, 0, 6.29);
          ctx.fill();
        }
        ctx.beginPath(); ctx.arc(fx2, fy2, 0.9, 0, 6.29);
        ctx.fillStyle = `rgba(255,250,220,${0.9 * dayness})`; ctx.fill();
      }
    }
  }
}
let hillPatchCache = { key: "", grad: null };
function drawHills(t) {
  ctx.beginPath();
  ctx.moveTo(-20, H + 20);
  for (let x = -20; x <= W + 20; x += 18) ctx.lineTo(x, hillY(x));
  ctx.lineTo(W + 20, H + 20);
  ctx.closePath();
  ctx.fillStyle = css(cur.hill);
  ctx.fill();
  /* Mảng sáng mềm trên sườn đồi trái: radial gradient alpha tan
     về 0 ở rìa — bản cũ là polygon tô phẳng có cạnh phải THẲNG
     ĐỨNG ở x = 0.55W, trông như mảng chữ nhật dán lên cỏ */
  const patchX = W * 0.27, patchY = hillY(W * 0.27) + H * 0.055, patchR = W * 0.34;
  const gk = gradKey();
  if (hillPatchCache.key !== gk) {
    const pCol = mix(cur.hill, [255, 255, 220], 0.12);
    const pg = ctx.createRadialGradient(patchX, patchY, 8, patchX, patchY, patchR);
    pg.addColorStop(0, css(pCol, 0.45));
    pg.addColorStop(1, css(pCol, 0));
    hillPatchCache = { key: gk, grad: pg };
  }
  ctx.save();
  ctx.translate(patchX, patchY); ctx.scale(1, 0.42); ctx.translate(-patchX, -patchY);
  ctx.fillStyle = hillPatchCache.grad;
  ctx.fillRect(patchX - patchR, patchY - patchR, patchR * 2, patchR * 2);
  ctx.restore();
  const dayness = 1 - cur.nightF * 0.85;
  /* Hoa li ti 2 màu rải trên đồi */
  for (const f of hillFlowers) {
    const fx = f.fx * W, fy = hillY(fx) + f.off;
    if (fy > H + 4) continue;
    ctx.beginPath();
    ctx.arc(fx, fy, f.r, 0, 6.29);
    ctx.fillStyle = f.c === 0 ? `rgba(255,215,236,${0.8 * dayness})` : `rgba(255,243,160,${0.8 * dayness})`;
    ctx.fill();
  }
  /* Cỏ búi nhiều lớp vẽ lại ở v5 (lá cong nhiều tông + hoa
     dại, lay theo gió tự nhiên) */
  drawGrassTufts(t);
}

/* ---------- Cây anh đào: thân có vân, tán blossom 3 lớp màu ---------- */
const blossomBlobs = [
  [0, -185, 56], [-62, -158, 42], [64, -152, 44], [-30, -196, 44], [38, -192, 46],
  [-95, -132, 30], [98, -126, 32], [0, -160, 50], [-52, -120, 30], [56, -118, 30],
  [-78, -176, 34], [82, -172, 36], [-14, -214, 36], [24, -132, 28]
];
/* ============================================================
   THÂN CÂY ANH ĐÀO VẼ LẠI (v5 — theo ảnh mẫu đã duyệt):
   hàm RIÊNG drawSakuraTrunk chỉ lo phần gỗ — thân + rễ + cành
   — để PO duyệt/sửa độc lập với tán hoa (drawSakuraCanopy).
   - Thân là KHỐI ĐẶC thuôn dần: gốc phình ~19s, ngọn ~6.5s,
     cong nhẹ chữ S như cây thật (bản cũ là nét stroke đều bề
     ngang nên trông như ống).
   - RỄ XOÈ: 5 rễ hình nêm cong bám đất toả hai bên gốc.
   - VÂN VỎ: nét cong tối/sáng chạy dọc thân + vạch ngang ngắn
     kiểu vỏ anh đào (lenticel) — vỏ sakura nứt ngang đặc trưng.
   - CÀNH: 3 cành chính từ ngọn thân + cành phụ bậc hai vươn
     tới đúng các chùm hoa trong blossomBlobs, đầu cành lệch
     cùng nhịp lắc của tán (sway) nên cành–hoa không rời nhau.
   ============================================================ */
function drawSakuraTrunk(t) {
  const bx = W * 0.8, by = hillY(bx) + 6;
  const s = Math.min(W, H) / 520;
  const sway = Math.sin(t * 0.7) * 2.5; /* cùng công thức lắc với tán */
  /* Bóng mềm dưới tán cây */
  const shGrad = ctx.createRadialGradient(bx, by + 4, 4, bx, by + 4, 120 * s);
  shGrad.addColorStop(0, "rgba(12,20,14,0.32)");
  shGrad.addColorStop(1, "rgba(12,20,14,0)");
  ctx.save();
  ctx.translate(bx, by + 4); ctx.scale(1, 0.24); ctx.translate(-bx, -(by + 4));
  ctx.fillStyle = shGrad;
  ctx.fillRect(bx - 130 * s, by - 110 * s, 260 * s, 220 * s);
  ctx.restore();

  const trunk = mix([74, 52, 54], [10, 8, 20], cur.nightF * 0.6);
  const topX = bx + 8 * s, topY = by - 118 * s;
  /* --- Rễ xoè bám đất: 5 nêm cong, dài ngắn xen kẽ --- */
  ctx.fillStyle = css(trunk);
  const roots = [
    [-30, 13], [-19, 9], [-7, 6.5], [9, 7.5], [21, 10], [32, 14]
  ];
  for (const [rx, rh] of roots) {
    ctx.beginPath();
    ctx.moveTo(bx + rx * s * 0.32, by - rh * s);
    ctx.quadraticCurveTo(bx + rx * s * 0.78, by - rh * s * 0.42, bx + rx * s, by + 2.5 * s);
    ctx.quadraticCurveTo(bx + rx * s * 0.45, by + 3.6 * s, bx + rx * s * 0.18, by + 1.5 * s);
    ctx.closePath(); ctx.fill();
  }
  /* --- Thân đặc thuôn dần (gốc phình, ngọn thon, cong chữ S) --- */
  const wBase = 19 * s, wTop = 6.5 * s;
  ctx.beginPath();
  ctx.moveTo(bx - wBase, by + 2.5 * s);
  ctx.quadraticCurveTo(bx - wBase * 0.74, by - 58 * s, topX - wTop, topY);
  ctx.lineTo(topX + wTop, topY);
  ctx.quadraticCurveTo(bx + wBase * 0.8, by - 56 * s, bx + wBase, by + 2.5 * s);
  ctx.quadraticCurveTo(bx, by + 7 * s, bx - wBase, by + 2.5 * s);
  ctx.closePath();
  ctx.fillStyle = css(trunk);
  ctx.fill();
  /* --- Vân vỏ: nét cong TỐI + SÁNG chạy dọc thân --- */
  ctx.lineCap = "round";
  ctx.strokeStyle = `rgba(30,18,24,${0.38 - cur.nightF * 0.15})`;
  ctx.lineWidth = 1.7 * s;
  ctx.beginPath(); ctx.moveTo(bx - 5 * s, by - 2); ctx.quadraticCurveTo(bx - 12 * s, by - 58 * s, topX - 2 * s, topY + 6 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 2 * s, by - 4); ctx.quadraticCurveTo(bx - 5 * s, by - 55 * s, topX + 3.5 * s, topY + 10 * s); ctx.stroke();
  ctx.strokeStyle = `rgba(214,178,168,${0.30 - cur.nightF * 0.12})`;
  ctx.lineWidth = 1.3 * s;
  ctx.beginPath(); ctx.moveTo(bx + 7 * s, by - 6); ctx.quadraticCurveTo(bx + 1 * s, by - 56 * s, topX + 5.5 * s, topY + 14 * s); ctx.stroke();
  /* Vạch ngang lenticel: vỏ anh đào nứt ngang thành vạch ngắn */
  ctx.strokeStyle = `rgba(38,22,28,${0.30 - cur.nightF * 0.12})`;
  ctx.lineWidth = 1.4 * s;
  for (let i = 0; i < 6; i++) {
    const ly = by - (16 + i * 16) * s;
    const lx = bx + Math.sin(i * 2.3) * 3.5 * s - 2 * s;
    const lw = (7 - i * 0.7) * s;
    ctx.beginPath(); ctx.moveTo(lx - lw / 2, ly); ctx.quadraticCurveTo(lx, ly - 1.2 * s, lx + lw / 2, ly); ctx.stroke();
  }
  /* --- Cành chính + cành phụ vươn tới các chùm hoa --- */
  ctx.strokeStyle = css(trunk);
  const limbs = [
    /* [điểm bắt đầu dx,dy · điểm control dx,dy · đầu cành dx,dy · bề ngang] */
    [6, -105, -42, -138, -78, -148, 8],
    [7, -112, 52, -140, 86, -138, 8],
    [8, -116, 16, -152, 8, -178, 6],
    [-78, -148, -70, -162, -62, -158, 3.6],
    [-78, -148, -84, -164, -78, -176, 3.4],
    [-78, -148, -90, -140, -95, -132, 3.2],
    [86, -138, 94, -146, 98, -126, 3.2],
    [86, -138, 84, -158, 82, -172, 3.4],
    [86, -138, 74, -146, 64, -152, 3.6],
    [8, -178, 2, -192, -14, -214, 3.4],
    [8, -178, 24, -186, 38, -192, 3.4],
    [8, -178, -12, -188, -30, -196, 3.2],
    [8, -178, 4, -172, 0, -185, 3.6]
  ];
  for (const [x0, y0, cx2, cy2, x1, y1, w] of limbs) {
    ctx.lineWidth = w * s;
    ctx.beginPath();
    ctx.moveTo(bx + x0 * s, by + y0 * s);
    ctx.quadraticCurveTo(bx + cx2 * s, by + cy2 * s, bx + x1 * s + sway, by + y1 * s);
    ctx.stroke();
  }
}

/* ---------- Tán hoa anh đào: hàm RIÊNG drawSakuraCanopy ----------
   Chỉ lo phần chùm hoa (sprite mềm 3 pha ngày/hoàng hôn/đêm);
   vị trí chùm bám theo đầu cành của drawSakuraTrunk. */
function drawSakuraCanopy(t) {
  const bx = W * 0.8, by = hillY(bx) + 6;
  const s = Math.min(W, H) / 520;
  /* Tán blossom: mỗi chùm là spriteBlossom radial mềm (3 tông
     hồng đã gộp sẵn trong sprite), crossfade ngày/đêm. Cách vẽ
     cũ (arc alpha phẳng + chấm highlight trắng cứng) khiến tán
     trông như bong bóng chồng và có đốm trắng lạ lúc sunset */
  const sway = Math.sin(t * 0.7) * 2.5;
  /* Pha 3 biến thể: ngày → hoàng hôn (tông ấm) → đêm */
  const wDay = (1 - cur.nightF * 0.85) * (1 - cur.sunsetF * 0.8);
  const wSun = cur.sunsetF * (1 - cur.nightF) * 0.95;
  blossomBlobs.forEach(([dx, dy, r], i) => {
    const sz = r * 2.9 * s;
    const px2 = bx + (dx + sway) * s, py2 = by + dy * s;
    if (cur.nightF < 0.98 && wDay > 0.01) {
      ctx.globalAlpha = wDay;
      ctx.drawImage(spriteBlossom.day[i % 2], px2 - sz / 2, py2 - sz / 2, sz, sz);
    }
    if (cur.nightF < 0.98 && wSun > 0.01) {
      ctx.globalAlpha = wSun;
      ctx.drawImage(spriteBlossom.sunset[i % 2], px2 - sz / 2, py2 - sz / 2, sz, sz);
    }
    if (cur.nightF > 0.02) {
      ctx.globalAlpha = Math.min(1, cur.nightF * 1.1);
      ctx.drawImage(spriteBlossom.night[i % 2], px2 - sz / 2, py2 - sz / 2, sz, sz);
    }
  });
  ctx.globalAlpha = 1;
}

/* Cây anh đào = thân/cành (drawSakuraTrunk) + tán (drawSakuraCanopy) */
function drawSakuraTree(t) {
  drawSakuraTrunk(t);
  drawSakuraCanopy(t);
}

/* ============================================================
   NHÂN VẬT (v5 — theo ảnh mẫu đã duyệt, PO chốt chuyển động):
   cô gái + mèo TỈ LỆ NHỎ ngồi trên đồi quay lưng ngắm cảnh,
   CÓ MÀU (hoodie xanh nhạt) — bỏ hẳn silhouette đen to bản cũ.
   Mỗi nhân vật một hàm riêng để PO duyệt độc lập:
   - drawGirl: người NGỒI IM, chuyển động duy nhất là tóc đuôi
     ngựa + vạt áo lay theo gió (hairFlutter từ windNow).
   - drawCat: mèo NGỒI IM, chuyển động duy nhất là đuôi vẫy
     (tailWag). Không giật tai, không sự kiện ngẫu nhiên nữa.
   ============================================================ */
function drawGirlAndCat(t) {
  const gx = W * 0.3, gy = hillY(gx) + 3;
  const s = Math.min(W, H) / 900; /* tỉ lệ nhỏ như ảnh mẫu */
  /* Bóng đổ mềm chung dưới hai nhân vật */
  const sp = sunPos();
  const shOff = (gx - sp.x) * 0.04;
  const shGrad = ctx.createRadialGradient(gx + shOff, gy + 4, 2, gx + shOff, gy + 4, 34 * s);
  shGrad.addColorStop(0, "rgba(10,16,12,0.34)");
  shGrad.addColorStop(1, "rgba(10,16,12,0)");
  ctx.save();
  ctx.translate(gx + shOff, gy + 4); ctx.scale(1, 0.22); ctx.translate(-(gx + shOff), -(gy + 4));
  ctx.fillStyle = shGrad;
  ctx.fillRect(gx + shOff - 40 * s, gy - 30 * s, 80 * s, 70 * s);
  ctx.restore();
  drawGirl(t, gx, gy, s);
  drawCat(t, gx + 25 * s, gy, s);
}

/* ---------- Cô gái: ngồi quay lưng, hoodie xanh nhạt, tóc đuôi ngựa ---------- */
function drawGirl(t, gx, gy, s) {
  const wNow = windNow(t);
  /* hairFlutter: độ lệch ngang của đuôi tóc = rung nhanh nhiều
     nhịp + gió nền đẩy về phía hồ (hướng -x, cùng hướng cánh
     hoa bay). CHỈ tóc và vạt áo dùng giá trị này — thân người,
     đầu và chân hoàn toàn đứng yên, không nhấp nhô. */
  const hairFlutter = (Math.sin(t * 2.2) * 1.7 + Math.sin(t * 3.9 + 1.2) * 0.9) * s * (0.35 + wNow * 0.9) - wNow * 8 * s;
  const hemFlutter = Math.sin(t * 2.6 + 0.8) * (0.8 + wNow * 2.6) * s - wNow * 3 * s;
  const hoodie = mix([168, 205, 234], [38, 52, 84], cur.nightF * 0.62);
  const hoodieDark = mix([126, 168, 205], [28, 40, 68], cur.nightF * 0.62);
  const pants = mix([94, 108, 138], [22, 26, 46], cur.nightF * 0.6);
  const skin = mix([242, 201, 168], [120, 92, 84], cur.nightF * 0.55);
  const hair = mix([74, 52, 40], [16, 12, 22], cur.nightF * 0.6);
  ctx.lineCap = "round";
  /* Chân ngồi xếp bằng (quần tối) + mũi giày sáng hai bên */
  ctx.fillStyle = css(pants);
  ctx.beginPath(); ctx.ellipse(gx, gy - 3 * s, 13 * s, 4.6 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = mix([240, 240, 246], [60, 60, 80], cur.nightF * 0.6);
  ctx.beginPath(); ctx.ellipse(gx - 12.5 * s, gy - 1.6 * s, 3.4 * s, 1.9 * s, -0.35, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(gx + 12.5 * s, gy - 1.6 * s, 3.4 * s, 1.9 * s, 0.35, 0, 6.29); ctx.fill();
  /* Thân hoodie: khối thuôn vai → eo; mép dưới phía gió lệch
     theo hemFlutter (vạt áo bay), phần còn lại bất động */
  ctx.fillStyle = css(hoodie);
  ctx.beginPath();
  ctx.moveTo(gx - 7.6 * s, gy - 27 * s);
  ctx.quadraticCurveTo(gx - 9.6 * s, gy - 14 * s, gx - 9 * s + hemFlutter * 0.4, gy - 3.5 * s);
  ctx.quadraticCurveTo(gx, gy - 1.2 * s + Math.abs(hemFlutter) * 0.3, gx + 9 * s + hemFlutter, gy - 3.5 * s);
  ctx.quadraticCurveTo(gx + 9.6 * s, gy - 14 * s, gx + 7.6 * s, gy - 27 * s);
  ctx.quadraticCurveTo(gx, gy - 30.5 * s, gx - 7.6 * s, gy - 27 * s);
  ctx.closePath(); ctx.fill();
  /* Tay áo buông xuống đùi + bàn tay nhỏ màu da */
  ctx.strokeStyle = css(hoodieDark);
  ctx.lineWidth = 4.6 * s;
  ctx.beginPath(); ctx.moveTo(gx - 7.8 * s, gy - 24 * s); ctx.quadraticCurveTo(gx - 11.4 * s, gy - 15 * s, gx - 10.2 * s, gy - 7 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx + 7.8 * s, gy - 24 * s); ctx.quadraticCurveTo(gx + 11.4 * s, gy - 15 * s, gx + 10.2 * s, gy - 7 * s); ctx.stroke();
  ctx.fillStyle = css(skin);
  ctx.beginPath(); ctx.arc(gx - 10 * s, gy - 6 * s, 1.9 * s, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(gx + 10 * s, gy - 6 * s, 1.9 * s, 0, 6.29); ctx.fill();
  /* Mũ hoodie gập sau cổ (nhìn từ lưng) */
  ctx.fillStyle = css(hoodieDark);
  ctx.beginPath(); ctx.ellipse(gx, gy - 27.5 * s, 5.6 * s, 3.4 * s, 0, 0, 6.29); ctx.fill();
  /* Đầu (tóc phủ gần hết vì nhìn từ sau) */
  ctx.fillStyle = css(hair);
  ctx.beginPath(); ctx.arc(gx, gy - 34.5 * s, 6.6 * s, 0, 6.29); ctx.fill();
  /* Tóc mái sau: mảng tóc ôm xuống vai, mép dưới lệch nhẹ theo gió */
  ctx.beginPath();
  ctx.moveTo(gx - 6.4 * s, gy - 33 * s);
  ctx.quadraticCurveTo(gx - 6.8 * s, gy - 24 * s, gx - 3.4 * s + hairFlutter * 0.25, gy - 21.5 * s);
  ctx.quadraticCurveTo(gx, gy - 23.5 * s, gx + 3.6 * s + hairFlutter * 0.3, gy - 21.8 * s);
  ctx.quadraticCurveTo(gx + 6.8 * s, gy - 25 * s, gx + 6.4 * s, gy - 33 * s);
  ctx.quadraticCurveTo(gx, gy - 29.5 * s, gx - 6.4 * s, gy - 33 * s);
  ctx.closePath(); ctx.fill();
  /* Đuôi ngựa: buộc cao bên phải đầu, chảy xuống lưng — đầu
     đuôi lệch theo hairFlutter (chuyển động chính của nhân vật) */
  ctx.strokeStyle = css(hair);
  ctx.lineWidth = 3.6 * s;
  ctx.beginPath();
  ctx.moveTo(gx + 3.4 * s, gy - 39.5 * s);
  ctx.quadraticCurveTo(gx + 8.6 * s + hairFlutter * 0.4, gy - 31 * s, gx + 10.6 * s + hairFlutter, gy - 19 * s);
  ctx.stroke();
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(gx + 3 * s, gy - 39 * s);
  ctx.quadraticCurveTo(gx + 6.4 * s + hairFlutter * 0.4, gy - 32 * s, gx + 7.8 * s + hairFlutter * 0.9, gy - 22 * s);
  ctx.stroke();
  /* Dây buộc tóc hồng nhỏ */
  ctx.fillStyle = mix([247, 143, 184], [150, 90, 120], cur.nightF * 0.5);
  ctx.beginPath(); ctx.arc(gx + 3.4 * s, gy - 39.3 * s, 1.7 * s, 0, 6.29); ctx.fill();
  /* rim-light: viền sáng MỀM một phía đầu + vai (giữ từ bản cũ,
     alpha thấp, nét liền) */
  const rimCol = mix([255, 206, 140], [198, 216, 255], cur.moonF);
  const rimA = 0.16 + 0.2 * (1 - Math.abs(cur.sunT - 0.5));
  ctx.strokeStyle = css(rimCol, rimA);
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath(); ctx.arc(gx, gy - 34.5 * s, 6.9 * s, -1.15, 0.9); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx + 7.9 * s, gy - 28 * s);
  ctx.quadraticCurveTo(gx + 9.9 * s, gy - 18 * s, gx + 9.2 * s + hemFlutter, gy - 5 * s);
  ctx.stroke();
}

/* ---------- Mèo: ngồi im bên cạnh cô gái, CHỈ đuôi vẫy ---------- */
function drawCat(t, cx, cy, s) {
  /* tailWag: độ vẫy đầu đuôi — nhịp thong thả, biên độ nhỉnh
     hơn khi gió mạnh (mèo phẩy đuôi theo gió). Thân, đầu, tai
     mèo hoàn toàn đứng yên. */
  const tailWag = Math.sin(t * 2.4) * (2.1 + windNow(t) * 1.6) * s;
  const fur = mix([86, 91, 104], [20, 22, 34], cur.nightF * 0.6);
  const furDark = mix([62, 66, 78], [14, 16, 26], cur.nightF * 0.6);
  ctx.lineCap = "round";
  /* Đuôi nằm trên cỏ, cong từ sau thân, đầu đuôi vẫy (vẽ trước thân) */
  ctx.strokeStyle = css(furDark);
  ctx.lineWidth = 2.3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 4.6 * s, cy - 1.6 * s);
  ctx.quadraticCurveTo(cx - 10.5 * s, cy + 0.4 * s, cx - 13.5 * s + tailWag, cy - 2.6 * s);
  ctx.stroke();
  /* Thân ngồi (khối trứng) + đùi sau */
  ctx.fillStyle = css(fur);
  ctx.beginPath(); ctx.ellipse(cx, cy - 5.4 * s, 5.6 * s, 5.4 * s, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx - 3.4 * s, cy - 2.6 * s, 4.1 * s, 3.2 * s, 0, 0, 6.29); ctx.fill();
  /* Chân trước nhỏ */
  ctx.fillRect(cx + 2.6 * s, cy - 4.6 * s, 1.7 * s, 4.4 * s);
  /* Đầu + tai (bất động) */
  ctx.beginPath(); ctx.arc(cx + 1.6 * s, cy - 12.6 * s, 4.3 * s, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 1.4 * s, cy - 15.4 * s); ctx.lineTo(cx - 0.6 * s, cy - 19.4 * s); ctx.lineTo(cx + 1.6 * s, cy - 16 * s);
  ctx.moveTo(cx + 3.2 * s, cy - 16.1 * s); ctx.lineTo(cx + 5.4 * s, cy - 19.2 * s); ctx.lineTo(cx + 6 * s, cy - 15.2 * s);
  ctx.closePath(); ctx.fill();
  /* rim-light mèo: một vệt cung liền mềm phía sáng */
  const rimCol = mix([255, 206, 140], [198, 216, 255], cur.moonF);
  const rimA = 0.13 + 0.18 * (1 - Math.abs(cur.sunT - 0.5));
  ctx.strokeStyle = css(rimCol, rimA);
  ctx.lineWidth = 1 * s;
  ctx.beginPath(); ctx.arc(cx + 1.6 * s, cy - 12.6 * s, 4.6 * s, -1.25, 0.85); ctx.stroke();
}

/* ---------- Khung anh đào tiền cảnh: cành xòe từ 2 góc trên ---------- */
const fgClustersL = [
  [0.02, 0.03, 30], [0.09, 0.015, 38], [0.17, 0.045, 30], [0.24, 0.09, 24], [0.05, 0.1, 24], [0.13, 0.1, 20], [0.2, 0.02, 22]
];
const fgClustersR = [
  [0.98, 0.025, 32], [0.9, 0.01, 40], [0.82, 0.04, 30], [0.75, 0.085, 24], [0.94, 0.1, 24], [0.86, 0.1, 20], [0.79, 0.015, 22]
];
function drawForeground(t) {
  const s = Math.min(W, H) / 520;
  const branchCol = mix([62, 42, 46], [10, 8, 20], cur.nightF * 0.55);
  /* Cành tiền cảnh: vẽ 2 lượt — lượt halo (nét to, alpha thấp)
     + lượt nét chính — cho cảm giác mờ ngoài tiêu cự mà KHÔNG
     cần bộ lọc mờ động trong vòng lặp chính (đắt). */
  ctx.save();
  ctx.strokeStyle = css(branchCol, 0.96);
  ctx.lineCap = "round";
  const branchPaths = [
    [13, -16, -8, 0.1, 0.015, 0.27, 0.1],
    [7, 0.08, 0.02, 0.14, 0.07, 0.19, 0.13],
    [13, 0, 0, 0.9, 0.01, 0.72, 0.095],
    [7, 0.92, 0.018, 0.85, 0.065, 0.8, 0.125]
  ];
  const strokeBranch = (b, widthMul, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = b[0] * s * widthMul;
    ctx.beginPath();
    if (b === branchPaths[0]) { ctx.moveTo(-16, -8); ctx.quadraticCurveTo(W * 0.1, H * 0.015, W * 0.27, H * 0.1); }
    else if (b === branchPaths[1]) { ctx.moveTo(W * 0.08, H * 0.02); ctx.quadraticCurveTo(W * 0.14, H * 0.07, W * 0.19, H * 0.13); }
    else if (b === branchPaths[2]) { ctx.moveTo(W + 16, -8); ctx.quadraticCurveTo(W * 0.9, H * 0.01, W * 0.72, H * 0.095); }
    else { ctx.moveTo(W * 0.92, H * 0.018); ctx.quadraticCurveTo(W * 0.85, H * 0.065, W * 0.8, H * 0.125); }
    ctx.stroke();
  };
  for (const b of branchPaths) strokeBranch(b, 1.7, 0.25);  /* halo mờ */
  for (const b of branchPaths) strokeBranch(b, 1, 0.96);    /* nét chính */
  ctx.globalAlpha = 1;
  ctx.restore();
  /* Chùm hoa tiền cảnh: dùng spriteBlossomBlur (đã làm mờ sẵn
     mức deep lúc prerender) — vòng lặp chỉ drawImage thuần. */
  ctx.save();
  const fgWDay = (1 - cur.nightF * 0.85) * (1 - cur.sunsetF * 0.8);
  const fgWSun = cur.sunsetF * (1 - cur.nightF) * 0.95;
  for (const clusters of [fgClustersL, fgClustersR]) {
    clusters.forEach(([fx, fy, r], i) => {
      const sz = r * 3.6 * s;
      if (cur.nightF < 0.98 && fgWDay > 0.01) {
        ctx.globalAlpha = fgWDay * 0.95;
        ctx.drawImage(spriteBlossomBlur.day.deep[i % 2], fx * W - sz / 2, fy * H - sz / 2, sz, sz);
      }
      if (cur.nightF < 0.98 && fgWSun > 0.01) {
        ctx.globalAlpha = fgWSun * 0.95;
        ctx.drawImage(spriteBlossomBlur.sunset.deep[i % 2], fx * W - sz / 2, fy * H - sz / 2, sz, sz);
      }
      if (cur.nightF > 0.02) {
        ctx.globalAlpha = Math.min(1, cur.nightF * 1.1) * 0.95;
        ctx.drawImage(spriteBlossomBlur.night.deep[i % 2], fx * W - sz / 2, fy * H - sz / 2, sz, sz);
      }
    });
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ---------- Hạt: hoa rơi/nổi, đom đóm sprite, chim đàn V, mưa ---------- */
function drawPetals(dt, t) {
  const petalCapNow = Math.max(6, Math.floor(PETAL_CAP * qDensity()));
  if (petals.length < petalCapNow && Math.random() < dt * 6 * qDensity()) {
    spawnPetalFromCanopy(); /* v5: hoa CHỈ rời từ tán cây */
  }
  const y0 = horizonY(), y1 = lakeBotY();
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.ph += dt * 2;
    if (p.state === "fall") {
      /* Gió tự nhiên thổi từ phía cây (phải) ra hồ (trái):
         cánh hoa bị đẩy về -x mạnh/yếu theo windNow qua windX */
      p.x += (p.vx - windX * 0.45 + Math.sin(p.ph) * 9) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      /* Hoa chạm mặt hồ → chuyển sang nổi trôi + gợn tí hon */
      if (p.y > y0 + 6 && p.y < y1 && Math.random() < 0.5) {
        p.state = "float";
        p.floatY = p.y;
        p.floatLife = 7;
        addRipple(p.x, p.y, 15, 0.3);
      }
    } else {
      p.floatLife -= dt;
      p.x += (3.2 + windX * 0.14 + Math.sin(p.ph) * 2) * dt;
      p.y = p.floatY + Math.sin(p.ph * 0.8) * 0.8;
      if (p.floatLife <= 0) { petals.splice(i, 1); continue; }
    }
    if (p.y > H + 16 || p.x < -24 || p.x > W + 24) { petals.splice(i, 1); continue; }
    const spr = spritePetals[p.layer];
    const sz = p.size * 3.1;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.state === "float") {
      ctx.scale(1, 0.45);
      ctx.globalAlpha = Math.min(1, p.floatLife / 2) * (0.85 - cur.nightF * 0.25);
    } else {
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph * 0.7)));
      ctx.globalAlpha = [0.55, 0.8, 1][p.layer] * (0.92 - cur.nightF * 0.28);
    }
    ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function drawFireflies(t) {
  if (cur.nightF < 0.25) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const ffN = Math.floor(fireflies.length * qDensity());
  for (let fi = 0; fi < ffN; fi++) {
    const f = fireflies[fi];
    const x = f.x * W + Math.sin(t * f.sp + f.ph) * 26;
    const y = f.y * H + Math.cos(t * f.sp * 0.8 + f.ph * 2) * 16;
    const blink = Math.pow(Math.max(0, Math.sin(t * 0.9 + f.ph * 3)), 3);
    if (blink < 0.05) continue;
    const sz = 20 * blink + 6;
    ctx.globalAlpha = blink * cur.nightF;
    ctx.drawImage(spriteGlowWarm, x - sz / 2, y - sz / 2, sz, sz);
    if (blink > 0.4) bloomDot(x, y, 26 * blink, true);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
function drawBirds(dt, t) {
  const dayness = 1 - cur.nightF;
  birdTimer -= dt;
  flockTimer -= dt;
  if (birdTimer < 0) {
    birdTimer = 8 + Math.random() * 7;
    if (dayness > 0.55 && !REDUCED) {
      const y = H * (0.14 + Math.random() * 0.14), sp = 26 + Math.random() * 14;
      for (let i = 0; i < 3; i++) birds.push({ x: -30 - i * 34, y: y + i * 13, sp, ph: i * 0.9, flock: 0 });
    }
  }
  if (flockTimer < 0) {
    flockTimer = 20 + Math.random() * 14;
    if ((cur.nightF < 0.45) && !REDUCED) {
      const y = H * (0.1 + Math.random() * 0.1), sp = 34 + Math.random() * 10;
      const offs = [[0, 0], [-26, 12], [26, 12], [-52, 25], [52, 25], [-78, 38], [78, 38]];
      offs.forEach(([ox, oy], i) => birds.push({ x: -40 + ox, y: y + oy, sp, ph: i * 0.7, flock: 1 }));
    }
  }
  ctx.strokeStyle = `rgba(38,34,60,${0.48 * dayness})`;
  ctx.lineWidth = 1.4;
  for (let i = birds.length - 1; i >= 0; i--) {
    const b = birds[i];
    b.x += b.sp * dt;
    if (b.x > W + 60) { birds.splice(i, 1); continue; }
    const flap = Math.sin(t * 7 + b.ph) * (b.flock ? 3 : 4);
    const wlen = b.flock ? 6 : 8;
    ctx.beginPath();
    ctx.moveTo(b.x - wlen, b.y + flap * 0.4);
    ctx.quadraticCurveTo(b.x - 3, b.y - 3 - flap, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 3 - flap, b.x + wlen, b.y + flap * 0.4);
    ctx.stroke();
  }
}
function drawRain(dt) {
  ctx.strokeStyle = "rgba(210,228,255,0.42)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of rainDrops) {
    d.y += d.sp * dt / H;
    d.x += 0.06 * dt;
    if (d.y > 1) { d.y = -0.03; d.x = Math.random(); }
    const x = d.x * W, y = d.y * H;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + d.l);
  }
  ctx.stroke();
}

/* ---------- Cập nhật trạng thái mỗi frame ---------- */
function update(dt, t) {
  const k = Math.min(1, dt * 1.4);
  for (const key of COLOR_KEYS) {
    mixInto(cur[key], cur[key], hexRgbInto(_tmpRgb, target[key]), k);
  }
  mixInto(cur.grade, cur.grade, target.grade, k);
  cur.gradeA += (target.gradeA - cur.gradeA) * k;
  cur.sunsetF += (target.sunsetF - cur.sunsetF) * k;
  cur.sunT += (target.sunT - cur.sunT) * k;
  cur.nightF += (target.nightF - cur.nightF) * k;
  cur.moonF += (target.moonF - cur.moonF) * k;

  /* V5 — trời đêm TỐI hơn cho Ngân Hà đậm: sau khi nội suy về
     màu đích, kéo riêng 3 kênh trời xuống thêm theo nightF ×
     milkyWayBoost.skyDarken (kênh xanh dương giữ lại nhiều
     hơn để đêm vẫn xanh sâu chứ không đen xám). Điểm cân bằng
     của vòng nội suy nằm dưới màu đích → đêm tối ổn định. */
  if (cur.nightF > 0.01) {
    const dk = cur.nightF * milkyWayBoost.skyDarken;
    for (const key of ["top", "mid", "bottom"]) {
      cur[key][0] = Math.round(cur[key][0] * (1 - dk * 0.55));
      cur[key][1] = Math.round(cur[key][1] * (1 - dk * 0.55));
      cur[key][2] = Math.round(cur[key][2] * (1 - dk * 0.32));
    }
  }

  const tx = (mouse.x / W - 0.5) * 2, ty = (mouse.y / H - 0.5) * 2;
  mouse.px += (tx - mouse.px) * Math.min(1, dt * 3);
  mouse.py += (ty - mouse.py) * Math.min(1, dt * 3);

  /* Gió tự nhiên: windX của frame này = windNow(t) quy ra px.
     Không còn tích luỹ từ chuột, không tắt dần về 0 nữa. */
  windX = windNow(t) * 150;

  /* Mây TỰ TRÔI: tốc độ nền của từng đám mây + gió đẩy thêm,
     gió càng mạnh mây trôi càng nhanh */
  for (const c of clouds) {
    c.x += (c.speed + windX * 0.12) * dt;
    if (c.x - 160 * c.s > W) c.x = -150 * c.s;
    if (c.x + 160 * c.s < 0) c.x = W + 150 * c.s;
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += 46 * dt;
    if (r.r > r.maxR) r.a -= dt * 0.5;
    else r.a -= dt * 0.1;
    if (r.a <= 0) ripples.splice(i, 1);
  }
  if (cur.nightF > 0.55 && !REDUCED && Math.random() < dt / 8 && shootingStars.length < 2) {
    spawnShooting(W * (0.25 + Math.random() * 0.6), H * (0.05 + Math.random() * 0.18));
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const s = shootingStars[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.8;
    if (s.life <= 0 || s.y > horizonY()) shootingStars.splice(i, 1);
  }
  /* Đoàn tàu: khoảng ~45 giây lại có một chuyến chạy qua */
  const ts = Math.max(0.72, Math.min(1.15, Math.min(W, H) / 640));
  const totalW = 60 * ts * 4 + 5 * ts * 3;
  if (!train.active && t > train.nextAt) {
    train.active = true;
    train.dir = Math.random() < 0.5 ? 1 : -1;
    train.x = train.dir > 0 ? -totalW : W;
  }
  if (train.active) {
    train.x += train.dir * train.speed * dt;
    const gone = train.dir > 0 ? (train.x - (totalW - 60 * ts) > W) : (train.x + totalW < 0);
    if (gone) { train.active = false; train.nextAt = t + 38 + Math.random() * 14; }
  }
}

/* ---------- Vẽ toàn cảnh theo thứ tự lớp ---------- */
function draw(t) {
  if (bloomThisFrame) {
    bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
    bloomCtx.globalCompositeOperation = "lighter";
  }
  drawSky(t);
  drawMountains(mouse.px, t);
  drawIsland(t, mouse.px, mouse.py);
  drawClouds(mouse.px, mouse.py);
  drawMilkyWayVeil();
  drawTown(t, lastDt);
  drawTrack();
  drawTrain(t);
  drawLake(t, lastDt);
  drawFog(t, lastDt);
  drawHills(t);
  drawSakuraTree(t);
  drawGirlAndCat(t);
  drawPetals(lastDt, t);
  drawFireflies(t);
  drawBirds(lastDt, t);
  if (rainOn) drawRain(lastDt);
  drawForeground(t);
  if (bloomThisFrame) compositeBloom();
  /* Grade màu toàn cảnh theo thời khắc — nước phim riêng từng buổi */
  ctx.fillStyle = css(cur.grade, cur.gradeA);
  ctx.fillRect(0, 0, W, H);
}

/* ---------- Vòng lặp chính ---------- */
let rafId = null, lastTs = 0, lastDt = 0.016;
function loop(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastDt = dt;
  lastTs = ts;
  frameNo++;
  bloomThisFrame = frameNo % QLEVELS[qLevel].bloomEvery === 0;
  trackFps(dt); /* đo FPS trượt ~2s → tự hạ/nâng bậc chất lượng */
  update(dt, ts / 1000);
  draw(ts / 1000);
  rafId = requestAnimationFrame(loop);
}
function startLoop() { if (rafId === null) { lastTs = 0; rafId = requestAnimationFrame(loop); } }
function stopLoop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
/* Tab ẩn: dừng hẳn rAF + TREO các lịch âm thanh trang trí của
   cảnh (hợp âm lofi, dế kêu). Âm thanh của MIXER do người dùng
   chủ động bật thì giữ nguyên — chỉ phần cảnh tạm nghỉ. */
let sceneTimersSuspended = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopLoop();
    if (chordTimer) { clearInterval(chordTimer); chordTimer = null; sceneTimersSuspended = true; }
    if (cricketTimer) { clearInterval(cricketTimer); cricketTimer = null; sceneTimersSuspended = true; }
  } else {
    startLoop();
    if (sceneTimersSuspended) {
      sceneTimersSuspended = false;
      if (musicOn && actx) {
        nextChordAt = actx.currentTime + 0.1;
        scheduleChords();
        chordTimer = setInterval(scheduleChords, 500);
      }
      if (ambienceOn && actx) cricketTimer = setInterval(cricketTick, 2600);
    }
  }
});
startLoop();

/* ============================================================
   TƯƠNG TÁC (v5): CHỈ còn thị sai nhẹ theo chuột (parallax
   núi/đảo qua mouse.px/py), click hồ (gợn sóng + nốt
   pentatonic) và click trời (sao băng).
   ĐÃ BỎ theo chốt v5: gió theo rê chuột (gió nay là gió tự
   nhiên windNow) và kéo thả mây (mây tự trôi theo gió).
   ============================================================ */
canvas.addEventListener("pointermove", (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
});
canvas.addEventListener("pointerdown", (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (e.clientY > horizonY() && e.clientY < lakeBotY()) {
    addRipple(e.clientX, e.clientY, 90, 0.75);
    playPentatonic();
    return;
  }
  if (e.clientY < horizonY() * 0.8) {
    shootingStars.push({ x: e.clientX, y: e.clientY, vx: (Math.random() < 0.5 ? -1 : 1) * 320, vy: 190, life: 1 });
  }
});

/* ============================================================
   ÂM THANH — Web Audio, mọi thứ tự sinh, chỉ chạy khi bật.
   ============================================================ */
let actx = null, masterGain = null, musicBus = null, delaySend = null;
let windGain = null, windFilter = null, rainGain = null, crackleSrc = null;
let musicOn = false, ambienceOn = false;
let chordTimer = null, nextChordAt = 0, chordIdx = 0, cricketTimer = null;

const CHORDS = [
  { name: "Cmaj7", freqs: [261.63, 329.63, 392.0, 493.88] },
  { name: "Am7",   freqs: [220.0, 261.63, 329.63, 392.0] },
  { name: "Fmaj7", freqs: [174.61, 220.0, 261.63, 329.63] },
  { name: "G6",    freqs: [196.0, 246.94, 293.66, 329.63] }
];
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0];

function makeNoiseBuffer(seconds) {
  const len = Math.floor(actx.sampleRate * seconds);
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
function ensureAudio() {
  if (actx) { if (actx.state === "suspended") actx.resume(); return; }
  actx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = actx.createGain();
  masterGain.gain.value = 0.9;
  masterGain.connect(actx.destination);

  const padFilter = actx.createBiquadFilter();
  padFilter.type = "lowpass"; padFilter.frequency.value = 900; padFilter.Q.value = 0.4;
  musicBus = actx.createGain(); musicBus.gain.value = 1;
  padFilter.connect(musicBus);
  musicBus.connect(masterGain);
  musicBus._padIn = padFilter;

  const delay = actx.createDelay(1.5);
  delay.delayTime.value = 0.42;
  const fb = actx.createGain(); fb.gain.value = 0.34;
  const wet = actx.createGain(); wet.gain.value = 0.25;
  musicBus.connect(delay);
  delay.connect(fb); fb.connect(delay);
  delay.connect(wet); wet.connect(masterGain);
  delaySend = delay;

  const windSrc = actx.createBufferSource();
  windSrc.buffer = makeNoiseBuffer(3); windSrc.loop = true;
  windFilter = actx.createBiquadFilter();
  windFilter.type = "bandpass"; windFilter.frequency.value = 480; windFilter.Q.value = 0.6;
  windGain = actx.createGain(); windGain.gain.value = 0;
  windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(masterGain);
  windSrc.start();
  const lfo = actx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = actx.createGain(); lfoGain.gain.value = 170;
  lfo.connect(lfoGain); lfoGain.connect(windFilter.frequency);
  lfo.start();

  const rainSrc = actx.createBufferSource();
  rainSrc.buffer = makeNoiseBuffer(2.5); rainSrc.loop = true;
  const rainFilter = actx.createBiquadFilter();
  rainFilter.type = "lowpass"; rainFilter.frequency.value = 1100;
  rainGain = actx.createGain(); rainGain.gain.value = 0;
  rainSrc.connect(rainFilter); rainFilter.connect(rainGain); rainGain.connect(masterGain);
  rainSrc.start();
}
function startCrackle() {
  if (crackleSrc || !actx) return;
  const len = Math.floor(actx.sampleRate * 2);
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * 0.012;
    if (Math.random() < 0.0006) { const amp = 0.12 + Math.random() * 0.2; for (let j = 0; j < 26 && i + j < len; j++) d[i + j] += (Math.random() * 2 - 1) * amp * (1 - j / 26); }
  }
  crackleSrc = actx.createBufferSource();
  crackleSrc.buffer = buf; crackleSrc.loop = true;
  const g = actx.createGain(); g.gain.value = 0.5;
  crackleSrc.connect(g); g.connect(musicBus);
  crackleSrc.start();
}
function stopCrackle() { if (crackleSrc) { try { crackleSrc.stop(); } catch (e) {} crackleSrc = null; } }

function playChord(freqs, when, dur) {
  const padIn = musicBus._padIn;
  for (const f of freqs) {
    const g = actx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(0.05, when + 1.3);
    g.gain.setValueAtTime(0.05, when + dur - 1.2);
    g.gain.linearRampToValueAtTime(0, when + dur + 0.6);
    g.connect(padIn);
    for (const det of [-6, 0, 6]) {
      const o = actx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(g);
      o.start(when);
      o.stop(when + dur + 0.8);
    }
  }
}
function scheduleChords() {
  if (!musicOn || !actx) return;
  const ahead = actx.currentTime + 0.3;
  while (nextChordAt < ahead) {
    playChord(CHORDS[chordIdx % CHORDS.length].freqs, Math.max(nextChordAt, actx.currentTime), 4);
    chordIdx++;
    nextChordAt += 4;
  }
}
function playPentatonic() {
  if (!musicOn || !actx) return;
  const f = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
  const t0 = actx.currentTime;
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.9);
  const o = actx.createOscillator(); o.type = "sine"; o.frequency.value = f;
  const o2 = actx.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2;
  const g2 = actx.createGain(); g2.gain.value = 0.25;
  o.connect(g); o2.connect(g2); g2.connect(g);
  g.connect(masterGain);
  if (delaySend) g.connect(delaySend);
  o.start(t0); o2.start(t0); o.stop(t0 + 2); o2.stop(t0 + 2);
}
function cricketTick() {
  if (!ambienceOn || !actx || cur.nightF < 0.6 || document.hidden) return;
  const t0 = actx.currentTime + 0.05;
  for (let i = 0; i < 3; i++) {
    const o = actx.createOscillator(); o.type = "sine"; o.frequency.value = 4200;
    const g = actx.createGain();
    const s = t0 + i * 0.09;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(0.008, s + 0.015);
    g.gain.linearRampToValueAtTime(0, s + 0.05);
    o.connect(g); g.connect(masterGain);
    o.start(s); o.stop(s + 0.07);
  }
}
function setSound(kind, on) {
  if (on) ensureAudio();
  if (!actx) return;
  const now = actx.currentTime;
  if (kind === "music") {
    musicOn = on;
    if (on) {
      chordIdx = 0;
      nextChordAt = now + 0.1;
      scheduleChords();
      chordTimer = setInterval(scheduleChords, 500);
      startCrackle();
    } else {
      clearInterval(chordTimer); chordTimer = null;
      stopCrackle();
    }
  } else if (kind === "ambience") {
    ambienceOn = on;
    windGain.gain.setTargetAtTime(on ? 0.045 : 0, now, 0.8);
    if (on) { cricketTick(); cricketTimer = setInterval(cricketTick, 2600); }
    else { clearInterval(cricketTimer); cricketTimer = null; }
  } else if (kind === "rain") {
    rainOn = on;
    rainGain.gain.setTargetAtTime(on ? 0.07 : 0, now, 0.6);
  }
}
document.querySelectorAll("[data-sound]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const on = !btn.classList.contains("on");
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", String(on));
    setSound(btn.dataset.sound, on);
  });
});

/* ============================================================
   UI: chọn thời khắc + câu chữ mơ màng + loader
   ============================================================ */
document.querySelectorAll("[data-time]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-time]").forEach((b) => b.classList.toggle("active", b === btn));
    timeMode = btn.dataset.time;
    refreshTarget();
    showPhaseQuote(); /* đổi quote NGAY theo thời khắc mới bấm */
  });
});

/* Câu chữ mơ màng theo TỪNG thời khắc — bấm Dawn là ra câu
   bình minh ngay, không còn cảnh bấm Dawn mà chữ vẫn là câu đêm */
const QUOTES_BY_PHASE = {
  dawn: [
    "the sky wakes up in pastels",
    "morning arrives on soft feet",
    "petals fall, and time forgets to hurry"
  ],
  day: [
    "the sky is dreaming with you",
    "stay soft, the world is quiet here",
    "clouds are oceans moving slowly"
  ],
  sunset: [
    "breathe in, the evening is kind",
    "the sky blushes, then forgives the day",
    "somewhere, a train crosses the stars"
  ],
  night: [
    "the moon keeps our little secrets",
    "fireflies carry tiny lanterns home",
    "the night is a soft kind of magic"
  ]
};
const quoteEl = document.getElementById("quoteEl");
let quoteIdx = 0;
function currentPhaseName() {
  return timeMode === "auto" ? phaseFromClock() : timeMode;
}
function setQuote(text, swapMs) {
  quoteEl.classList.add("fading");
  setTimeout(() => {
    quoteEl.textContent = text;
    quoteEl.classList.remove("fading");
  }, swapMs);
}
function showPhaseQuote() {
  const list = QUOTES_BY_PHASE[currentPhaseName()];
  quoteIdx = Math.floor(Math.random() * list.length);
  setQuote(list[quoteIdx], 450);
}
setInterval(() => {
  const list = QUOTES_BY_PHASE[currentPhaseName()];
  quoteIdx = (quoteIdx + 1) % list.length;
  setQuote(list[quoteIdx], 1400);
}, 14000);
/* Ngay khi tải: hiện câu đúng thời khắc hiện tại */
quoteEl.textContent = QUOTES_BY_PHASE[currentPhaseName()][0];

window.addEventListener("load", () => {
  setTimeout(() => document.getElementById("loader").classList.add("gone"), 1200);
});
setTimeout(() => document.getElementById("loader").classList.add("gone"), 2600);

/* ============================================================
   CẦU NỐI window.YUME — cho mixer của YUME Focus (js/mixer.js)
   điều khiển nhạc / mưa / thời khắc của cảnh qua đúng các hàm
   mà nút bấm cũ đang dùng, nên hai bên không bao giờ lệch nhau.
   ============================================================ */
let bridgeMusicLevel = 1;    /* mức nhạc mixer yêu cầu, áp dụng ngay khi engine sẵn sàng */
let bridgeRainLevel = null;  /* mức mưa mixer yêu cầu (null = dùng mặc định của setSound) */
function syncSoundBtn(kind, on) {
  const b = document.querySelector('[data-sound="' + kind + '"]');
  if (b) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
}
window.YUME = {
  /* Bật/tắt trời mưa trong cảnh + tiếng mưa (đúng nút Rain cũ) */
  setRain(on) {
    syncSoundBtn("rain", on);
    setSound("rain", on);
    if (on && bridgeRainLevel !== null) window.YUME.setRainLevel(bridgeRainLevel);
  },
  /* Chỉnh độ lớn tiếng mưa: v từ 0..1 → rainGain 0..0.14 */
  setRainLevel(v) {
    bridgeRainLevel = v;
    if (actx && rainGain) rainGain.gain.setTargetAtTime(v * 0.14, actx.currentTime, 0.25);
  },
  /* Bật/tắt nhạc lofi (đúng nút Music cũ) */
  toggleMusic(on) {
    syncSoundBtn("music", on);
    setSound("music", on);
    if (on) window.YUME.setMusicLevel(bridgeMusicLevel);
  },
  /* Chỉnh âm lượng nhạc: musicBus là gain riêng của engine nhạc */
  setMusicLevel(v) {
    bridgeMusicLevel = v;
    if (actx && musicBus) musicBus.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), actx.currentTime, 0.2);
  },
  /* Đổi thời khắc cảnh: dawn / day / sunset / night / auto (đúng pill cũ) */
  setPhase(name) {
    if (!SKY[name] && name !== "auto") return;
    timeMode = name;
    document.querySelectorAll("[data-time]").forEach((b) => b.classList.toggle("active", b.dataset.time === name));
    refreshTarget();
    showPhaseQuote();
  },
  /* Tắt/mở tiếng TOÀN BỘ âm thanh của cảnh (master của mixer dùng khi Pause) */
  setMuted(m) {
    if (actx && masterGain) masterGain.gain.setTargetAtTime(m ? 0 : 0.9, actx.currentTime, 0.15);
  },
  /* Đặt mức master của cảnh (slider master + sleep fade của mixer dùng) */
  setMasterLevel(v) {
    if (actx && masterGain) masterGain.gain.setTargetAtTime(Math.max(0, v), actx.currentTime, 0.2);
  },
  /* Mờ dần master của cảnh trong sec giây (sleep timer) */
  fadeMaster(sec) {
    if (actx && masterGain) {
      masterGain.gain.cancelScheduledValues(actx.currentTime);
      masterGain.gain.setValueAtTime(masterGain.gain.value, actx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0, actx.currentTime + sec);
    }
  },
  isMusicOn() { return musicOn; },
  isRainOn() { return rainOn; }
};
