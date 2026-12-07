"use strict";
/* ============================================================
   YUME ゆめ — thế giới anime chill.
   v6 HYBRID (PO chốt 2026-12-07): cảnh tĩnh dùng TRANH vẽ sẵn
   (plate riêng cho 4 thời khắc) làm nền để hình NÉT như tranh;
   hiệu ứng động vẽ code chồng lên plate: cánh hoa bay, sao
   nhấp nháy, đom đóm, mưa, gợn + lấp lánh mặt hồ, chim, sao
   băng. Nhân vật (cô gái + mèo) vẫn vẽ code riêng trên nền
   tranh để còn bay tóc / vẫy đuôi theo gió.
   Âm thanh lofi tự sinh bằng Web Audio.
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
  /* Canvas phản chiếu mặt hồ (v13) bám đúng kích thước + DPR của canvas chính */
  reflectCanvas.width = canvas.width;
  reflectCanvas.height = canvas.height;
  rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  plateLayout();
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
  resize(); /* đổi DPR → resize lại canvas + bloom + plate */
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
/* v18: sprite cánh hoa VẼ BẰNG CODE — cánh nhỏ mềm hồng nhạt như
   video mẫu; mỗi loại có mặt trước (hồng rõ) và mặt sau (nhạt gần
   trắng hồng). Vẽ ở độ phân giải gấp đôi rồi thu nhỏ cho mép mềm. */
function makeSoftPetal(w2, h2, front) {
  const cv = document.createElement("canvas");
  cv.width = w2 * 2; cv.height = h2 * 2;
  const c = cv.getContext("2d");
  c.scale(2, 2);
  const w = w2, h = h2, cx = w / 2;
  const grad = c.createLinearGradient(0, h, 0, 0);
  if (front) {
    grad.addColorStop(0, "#f282ab");
    grad.addColorStop(0.55, "#f9aec9");
    grad.addColorStop(1, "#ffe3ee");
  } else {
    grad.addColorStop(0, "#f6c3d4");
    grad.addColorStop(0.55, "#fadde8");
    grad.addColorStop(1, "#fff2f7");
  }
  c.fillStyle = grad;
  /* v19: đầu cánh TRÒN mềm (bỏ khía nhọn theo ý PO) — dáng giọt nước */
  c.beginPath();
  c.moveTo(cx, h * 0.97);
  c.bezierCurveTo(cx - w * 0.55, h * 0.78, cx - w * 0.52, h * 0.42, cx - w * 0.34, h * 0.18);
  c.bezierCurveTo(cx - w * 0.22, h * 0.01, cx + w * 0.22, h * 0.01, cx + w * 0.34, h * 0.18);
  c.bezierCurveTo(cx + w * 0.52, h * 0.42, cx + w * 0.55, h * 0.78, cx, h * 0.97);
  c.fill();
  /* nếp gấp giữa cánh: vệt tối mềm chạy dọc (mặt trước rõ hơn) */
  const fold = c.createLinearGradient(cx - w * 0.10, 0, cx + w * 0.10, 0);
  fold.addColorStop(0, "rgba(190,80,120,0)");
  fold.addColorStop(0.5, front ? "rgba(190,80,120,0.20)" : "rgba(190,80,120,0.10)");
  fold.addColorStop(1, "rgba(190,80,120,0)");
  c.fillStyle = fold;
  c.fillRect(cx - w * 0.10, h * 0.10, w * 0.20, h * 0.85);
  return cv;
}
const petalSpr = {
  p1: { front: makeSoftPetal(46, 56, true), back: makeSoftPetal(46, 56, false) },
  p2: { front: makeSoftPetal(38, 58, true), back: makeSoftPetal(38, 58, false) },
  p3: { front: makeSoftPetal(52, 50, true), back: makeSoftPetal(52, 50, false) }
};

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
/* Canvas riêng cho lớp phản chiếu mặt hồ (v13): vệt loang + gợn
   vẽ vào đây trước, bị cắt bằng alpha vùng Hồ rồi mới đưa lên
   canvas chính — kích thước/DPR đồng bộ trong resize() */
const reflectCanvas = document.createElement("canvas");
const rctx = reflectCanvas.getContext("2d");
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

/* ============================================================
   V6 HYBRID — NỀN TRANH (PLATE)
   ------------------------------------------------------------
   Cảnh tĩnh (trời / núi / hồ / cây / cỏ) dùng TRANH vẽ sẵn làm
   nền: mỗi thời khắc một plate 1920×1280 cùng bố cục, KHÔNG vẽ
   nhân vật trong tranh (nhân vật là lớp code riêng). Plate được
   vẽ bằng MỘT drawImage nguyên bản theo cover-fit — không qua
   canvas trung gian, không tiền scale — để giữ đúng độ NÉT của
   ảnh gốc; canvas backing theo DPR (cơ chế chất lượng thích
   ứng ở trên, trần 1.75) nên trên màn DPR cao tranh vẫn nét.
   Chuyển pha: crossfade 2 plate trong ~1.2s bằng plateFade.
   Chưa tải xong plate thì tạm dùng gradient trời theo bảng màu
   SKY (fallback) để không bao giờ hiện khung trắng.
   ============================================================ */
const PLATES = {
  dawn:   "assets/plates/plate-dawn.webp",
  day:    "assets/plates/plate-day.webp",
  sunset: "assets/plates/plate-sunset.webp",
  night:  "assets/plates/plate-night.webp"
};
const PLATE_W = 1920, PLATE_H = 1280;
const plateImgs = {};
/* Nạp theo yêu cầu (v9 — tối ưu tốc độ tải): KHÔNG nạp eager cả
   4 plate lúc khởi động nữa; chỉ nạp pha hiện tại, 3 pha còn lại
   nạp nền sau khi cảnh đã hiện — xem loadPhaseAssets /
   loadRemainingPhases ngay dưới khối TREES. */
