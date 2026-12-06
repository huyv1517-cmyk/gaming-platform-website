"use strict";
/* ============================================================
   YUME ゆめ — thế giới anime chill vẽ hoàn toàn bằng Canvas 2D.
   Gồm: cảnh sống nhiều lớp thị sai + âm thanh lofi tự sinh
   bằng Web Audio. Không dùng bất kỳ tài nguyên ngoài nào.
   ============================================================ */

const canvas = document.getElementById("skyCanvas");
const ctx = canvas.getContext("2d");

/* Người dùng có yêu cầu giảm chuyển động không */
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Kích thước canvas (DPR tối đa 2 cho nét mà vẫn mượt) ---------- */
let W = 0, H = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

/* ---------- Tiện ích màu: nội suy giữa 2 màu hex ---------- */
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
function css(c, alpha) {
  return alpha === undefined
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

/* ---------- Bảng màu trời theo 4 thời khắc ----------
   Mỗi thời khắc có: 3 stop màu trời (top/mid/bottom), màu mặt trời,
   màu núi xa (far), màu đồi gần (hill), vị trí mặt trời trên cung (sunT),
   hệ số đêm (nightF: 0 = ngày, 1 = đêm) và hệ số mặt trăng (moonF). */
const SKY = {
  dawn: {
    top: "#7d8fd4", mid: "#f2aec9", bottom: "#ffd9b0",
    sun: "#ffcf9e", far: "#8d7bb5", hill: "#5d7a68",
    sunT: 0.16, nightF: 0.12, moonF: 0
  },
  day: {
    top: "#6ec1f5", mid: "#a8e0fb", bottom: "#e6fbff",
    sun: "#fff3ae", far: "#7fa8c9", hill: "#4d8a5f",
    sunT: 0.5, nightF: 0, moonF: 0
  },
  sunset: {
    top: "#463a75", mid: "#c65d7b", bottom: "#ffb26b",
    sun: "#ff9a52", far: "#5d4470", hill: "#3f5c4c",
    sunT: 0.84, nightF: 0.3, moonF: 0
  },
  night: {
    top: "#060a24", mid: "#131a3d", bottom: "#2c2a55",
    sun: "#f4f1de", far: "#1b2145", hill: "#16281f",
    sunT: 0.5, nightF: 1, moonF: 1
  }
};
/* Trạng thái màu hiện tại — luôn lerp về phía thời khắc đích (~2 giây) */
const cur = {
  top: hexRgb(SKY.day.top), mid: hexRgb(SKY.day.mid), bottom: hexRgb(SKY.day.bottom),
  sun: hexRgb(SKY.day.sun), far: hexRgb(SKY.day.far), hill: hexRgb(SKY.day.hill),
  sunT: 0.5, nightF: 0, moonF: 0
};
let target = SKY.day;

/* Chế độ thời khắc: "auto" chạy theo giờ máy, hoặc 1 trong 4 thời khắc cố định */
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
setInterval(refreshTarget, 5000); // Auto: thỉnh thoảng đối chiếu lại giờ thật

/* ---------- Trạng thái tương tác ---------- */
const mouse = { x: W / 2, y: H / 2, vx: 0, px: 0, py: 0 }; // px/py = thị sai đã lerp
let windX = 0; // gió sinh ra từ tốc độ di chuột, thổi cánh hoa

/* ---------- Sao nền (chỉ rõ vào ban đêm) ---------- */
const stars = [];
for (let i = 0; i < 140; i++) {
  stars.push({ x: Math.random(), y: Math.random() * 0.55, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6.28 });
}

/* ---------- Mây: cụm ellipse, trôi chậm, kéo thả được ---------- */
const clouds = [];
function makeCloud(x, y, s) {
  const puffs = [];
  const n = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    puffs.push({ dx: (i - n / 2) * 26 * s + (Math.random() - 0.5) * 10, dy: (Math.random() - 0.5) * 10 * s, r: (20 + Math.random() * 16) * s });
  }
  return { x, y, s, puffs, speed: 4 + Math.random() * 5, drag: false };
}
for (let i = 0; i < 6; i++) {
  clouds.push(makeCloud(Math.random() * W, H * (0.06 + Math.random() * 0.24), 0.7 + Math.random() * 0.9));
}
let dragCloud = null, dragOff = { x: 0, y: 0 };

