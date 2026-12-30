// 連線底層：傳輸（PeerJS 或假的）、資料驗證、限速、播放時間軸。不懂遊戲規則，也不懂房間；房間在 session.js。
// 取自 Sheep year game 的 net.js（同作者）。每台裝置都有自己的位址、也都能被連，所以換房主時可以直接互連；房號只是另外登記的別名。
import { NET } from './config.js';

export class NetError extends Error { constructor(code, msg) { super(msg || WHY[code] || code); this.code = code; } }
/** 給玩家看的說明；NetError.code、error／end 事件的原因都查這裡。一律用 textContent 顯示 */
export const WHY = {
  full: '房間已經滿了（最多 8 人，或房主設定的人數）', version: '遊戲版本不同，請兩邊都重新整理網頁', oldguest: '有人的遊戲版本不同，進不來。請大家都重新整理網頁', nobody: '找不到這個房號。請確認號碼，並請房主打開遊戲畫面，不要切到別的 App',
  unreachable: '連不到房主。請房主打開遊戲畫面，不要切到別的 App；還是不行就連同一個 Wi-Fi 再試', nat: '找到房主了，但兩邊網路連不起來。請連同一個 Wi-Fi，或換成行動網路再試', signal: '連不上媒合服務。請檢查網路，再按一次', lib: '連線程式載入失敗，請重新整理',
  offline: '現在沒有網路，不能連線。連上網路後再按一次；沒網路時可以玩「電腦模式」',
  unsupported: '這個瀏覽器不支援連線功能', code: '房號是 6 位數字', timeout: '一直連不回房間，請重新加入', kicked: '房主請你離開了房間', idle: '你沒有按「再玩一局」，已經離開配對', mfull: '這一間剛好滿了', mbusy: '這一間已經開始了', left: '已離開房間', busy: '現在加入的人太多，請再試一次',
  few: '人數不夠，不能開始', host: '只有房主可以這樣做',
};
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
export const newCode = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294000000); return String(a[0] % 1e6).padStart(6, '0'); };
export const okCode = s => typeof s === 'string' && /^\d{6}$/.test(s);
export const okAddr = s => typeof s === 'string' && s.length <= 80 && /^[\w-]+$/.test(s);
export const parse = (s, max) => { if (typeof s !== 'string' || s.length > max) return null; try { const o = JSON.parse(s); return o && typeof o === 'object' && !Array.isArray(o) && typeof o.k === 'string' ? o : null; } catch { return null; } };
export const b64 = b => { let s = ''; for (const c of new Uint8Array(b)) s += String.fromCharCode(c); return btoa(s); };
export const unb64 = s => { try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; } catch { return null; } };
/** 每秒限量：rate 是平均、burst 是一次最多 */
export class Bucket { constructor(rate, burst) { this.r = rate; this.b = this.n = burst; this.t = Date.now(); } take() { const t = Date.now(); this.n = Math.min(this.b, this.n + Math.max(0, t - this.t) / 1000 * this.r); this.t = t; if (this.n < 1) return false; this.n--; return true; } }
/** 同步的 SHA-256，取前 32 個十六進位字。房間名單只公開每個人權杖的雜湊，新房主用它認人；不用 crypto.subtle 是因為它在 http 區網網址不能用 */
export function hash(str) {
  const K = hash.K ||= (() => { const k = [], h = []; for (let n = 2; h.length < 64; n++) if (k.every(p => n % p)) { k.push(n); h.push((Math.cbrt(n) % 1) * 4294967296 | 0); } return { k: h, h: k.slice(0, 8).map(n => (Math.sqrt(n) % 1) * 4294967296 | 0) }; })();
  const m = [...new TextEncoder().encode(str)], L = m.length * 8; m.push(128); while (m.length % 64 !== 56) m.push(0); for (let i = 7; i >= 0; i--) m.push(i > 3 ? 0 : L >>> i * 8 & 255);
  const H = K.h.slice(), w = new Int32Array(64), rr = (x, n) => x >>> n | x << 32 - n;
  for (let o = 0; o < m.length; o += 64) { for (let i = 0; i < 64; i++) if (i < 16) w[i] = m[o + i * 4] << 24 | m[o + i * 4 + 1] << 16 | m[o + i * 4 + 2] << 8 | m[o + i * 4 + 3]; else { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ a >>> 3) + w[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ b >>> 10) | 0; }
    let [a, b, c, d, e, f, g, h] = H; for (let i = 0; i < 64; i++) { const t = h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + (e & f ^ ~e & g) + K.k[i] + w[i] | 0, u = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + (a & b ^ a & c ^ b & c) | 0; h = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0; } [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = H[i] + v | 0; }); }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('').slice(0, 32);
}

