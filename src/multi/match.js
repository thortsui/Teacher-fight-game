// 自由配對：和不認識的人湊滿一間就開始。混進 Session.prototype，房間、換房主、名單都沿用 session.js。
//
// 沒有自己的伺服器，也列不出有哪些房間，所以用幾個固定的公開位址當「槽位」（名稱含版本號，不同版本碰不到）：
// - 找人：從 0 號槽開始搶著登記。搶到就當房主；被占了就加入那一間；滿了、沒回應就換下一個槽。
// - 等人的房主會慢慢往前面的槽搬：前面空著就搬過去（房裡的人不動）；前面也在等人，就把自己的人送過去，不會兩邊各自空等。
// - 一開局就放掉槽位，新來的人馬上能用；打完人不夠再重新占一個。
// - 名字從頭到尾不送出去，大家都是房主編號的「玩家N」；房主送來的名字也只收固定格式。
import { MATCH, NET } from './config.js';
import { NetError, wait, hex, hash, parse } from './net.js';

const rnd = (a, b) => a + Math.random() * (b - a), noop = () => { }, NAME = /^(玩家|電腦)\d{0,3}$/;
/** 房主送來的房間資料：配對房的名字只收自動取的那幾種，其他一律換掉，路人才不能塞奇怪的文字。格式已經由 okRoom 檢查過 */
export function tidy(r, mt) {
  const nm = (v, id) => mt && !NAME.test(v) ? '玩家' + id : v;
  for (const p of r.players) { p.name = nm(p.name, p.id); if (mt) { p.bot = false; p.auto = true; } }
  r.count = mt && Number.isInteger(r.count) && r.count > 0 && r.count < 60 ? r.count : null;
  if (r.result) for (const q of r.result.stats) q.name = nm(q.name, q.id);
  return r;
}

