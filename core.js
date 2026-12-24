// Cat Run Dash: level data and physics. No drawing or sound in here.
// Time is measured in beats and distance in blocks, so every obstacle lands on the music.
(function (root) {
  const SPEED = 4;                       // blocks per beat
  const JUMP_H = 2.4, AIR = 0.95;        // jump height (blocks) and airtime (beats)
  const G = 8 * JUMP_H / (AIR * AIR);
  const V = 4 * JUMP_H / AIR;
  const PAD_V = V * 1.35;
  const DOG_SPEED = 2.5;                 // blocks per beat, running left towards the cat

  /* Level tokens. Each is one beat long unless noted.
     .  rest            f  rest with a fish to jump for
     a  one cucumber    b  two cucumbers        v  low crow: stay on the ground
     g  a dog running left at you: jump over it
     u  jump up a box   d  step down a box      D  drop to the ground
     j  jump a gap of water
     p  a pit in the ground    q  a puddle in the ground
     o  yarn ball: jump, then tap again in the air (2 beats)
     P  cat bed: bounces you over a cucumber patch (2 beats)
     Q  cat bed that bounces you up three boxes (2 beats) */
  const LEVELS = [
    { name: 'Sunny rooftops', bpm: 118, level: 'Easy', map: `
      ....a...a...a.f.
      a.a...b...a.a.f.
      u...D...u.u.D...
      a.v.a.v.b...a.f.
      P.g...P.f...
      u.u.u.j.f.D...
      a.a.b.g.a.b...
      P.a.u.a.j.D...
      g.a.b...g.f.......` },
    { name: 'Fish harbour', bpm: 132, level: 'Medium', map: `
      ....a.a.b...a.a.
      b.f.u.j.j.a.D...
      o.g...o.b.f.
      u.uj.jd.D...v.a.
      b.g.P.b.P.g.f...
      Q.a.j.d.d.D...
      o.o.a.b.v.v.a.f.
      u.a.u.a.u.j.j.D...
      P.o.a.a.b.f.
      ag.b.ga.b.......` },
    { name: 'Moonlit alley', bpm: 146, level: 'Hard', map: `
      ....a.b.aa.b.a.
      o.b.o.b.aaa.f.
      uuu.jj.a.D...
      Q.jaj.b.d.D...
      v.b.v.g.aa.gg.f.
      P.P.o.g.b.a.
      u.b.ujuj.a.f.D...
      Q.u.a.jj.b.D...
      o.o.o.aaa.v.b.f.
      aab.aab.P.aa.
      uu.jjj.b.D...
      b.b.gaga.b.......` },
    { name: 'Garden party', bpm: 122, level: 'Easy', song: 3, scene: 3, map: `
      ....a...f...g...
      a.q.f...u.u.D...
      P...a.a.P.f...
      g...v.a.v.a.f...
      u.j.j.f.D...
      b...p.g.q...f...
      u.a.u.f.u.D...
      P.g.P.a.f...
      j...j.a.j.g.
      p.b.q.f.......` },
    { name: 'Snowy village', bpm: 128, level: 'Medium', song: 4, scene: 4, map: `
      ....a.a.j.j.b...
      u.u.u.d.d.a.D...
      j.a.jj..b.f.
      o.a.j.o.g...
      u.j.a.j.b.u.j.D...
      v.p.v.v.g.q.f...
      Q.j.j.a.d.a.D...
      P.P.a.j.a.f.
      uj.uj.uj.a.D...
      g.p.j.qa.f.......` },
    { name: 'Dog park', bpm: 136, level: 'Medium', song: 1, scene: 3, map: `
      ....g...g.g.p...
      gg..g.b.g.f.
      u.g.g.u.g.D...
      v.g.v.g.gg.b.f..
      P.g.g.P.gg..
      o.g.o.g.g.f.
      Q.g.j.g.d.g.D...
      gg.p.gg.q.g.f...
      u.gg.j.gg.u.g.D...
      ggg.b.ggg.......` },
    { name: 'Moon cheese', bpm: 142, level: 'Hard', song: 5, scene: 5, map: `
      ....P.b.P.b.aa.
      Q.j.b.Q.jj.D...
      o.P.o.P.a.f.
      jj.p.jj.b.g.p.
      Q.g.a.d.j.d.b.D...
      v.o.v.o.v.g.f.
      uu.b.uu.g.jj.D...
      P.o.b.P.o.g.f.
      Q.aa.j.Q.b.j.D...
      o.o.P.P.b.
      pp.jj.gg.q.......` },
    { name: 'Nine lives', bpm: 156, level: 'Expert', song: 2, scene: 2, map: `
      ....b.p.aab.g.
      o.o.b.jj.gg.b.
      uuuu.bjb.a.D...
      v.b.v.g.v.aaa.f.
      Q.jj.b.u.jaj.D...
      P.o.P.o.bb.g.
      aajj.ggaa.b.f.
      Q.Q.b.j.g.jj.D...
      o.b.o.g.o.aa.
      ujuj.b.ga.d.b.D...
      P.P.P.b.gg.f.
      v.gg.v.pp.v.q.
      uu.jbj.uu.gg.D...
      apap.qb.gggg.b.......` }
  ];

  function build(def) {
    const L = { def, gaps: [], segs: [], spikes: [], crows: [], orbs: [], pads: [], fish: [], water: [], dogs: [], taps: [], checks: [0] };
    let b = 0, h = 0;
    const seg = (x0, x1, hh) => {
      const p = L.segs[L.segs.length - 1];
      if (p && p.h === hh && Math.abs(p.x1 - x0) < 0.01) p.x1 = x1; else L.segs.push({ x0, x1, h: hh });
    };
    const chars = def.map.replace(/\s/g, '');
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i], x = b * SPEED, h0 = h;
      let len = 1, start = 2;
      if ((c === '.' || c === 'a') && chars[i - 1] !== 'D' && b - L.checks[L.checks.length - 1] >= 14) L.checks.push(b);
      const spikes = (...at) => at.forEach(o => L.spikes.push({ x: x + o, y: h0 }));
      if (c === 'a') { spikes(1.9); L.taps.push(b); }
      if (c === 'b') { spikes(1.4, 2.4); L.taps.push(b); }
      if (c === 'g') { L.dogs.push({ x: x + 1.9 }); L.taps.push(b); }   // x is where it meets the cat
      if (c === 'f') { L.fish.push({ x: x + 1.9, y: h0 + 2.9 }); L.taps.push(b); }
      if (c === 'v') L.crows.push({ x: x + 2, y: h0 + 1.95 });
      if (c === 'u') { h++; L.taps.push(b); }
      if (c === 'd') h = Math.max(0, h - 1);
      if (c === 'D') h = 0;
      if (c === 'p' || c === 'q') { L.gaps.push({ x0: x + 0.9, x1: x + 2.9, wet: c === 'q' }); L.taps.push(b); }
      if (c === 'j') {
        if (h) L.segs[L.segs.length - 1].x1 = x + 0.9;
        start = 2.6; L.taps.push(b);
        L.water.push({ x0: x + 0.9, x1: x + start });
      }
      if (c === 'o') { len = 2; spikes(1.6, 2.6, 3.6, 4.6); L.orbs.push({ x: x + 2, y: h0 + 2.7 }); L.taps.push(b, b + 0.5); }
      if (c === 'P') { len = 2; L.pads.push({ x: x + 1.5, y: h0 }); spikes(2.9, 3.9, 4.9); }
      if (c === 'Q') { len = 2; L.pads.push({ x: x + 1.5, y: h0 }); h += 3; if (h0) seg(x + 2, x + 3.6, h0); start = 3.6; }
      if (h) seg(x + start, x + len * SPEED + 2, h);
      b += len;
    }
    L.beats = b;
    L.end = (b - 3) * SPEED;
    return L;
  }

  // ---- grid levels, made in the level creator ----
  // Cells are one block square and kept in a Map from "column,row" to a letter:
  // # box, a cucumber, g dog, v crow, f fish, w water, o yarn ball, P cat bed
  // u ramp going up, d ramp going down.
  // Row 0 sits on the ground. The ground is solid from row -1 down to row -DEPTH, except where a
  // cell says otherwise: x is dug out, and any other piece there sits in a dug-out square.
  const ROWS = 12, DEPTH = 12, LEAD = 8, LAST = 1600;

  function buildGrid(cells, def) {
    const L = { def, grid: true, tiles: new Map(), gaps: [], segs: [], spikes: [], crows: [], orbs: [], pads: [], fish: [], water: [], dogs: [], taps: [], checks: [0] };
    const all = [...cells].map(([k, v]) => { const [c, r] = k.split(',').map(Number); return { c, r, v }; }).sort((a, b) => a.r - b.r || a.c - b.c);
    let last = LEAD;
    for (const { c, r, v } of all) {
      const x = c + 0.5; last = Math.max(last, c);
      L.tiles.set(c * 64 + r + 16, { '#': 1, u: 2, d: 3 }[v] || 0);
      if (v === 'a') L.spikes.push({ x, y: r });
      if (v === 'g') L.dogs.push({ x, y: r });
      if (v === 'v') L.crows.push({ x, y: r + 0.5 });
      if (v === 'f') L.fish.push({ x, y: r + 0.5 });
      if (v === 'o') L.orbs.push({ x, y: r + 0.5 });
      if (v === 'P') L.pads.push({ x, y: r });
      if (v === 'w') { const p = L.water[L.water.length - 1]; if (p && p.y === r && p.x1 === c) p.x1 = c + 1; else L.water.push({ x0: c, x1: c + 1, y: r }); }
    }
    for (const d of L.dogs) d.path = trail(L, d);
    L.end = last + 10; L.beats = Math.ceil(L.end / SPEED) + 3;
    // practice checkpoints go on flat, empty stretches
    const things = [...L.spikes, ...L.dogs, ...L.crows, ...L.pads, ...L.orbs, ...L.water.flatMap(w => [{ x: w.x0 }, { x: w.x1 }])];
    for (let b = 14; b * SPEED < L.end - 8; b++) {
      const x = b * SPEED, h = heightAt(L, x);
      if (b - L.checks[L.checks.length - 1] < 14 || things.some(t => t.x > x - 1 && t.x < x + 4)) continue;
      if ([-1, 1, 2, 3].every(d => heightAt(L, x + d) === h)) L.checks.push(b);
    }
    return L;
  }

  // Text form: columns as "gap:rows/dug", gap in base 36, rows from the ground up, dug from the
  // surface down, "*n" for repeats.
  function encode(cells) {
    const cols = new Map();
    for (const [k, v] of cells) { const [c, r] = k.split(',').map(Number); if (!cols.has(c)) cols.set(c, [[], []]); const o = cols.get(c); if (r < 0) o[1][-1 - r] = v; else o[0][r] = v; }
    const out = [], text = a => Array.from(a, v => v || '.').join(''); let prev = 0;
    for (const c of [...cols.keys()].sort((a, b) => a - b)) {
      const [up, down] = cols.get(c), t = text(up) + (down.length ? '/' + text(down) : ''), l = out[out.length - 1];
      if (l && c === prev + 1 && l.t === t) l.n++; else out.push({ d: c - prev, t, n: 1 });
      prev = c;
    }
    return out.map(o => o.d.toString(36) + ':' + o.t + (o.n > 1 ? '*' + o.n : '')).join('_');
  }
  function decode(text) {
    const cells = new Map(); let c = 0;
    if (typeof text !== 'string' || text.length > 90000) return null;
    for (const part of text ? text.split('_') : []) {
      const m = /^([0-9a-z]{1,3}):([.#agvfwoPud]{0,12})(?:\/([.xagvfwoPud]{1,12}))?(?:\*(\d{1,4}))?$/.exec(part); if (!m || !(m[2] || m[3])) return null;
      for (let i = 0, n = +(m[4] || 1); i < n; i++) {
        c += i ? 1 : parseInt(m[1], 36); if (c < LEAD || c > LAST) return null;
        [...m[2]].forEach((v, r) => { if (v !== '.') cells.set(c + ',' + r, v); });
        [...(m[3] || '')].forEach((v, r) => { if (v !== '.') cells.set(c + ',' + (-1 - r), v); });
      }
    }
    return cells;
  }
  // Turns a level from the first, beat-by-beat creator into grid cells.
  function migrate(map) {
    const cells = new Map(), put = (c, r, v) => { if (r < ROWS && c <= LAST) cells.set(c + ',' + r, v); };
    const boxes = (from, to, h) => { for (let c = from; c < to; c++) for (let r = 0; r < Math.min(h, ROWS - 1); r++) put(c, r, '#'); };
    let x = LEAD, h = 0;
    for (const c of map) {
      const y = Math.min(h, ROWS - 1), len = 'oPQ'.includes(c) ? 8 : 4; let from = 2;
      if (c === 'a') put(x + 1, y, 'a');
      if (c === 'b') { put(x + 1, y, 'a'); put(x + 2, y, 'a'); }
      if (c === 'g') put(x + 1, y, 'g');
      if (c === 'v') put(x + 1, y + 1, 'v');
      if (c === 'f') put(x + 1, y + 2, 'f');
      if (c === 'o') { for (const d of [1, 2, 3, 4]) put(x + d, y, 'a'); put(x + 2, y + 2, 'o'); }
      if (c === 'P') { put(x + 1, y, 'P'); for (const d of [2, 3, 4]) put(x + d, y, 'a'); }
      if (c === 'j') { for (const d of [1, 2]) { for (let r = 0; r < ROWS; r++) cells.delete(x + d + ',' + r); put(x + d, 0, 'w'); } from = 3; }
      if (c === 'Q') { put(x + 1, y, 'P'); if (h) boxes(x + 2, x + 4, h); h += 3; from = 4; }
      if (c === 'u') h++; if (c === 'd') h = Math.max(0, h - 1); if (c === 'D') h = 0;
      boxes(x + from, x + len + 2, h); x += len;
    }
    return cells;
  }

  function segAt(L, x) {
    for (const s of L.segs) if (x >= s.x0 && x < s.x1) return s.h;
    return 0;
  }
  const gapAt = (L, x) => L.gaps.some(g => x > g.x0 && x < g.x1);
  // What fills a square of a grid level: 0 nothing, 1 solid, 2 ramp up, 3 ramp down.
  function tile(L, c, r) { const v = L.tiles.get(c * 64 + r + 16); return v === undefined ? (r < 0 && r >= -DEPTH ? 1 : 0) : v; }
  const topOf = (t, r, x) => t === 1 ? r + 1 : r + (t === 2 ? x - Math.floor(x) : 1 - x + Math.floor(x));
  function heightAt(L, x) {
    if (!L.grid) return segAt(L, x);
    for (let r = ROWS - 1; r >= -DEPTH; r--) { const t = tile(L, Math.floor(x), r); if (t) return topOf(t, r, x); }
    return 0;
  }
  // The ground a dog runs along, followed left and right from where it meets the cat, every half block.
  // It climbs walls, follows slopes and drops of up to three blocks, and leaps anything deeper.
  function trail(L, d) {
    const at = {}, walk = (x, h) => {
      const c = Math.floor(x); let r = Math.floor(h + 0.05);
      if (tile(L, c, r)) { while (tile(L, c, r + 1)) r++; return topOf(tile(L, c, r), r, x); }
      for (let q = r - 1; q >= r - 3; q--) { const t = tile(L, c, q); if (t) return topOf(t, q, x); }
      return h;
    };
    at[0] = d.y;
    for (const dir of [-1, 1]) for (let i = 1, h = d.y; i < 60; i++) at[i * dir] = h = walk(d.x + i * dir / 2, h);
    return at;
  }

  // Where a dog is at time t. It steps smoothly over boxes and hops over cucumbers and water.
  function dogAt(L, d, t) {
    const x = d.x + (d.x / SPEED - t) * DOG_SPEED;
    let y = 0;
    for (let k = -3; k <= 3; k++) { const q = x + k * 0.25; y += (d.path ? d.path[Math.max(-59, Math.min(59, Math.round((q - d.x) * 2)))] : Math.max(segAt(L, q - 1), segAt(L, q), segAt(L, q + 1))) / 7; }
    let up = 0;
    for (const s of L.spikes) { const a = Math.abs(s.x - x); if (a < 1.3 && Math.abs(s.y - y) < 1.5) up = Math.max(up, 1.5 * (1 - (a / 1.3) ** 2)); }
    for (const w of L.water) { const a = Math.abs((w.x0 + w.x1) / 2 - x); if (a < 1.6 && Math.abs((w.y || 0) - y) < 1.5) up = Math.max(up, 1 - (a / 1.6) ** 2); }
    for (const g of L.gaps) { const half = (g.x1 - g.x0) / 2, a = Math.abs(g.x0 + half - x), far = half + 1.1; if (a < far && y < 0.5) up = Math.max(up, (half * 0.5 + 0.7) * (1 - (a / far) ** 2)); }
    return { x, y: y + up, air: up > 0.05 };
  }

  function newSim(L, beat) {
    return { L, t: beat, x: beat * SPEED, y: heightAt(L, beat * SPEED), v: 0, ground: true, slope: 0, care: 0,
      held: false, buffer: 0, coyote: 0, dead: false, won: false, got: new Set(), used: new Set(), jumpT: -9, events: [] };
  }

  function press(s) { s.held = true; s.buffer = 0.17; }
  function release(s) { s.held = false; }

  function hop(s, v, kind) {
    s.v = v; s.ground = false; s.coyote = 0; s.buffer = 0; s.jumpT = s.t; s.events.push(kind);
  }

  function tick(s, dt) {
    const L = s.L, y0 = s.y;
    s.t += dt; s.x = s.t * SPEED;
    s.buffer -= dt; s.coyote -= dt;
    if (s.ground) s.coyote = 0.12;
    else { s.y += s.v * dt - G / 2 * dt * dt; s.v -= G * dt; }

    let floor = Math.max(segAt(L, s.x - 0.3), segAt(L, s.x + 0.3));
    if (floor === 0 && gapAt(L, s.x - 0.1) && gapAt(L, s.x + 0.1)) floor = -99;
    if (L.grid) {
      floor = -99;
      const mid = Math.floor(s.x), high = Math.floor(s.y + 0.78), low = Math.floor(s.y) - 2; let ramp = -99, slope = 0;
      const blocked = r => {                                 // true when hit from the side; from below it only stops the jump
        if (y0 + 0.8 > r + 0.15) return true;
        s.y = r - 0.8; s.v = Math.min(0, s.v); return false;
      };
      for (let r = high; r >= low; r--) {                    // ramps count where the middle of the cat is
        const t = tile(L, mid, r); if (t < 2) continue;
        const top = topOf(t, r, s.x);
        if (s.y >= top - 0.4) { floor = top; ramp = r; slope = t === 2 ? 1 : -1; break; }
        if (r < s.y + 0.78 && blocked(r)) return die(s, 'box');
      }
      for (let c = Math.floor(s.x - 0.3); c <= Math.floor(s.x + 0.3); c++) for (let r = high; r >= low; r--) {
        if (tile(L, c, r) !== 1 || (c !== mid && r <= ramp)) continue;   // a ramp carries the cat over the edge of the next box
        if (s.y >= r + 0.65) { if (r < 0 && (c < Math.floor(s.x - 0.1) || c > Math.floor(s.x + 0.1))) continue;   // so even a one-square hole matters
          if (r + 1 > floor) { floor = r + 1; slope = 0; } }
        else if (r < s.y + 0.78 && blocked(r)) return die(s, 'box');
      }
      if (s.ground && s.y > floor && s.y - floor < dt * SPEED + 0.03) s.y = floor;       // stay on the way down a slope
      if (s.y <= floor) s.slope = slope;
    }
    if (s.y < 0.08) for (const g of L.gaps) if (g.wet && s.x > g.x0 + 0.1 && s.x < g.x1 - 0.1 && floor < 0) return die(s, 'water');
    if (s.y < (L.grid ? -DEPTH - 2 : -1.6)) return die(s, 'pit');
    if (s.y < floor - 0.35) return die(s, 'box');
    if (s.y <= floor + 1e-6 && s.v <= 0) {
      if (!s.ground) s.events.push('land');
      s.y = floor; s.v = 0; s.ground = true;
    } else if (s.ground && s.y > floor) { s.ground = false; s.v = s.slope > 0 ? SPEED : 0; }   // fly off the end of a ramp

    for (const w of L.water) if (s.x > w.x0 - s.care && s.x < w.x1 + s.care && s.y < (w.y || 0) + (w.y < 0 ? 0.9 : 0.3) && s.y > (w.y || 0) - 0.8) return die(s, 'water');
    for (const k of L.spikes) if (Math.abs(k.x - s.x) < 0.48 + s.care && s.y < k.y + 0.72 && s.y > k.y - 0.9) return die(s, 'cucumber');
    for (const c of L.crows) if (Math.abs(c.x - s.x) < 0.7 + s.care && s.y + 0.8 > c.y - 0.3 && s.y < c.y + 0.3) return die(s, 'crow');
    L.dogs.forEach((d, i) => {
      if (Math.abs(d.x - s.x) > 14) return;
      const gap = d.x + (d.x / SPEED - s.t) * DOG_SPEED - s.x;
      if (gap > 0 && gap < 8 && !s.used.has('d' + i)) { s.used.add('d' + i); s.events.push('bark'); }
      if (Math.abs(gap) < 0.62 + s.care) { const p = dogAt(L, d, s.t); if (s.y < p.y + 0.72 && s.y + 0.8 > p.y) s.hitDog = true; }
    });
    if (s.hitDog) return die(s, 'dog');
    L.fish.forEach((f, i) => {
      if (!s.got.has(i) && Math.abs(f.x - s.x) < 0.8 && Math.abs(f.y - s.y - 0.4) < 0.9) { s.got.add(i); s.events.push('fish'); }
    });
    L.pads.forEach((p, i) => {
      if (!s.used.has('p' + i) && Math.abs(p.x - s.x) < 0.5 && s.y < p.y + 0.35 && s.y > p.y - 0.1) { s.used.add('p' + i); hop(s, PAD_V, 'pad'); }
    });
    L.orbs.forEach((o, i) => {
      if (!s.used.has('o' + i) && !s.ground && s.buffer > 0 && Math.hypot(o.x - s.x, o.y - s.y - 0.4) < 1.35) { s.used.add('o' + i); hop(s, V, 'orb'); }
    });
    if ((s.ground || (s.coyote > 0 && s.v <= SPEED)) && (s.held || s.buffer > 0)) hop(s, V, 'jump');
    if (s.x >= L.end) { s.won = true; s.events.push('win'); }
  }
  function die(s, by) { s.dead = true; s.by = by; s.events.push('die'); }

  function step(s, dt, most) {
    while (dt > 1e-9 && !s.dead && !s.won) { const d = Math.min(dt, most || 0.008); tick(s, d); dt -= d; }
  }

  // Looks for any way to finish a level by trying a jump at every sixteenth of a beat.
  // A generator, so the creator can spread the work over several frames.
  // It keeps a little clear of every hazard, so a level it passes leaves room for human timing.
  function* solve(level) {
    const L = Object.assign({}, level, { fish: [] });
    let states = [{ s: Object.assign(newSim(L, 0), { care: 0.15 }), taps: null }], far = 0;
    while (states.length) {
      const next = new Map();
      for (const st of states) {
        const orb = !st.s.ground && L.orbs.some((o, i) => !st.s.used.has('o' + i) && Math.hypot(o.x - st.s.x, o.y - st.s.y - 0.4) < 1.25);
        for (const jump of st.s.ground || orb ? [false, true] : [false]) {
          const s = Object.assign({}, st.s, { used: new Set(st.s.used), got: new Set(), events: [] });
          if (jump) { press(s); release(s); }
          step(s, 0.0625, 0.016); far = Math.max(far, s.t);
          const taps = jump ? { t: st.s.t, prev: st.taps } : st.taps;
          if (s.won) { const list = []; for (let p = taps; p; p = p.prev) list.unshift(p.t); return { ok: true, taps: list }; }
          if (s.dead) continue;
          const key = (s.ground ? 'g' + s.y : Math.round(s.y * 16) + ',' + Math.round(s.v * 6)) + [...s.used].filter(u => u[0] !== 'd').slice(-3);
          if (!next.has(key) && next.size < 300) next.set(key, { s, taps });
        }
      }
      states = [...next.values()]; yield;
    }
    return { ok: false, at: far };
  }

  // Plays a level by itself: used behind the menu and by test.js.
  function bot(s, offset) {
    if (s.next === undefined) s.next = s.L.taps.findIndex(t => t >= s.t - 0.01);
    if (s.next < 0) return;
    release(s);
    if (s.next < s.L.taps.length && s.t >= s.L.taps[s.next] + (offset || 0)) { press(s); s.next++; }
  }

  root.Core = { SPEED, ROWS, DEPTH, tile, LEAD, LAST, LEVELS, build, buildGrid, encode, decode, migrate, solve, heightAt, dogAt, newSim, press, release, step, bot };
})(typeof window === 'undefined' ? globalThis : window);
