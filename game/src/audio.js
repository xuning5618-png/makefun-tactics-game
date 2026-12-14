// Ashen Banner — synthesized WebAudio sound effects. No audio assets.
(function () {
  'use strict';
  var AB = window.AB = window.AB || {};
  var ctx = null;
  var master = null;

  AB.muted = false;
  try { AB.muted = localStorage.getItem('ashen-banner-muted') === '1'; } catch (e) { /* private mode */ }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  // One enveloped oscillator note.
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (AB.muted || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  // Filtered noise burst for impacts and whooshes.
  function noise(dur, vol, cutoff, delay) {
    if (AB.muted || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = cutoff || 1200;
    var g = ctx.createGain(); g.gain.value = vol || 0.25;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t);
  }

  AB.sfx = {
    select: function () { tone(660, 0.07, 'triangle', 0.12); },
    move:   function () { noise(0.12, 0.08, 700); tone(220, 0.1, 'sine', 0.06, 180); },
    cursor: function () { tone(880, 0.04, 'square', 0.04); },
    sword:  function () { noise(0.16, 0.3, 3200); tone(1400, 0.14, 'sawtooth', 0.08, 300); },
    bow:    function () { noise(0.2, 0.16, 2400); tone(900, 0.18, 'triangle', 0.08, 1400); },
    magic:  function () { tone(520, 0.3, 'sine', 0.16, 1240); tone(780, 0.3, 'triangle', 0.1, 1560, 0.05); },
    heal:   function () { tone(523, 0.25, 'sine', 0.14); tone(659, 0.25, 'sine', 0.14, null, 0.1); tone(784, 0.35, 'sine', 0.14, null, 0.2); },
    hurt:   function () { tone(180, 0.16, 'square', 0.14, 90); noise(0.1, 0.18, 900); },
    miss:   function () { noise(0.18, 0.12, 1800); },
    crit:   function () { tone(1560, 0.22, 'sawtooth', 0.16, 620); noise(0.22, 0.32, 3600); },
    die:    function () { tone(320, 0.5, 'triangle', 0.18, 60); noise(0.4, 0.14, 500); },
    levelup: function () {
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.15, null, i * 0.11); });
    },
    turn:   function () { tone(392, 0.16, 'triangle', 0.14); tone(523, 0.22, 'triangle', 0.14, null, 0.12); },
    enemy:  function () { tone(196, 0.2, 'sawtooth', 0.1); tone(185, 0.3, 'sawtooth', 0.1, null, 0.14); },
    win:    function () {
      [523, 659, 784, 1046, 784, 1046].forEach(function (f, i) { tone(f, 0.34, 'triangle', 0.16, null, i * 0.14); });
    },
    lose:   function () {
      [392, 370, 349, 262].forEach(function (f, i) { tone(f, 0.42, 'triangle', 0.16, null, i * 0.2); });
    },
    denied: function () { tone(160, 0.12, 'square', 0.1, 120); },
    shield: function () { tone(330, 0.22, 'triangle', 0.14, 440); noise(0.14, 0.1, 1000); },
    nova:   function () { noise(0.45, 0.34, 900); tone(90, 0.45, 'sine', 0.3, 45); tone(740, 0.3, 'sawtooth', 0.07, 180); }
  };

  AB.toggleMute = function () {
    AB.muted = !AB.muted;
    try { localStorage.setItem('ashen-banner-muted', AB.muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (!AB.muted) AB.sfx.select();
    return AB.muted;
  };

  // Browsers require a user gesture before audio can start.
  AB.unlockAudio = function () { ensure(); };
})();
