// 房間：開房、加入、選關、開始、斷線重連、房主離開後接續。畫面和遊戲只透過這裡溝通，用法見 docs/多人同步設計.md。
// 取自 Sheep year game 的 session.js（同作者）；連線、換房主、配對的做法相同，遊戲內容換成「房主管老師和血量，每個人只送自己的姿勢」。
//
// 換房主的做法：
// - 每台裝置都有自己的位址（node.addr），名單裡大家都看得到，所以房主不見時可以直接互連，不必等房號釋放。
// - epoch 是「第幾任房主」。交棒就加一；兩個房主碰到時，epoch 大的留下（一樣大就看 id 小的），另一個變成一般玩家。
// - 快照就是完整的合作狀態，每個人手上都有；人選照房主廣播的效能分數排，所以大家算出來一樣。
// - 房號只是別名，新房主在背景接手；權杖由房間密碼 sid 算出，同房的人才能接手。
import { VERSION, GAME, GROUPS, STUDENTS, NET, AUTO, MATCH } from './config.js';
import { Coop, UP, OUT } from './coop.js';
import { packSnap, unpackSnap, packPose, unpackPose } from './wire.js';
import { npcThink } from './npc.js';
import { NetError, WHY, Bucket, Timeline, peerTransport, offlineTransport, wait, hex, newCode, okCode, okAddr, parse, b64, unb64, hash } from './net.js';
import { Matching, tidy } from './match.js';
export { WHY, okCode } from './net.js';

const noop = () => { }, clock = () => performance.now(), num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const okRole = v => int(v, 0, STUDENTS.length - 1), okOpt = o => !!o && typeof o === 'object' && Object.hasOwn(GROUPS, o.group) && int(o.from, 0, GROUPS[o.group].of.length - 1), blend = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
const KEY = { name: 'moyu-mp-name', role: 'moyu-mp-role', seat: 'moyu-mp-seat' }, POSE0 = { x: 0, y: 0, z: 2, yaw: Math.PI, anim: 'idle', fl: 0, hp: 1 };

/* ================= 名字與網址 ================= */
/** 整理名字：去掉控制字元、隱形字元、改變文字方向的字元，頭尾空白；1～8 個字。不合格回傳 null */
export function cleanName(v) {
  if (typeof v !== 'string' || v.length > 200) return null;
  const s = strip(v), l = [...s];
  return l.length >= 1 && l.length <= 8 ? s : null;
}
const strip = v => v.normalize('NFC').replace(/[\p{Cc}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u3164\uffa0\u115f\u1160]/gu, '').replace(/\s+/g, ' ').replace(/\p{M}{3,}/gu, '').trim();
/** 名字欄等於沒填（空的，或只有空白和隱形字元）：由房主自動取名 */
export const blankName = v => typeof v !== 'string' || (v.length <= 200 && !strip(v));
const local = k => { try { return globalThis[k] || null; } catch { return null; } };
export const loadName = () => { try { return cleanName(local('localStorage').getItem(KEY.name)) || ''; } catch { return ''; } };
/** 存自己取的名字；沒填就清掉以前存的，下次名字欄還是空白。自動取的名字不可以存進來 */
export const saveName = v => { const n = cleanName(v); try { if (n) local('localStorage').setItem(KEY.name, n); else if (blankName(v)) local('localStorage').removeItem(KEY.name); } catch { } return n; };
/** 網址裡的房號（掃 QR Code 進來）；沒有就回傳 null */
export const codeFromUrl = (search = location.search) => { const c = new URLSearchParams(search).get('room'); return okCode(c) ? c : null; };
/** 上次選的學生；沒選過是 0（吳郭宇） */
export const loadRole = () => { try { const n = +(local('localStorage').getItem(KEY.role) ?? 0); return okRole(n) ? n : 0; } catch { return 0; } };
export const saveRole = v => { try { if (okRole(v)) local('localStorage').setItem(KEY.role, v); } catch { } };
export const linkFor = code => (typeof location === 'undefined' ? '' : location.origin + location.pathname) + '?room=' + code;

/** o：{ name, role 學生 0～5, cap 人數上限, bots, offline 電腦模式（完全不連網）, match 自由配對, transport?, store?, secret?, slotPrefix? } */
export const createSession = (o = {}) => new Session(o);

/** 事件：change 名單或設定變了、phase 換階段（lobby／play／result）、event 遊戲事件（招式、打中、倒下…）、act 只有房主：別人送來的動作、
 *  me 我的命換了（開關、被救起、重連）{ st, hp, life }、migrate 換房主的倒數、trying 正在重試、seek 重新配對、error、end 離開房間 */
export class Session {
  constructor({ name, role = 0, cap = GAME.maxPlayers, bots = 0, transport, store, version = VERSION, offline = false, match = false, secret, slotPrefix } = {}) {
    Object.assign(this, { name: match ? null : cleanName(name), role: okRole(role) ? role : 0, cap0: int(cap, 1, GAME.maxPlayers) ? cap : GAME.maxPlayers, mt: !!match, secret: secret || hex(16), slotPrefix, skip: new Map(), since: 0, offline: !!offline, tr: offline ? offlineTransport() : transport || null, bots0: bots, store: store === undefined ? local('sessionStorage') : store, ver: String(version), ev: {}, asleep: false, perf: { ms: 16.7, n: 0 } });
    /** 房主的遊戲可以換掉這幾個：judge 改傷害（岩石護甲、免疫）；npcMove 處理牆和桌椅；npc＝false 就由遊戲自己控制 NPC */
    this.judge = null; this.npcMove = null; this.npc = true; this.reset();
  }
  reset() { Object.assign(this, { st: 'idle', me: null, R: null, V: null, node: null, sid: null, epoch: 0, seats: new Map(), waiters: new Set(), fresh: 0, co: null, tl: new Timeline(), snap: null, snapAt: 0, evq: [], out: [], wire: null, heard: 0, hold: null, M: null, ui: null, alias: null, seq: 0, mine: { ...POSE0 }, life: 0, mems: new Map(), smooth: new Map(), last: Date.now(), t: {}, gen: (this.gen || 0) + 1, phase0: null, round0: 0, probes: [], goAt: 0, due: 0, met: 0, came: 0, tending: false, tendN: 0, deaf: false, far: false }); }

  /* ---------- 對外 ---------- */
  on(t, f) { (this.ev[t] ||= []).push(f); return this; }
  off(t, f) { this.ev[t] = (this.ev[t] || []).filter(g => g !== f); return this; }
  emit(t, ...a) { for (const f of this.ev[t] || []) try { f(...a); } catch (e) { console.error(e); } }
  get isHost() { return this.st === 'host'; }
  get code() { return this.R && !this.offline && !this.mt ? this.R.code : null; }
  /** 給 QR Code 用的網址 */
  get link() { return this.R && !this.offline && !this.mt ? linkFor(this.R.code) : null; }
  get room() { return this.V; }
  get paused() { return !!this.ui; }
  fail(code) { this.emit('error', { code, msg: WHY[code] || code }); return false; }