/* ================= 傳輸 =================
 * open() → 節點 { addr 自己的位址, online 媒合服務通不通, onlink(link), connect(位址,毫秒)→link, claim(別名,權杖,准許?)→{close(),wake()}, ping()→媒合服務有沒有回應, wake(), close() }
 * self(id,毫秒)：這個 id 的訊息會不會送到我手上：'me'、'other'（送到別人那裡）、'none'（沒人登記）、null（沒消息）。只看媒合服務，不必真的連通自己
 * link → { send(資料,不可靠?), close(), buffered(), onmessage, onclose }
 * claim：別人用不同權杖占著就丟 taken；同一個權杖可以接手（換房主後拿回原房號）。准許()回 false 時，斷線後不會自動登記回去 */

/* PeerJS 內建的 TURN 已停用，所以自己指定 STUN。沒有中繼：兩邊 NAT 都很嚴格時會連不上 */
/* 遊戲會打包成一支 IIFE，不能用 import.meta.url；相對路徑會照網頁的位置（document.baseURI）解析 */
export const PEER = { url: 'vendor/peerjs.min.js', ice: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
let lib = null;
function loadPeer() { return lib ||= new Promise((r, j) => { if (typeof RTCPeerConnection === 'undefined') return j(new NetError('unsupported')); if (globalThis.Peer) return r(globalThis.Peer); const s = document.createElement('script'), bad = () => { clearTimeout(t); s.remove(); j(new NetError('lib')); }, t = setTimeout(bad, 20000); s.src = PEER.url; s.onload = () => { clearTimeout(t); globalThis.Peer ? r(globalThis.Peer) : bad(); }; s.onerror = bad; document.head.append(s); }).catch(e => { lib = null; throw e; }); }
/** 包裝 PeerJS 的連線。它的 reliable:false 仍會重送，所以「不可靠」另外開一條通道；那條還沒通時改走可靠通道 */
function wrapConn(c) {
  let fast = null, dead = false; const early = [], ch = () => c.dataChannel;
  const L = { onmessage: null, onclose: null, buffered: () => fast && fast.readyState === 'open' ? fast.bufferedAmount : ch() ? ch().bufferedAmount : 1e9,
    send(d, un) { if (dead) return; if (un && fast && fast.readyState === 'open') { try { fast.send(d); } catch { } return; } if (c.open && ch() && ch().readyState === 'open') try { ch().send(d); } catch { } },
    close() { if (dead) return; dead = true; try { fast && fast.close(); } catch { } try { c.close(); } catch { } },
    flush() { for (const d of early.splice(0)) L.onmessage && L.onmessage(d); } };
  const got = d => { if (dead) return; if (L.onmessage) L.onmessage(d); else if (early.length < 8) early.push(d); };
  L.ready = new Promise(r => c.on('open', () => { try { fast = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }); fast.binaryType = 'arraybuffer'; fast.onmessage = e => got(e.data); } catch (e) { console.warn(e); } r(); }));
  const gone = () => { if (dead) return; dead = true; L.onclose && L.onclose(); }; c.on('data', got); c.on('close', gone); c.on('error', () => { if (!c.open) gone(); }); return L;
}
export function peerTransport(o = {}) {
  const opt = { debug: 0, config: { iceServers: o.ice || PEER.ice }, ...o.peer };
  return { async open() {
    const Peer = await loadPeer(), all = new Set(); let shut = false; const t0 = Date.now(), echo = new Set();
    const N = { addr: NET.prefix + 'p-' + hex(12), onlink: null, took: 0, get online() { return !!(main && main.online); }, wake() { for (const r of all) r.wake(); },
      /** 媒合服務現在真的有回應嗎（WebSocket 斷網後要很久才會發現，所以另外問一次） */
      async ping() { const o = main.peer.options; try { const c = new AbortController(), t = setTimeout(() => c.abort(), 2500), q = await fetch(`${o.secure ? 'https' : 'http'}://${o.host}:${o.port}${o.path}${o.key}/id?ts=${Date.now()}`, { signal: c.signal, cache: 'no-store', referrerPolicy: 'origin-when-cross-origin' }); clearTimeout(t); return q.ok; } catch { return false; } },
      close() { shut = true; for (const r of [...all]) r.close(); },
      async claim(id, token, allow) { const r = reg(id, token, allow); try { await r.ready; } catch (e) { r.close(); throw e; } return r; },
      async self(id, ms) {
        if (!main.online) return null; const p = main.peer, c = p.connect(id, { reliable: true, serialization: 'raw' }); if (!c) return null; let no, me, t, w;
        try { return await new Promise(r => { me = c => { if (c === id) r('me'); }; echo.add(me); no = e => { if (e.type === 'peer-unavailable' && String(e.message).includes(id)) r('none'); }; p.on('error', no); w = setInterval(() => { if (c.peerConnection?.remoteDescription) r('other'); }, 100); t = setTimeout(() => r(null), ms); }); } finally { clearTimeout(t); clearInterval(w); echo.delete(me); p.off('error', no); c.on('error', () => { }); c.close(); }
      },
      async connect(addr, ms) {
        const end = Date.now() + ms; while (!main.online) { if (shut || Date.now() > end) throw new NetError('signal'); await wait(100); }
        const p = main.peer, c = p.connect(addr, { reliable: true, serialization: 'raw' }); if (!c) throw new NetError('signal'); const l = wrapConn(c), why = () => new NetError(c.peerConnection?.remoteDescription ? 'nat' : 'unreachable'); let t, no;   // 對方有回話卻連不通，就是兩邊的網路不能直連
        try { await Promise.race([l.ready, new Promise((_, j) => { no = e => { if (e.type === 'peer-unavailable' && String(e.message).includes(addr)) j(new NetError('nobody')); }; p.on('error', no); l.onclose = () => j(why()); t = setTimeout(() => j(why()), Math.max(300, end - Date.now())); })]); } catch (e) { l.onclose = null; l.close(); throw e; } finally { clearTimeout(t); p.off('error', no); }
        l.onclose = null; return l;
      } };
    /** 在媒合服務登記一個 id，斷線自動重登。舊登記還沒清掉時伺服器不會回 OPEN，所以 4 秒沒消息就斷開再來；也可能只是網路慢，所以每次多等 2 秒 */
    function reg(id, token, allow = () => true) {
      let peer, dead = false, tries = 0, n = 0, dog = 0, retry = 0, up, fail; const r = { ready: new Promise((a, b) => { up = a; fail = b; }), online: false, get peer() { return peer; }, /** 讓出這個 id，但經由它連進來的人不斷線（destroy 會全斷） */ release() { dead = true; r.online = false; clearTimeout(dog); clearTimeout(retry); if (!peer.destroyed && !peer.disconnected) peer.disconnect(); }, wake() { if (dead) return; tries = 0; if (peer.destroyed) return make(); if (!peer.disconnected) peer.disconnect(); again(0); }, close() { dead = true; r.online = false; all.delete(r); clearTimeout(dog); clearTimeout(retry); peer && peer.destroy(); } }; r.ready.catch(() => { }); all.add(r);
      const quit = c => { if (fail) { const f = fail; up = fail = null; f(new NetError(c)); r.close(); } }, guard = () => { clearTimeout(dog); dog = setTimeout(() => { if (dead || peer.open) return; if (fail && ++n > 3) return quit('signal'); n = Math.min(n + (fail ? 0 : 1), 4); if (!peer.destroyed && !peer.disconnected) peer.disconnect(); again(300); }, 4000 + 2000 * n); };
      const again = ms => { clearTimeout(retry); retry = setTimeout(() => { if (dead || (!fail && !allow())) return; /* 第一次登記還沒成功時一定要重試，不然會永遠等下去 */ if (peer.destroyed) return make(); if (peer.disconnected) try { peer.reconnect(); } catch { } guard(); }, ms); };
      const make = () => { const p = peer = new Peer(id, token ? { ...opt, token } : opt); guard();
        p.on('open', () => { if (p !== peer || dead) return; clearTimeout(dog); clearTimeout(retry); tries = n = 0; r.online = true; if (up) { const u = up; up = fail = null; u(r); } });
        p.on('connection', c => { if (c.peer === N.addr) { for (const f of echo) f(id); c.on('error', () => { }); c.close(); return; } const l = wrapConn(c); l.ready.then(() => { if (shut || dead || !N.onlink) return l.close(); N.onlink(l); l.flush(); }); });
        p.on('error', e => { if (e.type === 'unavailable-id') { if (fail) quit('taken'); else setTimeout(() => again(3000));   /* 被別人占走了：只重試登記，不能 destroy，經由它連進來的人會全斷 */ } else if (e.type === 'browser-incompatible') quit('unsupported'); });
        p.on('disconnected', () => { if (p !== peer || dead) return; r.online = false; if (++tries > 6 && fail) return quit('signal'); again(Math.min(8000, 400 * 2 ** tries)); }); }; // 只是和媒合服務斷線，已連上的玩家不受影響
      make(); return r;
    }
    const main = reg(N.addr); try { await main.ready; } catch (e) { N.close(); throw e; } N.took = Date.now() - t0; return N;
  } };
}