export const Matching = {
  slotId(i) { return `${this.slotPrefix || MATCH.prefix}${this.ver}-${i}`; },
  /** 房間的公開位址：私人房是房號，配對房是槽位（沒占到就是 null） */
  aliasId() { return !this.mt ? NET.prefix + this.R.code : Number.isInteger(this.R.slot) ? this.slotId(this.R.slot) : null; },
  /** 正在等人 */
  idle_() { return !!this.mt && !!this.R && this.R.phase === 'lobby'; },
  /** 開始配對，等到進了一間（自己開或加入別人）才回傳。leave() 就是取消 */
  async match() {
    if (!this.mt) throw new Error('match() 只能用在 match 的房間'); this.begin(); const gen = this.gen; this.since = Date.now(); this.skip = new Map(); this.far = false;
    try { await this.openNode(gen); await this.seek(gen); } catch (e) { this.abort(gen); throw e; }
  },
  /** 登記一個槽。拿不到就回傳原因；太晚才拿到的馬上還回去 */
  async grab(i, token) {
    let late = false; const p = this.node.claim(this.slotId(i), token, () => this.st === 'joining' || this.canClaim()); p.then(a => { if (late) a.close(); }, noop);
    try { return { a: await Promise.race([p, wait(Math.max(MATCH.claim, (this.node.took || 0) * 2.5)).then(() => { throw new NetError('signal'); })]) }; } catch (e) { late = true; return { why: e.code || 'signal' }; }
  },
  async seek(gen, first = null) {
    const ok = () => { if (gen !== this.gen) throw new NetError('left'); }, skip = (i, ms) => this.skip.set(i, Date.now() + ms), open = i => !(this.skip.get(i) > Date.now()); let bad = 0;
    const enter = async i => {   // 加入別人的房間
      this.token = hash(this.secret + ':' + i);   // 每個槽用不同的權杖，別間的房主拿去也沒用
      const r = await this.attempt(this.slotId(i), MATCH.dial, {}); ok(); if (r.k === 'ok') { this.go(); return true; } if (r.code === 'nat') this.far = true; if (r.k !== 'no') skip(i, r.code === 'nobody' ? 3000 : MATCH.stale); else if (r.why === 'kicked') skip(i, 600000); return false;
    };
    if (first !== null && await enter(first)) return;
    for (let n = 0; ; n++) {
      for (let i = 0; i < MATCH.slots; i++) {
        if (!open(i)) continue; const sid = hex(8), g = await this.grab(i, hash(sid + ':alias')); if (gen !== this.gen) { g.a?.close(); throw new NetError('left'); }
        if (g.a) return this.found(i, sid, g.a);
        if (g.why === 'signal') { if (++bad > 3) throw new NetError('signal'); await wait(rnd(600, 1800)); ok(); continue; }
        if (await enter(i)) return; await wait(rnd(80, 400)); ok();
      }
      await wait(Math.min(12000, 1500 * 1.5 ** n) * rnd(.7, 1.3)); ok();
    }
  },
  /** 占到空槽：當房主等人。理組或文組隨機（全公開，配對的人不用先選，才不會把人分散） */
  found(slot, sid, alias) {
    this.sid = sid; this.alias = alias; this.token = hex(16); this.me = 1; this.epoch = 1; this.R = this.newRoom('', { match: true, slot, count: null, cap: MATCH.need, opt: { group: Math.random() < .5 ? 'sci' : 'art', from: 0 } }); this.came = Date.now();
    this.st = 'host'; this.t.tend = Date.now() + (slot ? rnd(1500, 3500) : MATCH.verify); this.go(); this.sync();
  },
  /** 換一間：槽位合併，或原本那間不見了。位址、等候時間、造型都留著 */
  rematch(first = null) {
    const { node, alias, wire, ui, since, skip, far } = this, out = [wire, ...[...this.seats.values()].map(s => s.link), ...[...this.waiters].map(w => w.l)].filter(Boolean); if (this.M) this.M.done = true;
    if (wire) this.put(wire, { k: 'bye' }); for (const l of out) l.onmessage = l.onclose = noop; setTimeout(() => { for (const l of out) l.close(); alias?.close(); }, 350);
    this.reset(); Object.assign(this, { node, since, skip, far, st: 'joining' }); const gen = this.gen; if (ui) this.emit('migrate', { state: 'failed', left: 0, newHostId: null, why: 'moved' }); this.emit('seek');
    this.seek(gen, first).catch(e => { if (gen === this.gen) { if (!e.code) console.error(e); this.finish(e.code || 'signal'); } });
  },
  /** 放掉槽位，但經由它連進來的人不能斷 */
  unlist() { const a = this.alias; this.alias = null; if (this.R) this.R.slot = null; if (a) a.release ? a.release() : a.close(); },

  /** 房主每 0.1 秒：人滿倒數、結算後等大家按再玩一局、照顧槽位 */
  tickMatch(t) {
    const R = this.R, on = R.players.filter(p => p.on);
    if (R.phase === 'lobby') {
      // 滿了就倒數；人少的時候湊到 few 個、又等了 patience 都沒有新的人來，也開始
      if (on.length > (this.met || 0)) this.came = t; this.met = on.length;
      const full = !this.hold && (on.length >= MATCH.need || (on.length >= MATCH.few && t - (this.came || t) >= MATCH.patience));
      if (full && this.hidden) return this.stepDown(null, 'hidden');   // 我在背景跑不動，開打前先換人當房主
      if (full && !this.goAt) this.goAt = t + MATCH.count; else if (!full) this.goAt = 0;
      const c = this.goAt ? Math.ceil((this.goAt - t) / 1000) : null; if (c !== null && c <= 0) { this.goAt = 0; this.begin_(0); return; }
      if (c !== R.count) { R.count = c; this.sync(); } if (!this.goAt && !this.tending && t >= (this.t.tend || 0)) this.tend();
    } else if (R.phase === 'result' && !this.hold) {
      this.due ||= t + MATCH.again; const rd = on.filter(p => p.ready); if (on.length && rd.length === on.length) return this.regroup(); if (t < this.due) return;
      const me = this.p(this.me).ready; for (const p of on) if (!p.ready && p.id !== this.me) { const s = this.seats.get(p.id); if (s) this.put(s.link, { k: 'bye', why: 'idle' }); this.drop(p.id, false); }   // 沒按的人請出去，免得下一局有人不動
      if (me) return this.regroup(); for (const s of this.seats.values()) this.put(s.link, { k: 'bye', why: 'left' }); this.finish('idle');
    }
  },
  /** 同一批人再來一局：還是滿的就直接倒數，不夠就回去等人 */
  regroup() { const R = this.R; R.phase = 'lobby'; R.result = null; R.count = null; this.goAt = this.due = 0; this.co = null; this.came = Date.now(); R.gone = []; for (const p of [...R.players]) if (!p.on) this.drop(p.id, false); for (const p of R.players) p.ready = false; this.t.tend = 0; this.tendN = 0; this.sync(); },

  /** 照顧槽位：確認還是我的；不在最前面就試著往前搬或合併。間隔會越拉越長，並加隨機，不會一直敲公共伺服器 */
  async tend() {
    this.tending = true; const g = this.gen, ok = () => g === this.gen && this.st === 'host' && this.idle_() && !this.goAt && !this.asleep; let next = 0;
    try {
      const R = this.R, off = this.alias?.online === false, held = this.alias && Number.isInteger(R.slot);
      if (held) { const w = off ? 'none' : await this.node.self(this.slotId(R.slot), 5000); if (!ok()) return; if (w === null && !this.deaf) { this.deaf = true; this.node.wake(); next = 9000; return; } this.deaf = false; if (w !== 'me') { this.unlist(); this.tendN = 0; } }   // 沒消息就先重接媒合服務，再沒有才換槽
      const top = R.slot ?? MATCH.slots;
      for (let i = 0; i < top && ok(); i++) {
        if (this.skip.get(i) > Date.now()) continue; const { a } = await this.grab(i, this.aliasToken()); if (!ok()) { a?.close(); return; }
        if (a) { this.unlist(); this.alias = a; R.slot = i; this.sync(); break; }
        const m = await this.ask(i); if (!ok()) return; if (!m) { this.skip.set(i, Date.now() + MATCH.stale * 2); continue; }
        if (m.sid === this.sid || !(m.open > 0) || this.hold) continue;
        const l = R.players.filter(p => p.on && p.id !== this.me), all = l.length < m.open, go = l.slice(0, m.open); if (!all && !go.length) continue;
        for (const p of go) { const s = this.seats.get(p.id); if (s) this.put(s.link, { k: 'move', slot: i }); if (!all) this.drop(p.id, false); } if (all) return this.rematch(i); this.tendN = 0; break;
      }
      next = this.R.slot === 0 ? Date.now() - (this.t.led || 0) < 60000 ? 12000 : MATCH.verify : Math.min(MATCH.tend[1], MATCH.tend[0] * 1.4 ** (this.tendN = (this.tendN || 0) + 1));
    } catch (e) { console.error(e); next = 8000; } finally { if (g === this.gen) { this.tending = false; this.t.tend = Date.now() + next * rnd(.8, 1.25); } }
  },
  /** 問那個槽還缺幾個人 */
  async ask(i) {
    let l; try { l = await this.node.connect(this.slotId(i), MATCH.dial); } catch (e) { if (e.code === 'nat') this.far = true; return null; }
    try { return await new Promise(r => { const t = setTimeout(() => r(null), 3000); l.onclose = () => { clearTimeout(t); r(null); }; l.onmessage = d => { clearTimeout(t); const m = parse(d, 512); r(m && m.k === 'mi' && Number.isInteger(m.open) && m.open <= MATCH.need ? m : null); }; this.put(l, { k: 'mq' }); }); } finally { l.onclose = l.onmessage = null; l.close(); }
  },
  info() { return { k: 'mi', sid: this.sid, open: this.st === 'host' && this.idle_() && !this.goAt && !this.hold ? Math.max(0, MATCH.need - this.R.players.length) : 0 }; },
};
