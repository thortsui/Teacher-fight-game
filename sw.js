// 離線下載版：第一次開啟後把整個遊戲存進手機，之後直接用存好的，不等網路。
// 清單和雜湊由 build/build.mjs 填入；要多存檔案，改 build.mjs 的 PACK 就好，不用動這裡。
// 一個版本一個快取，整套下載並核對完才會換過去，所以新舊檔案不會混用。
const PRE='teacher-fight-offline-',VER='bb5de0a9',NAME=PRE+VER;
// u 要抓的網址；h 內容雜湊；m 內容裡一定要有的字（首頁用）；都沒有代表部署時可能被改寫，只確認抓得到
const LIST=[{"u":"./","s":37961,"m":"bb5de0a9"},{"u":"audio/boss1.mp3","s":428661,"h":"e1fd9d1776ac59bf"},{"u":"audio/boss2.mp3","s":373438,"h":"8e579601674bb09c"},{"u":"audio/voice/che.mp3","s":148917,"h":"b9402d13dcc54614"},{"u":"audio/voice/che2.mp3","s":29469,"h":"991dd161096d4d5a"},{"u":"audio/voice/chi.mp3","s":182181,"h":"b16f2ad621e1f9c8"},{"u":"audio/voice/chi2.mp3","s":204525,"h":"4f881456f5876a0b"},{"u":"audio/voice/civ.mp3","s":136317,"h":"95d4e7c0fa21a208"},{"u":"audio/voice/civ2.mp3","s":11997,"h":"219661c4b4ba803a"},{"u":"audio/voice/ear.mp3","s":135981,"h":"d507d46f0f0037f8"},{"u":"audio/voice/ear2.mp3","s":36357,"h":"e28243dae375bacc"},{"u":"audio/voice/eng.mp3","s":108429,"h":"f9be4cf9d8293395"},{"u":"audio/voice/eng2.mp3","s":26445,"h":"b7a5e710661b7aa3"},{"u":"audio/voice/geo.mp3","s":131277,"h":"454d743bb5d3ba9c"},{"u":"audio/voice/geo2.mp3","s":25269,"h":"299f49437513c4b3"},{"u":"audio/voice/his.mp3","s":143877,"h":"8411bef7ed1546c5"},{"u":"audio/voice/his2.mp3","s":14349,"h":"6f4415013acd8f74"},{"u":"audio/voice/mat.mp3","s":119685,"h":"702732cac608bb27"},{"u":"audio/voice/mat2.mp3","s":29973,"h":"cd1d597ec44a312b"},{"u":"audio/voice/phy.mp3","s":186549,"h":"dbdce01a70a0b4d7"},{"u":"audio/voice/phy2.mp3","s":51645,"h":"37b5b669119602da"},{"u":"audio/voice/tut.mp3","s":158493,"h":"3114384ae2da3b1e"},{"u":"audio/voice/tut2.mp3","s":114645,"h":"bfc2937dfbd12310"},{"u":"fonts/huninn.woff2?v=5c27b189","s":212156,"h":"5c27b189654c4f16"},{"u":"game.js?v=da316dda","s":1392708,"h":"da316ddaa4fbff84"},{"u":"icons/apple-touch-icon.png","s":45479,"h":"39c8e508ac53f33e"},{"u":"icons/favicon-32.png","s":2633,"h":"bfcd7ec9e72314b9"},{"u":"icons/icon-192.png","s":50481,"h":"b8ab0ad0b6b90984"},{"u":"icons/icon-512.png","s":240465,"h":"efa5a5d500e90086"},{"u":"icons/maskable-512.png","s":214414,"h":"36ac52cb8c5caeb6"},{"u":"manifest.webmanifest","s":677},{"u":"vendor/peerjs-LICENSE.txt","s":1108,"h":"9407807dba7f47a7"},{"u":"vendor/peerjs.min.js","s":86948,"h":"7604d8c31bec4f13"}];
const ROOT=new URL('./',self.location).href,abs=u=>new URL(u,ROOT).href,bare=u=>abs(u).split(/[?#]/)[0],ITEM=new Map(LIST.map(f=>[bare(f.u),f]));
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);
const mine=async()=>(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>c.url.startsWith(ROOT));
const tell=async m=>{for(const c of await mine())c.postMessage({moyu:1,ver:VER,...m})};
const full=async()=>(await(await caches.open(NAME)).keys()).length>=LIST.length;

async function one(c,f,old){
 const key=bare(f.u);if(await c.match(key))return;
 // 沒變過的檔案直接從手機裡的舊版複製，不用重抓
 if(f.h)for(const o of old){const r=await o.match(key);if(r&&r.headers.get('x-h')===f.h){await c.put(key,r);return}}
 const r=await fetch(abs(f.u),{cache:'no-cache',credentials:'same-origin'});if(!r.ok)throw Error(r.status+' '+f.u);
 const b=await r.arrayBuffer();
 if(f.h&&await hex(b)!==f.h||f.m&&!new TextDecoder().decode(b).includes(f.m))throw Error('內容和這一版不同 '+f.u);
 await c.put(key,new Response(b,{headers:{'content-type':r.headers.get('content-type')||'application/octet-stream','content-length':b.byteLength,'x-h':f.h||''}}));
}
// 失敗時留著已經抓好的，下次接著抓
let job=null;
const fill=()=>job||(job=(async()=>{
 const c=await caches.open(NAME),old=await Promise.all((await caches.keys()).filter(k=>k.startsWith(PRE)&&k!==NAME).map(k=>caches.open(k))),q=[...LIST];let n=0,sum=0,err=null;const all=LIST.reduce((a,f)=>a+f.s,0);
 await Promise.all([0,1,2,3].map(async()=>{while(q.length&&!err){const f=q.shift();try{await one(c,f,old);n++;sum+=f.s;await tell({st:'dl',p:Math.min(99,Math.floor(sum/all*100))})}catch(e){err=err||e}}}));
 if(err){await tell({st:'err'});throw err}
 await tell({st:'ok'});
})().finally(()=>{job=null}));

self.addEventListener('install',e=>e.waitUntil(fill()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PRE)&&k!==NAME)await caches.delete(k)})()));
self.addEventListener('message',e=>{const d=e.data||{};
 // 網頁剛打開、還沒載入遊戲時會問能不能換新版；別的分頁還在玩舊版就先不換
 if(d.ask==='swap')e.waitUntil((async()=>{if((await mine()).length>1)e.source.postMessage({moyu:1,st:'stay'});else await self.skipWaiting()})());
 if(d.ask==='state')e.waitUntil((async()=>{if(await full())e.source.postMessage({moyu:1,st:'ok'});else await fill().catch(()=>{})})());
});