/* ---------- Cánh hoa anh đào rơi ---------- */
const MAX_PETALS = 90;
const PETAL_CAP = REDUCED ? 30 : MAX_PETALS;
const petals = [];
function spawnPetal(fromTree) {
  const treeX = W * 0.8, treeY = H * 0.52;
  petals.push({
    x: fromTree ? treeX + (Math.random() - 0.5) * W * 0.22 : Math.random() * W,
    y: fromTree ? treeY + (Math.random() - 0.5) * H * 0.16 : -12,
    vx: -6 + Math.random() * 10, vy: 16 + Math.random() * 22,
    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.4,
    size: 4 + Math.random() * 4.5, ph: Math.random() * 6.28
  });
}
for (let i = 0; i < 40; i++) { spawnPetal(false); petals[i].y = Math.random() * H; }

/* ---------- Đom đóm ban đêm (firefly) ---------- */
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

/* ---------- Chim bay xa ban ngày ---------- */
const birds = [];
let birdTimer = 5;

/* ---------- Mưa (khi bật toggle Rain) ---------- */
const rainDrops = [];
for (let i = 0; i < 140; i++) {
  rainDrops.push({ x: Math.random(), y: Math.random(), l: 10 + Math.random() * 14, sp: 620 + Math.random() * 260 });
}
let rainOn = false;

/* ---------- Hình học cảnh (theo tỉ lệ màn hình) ---------- */
const horizonY = () => H * 0.62;          // mặt hồ bắt đầu
const lakeBotY = () => H * 0.845;         // mặt hồ kết thúc, đồi bắt đầu chồng lên
/* Bề mặt đồi gần: hàm dùng chung cho vẽ đồi, cỏ, cây và nhân vật */
function hillY(x) {
  const t = x / W;
  return H * 0.9 - Math.sin(t * Math.PI * 0.85 + 0.35) * H * 0.045 - Math.pow(Math.max(0, t - 0.55), 2) * H * 0.55;
}
/* Vị trí mặt trời / mặt trăng trên cung trời */
function sunPos() {
  const cx = W * 0.5, cy = horizonY();
  const rx = W * 0.37, ry = H * 0.46;
  return { x: cx - rx * Math.cos(Math.PI * cur.sunT), y: cy - ry * Math.sin(Math.PI * cur.sunT) };
}

