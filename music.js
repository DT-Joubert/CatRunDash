// Cat Run Dash: original soundtrack and sound effects, synthesised live with Web Audio.
(function () {
  // Melodies are scale steps, one per half beat, over four bars. null = rest.
  const _ = null;
  const SONGS = [
    { key: 60, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 4, 5, 3], lead: 'square', arp: 'triangle',
      A: [4, _, 2, 4, _, 7, _, 4, 6, _, 4, 6, _, 8, 6, _, 7, _, 5, 7, _, 9, _, 7, 5, _, 5, 4, 3, _, 1, _],
      B: [9, 9, _, 7, 9, _, 11, _, 8, 8, _, 6, 8, _, 11, _, 7, 7, _, 5, 7, _, 9, 8, 7, _, 5, _, 7, 8, 9, _] },
    { key: 57, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 4], lead: 'sawtooth', arp: 'square',
      A: [7, _, _, 7, 6, _, 4, _, 5, _, _, 7, 5, _, 3, _, 6, _, _, 8, 6, _, 5, _, 4, 5, 6, _, 4, _, 2, _],
      B: [11, _, 9, _, 11, _, 14, _, 12, _, 10, _, 12, _, 10, 9, 8, _, 10, _, 13, _, 10, _, 11, 10, 9, 8, 7, _, 8, _] },
    { key: 62, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], lead: 'sawtooth', arp: 'sawtooth',
      A: [7, 7, _, 7, 9, _, 8, 7, 5, 5, _, 5, 7, _, 9, _, 9, 9, _, 11, 9, _, 7, _, 8, _, 6, _, 8, 9, 8, 6],
      B: [14, _, 11, 14, _, 11, 9, _, 12, _, 9, 12, _, 9, 7, _, 11, _, 9, 11, _, 13, 14, _, 13, _, 11, _, 10, 8, 6, _] },
    { key: 65, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 3, 1, 4], lead: 'triangle', arp: 'square',
      A: [4, _, 4, 5, 4, _, 2, _, 5, _, 5, 7, 5, _, 3, _, 5, _, 3, _, 5, 7, 8, _, 6, _, 4, _, 6, 8, 6, _],
      B: [7, _, 9, _, 11, 9, 7, _, 7, _, 10, _, 12, 10, 7, _, 8, _, 10, _, 12, 10, 8, _, 11, 10, 9, 8, 6, _, 4, _] },
    { key: 55, scale: [0, 2, 4, 5, 7, 9, 11], chords: [5, 3, 0, 4], lead: 'square', arp: 'triangle',
      A: [9, _, 7, _, 5, _, 7, _, 7, _, 5, _, 3, _, 5, _, 7, _, 4, _, 7, _, 9, _, 8, _, _, 6, 4, _, 6, _],
      B: [12, _, 11, 9, _, 9, 11, _, 10, _, 9, 7, _, 7, 9, _, 11, _, 9, 7, _, 9, 11, _, 13, _, 11, _, 8, 9, 11, _] },
    { key: 59, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, 5, 6], lead: 'square', arp: 'sawtooth',
      A: [0, 7, _, 7, 4, _, 2, _, 0, 7, _, 9, 7, _, 4, _, 5, 9, _, 9, 7, _, 5, _, 6, 8, _, 10, 8, _, 6, 8],
      B: [14, _, 14, 11, _, 9, 11, _, 14, _, 16, 14, _, 11, 9, 7, 12, _, 12, 9, _, 12, 14, _, 13, _, 10, 13, _, 15, 13, _] }
  ];
  // Which layers play in each 8-beat phrase: 0 light, 1 groove, 2 melody A, 3 melody B at full energy.
  const FORM = [0, 1, 2, 2, 3, 3, 1, 2, 2, 0, 1, 3, 3, 2, 2, 3, 3, 1, 2, 3, 3, 3, 3, 3];

  let ac, master, noise, run = null, muted = false;

  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.8;
    master.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ac.resume().catch(() => {});
  }
  function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.02); }

  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function tone(out, t, midi, dur, type, vol, cut, detune) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = type; o.frequency.value = hz(midi); o.detune.value = detune || 0;
    f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function hit(out, t, dur, vol, type, freq) {
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  function sweep(out, t, from, to, dur, vol, type) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }

  function playStep(r, n, t) {
    const S = r.song, spb = 60 / r.bpm, s16 = n % 16, bar = Math.floor(n / 16), out = r.bus;
    const e = FORM[Math.floor(n / 32) % FORM.length];
    const deg = i => S.key + S.scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
    const ch = S.chords[bar % 4];
    if (n % 4 === 0) {
      sweep(out, t, 155, 44, 0.24, e ? 0.75 : 0.5);
      r.duck.gain.cancelScheduledValues(t); r.duck.gain.setValueAtTime(0.35, t); r.duck.gain.linearRampToValueAtTime(1, t + spb * 0.6);
    }
    if (e && n % 8 === 4) { hit(out, t, 0.17, 0.32, 'bandpass', 1700); }
    if (e && n % 4 === 2) hit(out, t, 0.09, 0.15, 'highpass', 8000);
    if (e > 1 && n % 2 === 1) hit(out, t, 0.03, 0.06, 'highpass', 9500);
    if (n % 128 === 0 && n) hit(out, t, 1.2, 0.16, 'highpass', 5000);
    if (n % 32 >= 28 && e) hit(out, t, 0.09, 0.07 + 0.04 * (n % 4), 'bandpass', 1500 + 300 * (n % 4));
    if (n % 2 === 0) tone(r.duck, t, deg(ch) - 24 + (n % 8 === 6 ? 12 : 0), spb * 0.42, 'sawtooth', 0.22, e > 1 ? 900 : 480);
    if (s16 === 0) [0, 2, 4].forEach((k, i) => tone(r.duck, t, deg(ch + k), spb * 3.9, 'sawtooth', 0.035, 1500, i * 6 - 6));
    const arp = [0, 2, 4, 7, 4, 2, 7, 4][n % 8];
    if (e !== 1 || n % 2 === 0) tone(r.duck, t, deg(ch + arp) + 12, spb * 0.22, S.arp, S.arp === 'triangle' ? 0.09 : 0.035, 2600);
    if (e > 1 && n % 2 === 0) {
      const m = (e === 3 ? S.B : S.A)[(n / 2) % 32];
      if (m !== null) {
        const v = S.lead === 'square' ? 0.085 : 0.095;
        tone(out, t, deg(m) + (S.key > 61 ? 0 : 12), spb * 0.46, S.lead, v, 3600, -6);
        tone(out, t, deg(m) + (S.key > 61 ? 0 : 12), spb * 0.46, S.lead, v * 0.6, 3000, 8);
        tone(out, t + spb * 0.75, deg(m) + (S.key > 61 ? 0 : 12), spb * 0.3, 'triangle', v * 0.35, 2000);
      }
    }
  }

  function start(i, bpm, beat) {
    stop(); if (!ac) return;
    const bus = ac.createGain(), duck = ac.createGain(); duck.connect(bus); bus.connect(master); bus.gain.value = 0.62;
    run = { song: SONGS[i], bpm, bus, duck, t0: ac.currentTime + 0.08, b0: beat, n: Math.ceil(beat * 4 - 1e-6) };
  }
  function stop() {
    if (!run) return;
    const r = run; run = null;
    r.bus.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    setTimeout(() => r.bus.disconnect(), 400);
  }
  // Where the song is now, in beats, or null when there is no running audio clock to follow.
  function beat() {
    if (!run || ac.state !== 'running') return null;
    return run.b0 + (ac.currentTime - run.t0 - Math.min(0.15, ac.outputLatency || 0)) * run.bpm / 60;
  }
  function pump() {
    if (!run || ac.state !== 'running') return;
    const spb = 60 / run.bpm;
    for (;;) {
      const t = run.t0 + (run.n / 4 - run.b0) * spb;
      if (t > ac.currentTime + 0.2) break;
      if (t > ac.currentTime - 0.03) playStep(run, run.n, Math.max(t, ac.currentTime));
      run.n++;
    }
  }

  function meow(sad) {
    const t = ac.currentTime, d = sad ? 0.5 : 0.34;
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(sad ? 620 : 520, t); o.frequency.linearRampToValueAtTime(sad ? 760 : 880, t + d * 0.3); o.frequency.exponentialRampToValueAtTime(sad ? 270 : 560, t + d);
    f.type = 'bandpass'; f.Q.value = 3.5;
    f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2300, t + d * 0.35); f.frequency.linearRampToValueAtTime(750, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.06); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  function sfx(kind) {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime;
    if (kind === 'jump') sweep(master, t, 330, 620, 0.09, 0.1, 'triangle');
    if (kind === 'orb') sweep(master, t, 520, 1250, 0.16, 0.2, 'triangle');
    if (kind === 'pad') sweep(master, t, 180, 900, 0.25, 0.22, 'triangle');
    if (kind === 'fish') [0, 0.06, 0.12].forEach((d, i) => tone(master, t + d, 84 + i * 4, 0.16, 'square', 0.07, 5000));
    if (kind === 'die') { hit(master, t, 0.3, 0.4, 'lowpass', 900); meow(true); }
    if (kind === 'meow') meow(false);
    if (kind === 'bark') [0, 0.13].forEach(d => { sweep(master, t + d, 430, 170, 0.1, 0.2, 'sawtooth'); hit(master, t + d, 0.07, 0.16, 'bandpass', 900); });
    if (kind === 'win') { [0, 4, 7, 12, 16].forEach((s, i) => tone(master, t + i * 0.1, 72 + s, 0.5, 'square', 0.1, 4500)); setTimeout(() => meow(false), 550); }
  }

  window.Music = { init, setMuted, start, stop, beat, pump, sfx, get context() { return ac; } };
})();
