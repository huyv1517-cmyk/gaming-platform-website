/* ============================================================
   YUME Focus — mixer 10 kênh (phong cách Defonic).
   V5: 9/10 kênh phát FILE THẬT trong thư mục audio/ qua Web Audio
   (HTMLAudioElement + MediaElementAudioSourceNode + GainNode bus
   riêng từng kênh → master gain → destination):
   - 8 kênh thiên nhiên: file đã cắt vòng lặp liền mạch, loop = true.
   - Music: playlist 6 bài piano extended theo thứ tự cố định của PO.
   - Focus Noise: giữ nguyên tổng hợp pink noise như v4.
   Kênh music + rain còn đồng bộ HÌNH với cảnh qua cầu window.YUME
   (mưa rơi, đèn nút cũ) nhưng tiếng do file của mixer phát.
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
    /* Tạo bus gain riêng cho từng kênh (v5: kênh nào cũng có bus,
       vì kênh file cũng cần gain riêng để slider chỉnh) */
    CHANNELS.forEach((ch) => {
      ch.bus = actx.createGain();
      ch.bus.gain.value = ch.level;
      ch.bus.connect(masterGain);
    });
    return actx;
  }

  /* Buffer nhiễu: white / pink (thuật toán Paul Kellet) / brown.
     V5 chỉ còn Focus Noise dùng tới, giữ nguyên như v4. */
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
  function stopNodes(nodes) {
    (nodes || []).forEach((n) => {
      try { if (n.stop) n.stop(); } catch (e) {}
      try { n.disconnect(); } catch (e) {}
    });
  }

  /* ---------------- Đồng bộ cảnh cho music + rain ----------------
     Ở v4 hai kênh này là "cầu nối": tiếng do engine của cảnh phát.
     V5 tiếng do FILE của mixer phát, nên ở đây chỉ mượn cầu
     window.YUME để bật/tắt phần HÌNH của cảnh (mưa rơi, đèn nút cũ
     sáng theo) và vặn mức âm engine cảnh về 0 — tránh hai tiếng
     trùng nhau. Mọi lệnh đều bọc try/catch + kiểm tra tồn tại,
     phòng khi yume.js thay đổi cầu nối. */
  function sceneSync(kind, on) {
    try {
      if (!window.YUME) return;
      if (kind === 'rain') {
        const already = YUME.isRainOn ? YUME.isRainOn() : null;
        if (on) {
          if (already !== true && YUME.setRain) YUME.setRain(true);
          if (YUME.setRainLevel) YUME.setRainLevel(0); /* cảnh chỉ mưa hình, tiếng mưa do file */
        } else if (already !== false && YUME.setRain) {
          YUME.setRain(false);
        }
      } else if (kind === 'music') {
        const already = YUME.isMusicOn ? YUME.isMusicOn() : null;
        if (on) {
          if (already !== true && YUME.toggleMusic) YUME.toggleMusic(true);
          if (YUME.setMusicLevel) YUME.setMusicLevel(0); /* lofi của cảnh im lặng, piano file phát */
        } else if (already !== false && YUME.toggleMusic) {
          YUME.toggleMusic(false);
        }
      }
    } catch (e) { /* cầu nối cảnh thay đổi cũng không được làm sập mixer */ }
  }

  /* ---------------- Bộ phát FILE dùng chung ----------------
     Mỗi kênh file = 1 thẻ <audio loop> + 1 MediaElementAudioSourceNode
     nối vào bus gain riêng của kênh. Phần tử audio + node nguồn chỉ
     tạo 1 lần (MediaElementSource không tạo lại được cho cùng 1 thẻ). */
  function makeFileInst(ch, file) {
    let el = null;
    function ensure() {
      if (el) return;
      el = new Audio(file);
      el.loop = true;              /* file đã cắt vòng lặp liền mạch */
      el.preload = 'auto';
      const src = actx.createMediaElementSource(el);
      src.connect(ch.bus);
    }
    return {
      start() {
        ensure();
        const p = el.play();
        if (p && p.catch) p.catch(() => {}); /* trình duyệt chặn autoplay thì bỏ qua, bấm lại sẽ chạy */
      },
      stop() { if (el) el.pause(); },
      /* Master Pause dùng: chỉ dừng file, KHÔNG đụng trạng thái cảnh/kênh */
      pauseFiles() { if (el) el.pause(); },
      state() { return !el ? 'off' : (el.paused ? 'paused' : 'playing'); },
      srcCount() { return el ? 1 : 0; }
    };
  }
  /* Kênh Rain = file mưa + đồng bộ mưa hình trong cảnh */
  function makeRainInst(ch) {
    const base = makeFileInst(ch, '../yume/audio/rain.mp3');
    return {
      start() { sceneSync('rain', true); base.start(); },
      stop() { base.stop(); sceneSync('rain', false); },
      pauseFiles() { base.pauseFiles(); },
      state() { return base.state(); },
      srcCount() { return base.srcCount(); }
    };
  }

  /* ---------------- Kênh Music: playlist piano file thật ----------------
     Thứ tự cố định do PO sắp (xen bài chậm/nhanh), hết vòng quay lại đầu.
     2 deck phát chéo: gần cuối bài, deck kia phát bài kế chồng lên và
     gain ramp chéo ~3 giây. Mỗi bài được lặp thêm MAX_LOOPS lần (phát
     lại từ đầu, cũng crossfade) trước khi chuyển bài kế tiếp. */
  const PIANO_ORDER = [2, 3, 4, 6, 5, 1];
  const PIANO_TITLES = {
    1: 'Chill Piano',
    2: 'Soft Background Piano',
    3: 'Calm Piano',
    4: 'Soft Piano',
    5: 'Piano Lounge · Sunny Cafe',
    6: 'Cinematic Chillhop'
  };
  function makeMusicInst(ch) {
    const XFADE = 3;      /* số giây crossfade khi nối bài */
    const MAX_LOOPS = 1;  /* mỗi bài lặp thêm 1 lần rồi mới chuyển bài */
    let decks = null;     /* 2 deck [{el, gain}] phát thay nhau */
    let cur = 0;          /* deck đang phát chính */
    let orderPos = 0;     /* vị trí hiện tại trong PIANO_ORDER */
    let loopCount = 0;    /* bài hiện tại đã lặp lại mấy lần */
    let playing = false;
    let paused = false;
    let fading = false;
    let fadeTimer = null;

    function makeDeck() {
      const el = new Audio();
      el.preload = 'auto';
      const src = actx.createMediaElementSource(el);
      const g = actx.createGain();
      g.gain.value = 0;
      src.connect(g);
      g.connect(ch.bus);
      el.addEventListener('timeupdate', () => onTick(el));
      el.addEventListener('ended', () => onEnded(el));
      return { el: el, gain: g };
    }
    function trackNo() { return PIANO_ORDER[orderPos]; }
    function loadDeck(d, no) {
      d.el.src = '../yume/audio/piano-' + no + '.mp3';
      try { d.el.currentTime = 0; } catch (e) {}
    }
    function playDeck(d) {
      const p = d.el.play();
      if (p && p.catch) p.catch(() => {});
    }
    /* Hiện tên bài đang phát lên thẻ Music (span .ch-track do mixer tự dựng) */
    function setLabel() {
      if (!ch.card) return;
      const span = ch.card.querySelector('.ch-track');
      if (span) span.textContent = playing ? '♪ ' + PIANO_TITLES[trackNo()] : '';
    }
    /* Bài kế: còn lượt lặp thì phát lại bài cũ, hết lượt thì sang bài kế trong PIANO_ORDER */
    function nextTrackNo() {
      if (loopCount < MAX_LOOPS) { loopCount++; return trackNo(); }
      loopCount = 0;
      orderPos = (orderPos + 1) % PIANO_ORDER.length;
      return trackNo();
    }
    function crossfadeToNext() {
      if (fading || !playing || !decks) return;
      fading = true;
      const oldD = decks[cur];
      const newD = decks[1 - cur];
      loadDeck(newD, nextTrackNo());
      playDeck(newD);
      const t = actx.currentTime;
      oldD.gain.gain.cancelScheduledValues(t);
      oldD.gain.gain.setValueAtTime(oldD.gain.gain.value, t);
      oldD.gain.gain.linearRampToValueAtTime(0, t + XFADE);
      newD.gain.gain.cancelScheduledValues(t);
      newD.gain.gain.setValueAtTime(0, t);
      newD.gain.gain.linearRampToValueAtTime(1, t + XFADE);
      cur = 1 - cur;
      setLabel();
      fadeTimer = setTimeout(() => {
        oldD.el.pause();
        fading = false;
      }, XFADE * 1000 + 150);
    }
    function onTick(el) {
      if (!playing || fading || !decks || decks[cur].el !== el) return;
      const d = el.duration;
      /* Còn ~3 giây là hết bài thì bắt đầu nối sang bài kế */
      if (d && isFinite(d) && d - el.currentTime <= XFADE + 0.3 && d - el.currentTime > 0) {
        crossfadeToNext();
      }
    }
    function onEnded(el) {
      /* Phòng hờ: crossfade chưa kịp chạy (không đọc được duration) thì chuyển thẳng */
      if (!playing || fading || !decks || decks[cur].el !== el) return;
      const oldD = decks[cur];
      const newD = decks[1 - cur];
      loadDeck(newD, nextTrackNo());
      newD.gain.gain.value = 1;
      playDeck(newD);
      oldD.gain.gain.value = 0;
      cur = 1 - cur;
      setLabel();
    }
    return {
      start() {
        if (playing && !paused) return;   /* đang phát rồi: không chồng deck */
        paused = false;
        sceneSync('music', true);
        if (!decks) {
          decks = [makeDeck(), makeDeck()];
          loadDeck(decks[0], trackNo());
          decks[0].gain.gain.value = 1;
        } else if (!fading) {
          /* Phát tiếp sau Pause: deck chính về đủ gain, deck kia tắt hẳn */
          decks[cur].gain.gain.value = 1;
          decks[1 - cur].gain.gain.value = 0;
          decks[1 - cur].el.pause();
        }
        playing = true;
        playDeck(decks[cur]);
        setLabel();
      },
      stop() {
        playing = false;
        paused = false;
        fading = false;
        clearTimeout(fadeTimer);
        if (decks) decks.forEach((d) => d.el.pause());
        sceneSync('music', false);
        setLabel();
      },
      /* Master Pause dùng: chỉ dừng file, giữ nguyên vị trí playlist */
      pauseFiles() { paused = true; if (decks) decks.forEach((d) => d.el.pause()); },
      state() {
        if (!playing) return 'off';
        if (paused || !decks || decks.every((d) => d.el.paused)) return 'paused';
        return 'playing';
      },
      srcCount() { return decks ? decks.filter((d) => !d.el.paused).length : 0; }
    };
  }

  /* ---------------- Định nghĩa 10 kênh ----------------
     Mỗi kênh: build(ctx, out, ch) → { start, stop, setLevel?, pauseFiles? }
     out là GainNode bus riêng của kênh. */
  const CHANNELS = [
    {
      id: 'music', name: 'Music', icon: '🎵', level: 0.5,
      build(c, out, ch) { return makeMusicInst(ch); }
    },
    {
      id: 'rain', name: 'Rain', icon: '🌧️', level: 0.6,
      build(c, out, ch) { return makeRainInst(ch); }
    },
    {
      id: 'ocean', name: 'Ocean', icon: '🌊', level: 0.6,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/ocean.mp3'); }
    },
    {
      id: 'forest', name: 'Forest', icon: '🌲', level: 0.55,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/forest.mp3'); }
    },
    {
      id: 'wind', name: 'Wind', icon: '💨', level: 0.5,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/wind.mp3'); }
    },
    {
      id: 'thunder', name: 'Thunder', icon: '⛈️', level: 0.5,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/thunder.mp3'); }
    },
    {
      id: 'fire', name: 'Campfire', icon: '🔥', level: 0.55,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/fire.mp3'); }
    },
    {
      id: 'crickets', name: 'Crickets', icon: '🦗', level: 0.5,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/crickets.mp3'); }
    },
    {
      id: 'stream', name: 'Stream', icon: '💧', level: 0.5,
      build(c, out, ch) { return makeFileInst(ch, '../yume/audio/stream.mp3'); }
    },
    {
      id: 'noise', name: 'Focus Noise', icon: '🎧', level: 0.55,
      build(c, out) {
        let nodes = [];
        let running = false;
        return {
          start() {
            if (running) return;   /* áp preset/Play nhiều lần không cộng lớp noise */
            running = true;
            const src = noiseSrc('pink', 3);               /* pink noise êm, át tạp âm */
            const lp = filt('lowpass', 1200, 0.4);
            src.connect(lp); lp.connect(out);
            src.start();
            nodes = [src, lp];
          },
          stop() { running = false; stopNodes(nodes); nodes = []; },
          pauseFiles() { /* Master Pause suspend AudioContext là đủ, một nguồn duy nhất */ },
          state() {
            if (!running) return 'off';
            return (actx && actx.state === 'running') ? 'playing' : 'held';
          },
          srcCount() { return running ? 1 : 0; }
        };
      }
    }
  ];
  CHANNELS.forEach((ch) => { ch.on = false; ch.inst = null; ch.bus = null; ch.card = null; ch.slider = null; });

  function channelById(id) { return CHANNELS.find((ch) => ch.id === id); }

  /* Bật/tắt 1 kênh + áp mức âm lượng. fromOldBtn = đồng bộ từ nút cũ:
     với kênh tổng hợp của cảnh (v4) thì nút cũ đã xử lý âm rồi nên
     không start/stop lại; v5 nút cũ đi qua đường riêng (xem cuối file). */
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
      if (!ch.inst) { ch.inst = ch.build(actx, ch.bus, ch); ch.inst._ch = ch; }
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
    /* V5: kênh nào cũng có bus gain riêng — slider chỉ việc vặn bus */
    if (ch.bus && actx) {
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
    const badge = document.getElementById('mixBadge');
    if (badge) badge.hidden = true;
    restoredPending = false;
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
      if (!anyOn()) showToast('Pick a sound channel to begin');
    } else {
      /* V5: dừng cả các thẻ <audio> đang phát file — nếu chỉ suspend
         AudioContext thì file vẫn chạy ngầm và lệch vị trí khi mở lại */
      CHANNELS.forEach((ch) => { if (ch.on && ch.inst && ch.inst.pauseFiles) ch.inst.pauseFiles(); });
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
    showToast('Sleep timer: fading out… good night 🌙');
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
      showToast('Sleep timer: off in ' + mins + ' min');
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
        showToast('Focus done — take a ' + breakMin + ' min break ☕');
      } else {
        pomoPhase = 'focus';
        secondsLeft = focusMin * 60;
        pomoStop();
        showToast('Break over — ready for a new session? 🌸');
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
    if (typeof syncPomoFields === 'function') syncPomoFields();
    document.querySelectorAll('.ft-mode').forEach((x) => x.classList.toggle('active', x === b));
    pomoStop();
    pomoPhase = 'focus';
    secondsLeft = focusMin * 60;
    renderPomo();
  }));
  const ftFocus = document.getElementById('ftFocusMin');
  const ftBreak = document.getElementById('ftBreakMin');
  function syncPomoFields() {
    if (ftFocus) ftFocus.value = focusMin;
    if (ftBreak) ftBreak.value = breakMin;
  }
  function onPomoField() {
    const fv = parseInt(ftFocus && ftFocus.value, 10);
    const bv = parseInt(ftBreak && ftBreak.value, 10);
    if (!(fv >= 1 && fv <= 240) || !(bv >= 1 && bv <= 120)) {
      showToast('Focus 1–240 min, Break 1–120 min');
      syncPomoFields();
      return;
    }
    focusMin = fv; breakMin = bv;
    document.querySelectorAll('.ft-mode').forEach((x) =>
      x.classList.toggle('active', x.dataset.pomo === fv + '/' + bv));
    if (!pomoRunning) {
      pomoPhase = 'focus';
      secondsLeft = focusMin * 60;
      renderPomo();
    }
  }
  if (ftFocus) ftFocus.addEventListener('change', onPomoField);
  if (ftBreak) ftBreak.addEventListener('change', onPomoField);
  syncPomoFields();
  renderPomo();

  /* ---------------- Lưu mix của tôi (localStorage) ---------------- */
  const MIX_KEY = 'yume-my-mix';
  const saveBtn = document.getElementById('saveMixBtn');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const data = { master: masterLevel, channels: {} };
    CHANNELS.forEach((ch) => { data.channels[ch.id] = { on: ch.on, level: ch.level }; });
    try {
      localStorage.setItem(MIX_KEY, JSON.stringify(data));
      showToast('Your mix is saved 💾');
    } catch (e) { showToast('The browser blocked saving the mix'); }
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
      if (badge) { badge.hidden = false; badge.textContent = 'Mix restored — press Play to listen'; }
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
    if (ch.id === 'music') {
      /* Dòng nhỏ dưới slider của thẻ Music: tên bài piano đang phát */
      const track = document.createElement('span');
      track.className = 'ch-track';
      card.appendChild(track);
    }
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
     Handler của yume.js (đăng ký trước) xử lý engine của cảnh; listener
     này (đăng ký sau) phản ánh trạng thái lên thẻ kênh của mixer.
     V5 khác v4: music/rain KHÔNG còn dùng fromOldBtn nữa — nút cũ nay
     cũng bật/tắt luôn FILE của mixer (sceneSync trong kênh sẽ tắt
     tiếng engine cảnh để không phát trùng). Ambience giữ nguyên:
     ánh xạ sang 2 kênh forest + wind của mixer. */
  document.querySelectorAll('[data-sound]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const on = btn.classList.contains('on');
      const kind = btn.dataset.sound;
      if (kind === 'music') setChannel(channelById('music'), on, { keepPreset: true });
      else if (kind === 'rain') setChannel(channelById('rain'), on, { keepPreset: true });
      else if (kind === 'ambience') {
        setChannel(channelById('forest'), on, { keepPreset: true });
        setChannel(channelById('wind'), on, { keepPreset: true });
      }
    });
  });

  /* Chẩn đoán nguồn đang phát từng kênh (QA lỗi trùng lớp audio) */
  /* Counter = trạng thái PHÁT THẬT, không phải node còn tồn tại:
     playing = đang ra tiếng; paused = file đã pause; held = nguồn
     noise còn giữ nhưng AudioContext đang suspended (im lặng);
     sources = số nguồn đang phát thật của kênh. */
  window.__yumeSources = function () {
    const out = {
      ctx: actx ? actx.state : 'none',
      masterPlaying: masterPlaying,
      masterGain: masterGain ? +masterGain.gain.value.toFixed(2) : null,
      channels: {}
    };
    CHANNELS.forEach((ch) => {
      const st = ch.inst && ch.inst.state ? ch.inst.state() : 'off';
      out.channels[ch.id] = {
        on: ch.on,
        state: st,
        sources: st === 'playing' && ch.inst.srcCount ? ch.inst.srcCount() : 0
      };
    });
    return out;
  };

  /* Móc test cho QA: áp preset + master toggle từ bên ngoài */
  window.__yumeTest = {
    preset: function (name) {
      const p = PRESETS.find((x) => x.name === name);
      if (p) applyPreset(p);
    },
    master: masterToggle,
    sources: window.__yumeSources,
    playing: function () { return masterPlaying; }
  };

  restoreMix();
  syncMasterBtn();
})();