/* ---------- Vẽ bầu trời + thiên thể + sao + cực quang ---------- */
function drawSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, horizonY() * 1.25);
  g.addColorStop(0, css(cur.top));
  g.addColorStop(0.55, css(cur.mid));
  g.addColorStop(1, css(cur.bottom));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const sp = sunPos();
  /* Mặt trời: quầng sáng + đĩa sáng, mờ dần khi trăng lên */
  if (cur.moonF < 0.95) {
    const R = H * 0.16;
    const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, R * 2.6);
    glow.addColorStop(0, css(cur.sun, 0.55 * (1 - cur.moonF)));
    glow.addColorStop(1, css(cur.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - R * 2.6, sp.y - R * 2.6, R * 5.2, R * 5.2);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, R * 0.42, 0, 6.29);
    ctx.fillStyle = css(cur.sun, 1 - cur.moonF * 0.9);
    ctx.fill();
  }
  /* Mặt trăng: đĩa sáng lạnh + vài miệng hố mờ */
  if (cur.moonF > 0.05) {
    const R = H * 0.055;
    const glow = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, R * 3.4);
    glow.addColorStop(0, `rgba(220,228,255,${0.35 * cur.moonF})`);
    glow.addColorStop(1, "rgba(220,228,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - R * 3.4, sp.y - R * 3.4, R * 6.8, R * 6.8);
    ctx.beginPath(); ctx.arc(sp.x, sp.y, R, 0, 6.29);
    ctx.fillStyle = `rgba(244,241,222,${cur.moonF})`; ctx.fill();
    ctx.fillStyle = `rgba(190,190,175,${0.5 * cur.moonF})`;
    [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.1, -0.45, 0.12]].forEach(c => {
      ctx.beginPath(); ctx.arc(sp.x + c[0] * R, sp.y + c[1] * R, c[2] * R, 0, 6.29); ctx.fill();
    });
  }
  /* Sao nhấp nháy — độ rõ tỉ lệ với độ đêm */
  if (cur.nightF > 0.03) {
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + s.p);
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29);
      ctx.fillStyle = `rgba(255,255,255,${(0.25 + 0.75 * tw) * cur.nightF})`;
      ctx.fill();
    }
  }
  /* Cực quang (aurora): 3 dải sin phát sáng uốn lượn phía trên trời đêm */
  if (cur.nightF > 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bands = [
      { yBase: 0.1, amp: 16, sp: 0.24, col: "110,255,190", a: 0.13 },
      { yBase: 0.16, amp: 22, sp: 0.17, col: "90,200,255", a: 0.1 },
      { yBase: 0.06, amp: 12, sp: 0.31, col: "190,130,255", a: 0.08 }
    ];
    for (const b of bands) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 14) {
        const y = H * b.yBase + Math.sin(x * 0.004 + t * b.sp) * b.amp + Math.sin(x * 0.011 - t * b.sp * 0.6) * b.amp * 0.4;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 14) {
        const y = H * b.yBase + 90 + Math.sin(x * 0.004 + t * b.sp) * b.amp;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, H * b.yBase - 30, 0, H * b.yBase + 100);
      grad.addColorStop(0, `rgba(${b.col},${b.a * cur.nightF})`);
      grad.addColorStop(1, `rgba(${b.col},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();
  }
  /* Sao băng: vệt sáng có đuôi mờ dần */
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

/* ---------- Núi xa (2 dãy so le) ---------- */
function ridge(baseY, amp, seed, col, alpha) {
  ctx.beginPath();
  ctx.moveTo(-20, H);
  for (let x = -20; x <= W + 20; x += 26) {
    const y = baseY - (Math.sin(x * 0.004 + seed) * 0.5 + Math.sin(x * 0.0016 + seed * 2.7) * 0.5 + 0.5) * amp - Math.sin(x * 0.02 + seed) * 4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 20, H);
  ctx.closePath();
  ctx.fillStyle = css(col, alpha);
  ctx.fill();
}
function drawMountains(px) {
  ctx.save();
  ctx.translate(px * 3, 0);
  ridge(horizonY() + 4, H * 0.2, 1.7, mix(cur.far, cur.top, 0.35), 0.55);
  ctx.restore();
  ctx.save();
  ctx.translate(px * 5, 0);
  ridge(horizonY() + 6, H * 0.13, 4.2, cur.far, 0.85);
  ctx.restore();
}

/* ---------- Đảo bay + cổng torii ---------- */
function drawIsland(t, px, py) {
  const x = W * 0.21 + px * 6, y = H * 0.3 + Math.sin(t * 0.5) * 7 + py * 4;
  const w = W * 0.085, dark = mix([40, 34, 60], cur.far, 0.4);
  ctx.save();
  ctx.translate(x, y);
  /* Thân đảo: nón đá cụt ngược, cỏ phủ trên mặt */
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.14, w * 0.5); ctx.lineTo(0, w * 0.72); ctx.lineTo(-w * 0.14, w * 0.5);
  ctx.closePath();
  ctx.fillStyle = css(dark, 0.9); ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, w / 2, w * 0.1, 0, 0, 6.29);
  ctx.fillStyle = css(cur.hill, 0.95); ctx.fill();
  /* Cổng torii nhỏ trên đảo */
  const s = w * 0.16, red = mix([196, 62, 84], [20, 16, 40], cur.nightF * 0.55);
  ctx.strokeStyle = css(red); ctx.lineWidth = s * 0.16; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-s * 0.95, -s * 1.25); ctx.quadraticCurveTo(0, -s * 1.5, s * 0.95, -s * 1.25);
  ctx.moveTo(-s * 0.62, -s * 0.92); ctx.lineTo(s * 0.62, -s * 0.92);
  ctx.moveTo(-s * 0.5, -s * 1.2); ctx.lineTo(-s * 0.5, 0);
  ctx.moveTo(s * 0.5, -s * 1.2); ctx.lineTo(s * 0.5, 0);
  ctx.stroke();
  ctx.restore();
}

/* ---------- Mây trôi ---------- */
function drawClouds(px, py) {
  const dayness = 1 - cur.nightF * 0.72;
  for (const c of clouds) {
    ctx.save();
    ctx.translate(c.x + px * 8, c.y + py * 5);
    ctx.fillStyle = `rgba(255,255,255,${0.5 * dayness + 0.14})`;
    for (const p of c.puffs) {
      ctx.beginPath();
      ctx.ellipse(p.dx, p.dy, p.r * 1.5, p.r * 0.72, 0, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ---------- Hồ nước: phản chiếu trời + bóng mặt trời + gợn sóng ---------- */
function drawLake(t) {
  const y0 = horizonY(), y1 = lakeBotY();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, css(mix(cur.bottom, cur.mid, 0.35), 0.92));
  g.addColorStop(0.5, css(mix(cur.mid, cur.top, 0.3), 0.95));
  g.addColorStop(1, css(mix(cur.top, cur.hill, 0.25), 0.97));
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, y1 - y0);
  /* Bóng mặt trời/trăng lấp loáng trên mặt nước */
  const sp = sunPos();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    const yy = y0 + 8 + i * (y1 - y0 - 16) / 9;
    const wob = Math.sin(t * 1.6 + i * 1.7) * 7;
    const ww = (10 + i * 9) * (0.8 + 0.2 * Math.sin(t * 2.2 + i));
    ctx.beginPath();
    ctx.ellipse(sp.x + wob, yy, ww, 2.2, 0, 0, 6.29);
    ctx.fillStyle = css(cur.sun, 0.1 + 0.05 * Math.sin(t * 2 + i * 2));
    ctx.fill();
  }
  ctx.restore();
  /* Vài vệt sáng ngang mờ như mặt nước gợn nhẹ */
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const yy = y0 + ((i * 53 + Math.sin(t * 0.7 + i) * 3 + t * 4) % (y1 - y0));
    ctx.beginPath();
    ctx.moveTo((i * 197) % W, yy);
    ctx.lineTo((i * 197) % W + 60 + (i % 3) * 30, yy);
    ctx.stroke();
  }
  /* Gợn sóng do người dùng click */
  for (const r of ripples) {
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 6.29);
    ctx.strokeStyle = `rgba(255,255,255,${r.a})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

/* ---------- Đồi gần + cỏ lay ---------- */
function drawHills(t) {
  /* Đồi chính */
  ctx.beginPath();
  ctx.moveTo(-20, H + 20);
  for (let x = -20; x <= W + 20; x += 18) ctx.lineTo(x, hillY(x));
  ctx.lineTo(W + 20, H + 20);
  ctx.closePath();
  ctx.fillStyle = css(cur.hill);
  ctx.fill();
  /* Dải đồi phụ phía trái, sáng hơn một chút cho có lớp */
  ctx.beginPath();
  ctx.moveTo(-20, H + 20);
  for (let x = -20; x <= W * 0.55; x += 18) ctx.lineTo(x, hillY(x) + H * 0.045 + Math.sin(x * 0.01) * 3);
  ctx.lineTo(W * 0.55, H + 20);
  ctx.closePath();
  ctx.fillStyle = css(mix(cur.hill, [255, 255, 220], 0.1), 0.8);
  ctx.fill();
  /* Cỏ: các nét cong ngả theo gió (gió trời + gió từ chuột) */
  ctx.strokeStyle = css(mix(cur.hill, [230, 255, 210], 0.35), 0.9);
  ctx.lineWidth = 1.4;
  const swayBase = Math.sin(t * 0.8) * 2 + windX * 0.06;
  for (let i = 0; i < 110; i++) {
    const gx = (i * 89.7) % (W + 30) - 15;
    const gy = hillY(gx) + 4 + ((i * 37) % 26);
    if (gy > H + 6) continue;
    const len = 8 + (i % 5) * 2.4;
    const sway = swayBase + Math.sin(t * 1.7 + i * 1.3) * 2.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + sway * 0.5, gy - len * 0.6, gx + sway, gy - len);
    ctx.stroke();
  }
}

