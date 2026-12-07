/* ============================================================
   YUME Focus — mixer 10 kênh âm tự sinh (phong cách Defonic).
   Mọi âm thanh đều tổng hợp bằng Web Audio, không file ghi âm.
   Kênh music + rain đi qua cầu nối window.YUME của cảnh;
   8 kênh còn lại chạy AudioContext riêng của mixer, mỗi kênh
   1 GainNode riêng nối vào master gain → destination.
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- Lõi âm thanh của mixer ---------------- */
  let actx = null;          /* AudioContext riêng của mixer */
  let masterGain = null;    /* master gain: mọi kênh con nối vào đây */
  let masterLevel = 0.9;    /* mức slider master 0..1 */
  let masterPlaying = false;
  let activePreset = null;  /* tên preset đang áp (null = custom) */
  let restoredPending = false;

  function ensureCtx() {
    if (actx) { if (actx.state === "suspended") actx.resume(); return actx; }
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = actx.createGain();
    masterGain.gain.value = masterLevel;
    masterGain.connect(actx.destination);
    /* Tạo bus gain riêng cho từng kênh thường (kênh bridge không cần bus) */
    CHANNELS.forEach((ch) => {
      if (!ch.bridge) {
        ch.bus = actx.createGain();
        ch.bus.gain.value = ch.level;
        ch.bus.connect(masterGain);
      }
    });
    return actx;
  }

  /* Buffer nhiễu: white / pink (thuật toán Paul Kellet) / brown */
  function makeNoise(kind, seconds) {
    const len = Math.floor(actx.sampleRate * seconds);
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const d = buf.getChannelData(0);
    if (kind === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    } else if (kind === "brown") {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    } else {
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return buf;
  }
  function noiseSrc(kind, seconds) {
    const s = actx.createBufferSource();
    s.buffer = makeNoise(kind, seconds || 3);
    s.loop = true;
    return s;
  }
  function filt(type, freq, q) {
    const f = actx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    return f;
  }
  function gain(v) { const g = actx.createGain(); g.gain.value = v; return g; }
  function lfo(freq, amount, param) {
    const o = actx.createOscillator(); o.frequency.value = freq;
    const g = actx.createGain(); g.gain.value = amount;
    o.connect(g); g.connect(param); o.start();
    return o;
  }
  /* Bộ hẹn giờ cho các tiếng ngẫu nhiên (sấm, chim, tách lửa...) */
  function scheduler(fn, minMs, maxMs) {
    const t = { id: null, dead: false };
    const step = () => {
      if (t.dead) return;
      fn();
      t.id = setTimeout(step, minMs + Math.random() * (maxMs - minMs));
    };
    t.id = setTimeout(step, minMs * 0.4);
    t.stop = () => { t.dead = true; clearTimeout(t.id); };
    return t;
  }
  function stopNodes(nodes) {
    (nodes || []).forEach((n) => {
      try { if (n.stop) n.stop(); } catch (e) {}
      try { n.disconnect(); } catch (e) {}
    });
  }

  /* ---------------- Định nghĩa 10 kênh ----------------
     Mỗi kênh: build(ctx, out) → { start, stop, setLevel }
     out là GainNode bus riêng của kênh (null với kênh bridge). */
  const CHANNELS = [
    {
      id: 'music', name: 'Music', icon: '🎵', level: 0.5, bridge: true,
      build() {
        return {
          start() { if (window.YUME) YUME.toggleMusic(true); },
          stop() { if (window.YUME) YUME.toggleMusic(false); },
          setLevel(v) { if (window.YUME) YUME.setMusicLevel(v); }
        };
      }
    },
    {
      id: 'rain', name: 'Rain', icon: '🌧️', level: 0.6, bridge: true,
      build() {
        return {
          start() { if (window.YUME) { YUME.setRain(true); YUME.setRainLevel(this._ch.level); } },
          stop() { if (window.YUME) YUME.setRain(false); },
          setLevel(v) { if (window.YUME) YUME.setRainLevel(v); }
        };
      }
    },
    {
      id: 'ocean', name: 'Ocean', icon: '🌊', level: 0.6,
      build(c, out) {
        let nodes = [];
        return {
          start() {
            const src = noiseSrc('white', 3);
            const bp = filt('bandpass', 480, 0.7);
            const wave = gain(0.55);
            src.connect(bp); bp.connect(wave); wave.connect(out);
            const l1 = lfo(0.1, 240, bp.frequency);        /* quét tần như sóng lên xuống */
            const l2 = lfo(0.11, 0.34, wave.gain);         /* chu kỳ vỗ ~9 giây */
            src.start();
            nodes = [src, l1, l2, bp, wave];
          },
          stop() { stopNodes(nodes); nodes = []; }
        };
      }
    },
    {
      id: 'forest', name: 'Forest', icon: '🌲', level: 0.55,
      build(c, out) {
        let nodes = [], sched = null;
        const chirp = () => {
          if (!actx) return;
          const t0 = actx.currentTime + 0.05;
          const base = 2300 + Math.random() * 700;
          const notes = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < notes; i++) {
            const o = actx.createOscillator(); o.type = 'sine';
            const g = actx.createGain();
            const s = t0 + i * 0.16;
            o.frequency.setValueAtTime(base, s);
            o.frequency.exponentialRampToValueAtTime(base * 1.35, s + 0.07);
            o.frequency.exponentialRampToValueAtTime(base * 1.1, s + 0.13);
            g.gain.setValueAtTime(0, s);
            g.gain.linearRampToValueAtTime(0.05, s + 0.03);
            g.gain.linearRampToValueAtTime(0, s + 0.14);
            o.connect(g); g.connect(out);
            o.start(s); o.stop(s + 0.16);
          }
        };
        return {
          start() {
            const src = noiseSrc('pink', 3);
            const bp = filt('bandpass', 680, 0.5);
            const g = gain(0.4);
            src.connect(bp); bp.connect(g); g.connect(out);
            const l1 = lfo(0.05, 190, bp.frequency);       /* gió lá lay chậm */
            src.start();
            sched = scheduler(chirp, 4000, 11000);         /* chim hót ngẫu nhiên */
            nodes = [src, l1, bp, g];
          },
          stop() { if (sched) sched.stop(); stopNodes(nodes); nodes = []; }
        };
      }
    },
    {
      id: 'wind', name: 'Wind', icon: '💨', level: 0.5,
      build(c, out) {
        let nodes = [];
        return {
          start() {
            const src = noiseSrc('white', 3);
            const bp = filt('bandpass', 380, 0.7);
            const g = gain(0.65);
            src.connect(bp); bp.connect(g); g.connect(out);
            const l1 = lfo(0.03, 220, bp.frequency);       /* quét rất chậm 0.03Hz */
            const l2 = lfo(0.09, 0.24, g.gain);            /* gain lượn sóng */
            src.start();
            nodes = [src, l1, l2, bp, g];
          },
          stop() { stopNodes(nodes); nodes = []; }
        };
      }
    },
    {
      id: 'thunder', name: 'Thunder', icon: '⛈️', level: 0.5,
      build(c, out) {
        let nodes = [], sched = null;
        const rumble = () => {
          if (!actx) return;
          const dur = 2.2 + Math.random() * 1.6;
          const src = noiseSrc('brown', dur + 0.5);
          const lp = filt('lowpass', 120, 0.6);
          const g = actx.createGain();
          const t = actx.currentTime;
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.55 + Math.random() * 0.3, t + 0.4 + Math.random() * 0.4);
          g.gain.exponentialRampToValueAtTime(0.001, t + dur);
          src.connect(lp); lp.connect(g); g.connect(out);
          src.start(t); src.stop(t + dur + 0.1);
        };
        return {
          start() {
            const bed = noiseSrc('white', 3);              /* nền mưa nhẹ của cơn dông */
            const lp = filt('lowpass', 420, 0.5);
            const g = gain(0.16);
            bed.connect(lp); lp.connect(g); g.connect(out);
            bed.start();
            sched = scheduler(rumble, 12000, 30000);       /* sấm xa ngẫu nhiên */
            nodes = [bed, lp, g];
          },
          stop() { if (sched) sched.stop(); stopNodes(nodes); nodes = []; }
        };
      }
    },
    {
      id: 'fire', name: 'Campfire', icon: '🔥', level: 0.55,
      build(c, out, ch) {
        let nodes = [], sched = null, popBuf = null;
        const pop = () => {
          if (!actx || Math.random() > 0.25 + ch.level * 0.75) return; /* mật độ theo slider */
          const src = actx.createBufferSource(); src.buffer = popBuf;
          const hp = filt('highpass', 1500, 0.7);
          const g = actx.createGain();
          const t = actx.currentTime;
          g.gain.setValueAtTime(0.1 + Math.random() * 0.22, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.03 + Math.random() * 0.03);
          src.connect(hp); hp.connect(g); g.connect(out);
          src.start(t); src.stop(t + 0.09);
        };
        return {
          start() {
            popBuf = makeNoise('white', 0.1);
            const src = noiseSrc('brown', 3);
            const lp = filt('lowpass', 240, 0.5);
            const g = gain(0.55);
            src.connect(lp); lp.connect(g); g.connect(out);
            src.start();
            sched = scheduler(pop, 50, 320);               /* lách tách liên tục */
            nodes = [src, lp, g];
          },
          stop() { if (sched) sched.stop(); stopNodes(nodes); nodes = []; }
        };
      }
    },
    {
      id: 'crickets', name: 'Crickets', icon: '🦗', level: 0.5,
      build(c, out) {
        let scheds = [];
        const voice = (freq, pan, gapMin, gapMax) => {
          const cluster = () => {
            if (!actx) return;
            const t0 = actx.currentTime + 0.05;
            const pulses = 3 + Math.floor(Math.random() * 3);   /* cụm 3–5 tiếng */
            for (let i = 0; i < pulses; i++) {
              const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
              const g = actx.createGain();
              const s = t0 + i * 0.09;
              g.gain.setValueAtTime(0, s);
              g.gain.linearRampToValueAtTime(0.035, s + 0.015);
              g.gain.linearRampToValueAtTime(0, s + 0.05);
              let dest = out;
              if (actx.createStereoPanner) {
                const p = actx.createStereoPanner(); p.pan.value = pan;
                g.connect(p); p.connect(out); dest = null;
              }
              if (dest) g.connect(dest);
              o.connect(g);
              o.start(s); o.stop(s + 0.07);
            }
          };
          return scheduler(cluster, gapMin, gapMax);
        };
        return {
          start() { scheds = [voice(4200, -0.55, 900, 2200), voice(4350, 0.55, 1300, 2900)]; },
          stop() { scheds.forEach((s) => s.stop()); scheds = []; }
        };
      }
    },
    {
      id: 'stream', name: 'Stream', icon: '💧', level: 0.5,
      build(c, out) {
        let nodes = [], sched = null;
        const drop = () => {
          if (!actx) return;
          const t = actx.currentTime;
          const o = actx.createOscillator(); o.type = 'sine';
          const g = actx.createGain();
          o.frequency.setValueAtTime(1250 + Math.random() * 250, t);
          o.frequency.exponentialRampToValueAtTime(620, t + 0.09);
          g.gain.setValueAtTime(0.045, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          o.connect(g); g.connect(out);
          o.start(t); o.stop(t + 0.16);
        };
        return {
          start() {
            const src = noiseSrc('white', 3);
            const bp = filt('bandpass', 820, 0.9);
            const g = gain(0.6);
            src.connect(bp); bp.connect(g); g.connect(out);
            const l1 = lfo(0.35, 0.13, g.gain);            /* bọt nước gợn AM nhẹ */
            const l2 = lfo(0.07, 160, bp.frequency);
            src.start();
            sched = scheduler(drop, 3000, 7000);           /* giọt nước thưa */
            nodes = [src, l1, l2, bp, g];
          },
          stop() { if (sched) sched.stop(); stopNodes(nodes); nodes = []; }
        };
      }
    },
    {
      id: 'noise', name: 'Focus Noise', icon: '🎧', level: 0.55,
      build(c, out) {
        let nodes = [];
        return {
          start() {
            const src = noiseSrc('pink', 3);               /* pink noise êm, át tạp âm */
            const lp = filt('lowpass', 1200, 0.4);
            src.connect(lp); lp.connect(out);
            src.start();
            nodes = [src, lp];
          },
          stop() { stopNodes(nodes); nodes = []; }
        };
      }
    }
  ];
  CHANNELS.forEach((ch) => { ch.on = false; ch.inst = null; ch.bus = null; ch.card = null; ch.slider = null; });

  function channelById(id) { return CHANNELS.find((ch) => ch.id === id); }

  /* Bật/tắt 1 kênh + áp mức âm lượng. fromOldBtn = đồng bộ từ nút cũ,
     khi đó kênh bridge không gọi lại YUME (nút cũ đã xử lý âm rồi). */
  function setChannel(ch, on, opts) {
    opts = opts || {};
    if (opts.level !== undefined) ch.level = opts.level;
    ch.on = on;
    if (ch.card) {
      ch.card.classList.toggle('on', on);
      const head = ch.card.querySelector('.ch-head');
      if (head) head.setAttribute('aria-pressed', String(on));
      if (ch.slider && opts.level !== undefined) ch.slider.value = Math.round(ch.level * 100);
    }
    if (on) {
      ensureCtx();
      if (!ch.inst) { ch.inst = ch.build(actx, ch.bridge ? null : ch.bus); ch.inst._ch = ch; }
      if (!opts.fromOldBtn) ch.inst.start();
      applyLevel(ch);
      masterPlaying = true;
    } else if (ch.inst && !opts.fromOldBtn) {
      ch.inst.stop();
    }
    if (!opts.keepPreset) clearPreset();
    syncMasterBtn();
  }
  function applyLevel(ch) {
    if (ch.bridge) {
      if (ch.inst && ch.inst.setLevel) ch.inst.setLevel(ch.level);
    } else if (ch.bus && actx) {
      ch.bus.gain.setTargetAtTime(ch.level, actx.currentTime, 0.1);
    }
  }
  function anyOn() { return CHANNELS.some((ch) => ch.on); }

  /* ---------------- Preset mood (kênh + mức + thời khắc cảnh) ---------------- */
  const PRESETS = [
    { name: 'Deep Focus',    phase: 'day',    channels: { noise: 0.6, music: 0.35 } },
    { name: 'Rainy Night',   phase: 'night',  channels: { rain: 0.7, thunder: 0.4, music: 0.3 } },
    { name: 'Forest Morning', phase: 'dawn',  channels: { forest: 0.65, stream: 0.35 } },
    { name: 'Ocean Breeze',  phase: 'day',    channels: { ocean: 0.7, wind: 0.3 } },
    { name: 'Cozy Cabin',    phase: 'sunset', channels: { fire: 0.65, rain: 0.45 } },
    { name: 'Zen Garden',    phase: 'dawn',   channels: { stream: 0.5, forest: 0.35, music: 0.25 } },
    { name: 'Sleep',         phase: 'night',  channels: { crickets: 0.55, rain: 0.35, wind: 0.2 } }
  ];
  function clearPreset() {
    activePreset = null;
    document.querySelectorAll('.preset-chip').forEach((c) => c.classList.remove('active'));
  }
  function applyPreset(p) {
    CHANNELS.forEach((ch) => {
      const lv = p.channels[ch.id];
      if (lv !== undefined) setChannel(ch, true, { level: lv, keepPreset: true });
      else if (ch.on) setChannel(ch, false, { keepPreset: true });
    });
    if (window.YUME) YUME.setPhase(p.phase);   /* preset đổi luôn cảnh + thời khắc */
    activePreset = p.name;
    document.querySelectorAll('.preset-chip').forEach((c) =>
      c.classList.toggle('active', c.dataset.preset === p.name));
    showToast('Preset: ' + p.name);
  }

  /* ---------------- Toast chữ trên cảnh ---------------- */
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('focusToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
  }

  /* ---------------- Master play/pause + slider ---------------- */
  const masterBtn = document.getElementById('masterPlayBtn');
  const masterVol = document.getElementById('masterVol');
  function syncMasterBtn() {
    if (!masterBtn) return;
    masterBtn.textContent = masterPlaying ? '⏸ Pause' : '▶ Play';
    masterBtn.classList.toggle('on', masterPlaying);
  }
  function masterToggle() {
    if (!masterPlaying) {
      ensureCtx();
      if (window.YUME) { YUME.setMuted(false); YUME.setMasterLevel(0.9 * masterLevel); }
      CHANNELS.forEach((ch) => { if (ch.on) setChannel(ch, true, { keepPreset: true }); });
      masterPlaying = true;
      restoredPending = false;
      const badge = document.getElementById('mixBadge');
      if (badge) badge.hidden = true;
      if (!anyOn()) showToast('Chọn một kênh âm thanh để bắt đầu nhé');
    } else {
      if (actx) actx.suspend();
      if (window.YUME) YUME.setMuted(true);
      masterPlaying = false;
    }
    syncMasterBtn();
  }
  if (masterBtn) masterBtn.addEventListener('click', masterToggle);
  if (masterVol) masterVol.addEventListener('input', () => {
    masterLevel = masterVol.value / 100;
    if (masterGain && actx) masterGain.gain.setTargetAtTime(masterLevel, actx.currentTime, 0.1);
    if (window.YUME) YUME.setMasterLevel(0.9 * masterLevel);
  });

  /* ---------------- Sleep timer: fade master 10s rồi dừng ---------------- */
  let sleepTimeout = null;
  const sleepSel = document.getElementById('sleepTimer');
  function stopAllChannels() {
    CHANNELS.forEach((ch) => { if (ch.on) setChannel(ch, false, { keepPreset: true }); });
    clearPreset();
  }
  function doSleepFade() {
    showToast('Sleep timer: đang tắt dần… chúc ngủ ngon 🌙');
    const fadeSec = 10;
    if (masterGain && actx) {
      if (actx.state === 'suspended') actx.resume();
      masterGain.gain.cancelScheduledValues(actx.currentTime);
      masterGain.gain.setValueAtTime(masterGain.gain.value, actx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0, actx.currentTime + fadeSec);
    }
    if (window.YUME) YUME.fadeMaster(fadeSec);
    setTimeout(() => {
      stopAllChannels();
      if (actx) actx.suspend();
      masterPlaying = false;
      syncMasterBtn();
      if (masterGain) masterGain.gain.value = masterLevel;      /* sẵn sàng cho lần phát sau */
      if (window.YUME) YUME.setMasterLevel(0.9 * masterLevel);
      if (sleepSel) sleepSel.value = '0';
    }, fadeSec * 1000 + 200);
  }
  if (sleepSel) sleepSel.addEventListener('change', () => {
    clearTimeout(sleepTimeout);
    const mins = parseInt(sleepSel.value, 10) || 0;
    if (mins > 0) {
      sleepTimeout = setTimeout(doSleepFade, mins * 60000);
      showToast('Sleep timer: tắt sau ' + mins + ' phút');
    }
  });

  /* ---------------- Pomodoro (id=focusTimer) ---------------- */
  let focusMin = 25, breakMin = 5;
  let secondsLeft = focusMin * 60;      /* đếm ngược còn lại (giây) */
  let pomoPhase = 'focus';              /* 'focus' | 'break' */
  let pomoRunning = false, pomoInt = null;
  const ftDisplay = document.getElementById('ftDisplay');
  const ftPhase = document.getElementById('ftPhase');
  const ftStart = document.getElementById('ftStart');
  function fmt(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
  function renderPomo() {
    if (ftDisplay) ftDisplay.textContent = fmt(Math.max(0, secondsLeft));
    if (ftPhase) ftPhase.textContent = pomoPhase === 'focus' ? 'Focus' : 'Break';
    if (ftStart) ftStart.textContent = pomoRunning ? 'Pause' : 'Start';
  }
  function chime() {
    ensureCtx();
    if (!actx) return;
    [880, 1318.5].forEach((f, i) => {
      const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = actx.createGain();
      const t = actx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g); g.connect(masterGain);
      o.start(t); o.stop(t + 1.5);
    });
  }
  function pomoTick() {
    secondsLeft--;
    if (secondsLeft <= 0) {
      chime();
      if (pomoPhase === 'focus') {
        pomoPhase = 'break';
        secondsLeft = breakMin * 60;
        showToast('Hết giờ tập trung — nghỉ ' + breakMin + ' phút thôi ☕');
      } else {
        pomoPhase = 'focus';
        secondsLeft = focusMin * 60;
        pomoStop();
        showToast('Hết giờ nghỉ — sẵn sàng cho phiên mới? 🌸');
      }
    }
    renderPomo();
  }
  function pomoStop() {
    pomoRunning = false;
    clearInterval(pomoInt); pomoInt = null;
    renderPomo();
  }
  if (ftStart) ftStart.addEventListener('click', () => {
    if (pomoRunning) { pomoStop(); return; }
    pomoRunning = true;
    pomoInt = setInterval(pomoTick, 1000);
    renderPomo();
  });
  const ftReset = document.getElementById('ftReset');
  if (ftReset) ftReset.addEventListener('click', () => {
    pomoStop();
    pomoPhase = 'focus';
    secondsLeft = focusMin * 60;
    renderPomo();
  });
  document.querySelectorAll('.ft-mode').forEach((b) => b.addEventListener('click', () => {
    const parts = b.dataset.pomo.split('/');
    focusMin = parseInt(parts[0], 10); breakMin = parseInt(parts[1], 10);
    document.querySelectorAll('.ft-mode').forEach((x) => x.classList.toggle('active', x === b));
    pomoStop();
    pomoPhase = 'focus';
    secondsLeft = focusMin * 60;
    renderPomo();
  }));
  const ftCustom = document.getElementById('ftCustom');
  if (ftCustom) ftCustom.addEventListener('change', () => {
    const v = Math.max(1, Math.min(240, parseInt(ftCustom.value, 10) || 25));
    focusMin = v;
    breakMin = Math.max(1, Math.round(v / 5));
    document.querySelectorAll('.ft-mode').forEach((x) => x.classList.remove('active'));
    pomoStop();
    pomoPhase = 'focus';
    secondsLeft = focusMin * 60;
    renderPomo();
  });
  renderPomo();

  /* ---------------- Lưu mix của tôi (localStorage) ---------------- */
  const MIX_KEY = 'yume-my-mix';
  const saveBtn = document.getElementById('saveMixBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const data = { master: masterLevel, channels: {} };
    CHANNELS.forEach((ch) => { data.channels[ch.id] = { on: ch.on, level: ch.level }; });
    try {
      localStorage.setItem(MIX_KEY, JSON.stringify(data));
      showToast('Đã lưu mix của bạn 💾');
    } catch (e) { showToast('Trình duyệt không cho lưu mix'); }
  });
  function restoreMix() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(MIX_KEY) || 'null'); } catch (e) {}
    if (!data || !data.channels) return;
    CHANNELS.forEach((ch) => {
      const s = data.channels[ch.id];
      if (!s) return;
      ch.level = Math.max(0, Math.min(1, s.level || 0));
      if (ch.slider) ch.slider.value = Math.round(ch.level * 100);
      if (s.on) {   /* chỉ khôi phục TRẠNG THÁI — âm phát sau tương tác đầu tiên */
        ch.on = true;
        if (ch.card) {
          ch.card.classList.add('on');
          const head = ch.card.querySelector('.ch-head');
          if (head) head.setAttribute('aria-pressed', 'true');
        }
      }
    });
    if (typeof data.master === 'number') {
      masterLevel = data.master;
      if (masterVol) masterVol.value = Math.round(masterLevel * 100);
    }
    restoredPending = anyOn();
    if (restoredPending) {
      const badge = document.getElementById('mixBadge');
      if (badge) { badge.hidden = false; badge.textContent = 'Mix đã khôi phục — bấm Play để nghe'; }
    }
  }

  /* ---------------- Dựng giao diện: thẻ kênh + preset chips ---------------- */
  const grid = document.getElementById('channelGrid');
  CHANNELS.forEach((ch) => {
    const card = document.createElement('div');
    card.className = 'ch-card';
    card.dataset.ch = ch.id;
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'ch-head';
    head.setAttribute('aria-pressed', 'false');
    head.innerHTML = '<span class="ch-icon">' + ch.icon + '</span><span class="ch-name">' + ch.name + '</span>';
    head.addEventListener('click', () => setChannel(ch, !ch.on));
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'ch-vol';
    slider.min = '0'; slider.max = '100';
    slider.value = Math.round(ch.level * 100);
    slider.setAttribute('aria-label', ch.name + ' volume');
    slider.addEventListener('input', () => {
      ch.level = slider.value / 100;
      if (ch.on) applyLevel(ch);
      clearPreset();
    });
    card.appendChild(head);
    card.appendChild(slider);
    if (grid) grid.appendChild(card);
    ch.card = card;
    ch.slider = slider;
  });
  const presetRow = document.getElementById('presetRow');
  PRESETS.forEach((p) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'preset-chip';
    chip.dataset.preset = p.name;
    chip.textContent = p.name;
    chip.addEventListener('click', () => applyPreset(p));
    if (presetRow) presetRow.appendChild(chip);
  });

  /* ---------------- Thu gọn panel để ngắm cảnh ---------------- */
  const panel = document.getElementById('mixerPanel');
  const collapseBtn = document.getElementById('mixerCollapse');
  if (collapseBtn && panel) collapseBtn.addEventListener('click', () => {
    const collapsed = panel.classList.toggle('collapsed');
    document.body.classList.toggle('panel-collapsed', collapsed);
    collapseBtn.textContent = collapsed ? '⌃' : '⌄';
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
  });

  /* ---------------- Đồng bộ 3 nút âm thanh cũ của cảnh ----------------
     Nút Music/Rain: handler của yume.js đã xử lý âm + hình, listener
     này (đăng ký sau) chỉ phản ánh trạng thái lên thẻ kênh bridge.
     Nút Ambience: ánh xạ sang 2 kênh forest + wind của mixer. */
  document.querySelectorAll('[data-sound]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const on = btn.classList.contains('on');
      const kind = btn.dataset.sound;
      if (kind === 'music') setChannel(channelById('music'), on, { fromOldBtn: true, keepPreset: true });
      else if (kind === 'rain') setChannel(channelById('rain'), on, { fromOldBtn: true, keepPreset: true });
      else if (kind === 'ambience') {
        setChannel(channelById('forest'), on, { keepPreset: true });
        setChannel(channelById('wind'), on, { keepPreset: true });
      }
    });
  });

  restoreMix();
  syncMasterBtn();
})();
