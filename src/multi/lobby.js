// 多人大廳：首頁、等待室、自由配對、結算、換房主。自己管理 Session；遊戲只要給 hooks，並在 onStart 接手。
// 用法：const L = new Lobby({ onStart(session), onEnd(session), onHome(), … }); L.open(codeFromUrl());
import { HTML, CSS, ICON } from './lobby_view.js';
import { STUDENTS, TEACHERS, GROUPS, GAME, MATCH } from './config.js';
import { createSession, cleanName, blankName, loadName, saveName, loadRole, saveRole, okCode, WHY } from './session.js';
import { drawQR } from './qr.js';
import { guess, grade, hardware } from './device.js';

const $ = i => document.getElementById('mp-' + i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
/** 房號：全形轉半形，去掉空白和橫線（從聊天貼上時常有） */
const digits = v => v.normalize('NFKC').replace(/\D/g, '').slice(0, 6);
const NOTE = { unlock: '打到第四位老師才能選' };

export class Lobby {
  /** hooks：onStart(s) 開打、onEnd(s) 不在打了（結算、回等待室、離開）、onHome() 回單人首頁；unlocked(i) 學生解鎖了沒；portrait(i) 頭像網址；
   *  desc(i) 學生說明；mute() 切換並回傳是否靜音、muted()；click() 按鈕音；badge 徽章圖；session 額外的 Session 選項（測試用） */
  constructor(hooks = {}) {
    this.h = { unlocked: () => true, badge: 'icons/icon-192.png', ...hooks }; this.s = null; this.dev = guess(hardware()); this.role = loadRole(); if (!this.h.unlocked(this.role)) this.role = 0; this.allow = false;
    const st = el('style'); st.textContent = CSS; document.head.append(st); const r = this.root = el('div', 'mp'); r.hidden = true; r.innerHTML = HTML; document.body.append(r); $('badge').src = this.h.badge;
    r.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); }); r.addEventListener('keyup', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });   // 打名字時不能觸發遊戲的 WASD
    const on = (i, f) => $(i).addEventListener('click', () => { this.h.click?.(); f(); }), nm = () => this.name();
    $('form').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); if (!$('link').hidden) this.join(this.code); });
    const c = $('code'), fix = e => { if (e.isComposing) return; const v = digits(c.value); if (c.value !== v) c.value = v; }; c.addEventListener('input', fix); c.addEventListener('compositionend', fix); c.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); c.blur(); this.join(digits(c.value)); } }); $('name').addEventListener('input', () => this.err('')); addEventListener('online', () => { if ($('err').textContent === WHY.offline) this.err(''); });
    on('host', () => this.host()); on('solo', () => this.solo()); on('join', () => this.join(digits(c.value))); on('match', () => { if (nm() !== false && this.net()) this.show('safety', true); }); on('other', () => { this.code = null; this.clearUrl(); this.home(); });
    on('sno', () => this.show('safety', false)); on('syes', () => { this.show('safety', false); if (!this.s) this.match(); }); on('safe', () => { $('sno').hidden = true; $('syes').textContent = '知道了'; this.show('safety', true); });
    on('wsolo', () => { this.quit(); this.solo(); }); on('whost', () => { this.quit(); this.host(); }); on('copy', () => this.copy());
    on('exit', () => this.at === 'home' ? this.close() : this.ask()); on('leave', () => this.at === 'wait' ? this.quit() : this.ask()); on('ano', () => this.show('ask', false)); on('ayes', () => { this.show('ask', false); this.quit(); }); on('mleave', () => this.quit());
    on('guide', () => this.h.guide ? this.h.guide() : this.show('help', true)); on('hok', () => this.show('help', false)); on('bno', () => { const s = this.s; this.s = null; this.show('busy', false); s?.leave(); s && this.dropped(s); this.go('home'); });
    on('start', () => { if (this.at === 'result') this.s.restart(); else this.s.start(); }); on('back', () => this.s.toLobby()); on('mute', () => this.mute(this.h.mute?.())); on('lno', () => this.lag(false)); on('lyes', () => this.lag(true));
    this.stepper('cap', () => this.cap(1), () => this.cap(-1)); this.stepper('npc', () => this.npc(1), () => this.npc(-1));
    $('full').hidden = !document.fullscreenEnabled; on('full', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { }); });
    this.roles = ['roles', 'wroles'].map(i => STUDENTS.map((q, n) => { const b = el('button'); b.type = 'button'; const f = el('i', '', q.n[0]); f.style.backgroundColor = q.c; b.append(f, el('b', '', q.n), el('span', '', q.w)); b.addEventListener('click', () => { this.h.click?.(); this.pick(n); }); $(i).append(b); return b; }));
    for (const [k, g] of Object.entries(GROUPS)) { const b = el('button', '', g.n); b.type = 'button'; b.dataset.g = k; b.append(el('small', '', g.of.map(i => TEACHERS[i].n).join('、'))); b.addEventListener('click', () => { this.h.click?.(); this.s.setOpt({ group: k }); }); $('groups').append(b); }
  }
  /** 量好裝置之後呼叫，n＝建議人數。已經開的房間不會被改 */
  device(n) { if (Number.isInteger(n) && n > 0) { this.dev = Math.min(GAME.maxPlayers, n); if (this.s) this.render(); } }
  open(code = null) { this.code = okCode(code) ? code : null; if (!$('name').value) $('name').value = loadName(); this.root.hidden = false; this.mute(this.h.muted?.()); this.home(); }
  close() { this.root.hidden = true; this.clearUrl(); this.code = null; this.h.onHome?.(); }
  clearUrl() { try { const u = new URL(location.href); if (u.searchParams.has('room')) { u.searchParams.delete('room'); history.replaceState(null, '', u); } } catch { } }
  home() { $('new').hidden = !!this.code; $('link').hidden = !this.code; $('lcode').textContent = this.code || ''; this.go('home'); if (navigator.onLine === false) this.net(); }
  go(at) {
    this.at = this.root.dataset.at = at; for (const i of ['home', 'lobby', 'wait', 'result']) $(i).hidden = i !== at; $('foot').hidden = at === 'home' || at === 'play'; $('back').hidden = at !== 'result'; $('guide').hidden = at === 'result'; $('start').hidden = at === 'wait'; $('leave').textContent = at === 'wait' ? '取消配對' : '離開'; $('exit').setAttribute('aria-label', at === 'home' ? '回單人模式' : '離開');
    $('scroll').scrollTop = 0; $('toast').hidden = true; if (at !== 'home') this.err('');
  }
  show(i, on) { $(i).hidden = !on; for (const c of this.root.children) if (!c.classList.contains('mp-veil')) c.inert = [...this.root.querySelectorAll('.mp-veil')].some(v => !v.hidden); if (on && i !== 'mig') /* 換房主時不搶焦點，免得正在按鍵的人誤按「離開」 */ $(i).querySelector('button:not([hidden])')?.focus({ preventScroll: true }); }
  mute(v) { if (v === undefined) return; $('mute').innerHTML = v ? ICON.off : ICON.on; $('mute').setAttribute('aria-label', v ? '打開聲音' : '靜音'); }
  err(t) { $('err').textContent = t; $('err').hidden = !t; if (t) $('err').scrollIntoView({ block: 'nearest' }); }
  toast(t, ms = 3200) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(this.tt); this.tt = setTimeout(() => { $('toast').hidden = true; }, ms); }
  /** 回傳名字；沒填是空字串，不合格是 false */
  name() { const v = $('name').value; if (blankName(v)) { saveName(v); return ''; } const n = cleanName(v); if (n === null) { this.err('名字最多 8 個字'); return false; } saveName(n); return n; }
  stepper(i, up, down) {   // 按住會連續加減；放開、滑出去、切到背景都會停
    for (const [b, f] of [[$(i + '+'), up], [$(i + '-'), down]]) {
      let t = 0, ran = false; const stop = () => { clearTimeout(t); t = 0; }, again = () => { if (b.disabled || !b.offsetWidth || !$('lag').hidden) return stop(); ran = true; f(); t = setTimeout(again, 160); }; b.addEventListener('pointerdown', () => { stop(); ran = false; t = setTimeout(again, 480); });
      for (const n of ['pointerup', 'pointercancel', 'blur', 'pagehide']) addEventListener(n, stop); b.addEventListener('pointerleave', stop); document.addEventListener('visibilitychange', stop); b.addEventListener('click', () => { if (ran) { ran = false; return; } this.h.click?.(); f(); });
    }
  }

  /* ---------- 開始連線 ---------- */
  make(o) {
    this.quit(true); this.allow = false; const s = this.s = createSession({ name: '', role: this.role, cap: Math.max(1, this.dev), ...this.h.session?.(o), ...o }), mine = f => (...a) => { if (this.s === s) f(...a); };
    s.on('change', mine(() => this.render())); s.on('phase', mine((p, old) => this.phase(p, old))); s.on('error', mine(e => this.toast(e.msg))); s.on('migrate', mine(m => this.migrate(m))); s.on('seek', mine(() => { this.go('wait'); this.render(); }));
    s.on('trying', mine(e => { $('bsub').textContent = `${WHY[e.why]}（還在試，約 ${Math.ceil(e.left / 1000)} 秒）`; }));
    s.on('end', e => { if (this.s !== s) return; this.s = null; this.dropped(s); this.show('mig', false); this.show('ask', false); this.home(); if (e.why !== 'left') this.err(e.msg); }); return s;
  }
  async run(s, title, f, at) { $('busy-t').textContent = title; $('bsub').textContent = ''; this.show('busy', true); try { await f(); if (this.s !== s) return; this.show('busy', false); if (s.room?.phase !== 'play') this.go(at); this.render(); } catch (e) { if (!e.code) console.error(e); if (this.s !== s) return; this.s = null; this.show('busy', false); this.home(); if (e.code !== 'left') this.err(WHY[e.code] || '連線失敗，請再試一次'); } }
  /** 沒有網路就直接說明，不要讓人等到逾時 */
  net() { if (navigator.onLine !== false) return true; this.err(WHY.offline); return false; }
  host() { const name = this.name(); if (name === false || !this.net()) return; const s = this.make({ name }); this.run(s, '正在開房間', () => s.host(), 'lobby'); }
  join(code) { const name = this.name(); if (name === false) return; if (!okCode(code)) return this.err(WHY.code); if (!this.net()) return; const s = this.make({ name }); this.run(s, '正在加入房間', () => s.join(code, { patient: !!this.code }), 'lobby'); }
  solo() { const name = this.name(); if (name === false) return; const s = this.make({ name, offline: true, bots: Math.max(1, Math.min(3, this.dev - 1)) }); this.run(s, '準備中', () => s.host(), 'lobby'); }
  match() { const s = this.make({ match: true, name: '' }); this.go('wait'); this.render(); clearInterval(this.wt); this.wt = setInterval(() => { if (this.s !== s || this.at !== 'wait') return clearInterval(this.wt); this.render(); }, 500); s.match().catch(e => { if (this.s !== s) return; if (!e.code) console.error(e); this.s = null; this.home(); if (e.code !== 'left') this.err(WHY[e.code] || WHY.signal); }); }
  quit(silent) { const s = this.s; if (!s) return; this.s = null; s.leave(); this.dropped(s); for (const v of ['mig', 'busy', 'ask', 'lag']) this.show(v, false); if (!silent) { this.code = null; this.clearUrl(); this.home(); } }
  dropped(s) { if (this.playing) { this.playing = false; this.h.onEnd?.(s); } }
  phase(p) {
    if (p === 'play') { if (this.playing) this.h.onEnd?.(this.s); this.playing = true; this.show('ask', false); this.go('play'); this.h.onStart?.(this.s); return; }
    this.dropped(this.s); this.go(p === 'result' ? 'result' : this.s.mt ? 'wait' : 'lobby'); this.render();   // change 事件比 phase 早到，換畫面後要再畫一次
  }
  ask() { const s = this.s; $('askt').textContent = s?.offline ? '這一局的進度不會留下來。' : s?.isHost && s.mates().length ? '你是房主。離開後會換別人當房主，大家可以繼續玩。' : '離開後可以用同一個房號再加入。'; if (s?.mt) $('askt').textContent = '離開後要重新配對。'; this.show('ask', true); }
  migrate(m) {
    if (m.state === 'resumed' || m.state === 'failed') return this.show('mig', false); const s = this.s, who = m.newHostId && s.room?.players.find(p => p.id === m.newHostId); $('mig-t').textContent = m.why === 'lost' ? '房主斷線，正在選新的房主' : '房主離開，正在選新的房主'; $('mleft').textContent = m.late ? '再等一下' : m.left + ' 秒'; $('mtext').textContent = who ? (who.id === s.me ? '你是新的房主，遊戲馬上繼續' : `新的房主是「${who.name}」`) : '遊戲先暫停，等一下會從剛剛的地方繼續'; if ($('mig').hidden) this.show('mig', true);
  }

  /* ---------- 等待室的操作 ---------- */
  pick(n) { if (!this.h.unlocked(n)) return; this.role = n; saveRole(n); this.s?.setRole(n); this.showRole(); }
  showRole() { for (const l of this.roles) l.forEach((b, i) => { const ok = this.h.unlocked(i), u = this.h.portrait?.(i); b.disabled = !ok; b.classList.toggle('on', i === this.role); b.setAttribute('aria-pressed', i === this.role); b.lastChild.textContent = ok ? STUDENTS[i].w : NOTE.unlock; if (u && !b.dataset.p) { b.dataset.p = 1; b.firstChild.style.backgroundImage = `url("${u}")`; b.firstChild.textContent = ''; } }); const d = this.h.desc?.(this.role) || ''; $('desc').textContent = $('wdesc').textContent = d; }
  /** 調高人數：超過這台裝置建議的人數就先問一次。同一個房間同意過就不再問，降回建議以下才會重問 */
  want(n, f) { if (n <= this.dev) { this.allow = false; return f(); } if (this.allow) return f(); this.pend = f; $('lagt').textContent = `這台裝置建議 ${this.dev} 人以下。調到 ${n} 人，畫面可能會出現卡頓。`; this.show('lag', true); }
  lag(ok) { const f = this.pend; this.pend = null; this.show('lag', false); if (ok && f && this.s) { this.allow = true; f(); } }
  cap(d) { const s = this.s, n = s.room.cap + d; if (n < 1 || n > GAME.maxPlayers) return; d > 0 ? this.want(n, () => s.setCap(n)) : (n <= this.dev && (this.allow = false), s.setCap(n)); }
  /** 電腦模式沒有「人數上限」這一格，總人數就是我加 NPC */
  npc(d) { const s = this.s, c = s.room.players.filter(p => p.bot).length, n = c + d, all = s.room.players.length + d; if (n < 0 || all > GAME.maxPlayers) return; const f = () => { if (s.offline) s.setCap(Math.max(all, s.room.players.length)); s.setBots(n); }; if (d > 0 && s.offline) this.want(all, f); else f(); }
  async copy() { const t = this.s?.link; if (!t) return; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch { } a.remove(); } this.toast(ok ? '連結已複製，貼給朋友就能加入' : '複製失敗，請直接告訴朋友房號'); }

  /* ---------- 畫面 ---------- */
  person(p, r, me, host) {
    const li = el('li', [p.id === me && 'me', !p.on && 'off'].filter(Boolean).join(' ')), d = el('div'), q = STUDENTS[p.role]; d.append(el('b', '', p.name), el('small', '', p.on ? `${q.n}・${q.w}` : '斷線中，等他回來')); li.append(d); if (p.bot) li.append(el('em', 'n', 'NPC')); if (!r.match && p.id === r.hostId) li.append(el('em', '', '房主')); if (p.id === me) li.append(el('em', '', '你'));
    if (host && p.id !== me && !p.bot) { const b = el('button', '', '✕'); b.type = 'button'; b.setAttribute('aria-label', '請離 ' + p.name); b.addEventListener('click', () => { this.h.click?.(); this.s.kick(p.id); }); li.append(b); } return li;
  }
  render() {
    const s = this.s; if (!s) return; const r = s.room; this.showRole(); if (this.at === 'wait') return this.waiting(s, r); if (!r) return; if (this.at === 'result') return this.result(s, r); if (this.at !== 'lobby') return;
    const host = s.isHost, off = s.offline, bots = r.players.filter(p => p.bot).length, real = r.players.length - bots; if (r.players.some(p => p.id === s.me)) this.role = r.players.find(p => p.id === s.me).role; $('share').hidden = off; if (!off && this.link !== s.link) { this.link = s.link; $('rcode').textContent = r.code; drawQR($('qr'), s.link, { size: 396 }); }
    $('count').textContent = `${r.players.length}／${off ? GAME.maxPlayers : r.cap}`; $('list').replaceChildren(...r.players.map(p => this.person(p, r, s.me, host)));
    $('nums').hidden = !host; $('capbox').hidden = off; $('cap').textContent = r.cap; $('cap-').disabled = r.cap <= Math.max(1, real); $('cap+').disabled = r.cap >= GAME.maxPlayers; $('npc').textContent = bots; $('npc-').disabled = !bots; $('npc+').disabled = r.players.length >= (off ? GAME.maxPlayers : r.cap);
    const n = off ? r.players.length : r.cap; $('dev').hidden = !host; $('dev').textContent = `這台裝置效能${{ 強: '強', 中: '中等', 弱: '較弱' }[grade(this.dev)]}，建議 ${this.dev} 人以下。` + (n > this.dev ? `現在 ${n} 人，可能會卡頓。` : '');
    const of = GROUPS[r.opt.group].of, name = i => TEACHERS[of[i]].n; for (const b of $('groups').children) { b.classList.toggle('on', b.dataset.g === r.opt.group); b.setAttribute('aria-pressed', b.dataset.g === r.opt.group); b.disabled = !host; }
    const had = document.activeElement?.dataset?.f; $('from').replaceChildren(...of.map((_, i) => { const b = el('button', i === r.opt.from ? 'on' : i < r.opt.from ? 'skip' : '', name(i)); b.type = 'button'; b.dataset.f = i; b.disabled = !host; b.setAttribute('aria-pressed', i === r.opt.from); b.addEventListener('click', () => { this.h.click?.(); s.setOpt({ from: i }); }); return b; })); if (had) $('from').children[had]?.focus({ preventScroll: true });
    const k = of.length - r.opt.from; $('plan').textContent = `從${name(r.opt.from)}老師開始，要連續打 ${k} 位。` + (host ? '' : '由房主決定。'); $('start').disabled = !host; $('start').textContent = host ? '開始遊戲' : '等房主開始';
  }
  waiting(s, r) {
    const on = r ? r.players.filter(p => p.on).length : 0, w = Math.max(0, Math.floor((Date.now() - (s.since || Date.now())) / 1000)), full = r?.count > 0, alone = s.far && on < 2; $('wnum').textContent = full ? `${r.count} 秒後開始` : r ? `${on}／${MATCH.need} 人` : '正在找人…';
    $('wstat').textContent = full ? `這一局打${GROUPS[r.opt.group].n}，準備開打！` : `已等 ${w < 60 ? w + ' 秒' : Math.floor(w / 60) + ' 分 ' + w % 60 + ' 秒'}。滿 ${MATCH.need} 人就開始；有 ${MATCH.few} 人以上、${MATCH.patience / 1000} 秒沒有新的人來也會開始。`;
    $('wlist').replaceChildren(...Array.from({ length: MATCH.need }, (_, i) => r?.players[i] ? this.person(r.players[i], r, s.me, s.isHost) : el('li', 'none', '等人中'))); $('slow').hidden = full || on > 1 || w * 1000 < (alone ? 12000 : MATCH.slow); $('why').textContent = alone ? '有人在等，但你們的網路連不起來。可以換成 Wi-Fi 或行動網路再配對，或先玩別的。' : '現在人比較少，要不要先玩別的？';
  }
  result(s, r) {
    const q = r.result; if (!q) return; const of = GROUPS[r.opt.group], t = TEACHERS[of.of[q.stage]].n; $('rtitle').textContent = q.win ? `${of.n}全部打完，過關！` : `全班倒在${t}老師手下`; $('rsub').textContent = q.win ? '下課！大家辛苦了。' : `打到第 ${q.stage + 1} 位，共 ${q.n} 位。`;
    $('rows').replaceChildren(...[...q.stats].sort((a, b) => b.dmg - a.dmg).map(p => { const tr = el('tr', p.id === s.me ? 'me' : ''); tr.append(el('td', '', p.name), el('td', '', p.dmg), el('td', '', p.saves), el('td', '', p.downs)); return tr; }));
    const l = r.players.filter(p => p.on && !p.bot), rd = l.filter(p => p.ready).length, me = r.players.find(p => p.id === s.me), host = s.isHost && !s.mt; $('back').hidden = !host; $('start').disabled = false; $('start').textContent = host ? q.win ? '再玩一次' : '再打一次' : me?.ready ? '取消準備' : '準備好了'; $('rwait').textContent = l.length < 2 ? '' : host ? `${rd}／${l.length - 1} 人準備好了，你可以直接開始。` : `${rd} 人準備好了。` + (s.mt ? '大家都按就再打一場，太久沒按會離開配對。' : '等房主開始。');
  }
}