/* ---------- Cây anh đào lớn bên phải ---------- */
function drawSakuraTree(t) {
  const bx = W * 0.8, by = hillY(bx) + 6;
  const s = Math.min(W, H) / 520; // hệ số tỉ lệ theo màn hình
  const trunk = mix([74, 52, 54], [10, 8, 20], cur.nightF * 0.6);
  ctx.strokeStyle = css(trunk);
  ctx.lineCap = "round";
  /* Thân cong + 3 cành chính */
  ctx.lineWidth = 15 * s;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - 8 * s, by - 62 * s, bx + 8 * s, by - 118 * s); ctx.stroke();
  ctx.lineWidth = 8 * s;
  ctx.beginPath(); ctx.moveTo(bx + 6 * s, by - 105 * s); ctx.quadraticCurveTo(bx - 42 * s, by - 138 * s, bx - 78 * s, by - 148 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 7 * s, by - 112 * s); ctx.quadraticCurveTo(bx + 52 * s, by - 140 * s, bx + 86 * s, by - 138 * s); ctx.stroke();
  ctx.lineWidth = 6 * s;
  ctx.beginPath(); ctx.moveTo(bx + 8 * s, by - 116 * s); ctx.quadraticCurveTo(bx + 16 * s, by - 152 * s, bx + 8 * s, by - 178 * s); ctx.stroke();
  /* Tán lá: chùm vòng tròn hồng xếp lớp, lay rất nhẹ */
  const sway = Math.sin(t * 0.7) * 2.5;
  const blobs = [
    [0, -185, 56], [-62, -158, 42], [64, -152, 44], [-30, -196, 44], [38, -192, 46],
    [-95, -132, 30], [98, -126, 32], [0, -160, 50], [-52, -120, 30], [56, -118, 30]
  ];
  for (const [dx, dy, r] of blobs) {
    const pink = mix([247, 168, 196], [70, 44, 84], cur.nightF * 0.72);
    ctx.beginPath();
    ctx.arc(bx + (dx + sway) * s, by + dy * s, r * s, 0, 6.29);
    ctx.fillStyle = css(pink, 0.92);
    ctx.fill();
  }
  for (const [dx, dy, r] of blobs) {
    const light = mix([255, 205, 224], [96, 62, 110], cur.nightF * 0.7);
    ctx.beginPath();
    ctx.arc(bx + (dx - r * 0.25 + sway) * s, by + (dy - r * 0.3) * s, r * 0.55 * s, 0, 6.29);
    ctx.fillStyle = css(light, 0.75);
    ctx.fill();
  }
}

