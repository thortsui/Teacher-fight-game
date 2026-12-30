// 高頻率資料的二進位格式：房主的快照（全部人、老師、合作狀態）和每個人自己的姿勢。
// 快照就是完整狀態，掉幾包沒關係；換房主時新房主直接拿最後一份接著跑。解不開或超出範圍一律回傳 null。
import { ACTS, ANIMS, GAME } from './config.js';
export const PHASES = ['intro', 'fight', 'clear', 'win', 'lose'];
const SNAP = 0xC1, POSE = 0xC2, HEAD = 27, MAN = 23, POSE_LEN = 17, PI = Math.PI;
const lim = (v, a, b) => v < a ? a : v > b ? b : v === v ? v : 0, wrap = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const W = n => { const v = new DataView(new ArrayBuffer(n)); let o = 0; return { v, u8(x) { v.setUint8(o, lim(Math.round(x), 0, 255)); o++; }, u16(x) { v.setUint16(o, lim(Math.round(x), 0, 65535)); o += 2; }, i16(x) { v.setInt16(o, lim(Math.round(x), -32768, 32767)); o += 2; }, u32(x) { v.setUint32(o, lim(Math.round(x), 0, 4294967295)); o += 4; } }; };
const Rd = b => { const v = new DataView(b); let o = 0; return { u8: () => v.getUint8(o++), u16: () => (o += 2, v.getUint16(o - 2)), i16: () => (o += 2, v.getInt16(o - 2)), u32: () => (o += 4, v.getUint32(o - 4)) }; };
const pos = 50, ang = 10000;   // 座標精度 2 公分，範圍 ±655 公尺（地科的宇宙在 z=-500）

export function packSnap(s, round) {
  const w = W(HEAD + s.men.length * MAN), b = s.boss;
  w.u8(SNAP); w.u8(round & 255); w.u32(s.t); w.u8(s.stage); w.u8(PHASES.indexOf(s.st)); w.u16(s.left);
  w.i16(b.x * pos); w.i16(b.z * pos); w.i16(wrap(b.yaw) * ang); w.u8(Math.max(0, ACTS.indexOf(b.act))); w.u8(b.fl); w.u16(b.hp * 5); w.u16(b.max * 5); w.u16(b.post * 10); w.u16(b.pm * 10); w.u8(s.men.length);
  for (const m of s.men) { w.u8(m.id); w.u8(m.st); w.i16(m.x * pos); w.i16(m.z * pos); w.u8(m.y * 40); w.i16(wrap(m.yaw) * ang); w.u8(Math.max(0, ANIMS.indexOf(m.anim))); w.u8(m.fl); w.u16(m.hp > 0 ? Math.max(1, m.hp * 10) : 0); w.u16(m.max * 10); w.u8(m.life); w.u8(m.res * 255); w.u16(m.dmg / 2); w.u8(m.saves); w.u8(m.downs); w.u8(m.inv / 20); w.u8(m.role); }
  return w.v.buffer;
}
export function unpackSnap(buf) {
  if (!(buf instanceof ArrayBuffer) || buf.byteLength < HEAD || buf.byteLength > HEAD + 32 * MAN) return null;
  const r = Rd(buf); if (r.u8() !== SNAP) return null;
  const s = { round: r.u8(), t: r.u32(), stage: r.u8(), st: PHASES[r.u8()], left: r.u16() }, b = s.boss = { x: r.i16() / pos, z: r.i16() / pos, yaw: r.i16() / ang, act: ACTS[r.u8()] || 'none', fl: r.u8(), hp: r.u16() / 5, max: r.u16() / 5, post: r.u16() / 10, pm: r.u16() / 10 }, n = r.u8();
  if (!s.st || n > 32 || buf.byteLength !== HEAD + n * MAN || !(b.max > 0) || b.hp > b.max) return null; s.men = [];
  for (let i = 0; i < n; i++) { const m = { id: r.u8(), st: r.u8(), x: r.i16() / pos, z: r.i16() / pos, y: r.u8() / 40, yaw: r.i16() / ang, anim: ANIMS[r.u8()] || 'idle', fl: r.u8(), hp: r.u16() / 10, max: r.u16() / 10, life: r.u8(), res: r.u8() / 255, dmg: r.u16() * 2, saves: r.u8(), downs: r.u8(), inv: r.u8() * 20, role: r.u8() }; if (m.st > 2) return null; s.men.push(m); }
  return s;
}
/** 自己的姿勢。life＝第幾條命：剛被救起來時，路上還有舊的「體力 0」，要靠它分辨 */
export function packPose(seq, p) { const w = W(POSE_LEN); w.u8(POSE); w.u16(seq & 65535); w.i16(p.x * pos); w.i16(p.z * pos); w.u8((p.y || 0) * 40); w.i16(wrap(p.yaw) * ang); w.u8(Math.max(0, ANIMS.indexOf(p.anim))); w.u8(p.fl || 0); w.u16(p.hp > 0 ? Math.max(1, p.hp * 10) : 0); w.u8(p.life & 255); w.u16(0); return w.v.buffer; }
export function unpackPose(buf) {
  if (!(buf instanceof ArrayBuffer) || buf.byteLength !== POSE_LEN) return null; const r = Rd(buf); if (r.u8() !== POSE) return null;
  const p = { seq: r.u16(), x: r.i16() / pos, z: r.i16() / pos, y: r.u8() / 40, yaw: r.i16() / ang, anim: ANIMS[r.u8()], fl: r.u8(), hp: r.u16() / 10, life: r.u8() };
  return p.anim && Math.abs(p.x) <= GAME.bound && Math.abs(p.z) <= GAME.bound ? p : null;
}
