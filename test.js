// Run with: node test.js
// Checks that every level, and every practice checkpoint, can be finished, including with imperfect timing.
require('./core.js');
const C = globalThis.Core;
let bad = 0;
C.LEVELS.forEach(def => {
  const L = C.build(def);
  const play = (from, off) => {
    const s = C.newSim(L, from);
    while (!s.dead && !s.won) { C.bot(s, typeof off === 'function' ? off() : off); C.step(s, 0.005); }
    return s;
  };
  console.log(`\n${def.name}: ${L.beats} beats, ${Math.round(L.beats * 60 / def.bpm)} s, ${L.fish.length} fish, ${L.checks.length} checkpoints`);
  for (const ms of [-40, -20, 0, 20, 40]) {
    const s = play(0, ms / 1000 * def.bpm / 60);
    console.log(`  taps ${ms} ms: ${s.won ? 'finished, fish ' + s.got.size : `died on ${s.by} at beat ${s.t.toFixed(2)}`}`);
    if (!s.won) bad++;
  }
  for (const c of L.checks) { const s = play(c, 0); if (!s.won) { bad++; console.log(`  checkpoint ${c} died on ${s.by} at beat ${s.t.toFixed(2)}`); } }
  const idle = C.newSim(L, 0); C.step(idle, 999); if (idle.won) { bad++; console.log('  finished without jumping!'); }
});
console.log(bad ? `\n${bad} problems` : '\nAll levels can be finished');
process.exit(bad ? 1 : 0);