function plateReady(name) {
  const img = plateImgs[name];
  return !!(img && img.complete && img.naturalWidth > 0);
}
/* Lớp CÂY RIÊNG (v8, Cách B — PO chốt 2026-12-07): ảnh RGBA tách
   từ chính plate tương ứng (tree-<pha>.webp, cùng thư mục plate,
   cùng kích thước 1920x1280, ngoài hình bóng cây là trong suốt).
   Nạp song song với PLATES để vẽ ĐÈ LÊN các hiệu ứng: sao, hoa,
   gợn, mưa... ở phía sau cây bị cây che đúng như thật. */
const TREES = {
  dawn:   "assets/plates/tree-dawn.webp",
  day:    "assets/plates/tree-day.webp",
  sunset: "assets/plates/tree-sunset.webp",
  night:  "assets/plates/tree-night.webp"
};
const treeImgs = {};
/* Lớp cây cũng nạp theo yêu cầu cùng pha với plate (v9). */
function treeReady(name) {
  const img = treeImgs[name];
  return !!(img && img.complete && img.naturalWidth > 0);
}
/* Nạp plate + lớp cây của MỘT pha theo yêu cầu (v9): gọi lặp lại
   an toàn — pha nào đã có ảnh rồi thì bỏ qua, không nạp lại. */
function loadPhaseAssets(name) {
  if (PLATES[name] && !plateImgs[name]) {
    const img = new Image();
    img.src = PLATES[name];
    plateImgs[name] = img;
  }
  if (TREES[name] && !treeImgs[name]) {
    const tImg = new Image();
    tImg.src = TREES[name];
    treeImgs[name] = tImg;
  }
}
/* Nạp nền các pha còn lại (đi qua loadPhaseAssets nên pha hiện
   tại đã nạp sẽ tự bỏ qua) — để khi đổi pha về sau vẫn mượt. */
function loadRemainingPhases() {
  for (const name of Object.keys(PLATES)) loadPhaseAssets(name);
}
/* Khởi động: chỉ nạp pha hiện tại để cảnh đầu hiện nhanh nhất
   có thể; 3 pha còn lại hoãn tới lúc trình duyệt rảnh (timeout
   dự phòng 2500ms), trình duyệt không có requestIdleCallback
   thì dùng setTimeout 1800ms. Trong lúc chờ, pha chưa nạp vẫn
   có fallback gradient + crossfade lo (drawPlate/drawTreeLayer
   đã kiểm tra plateReady/treeReady). */
loadPhaseAssets(currentPhaseName());
if (typeof requestIdleCallback === "function") {
  requestIdleCallback(loadRemainingPhases, { timeout: 2500 });
} else {
  setTimeout(loadRemainingPhases, 1800);
}

/* ============================================================
   MẶT NẠ VÙNG (v10 — PO vẽ tay trên tranh dawn, thay mọi vùng
   ước lượng hình học cũ): mask-dawn.png 960×640, mỗi pixel là
   một NHÃN vùng dạng grayscale. Nạp như plate thường, vẽ vào
   canvas ẩn một lần, đọc getImageData → mảng nhãn maskLabels.
   regionAt(fx, fy) là cổng vùng duy nhất của mọi hiệu ứng;
   mặt nạ chưa nạp xong thì trả -1 → hiệu ứng tạm không sinh
   gợn/sao mới (hành vi an toàn).
   ============================================================ */
const ASSET_V = 19;
const RG_SKY = 0, RG_FLOWER = 1, RG_TREE = 2, RG_MOUNTAIN = 3, RG_LAKE = 4, RG_GRASS = 5, RG_CHAR = 6;
const MASK_W = 960, MASK_H = 640;
let maskLabels = null;
const flowerPts = [];
/* v13: canvas alpha của riêng vùng Hồ, dựng từ mảng nhãn mặt nạ.
   Lớp phản chiếu (vệt loang + gợn) bị cắt bằng alpha này ở mức
   điểm ảnh (destination-in) — như lớp cây che hiệu ứng, nên nét
   vệt dày/quầng sáng không còn đường nào lem qua bờ cong như khi
   chỉ lấy mẫu điểm. Mép blur 2px: cắt êm + hơi thu vào trong
   mặt nước, vệt không bao giờ chạm bờ/cỏ. */