/* ---------- Silhouette cô gái + mèo ngồi ngắm trời ---------- */
function drawGirlAndCat(t) {
  const gx = W * 0.3, gy = hillY(gx) + 3;
  const s = Math.min(W, H) / 520;
  const col = `rgba(26,18,44,${0.88 - cur.nightF * 0.05})`;
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  const hairSway = Math.sin(t * 1.3) * 2.2 * s + windX * 0.02;
  /* Váy: hình thang cong phủ xuống đất (tư thế ngồi) */
  ctx.beginPath();
  ctx.moveTo(gx - 20 * s, gy);
  ctx.quadraticCurveTo(gx - 14 * s, gy - 26 * s, gx - 3 * s, gy - 40 * s);
  ctx.lineTo(gx + 7 * s, gy - 40 * s);
  ctx.quadraticCurveTo(gx + 14 * s, gy - 24 * s, gx + 18 * s, gy);
  ctx.closePath(); ctx.fill();
  /* Thân + đầu */
  ctx.beginPath(); ctx.ellipse(gx + 1 * s, gy - 44 * s, 7.5 * s, 10 * s, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(gx + 2 * s, gy - 58 * s, 8 * s, 0, 6.29); ctx.fill();
  /* Tóc dài buông sau lưng, ngọn tóc lay theo gió */
  ctx.beginPath();
  ctx.moveTo(gx - 5 * s, gy - 64 * s);
  ctx.quadraticCurveTo(gx - 13 * s, gy - 44 * s, gx - 9 * s + hairSway, gy - 18 * s);
  ctx.quadraticCurveTo(gx - 5 * s, gy - 34 * s, gx - 2 * s, gy - 50 * s);
  ctx.closePath(); ctx.fill();
  /* Nơ nhỏ trên tóc */
  ctx.beginPath();
  ctx.moveTo(gx + 6 * s, gy - 64 * s); ctx.lineTo(gx + 13 * s, gy - 68 * s); ctx.lineTo(gx + 12 * s, gy - 60 * s);
  ctx.closePath(); ctx.fill();
  /* Mèo ngồi cạnh: thân, đầu, tai, đuôi cong lay nhẹ */
  const cx = gx + 30 * s, cy = gy;
  ctx.beginPath(); ctx.ellipse(cx, cy - 6 * s, 9 * s, 6.5 * s, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 6 * s, cy - 14 * s, 5.4 * s, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 2.5 * s, cy - 18 * s); ctx.lineTo(cx + 4 * s, cy - 23 * s); ctx.lineTo(cx + 6.5 * s, cy - 18.5 * s);
  ctx.moveTo(cx + 7 * s, cy - 18.5 * s); ctx.lineTo(cx + 10 * s, cy - 23 * s); ctx.lineTo(cx + 11 * s, cy - 17.5 * s);
  ctx.closePath(); ctx.fill();
  const tailSway = Math.sin(t * 1.8) * 2.4 * s;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 8 * s, cy - 3 * s);
  ctx.quadraticCurveTo(cx - 15 * s, cy - 4 * s, cx - 14 * s + tailSway, cy - 12 * s);
  ctx.stroke();
}

