// Cat Run Dash: drawing, screens, input and the main loop.
{
  const $ = id => document.getElementById(id);
  const { SPEED, ROWS, DEPTH, tile, LEAD, LAST, LEVELS, build, buildGrid, encode, decode, migrate, solve, heightAt, dogAt, newSim, press, release, step, bot } = Core;
  const levels = LEVELS.map(build);
  const cv = $('stage');
  let g = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#3b1740';

  const THEMES = [
    { sky: ['#ff8a70', '#ffd98f'], sun: '#fff1b8', far: '#f7a07e', mid: '#d9647a', near: '#a63f6f', ground: '#6b2a5e', top: '#ffd23f', box: '#d99a5b', scene: 'roofs' },
    { sky: ['#2fb9c9', '#c9f2dc'], sun: '#fffbe0', far: '#8fdcd6', mid: '#2a93ad', near: '#16708f', ground: '#0f4c6b', top: '#ff7f6b', box: '#e0a565', scene: 'harbour' },
    { sky: ['#3a1d6e', '#d6569c'], sun: '#ffe9c9', far: '#8b3d90', mid: '#5c2a80', near: '#3e1c62', ground: '#23103f', top: '#5ef0c0', box: '#c98a5a', scene: 'alley' },
    { sky: ['#ffc2dc', '#fff3d0'], sun: '#fffdf0', far: '#c5dfa0', mid: '#86c05f', near: '#4c9448', ground: '#7a4a2f', top: '#8fdc55', box: '#e0a565', scene: 'garden' },
    { sky: ['#7fb2e8', '#ffe3ea'], sun: '#ffffff', far: '#b9cdee', mid: '#7d95cc', near: '#4f68a8', ground: '#33457f', top: '#ffffff', box: '#d99a5b', scene: 'snow' },
    { sky: ['#0d1b4a', '#4b3fa8'], sun: '#ffe48a', far: '#6f63c9', mid: '#8f86d8', near: '#5a4fb0', ground: '#4a4668', top: '#ffd76b', box: '#c08cff', scene: 'space' }
  ];
  const COATS = [
    { name: 'Ginger', fur: '#ff9d3c', dark: '#dd6b1f', light: '#ffe3bd', eye: '#2f7d4f' },
    { name: 'Tuxedo', fur: '#38334a', dark: '#211d30', light: '#ffffff', eye: '#ffd23f' },
    { name: 'Siamese', fur: '#f6e4c8', dark: '#6b4a3c', light: '#fff8ea', eye: '#3aa0e8' },
    { name: 'Grey', fur: '#9aa7bd', dark: '#64718c', light: '#eef2fa', eye: '#e0803a' },
    { name: 'Blue', fur: '#4a9fdc', dark: '#2c74b3', light: '#e8f6ff', eye: '#ffd23f' }
  ];

  // ---- saved progress (this browser only) ----
  let save = { best: [0, 0, 0], fish: [0, 0, 0], coat: 0, muted: false, practice: false };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem('cat-run-dash') || '{}')); } catch (e) {}
  for (const k of ['best', 'fish']) for (let i = 0; i < LEVELS.length; i++) save[k][i] = save[k][i] || 0;
  const store = () => { try { localStorage.setItem('cat-run-dash', JSON.stringify(save)); } catch (e) {} };

  // ---- state ----
  // A level being played: slot is its place in the menu, or null for one made in the creator.
  const official = i => ({ L: levels[i], song: LEVELS[i].song ?? i, scene: LEVELS[i].scene ?? i, bpm: LEVELS[i].bpm, slot: i, from: 'menu' });
  const ORDER = [0, 3, 1, 4, 5, 2, 6, 7];   // easiest first; the numbers stay fixed so saved scores keep their level
  let mode = 'menu';                    // menu, play, dead, paused, won, edit
  let lv = official(0), startBeat = 0, sim = newSim(levels[0], 0), attempts = 1, check = 0, checkFish = new Set(), deadAt = 0;
  let W = 0, H = 0, U = 40, base = 0, camY = 0, flash = 0, shake = 0, bits = [], last = 0;

  function resize() {
    const d = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    U = Math.max(26, Math.min(H / 8.5, W / 9.5, 84)); base = H * (H > W ? 0.76 : 0.78);
    if (mode === 'edit') { floorY = H - $('dock').offsetHeight; U = Math.max(26, Math.min(40, W / 11, (floorY - 100) / 13)); base = 100 + (floorY - 100) / 2; look(ed.x, ed.y); }
  }
  addEventListener('resize', resize); resize();

  // ---- game flow ----
  function begin(next, at) {
    lv = next; attempts = 1; check = startBeat = at || 0; mode = 'play'; resize(); checkFish = new Set();
    Music.init(); Music.sfx('meow'); show(null); spawn();
    document.activeElement && document.activeElement.blur();
  }
  function spawn() {
    sim = newSim(lv.L, check); sim.got = new Set(checkFish); bits = []; camY = sim.y; mode = 'play'; $('hud').hidden = false;
    Music.start(lv.song, lv.bpm, check);
  }
  function record(p) {
    if (save.practice || startBeat) return;
    if (lv.slot !== null) { save.best[lv.slot] = Math.max(save.best[lv.slot], p); if (p === 100) save.fish[lv.slot] = Math.max(save.fish[lv.slot], sim.got.size); store(); }
    else { lv.own.best = Math.max(lv.own.best, p); keep(); }
  }
  function leave() { if (lv.from === 'edit') openEditor(lv.own, sim.won ? undefined : sim.x - 4); else if (lv.from === 'mine') openMine(); else toMenu(); }
  const backLabel = () => lv.from === 'edit' ? 'Back to editing' : lv.from === 'mine' ? 'Back to my levels' : 'Back to levels';
  function toMenu() {
    Music.stop(); mode = 'menu'; sim = newSim(lv.L, 0); bits = []; $('hud').hidden = true; resize(); menu(); show('menu');
  }
  function pause() {
    if (mode !== 'play' && mode !== 'dead') return;
    if (mode === 'dead') spawn();
    mode = 'paused'; release(sim); Music.stop(); $('quit').textContent = backLabel(); show('paused'); $('resume').focus({ preventScroll: true });
  }
  function resume() { show(null); $('resume').blur(); mode = 'play'; Music.init(); Music.start(lv.song, lv.bpm, sim.t); }
  function show(id) { for (const s of ['menu', 'paused', 'won', 'mine', 'editor']) $(s).hidden = s !== id; }
  const percent = () => Math.max(0, Math.min(100, Math.floor(sim.x / sim.L.end * 100)));

  function onEvent(e) {
    if (mode === 'menu') return;
    Music.sfx(e);
    if (e === 'fish') burst(sim.x, sim.y + 0.6, '#fff1b8', 10);
    if (e === 'orb' || e === 'pad') { burst(sim.x, sim.y, '#ff7fb0', 10); flash = 0.25; }
    if (e === 'land') burst(sim.x - 0.2, sim.y, '#ffffff', 4);
    if (e === 'die') {
      mode = 'dead'; deadAt = performance.now(); shake = calm ? 0 : 1; Music.stop();
      burst(sim.x, sim.y + 0.4, COATS[save.coat].fur, 26); burst(sim.x, sim.y + 0.4, '#ffffff', 10);
      record(Math.min(99, percent()));
    }
    if (e === 'win') {
      mode = 'won'; Music.stop();
      const n = sim.got.size, all = sim.L.fish.length;
      record(100);
      $('result').textContent = (all ? `${n} of ${all} fish, on attempt ${attempts}.` : `Finished on attempt ${attempts}.`) + (save.practice && lv.slot !== null ? ' Now try it without checkpoints!' : '');
      $('next').hidden = lv.slot === null || lv.slot === ORDER[ORDER.length - 1]; $('home').textContent = backLabel();
      setTimeout(() => { if (mode === 'won') { $('hud').hidden = true; show('won'); } }, 700);
    }
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 5; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2, life: 1, color, r: 0.05 + Math.random() * 0.1 }); }
  }

  // ---- input ----
  cv.addEventListener('pointerdown', e => { e.preventDefault(); Music.context && Music.init(); if (mode === 'play') press(sim); });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => release(sim));
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '');
  addEventListener('contextmenu', e => { if (!typing(e)) e.preventDefault(); });
  addEventListener('keydown', e => {
    const k = e.key;
    if (typing(e) || e.ctrlKey || e.metaKey) return;
    if (k === 'm' || k === 'M') return $('mute').click();
    if (k === 'Escape' || k === 'p' || k === 'P') { if (mode === 'paused') resume(); else pause(); return; }
    if ((k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') && (mode === 'play' || mode === 'dead')) { e.preventDefault(); if (!e.repeat && mode === 'play') press(sim); }
  });
  addEventListener('keyup', e => { if (mode === 'play' && [' ', 'ArrowUp', 'w', 'W'].includes(e.key)) { e.preventDefault(); release(sim); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  $('pause').onclick = pause; $('resume').onclick = resume; $('quit').onclick = $('home').onclick = leave;
  $('next').onclick = () => begin(official(ORDER[ORDER.indexOf(lv.slot) + 1])); $('again').onclick = () => begin(lv, startBeat);
  $('practice').checked = save.practice; $('practice').onchange = e => { save.practice = e.target.checked; store(); };
  function muteIcon() {
    $('mute').innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z"/>' + (save.muted ? '<path d="M16 8l6 8m0-8l-6 8" stroke="#ff4d6d" stroke-width="3"/>' : '<path d="M16 8q4 4 0 8M19 5q7 7 0 14" fill="none" stroke="#3b1740" stroke-width="2.4"/>') + '</svg>';
    $('mute').setAttribute('aria-label', save.muted ? 'Turn sound on' : 'Mute sound'); Music.setMuted(save.muted);
  }
  $('mute').onclick = () => { save.muted = !save.muted; store(); muteIcon(); $('mute').blur(); }; muteIcon();

  function menu() {
    $('levels').innerHTML = ORDER.map(i => [LEVELS[i], i]).map(([l, i]) => `<button id="level-${i}"><b>${l.name}</b><span>${l.level}, ${save.best[i]}%</span><span class="bar"><i style="width:${save.best[i]}%"></i></span></button>`).join('');
    LEVELS.forEach((l, i) => { $('level-' + i).onclick = () => begin(official(i)); });
    $('coats').innerHTML = COATS.map((c, i) => `<button id="coat-${i}" aria-label="${c.name} cat" aria-pressed="${i === save.coat}"><canvas width="108" height="92"></canvas></button>`).join('');
    COATS.forEach((c, i) => {
      const b = $('coat-' + i), x = b.firstChild.getContext('2d');
      x.translate(59, 78); x.scale(53, 53); cat(x, c, GALLOP[1]);
      b.onclick = () => { save.coat = i; store(); COATS.forEach((_, j) => $('coat-' + j).setAttribute('aria-pressed', j === i)); };
    });
  }

  // ---- drawing helpers ----
  const px = x => W * (H > W ? 0.24 : 0.28) + (x - sim.x) * U;
  const lifted = () => mode === 'edit' ? (ed ? ed.y : 0) : Math.max(0, camY - 1.6) + Math.min(0, camY + 0.4);   // how far the view has moved up or down
  const py = y => base - (y - lifted()) * U;
  function shape(c, fill, pts, line) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (line) c.stroke(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function oval(c, x, y, a, b, fill) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = fill; c.fill(); }

  // Each pose: hip, shoulder, back arch, hind paws (near, far), front paws (near, far), head, tail tip.
  // The first six are one gallop: stretch, front paws land, gather, crouch, push off, leap.
  const P = (...n) => n;
  const GALLOP = [
    P(-.32, -.42, .15, -.46, -.02, -.80, -.20, -.66, -.10, .64, -.26, .50, -.08, .36, -.80, -1.00, -.62),
    P(-.30, -.47, .12, -.42, .05, -.50, -.06, -.34, -.16, .42, 0, .24, 0, .36, -.75, -.95, -.68),
    P(-.22, -.45, .12, -.42, .11, -.08, 0, -.26, -.06, .26, 0, .10, -.03, .34, -.77, -.85, -.74),
    P(-.22, -.32, .10, -.40, .13, .06, 0, -.10, 0, .20, -.08, .06, -.11, .32, -.71, -.80, -.76),
    P(-.26, -.29, .12, -.47, .04, -.08, 0, -.22, 0, .30, -.04, .14, -.02, .36, -.83, -.86, -.70),
    P(-.34, -.37, .18, -.43, -.02, -.86, -.05, -.70, 0, .72, -.24, .58, -.34, .42, -.75, -1.02, -.58)
  ];
  const POUNCE = {
    up: P(-.30, -.36, .13, -.50, 0, -.74, -.02, -.60, .04, .50, -.52, .36, -.42, .35, -.87, -.78, -.30),
    top: P(-.30, -.48, .15, -.50, .10, -.46, -.20, -.28, -.15, .66, -.44, .54, -.30, .37, -.84, -.88, -.95),
    down: P(-.32, -.56, .14, -.46, .05, -.72, -.38, -.56, -.27, .62, -.06, .48, .02, .40, -.76, -.74, -1.12)
  };
  const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  function gallop(phase) {
    const q = (phase - Math.floor(phase)) * 6, i = Math.floor(q), f = q - i;
    return mix(GALLOP[i % 6], GALLOP[(i + 1) % 6], f * f * (3 - 2 * f));
  }
  // Rising speed picks the pose, so long bounces and falls off boxes look right too.
  function pounce(rise) { return rise > 0 ? mix(POUNCE.top, POUNCE.up, rise) : mix(POUNCE.top, POUNCE.down, -rise); }

  // The cat stands on (0,0), is about one block tall and faces right. Units are blocks.
  function cat(c, k, p) {
    const [hx, hy, sx, sy, arch, ax, ay, bx, by, cx, cy, dx, dy, x, y, tx, ty] = p, LW = 0.065;
    c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
    const tube = (path, w, fill) => { c.beginPath(); path(); c.lineWidth = w + LW * 2; c.strokeStyle = INK; c.stroke(); c.beginPath(); path(); c.lineWidth = w; c.strokeStyle = fill; c.stroke(); c.strokeStyle = INK; c.lineWidth = LW; };
    const leg = (jx, jy, px, py, bend, w, fill) => {
      const mx = (jx + px) / 2 + bend, my = (jy + py) / 2 - 0.02;
      tube(() => { c.moveTo(jx, jy); c.quadraticCurveTo(mx, my, px, py - w / 2 - LW); c.lineTo(px + 0.05, py - w / 2 - LW); }, w, fill);
      oval(c, px + 0.05, py - w / 2 - LW, w * 0.5, w * 0.46, k.light);
    };
    tube(() => { c.moveTo(hx - 0.1, hy - 0.05); c.bezierCurveTo(hx - 0.3, hy + 0.02, tx + 0.28, ty + 0.1, tx, ty); }, 0.1, k.dark);
    leg(hx, hy + 0.05, bx, by, 0.09, 0.13, k.dark); leg(sx, sy + 0.06, dx, dy, -0.03, 0.12, k.dark);
    const mx = (hx + sx) / 2, my = (hy + sy) / 2 - arch * 1.6;
    tube(() => { c.moveTo(hx, hy); c.quadraticCurveTo(mx, my, sx, sy); }, 0.34, k.fur);
    c.lineWidth = 0.055; c.strokeStyle = k.dark;
    for (const t of [0.15, 0.45, 0.75]) { const u = 1 - t, X = u * u * hx + 2 * u * t * mx + t * t * sx, Y = u * u * hy + 2 * u * t * my + t * t * sy; c.beginPath(); c.moveTo(X, Y - 0.16); c.lineTo(X - 0.03, Y - 0.05); c.stroke(); }
    leg(hx, hy + 0.05, ax, ay, 0.1, 0.15, k.fur); oval(c, hx + 0.01, hy + 0.01, 0.17, 0.155, k.fur);
    leg(sx, sy + 0.07, cx, cy, -0.03, 0.13, k.fur); oval(c, sx, sy + 0.03, 0.12, 0.12, k.fur);
    // head, in profile
    c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = LW;
    shape(c, k.dark, [[0.02, -0.2], [0.16, -0.46], [0.24, -0.16]], 1);
    const skull = () => { c.beginPath(); c.moveTo(-0.31, 0.02); c.bezierCurveTo(-0.32, -0.36, 0.3, -0.36, 0.33, -0.02); c.bezierCurveTo(0.46, 0.03, 0.46, 0.17, 0.33, 0.2); c.bezierCurveTo(0.14, 0.32, -0.3, 0.3, -0.31, 0.02); c.closePath(); };
    skull(); c.fillStyle = k.fur; c.fill();
    c.save(); c.clip(); oval(c, 0.34, 0.14, 0.17, 0.13, k.light); c.restore(); skull(); c.stroke();
    shape(c, k.dark, [[-0.28, -0.12], [-0.24, -0.5], [0.04, -0.22]], 1); shape(c, '#ffb3a7', [[-0.21, -0.17], [-0.2, -0.39], [-0.03, -0.22]]);
    oval(c, 0.17, -0.02, 0.065, 0.095, '#fff'); oval(c, 0.185, -0.02, 0.05, 0.08, k.eye); oval(c, 0.195, -0.02, 0.028, 0.065, INK); oval(c, 0.205, -0.05, 0.013, 0.018, '#fff');
    oval(c, 0.42, 0.06, 0.05, 0.04, INK);
    c.lineWidth = 0.026; c.beginPath(); c.moveTo(0.4, 0.12); c.quadraticCurveTo(0.33, 0.2, 0.27, 0.15); c.moveTo(0.2, 0.12); c.lineTo(-0.06, 0.09); c.moveTo(0.2, 0.16); c.lineTo(-0.04, 0.2); c.stroke();
    c.restore();
  }
  let pose = GALLOP[0], tilt = 0, landed = 0, flying = false;
  function drawCat(dt) {
    if (flying && sim.ground) landed = sim.t; flying = !sim.ground;
    const rise = Math.max(-1, Math.min(1, sim.v / 10)), want = flying ? pounce(rise) : gallop((sim.t - landed) * 2 + 1 / 6);
    pose = mix(pose, want, Math.min(1, dt * (flying ? 22 : 40)));
    tilt += ((flying ? (calm ? 0 : -rise * 0.4) : -(sim.slope || 0) * 0.7) - tilt) * Math.min(1, dt * 24);
    g.save(); g.translate(px(sim.x), py(sim.y) - U * 0.45); g.rotate(tilt); g.translate(0, U * 0.45); g.scale(U, U); cat(g, COATS[save.coat], pose); g.restore();
  }

  // The dog stands on (0,0) and runs left.
  function dog(c, run, air) {
    c.save(); c.scale(-1, 1); c.lineWidth = 0.07; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
    const s = Math.sin(run * 6.283), fur = '#a9683c', dark = '#6e3f2a', light = '#f3d9b8';
    const tail = () => { c.beginPath(); c.moveTo(-0.5, -0.55); c.quadraticCurveTo(-0.72, -0.7, -0.68, -0.9 + s * 0.08); };
    tail(); c.lineWidth = 0.22; c.stroke(); tail(); c.lineWidth = 0.1; c.strokeStyle = fur; c.stroke(); c.strokeStyle = INK; c.lineWidth = 0.07;
    const leg = (x, a, f) => { c.save(); c.translate(x, -0.27); c.rotate(air ? a : a * 0.8); rr(c, -0.09, -0.05, 0.18, 0.32, 0.08); c.fillStyle = f; c.fill(); c.stroke(); c.restore(); };
    leg(-0.28, air ? 0.9 : -s, dark); leg(0.2, air ? -0.9 : s, dark);
    rr(c, -0.56, -0.72, 0.96, 0.52, 0.2); c.fillStyle = fur; c.fill(); c.save(); c.clip(); oval(c, -0.05, -0.16, 0.5, 0.14, light); oval(c, -0.3, -0.7, 0.2, 0.16, dark); c.restore(); rr(c, -0.56, -0.72, 0.96, 0.52, 0.2); c.stroke();
    leg(-0.42, air ? 0.7 : s, fur); leg(0.1, air ? -0.7 : -s, fur);
    shape(c, '#7a2233', [[0.36, -0.6], [0.78, -0.6], [0.7, -0.36], [0.42, -0.4]], 1); rr(c, 0.5, -0.56, 0.16, 0.3, 0.07); c.fillStyle = '#ff7f9c'; c.fill(); c.stroke();
    rr(c, 0.04, -1.06, 0.58, 0.54, 0.2); c.fillStyle = fur; c.fill(); c.stroke(); rr(c, 0.4, -0.84, 0.5, 0.3, 0.13); c.fillStyle = light; c.fill(); c.stroke(); oval(c, 0.84, -0.8, 0.09, 0.08, INK);
    oval(c, 0.44, -0.9, 0.08, 0.09, '#fff'); oval(c, 0.47, -0.89, 0.04, 0.06, INK); c.beginPath(); c.moveTo(0.32, -1.02); c.lineTo(0.52, -0.96); c.stroke();
    c.beginPath(); c.moveTo(0.06, -1.02); c.quadraticCurveTo(-0.22, -0.95, -0.1, -0.56); c.quadraticCurveTo(0.12, -0.52, 0.2, -0.98); c.closePath(); c.fillStyle = dark; c.fill(); c.stroke();
    rr(c, 0.02, -0.56, 0.36, 0.1, 0.04); c.fillStyle = '#ff4d6d'; c.fill(); c.stroke(); c.restore();
  }

  const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  // One parallax layer: calls draw(x, width, n) for every tile on screen.
  function layer(speed, w, draw) {
    const off = sim.x * U * speed, first = Math.floor(off / w) - 1;
    for (let n = first; n * w - off < W + w; n++) draw(n * w - off, w, n);
  }
  function windows(x, y, w, h, color, n) {
    g.fillStyle = color; const s = Math.max(6, U * 0.2);
    for (let i = 0; i * s * 2.2 + s * 2 < w; i++) for (let j = 0; j < h / s / 2.6 && j < 7; j++) if (rnd(n * 31 + i * 7 + j * 3) > 0.45) g.fillRect(x + s + i * s * 2.2, y + s + j * s * 2.6, s, s * 1.4);
  }

  function backdrop(T, pulse) {
    const sky = g.createLinearGradient(0, 0, 0, base); sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const sx = W * 0.72, sy = base * 0.42, R = Math.min(W, H) * 0.17 * (1 + pulse * 0.07);
    g.globalAlpha = 0.18; oval(g, sx, sy, R * 1.9, R * 1.9, T.sun); oval(g, sx, sy, R * 1.4, R * 1.4, T.sun); g.globalAlpha = 1; oval(g, sx, sy, R, R, T.sun);
    const night = T.scene === 'alley' || T.scene === 'space';
    if (T.scene === 'space') { g.strokeStyle = '#ffb3d1'; g.lineWidth = R * 0.14; g.beginPath(); g.ellipse(sx, sy, R * 1.6, R * 0.4, -0.35, 0, 7); g.stroke(); g.beginPath(); g.arc(sx, sy, R, Math.PI - 0.35, -0.35); g.fillStyle = T.sun; g.fill(); }
    if (night) { oval(g, sx - R * 0.3, sy - R * 0.2, R * 0.16, R * 0.16, '#f5cfae'); oval(g, sx + R * 0.35, sy + R * 0.3, R * 0.22, R * 0.22, '#f5cfae'); g.fillStyle = '#fff'; for (let i = 0; i < 50; i++) { const s = 1 + rnd(i) * 2; g.fillRect(rnd(i + 80) * W, rnd(i + 160) * base * 0.7, s, s); } }
    else layer(0.05, 330, (x, w, n) => { const y = base * (0.12 + rnd(n) * 0.35), s = 0.7 + rnd(n + 9) * 0.6; g.globalAlpha = 0.8; oval(g, x, y, 60 * s, 14 * s, '#fff'); oval(g, x - 16 * s, y - 13 * s, 24 * s, 20 * s, '#fff'); oval(g, x + 16 * s, y - 9 * s, 19 * s, 15 * s, '#fff'); g.globalAlpha = 1; });
    if (T.scene === 'snow') { g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { const s = 2 + rnd(i) * 4, d = sim.t * (14 + s * 5); oval(g, ((rnd(i + 80) * W - sim.x * U * 0.08 * s / 3 + Math.sin(sim.t + i) * 8) % W + W) % W, (rnd(i + 160) * base + d) % base, s / 2, s / 2, '#fff'); } }
    const lift = lifted() * U, by = base + lift * 0.35;
    const hill = (speed, w, high, vary, color, more) => layer(speed, w, (x, w, n) => { const h = high + rnd(n + w) * vary; g.fillStyle = color; g.beginPath(); g.moveTo(x - w * 0.3, H); g.lineTo(x - w * 0.3, by); g.bezierCurveTo(x + w * 0.1, by - h * 1.3, x + w * 0.9, by - h * 1.3, x + w * 1.3, by); g.lineTo(x + w * 1.3, H); g.fill(); if (more) more(x + w / 2, by - h * 0.95, n); });
    if (T.scene === 'garden') {
      hill(0.1, 340, 130, 90, T.far);
      hill(0.24, 260, 60, 50, T.mid, (x, y, n) => { const s = U * (0.7 + rnd(n + 5) * 0.4); g.fillStyle = '#8a5a3c'; g.fillRect(x - s * 0.13, y - s * 1.1, s * 0.26, s * 1.5); oval(g, x, y - s * 1.7, s, s * 0.95, T.near); oval(g, x + s * 0.25, y - s * 2, s * 0.55, s * 0.5, '#6bb455'); for (const [a, b] of [[-0.5, -1.6], [0.1, -1.3], [0.5, -1.8]]) oval(g, x + a * s, y + b * s, s * 0.12, s * 0.12, '#ff5f6d'); });
      layer(0.5, 56, (x, w, n) => { g.fillStyle = '#fff6e6'; g.fillRect(x, by - U * 1.05, w * 0.55, H); shape(g, '#fff6e6', [[x, by - U * 1.05], [x + w * 0.275, by - U * 1.35], [x + w * 0.55, by - U * 1.05]]); g.fillRect(x, by - U * 0.75, w + 1, U * 0.16); const fx = x + w * 0.78, fy = by - U * (0.45 + rnd(n) * 0.25); g.fillStyle = T.near; g.fillRect(fx - 2, fy, 4, H); for (const a of [0, 1, 2, 3, 4]) oval(g, fx + Math.cos(a * 1.257) * U * 0.12, fy + Math.sin(a * 1.257) * U * 0.12, U * 0.09, U * 0.09, ['#ff7fb0', '#ffd23f', '#ff8a5c'][((n % 3) + 3) % 3]); oval(g, fx, fy, U * 0.07, U * 0.07, '#fff'); });
    } else if (T.scene === 'space') {
      hill(0.1, 300, 90, 90, T.near); hill(0.25, 380, 50, 60, T.mid, (x, y, n) => { if (n % 3 === 0) { const s = U * 0.7; shape(g, '#ff7f9c', [[x - s * 0.8, y + s * 0.3], [x, y - s * 1.2], [x + s * 0.8, y + s * 0.3]]); rr(g, x - s * 0.45, y - s * 2.4, s * 0.9, s * 2.5, s * 0.45); g.fillStyle = '#fff6e6'; g.fill(); oval(g, x, y - s * 1.5, s * 0.24, s * 0.24, '#58c7ff'); } });
      hill(0.5, 210, 20, 40, T.far, (x, y, n) => { oval(g, x - 30, y + U * 0.45, U * 0.42, U * 0.13, T.near); oval(g, x + 40, y + U * 0.7, U * 0.26, U * 0.09, T.near); });
    } else if (T.scene === 'harbour') {
      layer(0.1, 300, (x, w, n) => { g.fillStyle = T.far; g.beginPath(); g.moveTo(x - 60, H); g.quadraticCurveTo(x + w / 2, by - 180 - rnd(n) * 130, x + w + 60, H); g.fill(); });
      g.fillStyle = T.mid; g.fillRect(0, by - U * 1.7, W, H);
      layer(0.25, 420, (x, w, n) => {
        const y = by - U * 1.5 + Math.sin(sim.t * 1.57 + n) * 5, s = U * 0.9; g.strokeStyle = INK; g.lineWidth = 3;
        shape(g, '#fff6e6', [[x, y - s * 3], [x, y - s * 0.4], [x + s * 1.6, y - s * 0.4]]); shape(g, ['#ff7f6b', '#ffd23f', '#ff9ec0'][((n % 3) + 3) % 3], [[x - s * 0.12, y - s * 2.6], [x - s * 0.12, y - s * 0.4], [x - s * 1.1, y - s * 0.4]]);
        shape(g, T.near, [[x - s * 1.5, y - s * 0.25], [x + s * 1.8, y - s * 0.25], [x + s * 1.2, y + s * 0.4], [x - s, y + s * 0.4]]);
      });
      layer(0.5, 90, (x, w) => { g.fillStyle = T.near; g.beginPath(); g.moveTo(x, H); g.lineTo(x, by - U * 0.7); g.quadraticCurveTo(x + w / 2, by - U * 1.2, x + w + 1, by - U * 0.7); g.lineTo(x + w + 1, H); g.fill(); });
    } else {
      layer(0.1, 120, (x, w, n) => { const h = base * (0.3 + rnd(n) * 0.25); g.fillStyle = T.far; g.fillRect(x, by - h, w + 1, H); if (rnd(n + 3) > 0.5) shape(g, T.far, [[x, by - h], [x + w / 2, by - h - 40], [x + w, by - h]]); });
      layer(0.24, 170, (x, w, n) => {
        const h = base * (0.2 + rnd(n + 50) * 0.22); g.fillStyle = T.mid; g.fillRect(x, by - h, w - 14, H); shape(g, T.mid, [[x - 12, by - h], [x + w * 0.45, by - h - 46], [x + w - 2, by - h]]);
        if (T.scene === 'snow') { g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 8, by - h - 2); g.lineTo(x + w * 0.45, by - h - 46); g.lineTo(x + w - 6, by - h - 2); g.stroke(); }
        windows(x, by - h + 8, w - 14, h, T.scene === 'snow' ? '#ffe28a' : T.sun, n);
      });
      layer(0.5, 260, (x, w, n) => {
        const h = U * (0.9 + rnd(n + 20) * 1.1); g.fillStyle = T.near; g.fillRect(x, by - h, w * 0.7, H); g.fillRect(x + 18, by - h - U * 0.7, U * 0.42, U); g.fillRect(x + 12, by - h - U * 0.8, U * 0.42 + 12, U * 0.2);
        if (T.scene === 'snow') { g.fillStyle = '#fff'; rr(g, x - 4, by - h - 6, w * 0.7 + 8, 14, 7); g.fill(); rr(g, x + 8, by - h - U * 0.8 - 6, U * 0.42 + 20, 12, 6); g.fill(); }
        g.strokeStyle = T.near; g.lineWidth = 3; g.beginPath(); g.moveTo(x + w * 0.7, by - h + 8); g.quadraticCurveTo(x + w * 0.85, by - h + 40, x + w + 2, by - U * 1.2); g.stroke();
      });
    }
  }

  // Boxes, ramps and dug-out ground of a level from the creator.
  function tiles(L, T, l, r, lw) {
    const from = Math.floor(l), to = Math.ceil(r), dug = (c, q) => q < 0 && L.tiles.has(c * 64 + q + 16), filled = (c, q) => tile(L, c, q) === 1;
    const lines = []; g.strokeStyle = INK; g.lineCap = 'round';
    for (let c = from; c <= to; c++) for (let q = -DEPTH; q < ROWS; q++) if (dug(c, q)) {
      const X = px(c), Y = py(q + 1); if (Y > H || Y < -U) continue;
      g.fillStyle = T.ground; g.fillRect(X - 0.5, Y - (q === -1 ? lw : 0.5), U + 1, U + 1 + (q === -1 ? lw : 0)); g.fillStyle = 'rgba(12,4,26,.5)'; g.fillRect(X, Y - (q === -1 ? lw : 0), U, U + (q === -1 ? lw : 0));
      if (q === -DEPTH) { g.fillStyle = '#12061d'; g.fillRect(X - 0.5, Y + U, U + 1, H); }
    }
    for (let c = from; c <= to; c++) for (let q = -DEPTH; q < ROWS; q++) {
      const t = tile(L, c, q), X = px(c), Y = py(q + 1); if (Y > H + U || Y < -U) continue;
      if (t > 1) {
        const a = t === 2 ? [X, Y + U] : [X, Y], b = t === 2 ? [X + U, Y] : [X + U, Y + U], corner = t === 2 ? [X + U, Y + U] : [X, Y + U];
        shape(g, q < 0 ? T.ground : T.box, [a, b, corner]);
        const s = U * 0.16; shape(g, q < 0 ? T.top : '#ffe2b0', t === 2 ? [a, b, [b[0], b[1] + s * 1.4], [a[0] + s * 1.4, a[1]]] : [a, b, [b[0] - s * 1.4, b[1]], [a[0], a[1] + s * 1.4]]);
        lines.push([a, b]); if (!filled(c, q - 1)) lines.push([corner, t === 2 ? a : b]);
        if (!tile(L, c + (t === 2 ? 1 : -1), q)) lines.push([corner, t === 2 ? b : a]);
      } else if (t === 1 && q >= 0) {
        g.fillStyle = T.box; g.fillRect(X, Y, U + 1, U + 1); g.fillStyle = '#00000018'; g.fillRect(X, Y + U * 0.78, U, U * 0.22); g.fillStyle = '#ffffff55'; g.fillRect(X + U * 0.36, Y, U * 0.28, U * 0.4);
        g.globalAlpha = 0.3; g.lineWidth = lw; g.strokeRect(X, Y, U, U); g.globalAlpha = 1;
        if (!tile(L, c, q + 1)) { g.fillStyle = '#ffe2b0'; g.fillRect(X, Y, U, U * 0.14); }
      } else if (t === 1 && q < -1 && dug(c, q + 1) && !tile(L, c, q + 1)) { g.fillStyle = T.top; g.fillRect(X, Y, U, U * 0.16); }
      if (t === 1) for (const [dc, dq, e] of [[0, 1, [[X, Y], [X + U, Y]]], [0, -1, [[X, Y + U], [X + U, Y + U]]], [-1, 0, [[X, Y], [X, Y + U]]], [1, 0, [[X + U, Y], [X + U, Y + U]]]]) {
        const n = tile(L, c + dc, q + dq); if (n === 0 && (q >= 0 || dug(c + dc, q + dq))) lines.push(e);   // outline only the open sides
      }
    }
    g.lineWidth = lw; g.beginPath(); for (const [a, b] of lines) { g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
  }

  function world(T, pulse) {
    const L = sim.L, l = sim.x - W * 0.3 / U - 2, r = sim.x + W / U + 1, seen = x => x > l - 1 && x < r + 1, gy = py(0);
    g.lineJoin = 'round'; g.strokeStyle = INK; const lw = g.lineWidth = Math.max(2.5, U * 0.07);
    // ground
    g.fillStyle = T.ground; g.fillRect(0, gy, W, H - gy);
    g.globalAlpha = 0.35; g.fillStyle = T.near;
    for (let x = Math.floor(l / 2) * 2; x < r; x += 2) for (let j = 0; gy + j * U * 0.7 < H; j++) { rr(g, px(x + (j % 2)) + 3, gy + U * 0.32 + j * U * 0.7, U * 2 - 6, U * 0.6, 5); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = T.top; g.fillRect(0, gy, W, U * (0.16 + pulse * 0.05)); g.fillStyle = INK; g.fillRect(0, gy - lw / 2, W, lw);
    // pits and puddles
    for (const p of L.gaps) if (p.x1 > l && p.x0 < r) {
      const X = px(p.x0), w = (p.x1 - p.x0) * U, deep = p.wet ? U * 0.6 : H - gy + 9;
      if (p.wet) { g.fillStyle = '#4cc3ff'; g.fillRect(X, gy - lw / 2, w, deep); g.fillStyle = '#d8f6ff'; g.fillRect(X, gy + U * 0.08 + Math.sin(sim.t * 3) * 1.5, w, Math.max(3, U * 0.09)); }
      else { const d = g.createLinearGradient(0, gy, 0, gy + U * 2.2); d.addColorStop(0, T.near); d.addColorStop(1, '#160a22'); g.fillStyle = d; g.fillRect(X, gy - lw, w, deep); }
      g.beginPath(); g.moveTo(X, gy); g.lineTo(X, gy + deep); g.lineTo(X + w, gy + deep); g.lineTo(X + w, gy); g.stroke();
    }
    // cardboard boxes
    for (const s of L.segs) {
      if (s.x1 < l || s.x0 > r) continue;
      const a = Math.max(s.x0, l - 1), b = Math.min(s.x1, r + 1), top = py(s.h), x = px(a), w = (b - a) * U;
      g.fillStyle = T.box; g.fillRect(x, top, w, gy - top);
      g.save(); g.beginPath(); g.rect(x, top, w, gy - top); g.clip();
      for (let cx = s.x0 + Math.floor((a - s.x0) / 2) * 2; cx < b; cx += 2) for (let j = 0; j < s.h; j++) {
        const X = px(cx), Y = top + j * U; g.fillStyle = '#00000018'; g.fillRect(X, Y + U * 0.78, U * 2, U * 0.22); g.fillStyle = '#ffffff55'; g.fillRect(X + U * 0.8, Y, U * 0.4, U * 0.45);
        g.globalAlpha = 0.45; g.strokeRect(X, Y, U * 2, U); g.globalAlpha = 1;
      }
      g.restore(); g.fillStyle = '#ffe2b0'; g.fillRect(x, top, w, U * 0.14); g.strokeRect(x, top, w, gy - top);
    }
    if (L.grid) tiles(L, T, l, r, lw);
    // water in the gaps
    for (const w of L.water) if (w.x1 > l && w.x0 < r) { const X = px(w.x0), wy = w.y || 0, Y = py(wy + (wy < 0 ? 0.8 : 0.55)), ww = (w.x1 - w.x0) * U; g.fillStyle = '#4cc3ff'; g.fillRect(X, Y, ww, py(wy) - Y); g.fillStyle = '#d8f6ff'; g.fillRect(X, Y + Math.sin(sim.t * 3) * 2, ww, 4); }
    // cat beds
    L.pads.forEach((p, i) => { if (!seen(p.x)) return; const X = px(p.x), Y = py(p.y), sq = sim.used.has('p' + i) ? 0.6 : 1;
      rr(g, X - U * 0.6, Y - U * 0.34 * sq, U * 1.2, U * 0.34 * sq, U * 0.16); g.fillStyle = '#ff5f9e'; g.fill(); g.stroke(); oval(g, X, Y - U * 0.32 * sq, U * 0.42, U * 0.1, '#ffd6e6'); });
    // cucumbers
    for (const k of L.spikes) if (seen(k.x)) {
      const X = px(k.x), Y = py(k.y), w = U * 0.23, n = Math.sin(sim.t * 3.14 + k.x) * 0.05;
      g.save(); g.translate(X, Y); g.rotate(calm ? 0 : n); rr(g, -w, -U * 0.98, w * 2, U * 0.98, w); g.fillStyle = '#4fb83d'; g.fill(); g.save(); g.clip(); g.fillStyle = '#2f8a30'; g.fillRect(-w, -U, w * 0.7, U); g.fillStyle = '#b6ec7a'; g.fillRect(w * 0.3, -U * 0.8, w * 0.28, U * 0.55); g.restore(); g.stroke();
      oval(g, -w * 0.4, -U * 0.62, U * 0.05, U * 0.07, INK); oval(g, w * 0.4, -U * 0.62, U * 0.05, U * 0.07, INK);
      g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(-w * 0.8, -U * 0.78); g.lineTo(-w * 0.15, -U * 0.7); g.moveTo(w * 0.8, -U * 0.78); g.lineTo(w * 0.15, -U * 0.7); g.moveTo(-w * 0.4, -U * 0.42); g.quadraticCurveTo(0, -U * 0.52, w * 0.4, -U * 0.42); g.stroke(); g.lineWidth = lw; g.restore();
    }
    // crows
    for (const c of L.crows) if (seen(c.x)) {
      const X = px(c.x), Y = py(c.y), f = Math.sin(sim.t * 12.57) * U * 0.4;
      shape(g, '#ffb52e', [[X - U * 0.4, Y - U * 0.1], [X - U * 0.8, Y + U * 0.05], [X - U * 0.4, Y + U * 0.12]], 1); g.beginPath(); g.ellipse(X, Y, U * 0.5, U * 0.32, 0, 0, 7); g.fillStyle = '#4a3b78'; g.fill(); g.stroke();
      shape(g, '#6b58a6', [[X - U * 0.15, Y - U * 0.08], [X + U * 0.3, Y - U * 0.08], [X + U * 0.25, Y - f - U * 0.1]], 1); oval(g, X - U * 0.24, Y - U * 0.08, U * 0.11, U * 0.11, '#fff'); oval(g, X - U * 0.27, Y - U * 0.07, U * 0.05, U * 0.05, INK);
    }
    // dogs: in the creator each one waits at the spot where it will meet the cat
    for (const d of L.dogs) {
      if (Math.abs(d.x - sim.x) > 40) continue;
      const p = mode === 'edit' ? { x: d.x, y: d.y, air: false } : dogAt(L, d, sim.t);
      if (!seen(p.x)) continue; g.save(); g.translate(px(p.x), py(p.y)); g.scale(U, U); dog(g, sim.t * 2.4, p.air); g.restore(); g.lineWidth = lw; g.strokeStyle = INK;
    }
    // yarn balls
    L.orbs.forEach((o, i) => { if (!seen(o.x)) return; const X = px(o.x), Y = py(o.y), R = U * (0.42 + pulse * 0.06), used = sim.used.has('o' + i);
      g.globalAlpha = used ? 0.35 : 1; g.beginPath(); g.arc(X, Y, R * 1.45, 0, 7); g.strokeStyle = '#fff'; g.stroke(); g.strokeStyle = INK; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fillStyle = '#ff5f9e'; g.fill(); g.stroke();
      g.strokeStyle = '#ffd6e6'; g.lineWidth = lw * 0.7; for (const q of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(X, Y, R * 0.8, R * (0.2 + Math.abs(q) * 0.6), sim.t + q * 2, 0, 3.6); g.stroke(); } g.strokeStyle = INK; g.lineWidth = lw; g.globalAlpha = 1; });
    // fish
    L.fish.forEach((f, i) => { if (!seen(f.x) || sim.got.has(i)) return; const X = px(f.x), Y = py(f.y + Math.sin(sim.t * 3.14) * 0.08);
      shape(g, '#7fe3ff', [[X - U * 0.25, Y], [X - U * 0.55, Y - U * 0.24], [X - U * 0.55, Y + U * 0.24]], 1); g.beginPath(); g.ellipse(X, Y, U * 0.38, U * 0.23, 0, 0, 7); g.fillStyle = '#7fe3ff'; g.fill(); g.stroke(); oval(g, X + U * 0.17, Y - U * 0.05, U * 0.05, U * 0.06, INK); });
    // finish: the best box in the world
    if (seen(L.end)) { const X = px(L.end + 0.8), Y = py(0); g.fillStyle = '#d99a5b'; g.fillRect(X, Y - U * 1.7, U * 2.4, U * 1.7); g.strokeRect(X, Y - U * 1.7, U * 2.4, U * 1.7); shape(g, '#f0bd80', [[X, Y - U * 1.7], [X - U * 0.6, Y - U * 2.2], [X + U * 0.5, Y - U * 2.2], [X + U * 0.9, Y - U * 1.7]], 1); shape(g, '#f0bd80', [[X + U * 2.4, Y - U * 1.7], [X + U * 3, Y - U * 2.2], [X + U * 1.9, Y - U * 2.2], [X + U * 1.5, Y - U * 1.7]], 1); label('HOME', X + U * 1.2, Y - U * 0.6, U * 0.55); }
    if (mode !== 'menu' && mode !== 'edit') {
      label('Attempt ' + attempts, px(check * SPEED + 5), py(heightAt(L, check * SPEED + 5) + 3.6), U * 0.75);
      if (save.practice && check) { const X = px(check * SPEED), Y = py(heightAt(L, check * SPEED)); g.fillStyle = INK; g.fillRect(X, Y - U * 1.5, lw, U * 1.5); shape(g, '#5ef0c0', [[X, Y - U * 1.5], [X + U * 0.7, Y - U * 1.25], [X, Y - U]], 1); }
    }
  }
  function label(t, x, y, size) { g.font = `${size}px "Lilita One", Impact, sans-serif`; g.textAlign = 'center'; g.lineWidth = size * 0.22; g.strokeStyle = INK; g.strokeText(t, x, y); g.fillStyle = '#fff6e6'; g.fillText(t, x, y); g.lineWidth = Math.max(2.5, U * 0.07); }

  function draw(dt) {
    const T = THEMES[lv.scene], ph = sim.t - Math.floor(sim.t), pulse = calm ? 0 : Math.pow(1 - ph, 3);
    if (mode !== 'edit') camY += (sim.y - camY) * Math.min(1, dt * 5);
    g.save();
    if (shake > 0) { g.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 14 * shake); shake -= dt * 3; }
    backdrop(T, pulse); world(T, pulse);
    if (mode !== 'dead' && mode !== 'edit') {
      drawCat(dt);
    }
    if (mode === 'edit') grid();
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 14 * dt; b.life -= dt * 1.7; if (b.life > 0) { g.globalAlpha = b.life; oval(g, px(b.x), py(b.y), b.r * U, b.r * U, b.color); } }
    g.globalAlpha = 1; bits = bits.filter(b => b.life > 0);
    g.restore();
    if (flash > 0) { if (!calm) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, W, H); } flash -= dt; }
  }

  // ---- level creator ----
  const PIECES = [['#', 'Box'], ['a', 'Cucumber'], ['g', 'Dog'], ['v', 'Crow'], ['u', 'Ramp up'], ['d', 'Ramp down'], ['w', 'Water'], ['p', 'Pit'], ['P', 'Cat bed'], ['o', 'Yarn ball'], ['f', 'Fish'], ['x', 'Eraser'], ['h', 'Move']];
  const SCENES = ['Sunny rooftops', 'Fish harbour', 'Moonlit alley', 'Garden', 'Snowy village', 'Space'], SONGS = ['Sunny rooftops', 'Fish harbour', 'Moonlit alley', 'Garden party', 'Snowy village', 'Moon cheese'];
  const pieceId = k => 'piece-' + (k === '#' ? 'box' : k);
  let mine = [], ed = null, floorY = 0, hover = null, sure = null, saveFailed = false;
  try { mine = JSON.parse(localStorage.getItem('cat-run-dash-levels') || '[]').map(clean).filter(Boolean); } catch (e) {}

  function keep() { try { localStorage.setItem('cat-run-dash-levels', JSON.stringify(mine)); saveFailed = false; } catch (e) { saveFailed = true; } }
  // Accepts a stored or pasted level only if every part of it makes sense. Levels from the first creator are converted.
  function clean(o) {
    if (!o) return null;
    let data = o.data;
    if (typeof data !== 'string') { if (typeof o.map !== 'string' || !/^[.abgvfjudDoPQ]{1,400}$/.test(o.map)) return null; data = encode(migrate(o.map)); }
    if (!decode(data)) return null;
    const n = (v, lo, hi, d) => { v = Math.round(+v); return v >= lo && v <= hi ? v : d; };
    return { id: String(o.id || Date.now() + '-' + Math.random()), name: String(o.name || 'My level').slice(0, 24), song: n(o.song, 0, 5, 0), scene: n(o.scene, 0, 5, 0), bpm: n(o.bpm, 90, 170, 120), data, best: n(o.best, 0, 100, 0) };
  }
  const toCode = o => ['CATRUN2', encodeURIComponent(o.name), o.song, o.scene, o.bpm, o.data].join('~');
  function fromCode(t) {
    const p = t.trim().split('~'); if (!/^CATRUN[12]$/.test(p[0]) || p.length !== 6) return null;
    try { return clean({ name: decodeURIComponent(p[1]), song: p[2], scene: p[3], bpm: p[4], [p[0] === 'CATRUN1' ? 'map' : 'data']: p[5] }); } catch (e) { return null; }
  }
  const custom = (o, from) => ({ L: buildGrid(decode(o.data), { name: o.name, bpm: o.bpm }), song: o.song, scene: o.scene, bpm: o.bpm, slot: null, own: o, from });

  function openMine() {
    Music.stop(); mode = 'menu'; ed = null; sure = null; lv = official(0); sim = newSim(lv.L, 0); $('hud').hidden = true; $('code-note').textContent = saveFailed ? 'This browser is not saving levels. Copy the level code to keep one.' : '';
    resize(); listMine(); show('mine');
  }
  function listMine() {
    $('my-list').innerHTML = mine.map((o, i) => `<li><div><b></b><span>${Math.round(custom(o).L.end / SPEED * 60 / o.bpm)} seconds, best ${o.best}%</span></div><button id="play-${i}" class="small go">Play</button><button id="edit-${i}" class="small">Edit</button><button id="del-${i}" class="small">${sure === o.id ? 'Really delete?' : 'Delete'}</button></li>`).join('') || '<li><div><b>No levels yet</b><span>Start a new one, or paste a level code below.</span></div></li>';
    mine.forEach((o, i) => {
      $('play-' + i).closest('li').querySelector('b').textContent = o.name;
      $('play-' + i).onclick = () => begin(custom(o, 'mine')); $('edit-' + i).onclick = () => openEditor(o);
      $('del-' + i).onclick = () => { if (sure === o.id) { mine.splice(i, 1); sure = null; keep(); } else sure = o.id; listMine(); };
    });
  }
  $('open-mine').onclick = openMine; $('mine-back').onclick = () => { lv = official(0); toMenu(); };
  $('new-level').onclick = () => { const o = clean({ name: 'My level ' + (mine.length + 1), song: mine.length % 6, scene: mine.length % 6, bpm: 120, data: STARTER }); mine.push(o); keep(); openEditor(o); };
  $('add-code').onclick = () => { const o = fromCode($('code-in').value); if (!o) { $('code-note').textContent = 'That is not a Cat Run Dash level code. Copy the whole code and try again.'; return; } mine.push(o); keep(); $('code-in').value = ''; listMine(); $('code-note').textContent = `Added ${o.name}.`; };
  // A short example to build on: a cucumber, floating boxes over water, a valley with ramps, a dog, a hill and a pit.
  const STARTER = 'd:a_7:#*4_3:w.#*3_1:w.#f_1:w*2_1:#*3_6:/d_1:/xd_1:/xx*4_1:/xa_1:/xx*4_1:/xu_1:/u_6:g_8:u_1:#u_1:##*3_1:#d_1:d_7:/xxxxxxxxxxxx*3';

  function openEditor(o, x) {
    Music.stop();
    if (!ed || ed.o !== o) ed = { o, cells: decode(o.data), pick: '#', undo: [], redo: [], x: 0, y: 0, stroke: null, listen: false, bad: -1 };
    ed.listen = false; $('listen').textContent = 'Hear song'; ed.stroke = null; touches.clear(); mode = 'edit'; bits = []; $('hud').hidden = true; show('editor'); $('settings').hidden = true;
    $('set-name').value = o.name; $('set-song').value = o.song; $('set-scene').value = o.scene; $('set-bpm').value = o.bpm; $('copy-note').textContent = ''; $('code-out').hidden = true;
    if (!$('pieces').children.length) drawPieces();
    resize(); refresh(); check2(); look(x === undefined ? ed.x : x, ed.y);
  }
  // Rebuilds the picture after a change. Dogs always drop to the floor below them.
  function refresh() {
    const L = buildGrid(ed.cells, {});
    for (const [k, v] of [...ed.cells]) if (v === 'g') {
      const [c, r] = k.split(',').map(Number); let to = r; while (to > -DEPTH && !tile(L, c, to - 1)) to--; if (to === -DEPTH) to = r;
      if (to !== r) { if (r < 0) ed.cells.set(k, 'x'); else ed.cells.delete(k); if (!ed.cells.has(c + ',' + to)) ed.cells.set(c + ',' + to, 'g'); }
    }
    lv = { L: buildGrid(ed.cells, { name: ed.o.name, bpm: ed.o.bpm }), song: ed.o.song, scene: ed.o.scene, bpm: ed.o.bpm, slot: null, own: ed.o, from: 'edit' };
    $('scroll').max = lv.L.end + 12; $('bpm-now').textContent = ed.o.bpm; $('undo').disabled = !ed.undo.length; $('redo').disabled = !ed.redo.length;
    PIECES.forEach(p => $(pieceId(p[0])).setAttribute('aria-pressed', p[0] === ed.pick));
    look(ed.x, ed.y);
  }
  // Saves, then starts the autopilot looking for a way through.
  function check2() {
    const data = encode(ed.cells); if (data !== ed.o.data) { ed.o.data = data; ed.o.best = 0; } keep();
    ed.solver = solve(lv.L); ed.bad = -1; $('verdict').textContent = 'Checking'; $('verdict').className = '';
  }
  function think() {
    const end = performance.now() + 7;
    while (ed.solver && performance.now() < end) {
      const r = ed.solver.next(); if (!r.done) continue;
      ed.solver = null; ed.bad = r.value.ok ? -1 : r.value.at * SPEED;
      $('verdict').textContent = r.value.ok ? 'Can be finished' : 'Stuck at the red part'; $('verdict').className = r.value.ok ? '' : 'bad';
    }
  }
  const across = () => W / U;
  function look(x, y) {
    ed.x = Math.max(-1, Math.min(lv.L.end + 12, x)); ed.y = Math.max(Math.min(0, (floorY - base) / U - DEPTH), Math.min(Math.max(0, ROWS - (base - 100) / U), y));
    sim = newSim(lv.L, 0); sim.x = ed.x + W * (H > W ? 0.24 : 0.28) / U; $('scroll').value = ed.x;
  }
  const cellAt = e => ({ c: Math.floor(ed.x + e.clientX / U), r: Math.floor(ed.y + (base - e.clientY) / U) });
  // Below the surface the eraser digs, a box fills the ground back in, and any other piece digs its own square.
  function put(c, r, kind) {
    if (c < LEAD || c > LAST) return;
    const k = c + ',' + r;
    if (kind === 'p' || kind === 'fill') { for (let q = -1; q >= -DEPTH; q--) if (kind === 'p') ed.cells.set(c + ',' + q, 'x'); else ed.cells.delete(c + ',' + q); return; }
    if (r < -DEPTH || r >= ROWS) return;
    if (r < 0 ? kind === '#' : kind === 'x') ed.cells.delete(k); else ed.cells.set(k, kind);
  }
  const isPit = c => { for (let q = -1; q >= -DEPTH; q--) if (ed.cells.get(c + ',' + q) !== 'x') return false; return true; };
  function same(a, b) { if (a.size !== b.size) return false; for (const [k, v] of a) if (b.get(k) !== v) return false; return true; }
  function timeTravel(from, to) { if (!ed[from].length) return; ed[to].push(ed.cells); ed.cells = ed[from].pop(); refresh(); check2(); }
  $('undo').onclick = () => timeTravel('undo', 'redo'); $('redo').onclick = () => timeTravel('redo', 'undo');
  $('scroll').oninput = e => look(+e.target.value, ed.y);
  $('ed-back').onclick = openMine;
  $('test').onclick = () => begin(lv, 0);
  $('test-here').onclick = () => {                        // start on the nearest safe spot at or before the left of the view
    for (let c = Math.floor(Math.min(ed.x + 2, lv.L.end - 12)); c > 0; c--) { const s = newSim(lv.L, c / SPEED); step(s, 0.6); if (!s.dead) return begin(lv, c / SPEED); }
    begin(lv, 0);
  };
  $('ed-settings').onclick = () => { $('settings').hidden = !$('settings').hidden; };
  $('set-done').onclick = () => { $('settings').hidden = true; if (ed.listen) listen(); };
  function listen() { ed.listen = !ed.listen; $('listen').textContent = ed.listen ? 'Stop song' : 'Hear song'; Music.stop(); if (ed.listen) { Music.init(); Music.start(ed.o.song, ed.o.bpm, 32); } }
  $('listen').onclick = listen;
  $('set-song').innerHTML = SONGS.map((s, i) => `<option value="${i}">${s}</option>`).join(''); $('set-scene').innerHTML = SCENES.map((s, i) => `<option value="${i}">${s}</option>`).join('');
  $('set-name').oninput = e => { ed.o.name = e.target.value.slice(0, 24) || 'My level'; keep(); };
  for (const k of ['song', 'scene', 'bpm']) $('set-' + k).oninput = e => { ed.o[k] = +e.target.value; refresh(); keep(); if (ed.listen && k !== 'scene') { listen(); listen(); } };
  $('copy').onclick = async () => {
    const t = $('code-out'); t.hidden = false; t.value = toCode(ed.o); t.select();
    try { await navigator.clipboard.writeText(t.value); $('copy-note').textContent = 'Copied. Paste it into the level creator on another device.'; } catch (e) { $('copy-note').textContent = 'Select the code above and copy it.'; }
  };

  // Drawing: one finger or the mouse draws, two fingers or the Move tool slide the view, right-click erases.
  const touches = new Map();
  const middle = () => { const a = [...touches.values()]; return { x: a.reduce((s, p) => s + p.x, 0) / a.length, y: a.reduce((s, p) => s + p.y, 0) / a.length }; };
  const slideFrom = () => { ed.slide = { m: middle(), x: ed.x, y: ed.y }; };
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'edit') return;
    cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size > 1) { if (ed.stroke) { ed.cells = ed.stroke.before; ed.stroke = null; refresh(); } return slideFrom(); }
    if (ed.pick === 'h' || e.button === 1) return slideFrom();
    const at = cellAt(e), again = ed.pick !== 'x' && (ed.pick === 'p' ? isPit(at.c) : ed.cells.get(at.c + ',' + at.r) === ed.pick);   // tapping the same piece again removes it
    const kind = e.button === 2 ? 'x' : again ? (ed.pick === 'p' ? 'fill' : 'x') : ed.pick;
    ed.slide = null; ed.stroke = { before: new Map(ed.cells), kind, last: at, drag: ['#', 'w', 'a', 'x', 'p', 'fill', 'u', 'd'].includes(kind) };
    put(at.c, at.r, kind); refresh();
  });
  cv.addEventListener('pointermove', e => {
    if (mode !== 'edit') return; hover = e.pointerType === 'mouse' ? cellAt(e) : null;
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ed.slide) { const m = middle(); return look(ed.slide.x - (m.x - ed.slide.m.x) / U, ed.slide.y + (m.y - ed.slide.m.y) / U); }
    const s = ed.stroke; if (!s || !s.drag) return;
    const at = cellAt(e), n = Math.max(Math.abs(at.c - s.last.c), Math.abs(at.r - s.last.r)); if (!n) return;
    for (let i = 1; i <= n; i++) put(Math.round(s.last.c + (at.c - s.last.c) * i / n), Math.round(s.last.r + (at.r - s.last.r) * i / n), s.kind);
    s.last = at; refresh();
  });
  function lift(e) {
    if (!touches.delete(e.pointerId) || !ed || mode !== 'edit') return;
    if (ed.slide) { if (touches.size) slideFrom(); else ed.slide = null; return; }
    const s = ed.stroke; ed.stroke = null;
    if (s && !same(s.before, ed.cells)) { ed.undo.push(s.before); if (ed.undo.length > 200) ed.undo.shift(); ed.redo = []; refresh(); check2(); }
  }
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('pointerleave', () => { hover = null; });
  cv.addEventListener('wheel', e => { if (mode === 'edit') { e.preventDefault(); if (e.shiftKey) look(ed.x, ed.y - (e.deltaY + e.deltaX) / 60); else look(ed.x + (e.deltaY + e.deltaX) / 40, ed.y); } }, { passive: false });
  addEventListener('keydown', e => {
    if (mode !== 'edit' || typing(e)) return;
    const z = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    if (e.key === 'ArrowRight') look(ed.x + 2, ed.y); else if (e.key === 'ArrowLeft') look(ed.x - 2, ed.y);
    else if (e.key === 'ArrowUp') look(ed.x, ed.y + 1); else if (e.key === 'ArrowDown') look(ed.x, ed.y - 1);
    else if (cmd && (z === 'y' || (z === 'z' && e.shiftKey))) timeTravel('redo', 'undo'); else if (cmd && z === 'z') timeTravel('undo', 'redo'); else return;
    e.preventDefault();
  });

  // Each palette picture is the real game drawing a single square.
  function drawPieces() {
    $('pieces').innerHTML = PIECES.map(p => `<button id="${pieceId(p[0])}"><canvas width="104" height="92"></canvas><span>${p[1]}</span></button>`).join('');
    const old = [g, W, H, U, base, camY, sim, mode, lv];
    for (const [k] of PIECES) {
      const b = $(pieceId(k)); b.onclick = () => { ed.pick = k; refresh(); };
      g = b.firstChild.getContext('2d'); g.scale(2, 2); W = 52; H = 46; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 3; const low = k === 'p';
      if (k === 'x') { g.translate(26, 23); g.rotate(-0.6); rr(g, -17, -9, 34, 18, 5); g.fillStyle = '#ff7fa5'; g.fill(); g.fillStyle = '#fff'; g.fillRect(-16, -8, 13, 16); rr(g, -17, -9, 34, 18, 5); g.stroke(); continue; }
      if (k === 'h') { g.lineWidth = 4; g.beginPath(); for (const a of [0, 1, 2, 3]) { g.save(); g.translate(26, 23); g.rotate(a * Math.PI / 2); g.moveTo(0, 0); g.lineTo(17, 0); g.moveTo(11, -6); g.lineTo(17, 0); g.lineTo(11, 6); g.restore(); } g.stroke(); continue; }
      U = k === 'g' ? 28 : low ? 26 : 34; base = low ? 12 : 40; camY = 0; mode = 'edit'; lv = official(0);
      sim = newSim(buildGrid(new Map(low ? [-1, -2, -3].map(r => ['20,' + r, 'x']) : [['20,0', k]]), {}), 0); sim.L.end = 999; sim.x = 20.5 - W / U * (0.5 - 0.28); world(THEMES[0], 0);
    }
    [g, W, H, U, base, camY, sim, mode, lv] = old;
  }

  function grid() {
    const left = Math.floor(ed.x), right = Math.ceil(ed.x + across()), top = py(ROWS), gy = py(-DEPTH), X = c => (c - ed.x) * U;
    if (X(LEAD) > 0) { g.fillStyle = 'rgba(59,23,64,.22)'; g.fillRect(0, top, X(LEAD), gy - top); }
    if (ed.bad >= 0) { g.fillStyle = 'rgba(255,30,70,.38)'; g.fillRect(X(Math.floor(ed.bad) - 1), top, U * 4, gy - top); }
    g.beginPath(); for (let c = left; c <= right; c++) { g.moveTo(X(c), top); g.lineTo(X(c), gy); } for (let r = -DEPTH; r <= ROWS; r++) { g.moveTo(0, py(r)); g.lineTo(W, py(r)); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(59,23,64,.16)'; g.stroke(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke();   // shows on light and dark skies
    for (let c = Math.max(0, Math.ceil(left / SPEED) * SPEED); c <= right; c += SPEED) oval(g, X(c), py(0), U * 0.13, U * 0.13, '#fff6e6');   // music beats
    if (hover && hover.c >= LEAD && hover.r >= -DEPTH && hover.r < ROWS && ed.pick !== 'h') { g.strokeStyle = '#fff'; g.lineWidth = 3; g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(X(hover.c), py(hover.r + 1), U, U); g.strokeRect(X(hover.c), py(hover.r + 1), U, U); }
    if (X(4) > -U) { g.save(); g.translate(X(3), py(0)); g.scale(U, U); cat(g, COATS[save.coat], GALLOP[1]); g.restore(); }
  }

  // ---- main loop ----
  function advance(dt) {
    const bps = lv.bpm / 60;
    if (mode === 'edit') { Music.pump(); think(); return; }
    if (mode === 'menu') {
      bot(sim); step(sim, dt * bps); sim.events.length = 0;
      if (sim.dead || sim.won) sim = newSim(sim.L, 0);
    } else if (mode === 'play') {
      let d = dt * bps; const b = Music.beat();
      if (b !== null) {                                   // follow the song so jumps stay on the beat
        const err = b - (sim.t + d);
        if (Math.abs(err) > 0.35) Music.start(lv.song, lv.bpm, sim.t); else d = Math.max(0, d + err * 0.12);
      }
      Music.pump(); step(sim, d);
      const ev = sim.events; sim.events = []; ev.forEach(onEvent);
      if (mode === 'play' && save.practice && sim.ground) { const c = sim.L.checks.filter(c => c <= sim.t).pop(); if (c > check) { check = c; checkFish = new Set(sim.got); } }
      const p = percent(); $('fill').style.width = p + '%'; $('pct').textContent = p + '%';
    } else if (mode === 'dead' && performance.now() - deadAt > 750) { attempts++; spawn(); }
  }
  function frame(now) {
    const dt = Math.min(0.12, (now - last) / 1000 || 0); last = now;
    advance(dt); draw(dt); requestAnimationFrame(frame);
  }
  window.CatRun = { get sim() { return sim; }, get mode() { return mode; } };   // handy in the console
  menu(); requestAnimationFrame(frame);
}