let lakeClipCanvas = null;
function buildLakeClip() {
  if (!maskLabels) { lakeClipCanvas = null; return; }
  const raw = document.createElement("canvas");
  raw.width = MASK_W; raw.height = MASK_H;
  const rawCtx = raw.getContext("2d");
  const img = rawCtx.createImageData(MASK_W, MASK_H);
  for (let i = 0; i < maskLabels.length; i++) {
    if (maskLabels[i] === RG_LAKE) img.data[i * 4 + 3] = 255;
  }
  rawCtx.putImageData(img, 0, 0);
  const soft = document.createElement("canvas");
  soft.width = MASK_W; soft.height = MASK_H;
  const softCtx = soft.getContext("2d");
  softCtx.filter = "blur(2px)";
  softCtx.drawImage(raw, 0, 0);
  softCtx.filter = "none";
  lakeClipCanvas = soft;
}
const maskImg = new Image();
maskImg.onload = function () {
  const mc = document.createElement("canvas");
  mc.width = MASK_W; mc.height = MASK_H;
  const mctx = mc.getContext("2d", { willReadFrequently: true });
  mctx.drawImage(maskImg, 0, 0, MASK_W, MASK_H);
  const data = mctx.getImageData(0, 0, MASK_W, MASK_H).data;
  maskLabels = new Uint8Array(MASK_W * MASK_H);
  for (let i = 0; i < maskLabels.length; i++) maskLabels[i] = data[i * 4];
  buildFlowerPts();
  buildLakeClip();
  initStars();
};
maskImg.src = "assets/plates/mask-dawn.png?v=" + ASSET_V;
/* Nhãn vùng tại toạ độ tỉ lệ tranh (0..1); -1 khi chưa có mặt nạ */
function regionAt(fx, fy) {
  if (!maskLabels) return -1;
  const x = Math.max(0, Math.min(MASK_W - 1, Math.round(fx * (MASK_W - 1))));
  const y = Math.max(0, Math.min(MASK_H - 1, Math.round(fy * (MASK_H - 1))));
  return maskLabels[y * MASK_W + x];
}
/* Quét mảng nhãn, lấy mẫu ~600 điểm thuộc vùng Hoa làm điểm
   xuất phát cho cánh hoa rơi (spawnPetal dùng flowerPts) */
function buildFlowerPts() {
  flowerPts.length = 0;
  if (!maskLabels) return;
  const all = [];
  for (let y = 0; y < MASK_H; y++) {
    for (let x = 0; x < MASK_W; x++) {
      if (maskLabels[y * MASK_W + x] === RG_FLOWER) all.push({ fx: x / (MASK_W - 1), fy: y / (MASK_H - 1) });
    }
  }
  const step = Math.max(1, Math.floor(all.length / 600));
  for (let i = 0; i < all.length; i += step) flowerPts.push(all[i]);
}
/* Neo dọc cover-fit: PLATE_ANCHOR_Y = phần thừa dọc bị cắt ở
   PHÍA TRÊN. Plate tỉ lệ 3:2 đưa lên khung 16:9 bị cắt tổng
   ~15.6% chiều cao: chọn 0.35 → cắt ~5.5% ở đỉnh (chỉ chạm nhẹ
   chóp tán hoa, khối hoa vẫn nguyên) và ~10% ở đáy (cỏ tiền
   cảnh) → GỐC CÂY + RỄ (kết thúc ở ~0.87 chiều cao tranh) và
   mặt hồ (0.55–0.76) luôn nằm trọn trong khung. */
const PLATE_ANCHOR_Y = 0.35;
let plateScale = 1, plateDX = 0, plateDY = 0;
function plateLayout() {
  if (!W || !H) return;
  plateScale = Math.max(W / PLATE_W, H / PLATE_H);
  plateDX = (W - PLATE_W * plateScale) / 2;
  plateDY = -(PLATE_H * plateScale - H) * PLATE_ANCHOR_Y;
}
/* Quy đổi toạ độ theo tỉ lệ tranh (0..1) → toạ độ canvas.
   MỌI hiệu ứng chồng (hoa, nhân vật, sao, gợn hồ...) đều neo
   theo hệ này nên luôn khớp vị trí trong tranh ở mọi tỉ lệ
   khung hình, thay vì đoán theo % màn hình. */
function plateX(fx) { return plateDX + fx * PLATE_W * plateScale; }
function plateY(fy) { return plateDY + fy * PLATE_H * plateScale; }
/* Hàm NGƯỢC của plateX/plateY: điểm canvas (px) → toạ độ tỉ lệ
   tranh (0..1). Cần vì plate được cover-fit (PLATE_ANCHOR_Y) nên
   tỉ lệ canvas KHÁC tỉ lệ plate ở trục y — không được lấy thẳng
   y/H làm fy. Mọi kiểm tra vùng (regionAt...) đều đi qua đây. */
function plateFX(px) { return (px - plateDX) / (PLATE_W * plateScale); }
function plateFY(py) { return (py - plateDY) / (PLATE_H * plateScale); }

/* Trạng thái crossfade giữa 2 plate khi đổi thời khắc */
let platePhase = currentPhaseName();
let platePrev = null;
let plateFade = 1;
const PLATE_FADE_SEC = 1.2;

let plateGradCache = { key: "", grad: null };
function drawPlateFallback() {
  const gk = gradKey();
  if (plateGradCache.key !== gk) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, css(cur.top));
    g.addColorStop(0.55, css(cur.mid));
    g.addColorStop(1, css(cur.bottom));
    plateGradCache = { key: gk, grad: g };
  }
  ctx.fillStyle = plateGradCache.grad;
  ctx.fillRect(0, 0, W, H);
}
function drawPlateCover(img) {
  /* Một drawImage duy nhất từ ảnh gốc — không scale trung gian */
  ctx.drawImage(img, plateDX, plateDY, PLATE_W * plateScale, PLATE_H * plateScale);
}
function drawPlate(t) {
  if (!plateReady(platePhase)) { drawPlateFallback(); return; }
  if (plateFade < 1 && platePrev && plateReady(platePrev)) {
    drawPlateCover(plateImgs[platePrev]);
    const e = plateFade * plateFade * (3 - 2 * plateFade); /* smoothstep */
    ctx.save();
    ctx.globalAlpha = e;
    drawPlateCover(plateImgs[platePhase]);
    ctx.restore();
  } else {
    drawPlateCover(plateImgs[platePhase]);
  }
}
/* Vẽ LỚP CÂY đè lên các hiệu ứng (v8): cùng phép cover-fit như
   drawPlateCover nên khớp từng pixel với cây đã vẽ trong plate.
   Khi đang chuyển pha, cây pha trước vẽ với alpha (1-e) và cây
   pha hiện tại với alpha e — dùng ĐÚNG e smoothstep của
   drawPlate (plateFade nội suy) để cây và nền chuyển pha khớp
   nhau tuyệt đối. Ảnh cây của pha nào chưa nạp xong/thiếu thì
   bỏ qua pha đó, không lỗi, không vỡ cảnh. */