// <audio> 會要求一小段一小段的內容，存好的檔案要自己切給它
async function part(r,range){
 const m=/^bytes=(\d*)-(\d*)$/.exec(range),b=await r.arrayBuffer(),n=b.byteLength;if(!m||m[1]===''&&m[2]==='')return new Response(b,{headers:r.headers});
 let a=m[1]===''?Math.max(0,n-m[2]):+m[1],z=m[1]===''||m[2]===''?n-1:Math.min(+m[2],n-1);
 if(a>=n||a>z)return new Response(null,{status:416,headers:{'content-range':'bytes */'+n}});
 return new Response(b.slice(a,z+1),{status:206,headers:{'content-type':r.headers.get('content-type'),'content-length':z-a+1,'content-range':`bytes ${a}-${z}/${n}`,'accept-ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET')return;
 const u=new URL(q.url),nav=q.mode==='navigate';let key=u.origin+u.pathname;if(nav&&key===ROOT+'index.html')key=ROOT;
 const f=ITEM.get(key);if(!f)return;
 // 網址上的版本和這一版不同，代表那個網頁不是從這裡拿的，交給網路
 const v=u.searchParams.get('v'),w=new URL(abs(f.u)).searchParams.get('v');if(!nav&&v&&w&&v!==w)return;
 e.respondWith((async()=>{
  const c=await caches.open(NAME);
  // 手機空間不夠時可能被清掉一部分：不完整就整個改用網路，並在背景補齊
  if(nav&&!await full()){e.waitUntil(fill().catch(()=>{}));try{return await fetch(q)}catch(_){}}
  const r=await c.match(key);if(!r)return fetch(q);
  const g=q.headers.get('range');return g?part(r,g):r;
 })());
});
