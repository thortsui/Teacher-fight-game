// 冒煙測試：電腦模式一位、真連線兩人打公民，看會不會出錯、兩邊老師和傷害一不一致
import * as G from './game_lib.mjs'; const out = process.argv[2] || '.'; const w = await G.serve(), br = await G.launch(), log = (...a) => console.log(...a);
try {
  if (process.argv[3] !== 'net') { const p = await G.open(br, w.url, { tag: 'solo', viewport: { width: 844, height: 390 } }); await G.solo(p); await G.begin([p], 'art', 0); log('電腦模式', JSON.stringify(await G.st(p))); for (let i = 0; i < 5; i++) { await G.sleep(4000); log(JSON.stringify(await G.st(p))); await p.screenshot({ path: `${out}/solo${i}.png` }); } await p.context().close(); }
  const a = await G.open(br, w.url, { tag: 'A', viewport: { width: 844, height: 390 } }), b = await G.open(br, w.url, { tag: 'B', viewport: { width: 844, height: 390 } }); const code = await G.host(a); await G.join(b, code); await G.begin([a, b], 'art', 0);
  for (let i = 0; i < 10; i++) { await G.sleep(3000); for (const p of [a, b]) await p.evaluate(() => { const m = __moyu; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); for (let i = 0; i < 6; i++) setTimeout(() => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); }, i * 350); }); log(i, 'A', JSON.stringify(await G.st(a))); log(i, 'B', JSON.stringify(await G.st(b))); await a.screenshot({ path: `${out}/a${i}.png` }); await b.screenshot({ path: `${out}/b${i}.png` }); }
} catch (e) { log('✗', e.message.split('\n')[0]); }
log('錯誤', G.errs.length, [...new Set(G.errs)].slice(0, 8)); await br.close(); w.close(); process.exit();