function drawTreeLayer() {
  if (plateFade < 1 && platePrev) {
    const e = plateFade * plateFade * (3 - 2 * plateFade); /* smoothstep — giống drawPlate */
    if (treeReady(platePrev)) {
      ctx.save();
      ctx.globalAlpha = 1 - e;
      drawPlateCover(treeImgs[platePrev]);
      ctx.restore();
    }
    if (treeReady(platePhase)) {
      ctx.save();
      ctx.globalAlpha = e;
      drawPlateCover(treeImgs[platePhase]);
      ctx.restore();
    }
  } else if (treeReady(platePhase)) {
    drawPlateCover(treeImgs[platePhase]);
  }
}

/* ---------- Hình học cảnh theo PLATE ----------
   Vùng hồ trong tranh: fy 0.55 (mặt nước bắt đầu dưới dãy núi
   xa) → 0.76 (bờ cỏ gần). horizonY/lakeBotY nay quy từ toạ độ
   tranh qua plateY() nên click hồ, gợn sóng... luôn khớp mặt
   nước thật trong tranh. LAKE_FY0/LAKE_FY1 chỉ còn cho chân
   trời/vệt sáng — vùng chính xác của mọi hiệu ứng từ v10 lấy
   theo MẶT NẠ PO vẽ (regionAt ở khối trên). */
const LAKE_FY0 = 0.55, LAKE_FY1 = 0.76;
const horizonY = () => plateY(LAKE_FY0);
const lakeBotY = () => plateY(LAKE_FY1);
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
/* Polyfill roundRect cho trình duyệt cũ */
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); return this; };
}

/* ---------- Cánh hoa anh đào: 3 lớp độ sâu ----------
   Hoa sinh ra từ vùng HOA của mặt nạ PO vẽ (flowerPts — xem
   khối mặt nạ v10); hoa bay theo gió tự nhiên windNow. Hoa
   KHÔNG đáp/nổi ở đâu cả — chạm vùng Hồ/Cỏ của mặt nạ thì
   chuyển trạng thái "fade" và tan dần rồi biến mất. */
const MAX_PETALS = 150;
const PETAL_CAP = REDUCED ? 30 : MAX_PETALS;
const petals = [];
function spawnPetalFromCanopy() {
  const layer = Math.random() < 0.34 ? 0 : (Math.random() < 0.55 ? 1 : 2);
  let x, y;
  if (flowerPts.length) {
    /* v10: điểm rời = điểm ngẫu nhiên trong vùng Hoa của mặt nạ */
    const pt = flowerPts[Math.floor(Math.random() * flowerPts.length)];
    x = plateX(pt.fx);
    y = plateY(pt.fy);
  } else {
    /* Mặt nạ chưa nạp xong: tạm dùng elip tán cũ của tranh —
       tâm (0.76, 0.15), bán kính (0.24, 0.15) theo tỉ lệ tranh */
    const ang = Math.random() * 6.28, rad = Math.sqrt(Math.random());
    x = plateX(0.76 + Math.cos(ang) * rad * 0.24);
    y = plateY(0.15 + Math.sin(ang) * rad * 0.15);
  }
  const kind = ["p1", "p2", "p3"][Math.floor(Math.random() * 3)];
  petals.push({
    x, y, kind,
    vx: -6 + Math.random() * 10, vy: (10 + Math.random() * 14) * (0.55 + layer * 0.4),
    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.5,
    size: [4.5, 7, 10.5][layer] * (0.8 + Math.random() * 0.45),
    layer, ph: Math.random() * 6.28,
    state: "fall", fade: 1
  });
}
/* Rải sẵn 70 cánh đang bay giữa cảnh lúc tải trang (vẫn là hoa
   đã rời từ tán cây trước đó, một phần đã bị gió thổi về phía
   hồ) để cảnh không trống hoa lúc đầu */
for (let i = 0; i < 70; i++) {
  spawnPetalFromCanopy();
  petals[i].y = Math.random() * H;
  petals[i].x -= Math.random() * W * 0.35;
}

const MAX_FIREFLIES = 60;
const fireflies = [];
for (let i = 0; i < MAX_FIREFLIES; i++) {
  /* Đom đóm bay tự do khắp cảnh — PO chốt KHÔNG giới hạn vùng */
  fireflies.push({ x: Math.random(), y: 0.55 + Math.random() * 0.4, ph: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.7 });
}

/* ---------- Sao băng (shooting star) ---------- */
const shootingStars = [];
function spawnShooting(x, y, vx, vy) {
  /* vx/vy truyền vào khi nơi gọi đã kiểm tra quỹ đạo theo mặt
     nạ (update); không truyền thì tự bốc ngẫu nhiên như cũ */
  if (vx === undefined) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    vx = dir * (260 + Math.random() * 160);
    vy = 150 + Math.random() * 90;
  }
  shootingStars.push({ x, y, vx, vy, life: 1 });
}