  async host() {
    this.begin(); const gen = this.gen;
    try {
      const node = await this.openNode(gen); this.sid = hex(8); let code;
      for (let i = 0; ; i++) { code = newCode(); try { this.alias = await node.claim(NET.prefix + code, this.aliasToken(), () => this.canClaim()); break; } catch (e) { if (e.code !== 'taken' || i > 5) throw e; } }
      if (gen !== this.gen) { node.close(); throw new NetError('left'); }
      this.token = hex(16); this.me = 1; this.epoch = 1;
      this.R = this.newRoom(code);
      this.st = 'host'; this.t.alias = Date.now() + 30000; this.saveSeat(); this.go(); this.sync(); if (this.bots0) this.setBots(this.bots0); return code;
    } catch (e) { this.abort(gen); throw e; }
  }
  newRoom(code, more = {}) { const p = this.player(1, this.name, hash(this.token), this.node.addr); p.role = this.role; return { rev: 0, sid: this.sid, code, epoch: 1, phase: 'lobby', hostId: 1, players: [p], cap: this.cap0, opt: { group: 'sci', from: 0 }, round: 0, nextId: 2, gone: [], ban: [], result: null, ...more }; }
  /** 加入。找不到、沒回應會自動再試並發 trying 事件；wait 是最久試多久（用連結進來的人房號不會打錯，等久一點）。自己開的房間如果已經沒人了，就用原房號重新開好 */
  async join(code, { patient = false } = {}) {
    if (!okCode(code)) throw new NetError('code'); this.begin(); const gen = this.gen, old = this.readSeat(); this.token = old && old.code === code && /^[0-9a-f]{32}$/.test(old.token) ? old.token : hex(16);
    try {
      await this.openNode(gen); let addr = NET.prefix + code, refs = 0, none = 0, nat = 0, r; const t0 = Date.now(), own = this.token === old?.token && /^[0-9a-f]{16}$/.test(old?.sid) ? old.sid : null;
      for (; ;) {   // 換房主途中、房主切去別的 App 時會暫時連不上，所以多試幾次
        r = await this.attempt(addr, none ? NET.redial : NET.dial, {}); if (gen !== this.gen) throw new NetError('left'); if (r.k === 'ok') { this.go(); return code; }
        if (r.k === 'no' && r.why !== 'nobody') throw new NetError(WHY[r.why] ? r.why : 'unreachable'); if (r.k === 'ref' && r.host && refs++ < 3) { addr = r.host; continue; }
        if (r.code === 'nobody' || r.k === 'no') none++; else if (r.code === 'nat') nat++; else if (r.code === 'unreachable') nat = 0; addr = NET.prefix + code;
        if (own && none && r.code === 'nobody') return await this.reopen(code, own, gen);
        const left = (none && !patient ? NET.try : nat ? NET.dial * 2 : NET.tryLong) - (Date.now() - t0), why = nat ? 'nat' : none ? 'nobody' : r.code === 'signal' ? 'signal' : 'unreachable';   // 媒合服務說沒這個房號，下一次常常不回話，所以記得它說過
        if (left <= 0 || nat > 1) throw new NetError(why); this.emit('trying', { why, left }); await wait(1300); if (gen !== this.gen) throw new NetError('left');
      }
    } catch (e) { this.abort(gen); throw e; }
  }
  /** 房主重新整理，或分頁被手機收掉又回來：房裡沒別人，原房號就沒人接。用同一個房間密碼重新登記，傳出去的連結才不會失效。萬一其實有人接手了，會照一般規則讓給任期較新的房主 */
  async reopen(code, sid, gen) {
    this.sid = sid; const a = await this.node.claim(NET.prefix + code, this.aliasToken(), () => this.canClaim()).catch(e => { throw e.code === 'taken' ? new NetError('nobody') : e; }); if (gen !== this.gen) { a.close(); throw new NetError('left'); }
    this.alias = a; this.me = 1; this.epoch = 1; this.R = this.newRoom(code); this.st = 'host'; this.t.led = Date.now(); this.t.alias = Date.now() + 5000; this.saveSeat(); this.go(); this.sync(); return code;
  }
  /** 自己離開。房主離開時會先通知大家，由剩下的人接續 */
  leave() {
    if (this.st === 'idle') return;
    if (this.st === 'host') { this.saveSeat({ code: this.R.code, token: this.token }); for (const s of this.seats.values()) this.put(s.link, { k: 'bye', why: 'left' }); } else this.put(this.wire, { k: 'bye' });
    this.finish('left');
  }

  /** 選學生：只有等待室能改；重複也可以 */
  setRole(v) { if (!okRole(v) || (this.R && this.R.phase !== 'lobby')) return false; this.role = v; if (this.isHost) { this.p(this.me).role = v; this.sync(); } else if (this.st === 'guest') this.put(this.wire, { k: 'role', v }); return true; }
  /** 房主：理組或文組、從第幾位老師開始 */
  setOpt({ group, from } = {}) { if (!this.isHost || this.mt) return this.fail('host'); if (this.R.phase !== 'lobby') return false; const o = { ...this.R.opt }; if (group !== undefined && group !== o.group) { o.group = group; o.from = 0; } if (from !== undefined) o.from = from; if (!okOpt(o)) return false; this.R.opt = o; this.sync(); return true; }
  /** 房主：人數上限（含 NPC）。不會低於已經在房裡的真人；NPC 太多就請走 */
  setCap(n) { if (!this.isHost || this.mt) return this.fail('host'); if (!Number.isInteger(n) || this.R.phase !== 'lobby') return false; this.R.cap = Math.max(1, this.R.players.filter(p => !p.bot).length, Math.min(GAME.maxPlayers, n)); this.trim(this.R.cap); this.sync(); return true; }
  /** 電腦模式：開離線房，和 NPC 一起打 */
  async solo({ bots = 3, group = 'sci', from = 0 } = {}) { if (!this.offline) throw new Error('solo() 只能用在 offline 的房間'); await this.host(); this.setBots(bots); this.setOpt({ group, from }); return this.start(); }
  start() { if (!this.isHost || this.mt) return this.fail('host'); if (this.R.phase !== 'lobby' || this.hold) return false; return this.begin_(this.R.opt.from); }
  /** 結算後：房主按下立刻開始（輸了從同一關、贏了從頭）；其他人是「準備好」，再按一次取消 */
  restart() {
    if (!this.R || this.R.phase !== 'result') return false; const p = this.p(this.me); if (this.isHost && this.mt) { p.ready = !p.ready; this.sync(); return true; }
    if (this.isHost) return !this.hold && this.begin_(this.again_()); this.put(this.wire, { k: 'ready', v: !(p && p.ready) }); return true;
  }
  again_() { const r = this.R.result; return r && !r.win ? r.stage : this.R.opt.from; }
  toLobby() { if (!this.isHost || this.mt) return this.fail('host'); const R = this.R; if (R.phase === 'lobby') return true; R.phase = 'lobby'; R.result = null; this.co = null; this.trim(R.cap); for (const p of R.players) p.ready = false; this.sync(); return true; }
  kick(id) { if (!this.isHost) return this.fail('host'); const p = this.p(id); if (!p || id === this.me) return false; const s = this.seats.get(id); if (s) { this.put(s.link, { k: 'bye', why: 'kicked' }); this.shut(s); } if (p.h) { this.R.ban.push(p.h); if (this.R.ban.length > 20) this.R.ban.shift(); } this.drop(id, false); return true; }
  /** NPC：只有房主能在等待室加減，總人數最多到 cap */
  setBots(n) { if (!this.isHost || this.mt) return this.fail('host'); if (!int(n, 0, GAME.maxPlayers) || this.R.phase !== 'lobby') return false; const R = this.R; let c = R.players.filter(p => p.bot).length; while (c < n && R.players.length < R.cap) { const p = this.player(this.newId(), null, '', '', true); p.role = this.freeRole(); R.players.push(p); c++; } while (c-- > n) this.drop(this.spare().id, false); this.sync(); return true; }
  addBots(n = 1) { return this.setBots(this.R ? this.R.players.filter(p => p.bot).length + n : 0); }