/* ================= 假的傳輸（測試、單機練習） ================= */
/** 同一個程式裡的假網路。delay、jitter 毫秒；loss 0～1（可靠通道不會掉，改成晚到）。
 *  net.transport() 給 createSession 用；回傳物件的 down＝true 模擬凍結或斷網（登記還在、沒人通知），crash() 模擬關掉分頁。
 *  net.cut(a,b,true) 讓兩個 transport 之間不通 */
export class FakeNet {
  constructor({ delay = 0, jitter = 0, loss = 0, seed = 1 } = {}) { Object.assign(this, { delay, jitter, loss, s: seed >>> 0, ids: new Map(), cuts: new Set(), sent: 0, bytes: 0, dials: 0 }); }
  rnd() { this.s = this.s + 0x6D2B79F5 >>> 0; let t = this.s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  lag() { return this.delay + this.rnd() * this.jitter; }
  key(a, b) { return a.n < b.n ? a.n + '-' + b.n : b.n + '-' + a.n; }
  cut(a, b, on) { const k = this.key(a, b); on ? this.cuts.add(k) : this.cuts.delete(k); }
  ok(a, b) { return !a.down && !b.down && !this.cuts.has(this.key(a, b)); }
  transport() {
    const net = this, T = { n: net.n = (net.n || 0) + 1, down: false, links: new Set(), node: null, crash() { T.dead = true; for (const [k, v] of net.ids) if (v.T === T) net.ids.delete(k); for (const l of [...T.links]) l.close(); T.down = true; },
      async open() {
        const addr = NET.prefix + 'p-' + hex(12), mine = new Set([addr]); let shut = false;
        const N = T.node = { addr, onlink: null, get online() { return !T.down && !shut; }, async ping() { await wait(net.lag() * 2); return !T.down && !shut; }, wake() { if (!shut && !T.down) net.ids.set(addr, { T, N, token: addr }); }, close() { shut = true; for (const i of mine) if (net.ids.get(i)?.N === N) net.ids.delete(i); for (const l of [...T.links]) l.close(); },
          async claim(id, token) { await wait(net.lag() * 2); if (T.down || shut) throw new NetError('signal'); const o = net.ids.get(id); if (o && o.token !== token) throw new NetError('taken'); const E = { T, N, token }; net.ids.set(id, E); mine.add(id); return { wake() { }, close() { mine.delete(id); if (net.ids.get(id) === E) net.ids.delete(id); } }; },
          async self(id, ms) { net.dials++; await wait(net.lag() * 2); const o = net.ids.get(id); if (T.down || shut || (o && o.T.down)) { await wait(ms); return null; } return !o ? 'none' : o.N === N ? 'me' : 'other'; },
          async connect(id, ms) {
            net.dials++; const t0 = Date.now(); await wait(net.lag() * 2); if (T.down || shut) { await wait(Math.max(0, ms - (Date.now() - t0))); throw new NetError('signal'); } const o = net.ids.get(id); if (!o) throw new NetError('nobody');
            if (!net.ok(T, o.T)) { await wait(Math.max(0, ms - (Date.now() - t0))); throw new NetError('unreachable'); } await wait(net.lag() * 3); if (!net.ok(T, o.T) || !o.N.onlink) throw new NetError('unreachable');
            const a = net.end(T), b = net.end(o.T); a.peer = b; b.peer = a; o.N.onlink(b); return a;
          } };
        net.ids.set(addr, { T, N, token: addr }); return N;
      } }; return T;
  }
  end(T) {
    const net = this; let at = 0, dead = false;
    const L = { T, onmessage: null, onclose: null, peer: null, buffered: () => 0,
      send(d, un) { if (dead) return; net.sent++; net.bytes += d.length ?? d.byteLength; const P = L.peer, lost = net.rnd() < net.loss, go = () => { if (net.ok(T, P.T)) P.take(d); }; if (un) { if (!lost) setTimeout(go, net.lag()); return; } at = Math.max(at, Date.now() + net.lag() + (lost ? net.delay * 2 + 60 : 0)); (L.q ||= []).push(d); setTimeout(() => { const d = L.q.shift(); if (net.ok(T, P.T)) P.take(d); }, at - Date.now()); },
      take(d) { if (!dead && L.onmessage) L.onmessage(d); },
      close() { if (dead) return; dead = true; T.links.delete(L); const P = L.peer, tell = !T.down; setTimeout(() => { if (tell && P && !P.T.down && !net.cuts.has(net.key(T, P.T))) P.gone(); }, Math.max(net.lag(), at - Date.now() + 1)); },
      gone() { if (dead) return; dead = true; T.links.delete(L); L.onclose && L.onclose(); } };
    T.links.add(L); return L;
  }
}
/** 完全不連網的單機模式：createSession({ transport: offlineTransport(), bots: 5 }) */
export const offlineTransport = () => new FakeNet().transport();

/* ================= 播放時間軸 ================= */
/** 晚一點點播放，把網路的忽快忽慢吃掉。at(現在) 回傳 {a,b,k,t}：從 a 往 b 走 k；b 是 null 代表只有一筆 */
export class Timeline {
  constructor({ delay = 110, min = 70, max = 300, gap = NET.snap } = {}) { Object.assign(this, { l: [], off: null, gap, delay, min, max, late: 0, play: -1e15 }); }
  push(s, recv) {
    const o = recv - s.t, L0 = this.last;
    // 房主的畫面卡住過（例如換關時建教室）：遊戲時間會落後現實，新的快照永遠比播放位置舊。連續 5 份都這樣就重新對時，不然畫面會停在原地
    if (this.off != null && s.t < this.play && (!L0 || s.t > L0.t || s.t > (this.nt || 0))) { this.nt = s.t; if ((this.old = (this.old || 0) + 1) >= 5) { this.l = []; this.off = null; this.late = 0; this.play = -1e15; this.old = 0; } } else if (s.t >= this.play) this.old = 0;
    if (this.off == null) this.off = o; else this.off += o < this.off ? (o - this.off) * .5 : Math.min(.4, (o - this.off) * .01); const e = o - this.off; this.late = Math.max(e, this.late * .985); this.delay += (Math.max(this.min, Math.min(this.max, this.gap * 1.4 + this.late * 1.1)) - this.delay) * .08; let i = this.l.length; while (i && this.l[i - 1].t > s.t) i--; if ((i && this.l[i - 1].t === s.t) || s.t < this.play - 1000) return; this.l.splice(i, 0, s); if (this.l.length > 40) this.l.shift();
  }
  get last() { return this.l[this.l.length - 1] || null; }
  at(t) { if (!this.l.length) return null; this.play = Math.max(this.play, t - this.off - this.delay); const p = this.play, L = this.l; while (L.length > 2 && L[1].t <= p) L.shift(); if (L.length < 2 || p <= L[0].t) return { a: L[0], b: null, k: 0, t: p }; return { a: L[0], b: L[1], k: (Math.min(p, L[1].t + 80) - L[0].t) / (L[1].t - L[0].t), t: p }; }
}
