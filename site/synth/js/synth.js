/* ============================================================
   NEON SYNTH LAB — toàn bộ âm thanh tự sinh bằng Web Audio API
   1) Hero kinetic   2) Visualizer (AnalyserNode)
   3) Bàn phím synth 24 phím   4) Drum pads tự sinh
   5) Step sequencer 16 bước x 4 hàng
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Hằng số ---------- */
  var TONG_SO_PHIM = 24;          // 24 phím = 2 octave (quãng tám) từ C4
  var NOT_GOC = 60;               // MIDI của C4
  var SO_BUOC = 16;               // sequencer 16 bước
  var TEN_HANG = ['kick', 'snare', 'hihat', 'lead'];

  /* ---------- Trạng thái audio (khởi tạo lười khi tương tác đầu) ---------- */
  var actx = null;        // AudioContext
  var master = null;      // gain tổng -> analyser -> loa
  var analyser = null;    // AnalyserNode cho visualizer
  var delaySend = null;   // bus gửi vào delay
  var noiseBuffer = null; // buffer noise dùng chung cho trống
  var delayOn = false;

  function ensureAudio() {
    if (actx) {
      if (actx.state === 'suspended') actx.resume();
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();

    master = actx.createGain();
    master.gain.value = (parseFloat(ui.volume.value) / 100) * 0.9;

    analyser = actx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.82;

    master.connect(analyser);
    analyser.connect(actx.destination);

    // Delay dạng feedback: send -> delay -> lọc trầm -> quay lại delay, và ra master
    delaySend = actx.createGain();
    delaySend.gain.value = 0;
    var delayNode = actx.createDelay(1.0);
    delayNode.delayTime.value = 0.28;
    var feedback = actx.createGain();
    feedback.gain.value = 0.36;
    var dampen = actx.createBiquadFilter();
    dampen.type = 'lowpass';
    dampen.frequency.value = 2400;
    var delayOut = actx.createGain();
    delayOut.gain.value = 0.55;
    delaySend.connect(delayNode);
    delayNode.connect(dampen);
    dampen.connect(feedback);
    feedback.connect(delayNode);
    delayNode.connect(delayOut);
    delayOut.connect(master);

    // Buffer noise 2 giây dùng cho trống
    var len = actx.sampleRate * 2;
    noiseBuffer = actx.createBuffer(1, len, actx.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    document.getElementById('vizHint').classList.add('gone');
  }

  /* ---------- Tham chiếu giao diện ---------- */
  var ui = {
    wave: document.getElementById('waveSelect'),
    attack: document.getElementById('attackRange'),
    decay: document.getElementById('decayRange'),
    volume: document.getElementById('volumeRange'),
    attackVal: document.getElementById('attackVal'),
    decayVal: document.getElementById('decayVal'),
    volumeVal: document.getElementById('volumeVal'),
    delayToggle: document.getElementById('delayToggle'),
    keys: document.getElementById('keys'),
    bpm: document.getElementById('bpmRange'),
    bpmVal: document.getElementById('bpmVal'),
    btnPlay: document.getElementById('btnPlaySeq'),
    seqGrid: document.getElementById('seqGrid')
  };

  /* ============================================================
     1) HERO KINETIC — tách tiêu đề thành từng chữ để nảy sóng
     ============================================================ */
  (function buildHero() {
    var title = document.getElementById('heroTitle');
    var text = 'NEON SYNTH LAB';
    text.split('').forEach(function (ch, i) {
      var s = document.createElement('span');
      s.className = 'ch' + (ch === ' ' ? ' space' : '');
      s.style.setProperty('--i', i);
      s.innerHTML = ch === ' ' ? '&nbsp;' : ch;
      title.appendChild(s);
    });
  })();

  /* ============================================================
     2) VISUALIZER — sóng âm + cột tần số neon trên canvas
     ============================================================ */
  var viz = document.getElementById('vizCanvas');
  var vctx = viz.getContext('2d');
  function vizSize() {
    var r = viz.getBoundingClientRect();
    viz.width = Math.max(300, Math.floor(r.width));
    viz.height = Math.max(100, Math.floor(r.height));
  }
  window.addEventListener('resize', vizSize);
  vizSize();

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawViz(t) {
    requestAnimationFrame(drawViz);
    var W = viz.width, H = viz.height;
    vctx.clearRect(0, 0, W, H);

    if (!analyser) {
      // Chưa có tiếng: vẽ sóng trang trí chạy nhẹ
      vctx.beginPath();
      for (var x = 0; x < W; x += 4) {
        var y = H / 2 + Math.sin(x * 0.02 + t * 0.0012) * 16 * Math.sin(x * 0.003 + t * 0.0006);
        if (x === 0) vctx.moveTo(x, y); else vctx.lineTo(x, y);
      }
      vctx.strokeStyle = 'rgba(34,211,238,.55)';
      vctx.lineWidth = 2;
      vctx.stroke();
      return;
    }

    // Cột tần số (frequency bars) neon hồng -> cyan
    var freq = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(freq);
    var bars = 56, bw = W / bars;
    for (var i = 0; i < bars; i++) {
      var v = freq[Math.floor(i * freq.length / bars / 1.6)] / 255;
      var h = Math.max(3, v * (H - 26));
      var grad = vctx.createLinearGradient(0, H, 0, H - h);
      grad.addColorStop(0, '#ff2d95');
      grad.addColorStop(1, '#22d3ee');
      vctx.fillStyle = grad;
      vctx.fillRect(i * bw + 1.5, H - h, bw - 3, h);
    }

    // Đường sóng (waveform) phủ lên trên
    var wave = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(wave);
    vctx.beginPath();
    var step = Math.ceil(wave.length / W);
    for (var j = 0; j < wave.length; j += step) {
      var px = (j / wave.length) * W;
      var py = (wave[j] / 255) * H;
      if (j === 0) vctx.moveTo(px, py); else vctx.lineTo(px, py);
    }
    vctx.strokeStyle = 'rgba(255,255,255,.9)';
    vctx.lineWidth = 1.6;
    vctx.shadowColor = 'rgba(34,211,238,.9)';
    vctx.shadowBlur = reduceMotion ? 0 : 8;
    vctx.stroke();
    vctx.shadowBlur = 0;
  }
  requestAnimationFrame(drawViz);

  /* ============================================================
     3) BÀN PHÍM SYNTH — 24 phím sinh bằng JS
     Ánh xạ phím máy tính (mỗi phím vật lý = 1 nốt duy nhất):
       Hàng dưới A W S E D F T G Y H U J K O L P ; -> C4..E5
       Hàng trên Q 2 3 4 5 6 7                    -> F5..B5
     ============================================================ */
  var KEYMAP = {
    a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10,
    j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16,
    q: 17, '2': 18, '3': 19, '4': 20, '5': 21, '6': 22, '7': 23
  };
  var KEY_LABEL = {};
  Object.keys(KEYMAP).forEach(function (k) { KEY_LABEL[KEYMAP[k]] = k.toUpperCase(); });

  var keyEls = []; // phần tử phím theo độ lệch bán cung 0..23

  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function playNote(midi, when, vel) {
    if (!actx) return;
    var t = when || actx.currentTime;
    var attack = parseFloat(ui.attack.value);
    var decay = parseFloat(ui.decay.value);
    var osc = actx.createOscillator();
    osc.type = ui.wave.value; // sine / square / sawtooth / triangle
    osc.frequency.value = midiToFreq(midi);
    var g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel || 0.5, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    osc.connect(g);
    g.connect(master);
    g.connect(delaySend);
    osc.start(t);
    osc.stop(t + attack + decay + 0.05);
  }

  function flashKey(offset) {
    var el = keyEls[offset];
    if (!el) return;
    el.classList.add('active');
    var hold = Math.min(900, (parseFloat(ui.attack.value) + parseFloat(ui.decay.value)) * 1000);
    setTimeout(function () { el.classList.remove('active'); }, Math.max(140, hold * 0.6));
  }

  (function buildKeys() {
    var DEN = [1, 3, 6, 8, 10]; // các bán cung là phím đen trong 1 octave
    var soTrang = 0;
    for (var i = 0; i < TONG_SO_PHIM; i++) {
      var midi = NOT_GOC + i;
      var isBlack = DEN.indexOf(midi % 12) !== -1;
      var el = document.createElement('div');
      el.dataset.offset = i;
      if (isBlack) {
        // Phím đen: định vị tuyệt đối, nằm giữa phím trắng trước và sau
        var whiteW = 100 / 14;         // 14 phím trắng trong 2 octave
        var blackW = whiteW * 0.62;
        el.className = 'key-black';
        el.style.width = blackW + '%';
        el.style.left = (soTrang * whiteW - blackW / 2) + '%';
      } else {
        el.className = 'key-white';
        soTrang++;
      }
      var lab = document.createElement('span');
      lab.className = 'key-label';
      lab.textContent = KEY_LABEL[i] || '';
      el.appendChild(lab);
      el.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        ensureAudio();
        var off = parseInt(this.dataset.offset, 10);
        playNote(NOT_GOC + off);
        flashKey(off);
      });
      ui.keys.appendChild(el);
      keyEls[i] = el;
    }
  })();

  // Chơi bằng bàn phím máy tính
  document.addEventListener('keydown', function (e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'SELECT' || tag === 'TEXTAREA') return;
    var k = e.key.toLowerCase();
    if (k in KEYMAP) {
      ensureAudio();
      var off = KEYMAP[k];
      playNote(NOT_GOC + off);
      flashKey(off);
    }
  });

  /* ---------- Điều khiển synth ---------- */
  function refreshLabels() {
    ui.attackVal.textContent = parseFloat(ui.attack.value).toFixed(2) + 's';
    ui.decayVal.textContent = parseFloat(ui.decay.value).toFixed(2) + 's';
    ui.volumeVal.textContent = ui.volume.value + '%';
  }
  ui.attack.addEventListener('input', refreshLabels);
  ui.decay.addEventListener('input', refreshLabels);
  ui.volume.addEventListener('input', function () {
    refreshLabels();
    if (master) master.gain.value = (parseFloat(ui.volume.value) / 100) * 0.9;
  });
  refreshLabels();

  ui.delayToggle.addEventListener('click', function () {
    ensureAudio();
    delayOn = !delayOn;
    this.classList.toggle('on', delayOn);
    this.textContent = delayOn ? 'ON' : 'OFF';
    this.setAttribute('aria-pressed', delayOn ? 'true' : 'false');
    if (delaySend) delaySend.gain.setTargetAtTime(delayOn ? 0.4 : 0, actx.currentTime, 0.05);
  });

  /* ============================================================
     4) DRUM PADS — trống tự sinh bằng oscillator + noise
     ============================================================ */
  function noiseSource(t, dur) {
    var src = actx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.start(t);
    src.stop(t + dur + 0.05);
    return src;
  }
  function playKick(t) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(47, t + 0.11);
    g.gain.setValueAtTime(0.95, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.3);
  }
  function playSnare(t) {
    var n = noiseSource(t, 0.2), bp = actx.createBiquadFilter(), g = actx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    n.connect(bp); bp.connect(g); g.connect(master);
    var o = actx.createOscillator(), og = actx.createGain();
    o.type = 'triangle'; o.frequency.value = 192;
    og.gain.setValueAtTime(0.4, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(og); og.connect(master);
    o.start(t); o.stop(t + 0.1);
  }
  function playHihat(t) {
    var n = noiseSource(t, 0.06), hp = actx.createBiquadFilter(), g = actx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 7600;
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    n.connect(hp); hp.connect(g); g.connect(master);
  }
  function playClap(t) {
    var n = noiseSource(t, 0.3), bp = actx.createBiquadFilter(), g = actx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 1.6;
    // 3 nhịp vỗ nhanh rồi đuôi dài — đặc trưng tiếng clap
    [0, 0.021, 0.043].forEach(function (dt) {
      g.gain.setValueAtTime(0.75, t + dt);
      g.gain.exponentialRampToValueAtTime(0.12, t + dt + 0.018);
    });
    g.gain.setValueAtTime(0.7, t + 0.065);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    n.connect(bp); bp.connect(g); g.connect(master);
  }
  function playTom(t) {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(186, t);
    o.frequency.exponentialRampToValueAtTime(94, t + 0.18);
    g.gain.setValueAtTime(0.65, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.32);
  }
  function playCymbal(t) {
    var n = noiseSource(t, 1.2), hp = actx.createBiquadFilter(), g = actx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 6200;
    g.gain.setValueAtTime(0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    n.connect(hp); hp.connect(g); g.connect(master);
  }
  var DRUMS = { kick: playKick, snare: playSnare, hihat: playHihat, clap: playClap, tom: playTom, cymbal: playCymbal };
  function playDrum(name, when) {
    if (!actx || !DRUMS[name]) return;
    DRUMS[name](when || actx.currentTime);
  }

  document.querySelectorAll('.pad').forEach(function (pad) {
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      ensureAudio();
      playDrum(this.dataset.drum);
      var el = this;
      el.classList.add('hit');
      setTimeout(function () { el.classList.remove('hit'); }, 160);
    });
  });

  /* ============================================================
     5) STEP SEQUENCER — lưới 16 bước x 4 hàng, lịch phát lookahead
     ============================================================ */
  // Bassline cho hàng lead: nốt cố định theo bước (A minor, MIDI)
  var LEAD_NOTES = [45, 45, 57, 45, 48, 48, 45, 45, 43, 43, 55, 43, 50, 50, 52, 52];

  var grid = [];      // grid[row][step] = true/false
  var cellEls = [];   // phần tử ô tương ứng
  for (var r = 0; r < 4; r++) { grid.push(new Array(SO_BUOC).fill(false)); cellEls.push([]); }

  (function buildSeq() {
    for (var row = 0; row < 4; row++) {
      var rowEl = document.createElement('div');
      rowEl.className = 'seq-row';
      for (var s = 0; s < SO_BUOC; s++) {
        var c = document.createElement('button');
        c.type = 'button';
        c.className = 'seq-cell' + (s % 4 === 0 ? ' beat' : '');
        c.dataset.row = row;
        c.dataset.step = s;
        c.setAttribute('aria-label', TEN_HANG[row] + ' step ' + (s + 1));
        c.addEventListener('click', function () {
          var rr = parseInt(this.dataset.row, 10), ss = parseInt(this.dataset.step, 10);
          grid[rr][ss] = !grid[rr][ss];
          this.classList.toggle('on', grid[rr][ss]);
          // Nghe thử ngay khi bật ô
          if (grid[rr][ss]) {
            ensureAudio();
            if (rr === 3) playLead(LEAD_NOTES[ss], actx.currentTime);
            else playDrum(TEN_HANG[rr]);
          }
        });
        rowEl.appendChild(c);
        cellEls[row][s] = c;
      }
      ui.seqGrid.appendChild(rowEl);
    }
  })();

  function playLead(midi, t) {
    if (!actx) return;
    var o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.value = midiToFreq(midi);
    f.type = 'lowpass'; f.frequency.value = 720; f.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(f); f.connect(g); g.connect(master); g.connect(delaySend);
    o.start(t); o.stop(t + 0.3);
  }

  function paintGrid() {
    for (var row = 0; row < 4; row++)
      for (var s = 0; s < SO_BUOC; s++)
        cellEls[row][s].classList.toggle('on', !!grid[row][s]);
  }
  function clearNow() {
    document.querySelectorAll('.seq-cell.now').forEach(function (el) { el.classList.remove('now'); });
  }
  function highlightStep(s) {
    clearNow();
    for (var row = 0; row < 4; row++) cellEls[row][s].classList.add('now');
  }

  // Bộ máy sequencer: hẹn giờ lookahead để nhịp chắc, không trôi
  var sequencer = {
    playing: false,
    step: 0,
    nextTime: 0,
    timer: null
  };
  function stepDur() { return 60 / parseFloat(ui.bpm.value) / 4; } // 1 ô = nốt móc tư (16th)

  function scheduleStep(s, t) {
    if (grid[0][s]) playDrum('kick', t);
    if (grid[1][s]) playDrum('snare', t);
    if (grid[2][s]) playDrum('hihat', t);
    if (grid[3][s]) playLead(LEAD_NOTES[s], t);
    var delayMs = Math.max(0, (t - actx.currentTime) * 1000);
    setTimeout(function () { if (sequencer.playing) highlightStep(s); }, delayMs);
  }
  function schedulerTick() {
    while (sequencer.nextTime < actx.currentTime + 0.12) {
      scheduleStep(sequencer.step, sequencer.nextTime);
      sequencer.nextTime += stepDur();
      sequencer.step = (sequencer.step + 1) % SO_BUOC;
    }
  }
  function startSeq() {
    ensureAudio();
    if (!actx) return;
    sequencer.playing = true;
    sequencer.step = 0;
    sequencer.nextTime = actx.currentTime + 0.06;
    sequencer.timer = setInterval(schedulerTick, 25);
    ui.btnPlay.innerHTML = '&#10074;&#10074; STOP';
    ui.btnPlay.classList.add('playing');
    document.body.classList.add('playing');
  }
  function stopSeq() {
    sequencer.playing = false;
    if (sequencer.timer) clearInterval(sequencer.timer);
    sequencer.timer = null;
    ui.btnPlay.innerHTML = '&#9654; PLAY';
    ui.btnPlay.classList.remove('playing');
    document.body.classList.remove('playing');
    clearNow();
  }
  ui.btnPlay.addEventListener('click', function () {
    if (sequencer.playing) stopSeq(); else startSeq();
  });
  ui.bpm.addEventListener('input', function () { ui.bpmVal.textContent = ui.bpm.value; });

  /* ---------- Preset beat + Clear ---------- */
  function applyPreset(bpm, rows) {
    for (var row = 0; row < 4; row++)
      for (var s = 0; s < SO_BUOC; s++)
        grid[row][s] = rows[row].indexOf(s) !== -1;
    ui.bpm.value = bpm;
    ui.bpmVal.textContent = bpm;
    paintGrid();
  }
  document.getElementById('btnPresetHouse').addEventListener('click', function () {
    applyPreset(124, [
      [0, 4, 8, 12],          // kick: four-on-the-floor
      [4, 12],                // snare
      [2, 6, 10, 14, 15],     // hihat: offbeat
      [0, 3, 6, 8, 11, 14]    // lead bassline
    ]);
  });
  document.getElementById('btnPresetHiphop').addEventListener('click', function () {
    applyPreset(90, [
      [0, 7, 10],             // kick: lệch nhịp kiểu boom-bap
      [4, 12],                // snare
      [0, 2, 4, 6, 8, 10, 12, 14, 15], // hihat dày
      [0, 6, 10]              // lead thưa
    ]);
  });
  document.getElementById('btnClearSeq').addEventListener('click', function () {
    for (var row = 0; row < 4; row++) grid[row].fill(false);
    paintGrid();
  });

  // Nạp sẵn preset House để bấm Play là có nhạc ngay
  applyPreset(122, [
    [0, 4, 8, 12],
    [4, 12],
    [2, 6, 10, 14],
    [0, 3, 6, 8, 11, 14]
  ]);
  ui.bpmVal.textContent = ui.bpm.value;
})();