  /* ---------- 遊戲每格呼叫 ---------- */
  /** 我現在的姿勢：{ x, y, z, yaw, anim, fl, hp }。hp 是本機判定後的體力，0 就是倒下 */
  pose(p) { const m = this.mine; for (const k of ['x', 'y', 'z', 'yaw', 'fl', 'hp']) if (Number.isFinite(p[k])) m[k] = p[k]; if (typeof p.anim === 'string') m.anim = p.anim; if (this.isHost && this.co && !this.hold) this.co.pose(this.me, { ...m, life: this.life }); }
  /** 房主：老師現在的位置和狀態 { x, z, yaw, act, fl }。血量和破防值不從這裡進來 */
  boss(b) { if (!this.isHost || !this.co) return; const B = this.co.s.boss; for (const k of ['x', 'z', 'yaw', 'fl']) if (Number.isFinite(b[k])) B[k] = b[k]; if (typeof b.act === 'string' && B.hp > 0) B.act = b.act; }
  /** 我打到老師。q：{ d, p, f }，見 Coop.hit。房主直接結算，其他人回報 */
  hit(q) { if (!this.R || this.R.phase !== 'play' || this.ui) return false; if (this.isHost) return this.strike(this.me, q); this.put(this.wire, { k: 'hit', d: q.d, p: q.p || 0, f: q.f || 0 }); return true; }
  strike(id, q) { if (!this.co || this.hold) return null; const j = this.judge ? this.judge(id, q) : q; return j ? this.co.hit(id, j) : null; }
  /** 房主：老師出招。o.t 是名稱，其他欄位是目標、起點、方向、亂數種子；自己也會收到 event，大家走同一條路 */
  cast(o) { if (this.isHost && this.co && typeof o?.t === 'string') this.out.push({ ...o }); }
  /** 其他要給房主決定的動作（完美格擋、表決、打兵馬俑）。o.t 是名稱；房主那邊會收到 act 事件 */
  act(o) { if (!this.R || this.R.phase !== 'play' || this.ui || typeof o?.t !== 'string') return false; if (this.isHost) { if (!this.hold) this.emit('act', this.me, o); return true; } this.put(this.wire, { k: 'act', o }); return true; }
  /** 房主：直接改破防值（完美格擋、破防後歸零） */
  post(v) { if (this.isHost && this.co && Number.isFinite(v)) { const B = this.co.s.boss; B.post = Math.max(0, Math.min(B.pm, v)); } }
  reportPerf({ frameMs } = {}) { if (num(frameMs, .5, 5000)) { this.perf.ms += (frameMs - this.perf.ms) * (this.perf.n++ < 5 ? .5 : .08); } }
  /** 效能分數：每秒幀數為主，核心數和記憶體為輔；頁面在背景就是 0 */
  score() { if (this.hidden) return 0; if (this.fixedScore != null) return this.fixedScore; const n = typeof navigator === 'undefined' ? {} : navigator; return Math.round(Math.min(120, 1000 / this.perf.ms) + Math.min(8, n.hardwareConcurrency || 4) + Math.min(8, n.deviceMemory || 4)); }

  /* ---------- 生命週期 ---------- */
  begin() { if (this.st !== 'idle') throw new NetError('busy'); this.reset(); this.st = 'joining'; }
  async openNode(gen) { const node = await (this.tr || peerTransport()).open(); if (gen !== this.gen) { node.close(); throw new NetError('left'); } this.node = node; node.onlink = l => this.meet(l); return node; }
  abort(gen) { if (gen !== this.gen) return; const n = this.node; clearInterval(this.timer); this.unwatch && this.unwatch(); this.reset(); n && n.close(); }
  go() { this.last = Date.now(); clearInterval(this.timer); this.timer = setInterval(() => this.run(), 16); this.watch(); }
  finish(why) { const n = this.node, a = this.alias; if (this.M) this.M.done = true; clearInterval(this.timer); this.unwatch && this.unwatch(); if (why === 'kicked' && !this.mt) this.saveSeat(null); const ui = this.ui; this.reset(); setTimeout(() => { a && a.close(); n && n.close(); }, 350); if (ui && why !== 'left') this.emit('migrate', { state: 'failed', left: 0, newHostId: null, why }); this.emit('end', { why, msg: WHY[why] || why }); }
  /** sid 只有房主才記，重新載入後能把自己的房間開回來 */
  saveSeat(v = { code: this.R && this.R.code, token: this.token, sid: this.st === 'host' ? this.sid : undefined }) { if (this.offline || this.mt) return; try { v ? this.store.setItem(KEY.seat, JSON.stringify(v)) : this.store.removeItem(KEY.seat); } catch { } }
  readSeat() { try { return JSON.parse(this.store.getItem(KEY.seat)); } catch { return null; } }
  aliasToken() { return hash(this.sid + ':alias'); }
  /** 別名斷線後能不能自動登記回去：睡著過的房主不行，可能已經有新房主 */
  canClaim() { return this.st === 'host' && Date.now() - this.last < NET.quiet && !this.asleep; }

