// 估算這台裝置大概能順順地跑幾個人。只是建議，不擋人；結果只留在這一頁的記憶體，不存檔也不傳出去。取自 Sheep year game（同作者），改成 2～8 人。
// 兩種做法：guess() 只看硬體資料，馬上有答案；Device 用真的場景量「沒有角色」和「有 k 個角色」各畫一次要多久，比較準，由遊戲在首頁閒著時執行。
export const BENCH = {
  wait: 1.2, warm: 3, rounds: 22,   // 閒置幾秒後開始、丟掉幾輪、量幾輪
  budget: 21,      // 一幀最多花幾毫秒（畫面和顯示晶片的時間相加，實際上兩邊會重疊，所以比 16.7 寬）
  other: 2,        // 特效、介面、規則：每人的成本再乘幾倍（沿用原專案的實測，接進本遊戲後要重量）
  phone: .85, min: 2, max: 8,
  soft: 2, lowMem: [2, 3], lowCore: [2, 2],
};
const SOFT = /swiftshader|llvmpipe|softpipe|basic render/i, lim = n => Math.max(BENCH.min, Math.min(BENCH.max, Math.floor(n)));
export const grade = n => n >= 7 ? '強' : n >= 4 ? '中' : '弱';
/** m＝{ base, each（毫秒）, cores, mem, gpu, phone } → 建議人數（含自己和 NPC） */
export function advise(m, B = BENCH) {
  let n = 1 + (B.budget * (m.phone ? B.phone : 1) - m.base) / Math.max(.02, m.each * B.other); if (SOFT.test(m.gpu || '')) n = Math.min(n, B.soft);
  if (m.mem && m.mem <= B.lowMem[0]) n = Math.min(n, B.lowMem[1]); if (m.cores && m.cores <= B.lowCore[0]) n = Math.min(n, B.lowCore[1]); return lim(n);
}
/** 這台裝置的硬體資料。gl 可省略 */
export function hardware(gl) {
  let gpu = ''; try { const x = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (gl) gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch { }
  const n = typeof navigator === 'undefined' ? {} : navigator; return { cores: n.hardwareConcurrency || 0, mem: n.deviceMemory || 0, gpu, phone: typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches };
}
/** 還沒實測時的保守估計。iPhone 不提供記憶體大小（mem 是 0），當成中等 */
export function guess(h) { if (SOFT.test(h.gpu || '')) return BENCH.soft; let n = h.phone ? 4 : 6; if (h.cores && h.cores <= 4) n -= 2; if (h.mem && h.mem <= 4) n -= 1; if (h.mem && h.mem <= 2) n = 2; if (!h.phone && h.cores >= 12) n += 2; return lim(n); }
/** 去掉最慢的三成再平均，避開偶爾的卡頓 */
const mean = l => { const s = [...l].sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(l.length * .7))); return s.reduce((a, b) => a + b, 0) / s.length; };
/** scene：{ gl, count 測試角色有幾個, draw(顯示角色?) 畫一次, begin?() 鎖住自動畫質, end?() 還原 }。每幀呼叫 step(秒, 是不是停在首頁)，量完呼叫 done({ n, … }) */
export class Device {
  constructor(scene, done) { this.sc = scene; this.done = done; this.result = null; this.reset(); }
  reset() { this.i = 0; this.a = []; this.b = []; this.t = 0; this.busy = false; }
  stop() { if (this.busy) this.sc.end?.(); if (!this.result) this.reset(); }
  step(dt, idle) {
    if (this.result) return; if (!idle || document.hidden) return this.stop(); if ((this.t += dt) < BENCH.wait) return; const S = this.sc, gl = S.gl;
    try {
      if (!this.busy) { this.busy = true; S.begin?.(); this.px = new Uint8Array(4); } const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.px), on = this.i % 2 === 1; sync(); const t = performance.now(); S.draw(on); sync(); const d = performance.now() - t;
      if (this.i >= BENCH.warm * 2) (on ? this.b : this.a).push(d); if (++this.i < (BENCH.warm + BENCH.rounds) * 2) return;
      const base = mean(this.a), m = { base, each: Math.max(0, mean(this.b) - base) / S.count, ...hardware(gl) }; this.busy = false; S.end?.(); this.result = { n: advise(m), ...m }; this.done(this.result);
    } catch (e) { this.busy = false; S.end?.(); this.result = { n: guess(hardware(gl)) }; this.done(this.result); }
  }
}
