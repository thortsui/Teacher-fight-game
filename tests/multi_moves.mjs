// 每一科每一招：房主用測試指令施放，兩台真連線的瀏覽器各自記錄危險區、投射物、小兵，最後比對是不是同一招、同一個位置。
// 用法：PW=… node tests/multi_moves.mjs <截圖資料夾> [科目,科目] [ms 延遲] ；結果是測試指令觸發，不是自然打出來的
import * as G from './game_lib.mjs';
const M = { civ: 'stamp vote protest stamp3', eng: 'word spell listen past', ear: 'rock quake plate boulder cosmos', che: 'tube acid mix states', his: 'army pit fire bury', geo: 'rift monsoon world rock', mat: 'pyth root curve', phy: 'react equal pend giant', chi: 'ink poem fall seven' };
const out = process.argv[2] || '.', who = (process.argv[3] || Object.keys(M).join()).split(','), w = await G.serve(), br = await G.launch(); let bad = 0, n = 0;
const L_ = +(process.argv[4] || 0), INIT = L_ ? `{const S=RTCDataChannel.prototype.send;RTCDataChannel.prototype.send=function(d){const rel=this.maxRetransmits===null&&this.maxPacketLifeTime===null;if(!rel&&Math.random()<.08)return;const t=performance.now(),at=Math.max(rel?this.__n||0:0,t+${L_}/2+Math.random()*${L_}*.4);this.__n=at;setTimeout(()=>{if(this.readyState==='open')try{S.call(this,d)}catch(e){}},at-t)}}` : '';
const REC = () => { const m = __moyu, X = window.__x = { z: {}, p: {}, mob: {}, st: [], hit: 0 }; let l = 0, ls = ''; const f = () => { requestAnimationFrame(f); if (!m.MP) return; for (const h of m.hz) if (h.k && h.zone) { const z = h.zone; X.z[h.k] = [z.x, z.z, z.r ?? z.w, z.l ?? 0, z.a ?? 0].map(v => +v.toFixed(2)); } for (const p of m.pjs) if (p.k && p.s === 'fly') X.p[p.k] = [p.x, p.z, ...(p.v ? [p.v.x ?? p.v[0], p.v.z ?? p.v[2]] : [])].map(v => +(+v).toFixed(1)); for (const k of m.mobs) if (k.id) X.mob[k.id] = [+k.x.toFixed(1), +k.z.toFixed(1)]; const s = m.B.st + (m.B.st === 'cast' ? ':' + m.B.cs : ''); if (s !== ls) { X.st.push(s); ls = s; } if (performance.now() - l > 200) { l = performance.now(); m.setPhp(150); } }; f(); };
try {
  const a = await G.open(br, w.url, { tag: 'A', init: INIT }), b = await G.open(br, w.url, { tag: 'B', init: INIT }); const code = await G.host(a); await G.join(b, code); await G.begin([a, b], ...G.T_[who[0]]); let first = true;
  for (const t of who) {
    const [g, i] = G.T_[t], cur = await a.evaluate(() => __moyu.LB.s.room.opt.group);
    if (!first) { if (cur !== g) { await a.evaluate(() => __moyu.LB.s.toLobby()); await b.waitForFunction(() => __moyu.LB.at === 'lobby'); await G.begin([a, b], g, i); } else { await a.evaluate(i => __moyu.MP.s.co.enter(i), i); await b.waitForFunction(i => __moyu.MP.f.stage === i && __moyu.MP.f.st === 'fight', i, { timeout: 20000 }); } } first = false; await G.sleep(500);
    await a.evaluate(() => { __moyu.B.stage = 0; });
    for (const s of (process.env.ONLY || M[t]).split(' ')) {
      let px = ''; n++; for (const p of [a, b]) await p.evaluate(REC); await a.evaluate(([s, k]) => { const m = __moyu, ids = m.MP.f.men.map(q => q.id); m.mpAim_(ids[k]); if (s === 'giant') m.B.big = 0; m.asHost(() => { m.B.q = []; m.B.path = null; m.B.stage = 0; m.B.st = 'rec'; m.castSp(s); }); return 'c' + m.B.ks; }, [s, n % 2]).then(k => { px = k; });
      const long = { cosmos: 17000, world: 25000, equal: 7500, states: 6500, listen: 8000, monsoon: 9000, poem: 8000, seven: 8000, protest: 7000, pend: 7000 }[s] || 5200; await G.sleep(1300); await a.screenshot({ path: `${out}/${t}_${s}_A.png` }); await b.screenshot({ path: `${out}/${t}_${s}_B.png` }); await G.sleep(long - 1300 + L_ * 2);
      const A = await a.evaluate(() => __x), B = await b.evaluate(() => __x), why = [];
      for (const [nm, tol] of [['z', .12], ['p', 1.2]]) { /* 只比這一招自己的；前一招的尾巴、後面自然出的招可能跨過取樣時間 */ const own = o => Object.keys(o).filter(k => k.startsWith(px) && !/\d/.test(k[px.length] || '')), ka = own(A[nm]), kb = own(B[nm]), miss = ka.filter(k => !kb.includes(k)), ex = kb.filter(k => !ka.includes(k)), off = ka.filter(k => kb.includes(k) && A[nm][k].some((v, i) => Math.abs(v - B[nm][k][i]) > tol)); if (miss.length) why.push(nm + ' 訪客沒出現 ' + miss.slice(0, 4)); if (ex.length) why.push(nm + ' 訪客多出 ' + ex.slice(0, 4)); if (off.length) why.push(nm + ' 位置不同 ' + off.slice(0, 3).map(k => k + JSON.stringify([A[nm][k], B[nm][k]]))); }
      if (Object.keys(A.mob).sort().join() !== Object.keys(B.mob).sort().join()) why.push('小兵不同'); if (!B.st.some(x => x === 'cast:' + s)) why.push('訪客沒播這招 ' + B.st);
      const e = G.errs.splice(0); if (e.length) why.push('錯誤 ' + [...new Set(e)].slice(0, 2).join(' | ')); if (why.length) bad++; console.log(why.length ? '✗' : '✓', t, s, px, '這招的危險區', Object.keys(A.z).filter(k => k.startsWith(px)).length, '投射物', Object.keys(A.p).filter(k => k.startsWith(px)).length, '小兵', Object.keys(A.mob).length, why.join('；'));
    }
  }
} catch (e) { bad++; console.log('✗', e.message.split('\n')[0], G.errs.slice(0, 3)); }
await br.close(); w.close(); console.log(bad ? `失敗 ${bad}` : '全部一致', n, '招'); process.exit(bad ? 1 : 0);