  /** 頁面切到背景、關掉、回來 */
  watch() {
    this.unwatch && this.unwatch(); if (typeof document === 'undefined') return;
    const vis = () => document.hidden ? this.hide() : this.show(), bye = () => this.pagehide(), back = () => { if (!document.hidden) this.show(); };
    document.addEventListener('visibilitychange', vis); addEventListener('pagehide', bye); addEventListener('pageshow', back); this.unwatch = () => { document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', bye); removeEventListener('pageshow', back); this.unwatch = null; };
    this.hidden = document.hidden;
  }
  hide() { this.hidden = true; if (this.st === 'guest') this.put(this.wire, { k: 'perf', v: 0 }); const g = this.gen; clearTimeout(this.hideT); this.hideT = setTimeout(() => { if (g === this.gen && this.hidden && this.st === 'host' && this.mates().length) this.stepDown(null, 'hidden'); }, NET.hidden); }
  show() { this.hidden = false; clearTimeout(this.hideT); this.t.perf = this.t.tend = 0; this.run(); }
  pagehide() { if (this.st === 'host') { if (this.mates().length) this.stepDown(null, 'left'); else if (this.alias) this.alias.close(); } else if (this.st === 'guest') this.put(this.wire, { k: 'away' }); }

  /** 主迴圈（每 16 毫秒；frame() 也會呼叫） */
  run() {
    if (this.asleep || this.st === 'idle' || this.st === 'joining') return; const t = Date.now(), gap = t - this.last; this.last = t; if (gap > 2000) this.woke(gap); if (this.st === 'idle') return;
    if (this.st === 'host') this.pump(gap); else if (this.st === 'guest') this.pushPose(t);
    if (t - (this.t.beat || 0) >= NET.tick) { this.t.beat = t; this.beat(t); }
  }
  /** 計時器停了一陣子（鎖屏、切走）。房主停太久就不能再當房主；訪客先聽聽看房主還在不在 */
  woke(gap) {
    const t = Date.now(); this.node.wake(); if (this.st === 'host') { if (gap > NET.quiet - 200 && this.mates().length) return this.stepDown(null, 'hidden'); for (const s of this.seats.values()) s.heard = t; if (this.hold) this.hold.until += gap; }
    else if (this.st === 'guest') this.heard = Math.max(this.heard, t - NET.quiet + 1500);
    if (this.ui) { this.ui.t0 += gap; this.ui.until += gap; } if (this.M) this.M.t0 += gap;
  }
  beat(t) {
    if (this.ui) this.tickUi(t); const ping = t - (this.t.ping || 0) >= NET.ping; if (ping) this.t.ping = t;
    if (t - (this.t.perf || 0) > 3000) { this.t.perf = t; const v = this.score(); if (this.st === 'host') { const p = this.p(this.me); if (Math.abs(p.score - v) >= 3) { p.score = v; this.sync(); } } else if (this.st === 'guest') this.put(this.wire, { k: 'perf', v }); }
    if (this.evq.length && this.st !== 'host' && !this.ui) this.flushEvents();
    if (this.st === 'host') {
      for (const s of [...this.seats.values()]) if (t - s.heard > NET.quiet) this.lose(s, true); else if (ping) this.put(s.link, { k: 'p', t });
      if (this.hold) { if (t >= this.hold.until) this.resume(); } else for (const p of [...this.R.players]) if (!p.on && !p.bot && t - p.lostAt > (this.idle_() ? MATCH.lost : NET.grace)) this.drop(p.id, true);
      if (this.mt) { this.tickMatch(t); if (this.st !== 'host') return; }
      else if (this.R.phase === 'result' && !this.hold) { const l = this.R.players.filter(p => p.on && !p.bot && p.id !== this.me); if (l.length && l.every(p => p.ready)) { for (const p of l) p.ready = false; if (!this.begin_(this.again_())) this.sync(); } }
      while (this.probes.length && this.probes[0].at <= t) { const q = this.probes.shift(); this.suspect(q.addr); }
      if (!this.offline && !this.mt && !this.aliasBusy && t >= (this.t.alias || 0)) this.keepAlias();
    } else if (this.st === 'guest') {
      if (ping) this.put(this.wire, { k: 'p', t }); if (t - this.heard < 1000) this.answer();
      if (t - this.heard > NET.quiet) this.migrate({ why: 'lost' });
    } else if (this.st === 'migrate' && this.idle_() && t - this.M.t0 > 12000 && !this.hidden) this.rematch();   // 還在等人而已，接不上就重新找
    else if (this.st === 'migrate' && t - this.M.t0 > NET.giveUp && !this.hidden) this.finish('timeout');
  }

  /* ---------- 房間資料 ---------- */
  p(id) { return this.R && this.R.players.find(p => p.id === id); }
  /** auto＝沒填名字的真人；h 是權杖的雜湊、a 是連線位址 */
  player(id, name, h, a, bot = false) { return { id, name: name || this.number(bot ? AUTO.npc : AUTO.human), auto: !name && !bot, on: true, ready: false, role: 0, score: 60, h, a, bot, wait: false, lostAt: 0 }; }
  /** 其他真人（不含 NPC） */
  mates() { return this.R ? this.R.players.filter(p => p.id !== this.me && !p.bot && (p.on || p.wait)) : []; }
  newId() { const R = this.R; for (; ;) { const i = R.nextId; R.nextId = i % 250 + 1; if (!this.p(i) && !R.gone.some(g => g.id === i)) return i; } }
  taken(v) { return !!this.R && this.R.players.some(p => p.name === v); }
  unique(n) { if (!this.taken(n)) return n; let i = 2; while (this.taken(n + i)) i++; return n + i; }
  number(k) { let i = 1; while (this.taken(k + i)) i++; return k + i; }
  /** NPC 用最少人選的學生，但不用要解鎖的那兩位 */
  freeRole() { const c = STUDENTS.map((s, i) => s.need ? 99 : this.R.players.filter(p => p.role === i).length); return c.indexOf(Math.min(...c)); }
  spare() { return this.R.players.filter(p => p.bot).pop(); }
  /** 人數超過上限就請 NPC 讓位 */
  trim(max) { let b; while (this.R.players.length > max && (b = this.spare())) this.drop(b.id, false); }
  /** 房主改了資料之後呼叫：廣播、通知畫面 */
  sync(first) { const R = this.R; if (!R || !this.isHost) return; R.rev++; R.hostId = this.me; R.epoch = this.epoch; const m = { k: 'room', r: R }; if (first) m.snap = b64(packSnap(this.co.s, R.round)); for (const s of this.seats.values()) this.put(s.link, m); this.changed(); }
  changed() {
    const R = this.R; this.V = { rev: R.rev, code: R.code, phase: R.phase, hostId: R.hostId, round: R.round, match: this.mt, count: R.count ?? null, cap: R.cap, opt: { ...R.opt }, players: R.players.map(({ id, name, on, ready, role, score, bot }) => ({ id, name, on, ready, role, score, bot })), result: R.result };
    const ph = R.phase, old = this.phase0, again = R.round !== this.round0; this.phase0 = ph; this.round0 = R.round; this.emit('change', this.V); if (ph !== old || (again && ph !== 'lobby')) this.emit('phase', ph, old);
  }
  /** 名單移除。keep＝記住他，回來時用同一個 id 和名字 */
  drop(id, keep) { const R = this.R, p = this.p(id); if (!p) return; const s = this.seats.get(id); if (s) this.shut(s); R.players = R.players.filter(q => q !== p); if (keep && p.h) { R.gone = R.gone.filter(g => g.h !== p.h); R.gone.push({ id, h: p.h, name: p.name, auto: p.auto, role: p.role }); if (R.gone.length > GAME.maxPlayers) R.gone.shift(); } this.mems.delete(id); this.smooth.delete(id); if (this.co) this.co.remove(id); this.sync(); }

  /** 開打。from＝從這一組的第幾位老師開始 */
  begin_(from) {
    const R = this.R; this.trim(R.cap); if (R.players.filter(p => p.on).length < GAME.minPlayers) return this.fail('few'); if (this.mt) { R.count = null; this.due = 0; this.unlist(); }
    R.round++; R.result = null; R.phase = 'play'; for (const p of R.players) p.ready = false; this.co = new Coop({ group: R.opt.group, from, players: R.players }); this.mems.clear(); this.smooth.clear(); this.out = []; this.life = 0; this.t.snap = 0; this.sync(true); this.mylife(this.co.s); return true;
  }

  /* ---------- 房主：每格 ---------- */
  pump(gap) {
    const C = this.co, R = this.R; if (!C || this.hold || R.phase !== 'play' || (this.offline && this.hidden)) return; const ms = Math.min(gap, 250), t = Date.now();
    C.step(ms); if (this.npc) for (const m of C.s.men) if (m.bot && m.on) { let k = this.mems.get(m.id); if (!k) this.mems.set(m.id, k = {}); const q = npcThink(C, m, k, ms / 1000, { move: this.npcMove }); if (q) this.strike(m.id, q); }
    const l = [...this.out, ...C.take()]; this.out = []; if (l.length) { for (const e of l) e.at = C.s.t; this.tell({ k: 'ev', l }); for (const e of l) this.emit('event', e); this.mylife(C.s); }
    if (C.over && R.phase === 'play') { this.sendSnap(); R.phase = 'result'; const s = C.s; R.result = { win: s.st === 'win', stage: s.stage, n: C.of.length, stats: s.men.map(m => ({ id: m.id, name: this.p(m.id)?.name || '', role: m.role, bot: m.bot, dmg: Math.round(m.dmg), saves: m.saves, downs: m.downs })) }; for (const p of R.players) p.ready = false; this.due = 0; this.sync(); return; }
    if (t - (this.t.snap || 0) >= NET.snap - 8) { this.t.snap = t; this.sendSnap(); }
  }
  sendSnap() { if (!this.seats.size) return; const b = packSnap(this.co.s, this.R.round); for (const s of this.seats.values()) if (s.link.buffered() < 16384) this.raw(s.link, b, true); }
  /** 我的命換了（開關、被救起、重連）：告訴遊戲現在該有多少體力。只看狀態不看事件，所以漏訊號、換房主也不會錯 */
  mylife(s) { const m = s.men.find(m => m.id === this.me); if (!m) return; const old = this.mst; this.mst = m.st; if (m.life === this.life && !(m.st !== old && m.st !== UP)) return; const fresh = m.life !== this.life; this.life = m.life; if (fresh) this.mine.hp = m.hp; this.emit('me', { st: m.st, hp: m.hp, max: m.max, life: m.life }); }
  tell(o) { for (const s of this.seats.values()) this.put(s.link, o); }
  put(l, o) { if (l) this.raw(l, JSON.stringify(o)); }
  raw(l, d, fast) { try { l.send(d, fast); } catch { } }

  /* ---------- 有人連過來 ---------- */
  meet(l) {
    if (this.fresh >= NET.pending || this.st === 'idle' || this.asleep) return l.close(); this.fresh++; let off = () => { off = noop; clearTimeout(t); this.fresh--; }; const t = setTimeout(() => { off(); l.close(); }, NET.hello);
    l.onclose = () => off(); l.onmessage = d => {
      off(); l.onmessage = noop; if (this.asleep) return; const m = parse(d, 1024), later = () => setTimeout(() => l.close(), 1500); if (!m) return l.close();
      if (m.k === 'mq' && this.mt) { this.put(l, this.info()); return later(); }
      if (m.k === 'who') { this.put(l, m.sid === this.sid ? { k: 'iam', ...this.iam() } : { k: 'iam', no: true }); return later(); }
      if (m.k === 'yield') { later(); if (m.sid === this.sid && this.st === 'host' && okAddr(m.host) && this.worse(m)) this.stepDown(m.host, 'moved'); return; }
      if (m.k !== 'hi' || typeof m.t !== 'string' || !/^[0-9a-f]{32}$/.test(m.t) || !okAddr(m.a)) return l.close();
      if (m.p !== NET.proto || m.v !== this.ver) { this.put(l, { k: 'no', why: 'version' }); if (this.st === 'host' && !this.mt) this.fail('oldguest'); return later(); }
      if (this.st === 'host') return this.admit(l, m); if (m.sid !== this.sid || (this.hidden && this.st === 'migrate')) { this.put(l, { k: 'no', why: 'nobody' }); return later(); }
      // 我不是房主：知道房主是誰就轉介；我自己也在懷疑房主不見了，就先請對方等
      if (this.st === 'guest' && Date.now() - this.heard < 1500) { this.put(l, { k: 'ref', ...this.iam() }); return later(); }
      const w = { l, m }; if (this.waiters.size >= GAME.maxPlayers) return l.close(); this.waiters.add(w); l.onclose = () => this.waiters.delete(w); this.put(l, { k: 'wait' });
      const M = this.M; if (this.st === 'migrate' && M && !M.done && m.lost && M.dialing && this.p(M.dialing)?.h === hash(m.t)) { const r = Number.isInteger(m.rev) ? m.rev : 0; if (r > this.R.rev || (r === this.R.rev && this.me < M.dialing)) this.lead(M); } // 兩個人都以為對方是新房主：名單較新的說了算
    };
  }
  iam() { const live = this.st === 'host' || (this.st === 'guest' && Date.now() - this.heard < 1500), h = this.R && live ? this.p(this.R.hostId) : null; return { id: this.me, e: this.epoch, isHost: this.st === 'host', alive: live, host: this.st === 'host' ? this.node.addr : h ? h.a : null }; }
  /** 我這個房主應該讓給對方嗎 */
  worse(o) { return Number.isInteger(o.e) && (o.e > this.epoch || (o.e === this.epoch && o.id < this.me)); }
  /** 回覆正在等我決定的人 */
  answer() { for (const w of [...this.waiters]) { this.waiters.delete(w); w.l.onclose = null; if (this.st === 'host') this.admit(w.l, w.m); else { this.put(w.l, { k: 'ref', ...this.iam() }); setTimeout(() => w.l.close(), 1500); } } }

  /** 房主：讓一個人入座（新人、斷線回來、換房主後過來） */
  admit(l, m) {
    const R = this.R, h = hash(m.t), no = why => { this.put(l, { k: 'no', why }); setTimeout(() => l.close(), 1500); }; if (R.ban.includes(h)) return no('kicked'); if ((m.sid && m.sid !== this.sid) || !!m.mt !== this.mt) return no('nobody');
    if (m.lost && m.sid === this.sid && Number.isInteger(m.e) && m.e >= this.epoch && m.e < this.epoch + 50 && m.old !== this.me) this.epoch = m.e + 1;
    let p = R.players.find(q => q.h === h);
    if (!p) {
      const g = R.gone.find(q => q.h === h); if (this.mt && R.phase !== 'lobby' && !g) return no('mbusy'); if (this.mt && R.players.length >= MATCH.need) return no('mfull');
      if (R.players.filter(q => !q.bot).length >= R.cap) return no('full'); this.trim(R.cap - 1);   // 滿了就請一個 NPC 讓位給真人
      R.gone = R.gone.filter(q => q !== g); const n = this.mt ? null : cleanName(m.name); p = this.player(g ? g.id : this.newId(), n && this.unique(n), h, m.a); if (g && g.auto && p.auto && !this.taken(g.name)) p.name = g.name; p.role = g ? g.role : okRole(m.ro) ? m.ro : 0; R.players.push(p);
    }
    const o = this.seats.get(p.id); if (o) this.shut(o); const G = NET.guest, s = { id: p.id, link: l, heard: Date.now(), msgs: new Bucket(G.rate, G.burst), casts: new Bucket(G.castRate, G.castBurst), strikes: 0, flood: 0, seq: -1 };
    p.on = true; p.wait = p.left = false; p.a = m.a; if (num(m.sc, 0, 200)) p.score = Math.round(m.sc); if (this.co) this.co.add(p); R.rev++; R.epoch = this.epoch; R.hostId = this.me;
    l.onmessage = d => { if (s.link === l && !this.asleep) this.take(s, d); }; l.onclose = () => { if (this.seats.get(s.id) === s) this.lose(s, true); };
    this.put(l, { k: 'ok', id: p.id, sid: this.sid, e: this.epoch, r: R, hold: this.hold ? Math.max(1, this.hold.until - Date.now()) : 0, snap: this.co ? b64(packSnap(this.co.s, R.round)) : null }); this.seats.set(p.id, s); this.sync();
  }
  /** 房主：訪客的一則訊息。格式不對記一次警告，太多或狂送就請出去 */
  take(s, d) {
    const G = NET.guest, p = this.p(s.id), bin = typeof d !== 'string'; s.heard = Date.now(); if (!p) return; if (!(bin ? s.casts : s.msgs).take()) { if (++s.flood > G.flood) this.kick(s.id); return; } const bad = () => { if (++s.strikes > G.strikes) this.kick(s.id); };
    if (bin) { const v = d instanceof ArrayBuffer && d.byteLength <= G.cast ? unpackPose(d) : null; if (!v) return bad(); const df = v.seq - s.seq & 65535; if (s.seq >= 0 && (df === 0 || df > 32767)) return; s.seq = v.seq; if (this.co && !this.hold && this.R.phase === 'play') this.co.pose(s.id, v); return; }
    const m = parse(d, G.msg); if (!m) return bad();
    if (m.k === 'p') { num(m.t, 0, 1e15) ? this.put(s.link, { k: 'q', t: m.t }) : bad(); } else if (m.k === 'q') { if (!num(m.t, 0, 1e15)) bad(); }
    else if (m.k === 'hit') { if (!num(m.d, 0, 1e5) || !num(m.p, 0, 1e5) || !int(m.f, 0, 31)) return bad(); if (this.R.phase === 'play') this.strike(s.id, { d: m.d, p: m.p, f: m.f }); }   // 上限由 Coop.hit 砍
    else if (m.k === 'act') { const o = m.o; if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.t !== 'string' || o.t.length > 24) return bad(); if (this.co && !this.hold && this.R.phase === 'play' && this.co.m(s.id)?.st !== OUT) this.emit('act', s.id, o); }   // 內容由接的人再檢查
    else if (m.k === 'ready') { if (typeof m.v !== 'boolean') return bad(); if (this.R.phase === 'result') { p.ready = m.v; this.sync(); } }
    else if (m.k === 'role') { if (!okRole(m.v)) return bad(); if (this.R.phase === 'lobby') { p.role = m.v; this.sync(); } }
    else if (m.k === 'perf') { if (!num(m.v, 0, 200)) return bad(); const v = Math.round(m.v); if (Math.abs(v - p.score) >= 3 || (!v && p.score)) { p.score = v; this.sync(); } }
    else if (m.k === 'bye') this.drop(s.id, false); else if (m.k === 'away') this.lose(s, false); else bad();
  }
  shut(s) { const l = s.link; if (this.seats.get(s.id) === s) this.seats.delete(s.id); if (l) { l.onmessage = l.onclose = noop; setTimeout(() => l.close(), 300); } }
  /** 訪客斷線：角色停在原地，保留 10 秒。也可能是我自己和大家斷了，所以問問看他是不是已經有別的房主 */
  lose(s, ask) { this.shut(s); const p = this.p(s.id), t = Date.now(); if (!p || !p.on) return; p.on = false; p.lostAt = t; if (this.co) this.co.halt(p.id); if (ask && p.a) for (const d of [1500, 5000, 11000, 20000]) this.probes.push({ at: t + d, addr: p.a }); this.probes.sort((a, b) => a.at - b.at); this.sync(); }
  async who(addr, ms) { let l; try { l = await this.node.connect(addr, ms); } catch { return null; } try { return await new Promise(r => { const t = setTimeout(() => r(null), ms); l.onclose = () => { clearTimeout(t); r(null); }; l.onmessage = d => { clearTimeout(t); const m = parse(d, 1024); r(m && m.k === 'iam' && !m.no && Number.isInteger(m.e) && (m.host === null || okAddr(m.host)) ? m : null); }; this.put(l, { k: 'who', sid: this.sid }); }); } finally { l.onclose = l.onmessage = null; l.close(); } }
  async suspect(addr) { const g = this.gen, m = await this.who(addr, 3000); if (g === this.gen && this.st === 'host' && m && m.host && m.e > this.epoch) this.stepDown(m.host, 'moved'); }

