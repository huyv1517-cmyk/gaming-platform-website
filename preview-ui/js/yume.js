/* ===== CHẨN ĐOÁN TẠM v27 (gỡ sau khi tìm ra lỗi) ===== */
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
    grade: [255, 170, 200], gradeA: 0.035
  },
  day: {
    top: "#2f9dff", mid: "#7ec8ff", bottom: "#e2f7ff",
    sun: "#fff3ae", far: "#6f9fd8", hill: "#2fa84f",
    sunT: 0.5, nightF: 0, moonF: 0, sunsetF: 0,
    grade: [140, 210, 255], gradeA: 0.025
  },
  sunset: {
    top: "#3d2f6e", mid: "#d6507a", bottom: "#ffb26b",
    sun: "#ff9448", far: "#553a6e", hill: "#2f7a44",
    sunT: 0.84, nightF: 0.3, moonF: 0, sunsetF: 1,
    grade: [255, 150, 60], gradeA: 0.06
  },
  night: {
    top: "#04061c", mid: "#101736", bottom: "#2a2757",
    sun: "#f4f1de", far: "#182040", hill: "#12351f",
    sunT: 0.5, nightF: 1, moonF: 1, sunsetF: 0,
    grade: [70, 90, 190], gradeA: 0.065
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
/* ===== v23: Gió hai chiều theo từng đợt (PO chốt) =====
   Cây hoa nằm bên PHẢI tranh nên gió chủ đạo phải → trái mới
   cuốn hoa phủ khắp cảnh; gió trái → phải chỉ thỉnh thoảng.
   Mỗi đợt 16–40s: hướng theo tỉ lệ 70% phải → trái / 30%
   trái → phải, loại gió chọn ngẫu nhiên — gió nhẹ (đỉnh
   0.30–0.55) hoặc gió mạnh (đỉnh 0.80–1.00). Hai đầu mỗi
   đợt gió lặng dần về ~0 nên lúc đổi chiều hoa rơi gần như
   thẳng xuống một nhịp rồi mới bị cuốn sang hướng mới,
   không giật. windNow trả giá trị CÓ DẤU: âm = sang trái. */
const windEp = { dir: -1, peak: 0.4, start: 0, dur: 24, type: "nhẹ" };
let windEpInit = false;
function windNewEpisode(t) {
  windEp.dir = Math.random() < 0.7 ? -1 : 1;
  const strong = Math.random() < 0.5;
  windEp.type = strong ? "mạnh" : "nhẹ";
  windEp.peak = strong ? 0.8 + Math.random() * 0.2 : 0.3 + Math.random() * 0.25;
  windEp.start = t;
  windEp.dur = 16 + Math.random() * 24;
}
function windNow(t) {
  if (!windEpInit || t >= windEp.start + windEp.dur) { windNewEpisode(t); windEpInit = true; }
  const ph = Math.min(1, Math.max(0, (t - windEp.start) / windEp.dur));
  const env = Math.min(1, Math.min(ph / 0.22, (1 - ph) / 0.22));
  const wob = 0.82 + 0.18 * Math.sin(t * 0.9 + Math.sin(t * 0.23) * 2.0) + 0.07 * Math.sin(t * 2.3 + 0.6);
  return windEp.dir * windEp.peak * env * wob * (REDUCED ? 0.6 : 1);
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
  dawn:   "../yume/assets/plates/plate-dawn.webp",
  day:    "../yume/assets/plates/plate-day.webp",
  sunset: "../yume/assets/plates/plate-sunset.webp",
  night:  "../yume/assets/plates/plate-night.webp"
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
  dawn:   "../yume/assets/plates/tree-dawn.webp",
  day:    "../yume/assets/plates/tree-day.webp",
  sunset: "../yume/assets/plates/tree-sunset.webp",
  night:  "../yume/assets/plates/tree-night.webp"
};
const treeImgs = {};
/* Lớp cây cũng nạp theo yêu cầu cùng pha với plate (v9). */
function treeReady(name) {
  const img = treeImgs[name];
  return !!(img && img.complete && img.naturalWidth > 0);
}
/* Nạp plate + lớp cây của MỘT pha theo yêu cầu (v9): gọi lặp lại
   an toàn — pha nào đã có ảnh rồi thì bỏ qua, không nạp lại. */
const ASSET_V = 44;  /* khai báo TRƯỚC mọi điểm dùng — bản v31 từng chết loader vì khai báo sau lời gọi boot (TDZ) */
function loadPhaseAssets(name) {
  if (PLATES[name] && !plateImgs[name]) {
    const img = new Image();
    img.onerror = function () {
      if (!img.dataset.retried) { img.dataset.retried = "1"; img.src = PLATES[name]; }
    };
    img.src = PLATES[name] + "?v=" + ASSET_V;
    plateImgs[name] = img;
  }
  if (TREES[name] && !treeImgs[name]) {
    const tImg = new Image();
    tImg.onerror = function () {
      if (!tImg.dataset.retried) { tImg.dataset.retried = "1"; tImg.src = TREES[name]; }
    };
    tImg.src = TREES[name] + "?v=" + ASSET_V;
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
  if (petalLayer && petalLayer.spawnFn) petalLayer.respawnAll();
  buildLakeClip();
  initStars();
};
maskImg.src = "../yume/assets/plates/mask-dawn.png?v=" + ASSET_V;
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
  { fx: 0.15, fy: 0.585, w: 0.75, sp: 0.006, a: 0.06 },
  { fx: 0.6, fy: 0.66, w: 0.9, sp: -0.004, a: 0.05 },
  { fx: 0.35, fy: 0.76, w: 0.65, sp: 0.005, a: 0.045 }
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
  /* Preview sửa sao chớp: vẽ MỌI sao mỗi frame (bỏ stride cách
     frame gây chớp tắt/bật 30Hz ở qLevel>=2), alpha dao động
     hẹp + nhịp chậm để nhấp nháy nhẹ, mượt, ổn định vị trí. */
  for (let i = 0; i < twinkleStars.length; i++) {
    const s = twinkleStars[i];
    const tw = 0.5 + 0.5 * Math.sin(t * s.sp * 0.55 + s.p);
    const a = cur.nightF * (0.38 + 0.62 * tw * tw);
    if (a < 0.03) continue;
    const x = plateX(s.fx), y = plateY(s.fy);
    if (s.bright) {
      const sz = 10 + tw * 3;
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

/* ---------- Nhân vật 2D + tóc WebGL (v28) ----------
   Kiến trúc PO + ChatGPT chốt 2026-12-08, mẫu NV1 duyệt cùng
   ngày: mỗi nhân vật = 2 PNG RGBA 1024x1024 chung khung tọa độ —
   Body (thân + đầu + chân tóc cố định, 100% pixel vẽ thật) và
   Hair (texture tóc riêng cho lưới biến dạng). Canvas WebGL
   #charGL nằm giữa canvas cảnh và lớp hoa; khung 1024 được ánh
   xạ vào toạ độ tranh bằng ĐÚNG phép cover-fit của plate
   (plateDX/plateDY/plateScale) nên nhân vật bám tranh ở mọi
   kích thước màn hình. Gió lấy từ windNow CÓ DẤU dùng chung với
   cánh hoa: gió thổi chiều nào tóc bay chiều đó, dải chân tóc
   (pinTop..pinBot) trọng số 0 đứng yên, ngọn tóc lệch tối đa
   100px khung. Thêm nhân vật mới = thêm 1 mục vào CHARACTERS. */
const CHARACTERS = [
  { id: "nv1", body: "../yume/assets/chars/nv1/body.png", hair: "../yume/assets/chars/nv1/hair.png",
    region: { x: 296, y: 258, w: 264, h: 504 }, pinTop: 280, pinBot: 400, tipY: 742, sway: 100 },
  /* NV2 bob áo len (PO chốt mẫu C + duyệt preview 2026-12-10): dáng thấp
     tròn trịa hơn, bob ngắn nên biên độ tóc nhỏ hơn tóc dài */
  { id: "nv2", body: "../yume/assets/chars/nv2/body.png", hair: "../yume/assets/chars/nv2/hair.png",
    region: { x: 262, y: 284, w: 238, h: 247 }, pinTop: 300, pinBot: 380, tipY: 494, sway: 45 }
];
/* Nhân vật đang hiện: nhớ lựa chọn của PO qua localStorage */
let charCur = CHARACTERS[0];
try {
  const savedChar = CHARACTERS.find(c => c.id === localStorage.getItem("yume-char"));
  if (savedChar) charCur = savedChar;
} catch (e) { /* localStorage bị chặn thì giữ mặc định NV1 */ }
const CHAR_PLATE = { x: 232, y: 872 };  /* điểm neo (512,880) của khung rơi vào toạ độ tranh này — PO chốt mốc G 2026-12-08 (phương án Tổng Điều Phối đề xuất): phải +2,5%, về phía người xem, váy bám cỏ không khe sáng */
const CHAR_SCALE = 0.225;               /* px tranh cho mỗi px khung 1024 (hình cao 135px tranh) */
const charCanvasEl = document.getElementById("charGL");
const charGL = charCanvasEl ? charCanvasEl.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true }) : null;
let charTexShadow = null, charProg = null, charHairPos = null, charHairIdx = null, charHairCount = 0, charLocPos = -1, charLocUV = -1;
const CHAR_COLS = 22, CHAR_ROWS = 34;
function charFrameToClip(fx, fy, out, i) {
  const px = CHAR_PLATE.x + (fx - 512) * CHAR_SCALE;
  const py = CHAR_PLATE.y + (fy - 880) * CHAR_SCALE;
  out[i] = ((plateDX + px * plateScale) / W) * 2 - 1;
  out[i + 1] = 1 - ((plateDY + py * plateScale) / H) * 2;
}
function charMakeTex(img) {
  const tx = charGL.createTexture();
  charGL.bindTexture(charGL.TEXTURE_2D, tx);
  charGL.texParameteri(charGL.TEXTURE_2D, charGL.TEXTURE_WRAP_S, charGL.CLAMP_TO_EDGE);
  charGL.texParameteri(charGL.TEXTURE_2D, charGL.TEXTURE_WRAP_T, charGL.CLAMP_TO_EDGE);
  charGL.texParameteri(charGL.TEXTURE_2D, charGL.TEXTURE_MIN_FILTER, charGL.LINEAR);
  charGL.texParameteri(charGL.TEXTURE_2D, charGL.TEXTURE_MAG_FILTER, charGL.LINEAR);
  charGL.pixelStorei(charGL.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  charGL.texImage2D(charGL.TEXTURE_2D, 0, charGL.RGBA, charGL.RGBA, charGL.UNSIGNED_BYTE, img);
  return tx;
}
function charInit() {
  if (!charGL) return;
  const vs = "attribute vec2 aPos; attribute vec2 aUV; varying vec2 vUV; void main(){ vUV=aUV; gl_Position=vec4(aPos,0.0,1.0); }";
  const fs = "precision mediump float; uniform sampler2D uTex; varying vec2 vUV; void main(){ gl_FragColor=texture2D(uTex,vUV); }";
  function sh(type, s) { const o = charGL.createShader(type); charGL.shaderSource(o, s); charGL.compileShader(o); return o; }
  charProg = charGL.createProgram();
  charGL.attachShader(charProg, sh(charGL.VERTEX_SHADER, vs));
  charGL.attachShader(charProg, sh(charGL.FRAGMENT_SHADER, fs));
  charGL.linkProgram(charProg);
  charGL.useProgram(charProg);
  charLocPos = charGL.getAttribLocation(charProg, "aPos");
  charLocUV = charGL.getAttribLocation(charProg, "aUV");
  charGL.enable(charGL.BLEND);
  charGL.blendFunc(charGL.ONE, charGL.ONE_MINUS_SRC_ALPHA);
  /* Nạp sẵn mọi nhân vật: texture + lưới tóc riêng từng người,
     đổi nhân vật là hiện ngay không chờ tải */
  for (const def of CHARACTERS) {
    const R = def.region;
    def.hairBase = [];   /* [fx, fy, u, v, w] cho từng đỉnh lưới tóc */
    for (let r = 0; r <= CHAR_ROWS; r++) for (let c = 0; c <= CHAR_COLS; c++) {
      const fx = R.x + (R.w * c) / CHAR_COLS, fy = R.y + (R.h * r) / CHAR_ROWS;
      const w = Math.min(1, Math.max(0, (fy - def.pinBot) / (def.tipY - def.pinBot)));
      def.hairBase.push(fx, fy, fx / 1024, fy / 1024, w);
    }
    const ib = new Image();
    ib.onload = function () { def.texBody = charMakeTex(ib); };
    ib.src = def.body;
    const ih = new Image();
    ih.onload = function () { def.texHair = charMakeTex(ih); };
    ih.src = def.hair;
  }
  const nv = (CHAR_ROWS + 1) * (CHAR_COLS + 1);
  charHairPos = new Float32Array(nv * 4);
  const idx = [];
  for (let r = 0; r < CHAR_ROWS; r++) for (let c = 0; c < CHAR_COLS; c++) {
    const a = r * (CHAR_COLS + 1) + c, b = a + 1, d = a + CHAR_COLS + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  charHairIdx = new Uint16Array(idx);
  charHairCount = idx.length;
  /* Bóng tiếp xúc A2 (PO chốt ở preview cỏ): khung 1024 đầy đủ,
     vẽ dưới Body để cô gái bám đất — 3 điểm tì tách riêng */
  const isd = new Image();
  isd.onload = function () { charTexShadow = charMakeTex(isd); };
  isd.src = "../yume/assets/chars/nv1/shadow.png";
}
function charResize() {
  if (!charGL) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  charCanvasEl.width = Math.round(innerWidth * dpr);
  charCanvasEl.height = Math.round(innerHeight * dpr);
}
function charDrawQuad(tex, x0, y0, x1, y1) {
  const p = new Float32Array(8), uv = new Float32Array([x0 / 1024, y0 / 1024, x1 / 1024, y0 / 1024, x0 / 1024, y1 / 1024, x1 / 1024, y1 / 1024]);
  charFrameToClip(x0, y0, p, 0); charFrameToClip(x1, y0, p, 2); charFrameToClip(x0, y1, p, 4); charFrameToClip(x1, y1, p, 6);
  const loc = charLocPos, luv = charLocUV;
  const bp = charGL.createBuffer(); charGL.bindBuffer(charGL.ARRAY_BUFFER, bp); charGL.bufferData(charGL.ARRAY_BUFFER, p, charGL.STREAM_DRAW);
  charGL.enableVertexAttribArray(loc); charGL.vertexAttribPointer(loc, 2, charGL.FLOAT, false, 0, 0);
  const bu = charGL.createBuffer(); charGL.bindBuffer(charGL.ARRAY_BUFFER, bu); charGL.bufferData(charGL.ARRAY_BUFFER, uv, charGL.STATIC_DRAW);
  charGL.enableVertexAttribArray(luv); charGL.vertexAttribPointer(luv, 2, charGL.FLOAT, false, 0, 0);
  charGL.bindTexture(charGL.TEXTURE_2D, tex);
  charGL.drawArrays(charGL.TRIANGLE_STRIP, 0, 4);
  charGL.deleteBuffer(bp); charGL.deleteBuffer(bu);
}
function drawCharGL(t) {
  if (!charGL || !charProg || !charCur.texBody || !charCur.texHair) return;
  charGL.viewport(0, 0, charCanvasEl.width, charCanvasEl.height);
  charGL.clearColor(0, 0, 0, 0);
  charGL.clear(charGL.COLOR_BUFFER_BIT);
  if (charTexShadow) charDrawQuad(charTexShadow, 0, 0, 1024, 1024);
  charDrawQuad(charCur.texBody, 0, 0, 1024, 1024);
  const wind = windNow(t);
  const nv = (CHAR_ROWS + 1) * (CHAR_COLS + 1);
  for (let vi = 0; vi < nv; vi++) {
    const fx = charCur.hairBase[vi * 5], fy = charCur.hairBase[vi * 5 + 1], w = charCur.hairBase[vi * 5 + 4];
    const dx = wind * charCur.sway * w + Math.sin(t * 1.4 + fy * 0.02) * 3.5 * w;
    const dy = -Math.abs(wind) * 10 * w * w;
    charFrameToClip(fx + dx, fy + dy, charHairPos, vi * 4);
    charHairPos[vi * 4 + 2] = charCur.hairBase[vi * 5 + 2];
    charHairPos[vi * 4 + 3] = charCur.hairBase[vi * 5 + 3];
  }
  const loc = charLocPos, luv = charLocUV;
  const bp = charGL.createBuffer(); charGL.bindBuffer(charGL.ARRAY_BUFFER, bp); charGL.bufferData(charGL.ARRAY_BUFFER, charHairPos, charGL.STREAM_DRAW);
  /* Buffer xen kẽ: aPos = 2 float đầu, aUV = 2 float sau của mỗi đỉnh */
  charGL.enableVertexAttribArray(loc); charGL.vertexAttribPointer(loc, 2, charGL.FLOAT, false, 16, 0);
  charGL.enableVertexAttribArray(luv); charGL.vertexAttribPointer(luv, 2, charGL.FLOAT, false, 16, 8);
  const bi = charGL.createBuffer(); charGL.bindBuffer(charGL.ELEMENT_ARRAY_BUFFER, bi); charGL.bufferData(charGL.ELEMENT_ARRAY_BUFFER, charHairIdx, charGL.STATIC_DRAW);
  charGL.bindTexture(charGL.TEXTURE_2D, charCur.texHair);
  charGL.drawElements(charGL.TRIANGLES, charHairCount, charGL.UNSIGNED_SHORT, 0);
  charGL.deleteBuffer(bp); charGL.deleteBuffer(bi);
}
charInit();
charResize();
/* Nút tròn góc dưới trái: bấm xoay vòng nhân vật, nhớ lựa chọn */
const charSwitchBtn = document.getElementById("charSwitch");
if (charSwitchBtn) charSwitchBtn.addEventListener("click", function () {
  charCur = CHARACTERS[(CHARACTERS.indexOf(charCur) + 1) % CHARACTERS.length];
  try { localStorage.setItem("yume-char", charCur.id); } catch (e) { /* bỏ qua nếu bị chặn */ }
});
addEventListener("resize", charResize);

/* ---------- Cỏ tiền cảnh vẽ riêng (v35) ----------
   Đưa từ bản preview cỏ v9/v10 (PO duyệt 2026-12-08): mỗi cây/
   nhóm là MỘT ảnh vẽ riêng trong assets/grass, ghim chân theo
   tọa độ tranh, uốn cong theo 3 nhóm gió trễ dần từ windNow.
   Canvas #grassGL nằm TRÊN lớp UI theo chốt của PO ("cho cỏ
   thiết kế đè lên chứ"), vẫn dưới panel Focus; bấm xuyên qua.
   Gốc cỏ giấu bằng 3 lớp: chân chìm dưới mép vùng nhìn, alpha
   mờ dần ở đáy từng file, bụi chắn chân phía trước. Lớp cỏ có
   giảm sáng + khử bão hòa RIÊNG theo pha (PHASE_DIM_G) ngoài
   CSS filter chung — ban đêm cỏ chìm vào tông đêm. */
const GRASS_TEX = {
  core: "../yume/assets/grass/drawn-core.webp", blades: "../yume/assets/grass/drawn-blades.webp",
  blade2: "../yume/assets/grass/drawn-blade2.webp", blade3: "../yume/assets/grass/drawn-blade3.webp",
  plume: "../yume/assets/grass/drawn-plume.webp", left1: "../yume/assets/grass/drawn-left1.webp",
  left2: "../yume/assets/grass/drawn-left2.webp", flower1: "../yume/assets/grass/drawn-flower1.webp",
  flower2: "../yume/assets/grass/drawn-flower2.webp"
};
/* [tex, x, y, w, h, lật, nhóm gió, biên độ px, lũy thừa, vùng chết gốc] — tọa độ tranh */
const GRASS_PIECES = [
  ["core", 1446, 850, 560, 315, 0, 1, 9, 1.5, 0.40],
  ["left1", 52, 956, 280, 134, 0, 1, 24, 1.25, 0.12],
  ["left2", 242, 892, 300, 218, 0, 2, 24, 1.25, 0.12],
  ["left1", 317, 952, 350, 168, 1, 0, 24, 1.25, 0.12],
  ["left2", 538, 912, 300, 218, 1, 1, 24, 1.25, 0.12],
  ["blade2", 1545, 860, 270, 295, 0, 0, 32, 1.6, 0.25],
  ["blades", 1467, 770, 593, 380, 0, 2, 34, 1.6, 0.25],
  ["blade3", 1633, 850, 273, 300, 0, 2, 31, 1.6, 0.25],
  ["blade2", 1492, 825, 302, 330, 0, 0, 34, 1.6, 0.25],
  ["blade2", 1601, 925, 224, 245, 1, 1, 31, 1.6, 0.25],
  ["blade2", 1808, 890, 257, 280, 1, 1, 32, 1.6, 0.25],
  ["blade3", 1593, 895, 241, 265, 1, 2, 31, 1.6, 0.25],
  ["plume", 1702, 800, 267, 340, 0, 0, 34, 1.5, 0.30],
  ["left2", 1417, 947, 300, 218, 0, 1, 24, 1.25, 0.12],
  ["left1", 1619, 1027, 320, 153, 0, 2, 24, 1.25, 0.12],
  ["flower1", 1618, 985, 72, 150, 0, 1, 20, 1.3, 0.15],
  ["flower2", 1864, 980, 70, 175, 1, 0, 20, 1.3, 0.15]
];
const PHASE_DIM_G = { dawn: [0.95, 0.0], day: [1.0, 0.0], sunset: [0.88, 0.0], night: [0.70, 0.0] };
const grassCanvasEl = document.getElementById("grassGL");
const grassGL = grassCanvasEl ? grassCanvasEl.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true }) : null;
let grassProg = null, grassLocPos = -1, grassLocUV = -1, grassLocDx = null, grassLocPow = null, grassLocDead = null, grassLocDim = null, grassLocDesat = null, grassIdxBuf = null;
const grassTex = {};
const GRASS_COLS = 12, GRASS_ROWS = 8;
const grassVerts = new Float32Array((GRASS_COLS + 1) * (GRASS_ROWS + 1) * 4);
let grassIdxCount = 0;
const grassGW = [0, 0, 0];
const grassGV = [0, 0, 0];
/* Lò xo đàn hồi từng nhóm (PO chốt v42): gió đẩy cỏ nghiêng theo,
   gió ngớt thì cỏ bật về, vượt nhẹ qua giữa rồi mới yên — như cỏ
   thật. K = độ cứng (nhóm 0 nhanh nhất), C = cản (zeta ~0.37:
   đủ vượt đích ~25% để thấy đàn hồi, không rung hoài). */
const GRASS_SPR_K = [4.4, 3.4, 2.7];
const GRASS_SPR_C = [1.55, 1.35, 1.2];
let grassLastT = -1;
function grassMakeTex(img) {
  const tx = grassGL.createTexture();
  grassGL.bindTexture(grassGL.TEXTURE_2D, tx);
  grassGL.texParameteri(grassGL.TEXTURE_2D, grassGL.TEXTURE_WRAP_S, grassGL.CLAMP_TO_EDGE);
  grassGL.texParameteri(grassGL.TEXTURE_2D, grassGL.TEXTURE_WRAP_T, grassGL.CLAMP_TO_EDGE);
  grassGL.texParameteri(grassGL.TEXTURE_2D, grassGL.TEXTURE_MIN_FILTER, grassGL.LINEAR);
  grassGL.texParameteri(grassGL.TEXTURE_2D, grassGL.TEXTURE_MAG_FILTER, grassGL.LINEAR);
  grassGL.pixelStorei(grassGL.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  grassGL.texImage2D(grassGL.TEXTURE_2D, 0, grassGL.RGBA, grassGL.RGBA, grassGL.UNSIGNED_BYTE, img);
  return tx;
}
function grassInit() {
  if (!grassGL) return;
  const vs = "attribute vec2 aPos; attribute vec2 aUV; uniform float uDx; uniform float uPow; uniform float uDead; varying vec2 vUv; void main(){ vUv = aUV; float w = pow(clamp(((1.0 - aUV.y) - uDead) / (1.0 - uDead), 0.0, 1.0), uPow); gl_Position = vec4(aPos.x + uDx * w, aPos.y, 0.0, 1.0); }";
  const fs = "precision mediump float; uniform sampler2D uTex; uniform float uDim; uniform float uDesat; varying vec2 vUv; void main(){ vec4 c = texture2D(uTex, vUv); float lum = dot(c.rgb, vec3(0.30, 0.55, 0.15)); vec3 rgb = mix(c.rgb, vec3(lum), uDesat) * uDim; gl_FragColor = vec4(rgb, c.a); }";
  function sh(type, s) { const o = grassGL.createShader(type); grassGL.shaderSource(o, s); grassGL.compileShader(o); return o; }
  grassProg = grassGL.createProgram();
  grassGL.attachShader(grassProg, sh(grassGL.VERTEX_SHADER, vs));
  grassGL.attachShader(grassProg, sh(grassGL.FRAGMENT_SHADER, fs));
  grassGL.linkProgram(grassProg);
  grassGL.useProgram(grassProg);
  grassLocPos = grassGL.getAttribLocation(grassProg, "aPos");
  grassLocUV = grassGL.getAttribLocation(grassProg, "aUV");
  grassLocDx = grassGL.getUniformLocation(grassProg, "uDx");
  grassLocPow = grassGL.getUniformLocation(grassProg, "uPow");
  grassLocDead = grassGL.getUniformLocation(grassProg, "uDead");
  grassLocDim = grassGL.getUniformLocation(grassProg, "uDim");
  grassLocDesat = grassGL.getUniformLocation(grassProg, "uDesat");
  grassGL.uniform1i(grassGL.getUniformLocation(grassProg, "uTex"), 0);
  grassGL.enable(grassGL.BLEND);
  grassGL.blendFunc(grassGL.ONE, grassGL.ONE_MINUS_SRC_ALPHA);
  const idx = [];
  for (let r = 0; r < GRASS_ROWS; r++) for (let c = 0; c < GRASS_COLS; c++) {
    const a = r * (GRASS_COLS + 1) + c, b = a + 1, d = a + GRASS_COLS + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  grassIdxCount = idx.length;
  grassIdxBuf = grassGL.createBuffer();
  grassGL.bindBuffer(grassGL.ELEMENT_ARRAY_BUFFER, grassIdxBuf);
  grassGL.bufferData(grassGL.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), grassGL.STATIC_DRAW);
  for (const key of Object.keys(GRASS_TEX)) {
    const img = new Image();
    img.onload = function () { grassTex[key] = grassMakeTex(img); };
    img.src = GRASS_TEX[key] + "?v=" + ASSET_V;
  }
}
function grassResize() {
  if (!grassGL) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  grassCanvasEl.width = Math.round(innerWidth * dpr);
  grassCanvasEl.height = Math.round(innerHeight * dpr);
}
function grassDrawPiece(tex, x, y, w, h, flip, dxClip, pow, dead) {
  let vi = 0;
  for (let r = 0; r <= GRASS_ROWS; r++) for (let c = 0; c <= GRASS_COLS; c++) {
    const px = x + (w * c) / GRASS_COLS, py = y + (h * r) / GRASS_ROWS;
    grassVerts[vi++] = ((plateDX + px * plateScale) / W) * 2 - 1;
    grassVerts[vi++] = 1 - ((plateDY + py * plateScale) / H) * 2;
    grassVerts[vi++] = flip ? 1 - c / GRASS_COLS : c / GRASS_COLS;
    grassVerts[vi++] = r / GRASS_ROWS;
  }
  const bp = grassGL.createBuffer();
  grassGL.bindBuffer(grassGL.ARRAY_BUFFER, bp);
  grassGL.bufferData(grassGL.ARRAY_BUFFER, grassVerts, grassGL.STREAM_DRAW);
  grassGL.enableVertexAttribArray(grassLocPos);
  grassGL.vertexAttribPointer(grassLocPos, 2, grassGL.FLOAT, false, 16, 0);
  grassGL.enableVertexAttribArray(grassLocUV);
  grassGL.vertexAttribPointer(grassLocUV, 2, grassGL.FLOAT, false, 16, 8);
  grassGL.bindBuffer(grassGL.ELEMENT_ARRAY_BUFFER, grassIdxBuf);
  grassGL.uniform1f(grassLocDx, dxClip);
  grassGL.uniform1f(grassLocPow, pow);
  grassGL.uniform1f(grassLocDead, dead);
  grassGL.bindTexture(grassGL.TEXTURE_2D, tex);
  grassGL.drawElements(grassGL.TRIANGLES, grassIdxCount, grassGL.UNSIGNED_SHORT, 0);
  grassGL.deleteBuffer(bp);
}
function drawGrassGL(t) {
  if (!grassGL || !grassProg) return;
  grassGL.viewport(0, 0, grassCanvasEl.width, grassCanvasEl.height);
  grassGL.clearColor(0, 0, 0, 0);
  grassGL.clear(grassGL.COLOR_BUFFER_BIT);
  const dt = grassLastT < 0 ? 0.016 : Math.min(0.05, Math.max(0.001, t - grassLastT));
  grassLastT = t;
  const target = windNow(t);
  for (let g = 0; g < 3; g++) {
    const acc = GRASS_SPR_K[g] * (target - grassGW[g]) - GRASS_SPR_C[g] * grassGV[g];
    grassGV[g] += acc * dt;
    grassGW[g] += grassGV[g] * dt;
    if (grassGW[g] > 1.35) grassGW[g] = 1.35;
    else if (grassGW[g] < -1.35) grassGW[g] = -1.35;
  }
  const dim = PHASE_DIM_G[currentPhaseName()] || PHASE_DIM_G.day;
  grassGL.uniform1f(grassLocDim, dim[0]);
  grassGL.uniform1f(grassLocDesat, dim[1]);
  for (const p of GRASS_PIECES) {
    const tex = grassTex[p[0]];
    if (!tex) continue;
    const dxClip = grassGW[p[6]] * p[7] * plateScale * 2 / W;
    grassDrawPiece(tex, p[1], p[2], p[3], p[4], p[5], dxClip, p[8], p[9]);
  }
}
grassInit();
grassResize();
addEventListener("resize", grassResize);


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

  /* v20: đồng bộ gió + ánh sáng pha cho lớp hoa WebGL */
  if (petalLayer) {
    const wn = windNow(t);
    petalLayer.wind = wn * 1.25;
    if (Math.abs(wn) > 0.82 && Math.random() < dt * 0.5) petalLayer.blow(wn);
    petalTintTick += dt;
    if (petalTintTick > 0.25 && petalCanvasEl) {
      petalTintTick = 0;
      const b = 1.05 - 0.52 * cur.nightF - 0.05 * cur.sunsetF;
      const s2 = 1.02 - 0.25 * cur.nightF + 0.08 * cur.sunsetF;
      const hDeg = -8 * cur.sunsetF + 6 * cur.nightF;
      const tintStr = "brightness(" + b.toFixed(3) + ") saturate(" + s2.toFixed(3) + ") hue-rotate(" + hDeg.toFixed(1) + "deg)";
      petalCanvasEl.style.filter = tintStr;
      if (charCanvasEl) charCanvasEl.style.filter = tintStr;
      if (grassCanvasEl) grassCanvasEl.style.filter = tintStr;
    }
  }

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
/* Chẩn đoán lớp trắng mờ (preview): ?diag=1 hiện nút bật/tắt
   fog / grade / bloom / grain / vignette để xác định nguyên nhân. */
const DIAG = { on: /[?&]diag=1/.test(location.search), fog: false, grade: false, bloom: false };
/* Grain + Vignette tắt mặc định cùng Fog/Grade/Bloom (anh Huy: "off hết thì đẹp") */
document.querySelectorAll(".grain, #vignette").forEach((el) => { el.style.display = "none"; });
if (DIAG.on) {
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;left:10px;top:64px;z-index:60;display:flex;gap:6px;flex-wrap:wrap";
  [["fog", "Fog"], ["grade", "Grade"], ["bloom", "Bloom"]].forEach(([k, label]) => {
    const b = document.createElement("button");
    b.textContent = label + ": off";
    b.style.cssText = "font:12px sans-serif;padding:5px 10px;border-radius:999px;border:1px solid #fff;background:rgba(20,12,40,.55);color:#fff;cursor:pointer";
    b.onclick = () => { DIAG[k] = !DIAG[k]; b.textContent = label + ": " + (DIAG[k] ? "on" : "off"); };
    bar.appendChild(b);
  });
  [["grain", ".grain", "Grain"], ["vignette", "#vignette", "Vignette"]].forEach(([k, sel, label]) => {
    const b = document.createElement("button");
    b.textContent = label + ": off";
    b.style.cssText = "font:12px sans-serif;padding:5px 10px;border-radius:999px;border:1px solid #fff;background:rgba(20,12,40,.55);color:#fff;cursor:pointer";
    b.onclick = () => {
      const el = document.querySelector(sel);
      const off = el.style.display === "none";
      el.style.display = off ? "" : "none";
      b.textContent = label + ": " + (off ? "on" : "off");
    };
    bar.appendChild(b);
  });
  const srcBox = document.createElement("span");
  srcBox.style.cssText = "font:11px monospace;padding:5px 10px;border-radius:8px;background:rgba(20,12,40,.55);color:#ffe9a8";
  srcBox.textContent = "sources: —";
  bar.appendChild(srcBox);
  setInterval(() => {
    let txt = "";
    if (window.__yumeSources) {
      const o = window.__yumeSources();
      const act = Object.keys(o.channels).filter((k) => o.channels[k].on)
        .map((k) => k + "=" + o.channels[k].state + "(" + o.channels[k].sources + ")").join(" ");
      txt = "ctx=" + o.ctx + " master=" + (o.masterPlaying ? "playing" : "paused") +
            " gain=" + o.masterGain + " | " + (act || "no channel on");
    }
    txt += " | phase=" + platePhase +
      " plates=" + Object.keys(PLATES).map((n) => n + ":" + (plateReady(n) ? "ok" : "..")).join(",") +
      " char=" + (charCur.texBody && charCur.texHair ? "ok" : "..") +
      " petals=" + (petalLayer ? "ok" : "..");
    srcBox.textContent = txt;
  }, 500);
  document.body.appendChild(bar);
}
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
  if (DIAG.fog) drawFog(t, lastDt);
  drawLakeReflect(t);
  drawFireflies(t);
  if (rainOn) drawRain(lastDt);
  drawTreeLayer();
  drawCharGL(t);
  drawGrassGL(t);
  if (bloomThisFrame && DIAG.bloom) compositeBloom();
  /* Grade màu toàn cảnh theo thời khắc — nước phim riêng từng buổi */
  if (DIAG.grade) {
    ctx.fillStyle = css(cur.grade, cur.gradeA);
    ctx.fillRect(0, 0, W, H);
  }
}

/* ===== v20: Cánh hoa WebGL2 (SakuraGPU, file js/sakura-gl.js) =====
   Thay toàn bộ hệ hoa canvas cũ: GPU instancing 1 draw call,
   texture anime nguyên văn từ bản mẫu của PO, gió đồng bộ từ
   windNow của YUME, ánh sáng lọc theo pha qua CSS filter. */
const petalCanvasEl = document.getElementById("petalsGL");
let petalLayer = null;
let petalTintTick = 0;
/* Điểm sinh hoa: lấy ngẫu nhiên một điểm thuộc vùng Hoa của
   mặt nạ PO vẽ (flowerPts, toạ độ tỉ lệ tranh) rồi đổi sang
   toạ độ màn hình bằng đúng phép cover-fit của plate. Lần
   sinh đầu (initial) rải thêm một đoạn rơi xuống dưới tán
   để cảnh không trống lúc mới mở; sinh lại thì bắt đầu ngay
   trên tán hoa, rơi xuống rồi gió mới thổi bay ra. */
function petalSpawnPoint(initial) {
  if (!flowerPts.length) return null;
  const pt = flowerPts[(Math.random() * flowerPts.length) | 0];
  let x = plateX(pt.fx) + (Math.random() - 0.5) * 20;
  let y = plateY(pt.fy) + (Math.random() - 0.5) * 12;
  if (initial) {
    const drop = Math.random() * Math.random() * H * 0.55;
    y += drop;
    x += drop * 0.35 * windEp.dir;
  }
  return { x, y };
}
async function initPetalsGL() {
  try {
    if (!petalCanvasEl || !window.SakuraGPU) return;
    const layer = new SakuraGPU(petalCanvasEl, window.PETAL_TEXTURES, {
      count: REDUCED ? 60 : Math.max(40, Math.min(300, Math.round(150 * qDensity()))),
      wind: 0.5
    });
    layer.spawnFn = (initial) => petalSpawnPoint(initial);
    await layer.init();
    layer.start();
    petalLayer = layer;
    if (flowerPts.length) petalLayer.respawnAll();
  } catch (e) {
    console.warn("SakuraGPU không khởi động được:", e);
  }
}
initPetalsGL();
document.addEventListener("visibilitychange", () => {
  if (!petalLayer) return;
  if (document.hidden) petalLayer.pause(); else petalLayer.start();
});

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

