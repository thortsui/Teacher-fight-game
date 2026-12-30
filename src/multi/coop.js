// 合作規則：關卡順序、老師血量、傷害驗證、倒下與救人、過關與輸贏。只在房主執行；不碰畫面也不碰網路，可以在 node 測試。
// 老師的招式和走位不在這裡（那是 game.js）；game.js 每格把老師的位置和狀態寫進 co.s.boss，扣血一律走 hit()。
import { TEACHERS, GROUPS, STUDENTS, GAME, HIT } from './config.js';

export const UP = 0, DOWN = 1, OUT = 2;   // 站著、倒下、等下一關（中途加入）
const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

export class Coop {
  /** group：'sci'|'art'；from＝從這一組的第幾位開始；players＝房間名單 */
  constructor({ group, from = 0, players }) {
    this.group = group; this.of = GROUPS[group].of; this.ev = []; this.bk = new Map();
    this.s = { t: 0, stage: from, st: 'intro', left: 0, boss: null, men: [] };
    for (const p of players) if (p.on) this.s.men.push(this.man(p, UP)); this.enter(from);
  }
  /** 換房主：拿最後一份快照接著跑 */
  static load(snap, { group, players }) {
    const c = Object.create(Coop.prototype); Object.assign(c, { group, of: GROUPS[group].of, ev: [], bk: new Map(), s: structuredClone(snap) });
    c.s.men = c.s.men.filter(m => players.some(p => p.id === m.id)); for (const m of c.s.men) { const p = players.find(p => p.id === m.id); m.bot = p.bot; m.on = p.on; m.at = -1e9; m.px = m.x; m.pz = m.z; } return c;
  }
  man(p, st) { const S = STUDENTS[p.role], i = this.s.men.length; return { id: p.id, role: p.role, bot: !!p.bot, on: true, st, x: (i % 4 - 1.5) * 1.2, z: 2 + (i >> 2) * 1.2, y: 0, yaw: Math.PI, anim: 'idle', fl: 0, hp: S.hp, max: S.hp, life: 0, res: 0, dmg: 0, saves: 0, downs: 0, inv: 0, at: -1e9 }; }
  m(id) { return this.s.men.find(m => m.id === id); }
  get teacher() { return this.of[this.s.stage]; }
  /** 老師的血量倍率：開關時照在場人數決定，打到一半有人離開也不變 */
  scale() { let hp = 1, post = 1, n = 0; for (const m of this.s.men) if (m.on) { if (!m.bot && !n++) continue; hp += m.bot ? GAME.hpNpc : GAME.hpPer; post += m.bot ? GAME.postNpc : GAME.postPer; } return { hp, post }; }
  /** 進入一關：全員復活補滿 */
  enter(i) {
    const s = this.s; s.stage = i; const T = TEACHERS[this.teacher], k = this.scale(), hp = Math.round(T.hp * k.hp); s.st = 'intro'; s.left = GAME.intro;
    s.boss = { x: 0, z: -3, yaw: 0, act: 'intro', fl: 0, hp, max: hp, post: 0, pm: Math.round(T.pm * k.post) };
    for (const m of s.men) this.revive(m, m.max); this.bk.clear(); this.ev.push({ t: 'stage', i, teacher: this.teacher });
  }
  revive(m, hp) { m.st = UP; m.hp = hp; m.res = 0; m.life = m.life % 255 + 1; m.inv = 2000; m.anim = 'idle'; }
  /** 中途加入：先旁觀，下一關上場。斷線回來的人沿用原本的狀態 */
  add(p) { let m = this.m(p.id); if (!m) { m = this.man(p, this.s.st === 'fight' ? OUT : UP); if (m.st === UP) m.life = 1; this.s.men.push(m); } m.on = true; return m; }
  halt(id) { const m = this.m(id); if (m) { m.on = false; m.anim = m.st === DOWN ? 'down' : 'idle'; m.fl = 0; } }
  remove(id) { this.s.men = this.s.men.filter(m => m.id !== id); this.bk.delete(id); }