  /** 房號別名：確認它真的指向我；不是就接手，碰到另一個同房的房主就比大小 */
  async keepAlias() {
    this.aliasBusy = true; const g = this.gen, id = NET.prefix + this.R.code, ok = () => g === this.gen && this.st === 'host' && !this.asleep; let next = 3000;
    try {
      if (this.alias) {   // 只問媒合服務，不真的連自己：很多行動網路連不到自己，以前會誤判成房號壞掉，把大家斷線
        const w = await this.node.self(id, 5000); if (!ok()) return; if (w === 'me') { this.deaf = 0; next = Date.now() - (this.t.led || 0) < 180000 ? 10000 : 45000; return; }
        if (w !== 'other') { this.deaf = Math.min(4, (this.deaf || 0) + 1); this.node.wake(); next = 5000 * 1.6 ** this.deaf; return; }   // 沒登記到或沒消息：重接媒合服務，已連上的人不受影響
      }
      const m = await this.who(id, 3000); if (!ok()) return;
      if (m && m.host === this.node.addr) { next = Date.now() - (this.t.led || 0) < 180000 ? 10000 : 45000; return; }
      if (m && m.isHost && this.worse(m)) return this.stepDown(m.host, 'moved');
      if (m && m.isHost) { try { const l = await this.node.connect(id, 3000); this.put(l, { k: 'yield', sid: this.sid, e: this.epoch, id: this.me, host: this.node.addr }); setTimeout(() => l.close(), 1500); } catch { } await wait(1200); if (!ok()) return; }
      const old = this.alias; this.alias = null; if (old) old.release ? old.release() : old.close(); if (old) await wait(400); if (!ok()) return; const a = await this.node.claim(id, this.aliasToken(), () => this.canClaim()); if (!ok()) return a.close(); this.alias = a; next = 10000;
    } catch (e) { next = e.code === 'taken' ? 8000 : 3000; } finally { this.aliasBusy = false; this.t.alias = Date.now() + next; }
  }