/* ---------- Gợn sóng trên hồ ---------- */
const ripples = [];
function addRipple(x, y, maxR, a) {
  /* v10: MỌI gợn đều qua cổng MẶT NẠ — điểm nhận vào là toạ độ
     canvas (px), quy ngược về tỉ lệ tranh bằng plateFX/plateFY
     rồi kiểm tra nhãn; không thuộc vùng Hồ thì không sinh gợn. */
  if (regionAt(plateFX(x), plateFY(y)) !== RG_LAKE) return;
  ripples.push({ x, y, r: 4, maxR: maxR || 90, a: a || 0.75 });
}
/* Mưa đang bật: giọt đáp mặt hồ → gợn nhỏ. Lấy mẫu điểm ngẫu
   nhiên trong khung tranh, chỉ nhận điểm thuộc vùng Hồ của
   mặt nạ (thử tối đa 12 lần cho mỗi nhịp sinh gợn). */
function spawnRipples(dt) {
  if (!rainOn || Math.random() >= dt * 26) return;
  /* v12: mỗi nhịp sinh 2 gợn ở 2 điểm hồ độc lập, cỡ nhỏ như đom đóm */
  for (let gon = 0; gon < 2; gon++) {
    for (let thu = 0; thu < 12; thu++) {
      const fx = Math.random(), fy = 0.35 + Math.random() * 0.55;
      if (regionAt(fx, fy) === RG_LAKE) {
        addRipple(plateX(fx), plateY(fy), 7 + Math.random() * 5, 0.32);
        break;
      }
    }
  }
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

/* ============================================================
   SAO NHẤP NHÁY (starTwinkle) — lớp sao CODE chồng lên trời
   của plate ở Night: plate đã có sẵn sao + dải ngân hà vẽ
   tĩnh; lớp này chỉ thêm nhịp nhấp nháy cho cảnh đêm có sức
   sống. 40% số sao bám dọc dải ngân hà TRONG TRANH (trục từ
   (0.30, 0) xuống lõi sáng (0.50, 0.44) — hàm milkyWayBandY),
   còn lại rải đều vùng trời thoáng phía trái (tránh tán cây
   phải-trên của plate).
   ============================================================ */
function milkyWayBandY(fx) { return (fx - 0.30) * 2.2; }
const twinkleStars = [];
function initStars() {
  twinkleStars.length = 0;
  for (let i = 0; i < 190; i++) {
    let fx = 0, fy = 0, ok = false;
    /* v10: sao CHỈ nằm trong vùng Trời của MẶT NẠ — thử tối đa
       12 ứng viên cho mỗi sao (40% bám dải ngân hà trong tranh,
       còn lại rải vùng trời thoáng); ứng viên không phải RG_SKY
       thì bốc lại, hết lượt thì bỏ qua sao đó. */
    for (let thu = 0; thu < 12 && !ok; thu++) {
      if (i % 5 < 2) {
        fx = 0.26 + Math.random() * 0.30;
        fy = milkyWayBandY(fx) + (Math.random() + Math.random() - 1) * 0.05;
      } else {
        fx = Math.random() * 0.85;
        fy = Math.random() * 0.5;
      }
      ok = regionAt(fx, fy) === RG_SKY;
    }
    if (!ok) continue;
    twinkleStars.push({
      fx, fy: Math.max(0.005, fy),
      r: 0.6 + Math.random() * 1.1, p: Math.random() * 6.28,
      sp: 0.8 + Math.random() * 1.6, bright: i % 23 === 0
    });
  }
}
/* Gọi ngay lúc tải: mặt nạ chưa xong thì chưa có sao nào (an
   toàn); maskImg.onload gọi lại initStars khi đã có nhãn. */
initStars();
function starTwinkle(t) {
  if (cur.nightF < 0.04) return;
  const stride = qLevel >= 2 ? 2 : 1;
  for (let i = 0; i < twinkleStars.length; i++) {
    if (stride > 1 && (i + frameNo) % stride !== 0) continue;
    const s = twinkleStars[i];
    const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.p);
    const a = cur.nightF * (0.12 + 0.88 * tw * tw);
    if (a < 0.03) continue;
    const x = plateX(s.fx), y = plateY(s.fy);
    if (s.bright) {
      const sz = 9 + tw * 6;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.drawImage(spriteStar, x - sz, y - sz, sz * 2, sz * 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, 6.29);
      ctx.fillStyle = `rgba(240,246,255,${a})`;
      ctx.fill();
    }
  }
}

/* ---------- Mặt trăng đêm (v10, vẽ bằng code) ----------
   Đĩa trăng + quầng sáng mềm tại (0.14, 0.13) theo tỉ lệ
   tranh — điểm này nằm trong vùng Trời của mặt nạ. Chỉ hiện
   theo nightF (moon hiện dần khi trời tối hẳn như sao). */
function drawMoon(t) {
  if (cur.nightF < 0.04) return;
  const mx = plateX(0.14), my = plateY(0.13);
  const mr = Math.min(W, H) * 0.035;
  ctx.save();
  ctx.globalAlpha = cur.nightF;
  /* Quầng sáng (halo) quanh trăng */
  const halo = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4.2);
  halo.addColorStop(0, "rgba(216,230,255,0.34)");
  halo.addColorStop(1, "rgba(216,230,255,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(mx - mr * 4.2, my - mr * 4.2, mr * 8.4, mr * 8.4);
  /* Đĩa trăng sáng mềm */
  const disc = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.2, mx, my, mr);
  disc.addColorStop(0, "rgba(250,252,255,0.98)");
  disc.addColorStop(0.85, "rgba(232,240,255,0.95)");
  disc.addColorStop(1, "rgba(210,224,250,0.9)");
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, 6.29);
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.restore();
}