/* ---------- Các hạt: hoa rơi, đom đóm, chim, mưa ---------- */
function drawPetals(dt, t) {
  /* Bổ sung hoa từ tán cây để luôn có hoa rơi lác đác */
  if (petals.length < PETAL_CAP && Math.random() < dt * 6) spawnPetal(true);
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    p.ph += dt * 2;
    p.x += (p.vx + windX * 0.55 + Math.sin(p.ph) * 9) * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y > H + 14 || p.x < -20 || p.x > W + 20) { petals.splice(i, 1); continue; }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const squash = 0.55 + 0.45 * Math.abs(Math.sin(p.ph * 0.7));
    ctx.scale(1, squash);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.62, 0, 0, 6.29);
    ctx.fillStyle = `rgba(255,183,213,${0.85 - cur.nightF * 0.3})`;
    ctx.fill();
    ctx.restore();
  }
}
function drawFireflies(t) {
  if (cur.nightF < 0.25) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const f of fireflies) {
    const x = f.x * W + Math.sin(t * f.sp + f.ph) * 26;
    const y = f.y * H + Math.cos(t * f.sp * 0.8 + f.ph * 2) * 16;
    const blink = Math.pow(Math.max(0, Math.sin(t * 0.9 + f.ph * 3)), 3);
    if (blink < 0.05) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
    g.addColorStop(0, `rgba(220,255,170,${0.85 * blink * cur.nightF})`);
    g.addColorStop(1, "rgba(220,255,170,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 9, y - 9, 18, 18);
  }
  ctx.restore();
}
function drawBirds(dt, t) {
  const dayness = 1 - cur.nightF;
  birdTimer -= dt;
  if (birdTimer < 0) {
    birdTimer = 8 + Math.random() * 7;
    if (dayness > 0.55 && !REDUCED) {
      const y = H * (0.14 + Math.random() * 0.14), sp = 26 + Math.random() * 14;
      for (let i = 0; i < 3; i++) birds.push({ x: -30 - i * 34, y: y + i * 13, sp, ph: i * 0.9 });
    }
  }
  ctx.strokeStyle = `rgba(40,36,66,${0.55 * dayness})`;
  ctx.lineWidth = 1.6;
  for (let i = birds.length - 1; i >= 0; i--) {
    const b = birds[i];
    b.x += b.sp * dt;
    if (b.x > W + 40) { birds.splice(i, 1); continue; }
    const flap = Math.sin(t * 7 + b.ph) * 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, b.y + flap * 0.4);
    ctx.quadraticCurveTo(b.x - 3, b.y - 3 - flap, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 3 - flap, b.x + 8, b.y + flap * 0.4);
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
  /* Lerp màu trời về thời khắc đích — chuyển cảnh khoảng 2 giây */
  const k = Math.min(1, dt * 1.4);
  for (const key of ["top", "mid", "bottom", "sun", "far", "hill"]) {
    cur[key] = mix(cur[key], hexRgb(target[key]), k);
  }
  cur.sunT += (target.sunT - cur.sunT) * k;
  cur.nightF += (target.nightF - cur.nightF) * k;
  cur.moonF += (target.moonF - cur.moonF) * k;

  /* Thị sai: lerp theo vị trí chuột, các lớp lệch tối đa ~10px */
  const tx = (mouse.x / W - 0.5) * 2, ty = (mouse.y / H - 0.5) * 2;
  mouse.px += (tx - mouse.px) * Math.min(1, dt * 3);
  mouse.py += (ty - mouse.py) * Math.min(1, dt * 3);

  /* Gió từ chuột giảm dần theo thời gian */
  windX *= Math.pow(0.25, dt);
  if (Math.abs(windX) < 0.01) windX = 0;

  /* Mây trôi (trừ mây đang bị kéo) */
  for (const c of clouds) {
    if (!c.drag) {
      c.x += (c.speed + windX * 0.12) * dt;
      if (c.x - 130 * c.s > W) c.x = -120 * c.s;
      if (c.x + 130 * c.s < 0) c.x = W + 120 * c.s;
    }
  }
  /* Gợn sóng lan rộng và mờ dần */
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += 46 * dt;
    r.a -= dt * 0.22;
    if (r.a <= 0) ripples.splice(i, 1);
  }
  /* Sao băng: bay + tắt dần; ban đêm thỉnh thoảng tự xuất hiện */
  if (cur.nightF > 0.55 && !REDUCED && Math.random() < dt / 8 && shootingStars.length < 2) {
    spawnShooting(W * (0.25 + Math.random() * 0.6), H * (0.05 + Math.random() * 0.18));
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const s = shootingStars[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.8;
    if (s.life <= 0 || s.y > horizonY()) shootingStars.splice(i, 1);
  }
}