  /* ---------- 訪客 ---------- */
  /** 連到一個位址並報到。成功就入座；回傳 {k:'ok'|'ref'|'no'|'fail'|'stop'} */
  async attempt(addr, ms, { M = null, lost = false } = {}) {
    const g = this.gen, dead = () => g !== this.gen || (M && (M.done || this.M !== M)); let l; try { l = await this.node.connect(addr, ms); } catch (e) { return { k: dead() ? 'stop' : 'fail', code: e.code }; } if (dead()) { l.close(); return { k: 'stop' }; }
    const m = await new Promise(r => { let t = setTimeout(() => r(null), Math.min(ms, NET.hello)); l.onclose = () => { clearTimeout(t); r(null); }; l.onmessage = d => { const m = parse(d, 65536); if (!m) return; clearTimeout(t); if (m.k === 'wait') { t = setTimeout(() => r(null), 8000); return; } l.onmessage = d => (l.early ||= []).push(d); r(m); }; this.put(l, { k: 'hi', p: NET.proto, v: this.ver, t: this.token, a: this.node.addr, name: this.mt ? undefined : this.name, mt: this.mt || undefined, ro: this.role, sid: this.sid || undefined, e: this.epoch, rev: this.R ? this.R.rev : 0, lost, old: M ? M.old : 0, sc: this.score() }); });
    const quit = r => { l.onclose = l.onmessage = null; l.close(); return r; }; if (dead()) return quit({ k: 'stop' }); if (!m) return quit({ k: 'fail', code: 'unreachable' });
    if (m.k === 'ref') return quit({ k: 'ref', host: okAddr(m.host) ? m.host : null, e: m.e, alive: !!m.alive }); if (m.k === 'no') return quit({ k: 'no', why: String(m.why) });
    if (m.k !== 'ok' || !Number.isInteger(m.id) || !Number.isInteger(m.e) || !okRoom(m.r, this.mt) || (this.sid && m.sid !== this.sid) || m.e < this.epoch) return quit({ k: 'fail', code: 'nobody' });
    tidy(m.r, this.mt); this.seated(l, m); return { k: 'ok' };
  }
  seated(l, m) {
    const M = this.M, same = this.R && this.R.hostId === m.r.hostId; if (M) M.done = true; const o = this.wire; if (o && o !== l) { o.onmessage = o.onclose = null; o.close(); }
    this.wire = l; this.sid = m.sid; this.epoch = m.e; this.me = m.id; this.R = m.r; this.st = 'guest'; this.M = null; this.heard = Date.now(); this.co = null; this.life = this.life || 0; this.tl = new Timeline(); this.snap = null; this.evq = []; if (this.p(this.me)) this.role = this.p(this.me).role; const snap = m.snap; this.saveSeat(); this.answer();
    const early = l.early || []; l.onmessage = d => { if (this.wire === l && !this.asleep) this.hear(d); }; l.onclose = () => { if (this.wire === l) { this.wire = null; this.relink(); } };
    if (m.hold > 0) { this.openUi('left'); this.ui.until = Date.now() + Math.min(m.hold, NET.giveUp); this.ui.newHost = m.r.hostId; } else if (this.ui) { if (!same) this.ui.newHost = m.r.hostId; this.closeUi(); }
    this.changed(); if (snap) this.gotSnap(unb64(snap)); for (const d of early) this.hear(d);
  }
  /** 線斷了但還沒到 4 秒：先試著接回同一個房主 */
  async relink() { const g = this.gen; await wait(250); while (g === this.gen && this.st === 'guest' && !this.wire && !this.asleep) { const a = this.p(this.R.hostId)?.a, r = a ? await this.attempt(a, 2500, {}) : { k: 'fail' }; if (r.k === 'ok') return; if (r.k === 'no' && r.why === 'kicked') return g === this.gen && this.finish('kicked'); if (r.k === 'no' && this.idle_() && g === this.gen) return this.rematch(); if (r.k === 'fail' && r.code === 'nobody' && this.st === 'guest' && !this.wire && g === this.gen) return this.migrate({ why: 'lost' }); await wait(400); } }
  gotSnap(b) { const s = b && unpackSnap(b); if (!s || s.round !== (this.R.round & 255)) return; const t = clock(); this.tl.push(s, t); if (!this.snap || s.t >= this.snap.t) { this.snap = s; this.snapAt = t; this.mylife(s); } }
  hear(d) {
    this.heard = Date.now(); if (typeof d !== 'string') { if (d instanceof ArrayBuffer && this.R.phase !== 'lobby') this.gotSnap(d); return; } const m = parse(d, 65536); if (!m) return;
    if (m.k === 'p') this.put(this.wire, { k: 'q', t: m.t }); else if (m.k === 'q') this.rtt = Math.max(0, Date.now() - m.t);
    else if (m.k === 'room') { if (!okRoom(m.r, this.mt) || m.r.rev < this.R.rev) return; tidy(m.r, this.mt); const fresh = m.r.round !== this.R.round; this.R = m.r; this.epoch = m.r.epoch; const p = this.p(this.me); if (p) this.role = p.role; if (fresh) { this.flushEvents(true); this.tl = new Timeline(); this.snap = null; this.life = 0; this.smooth.clear(); } this.changed(); if (fresh && m.snap) this.gotSnap(unb64(m.snap)); }
    else if (m.k === 'ev') { if (Array.isArray(m.l)) for (const e of m.l.slice(0, 200)) if (e && typeof e === 'object' && typeof e.t === 'string') { e.got = clock(); this.evq.push(e); } this.flushEvents(); }
    else if (m.k === 'go') { this.tl = new Timeline(); if (this.snap) this.tl.push(this.snap, clock()); if (this.ui) this.closeUi(); }
    else if (m.k === 'move') { if (this.idle_() && int(m.slot, 0, MATCH.slots - 1)) this.rematch(m.slot); }
    else if (m.k === 'bye') { if (m.why === 'kicked' || (m.why === 'idle' && this.mt)) return this.finish(m.why); this.migrate({ sure: true, why: ['left', 'hidden'].includes(m.why) ? m.why : 'moved', follow: okAddr(m.host) ? m.host : null }); }
  }
  /** 事件一到就播，不等畫面的時間軸：老師的招式要留時間給人反應，晚播只會更難躲。e.late＝大約已經晚了幾毫秒，招式要從這裡接著播 */
  flushEvents() { const c = clock(); for (const e of this.evq.splice(0)) { e.late = Math.max(0, Math.min(1000, c - e.got + (this.rtt || 0) / 2)); delete e.got; this.emit('event', e); } }
  pushPose(t) { if (this.ui || this.R.phase !== 'play' || !this.snap || t - (this.t.input || 0) < NET.input) return; this.t.input = t; this.seq = this.seq + 1 & 65535; if (this.wire && this.wire.buffered() < 8192) this.raw(this.wire, packPose(this.seq, { ...this.mine, life: this.life }), true); }