/* ---------- Sao băng (vẽ riêng; spawn ở update + click trời) ---------- */
function drawShootingStars() {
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

/* ============================================================
   GỢN + LOANG SÁNG MẶT HỒ (drawLakeReflect) — lớp code chồng
   lên mặt nước của plate:
   - Loang gương mềm (kiểu B, PO chốt 2026-12-07): các vệt sáng
     ngang DÀI, mềm, nhấp nháy chậm quanh cột sáng của mặt trời /
     mặt trăng (vị trí theo sunPos), cột loe dần khi xuống sâu —
     như ánh sáng in hẳn xuống mặt nước. Mỗi vệt phai trong suốt
     ở 2 đầu (gradient), vẽ 2 lớp quầng + lõi cho mềm.
   - Cổng MẶT NẠ: chỉ vẽ vệt khi cả 5 điểm dọc vệt đều nằm trong
     vùng Hồ (RG_LAKE) của mặt nạ PO vẽ — vệt không bao giờ loang
     lên cỏ/bờ như bản cũ rải theo dải chữ nhật. Mặt nạ chưa nạp
     (regionAt = -1) thì không vẽ vệt nào.
   - Ripples: gợn elip của click hồ / hoa đáp nước / mưa rơi
     (trạng thái cập nhật ở update()).
   - CHE ĐIỂM ẢNH (v13): cổng lấy mẫu điểm vẫn lọt khe — nét vệt
     dày + quầng sáng tràn qua bờ cong giữa các điểm mẫu. Nay cả
     lớp (vệt + gợn) vẽ lên reflectCanvas riêng rồi bị cắt bằng
     alpha vùng Hồ (destination-in, cùng phép cover-fit với plate
     nên khớp từng pixel) trước khi đưa lên canvas chính — cơ chế
     che như lớp cây che hiệu ứng. Mặt nạ chưa nạp → bỏ qua cả lớp.
   ============================================================ */
const lakeGlints = [];
for (let i = 0; i < 30; i++) {
  lakeGlints.push({
    off: Math.random() - 0.5, fy: 0.565 + Math.random() * 0.18,
    w: 40 + Math.random() * 130, p: Math.random() * 6.28, sp: 0.3 + Math.random() * 0.5
  });
}
function drawLakeReflect(t) {
  /* v13: mặt nạ chưa nạp (chưa có alpha vùng Hồ để cắt) → bỏ qua
     cả lớp phản chiếu ở frame này, an toàn như v11/v12 */
  if (!lakeClipCanvas) return;
  const sp = sunPos();
  const glintBase = 0.08 + cur.sunsetF * 0.08 + cur.moonF * 0.05;
  /* Từ đây vẽ lên reflectCanvas (rctx) — cùng hệ toạ độ + DPR với
     canvas chính nên mọi thông số vẽ giữ nguyên như cũ */
  rctx.clearRect(0, 0, W, H);
  rctx.save();
  rctx.globalCompositeOperation = "lighter";
  for (const g of lakeGlints) {
    const tw = 0.5 + 0.5 * Math.sin(t * g.sp + g.p);
    if (tw < 0.35) continue;
    const spread = (0.25 + (g.fy - LAKE_FY0) * 2.4) * W * 0.16;
    const x = sp.x + g.off * 2 * spread;
    const y = plateY(g.fy);
    /* Phối cảnh (v12): vệt càng xa (fy nhỏ, về phía núi) càng nhỏ và mờ,
       càng gần bờ (fy lớn) càng to — nội suy persp 0.3 → 1.0 theo fy */
    const persp = Math.min(1, Math.max(0.3, 0.3 + (g.fy - 0.545) / (0.75 - 0.545) * 0.7));
    const wPx = g.w * (W / 1920) * persp;
    const fyR = plateFY(y);
    /* Cổng mặt nạ: lấy mẫu 5 điểm dọc vệt, trượt 1 điểm là bỏ */
    if (regionAt(plateFX(x - wPx / 2), fyR) !== RG_LAKE) continue;
    if (regionAt(plateFX(x - wPx / 4), fyR) !== RG_LAKE) continue;
    if (regionAt(plateFX(x), fyR) !== RG_LAKE) continue;
    if (regionAt(plateFX(x + wPx / 4), fyR) !== RG_LAKE) continue;
    if (regionAt(plateFX(x + wPx / 2), fyR) !== RG_LAKE) continue;
    /* Vệt xa mờ hơn một chút theo persp */
    const a = glintBase * (tw - 0.35) / 0.65 * (0.55 + 0.45 * persp);
    /* Gradient phai 2 đầu: trong suốt → màu nắng ở giữa → trong suốt */
    const grad = rctx.createLinearGradient(x - wPx / 2, y, x + wPx / 2, y);
    grad.addColorStop(0, css(cur.sun, 0));
    grad.addColorStop(0.5, css(cur.sun, 1));
    grad.addColorStop(1, css(cur.sun, 0));
    rctx.strokeStyle = grad;
    /* Lớp dưới: quầng mềm, alpha thấp */
    rctx.globalAlpha = a * 0.30;
    rctx.lineWidth = 5 * persp;
    rctx.beginPath();
    rctx.moveTo(x - wPx / 2, y);
    rctx.lineTo(x + wPx / 2, y);
    rctx.stroke();
    /* Lớp trên: lõi sáng hơn, vẫn êm */
    rctx.globalAlpha = a * 0.85;
    rctx.lineWidth = 2 * persp;
    rctx.beginPath();
    rctx.moveTo(x - wPx / 2, y);
    rctx.lineTo(x + wPx / 2, y);
    rctx.stroke();
  }
  rctx.restore();
  for (const r of ripples) {
    rctx.beginPath();
    rctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 6.29);
    rctx.strokeStyle = `rgba(255,255,255,${r.a})`;
    rctx.lineWidth = 1.6;
    rctx.stroke();
  }
  /* Cắt điểm ảnh: chỉ giữ phần nằm trong vùng Hồ của mặt nạ.
     Hình cắt đặt theo ĐÚNG phép cover-fit của plate (plateDX/
     plateDY/scale như drawPlateCover) nên khớp từng pixel với
     mặt nước trong tranh — không dùng khung (0,0,W,H) vì plate
     bị cắt cúp theo anchor, kéo giãn mặt nạ sẽ lệch vùng Hồ. */
  rctx.save();
  rctx.globalCompositeOperation = "destination-in";
  rctx.drawImage(lakeClipCanvas, plateDX, plateDY, PLATE_W * plateScale, PLATE_H * plateScale);
  rctx.restore();
  /* Đưa lớp đã cắt lên canvas chính (reflectCanvas mang độ phân
     giải thiết bị, đích W×H theo hệ toạ độ CSS của ctx) */
  ctx.drawImage(reflectCanvas, 0, 0, W, H);
}

