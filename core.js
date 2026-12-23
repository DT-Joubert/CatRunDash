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
      b.b.gaga.b.......` }
  ];

  function build(def) {
    const L = { def, segs: [], spikes: [], crows: [], orbs: [], pads: [], fish: [], water: [], dogs: [], taps: [], checks: [0] };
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

  function heightAt(L, x) {
    for (const s of L.segs) if (x >= s.x0 && x < s.x1) return s.h;
    return 0;
  }

  // Where a dog is at time t. It steps smoothly over boxes and hops over cucumbers and water.
  function dogAt(L, d, t) {
    const x = d.x + (d.x / SPEED - t) * DOG_SPEED;
    let y = 0;
    for (let k = -3; k <= 3; k++) { const q = x + k * 0.25; y += Math.max(heightAt(L, q - 1), heightAt(L, q), heightAt(L, q + 1)) / 7; }
    let up = 0;
    for (const s of L.spikes) { const a = Math.abs(s.x - x); if (a < 1.3) up = Math.max(up, 1.5 * (1 - (a / 1.3) ** 2)); }
    for (const w of L.water) { const a = Math.abs((w.x0 + w.x1) / 2 - x); if (a < 1.6) up = Math.max(up, 1 - (a / 1.6) ** 2); }
    return { x, y: y + up, air: up > 0.05 };
  }

  function newSim(L, beat) {
    return { L, t: beat, x: beat * SPEED, y: heightAt(L, beat * SPEED), v: 0, ground: true, air: 0,
      held: false, buffer: 0, coyote: 0, dead: false, won: false, got: new Set(), used: new Set(), jumpT: -9, events: [] };
  }

  function press(s) { s.held = true; s.buffer = 0.17; }
  function release(s) { s.held = false; }

  function hop(s, v, kind) {
    s.v = v; s.ground = false; s.coyote = 0; s.buffer = 0; s.jumpT = s.t; s.events.push(kind);
  }

  function tick(s, dt) {
    const L = s.L;
    s.t += dt; s.x = s.t * SPEED;
    s.buffer -= dt; s.coyote -= dt;
    if (s.ground) s.coyote = 0.12;
    else { s.y += s.v * dt - G / 2 * dt * dt; s.v -= G * dt; }

    const floor = Math.max(heightAt(L, s.x - 0.3), heightAt(L, s.x + 0.3));
    if (s.y < floor - 0.35) return die(s, 'box');
    if (s.y <= floor + 1e-6 && s.v <= 0) {
      if (!s.ground) s.events.push('land');
      s.y = floor; s.v = 0; s.ground = true;
    } else if (s.ground && s.y > floor) { s.ground = false; s.v = 0; }

    for (const w of L.water) if (s.x > w.x0 && s.x < w.x1 && s.y < 0.3) return die(s, 'water');
    for (const k of L.spikes) if (Math.abs(k.x - s.x) < 0.48 && s.y < k.y + 0.72 && s.y > k.y - 0.9) return die(s, 'cucumber');
    for (const c of L.crows) if (Math.abs(c.x - s.x) < 0.7 && s.y + 0.8 > c.y - 0.3 && s.y < c.y + 0.3) return die(s, 'crow');
    L.dogs.forEach((d, i) => {
      if (Math.abs(d.x - s.x) > 14) return;
      const p = dogAt(L, d, s.t), gap = p.x - s.x;
      if (gap > 0 && gap < 8 && !s.used.has('d' + i)) { s.used.add('d' + i); s.events.push('bark'); }
      if (Math.abs(gap) < 0.62 && s.y < p.y + 0.72 && s.y + 0.8 > p.y) s.hitDog = true;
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
    if ((s.ground || (s.coyote > 0 && s.v <= 0)) && (s.held || s.buffer > 0)) hop(s, V, 'jump');
    if (s.x >= L.end) { s.won = true; s.events.push('win'); }
  }
  function die(s, by) { s.dead = true; s.by = by; s.events.push('die'); }

  function step(s, dt) {
    while (dt > 1e-9 && !s.dead && !s.won) { const d = Math.min(dt, 0.008); tick(s, d); dt -= d; }
  }

  // Plays a level by itself: used behind the menu and by test.js.
  function bot(s, offset) {
    if (s.next === undefined) s.next = s.L.taps.findIndex(t => t >= s.t - 0.01);
    if (s.next < 0) return;
    release(s);
    if (s.next < s.L.taps.length && s.t >= s.L.taps[s.next] + (offset || 0)) { press(s); s.next++; }
  }

  root.Core = { SPEED, LEVELS, build, heightAt, dogAt, newSim, press, release, step, bot };
})(typeof window === 'undefined' ? globalThis : window);