  /* ---------- 換房主 ---------- */
  holdMs() { return this.idle_() ? MATCH.hold : NET.hold; }
  openUi(why) { const t = Date.now(); this.ui ||= { t0: t, until: t + this.holdMs(), why, newHost: null, chosen: false, shown: null }; this.tickUi(t); }
  tickUi(t) { const u = this.ui, left = Math.max(0, Math.ceil((u.until - t) / 1000)); if (!u.chosen && u.newHost && t >= u.t0 + (this.idle_() ? MATCH.choose : NET.choose)) { u.chosen = true; u.shown = null; } const key = left + (t > u.until + 500 ? 'late' : ''); if (u.shown === key) return; u.shown = key; this.emit('migrate', { state: u.chosen ? 'chosen' : 'waiting', left, newHostId: u.chosen ? u.newHost : null, why: u.why, late: t > u.until + 500 }); }
  closeUi() { const u = this.ui; this.ui = null; if (u.newHost && !u.chosen) this.emit('migrate', { state: 'chosen', left: 0, newHostId: u.newHost, why: u.why, late: false }); this.emit('migrate', { state: 'resumed', left: 0, newHostId: this.R.hostId, why: u.why, late: false }); }

  /** 房主不見了。sure＝他自己說要離開；不確定時會先試著連回去，並問問別人 */
  migrate({ sure = false, why = 'lost', follow = null, stepped = false } = {}) {
    const l = this.wire; this.wire = null; if (l) { l.onmessage = l.onclose = null; l.close(); } this.ui = null; // 新房主又離開時重新倒數
    const R = this.R, old = R.hostId; this.st = 'migrate'; const M = this.M = { sure, why, follow, stepped, old, e0: this.epoch, t0: Date.now(), done: false, dialing: 0 }; this.openUi(why); if (!sure && !stepped) this.backToOld(M); this.search(M).catch(e => console.error(e));
  }
  async backToOld(M) { const a = this.p(M.old)?.a; while (a && !M.done && this.M === M) { const r = await this.attempt(a, 2500, { M }); if (r.k === 'ok' || r.k === 'stop') return; if (r.k === 'no' && r.why === 'kicked') return this.finish('kicked'); await wait(600); } }
  async search(M) {
    const R = this.R, live = () => !M.done && this.M === M, try_ = async (a, id = 0) => { M.dialing = id; const r = await this.attempt(a, NET.candDial, { M, lost: true }); M.dialing = 0; if (r.k === 'no' && r.why === 'kicked' && live()) { this.finish('kicked'); return true; } if (r.k === 'ref' && r.host === this.node.addr && live() && !this.hidden && !M.stepped) { this.lead(M); return true; } return r.k === 'ok' || r.k === 'stop' ? true : r; };
    // 照效能排；我自己如果是退下來的房主就排最後
    const cands = R.players.filter(p => !p.bot && p.id !== M.old && p.id !== this.me && (p.on || p.wait) && p.a), self = this.p(this.me); if (!M.stepped && self) cands.push(self); cands.sort((a, b) => b.score - a.score || a.id - b.id); if (M.stepped) cands.push({ id: this.me });
    if (M.follow && await try_(M.follow) === true) return;
    for (let pass = 0; live(); pass++) {
      for (let i = 0; i < cands.length && live(); i++) {
        const c = cands[i]; if (c.id !== this.me) { let r = await try_(c.a, c.id); if (r === true) return; if (r.k === 'ref' && r.host && r.host !== c.a && r.e > M.e0) r = await try_(r.host); if (r === true) return; continue; }
        const v = await this.mayLead(M, i === 0 && pass === 0); if (!live()) return; if (v === true) return this.lead(M); if (v && await try_(v) === true) return;
      }
      const al = this.aliasId(); if (live() && al && await try_(al) === true) return; await wait(700);
    }
  }
  /** 我可以當房主嗎：true、false，或另一個房主的位址。避免只有我自己斷線時，變成兩個房主 */
  async mayLead(M, top) {
    if (this.hidden) return false; if (M.sure && !M.stepped && M.why !== 'moved' && top) return true;
    const min = M.stepped ? 12000 : M.sure ? 0 : 2500, l = this.R.players.filter(p => p.id !== this.me && !p.bot && p.a).map(p => p.a), live = () => !M.done && this.M === M; let left = l.length, host = null, alive = false, net = null;
    const lost = () => [...this.waiters].some(w => w.m.lost); if (!lost() && !await this.node.ping()) return false; if (!live()) return false; // 自己的網路不通，不能說是房主不見了
    for (const a of l) this.who(a, 3000).then(m => { left--; if (!m) return; if (m.host && m.e > this.epoch) host = m.host; else if (m.alive && m.e === this.epoch && !M.sure) alive = true; });
    for (; ;) { if (!live()) return false; if (host) return host; if (alive) return false; const t = Date.now() - M.t0; if (t >= min) { if (lost()) return true; if (!left && net === null) { net = 0; this.node.ping().then(v => { net = v; }); } if (net) return true; if (net === false) return false; } await wait(40); }
  }
  /** 接手當房主：拿最後一份快照接著跑，等到第 10 秒再繼續 */
  lead(M) {
    if (M.done || this.M !== M) return; M.done = true; this.M = null; const R = this.R, t = Date.now(); this.st = 'host'; this.epoch++; this.seats = new Map(); this.probes = []; this.t.led = t; this.t.alias = t; this.mems.clear(); this.smooth.clear(); this.out = [];
    this.hold = { until: Math.max(this.ui.t0 + this.holdMs(), t + 1000) }; this.ui.until = this.hold.until; this.ui.newHost = this.me; this.co = null;
    for (const p of R.players) if (p.id === this.me) { p.on = true; p.wait = false; p.a = this.node.addr; } else if (!p.bot && p.on) { p.on = false; p.lostAt = t; p.wait = p.id !== M.old; p.left = p.id === M.old && M.why === 'left'; }
    if (R.phase === 'play') { if (this.snap) { this.co = Coop.load(this.snap, { group: R.opt.group, players: R.players }); for (const m of this.co.s.men) if (this.p(m.id)?.wait) m.on = true; } else { R.phase = 'lobby'; } } if (R.phase === 'lobby') this.trim(R.cap);   // 還在趕過來的人先當作在場，才不會一接手就判定全滅
    if (this.mt) { R.slot = R.count = null; this.goAt = 0; this.due = R.phase === 'result' ? t + 22000 : 0; this.t.tend = t + 700; } this.t.endAt = t; this.evq = []; this.saveSeat(); this.tickUi(t); this.answer(); this.sync();
  }
  /** 第 10 秒：繼續。還沒連上的人從現在開始算 10 秒；說要離開的原房主直接移除 */
  resume() { const t = Date.now(); this.hold = null; for (const p of [...this.R.players]) if (!p.on && !p.bot) { p.wait = false; p.lostAt = t; if (this.co) this.co.halt(p.id); if (p.left) this.drop(p.id, true); } this.tell({ k: 'go' }); this.closeUi(); this.sync(); }
  /** 不再當房主：切到背景太久、關頁，或發現已經有新房主。之後變成一般玩家回到房間 */
  stepDown(follow, why) {
    if (this.st !== 'host') return; for (const s of [...this.seats.values()]) { this.put(s.link, { k: 'bye', why, host: follow || undefined }); this.shut(s); } if (this.alias) this.alias.close(); this.alias = null; this.hold = null; this.probes = [];
    if (this.co) { const s = unpackSnap(packSnap(this.co.s, this.R.round)); this.co = null; this.snap = s; this.snapAt = clock(); this.tl = new Timeline(); this.tl.push(s, this.snapAt); } this.migrate({ stepped: true, why, follow });
  }