  /** 收到某人的姿勢。體力由他自己的裝置判定，這裡只准往下降；回血只能由房主救起或過關 */
  pose(id, p) {
    const m = this.m(id); if (!m || m.st === OUT) return; m.fl = p.fl; m.yaw = p.yaw; m.x = p.x; m.z = p.z; m.y = p.y; if (m.st === DOWN) return; m.anim = p.anim === 'down' ? 'hurt' : p.anim;
    if (p.life !== m.life || this.s.st !== 'fight') return; if (p.hp < m.hp) m.hp = Math.max(0, p.hp); if (m.hp <= 0) this.fall(m);
  }
  hurt(id, d) { const m = this.m(id); if (!m || m.st !== UP || m.inv > 0 || this.s.st !== 'fight') return; m.hp = Math.max(0, m.hp - d); if (m.hp <= 0) this.fall(m); }
  fall(m) { m.st = DOWN; m.hp = 0; m.res = 0; m.anim = 'down'; m.fl = 0; m.downs = Math.min(255, m.downs + 1); m.at = this.s.t; this.ev.push({ t: 'down', id: m.id }); }

  /** 某人打到老師。q：{ d 傷害, p 破防值, f 旗標（1 重打、2 暴擊、4 反彈、8 背後、16 完美格擋） }。回傳實際生效的 { d, p }，不合格回傳 null */
  hit(id, q) {
    const s = this.s, m = this.m(id); if (!m || !q || !num(q.d, 0, 1e5) || !num(q.p ?? 0, 0, 1e5)) return null;
    if (s.st !== 'fight' || m.st === OUT || (m.st === DOWN && s.t - m.at > GAME.outGrace) || Math.hypot(m.x - s.boss.x, m.z - s.boss.z) > HIT.reach) return null;
    let b = this.bk.get(id); if (!b) this.bk.set(id, b = { d: HIT.burst, p: HIT.postBurst, t: s.t });
    const dt = (s.t - b.t) / 1000, dps = STUDENTS[m.role].dps; b.t = s.t; b.d = Math.min(HIT.burst, b.d + dt * Math.max(60, dps) * HIT.rate); b.p = Math.min(HIT.postBurst, b.p + dt * HIT.postRate);
    const d = Math.min(q.d, HIT.per, b.d), p = Math.min(q.p || 0, HIT.post, b.p); b.d -= d; b.p -= p; const B = s.boss, real = Math.min(d, B.hp);
    B.hp -= real; B.post = Math.min(B.pm, B.post + p); m.dmg = Math.min(131070, m.dmg + real); this.ev.push({ t: 'hit', id, d: Math.round(d * 10) / 10, f: Number.isInteger(q.f) ? q.f & 31 : 0 });
    if (B.hp <= 0) this.beat(); return { d, p };
  }
  beat() { const s = this.s; s.boss.hp = 0; s.boss.act = 'dead'; const last = s.stage >= this.of.length - 1; s.st = last ? 'win' : 'clear'; s.left = GAME.clear; for (const m of s.men) if (m.st !== UP) this.revive(m, m.max); this.ev.push({ t: last ? 'win' : 'clear', i: s.stage }); }

  /** ms 毫秒 */
  step(ms) {
    const s = this.s; s.t += ms; if (s.left > 0) s.left = Math.max(0, s.left - ms); for (const m of s.men) m.inv = Math.max(0, m.inv - ms);
    if (s.st === 'intro') { if (!s.left) { s.st = 'fight'; s.boss.act = 'ready'; this.ev.push({ t: 'fight' }); } return; }
    if (s.st === 'clear') { if (!s.left) this.enter(s.stage + 1); return; } if (s.st !== 'fight') return;
    for (const m of s.men) {
      if (m.st !== DOWN) continue; let by = null, bd = GAME.near; for (const o of s.men) if (o !== m && o.on && o.st === UP) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < bd) { bd = d; by = o; } }
      m.res = by ? m.res + ms / GAME.rescue : Math.max(0, m.res - ms / GAME.rescue * GAME.fade); if (m.res < 1) continue;
      this.revive(m, Math.max(1, Math.round(m.max * GAME.rescueHp))); by.saves = Math.min(255, by.saves + 1); this.ev.push({ t: 'up', id: m.id, by: by.id });
    }
    // 沒有人站著就輸了。斷線的人不算站著
    if (!s.men.some(m => m.on && m.st === UP)) { s.st = 'lose'; s.left = 2500; this.ev.push({ t: 'lose', i: s.stage }); }
  }
  get over() { return (this.s.st === 'win' || this.s.st === 'lose') && !this.s.left; }
  take() { const e = this.ev; this.ev = []; return e; }
}
