// NPC 同學：只在房主執行。會走到老師旁邊攻擊、去救倒下的隊友、躲招。
// 第一階段沒有接上遊戲的地圖：走位用 move(m, dx, dz) 交給外面處理牆和桌椅，沒給就直接走。
import { STUDENTS, NPC, GAME } from './config.js';
import { UP, DOWN } from './coop.js';

const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-k, Math.min(k, d)); };
export function npcThink(co, m, mem, dt, { move, rnd = Math.random } = {}) {
  const s = co.s, B = s.boss; if (m.st !== UP) return; m.fl = 0; if (s.st !== 'fight') { m.anim = 'idle'; return; }
  mem.a ??= rnd() * 6.28; mem.cd = (mem.cd ?? 1 + rnd()) - dt; mem.act = Math.max(0, (mem.act || 0) - dt);
  // 最近的 NPC 去救人：同一個人只派一個，其他人繼續打，老師才不會沒人理
  let help = null; for (const d of s.men) if (d.st === DOWN) { let best = null, bd = 1e9; for (const o of s.men) if (o.on && o.bot && o.st === UP) { const q = Math.hypot(o.x - d.x, o.z - d.z); if (q < bd) { bd = q; best = o; } } if (best === m) { help = d; break; } }
  mem.a += dt * .25; const tx = help ? help.x : B.x + Math.sin(mem.a) * NPC.ring, tz = help ? help.z : B.z + Math.cos(mem.a) * NPC.ring, dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz), stop = help ? GAME.near * .55 : .25;
  if (d > stop && !mem.act) { const v = Math.min(NPC.speed * dt, d); if (move) move(m, dx / d * v, dz / d * v); else { m.x += dx / d * v; m.z += dz / d * v; } m.yaw = turn(m.yaw, Math.atan2(dx, dz), 9 * dt); m.anim = 'run'; return; }
  const to = help || B; m.yaw = turn(m.yaw, Math.atan2(to.x - m.x, to.z - m.z), 9 * dt); if (help) { m.anim = 'help'; return; } if (!mem.act) m.anim = 'idle';
  if (mem.cd <= 0) { mem.cd = NPC.rest * (.8 + rnd() * .5); mem.act = .35; m.anim = 'light'; const q = STUDENTS[m.role].dps * NPC.dps; return { d: q, p: q * .25, f: 0 }; }
}
/** 老師的一招落下：範圍內的 NPC 有機會躲掉，躲不掉就扣血。a：{ x, z, r } 圓形，或 { x, z, yaw, l, w } 長條；回傳被打中的 id */
export function npcSweep(co, a, dmg, rnd = Math.random) {
  const out = []; for (const m of co.s.men) { if (!m.bot || m.st !== UP) continue; const dx = m.x - a.x, dz = m.z - a.z; let inn; if (a.r !== undefined) inn = Math.hypot(dx, dz) < a.r; else { const f = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw), l = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw); inn = f > 0 && f < a.l && Math.abs(l) < a.w / 2; } if (!inn) continue; if (rnd() < NPC.dodge) { m.fl |= 2; continue; } co.hurt(m.id, dmg); out.push(m.id); } return out;
}