  /* ---------- 畫面 ---------- */
  /** 每個畫面幀呼叫。回傳合作狀態和插值後的位置；沒有在打時是 null。men 裡 me 是自己（位置用本機的） */
  frame(now = clock()) {
    this.run(); const R = this.R; if (!R || R.phase === 'lobby') return null; const dt = Math.min(.1, Math.max(0, (now - (this.fr ?? now)) / 1000)); this.fr = now; let s, a = null, b = null, k = 0;
    if (this.co) s = this.co.s; else { const T = this.tl.at(clock()); if (!T || !this.snap) return null; ({ a, b, k } = T); s = this.snap; }
    const far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z) > 4, mid = (p, q) => far(p, q) ? q : { ...q, x: p.x + (q.x - p.x) * k, y: (p.y || 0) + ((q.y || 0) - (p.y || 0)) * k, z: p.z + (q.z - p.z) * k, yaw: blend(p.yaw, q.yaw, Math.min(1, k)) };
    const place = m => { if (m.id === this.me) return this.mine; if (a) { const p = a.men.find(q => q.id === m.id), q = b && b.men.find(q => q.id === m.id); return p && q ? mid(p, q) : p || m; } let o = this.smooth.get(m.id); if (!o || far(o, m)) this.smooth.set(m.id, o = { x: m.x, y: m.y, z: m.z, yaw: m.yaw }); const f = 1 - Math.exp(-14 * dt); o.x += (m.x - o.x) * f; o.y += (m.y - o.y) * f; o.z += (m.z - o.z) * f; o.yaw = blend(o.yaw, m.yaw, f); return o; };
    const B = a ? b ? mid(a.boss, b.boss) : a.boss : s.boss;
    return { phase: R.phase, st: s.st, stage: s.stage, teacher: GROUPS[R.opt.group].of[s.stage], left: s.left, paused: !!this.ui, boss: { x: B.x, z: B.z, yaw: B.yaw, act: s.boss.act, fl: s.boss.fl, hp: s.boss.hp, max: s.boss.max, post: s.boss.post, pm: s.boss.pm },
      men: s.men.map(m => { const p = place(m), r = this.p(m.id); return { id: m.id, me: m.id === this.me, name: r ? r.name : '', on: r ? r.on : false, bot: r ? r.bot : false, role: m.role, st: m.st, x: p.x, y: p.y, z: p.z, yaw: p.yaw, anim: m.anim, fl: m.fl, hp: m.id === this.me && m.st === UP ? this.mine.hp : m.hp, max: m.max, res: m.res, dmg: m.dmg }; }) };
  }
}
Object.assign(Session.prototype, Matching);

/** 房主送來的房間資料：格式不對就不收。名字當純文字用，畫面一律 textContent */
const okRoom = (r, mt) => !!r && typeof r === 'object' && int(r.rev, 0, 1e9) && int(r.epoch, 0, 1e9) && int(r.hostId, 1, 250) && int(r.round, 0, 1e9) && int(r.nextId, 1, 251) && int(r.cap, 1, GAME.maxPlayers) && okOpt(r.opt) && (mt ? r.match === true && r.players?.length <= MATCH.need : !r.match && okCode(r.code)) && ['lobby', 'play', 'result'].includes(r.phase)
  && Array.isArray(r.ban) && r.ban.length <= 20 && r.ban.every(h => typeof h === 'string') && Array.isArray(r.gone) && r.gone.length <= GAME.maxPlayers && r.gone.every(g => g && int(g.id, 1, 250) && typeof g.h === 'string' && okName(g.name) && okRole(g.role))
  && Array.isArray(r.players) && r.players.length >= 1 && r.players.length <= GAME.maxPlayers && r.players.every(p => p && int(p.id, 1, 250) && okName(p.name) && typeof p.auto === 'boolean' && typeof p.on === 'boolean' && typeof p.bot === 'boolean' && okRole(p.role) && num(p.score, 0, 200) && typeof p.h === 'string' && (p.a === '' || okAddr(p.a))) && new Set(r.players.map(p => p.id)).size === r.players.length
  && (r.result === null || (typeof r.result === 'object' && typeof r.result.win === 'boolean' && int(r.result.stage, 0, 8) && int(r.result.n, 1, 9) && Array.isArray(r.result.stats) && r.result.stats.length <= 32 && r.result.stats.every(q => q && int(q.id, 1, 250) && okName(q.name) && okRole(q.role) && num(q.dmg, 0, 1e6) && num(q.saves, 0, 255) && num(q.downs, 0, 255))));
const okName = v => typeof v === 'string' && v.length <= 40;
