// 多人大廳的 HTML 和 CSS。全部放在 .mp 底下，類別名稱都用 mp- 開頭，不會影響遊戲原本的畫面。
// 排版重點：上方按鈕列、提示列、可捲動的內容、下方按鈕列是同一個直欄由上往下排，誰都不會蓋到誰。
const S = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = { on: S('<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>'), off: S('<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>'), full: S('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), exit: S('<path d="M10 4H5v16h5M14 8l5 4-5 4M19 12H9"/>') };
const step = (id, what) => `<div class="mp-step"><button type="button" id="mp-${id}-" aria-label="減少${what}">−</button><b id="mp-${id}"></b><button type="button" id="mp-${id}+" aria-label="增加${what}">＋</button></div>`;
const veil = (id, title, body) => `<div class="mp-veil" id="mp-${id}" role="dialog" aria-modal="true" aria-labelledby="mp-${id}-t" hidden><section class="mp-card"><h2 id="mp-${id}-t">${title}</h2>${body}</section></div>`;
const row = (...b) => `<div class="mp-row">${b.map(([id, t, c = '']) => `<button type="button" id="mp-${id}" class="${c}">${t}</button>`).join('')}</div>`;

export const HTML = `
<nav class="mp-bar" id="mp-bar"><button type="button" id="mp-full" aria-label="全螢幕" hidden>${ICON.full}</button><button type="button" id="mp-mute" aria-label="靜音">${ICON.on}</button><button type="button" id="mp-exit" aria-label="離開">${ICON.exit}</button></nav>
<p class="mp-toast" id="mp-toast" role="status" hidden></p>
<div class="mp-scroll" id="mp-scroll">
<main id="mp-home" class="mp-home">
  <header><img id="mp-badge" width="192" height="192" alt=""><h1>上課摸魚<span>多人模式</span></h1></header>
  <form class="mp-card" id="mp-form" autocomplete="off">
    <label for="mp-name">你的名字</label><input id="mp-name" maxlength="16" placeholder="可不填，會自動取名" enterkeyhint="done" spellcheck="false">
    <div id="mp-new"><button type="button" id="mp-match" class="mp-go"><b>自由配對</b><span>和不認識的同學一起打老師</span></button>
      ${row(['host', '開房間'], ['solo', '電腦模式', 'mp-alt'])}
      <p class="mp-or"><span>或輸入房號加入</span></p>
      <div class="mp-row mp-code"><input id="mp-code" inputmode="numeric" autocomplete="off" placeholder="6 位數房號" aria-label="6 位數房號"><button type="button" id="mp-join">加入</button></div></div>
    <div id="mp-link" hidden><p class="mp-to">要加入的房間<b id="mp-lcode"></b></p><button type="submit" class="mp-go"><b>加入房間</b></button><button type="button" id="mp-other" class="mp-text">開房間或輸入別的房號</button></div>
    <p id="mp-err" class="mp-err" role="alert" hidden></p>
  </form>
</main>
<main id="mp-lobby" class="mp-two" hidden>
  <section class="mp-card"><div id="mp-share"><canvas id="mp-qr" width="10" height="10" role="img" aria-label="加入房間的 QR Code"></canvas><div><span>房號</span><b id="mp-rcode"></b><button type="button" id="mp-copy" class="mp-text">複製連結</button></div></div>
    <h3>選學生</h3><div id="mp-roles" class="mp-roles"></div><p id="mp-desc" class="mp-hint"></p></section>
  <section class="mp-card"><h2>玩家 <b id="mp-count"></b></h2><ul id="mp-list" class="mp-list"></ul>
    <div id="mp-nums" class="mp-nums"><div id="mp-capbox"><h3>人數上限</h3>${step('cap', '人數上限')}</div><div><h3>NPC 同學</h3>${step('npc', ' NPC 同學')}</div></div><p id="mp-dev" class="mp-hint"></p>
    <h3>要打哪一組老師</h3><div id="mp-groups" class="mp-seg"></div><h3>從哪一位開始</h3><div id="mp-from" class="mp-from"></div><p id="mp-plan" class="mp-hint"></p></section>
</main>
<main id="mp-wait" class="mp-two" hidden>
  <section class="mp-card"><h2>自由配對</h2><p id="mp-wnum" class="mp-big" role="status"></p><p id="mp-wstat" class="mp-hint"></p><ul id="mp-wlist" class="mp-list"></ul><div id="mp-slow" hidden><p id="mp-why" class="mp-hint"></p>${row(['wsolo', '電腦模式', 'mp-alt'], ['whost', '開房間'])}</div></section>
  <section class="mp-card"><h3>選學生</h3><div id="mp-wroles" class="mp-roles"></div><p id="mp-wdesc" class="mp-hint"></p><button type="button" id="mp-safe" class="mp-text">安全說明</button></section>
</main>
<main id="mp-result" class="mp-one" hidden><section class="mp-card"><h2 id="mp-rtitle"></h2><p id="mp-rsub" class="mp-hint"></p><table><thead><tr><th>名字</th><th>傷害</th><th>救人</th><th>倒下</th></tr></thead><tbody id="mp-rows"></tbody></table><p id="mp-rwait" class="mp-hint"></p></section></main>
</div>
<footer class="mp-foot" id="mp-foot"><button type="button" id="mp-leave" class="mp-dim">離開</button><button type="button" id="mp-guide" class="mp-dim">玩法</button><button type="button" id="mp-back" class="mp-dim">回等待室</button><button type="button" id="mp-start" class="mp-main">開始遊戲</button></footer>
${veil('help', '多人模式玩法', `<ul><li>全隊一起打老師。選理組或文組，一位一位打完整組就過關。</li><li>體力歸零會倒下。隊友靠近你 3 秒就能把你救起來。</li><li>打倒一位老師，倒下的人都會站起來，體力補滿。</li><li>全部的人都倒下就輸了，可以從同一位老師再來。</li></ul>${row(['hok', '知道了', 'mp-main'])}`)}
${veil('lag', '可能會卡頓', `<p id="mp-lagt"></p>${row(['lno', '取消', 'mp-dim'], ['lyes', '還是要調高', 'mp-main'])}`)}
${veil('ask', '要離開嗎？', `<p id="mp-askt"></p>${row(['ano', '留下來', 'mp-main'], ['ayes', '離開', 'mp-dim'])}`)}
${veil('safety', '自由配對前先看一下', `<ul><li>你會和<b>不認識的人</b>一起玩。</li><li>別人看不到你取的名字，只會看到「玩家1」這種代號。</li><li>大家的裝置會直接互連，懂技術的人可能看得到你的<b>網路位址</b>（IP）。</li><li>不放心的話，改用「開房間」只和朋友玩。</li></ul>${row(['sno', '取消', 'mp-dim'], ['syes', '同意並配對', 'mp-main'])}`)}
${veil('busy', '連線中', `<p id="mp-bsub"></p>${row(['bno', '取消', 'mp-dim'])}`)}
${veil('mig', '房主離開，正在選新的房主', `<p id="mp-mleft" class="mp-big"></p><p id="mp-mtext"></p>${row(['mleave', '離開', 'mp-dim'])}`)}`;

export const CSS = `
.mp{--wood:#b9793f;--w2:#8d5b34;--cream:#fff8e6;--ink:#17352b;--green:#1f5a45;--fish:#ff7a3c;--sun:#ffd34d;position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;box-sizing:border-box;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);background:var(--green);color:var(--ink);font:17px/1.45 var(--f,Huninn,"PingFang TC","Microsoft JhengHei",sans-serif);-webkit-text-size-adjust:100%}
.mp *{box-sizing:border-box;min-width:0}.mp [hidden]{display:none!important}.mp h1,.mp h2,.mp h3,.mp p,.mp ul{margin:0;font-weight:400}.mp ul{padding:0;list-style:none}.mp b{font-weight:400}
.mp button{font:inherit;line-height:1.2;color:var(--cream);background:var(--w2);border:0;border-radius:12px;min-height:46px;padding:8px 12px;cursor:pointer;touch-action:manipulation;overflow-wrap:anywhere}.mp button:active{filter:brightness(.88)}.mp button:disabled{opacity:.42;cursor:default}.mp button:focus-visible,.mp input:focus-visible{outline:3px solid var(--sun);outline-offset:2px}
.mp-bar{flex:none;display:flex;justify-content:flex-end;gap:8px;padding:8px 10px 6px}.mp .mp-bar button{width:44px;height:44px;min-height:0;padding:9px;border:3px solid var(--wood);background:var(--green)}.mp-bar svg{display:block;width:100%;height:100%}
.mp-toast{flex:none;align-self:center;max-width:calc(100% - 20px);padding:6px 16px;margin:0 10px 6px!important;border-radius:14px;background:var(--sun);text-align:center;overflow-wrap:anywhere}
.mp-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:2px 12px 14px;display:flex}.mp-scroll>main{margin:auto;width:100%}
.mp-card{background:var(--cream);border:4px solid var(--wood);border-radius:18px;padding:14px;width:100%}.mp-card h2{font-size:22px;line-height:1.3;overflow-wrap:anywhere}.mp-card h3{font-size:16px;color:var(--w2);margin:12px 0 6px}.mp-hint{font-size:15px;color:#4d5f55;margin-top:6px!important;overflow-wrap:anywhere}
.mp-home{max-width:430px;display:grid;gap:12px;justify-items:center}.mp-home header{display:grid;justify-items:center;gap:4px}.mp-home img{width:clamp(84px,19vh,150px);height:auto;border-radius:24%;border:4px solid var(--wood)}.mp h1{font-size:34px;line-height:1.2;color:var(--cream);text-align:center}.mp h1 span{display:block;font-size:20px;color:var(--sun)}
.mp label{display:block;margin-bottom:4px}.mp input{font:inherit;font-size:18px;width:100%;height:48px;padding:0 12px;border:3px solid var(--wood);border-radius:12px;background:#fff;color:var(--ink);-webkit-user-select:text;user-select:text}.mp input::placeholder{color:#6d7a72;opacity:1}
.mp .mp-go{width:100%;margin-top:12px;min-height:64px;background:#c9481a;border-radius:16px}.mp-go b{display:block;font-weight:400;font-size:25px}.mp-go span{font-size:15px}.mp-row{display:flex;gap:10px;margin-top:10px}.mp-row>*{flex:1}.mp .mp-row button{min-height:52px;font-size:19px}.mp .mp-alt{background:#0b6f8a}.mp .mp-main{background:#c9481a}.mp .mp-dim{background:#4d5f55}.mp .mp-code button{flex:none;width:84px;font-size:18px}.mp-code input{letter-spacing:.06em}
.mp-or{display:flex;align-items:center;gap:8px;margin-top:12px!important;font-size:15px;color:#4d5f55}.mp-or:before,.mp-or:after{content:"";flex:1;height:2px;background:#d9c7a6}.mp-to{margin-top:12px!important;text-align:center}.mp-to b{display:block;font-weight:400;font-size:40px;letter-spacing:.1em;line-height:1.2}
.mp .mp-text{background:none;color:#0b5f78;text-decoration:underline;text-underline-offset:3px;min-height:44px;width:100%}.mp-err{margin-top:10px!important;padding:8px 10px;border-radius:10px;background:#ffe0d6;color:#8f1d12}
.mp-two{max-width:940px;display:grid;gap:12px;align-items:start}.mp-one{max-width:560px}
#mp-share{display:flex;gap:12px;align-items:center}#mp-qr{width:132px;height:132px;flex:none;border-radius:8px;image-rendering:pixelated}#mp-share>div{flex:1;text-align:center}#mp-rcode{display:block;font-weight:400;font-size:clamp(27px,8.4vw,38px);line-height:1.2;letter-spacing:.04em}
.mp-roles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.mp .mp-roles button{display:grid;justify-items:center;gap:2px;padding:7px 4px;background:#efe0c0;color:var(--ink);border:3px solid transparent}.mp .mp-roles .on{border-color:#c9481a;background:#ffe2b8}.mp-roles i{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-style:normal;color:#fff;background-size:cover;background-position:center}.mp-roles span{font-size:14px;color:#4d5f55}.mp .mp-roles button:disabled{opacity:.6}
.mp-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(228px,1fr));gap:6px;margin-top:8px!important}.mp-list li{display:flex;align-items:center;gap:8px;min-height:50px;padding:4px 6px 4px 10px;border-radius:12px;background:#efe0c0}.mp-list .me{background:#ffe2b8;box-shadow:inset 0 0 0 2px #c9481a}.mp-list .off{opacity:.55}.mp-list .none{background:none;border:2px dashed #cdb58c;color:#5f6d64;justify-content:center}.mp-list div{flex:1}.mp-list b{display:block;font-weight:400;line-height:1.25;overflow-wrap:anywhere}.mp-list small{display:block;font-size:14px;line-height:1.25;color:#4d5f55}.mp-list em{flex:none;font-style:normal;font-size:14px;line-height:1;padding:5px 7px;border-radius:8px;background:var(--w2);color:var(--cream)}.mp-list em.n{background:#0b6f8a}.mp .mp-list button{flex:none;width:44px;min-height:42px;padding:0;background:#a5352a}
.mp-nums{display:flex;flex-wrap:wrap;gap:0 18px}.mp-step{display:flex;align-items:center;gap:6px}.mp .mp-step button{width:48px;padding:0;font-size:24px}.mp-step b{width:40px;text-align:center;font-weight:400;font-size:24px}
.mp-seg,.mp-from{display:flex;flex-wrap:wrap;gap:8px}.mp-seg button{flex:1 1 120px}.mp-from button{flex:1 1 66px}.mp .mp-seg button,.mp .mp-from button{background:#efe0c0;color:var(--ink);border:3px solid transparent}.mp .mp-seg .on,.mp .mp-from .on{border-color:#c9481a;background:#ffe2b8}.mp .mp-from .skip{text-decoration:line-through;color:#6a6a5c}.mp-seg small{display:block;font-size:14px;color:#4d5f55}.mp .mp-seg button:disabled,.mp .mp-from button:disabled{opacity:1}
.mp-foot{flex:none;display:flex;gap:8px;justify-content:center;padding:8px 10px;background:#17463a;border-top:3px solid var(--wood)}.mp .mp-foot button{flex:1 1 0;max-width:220px;min-height:52px;padding:6px 4px;font-size:clamp(16px,5.2vw,18px)}.mp .mp-foot .mp-main{flex-grow:1.4}.mp .mp-foot button:disabled{opacity:1;background:#3b5a4e;color:#cfdcd3}
.mp-big{font-size:34px;line-height:1.25}.mp table{width:100%;border-collapse:collapse;margin-top:8px;table-layout:fixed}.mp th{font-weight:400;font-size:15px;color:#4d5f55;text-align:right}.mp td{padding:7px 0;border-top:2px solid #e4d3ae;text-align:right;overflow-wrap:anywhere}.mp th,.mp td+td{white-space:nowrap}.mp th:first-child,.mp td:first-child{text-align:left;width:40%}.mp th:nth-child(2){width:26%}.mp-card>h3:first-child,.mp-card>[hidden]+h3{margin-top:0}.mp tr.me td{color:#a8370d}
.mp-veil{position:absolute;inset:0;z-index:2;display:flex;overflow:auto;padding:calc(12px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom));background:#0c2a20;touch-action:pan-y}.mp-veil>section{margin:auto;max-width:460px}.mp-veil li{padding-left:20px;position:relative;margin-top:8px}.mp-veil li:before{content:"";position:absolute;left:4px;top:.6em;width:8px;height:8px;border-radius:50%;background:var(--fish)}.mp-veil b{font-weight:400;color:#a8370d}.mp-veil p{margin-top:8px!important}
.mp[data-at=play]{background:none;pointer-events:none}.mp[data-at=play] .mp-bar,.mp[data-at=play] .mp-veil{pointer-events:auto}.mp[data-at=play] .mp-bar{align-self:flex-end}.mp[data-at=play] .mp-scroll{visibility:hidden}.mp[data-at=play] .mp-veil{background:#0c2a20e6}
@media(min-width:720px){.mp-two{grid-template-columns:minmax(300px,1fr) 1.35fr}#mp-rcode{font-size:34px}}
@media(max-height:640px) and (max-width:519px){.mp-home header{grid-auto-flow:column;align-items:center;gap:14px}.mp-home img{width:72px}.mp h1{font-size:29px;text-align:left}.mp h1 span{font-size:18px}.mp-home{gap:8px}.mp .mp-go{min-height:58px}}
@media(max-height:480px) and (min-width:520px){.mp-home header{position:sticky;top:0;align-self:start}.mp-home{max-width:760px;grid-template-columns:minmax(150px,.62fr) 1fr;align-items:center}.mp-home img{width:96px}.mp h1{font-size:28px}.mp-bar{padding:6px 10px 4px}.mp .mp-bar button{width:40px;height:40px;padding:8px}.mp .mp-foot button{min-height:46px}.mp-foot{padding:6px 10px}}
`;