/* ---------- Vẽ toàn cảnh theo thứ tự lớp ---------- */
function draw(t) {
  drawSky(t);
  drawMountains(mouse.px);
  drawIsland(t, mouse.px, mouse.py);
  drawClouds(mouse.px, mouse.py);
  drawLake(t);
  drawHills(t);
  drawSakuraTree(t);
  drawGirlAndCat(t);
  drawPetals(lastDt, t);
  drawFireflies(t);
  drawBirds(lastDt, t);
  if (rainOn) drawRain(lastDt);
}

/* ---------- Vòng lặp chính ---------- */
let rafId = null, lastTs = 0, lastDt = 0.016;
function loop(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastDt = dt;
  lastTs = ts;
  update(dt, ts / 1000);
  draw(ts / 1000);
  rafId = requestAnimationFrame(loop);
}
function startLoop() { if (rafId === null) { lastTs = 0; rafId = requestAnimationFrame(loop); } }
function stopLoop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
/* Tab ẩn thì dừng vẽ để tiết kiệm pin */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopLoop(); else startLoop();
});
startLoop();

/* ============================================================
   TƯƠNG TÁC CHUỘT / CẢM ỨNG
   - Di chuột: thị sai các lớp + sinh gió thổi hoa
   - Kéo thả mây (pointerdown trúng mây)
   - Click hồ: gợn sóng + nốt nhạc pentatonic (khi Music bật)
   - Click trời: gọi một ngôi sao băng
   ============================================================ */
let lastPX = null, lastPY = null;
canvas.addEventListener("pointermove", (e) => {
  if (lastPX !== null) {
    const vx = e.clientX - lastPX;
    windX = Math.max(-260, Math.min(260, windX + vx * 1.6));
    mouse.vx = vx;
  }
  lastPX = e.clientX; lastPY = e.clientY;
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (dragCloud) {
    dragCloud.x = e.clientX + dragOff.x;
    dragCloud.y = e.clientY + dragOff.y;
  }
});
canvas.addEventListener("pointerdown", (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  /* Ưu tiên kéo mây: kiểm tra mây trên cùng trước */
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i];
    const dx = e.clientX - (c.x + mouse.px * 8), dy = (e.clientY - (c.y + mouse.py * 5)) / 0.62;
    if (Math.hypot(dx, dy) < 105 * c.s) {
      dragCloud = c;
      c.drag = true;
      dragOff.x = c.x - e.clientX;
      dragOff.y = c.y - e.clientY;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
  /* Click vào hồ: gợn sóng + nốt chuông nước pentatonic */
  if (e.clientY > horizonY() && e.clientY < lakeBotY()) {
    ripples.push({ x: e.clientX, y: e.clientY, r: 5, a: 0.75 });
    playPentatonic();
    return;
  }
  /* Click lên trời: gọi sao băng (rõ nhất vào ban đêm) */
  if (e.clientY < horizonY() * 0.8) {
    const s = { x: e.clientX, y: e.clientY, vx: (Math.random() < 0.5 ? -1 : 1) * 320, vy: 190, life: 1 };
    shootingStars.push(s);
  }
});
function endDrag() { if (dragCloud) { dragCloud.drag = false; dragCloud = null; } }
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