/* Điểm neo nhân vật (v10): mảng CAM PO vẽ tay trên mặt nạ —
   tâm fx 0.086, chân chạm đất ở fy 0.702 */
const CHARACTER_POS = { fx: 0.086, groundFy: 0.702 };
/* v14: chiều cao mảng cam theo tỉ lệ chiều cao tranh = 0.702 − 0.559.
   Nhóm nhân vật phóng KHỚP mảng: chân ở đáy mảng, đỉnh đầu chạm đỉnh mảng */
const CHAR_H = 0.143;
/* Điểm cao nhất của cô bé trong drawGirl (đơn vị s, tính lên từ gy),
   đo từ code thật: cung rim-light quanh đầu — tâm gy − 34.5s, bán kính
   6.9s, nét 1.1s → 34.5 + 6.9 + 0.55 = 41.95 → tròn lên 42. Các ứng viên
   khác đều thấp hơn: stroke đuôi ngựa 39.5 + 1.8 = 41.3, đầu arc
   34.5 + 6.6 = 41.1, dây buộc tóc 39.3 + 1.7 = 41.0. */
const GIRL_TOP_UNITS = 42;
function drawGirlAndCat(t) {
  const gx = plateX(CHARACTER_POS.fx), gy = plateY(CHARACTER_POS.groundFy);
  /* v14: s suy từ chiều cao mảng — đỉnh đầu (GIRL_TOP_UNITS * s) chạm
     đúng đỉnh mảng cam, chân chạm đáy mảng. Bóng đổ + mèo dùng chung s */
  const s = (CHAR_H * PLATE_H * plateScale) / GIRL_TOP_UNITS;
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

function drawPetals() {
  const dt = lastDt; /* chỉ draw() gọi hàm này, luôn theo lastDt */
  const petalCapNow = Math.max(6, Math.floor(PETAL_CAP * qDensity()));
  if (petals.length < petalCapNow && Math.random() < dt * 9 * qDensity()) {
    spawnPetalFromCanopy(); /* v5: hoa CHỈ rời từ tán cây */
  }
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.ph += dt * 1.35;
    /* Gió tự nhiên thổi từ phía cây (phải) ra hồ (trái):
       cánh hoa bị đẩy về -x mạnh/yếu theo windNow qua windX.
       Hoa rơi LIÊN TỤC một trạng thái duy nhất (v7 bỏ hẳn nổi
       trên mặt hồ). */
    /* v17: rơi kiểu lá — cánh nằm phẳng (mặt hứng gió) thì rơi chậm
       và liệng ngang mạnh; cánh nghiêng cạnh thì rơi nhanh, ít liệng */
    const flutterFall = 0.72 + 0.5 * Math.abs(Math.sin(p.ph * 0.7));
    p.x += (p.vx - windX * 0.45 + Math.sin(p.ph) * 9 * (1.6 - flutterFall)) * dt;
    p.y += p.vy * flutterFall * dt;
    p.rot += p.vr * dt;
    /* v10: hoa chạm vùng Hồ/Cỏ của MẶT NẠ (kiểm tra nhãn tại
       đúng vị trí hoa mỗi frame) thì chuyển state "fade", fade
       giảm dần về 0 rồi loại — không nổi, không nằm lại ở đâu. */
    if (p.state !== "fade") {
      const rg = regionAt(plateFX(p.x), plateFY(p.y));
      if (rg === RG_LAKE || rg === RG_GRASS) p.state = "fade";
    }
    let fade = p.fade;
    if (p.state === "fade") {
      p.fade -= dt / 0.45;
      fade = Math.max(0, p.fade);
      if (fade <= 0) { petals.splice(i, 1); continue; }
    }
    if (p.y > H + 16 || p.x < -24 || p.x > W + 24) { petals.splice(i, 1); continue; }
    /* v18: lật 2 mặt — flip đi từ 1 (mặt trước) qua 0 (cạnh) tới -1 (mặt sau);
       sprite là canvas tự vẽ (petalSpr), mặt sau nhạt hơn mặt trước */
    const flip = Math.cos(p.ph * 0.7);
    const sprSet = petalSpr[p.kind] || petalSpr.p1;
    const spr = flip >= 0 ? sprSet.front : sprSet.back;
    const sz = p.size * 3.1;
    const szH = sz * spr.height / spr.width;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(0.94 + 0.06 * Math.sin(p.ph * 0.45), Math.sign(flip) * Math.max(0.1, Math.abs(flip)));
    ctx.globalAlpha = [0.55, 0.8, 1][p.layer] * (0.92 - cur.nightF * 0.28) * fade;
    ctx.drawImage(spr, -sz / 2, -szH / 2, sz, szH);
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

  /* Đổi thời khắc → plate mới crossfade vào (plateFade 0 → 1
     trong PLATE_FADE_SEC giây); hệ màu cur ở trên nội suy độc
     lập cho các lớp hiệu ứng + grade */
  const pn = currentPhaseName();
  if (pn !== platePhase) {
    /* Pha đích chưa nạp thì ưu tiên nạp ngay lúc đổi pha (v9) */
    loadPhaseAssets(pn);
    platePrev = platePhase;
    platePhase = pn;
    plateFade = 0;
  }
  if (plateFade < 1) {
    plateFade = Math.min(1, plateFade + dt / PLATE_FADE_SEC);
    if (plateFade >= 1) platePrev = null;
  }

  /* Gió tự nhiên: windX của frame này = windNow(t) quy ra px */
  windX = windNow(t) * 150;

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += 46 * dt;
    if (r.r > r.maxR) r.a -= dt * 0.5;
    else r.a -= dt * 0.1;
    if (r.a <= 0) ripples.splice(i, 1);
  }
  /* Mưa đang bật → gợn nhỏ, chỉ sinh trong vùng Hồ của mặt nạ */
  spawnRipples(dt);
  if (cur.nightF > 0.55 && !REDUCED && Math.random() < dt / 8 && shootingStars.length < 2) {
    /* v10: sao băng chỉ bay trong vùng Trời của mặt nạ — cả
       điểm đầu lẫn điểm cuối quỹ đạo (~0.9s bay) đều phải là
       RG_SKY, không đạt thì bỏ qua lần spawn này. */
    const sfx = 0.08 + Math.random() * 0.7, sfy = 0.03 + Math.random() * 0.22;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const vx = dir * (260 + Math.random() * 160), vy = 150 + Math.random() * 90;
    const efx = plateFX(plateX(sfx) + vx * 0.9), efy = plateFY(plateY(sfy) + vy * 0.9);
    if (regionAt(sfx, sfy) === RG_SKY && regionAt(efx, efy) === RG_SKY) {
      spawnShooting(plateX(sfx), plateY(sfy), vx, vy);
    }
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const s = shootingStars[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.8;
    if (s.life <= 0 || s.y > horizonY()) shootingStars.splice(i, 1);
  }
}

/* ---------- Vẽ toàn cảnh theo thứ tự lớp ----------
   Nền = plate (tranh) → sao/sao băng → mặt trăng → chim →
   sương → vệt hồ/gợn → đom đóm → mưa → LỚP CÂY đè lên (hiệu
   ứng phía sau cây bị cây che) → HOA (v10: PO chốt hoa KHÔNG
   bị cây che — hoa vẽ sau lớp cây) → nhân vật → các lớp phủ
   cuối (bloom, grade). Mọi lớp đều neo theo toạ độ tranh. */
function draw(t) {
  if (bloomThisFrame) {
    bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
    bloomCtx.globalCompositeOperation = "lighter";
  }
  drawPlate(t);
  starTwinkle(t);
  drawMoon(t);
  drawShootingStars();
  drawBirds(lastDt, t);
  drawFog(t, lastDt);
  drawLakeReflect(t);
  drawFireflies(t);
  if (rainOn) drawRain(lastDt);
  drawTreeLayer();
  drawPetals();
  drawGirlAndCat(t);
  if (bloomThisFrame) compositeBloom();
  /* Grade màu toàn cảnh theo thời khắc — nước phim riêng từng buổi */
  ctx.fillStyle = css(cur.grade, cur.gradeA);
  ctx.fillRect(0, 0, W, H);
}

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
   TƯƠNG TÁC (v6): click hồ (gợn sóng + nốt pentatonic) và
   click trời (sao băng). Từ v10, vùng hồ/trời lấy theo MẶT NẠ
   PO vẽ: điểm click (px) quy ngược về tỉ lệ tranh bằng
   plateFX/plateFY rồi kiểm tra nhãn qua regionAt. Thị sai theo
   chuột không còn áp dụng cho cảnh (nền là tranh tĩnh) —
   pointermove chỉ cập nhật mouse.x/y cho tương thích.
   ĐÃ BỎ từ v5: gió theo rê chuột (gió nay là windNow tự
   nhiên) và kéo thả mây.
   ============================================================ */
canvas.addEventListener("pointermove", (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
});
canvas.addEventListener("pointerdown", (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  const cfx = plateFX(e.clientX), cfy = plateFY(e.clientY);
  /* Chỉ click đúng vùng Hồ của mặt nạ mới có gợn + nốt nhạc */
  if (regionAt(cfx, cfy) === RG_LAKE) {
    addRipple(e.clientX, e.clientY, 90, 0.75);
    playPentatonic();
    return;
  }
  /* Click vùng Trời: sao băng chỉ khi cả điểm đầu và điểm cuối
     quỹ đạo dự kiến đều nằm trong vùng Trời của mặt nạ */
  if (regionAt(cfx, cfy) === RG_SKY) {
    const vx = (Math.random() < 0.5 ? -1 : 1) * 320, vy = 190;
    if (regionAt(plateFX(e.clientX + vx * 0.9), plateFY(e.clientY + vy * 0.9)) === RG_SKY) {
      shootingStars.push({ x: e.clientX, y: e.clientY, vx, vy, life: 1 });
    }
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
