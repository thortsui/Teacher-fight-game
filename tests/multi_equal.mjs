// 物理「重力等值」：8 個人隨機站位很多次，每一波每個人都要有走得到的羽毛格。用測試指令觸發。用法：PW=… node tests/multi_equal.mjs [次數]
import * as G from './game_lib.mjs'; const N = +(process.argv[2] || 60), w = await G.serve(), br = await G.launch(), p = await G.open(br, w.url, { tag: 's', viewport: { width: 640, height: 360 } }); await G.solo(p); await p.evaluate(() => { const s = __moyu.LB.s; s.setCap(8); s.setBots(7); }); await G.begin([p], 'sci', 4);
const r = await p.evaluate(async N => {
  const m = __moyu, D = new Float32Array(m.GW * m.GH), out = { men: 0, waves: 0, one: 0, none: 0, own: 0, far: [], one_: [] }; let last = null; setInterval(() => m.setPhp(150), 50);
  for (let n = 0; n < N; n++) {
    m.asHost(() => { m.B.q = []; m.B.path = null; m.B.stage = n % 2; m.B.hp = n % 2 ? 900 : 2000; m.MP.s.co.s.boss.hp = m.B.hp; m.B.st = 'rec'; m.castSp('equal'); });
    const t = performance.now(); while (performance.now() - t < 5200) {
      await new Promise(requestAnimationFrame); const S = m.scSafe; if (S && S !== last && S.dbg) { last = S; const [C, A] = S.dbg; if (!A) { out.noA = (out.noA || 0) + 1; continue; } out.waves++; out.men = Math.max(out.men, A.length); for (const a of A) { m.flood(D, a[0], a[1]); const own = C.find(c => Math.abs(a[0] - c.x) <= c.w / 2 && Math.abs(a[1] - c.z) <= c.d / 2), L = C.filter(c => c.s).map(c => D[m.gz(c.z) * m.GW + m.gx(c.x)] * m.CS).sort((x, y) => x - y); if (own && own.s) out.own++; if (!(L[0] < 3.6)) { out.none++; out.far.push([a, L[0]]); } else if (!(L[1] < 3.6)) { out.one++; out.one_.push([a, L.slice(0, 2)]); } out.max = Math.max(out.max || 0, L[0]); } }
      if (performance.now() - t < 60) for (const q of m.MP.s.co.s.men) if (q.bot && !q.__set) { let x, z; do { x = -8.5 + Math.random() * 17; z = -7 + Math.random() * 17; m.flood(D, x, z); } while (D.reduce((s, v) => s + (v < 1e5), 0) < 400); q.x = x; q.z = z; }
    }
  } return out;
}, N); r.far = r.far.slice(0, 5); r.one_ = r.one_.slice(0, 5); console.log(JSON.stringify(r)); const bad = r.none || !r.waves || r.noA || G.errs.length; console.log(bad ? '失敗' : '每人每波都有走得到的羽毛格', [...new Set(G.errs)].slice(0, 3)); await br.close(); w.close(); process.exit(bad ? 1 : 0);