/* ============================================================
   ÂM THANH — Web Audio, mọi thứ tự sinh, chỉ chạy khi bật.
   AudioContext chỉ được tạo ở lần bật đầu tiên (lazy).
   ============================================================ */
let actx = null, masterGain = null, musicBus = null, delaySend = null;
let windGain = null, windFilter = null, rainGain = null, crackleSrc = null;
let musicOn = false, ambienceOn = false;
let chordTimer = null, nextChordAt = 0, chordIdx = 0, cricketTimer = null;

/* Vòng hợp âm lofi: Cmaj7 – Am7 – Fmaj7 – G6, mỗi hợp âm 4 giây */
const CHORDS = [
  { name: "Cmaj7", freqs: [261.63, 329.63, 392.0, 493.88] },
  { name: "Am7",   freqs: [220.0, 261.63, 329.63, 392.0] },
  { name: "Fmaj7", freqs: [174.61, 220.0, 261.63, 329.63] },
  { name: "G6",    freqs: [196.0, 246.94, 293.66, 329.63] }
];
/* Thang âm pentatonic cho tiếng chuông nước ở hồ */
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

  /* Bus nhạc: qua lowpass mềm + một nhánh gửi sang delay tạo reverb giả */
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

  /* Gió: noise lặp qua bandpass, tần số dao động chậm bằng LFO */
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

  /* Mưa: noise qua lowpass trầm, gain điều khiển theo toggle */
  const rainSrc = actx.createBufferSource();
  rainSrc.buffer = makeNoiseBuffer(2.5); rainSrc.loop = true;
  const rainFilter = actx.createBiquadFilter();
  rainFilter.type = "lowpass"; rainFilter.frequency.value = 1100;
  rainGain = actx.createGain(); rainGain.gain.value = 0;
  rainSrc.connect(rainFilter); rainFilter.connect(rainGain); rainGain.connect(masterGain);
  rainSrc.start();
}
/* Tiếng crackle đĩa than: buffer noise rất nhẹ, rải rác các xung "nổ" nhỏ đã nung sẵn */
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

/* Phát một hợp âm pad: 3 oscillator triangle detuned nhẹ cho mỗi nốt */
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
/* Nốt chuông nước pentatonic khi click hồ (chỉ khi Music đang bật) */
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
/* Dế đêm: chùm xung sine 4200Hz rất nhỏ, chỉ khi Ambience bật và trời đêm */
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

/* Bật/tắt 3 nguồn âm thanh */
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
  });
});

/* Các câu chữ mơ màng tự đổi mỗi 14 giây, fade mềm */
const QUOTES = [
  "the sky is dreaming with you",
  "somewhere, a train crosses the stars",
  "stay soft, the world is quiet here",
  "petals fall, and time forgets to hurry",
  "the moon keeps our little secrets",
  "breathe in, the evening is kind"
];
const quoteEl = document.getElementById("quoteEl");
let quoteIdx = 0;
setInterval(() => {
  quoteEl.classList.add("fading");
  setTimeout(() => {
    quoteIdx = (quoteIdx + 1) % QUOTES.length;
    quoteEl.textContent = QUOTES[quoteIdx];
    quoteEl.classList.remove("fading");
  }, 1400);
}, 14000);

/* Loader: hiện 1.2 giây rồi mờ dần */
window.addEventListener("load", () => {
  setTimeout(() => document.getElementById("loader").classList.add("gone"), 1200);
});
setTimeout(() => document.getElementById("loader").classList.add("gone"), 2600); // dự phòng nếu load chậm
