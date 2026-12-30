// 離線產生 QR Code（ISO/IEC 18004，位元組模式、容錯 M、版本 1～10，最多 213 個位元組）。不連外部服務。取自 Ice cream game（同作者）。
// 用法：drawQR(canvas, s.link)
/* 容錯 M：[每塊的容錯碼數, 第一組塊數, 第一組每塊資料數, 第二組塊數（每塊多 1）] */
const EC = [, [10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0], [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1]];
/* 對齊圖案的中心座標 */
const AL = [, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
/** 里德-所羅門容錯碼 */
function rs(data, n) { let g = [1]; for (let i = 0; i < n; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, EXP[i]); }); g = h; } const r = new Array(n).fill(0); for (const d of data) { const f = d ^ r.shift(); r.push(0); for (let j = 0; j < n; j++) r[j] ^= mul(g[j + 1], f); } return r; }
const bch = (v, poly, n) => { let r = v << n; for (let i = 31 - Math.clz32(r); i >= n; i = 31 - Math.clz32(r)) r ^= poly << (i - n); return v << n | r; };
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

/** 回傳二維陣列，1＝黑、0＝白（不含外圍白邊） */
export function makeQR(text) {
  const src = [...new TextEncoder().encode(text)]; let v = 1; const cap = v => EC[v][1] * EC[v][2] + EC[v][3] * (EC[v][2] + 1); while (v <= 10 && src.length + (v > 9 ? 3 : 2) > cap(v)) v++; if (v > 10) throw new Error('內容太長，放不進 QR Code');
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); }; put(4, 4); put(src.length, v > 9 ? 16 : 8); for (const b of src) put(b, 8); const C = cap(v) * 8; put(0, Math.min(4, C - bits.length)); while (bits.length % 8) bits.push(0); for (let p = 0xec; bits.length < C; p ^= 0xec ^ 0x11) put(p, 8);
  const all = []; for (let i = 0; i < C; i += 8) all.push(parseInt(bits.slice(i, i + 8).join(''), 2)); const [ne, b1, d1, b2] = EC[v], blk = []; for (let i = 0, o = 0; i < b1 + b2; i++) { const n = d1 + (i >= b1 ? 1 : 0), d = all.slice(o, o + n); o += n; blk.push([d, rs(d, ne)]); }
  const out = []; for (let i = 0; i <= d1; i++) for (const [d] of blk) if (i < d.length) out.push(d[i]); for (let i = 0; i < ne; i++) for (const [, e] of blk) out.push(e[i]);
  const N = 17 + 4 * v, m = Array.from({ length: N }, () => new Array(N).fill(null)), fn = Array.from({ length: N }, () => new Array(N).fill(false)), set = (x, y, b) => { if (x < 0 || y < 0 || x >= N || y >= N) return; m[y][x] = b ? 1 : 0; fn[y][x] = true; };
  for (let i = 0; i < N; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); } for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const A = AL[v], L = A.length; A.forEach((x, i) => A.forEach((y, j) => { if ((!i && !j) || (!i && j === L - 1) || (i === L - 1 && !j)) return; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) set(x + a, y + b, Math.max(Math.abs(a), Math.abs(b)) !== 1); }));
  if (v > 6) { const f = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = f >> i & 1, p = N - 11 + i % 3, q = Math.floor(i / 3); set(p, q, b); set(q, p, b); } }
  const format = k => { const f = bch(k, 0x537, 10) ^ 0x5412, b = i => f >> i & 1; for (let i = 0; i < 6; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(N - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, b(i)); set(8, N - 8, 1); }; format(0); // 容錯 M 的代碼是 00
  let i = 0; for (let x = N - 1; x > 0; x -= 2) { if (x === 6) x--; const up = (x + 1 & 2) === 0; for (let k = 0; k < N; k++) for (let j = 0; j < 2; j++) { const X = x - j, Y = up ? N - 1 - k : k; if (!fn[Y][X]) { m[Y][X] = i < out.length * 8 ? out[i >> 3] >> 7 - (i & 7) & 1 : 0; i++; } } }
  const flip = k => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fn[y][x] && !MASK[k](x, y)) m[y][x] ^= 1; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const p = penalty(m, N); if (p < low) { low = p; best = k; } flip(k); } flip(best); format(best); return m;
}
/** 遮罩評分：越低越好掃 */
function penalty(m, N) {
  let p = 0, dark = 0; const line = g => { let run = 0, c = -1, h = 0; for (let i = 0; i < N; i++) { const b = g(i); if (b === c) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { c = b; run = 1; } h = (h << 1 | b) & 0x7ff; if (i >= 10 && (h === 0x5d0 || h === 0x05d)) p += 40; } };
  for (let i = 0; i < N; i++) { line(j => m[i][j]); line(j => m[j][i]); for (let j = 0; j < N; j++) { dark += m[i][j]; if (i && j && m[i][j] === m[i - 1][j] && m[i][j] === m[i][j - 1] && m[i][j] === m[i - 1][j - 1]) p += 3; } } return p + Math.floor(Math.abs(dark * 20 - N * N * 10) / (N * N)) * 10;
}
/** 畫到 canvas；size 是希望的像素寬，會取整數格避免模糊。四周留 4 格白邊（規格要求，深色背景也掃得到） */
export function drawQR(canvas, text, { size = 480, dark = '#17352b', light = '#ffffff' } = {}) { const m = makeQR(text), N = m.length + 8, s = Math.max(2, Math.floor(size / N)), g = canvas.getContext('2d'); canvas.width = canvas.height = N * s; g.fillStyle = light; g.fillRect(0, 0, N * s, N * s); g.fillStyle = dark; m.forEach((r, y) => r.forEach((b, x) => { if (b) g.fillRect((x + 4) * s, (y + 4) * s, s, s); })); return canvas; }
