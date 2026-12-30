// 單人回歸：同一組固定亂數、同一套按鍵，比對兩個版本每 0.1 秒的老師與玩家狀態。
// 用法：PW=<有 playwright-core 的資料夾> node tests/solo_regress.mjs <舊版資料夾> [秒數] [第幾位到第幾位，例如 0-9]
import { createServer } from 'http'; import { readFile } from 'fs/promises'; import path from 'path'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), old = path.resolve(process.argv[2]), sec = +(process.argv[3] || 40), [a, b] = (process.argv[4] || '0-9').split('-').map(Number);
const { chromium } = createRequire(path.join(process.env.PW || root, 'x.js'))('playwright-core'), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/json' };
const serve = dir => new Promise(ok => { const s = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? 'index.html' : u.slice(1); for (const d of [dir, root]) try { const f = await readFile(path.join(d, p)); r.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); return r.end(f); } catch { } r.writeHead(404); r.end(); }).listen(0, '127.0.0.1', () => ok(s)); });
// MOVES=1：每 7 秒用測試指令強制出下一招，把每位老師的每一招都比對過
const MV = process.env.MOVES ? ['stamp vote protest stamp3', 'word spell listen past', 'rock quake plate boulder cosmos', 'tube acid mix states', 'army pit fire bury', 'rift monsoon world rock', 'pyth root curve', 'react equal pend giant', 'ink poem fall seven', 'standup blink taunt busy desks clean hush mood'].map(x => x.split(' ')) : null;
const SEED = `window.__hold=1;window.__s=1;Math.random=()=>{let s=window.__s=(window.__s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}`;
const run = async dir => {
  const s = await serve(dir), br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), out = {}, errs = [];
  for (let i = a; i <= b; i++) {
    const c = await br.newContext({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => errs.push(i + ' ' + e.message)); p.on('console', m => m.type() === 'error' && !/404|Failed to load/.test(m.text()) && errs.push(i + ' ' + m.text()));
    await p.addInitScript(SEED); await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.waitForFunction(() => window.__moyu && !document.getElementById('ld'), null, { timeout: 60000 });
    out[i] = await p.evaluate(([i, sec, mv]) => {
      window.__hold = 1; const m = window.__moyu, L = [], key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true })); m.start(false, i, 0, 1); m.startFight(); window.__s = 777 + i;
      for (let n = 0; n < sec * 60; n++) { const u = n % 240; if (u === 10) key('KeyW', 1); if (u === 90) key('KeyW', 0); if (u > 90 && u < 170 && n % 14 === 0) { key('Space', 1); key('Space', 0); } if (u === 175) key('KeyK', 1); if (u === 215) key('KeyK', 0); if (u === 220) { key('ShiftLeft', 1); key('ShiftLeft', 0); } if (u === 230) { key('KeyE', 1); key('KeyE', 0); } if (mv) { m.setPhp(150); if (n % 420 === 0) { const l = mv[i]; m.B.q = []; m.B.path = null; m.B.st = 'rec'; m.B.hp = Math.max(m.B.hp, 900); m.castSp(l[(n / 420) % l.length]); } } m.update(1 / 60); if (n % (window.__every||6) === 0) L.push([m.B.st, m.B.cs || '', m.B.t.toFixed(3), m.B.hp.toFixed(2), m.B.post.toFixed(2), m.P.x.toFixed(3), m.P.z.toFixed(3), m.TS.x.toFixed(3), m.TS.z.toFixed(3), window.__s].join()); }
      return L;
    }, [i, sec, MV]); await c.close();
  }
  await br.close(); s.close(); return { out, errs };
};
const A = await run(old), B = await run(process.env.B || root); let bad = 0;
for (let i = a; i <= b; i++) { const x = A.out[i], y = B.out[i], k = x.findIndex((v, j) => v !== y[j]), cs = [...new Set(y.map(l => l.split(',')[1]).filter(Boolean))]; if (k >= 0) { bad++; console.log('✗', i, '第', k / 10, '秒開始不同\n  舊', x[k - 1], '\n  舊', x[k], '\n  新', y[k]); } else console.log('✓', i, x.length, '筆相同；出過', cs.join(' '), '；結束血量', y.at(-1).split(',')[3]); }
console.log('舊版錯誤', A.errs.length, '新版錯誤', B.errs.length, B.errs.slice(0, 5)); process.exit(bad || B.errs.length ? 1 : 0);
