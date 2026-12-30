import * as THREE from 'three';
import * as CN from 'cannon-es';
import {MeshoptSimplifier as MSIMP} from 'meshoptimizer/simplifier';
import {Lobby} from './src/multi/lobby.js';
import {codeFromUrl} from './src/multi/session.js';
import {setTeachers,HIT} from './src/multi/config.js';
import {npcSweep} from './src/multi/npc.js';
import {Device,guess,hardware} from './src/multi/device.js';
{
const $=i=>document.getElementById(i), T=THREE, R0=Math.random, rnd=(a,b)=>a+R()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), PI=Math.PI;
// 多人：MP＝這一局的狀態（單人是 null）。R 平常是亂數，播放共用招式時換成同一顆種子；P 平常是自己，算老師瞄準時換成目標（ME 永遠是自己）
let R=R0,MP=null,CX=null,SW=null;
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));


/* ---------- 可選學生 ----------
   st：攻擊、攻速、防禦、血量。均衡的總和 12；越偏科總和越高（13、14），但一定有兩項特別低。
   攻擊看每秒傷害（DPS）：1＝25、3＝50、4＝55、5＝60、10＝150（只有操雲，換來一擋就破防、體力 1，被打到就倒）。用固定目標連打量出來的，改招式後要重量 */
var ROLE=0;
const ROLES=[
 {id:'sword',name:'吳郭宇',weapon:'單手劍',fish:'tilapia',desc:'攻守均衡，最好上手。',st:[3,3,3,3]},
 {id:'dual',name:'白代瑜',weapon:'雙刀',fish:'ribbon',desc:'出手快、連斬多，完美格擋後接旋轉連斬。防禦和血量都偏低。',st:[4,5,2,2],hp:150},
 {id:'great',name:'齊予',weapon:'重劍',fish:'sail',desc:'又慢又重，按住重打可以蓄力，守得很穩。血量偏低。',st:[5,1,5,2],hp:150},
 {id:'dagger',name:'霏迂',weapon:'小刀',fish:'flying',desc:'動作最快，重打射出飛魚，完美格擋會閃到老師背後。普通防禦很弱，血量也低。',st:[4,7,1,2],hp:150},
 {id:'carp',name:'操雲',weapon:'雙手重劍',fish:'grass',desc:'掄起整條草魚大力甩出去。揮得慢，普通格擋被打中一下就破防，但打得最遠也最痛。體力只有 1，被打到就倒，金圈較晚出現，但晚一點按也算完美格擋。',st:[10,1,0,1],need:3,hp:1,cue:.26,late:.12},
 {id:'shield',name:'匹木予',weapon:'盾劍',fish:'flounder',desc:'把比目魚當盾牌。按住格擋不會被破防，紅光也只扣少量體力；傷害很低、動作不快，擋穩了再打。',st:[1,2,8,3],need:3}];
/* ---------- 魚的種類：w=出現權重 len=長度 pow=擊飛力 ---------- */
const FISH=[
 {id:'tilapia',n:'吳郭魚',c:'#7d8c94',b:'#dfe5e2',h:.2,len:.85,pow:1,pts:10,w:30},
 {id:'saury',n:'秋刀魚',c:'#2f5f8f',b:'#e8eef2',h:.085,len:1.15,pow:1,pts:15,w:26},
 {id:'gold',n:'金魚',c:'#ff7a1f',b:'#ffd08a',h:.25,len:.65,pow:.8,pts:20,w:20},
 {id:'puffer',n:'河豚',c:'#e2b93b',b:'#fff6dc',h:.4,len:.75,pow:1.7,pts:30,w:12},
 {id:'koi',n:'錦鯉',c:'#ffffff',b:'#ffffff',h:.19,len:1.1,pow:1.3,pts:40,w:8},
 {id:'tuna',n:'黑鮪魚',c:'#16365c',b:'#d5dde4',h:.24,len:1.6,pow:2.4,pts:60,w:5},
 {id:'ribbon',n:'白帶魚',c:'#6d90b4',b:'#d6e2ec',h:.078,len:1.15,pow:1,pts:25,w:7,ps:.42,rl:1},
 {id:'sail',n:'旗魚',c:'#1d3f94',b:'#e6eef6',h:.135,len:1.9,pow:2.2,pts:45,w:5,ps:.36,rl:1},
 {id:'flying',n:'飛魚',c:'#2f6fae',b:'#f3f8fa',h:.085,len:.7,pow:.8,pts:25,w:7,ps:.5,rl:1},
 {id:'grass',n:'草魚',c:'#7d8f3e',b:'#f3ecca',h:.185,len:3.7,pow:2.6,pts:50,w:5,ps:.62},
 {id:'flounder',n:'比目魚',c:'#8a6a42',b:'#f4ecdc',h:.27,len:1.8,pow:1.2,pts:40,w:5,ps:.6}];

/* ---------- 音效 ---------- */
let ac,master,sbus,mbus,nbuf,muted=false;
function audio(){ if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=muted?0:.5;const c=ac.createDynamicsCompressor();c.threshold.value=-10;c.ratio.value=5;c.attack.value=.003;c.release.value=.18;master.connect(c);c.connect(ac.destination);
  sbus=ac.createGain();sbus.connect(master);mbus=ac.createGain();mbus.gain.value=.55;mbus.connect(master);nbuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=nbuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1;loadMus()}catch(e){}} ac&&ac.resume&&ac.resume(); }
document.addEventListener('visibilitychange',()=>{if(!ac)return;document.hidden||paused?ac.suspend():ac.resume();for(const e of MUS.el)if(e)document.hidden||paused?e.pause():e.on&&e.play().catch(()=>{})});
const out_=(g,pan)=>{if(pan&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p);p.connect(sbus)}else g.connect(sbus)};
function tone(f,f2,d,v=.3,type='sine',at=0,pan=0){ if(!ac)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);out_(g,pan);o.start(t);o.stop(t+d); }
// 雜訊：f0→f1 掃頻，att 是漸強時間（揮擊聲用）
function nz(d,f0,f1,v=.6,o={}){ if(!ac)return;const t=ac.currentTime+(o.at||0),s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),at=o.att||.002;if(o.att)v*=2.4;s.buffer=nbuf;f.type=o.type||'bandpass';f.Q.value=o.q||.7;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(v,t+at);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(g);out_(g,o.pan||0);s.start(t,R()*(1.9-Math.min(1.8,d)));s.stop(t+d+.02); }
const noise=(d,fq,v=.6)=>nz(d,fq,fq,v);
// 鐘聲：和配樂同樣的鐘，音高都取自升 C 小調，和音樂不打架
const chime=(f,v=.3,d=1.2,at=0,pan=0)=>[[.5,.4,1],[1,1,.9],[1.183,.45,.6],[1.506,.3,.5],[2,.6,.5],[2.66,.22,.3],[4.17,.16,.2]].forEach(([r,a,q])=>tone(f*r,f*r*.999,d*q,v*a,'sine',at,pan));
const pipe=(f,d,v,at=0)=>[[1,1],[2,.6],[3,.3],[4,.35]].forEach(([r,a])=>tone(f*r,f*r,d,v*a,'triangle',at));
/* ---------- Boss 戰配樂（鐘聲＋管風琴，旋律來自哼唱） ---------- */
const MUS={buf:[],el:[],src:null,g:null,want:0,len:[0,16*4*60/130,16*4*60/150]};
// 音檔先抓好放著，要用的時候才解碼；沒抓到就再抓一次
const AF={},grab=u=>AF[u]||(AF[u]=fetch(u).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(e=>{delete AF[u];throw e})),take=u=>grab(u).then(b=>{delete AF[u];return b});
function loadMus(){for(const n of[1,2])take('audio/boss'+n+'.mp3').then(b=>new Promise((y,x)=>ac.decodeAudioData(b,y,x))).then(b=>{MUS.buf[n]=b;if(MUS.want==n&&!MUS.src)bgm(n)}).catch(()=>{try{const e=new Audio('audio/boss'+n+'.mp3');e.loop=true;e.volume=.25;MUS.el[n]=e;if(MUS.want==n)bgm(n)}catch(_){}})}
function bgm(n,fade=.4){MUS.want=n;if(!ac)return;const t=ac.currentTime;for(const e of MUS.el)if(e){e.pause();e.on=0}if(MUS.src){const s=MUS.src,g=MUS.g;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+fade);s.stop(t+fade+.05);MUS.src=null}
 if(!n)return;if(MUS.el[n]){const e=MUS.el[n];e.currentTime=.5;e.muted=muted;e.on=1;e.play().catch(()=>{});return}
 const b=MUS.buf[n];if(!b)return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;s.loopStart=.5;s.loopEnd=.5+MUS.len[n];g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(1,t+.04);s.playbackRate.value=D.br||1;s.connect(g);g.connect(mbus);s.start(t,.5);MUS.src=s;MUS.g=g}
const duck=(v,d)=>{if(!ac)return;const g=mbus.gain,t=ac.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(.55*v,t);g.linearRampToValueAtTime(.55,t+d)};
const sfx={
 // 玩家攻擊：揮擊與命中
 pl(i){const p=i%2?.35:-.35;nz(.2,500+i*90,1700+i*200,.55,{att:.06,pan:p})},
 ph(i){nz(.4,220,1100,.9,{att:.2,pan:i%2?.3:-.3});tone(90,190,.3,.22,'triangle')},
 fin(k){if(k=='flurry')for(let i=0;i<5;i++)nz(.14,800+i*160,2400,.5,{att:.04,at:i*.13,pan:i%2?.5:-.5});if(k=='leap'){nz(.5,300,2600,.8,{att:.3});tone(220,880,.4,.2,'triangle')}if(k=='spin'){nz(.6,260,1500,.9,{att:.34,pan:-.6});nz(.4,1500,300,.6,{at:.35,pan:.6})}if(k=='giant'){nz(.8,140,700,1,{att:.6});tone(60,240,.7,.35,'sawtooth')}chime(554.4,.13,.9)},
 hit(heavy,fin){nz(.13,2200,700,1.4);nz(.09,4200,2600,.5);tone(230,70,.15,.55,'triangle');if(heavy){tone(120,38,.32,.85,'sine');nz(.26,420,130,1.2,{type:'lowpass'})}if(fin=='giant'||fin=='leap'){tone(75,28,.6,1);nz(.5,300,80,1.3,{type:'lowpass'})}},
 // 反擊：趁老師被彈開或破防時打中
 counter(heavy){chime(heavy?1108.7:1661.2,.2,.8);nz(.12,5200,3200,.45)},
 // 格擋
 guard(){nz(.09,900,400,.35);tone(180,130,.08,.2,'triangle')},
 parry(){chime(1108.7,.42,1.7);chime(1661.2,.2,1.1,.03);nz(.1,6500,3500,1);tone(140,60,.2,.6);duck(.35,.7)},
 repel(h){nz(.35,2600,300,.7,{at:.05});tone(320,70,.35,.4,'sawtooth',.05);pipe(h?138.6:207.7,.5,.09,.05)},
 blockF(){tone(170,75,.16,.7,'triangle');nz(.12,650,240,1.2);nz(.16,1700,500,.6,{at:.03,q:2.5})},
 weak(){tone(740,700,.08,.18,'square');tone(740,700,.08,.18,'square',.12)},
 crush(){nz(.5,2400,160,1.7,{q:.5});for(let i=0;i<5;i++)nz(.06,1500+i*500,900,.9,{at:.04+i*.05,q:3});tone(330,40,.6,.6,'sawtooth');chime(277.2,.2,1.2)},
 clang(){chime(830.6,.2,.4);nz(.09,2600,1800,.8);tone(240,120,.12,.4,'triangle')},
 // 老師攻擊：dir 是從玩家的哪一側打來（-1 左、1 右）
 swing(K,dir,o={}){const p=dir*.75,e=-dir*.5;if(K=='G'){nz(.4,180,900,1.3,{att:.12,pan:p});tone(70,240,.3,.4,'sawtooth',0,p);return}if(K=='w'){nz(.19,700,2300,.75,{att:.09,pan:p});if(dir)nz(.12,2100,900,.35,{at:.12,pan:e});return}nz(.36,240,1500,1.15,{att:.12,pan:p});if(dir)nz(.2,1300,500,.6,{at:.14,pan:e});tone(80,160,.25,.35,'triangle',0,p)},
 spin(){nz(.75,250,1300,.7,{att:.5,pan:-.6});nz(.5,400,1700,.7,{att:.35,at:.25,pan:.6})},
 leapUp(){tone(110,420,.4,.35,'triangle');nz(.45,300,1500,.7,{att:.25})},
 land(){tone(80,26,.7,1.1);nz(.55,360,70,1.7,{type:'lowpass'});nz(.2,1800,600,.7)},
 clap(){nz(.09,1500,900,1.7,{pan:-.4});nz(.09,1500,900,1.7,{pan:.4});tone(180,60,.2,.7)},
 chalk(pan=0){nz(.24,1300,3800,.6,{att:.03,q:1.5,pan});tone(1500,900,.07,.12,'triangle',0,pan)},
 refl(){chime(1318.5,.16,.5);nz(.08,3500,2000,.9);tone(200,80,.15,.5,'triangle')},
 hurt(h){nz(.2,h?900:1500,h?250:600,1.6);tone(h?150:210,h?35:60,h?.4:.18,.85,'triangle');if(h)nz(.35,400,90,1.4,{type:'lowpass'})},
 dodge(){nz(.24,600,2600,.6,{att:.05});tone(520,260,.14,.12)},
 evade(){chime(1244.5,.12,.6);tone(900,1500,.12,.16,'triangle')},
 // 型態切換
 boom(){tone(95,24,1.1,1.2);nz(1,700,60,1.9,{type:'lowpass'});chime(138.6,.5,2.6);duck(.2,1)},
 step(){tone(95,45,.09,.35,'triangle')},
 slam(){nz(.18,500,160,1.8);tone(130,45,.3,.9,'triangle');nz(.3,3200,1400,.4)},
 reveal(){chime(277.2,.5,2.8);chime(554.4,.3,2);for(const f of[138.6,164.8,207.7,277.2])pipe(f,1.5,.09)},
 brk(){noise(.35,700,1.6);tone(420,50,.45,.7,'sawtooth');chime(196,.2,1)},charge(){tone(160,980,1.05,.16,'sawtooth');tone(240,1470,1.05,.1,'triangle')},ting(){tone(2600,2500,.09,.09)},crash(){noise(.18,320,1.3);noise(.1,1400,.6);tone(150,70,.14,.4,'square')},block(){tone(260,120,.12,.4,'triangle');noise(.08,900,.8)},slap(){noise(.16,1500,1.6);tone(190,60,.16,.6,'triangle')},whoosh(){noise(.2,500,.5)},bub(){const f=rnd(350,700);tone(f,f*1.9,.09,.16)},got(){[523,659,784].forEach((f,i)=>tone(f,f,.16,.22,'triangle',i*.08))},warn(){tone(880,880,.09,.2,'square');tone(880,880,.09,.2,'square',.14)},look(){tone(300,110,.4,.35,'sawtooth')},bell(){for(let i=0;i<4;i++)[659,523,587,392][i]&&tone([659,523,587,392][i],[659,523,587,392][i],.6,.3,'sine',i*.42)},splash(){noise(.3,900,.8)}};

/* ---------- 場景與光線 ---------- */
// 自訂色調曲線：中間調保持原色，只在最亮處平滑收尾，白色才會真的白（ACES 會把白壓成灰）
T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }','vec3 CustomToneMapping( vec3 color ) { color=max(color*toneMappingExposure,vec3(0.0)); color=pow(color,vec3(1.06)); vec3 hi=0.7+0.3*(1.0-exp(-(color-0.7)/0.3)); return mix(color,hi,step(vec3(0.7),color)); }');
const canvas=$('c'), rend=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
let PR=Math.min(devicePixelRatio||1,1.75); rend.setPixelRatio(PR);
rend.debug.checkShaderErrors=false; rend.shadowMap.enabled=true; rend.shadowMap.type=T.PCFSoftShadowMap; rend.toneMapping=T.CustomToneMapping; rend.toneMappingExposure=1.24;
const scene=new T.Scene(); scene.background=new T.Color('#a9d8f0');
const cam=new T.PerspectiveCamera(60,1,.05,140);
// 教室與走廊尺寸
const RX=8.5,ZF=-9,ZB=9.5,HH=4.2,LZ=ZB-ZF,CZ=(ZF+ZB)/2,C0=RX+.2,C1=C0+4,E0=-24,E1=19,DOORS=[[ZF+.6,ZF+2.5],[ZB-2.9,ZB-1]];
// 環境光：由一個小場景烘成反射貼圖
{const s=new T.Scene(),b=(c,p,z)=>{const m=new T.Mesh(new T.BoxGeometry(...z),new T.MeshBasicMaterial({color:c}));m.position.set(...p);s.add(m)};s.background=new T.Color('#9b9a97');b('#f0efec',[0,6,0],[14,.2,14]);b('#a39c92',[0,-3,0],[14,.2,14]);const w=new T.Color('#dff1ff').multiplyScalar(5);for(const z of[-3.5,0,3.5])b(w,[-6,2,z],[.2,3,2.4]);b(new T.Color('#fff').multiplyScalar(2),[0,5.8,0],[5,.1,1]);
 const g=new T.PMREMGenerator(rend);scene.environment=g.fromScene(s,.03).texture}
scene.add(new T.HemisphereLight('#fff6ea','#c9a27c',.8));
const sun=new T.DirectionalLight('#ffe2b8',4.1),SUN=[-15,9.4,5]; sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-15,right:15,top:14,bottom:-14,near:1,far:48}); sun.shadow.bias=-.0005; sun.shadow.normalBias=.03; scene.add(sun);

/* ---------- 材質與貼圖（全部由程式產生） ---------- */
function tex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.redo=f=>{f(x,w,h);t.needsUpdate=true};return t}
const rep=(t,a,b)=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(a,b);return t};
/* ---------- 黏土材質：高度圖轉法線貼圖，皮膚有指紋、衣服有布紋與皺褶、頭髮有梳痕 ---------- */
// 把灰階高度圖（可再疊一層 add）轉成可重複拼接的法線貼圖
// 像素直接當貼圖，不佔畫布記憶體
function dataT(d,n,srgb){const t=new T.DataTexture(new Uint8Array(d.buffer),n,n);t.flipY=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.unpackAlignment=4;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}
function heightData(img,n){const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,n,n);const d=x.getImageData(0,0,n,n).data,h=new Float32Array(n*n);for(let i=0;i<n*n;i++)h[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)/255;return h}
function normalOf(img,n,k,add){const h=heightData(img,n),D=new Uint8ClampedArray(n*n*4);if(add){const m=add.n;for(let j=0;j<n;j++)for(let i=0;i<n;i++)h[j*n+i]+=(add.h[(j*2%m)*m+(i*2%m)]-.5)*.55}
 for(let j=0,q=0;j<n;j++){const r=j*n,u=(j+1)%n*n,w=(j+n-1)%n*n;for(let i=0;i<n;i++,q+=4){const a=h[r+(i+1<n?i+1:0)]-h[r+(i?i-1:n-1)],b=h[u+i]-h[w+i],X=-a*k*n/128,Y=b*k*n/128,l=1/Math.sqrt(X*X+Y*Y+1);D[q]=127.5+127.5*X*l;D[q+1]=127.5+127.5*Y*l;D[q+2]=127.5+127.5*l;D[q+3]=255}}
 const t=dataT(D,n);t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const HC=(n,draw)=>{const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#808080';x.fillRect(0,0,n,n);const W=(X,Y,f)=>{for(const a of[-n,0,n])for(const b of[-n,0,n]){x.save();x.translate(X+a,Y+b);f();x.restore()}};draw(x,n,W);return c};
const dents=(x,n,W,m,r0,r1,a)=>{for(let i=0;i<m;i++){const X=R()*n,Y=R()*n,r=rnd(r0,r1),c=i%2?'255,255,255':'0,0,0',q=rnd(a*.4,a);W(X,Y,()=>{const g=x.createRadialGradient(0,0,1,0,0,r);g.addColorStop(0,`rgba(${c},${q})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(-r,-r,r*2,r*2)})}};
const prints=(x,n,W,m)=>{for(let i=0;i<m;i++){const X=R()*n,Y=R()*n,a=R()*6,j_=9+(R()*4|0),k=rnd(3.8,4.8);W(X,Y,()=>{x.rotate(a);x.lineWidth=1.6;for(let j=1;j<j_;j++){x.strokeStyle=`rgba(0,0,0,${.34*(1-j/j_*.6)})`;x.beginPath();x.ellipse(0,j*1.2,j*k*.72,j*k,0,.15,6.05);x.stroke()}})}};
const clayC=HC(512,(x,n,W)=>{dents(x,n,W,60,28,95,.26);prints(x,n,W,8);for(let i=0;i<16;i++){const l=rnd(15,50),a=R()*6;W(R()*n,R()*n,()=>{x.rotate(a);x.lineCap='round';x.strokeStyle='rgba(0,0,0,.24)';x.lineWidth=rnd(2,4);x.beginPath();x.moveTo(-l,0);x.quadraticCurveTo(0,rnd(-7,7),l,0);x.stroke()})}}),clayH={n:256,h:heightData(clayC,256)},clayN=normalOf(clayC,512,1.5);
// 大面積的場景只留柔和的捏痕，不放指紋，免得搶眼
const softC=HC(512,(x,n,W)=>dents(x,n,W,70,30,110,.2)),softH={n:256,h:heightData(softC,256)},softN=normalOf(softC,256,1.3);
const clothN=normalOf(HC(512,(x,n,W)=>{ // 布紋＋大皺褶
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){const v=(i+j)%2;x.fillStyle=v?'rgba(255,255,255,.07)':'rgba(0,0,0,.07)';x.fillRect(i*4,j*4,v?4:3,v?3:4)}dents(x,n,W,26,40,110,.26);
 for(let i=0;i<13;i++){const X=R()*n,Y=R()*n,l=rnd(60,150),a=rnd(-.7,.7)+(i%3?0:1.4),w=rnd(10,22),b=rnd(-26,26);W(X,Y,()=>{x.rotate(a);x.lineCap='round';for(const[o,c]of[[-w*.42,'255,255,255'],[w*.42,'0,0,0']])for(let q=3;q>0;q--){x.strokeStyle=`rgba(${c},.04)`;x.lineWidth=w*q/3;x.beginPath();x.moveTo(-l,o);x.quadraticCurveTo(0,b+o,l,o);x.stroke()}})}}),512,1.7);
const hairN=normalOf(HC(256,(x,n)=>{for(let i=0;i<90;i++){const X=R()*n,w=rnd(1.5,8);for(const q of[-n,0,n]){x.strokeStyle=i%2?`rgba(255,255,255,${rnd(.08,.3)})`:`rgba(0,0,0,${rnd(.1,.4)})`;x.lineWidth=w;x.beginPath();x.moveTo(X+q,-5);x.bezierCurveTo(X+q+rnd(-3,3),n*.3,X+q+rnd(-3,3),n*.6,X+q,n+5);x.stroke()}}}),256,1.5);
const mottle=tex(256,256,(x,w,h)=>{x.fillStyle='#fbfbfb';x.fillRect(0,0,w,h);for(let i=0;i<50;i++){const X=R()*w,Y=R()*h,r=rnd(14,60),d=i%2;for(const a of[-w,0,w])for(const b of[-h,0,h]){const g=x.createRadialGradient(X+a,Y+b,1,X+a,Y+b,r);g.addColorStop(0,d?'rgba(255,255,255,.5)':'rgba(120,95,90,.13)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(X+a-r,Y+b-r,r*2,r*2)}}});mottle.wrapS=mottle.wrapT=T.RepeatWrapping;
// 背景調暗、降飽和，讓老師和玩家突出：x=飽和度 y=亮度（開戰時更低）
const GRD={value:new T.Vector2(.85,.96)},gradeFx=q=>{q.uniforms.uGrd=GRD;q.fragmentShader='uniform vec2 uGrd;\n'+q.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(vec3(dot(outgoingLight,vec3(.3,.59,.11))),outgoingLight,uGrd.x)*uGrd.y;\n#include <opaque_fragment>')},gradeOn=m=>{m.onBeforeCompile=gradeFx;m.customProgramCacheKey=()=>'grd';return m};
// 主角與老師專用：不受背景調暗影響，加一圈輪廓光
const rimOn=(m,c,k=.5)=>{const u={value:new T.Color(c).multiplyScalar(k)};m.onBeforeCompile=q=>{q.uniforms.uRim=u;q.fragmentShader='uniform vec3 uRim;\n'+q.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=uRim*saturate(normal.y*.7+.55)*pow(1.0-saturate(dot(normal,normalize(vViewPosition))),2.6);\noutgoingLight=max(outgoingLight,diffuseColor.rgb*.12);\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>'rim';return m};
const Std=(o)=>{const q={roughness:.75,envMapIntensity:.7,...o};if(!q.transparent){q.roughness=Math.max(.72,q.roughness);q.metalness=0;q.envMapIntensity=Math.min(.75,q.envMapIntensity);if(q.bumpMap&&q.bumpMap===q.map){const t=q.map.nm||(q.map.nm=normalOf(q.map.image,256,1.6,softH));t.repeat.copy(q.map.repeat);q.normalMap=t}else if(!q.normalMap)q.normalMap=softN;delete q.bumpMap;delete q.bumpScale}return gradeOn(new T.MeshStandardMaterial(q))};
// 風吹布料：上緣固定，越往下擺動越大（h=布的高度）
const WND={value:0},windOn=(m,h)=>{m.onBeforeCompile=q=>{gradeFx(q);q.uniforms.uW=WND;q.vertexShader='uniform float uW;\n'+q.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
{float t=clamp(.5-position.y/${h.toFixed(2)},0.,1.);vec4 w=modelMatrix*vec4(position,1.);float a=uW*1.7+w.x*1.3+w.z*1.9;transformed+=normal*t*t*(.10*sin(a)+.05*sin(a*2.3+w.y*4.)+.05);}`)};m.customProgramCacheKey=()=>'wnd'+h;return m};
const wob=(x,y,z)=>Math.sin(x*1.9+y*1.3+1.7)*Math.cos(z*2.1-y*.7)+.5*Math.sin(x*4.3-z*3.7+y*4.9);
const boxUV=(P,N,U,k)=>{for(let i=0,j=0;i<P.length;i+=3,j+=2){const a=Math.abs(N[i]),b=Math.abs(N[i+1]),c=Math.abs(N[i+2]);U[j]=(a>b&&a>c?P[i+2]:P[i])*k;U[j+1]=(b>a&&b>c?P[i+2]:P[i+1])*k}};
function speck(x,w,h,n,cs,a,b){n=n*.06|0;a*=2.6;b*=2.6;for(let i=0;i<n;i++){x.fillStyle=cs[i%cs.length];x.globalAlpha=rnd(.25,.8);x.beginPath();x.ellipse(R()*w,R()*h,rnd(a,b),rnd(a,b)*.7,R()*3,0,7);x.fill()}x.globalAlpha=1}
const grain=(x,w,h,base,dk,lt)=>{x.fillStyle=base;x.fillRect(0,0,w,h);x.lineCap='round';for(let i=0;i<46;i++){const y=R()*h,a=R()*w-60,l=rnd(90,380),am=rnd(2,6);x.strokeStyle=i%3?dk:lt;x.globalAlpha=rnd(.1,.34);x.lineWidth=rnd(1.5,7);x.beginPath();for(let k=0;k<=l;k+=12)x.lineTo(a+k,y+Math.sin(k*.022+i)*am);x.stroke()}x.globalAlpha=1;return;x.fillStyle=base;x.fillRect(0,0,w,h);for(let i=0;i<150;i++){const y=R()*h,am=rnd(1,7),f=rnd(.004,.012),ph=R()*6;x.strokeStyle=i%3?dk:lt;x.globalAlpha=rnd(.05,.26);x.lineWidth=rnd(.5,2.4);x.beginPath();for(let k=0;k<=w;k+=12)x.lineTo(k,y+Math.sin(k*f+ph)*am);x.stroke()}for(let i=0;i<3;i++){const a=R()*w,b=R()*h;for(let q=5;q>0;q--){x.globalAlpha=.13;x.strokeStyle=dk;x.lineWidth=1.4;x.beginPath();x.ellipse(a,b,q*7,q*2.4,0,0,7);x.stroke()}}x.globalAlpha=1};
const woodT=tex(512,256,(x,w,h)=>grain(x,w,h,'#c99762','#7a4a22','#f0cd98')),dwoodT=tex(512,256,(x,w,h)=>grain(x,w,h,'#8d5b34','#4a2a14','#b98552'));
const WOOD=Std({map:woodT,bumpMap:woodT,bumpScale:.6,roughness:.42}),DWOOD=Std({map:dwoodT,bumpMap:dwoodT,bumpScale:.6,roughness:.45});
const ywT=tex(512,256,(x,w,h)=>grain(x,w,h,'#dcac58','#a8742c','#f2cf8a')),YW=Std({map:ywT,bumpMap:ywT,bumpScale:.4,roughness:.36}),OW=Std({map:woodT,color:'#efc095',bumpMap:woodT,bumpScale:.5,roughness:.4});
const aluT=rep(tex(64,256,(x,w,h)=>{x.fillStyle='#d3d8db';x.fillRect(0,0,w,h);for(let i=0;i<300;i++){x.fillStyle=i%2?'#ffffff':'#9aa3a8';x.globalAlpha=rnd(.05,.25);x.fillRect(0,R()*h,w,rnd(.5,2))}x.globalAlpha=1}),1,1),ALU=Std({map:aluT,metalness:.72,roughness:.36,envMapIntensity:1.15}),BEI=Std({color:'#d9d3bd',roughness:.5});
// 白色小方磚
const tileT=rep(tex(512,512,(x,w,h)=>{x.fillStyle='#9d9b92';x.fillRect(0,0,w,h);for(let i=0;i<8;i++)for(let j=0;j<8;j++){const v=R();x.fillStyle=v<.03?'#ece6d6':v<.5?'#ffffff':'#f6f6f4';x.fillRect(i*64+3,j*64+3,58,58);x.fillStyle='rgba(255,255,255,.55)';x.fillRect(i*64+4,j*64+4,56,3);x.fillStyle='rgba(90,85,70,.16)';x.fillRect(i*64+3,j*64+56,58,5)}}),1,1),TILE=Std({map:tileT,bumpMap:tileT,bumpScale:1.2,roughness:.24,envMapIntensity:.9});
function tiled(w,h,d,p){const g=new T.BoxGeometry(w,h,d),P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;for(let i=0;i<P.count;i++){const x=P.getX(i)+p[0],y=P.getY(i)+p[1],z=P.getZ(i)+p[2];U.setXY(i,(Math.abs(N.getX(i))>.5?z:x)/.8,(Math.abs(N.getY(i))>.5?z:y)/.8)}const m=new T.Mesh(g,TILE);m.position.set(...p);m.castShadow=m.receiveShadow=true;scene.add(m);return m}
const noiseT=rep(tex(256,256,(x,w,h)=>{const d=x.createImageData(w,h);for(let i=0;i<d.data.length;i+=4){const v=118+R()*30;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0)},false),4,4);
const mats={}, M=c=>mats[c]||(mats[c]=Std({color:c}));
const PAINT=Std({vertexColors:true,normalMap:clayN}),CLOTH=Std({vertexColors:true,roughness:.95,map:mottle,normalMap:clothN}),SKIN=Std({vertexColors:true,roughness:.8,map:mottle,normalMap:clayN}),HAIR=Std({vertexColors:true,roughness:.74,normalMap:hairN,side:T.DoubleSide});PAINT.uvw=2.4;CLOTH.uvw=2.9;SKIN.uvw=3.4;
const WALL=Std({vertexColors:true,roughness:.92});WALL.uvw=.8;WALL.normalScale.set(.6,.6);

/* ---------- 幾何工具：圓角方塊、放樣、合併 ---------- */
const boxG=new T.BoxGeometry(1,1,1), sphG=new T.SphereGeometry(1,24,18), cylG=new T.CylinderGeometry(1,1,1,24);
function rbox(w,h,d,r=.015,s=2){r=Math.min(r*1.7+.003,w/2,h/2,d/2);const g=new T.BoxGeometry(w,h,d,2*s+1,2*s+1,2*s+1),p=g.attributes.position,n=g.attributes.normal,v=new T.Vector3(),q=new T.Vector3(),H=[w/2,h/2,d/2],N=2*s+1;
 const FX=H.map(H=>Array.from({length:N+1},(_,i)=>i<=s?-H+r*(1-Math.cos(i/s*PI/2)):H-r*(1-Math.cos((N-i)/s*PI/2)))),fix=(c,a)=>FX[a][Math.round((c/(2*H[a])+.5)*N)];
 for(let i=0;i<p.count;i++){v.set(fix(p.getX(i),0),fix(p.getY(i),1),fix(p.getZ(i),2));q.set(clamp(v.x,-H[0]+r,H[0]-r),clamp(v.y,-H[1]+r,H[1]-r),clamp(v.z,-H[2]+r,H[2]-r));v.sub(q);if(v.lengthSq()<1e-12)v.fromBufferAttribute(n,i);v.normalize();n.setXYZ(i,v.x,v.y,v.z);p.setXYZ(i,q.x+v.x*r,q.y+v.y*r,q.z+v.z*r)}return g}
// rings: [y, 半徑x, 半徑z, 偏移x, 偏移z, 顏色]，沿 y 放樣
function loft(rings,seg=14,fold=0){const p=[],c=[],ix=[],uv=[],k=new T.Color();rings.forEach(([y,a,b,ox=0,oz=0,col='#ffffff'],j)=>{k.set(col);for(let i=0;i<seg;i++){const t=i/seg*PI*2,f=1+fold*Math.sin(t*3+y*38)*Math.sin(t*2-y*21);p.push(ox+Math.sin(t)*a*f,y,oz+Math.cos(t)*b*f);c.push(k.r,k.g,k.b);uv.push(i/seg,j/rings.length);if(j){const A=(j-1)*seg+i,B=(j-1)*seg+(i+1)%seg;rings[j][0]>rings[j-1][0]?ix.push(A,B,A+seg,B,B+seg,A+seg):ix.push(A,A+seg,B,B,A+seg,B+seg)}}});
 for(const[j,up]of[[0,0],[rings.length-1,1]]){const r=rings[j],o=p.length/3;p.push(r[3]||0,r[0],r[4]||0);k.set(r[5]||'#ffffff');c.push(k.r,k.g,k.b);uv.push(.5,.5);const asc=rings[rings.length-1][0]>rings[0][0];for(let i=0;i<seg;i++){const A=j*seg+i,B=j*seg+(i+1)%seg;(up==1)==asc?ix.push(A,B,o):ix.push(B,A,o)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g}
const mt=new T.Matrix4(),me4=new T.Euler(),mq=new T.Quaternion();
const TR=(p=[0,0,0],r=[0,0,0],s=[1,1,1])=>new T.Matrix4().compose(new T.Vector3(...p),new T.Quaternion().setFromEuler(new T.Euler(...(r||[0,0,0]))),new T.Vector3(...s));
class Mix{static nm=new T.Matrix3();constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.i=[]}
 add(g,col,p,r,s){const o=this.p.length/3,A=g.attributes,n=A.position.count,m=TR(p,r,s),e=m.elements,q=Mix.nm.getNormalMatrix(m).elements,f=Math.fround,P=A.position.array,N=A.normal.array,U=A.uv&&A.uv.array,C=!col&&A.color&&A.color.array,k=new T.Color(col||'#ffffff'),TP_=this.p,TN=this.n,TC=this.c,TU=this.u,TI=this.i;
  for(let i=0,a=0,b=0;i<n;i++,a+=3,b+=2){const x=P[a],y=P[a+1],z=P[a+2],w=1/(e[3]*x+e[7]*y+e[11]*z+e[15]);TP_.push(f((e[0]*x+e[4]*y+e[8]*z+e[12])*w),f((e[1]*x+e[5]*y+e[9]*z+e[13])*w),f((e[2]*x+e[6]*y+e[10]*z+e[14])*w));
   const u=N[a],v=N[a+1],t=N[a+2],X=q[0]*u+q[3]*v+q[6]*t,Y=q[1]*u+q[4]*v+q[7]*t,Z=q[2]*u+q[5]*v+q[8]*t,l=1/(Math.sqrt(X*X+Y*Y+Z*Z)||1);TN.push(f(X*l),f(Y*l),f(Z*l));if(U)TU.push(U[b],U[b+1]);else TU.push(0,0);if(C)TC.push(C[a],C[a+1],C[a+2]);else TC.push(k.r,k.g,k.b)}
  if(g.index){const I=g.index.array;for(let i=0;i<I.length;i++)TI.push(I[i]+o)}else for(let i=0;i<n;i++)TI.push(i+o);return this}
 geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setIndex(this.i);return g}
 to(par,mat,sh=true){const P=this.p,k_=mat.uvw;if(k_){boxUV(P,this.n,this.u,k_);if(mat!==WALL)for(let i=0;i<P.length;i+=3){const x=P[i]*17,y=P[i+1]*17,z=P[i+2]*17,A=.0022;P[i]+=A*wob(x,y,z);P[i+1]+=A*wob(y+3,z,x);P[i+2]+=A*wob(z+5,x,y)}}const m=new T.Mesh(this.geo(),mat);m.castShadow=sh;m.receiveShadow=true;par.add(m);return m}}
// 位置、法線、顏色、貼圖座標都一樣的頂點合成一個：外觀完全不變，顯示卡少算很多頂點
function weld(g){const A=Object.entries(g.attributes),n=g.attributes.position.count,at=new Map(),I=new Array(n),keep=[];for(let i=0;i<n;i++){let k='';for(const[,a]of A)for(let c=0;c<a.itemSize;c++)k+=Math.round(a.array[i*a.itemSize+c]*1e5)+',';let j=at.get(k);if(j===undefined){j=keep.length;at.set(k,j);keep.push(i)}I[i]=j}
 const o=new T.BufferGeometry();for(const[k,a]of A){const s=a.itemSize,r=new Float32Array(keep.length*s);keep.forEach((i,j)=>{for(let c=0;c<s;c++)r[j*s+c]=a.array[i*s+c]});o.setAttribute(k,new T.BufferAttribute(r,s))}o.setIndex(g.index?Array.from(g.index.array,i=>I[i]):I);return o}
function mesh(g,c,p,s,par,sh=true){const m=new T.Mesh(g,typeof c==='string'?M(c):c);m.position.set(...p);if(s)m.scale.set(...s);m.castShadow=sh;m.receiveShadow=true;par.add(m);return m}
const box=(c,p,s,par,sh)=>mesh(boxG,c,p,s,par,sh), sph=(c,p,s,par,sh)=>mesh(sphG,c,p,typeof s==='number'?[s,s,s]:s,par,sh);
const rb=(c,p,s,par,r=.02,sh=true)=>{const g=rbox(...s,r);if(typeof c==='string'||!c.map)boxUV(g.attributes.position.array,g.attributes.normal.array,g.attributes.uv.array,1.7);return mesh(g,c,p,null,par,sh)};
function plane(w,h,m,p,r,par=scene){const q=new T.Mesh(new T.PlaneGeometry(w,h),m);q.position.set(...p);q.rotation.set(...r);q.receiveShadow=true;par.add(q);return q}
// 接觸陰影
const blobT=tex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(30,16,4,.75)');g.addColorStop(.55,'rgba(30,16,4,.38)');g.addColorStop(1,'rgba(30,16,4,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}),blobM=new T.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false,opacity:.62,polygonOffset:true,polygonOffsetFactor:-2});
function blob(w,d){const m=new T.Mesh(new T.PlaneGeometry(1,1),blobM);m.rotation.x=-PI/2;m.scale.set(w,d,1);m.position.y=.012;m.renderOrder=1;scene.add(m);return m}

// blocks：牆與柱子（固定）；foot：家具原本的位置（只給自動走回座位參考）；props：會被推、被踢倒的物體
const blocks=[],foot=[],props=[];
const world=new CN.World({gravity:new CN.Vec3(0,-14,0)});world.allowSleep=true;world.broadphase=new CN.SAPBroadphase(world);world.defaultContactMaterial.friction=.42;world.defaultContactMaterial.restitution=.12;world.solver.iterations=8;
{const f=new CN.Body({mass:0,shape:new CN.Plane()});f.quaternion.setFromEuler(-Math.PI/2,0,0);world.addBody(f)}
// g 的原點在地面中心；parts=[[半寬,半高,半深, y, z]]，cy=重心高度
function phys(g,mass,cy,parts,o={}){const b=new CN.Body({mass,allowSleep:true,sleepSpeedLimit:.2,sleepTimeLimit:.4,linearDamping:.12,angularDamping:.25});const lo=[9,9,9],hi=[-9,-9,-9];
 for(const[w,h,d,y,z=0]of parts){b.addShape(new CN.Box(new CN.Vec3(w,h,d)),new CN.Vec3(0,y-cy,z));[[w,0],[h,y-cy],[d,z]].forEach(([e,c],i)=>{lo[i]=Math.min(lo[i],c-e);hi[i]=Math.max(hi[i],c+e)})}
 const p={g,b,cy,lo,hi,small:mass<1,by:0,home:[g.position.x,g.position.y+cy,g.position.z],...o};b.position.set(...p.home);world.addBody(b);b.sleep();props.push(p);return p}
function resetProp(p){p.b.position.set(...p.home);p.b.quaternion.set(0,0,0,1);p.b.velocity.setZero();p.b.angularVelocity.setZero();p.by=0;p.b.sleep();sync(p)}
const sv=new THREE.Vector3();
function sync(p){p.g.quaternion.copy(p.b.quaternion);p.g.position.copy(p.b.position).sub(sv.set(0,p.cy,0).applyQuaternion(p.g.quaternion));if(p.sh){const f=clamp(1.25-(p.b.position.y-p.cy-gy(p.b.position.x,p.b.position.z))*2.2,0,1);p.sh.visible=f>.05;p.sh.position.x=p.b.position.x;p.sh.position.z=p.b.position.z;p.sh.position.y=.012+gy(p.b.position.x,p.b.position.z)}}
const grp=(x,z,y=0)=>{const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);return g};

/* ---------- 教室 ---------- */
const FNT='Huninn,"PingFang TC","Noto Sans CJK TC",sans-serif';
{const f=rep(tex(512,512,(x,w,h)=>{x.fillStyle='#a9aca6';x.fillRect(0,0,w,h);speck(x,w,h,2800,['#7f8782','#d5d8d0','#62696a','#b9b29c','#eceee8'],1,4.5);x.strokeStyle='#767a75';x.lineWidth=5;x.strokeRect(0,0,w,h);x.strokeStyle='#cdd0c8';x.lineWidth=1.5;x.strokeRect(4,4,w-8,h-8)}),RX*2/1.2,LZ/1.2);
 plane(RX*2,LZ,Std({map:f,roughness:.28,envMapIntensity:.9}),[0,0,CZ],[-PI/2,0,0])}
const CRE='#f8f3e6',GRN='#e4e2da',DGR='#9d9b92';
const seg=(ax,z0,z1,y0,y1,c,m=WALL)=>c==GRN?tiled(.2,y1-y0,z1-z0,[ax,(y0+y1)/2,(z0+z1)/2]):new Mix().add(new T.BoxGeometry(.2,y1-y0,z1-z0),c,[ax,(y0+y1)/2,(z0+z1)/2]).to(scene,m);
const LX=-RX-.1,WZ=[];
{ // 窗戶牆：真的窗洞，陽光會照進來
 seg(LX,ZF,ZB,0,.95,GRN);seg(LX,ZF,ZB,3.15,HH,CRE);const n=4,w=3.3,g=(LZ-n*w)/(n+1);let z=ZF;for(let i=0;i<n;i++){seg(LX,z,z+g,.95,3.15,CRE);WZ.push(z+g+w/2);z+=g+w}seg(LX,z,ZB,.95,3.15,CRE);
 rb(ALU,[-RX+.02,.97,CZ],[.3,.05,LZ],scene,.015);const fr=new Mix(),gl=Std({color:'#d8f0fa',transparent:true,opacity:.13,roughness:.05,depthWrite:false});
 for(const c of WZ){for(const y of[1.02,2.35,3.12])fr.add(rbox(.09,.06,w,.01),'#d9d6cc',[LX,y,c]);for(let k=0;k<=4;k++)fr.add(rbox(.09,2.1,.055,.01),'#d9d6cc',[LX+(k%2)*.03,2.07,c-w/2+k*w/4]);const q=box(gl,[LX,2.07,c],[.015,2.1,w],scene,false);q.receiveShadow=false;
  for(const s of[-1,1]){const cg=new T.PlaneGeometry(.62,2.35,18,6),p=cg.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i);p.setZ(i,Math.sin(u*48)*.045);p.setX(i,u*(p.getY(i)<-.2&&p.getY(i)>-.7?.62:1))}cg.rotateY(PI/2);cg.computeVertexNormals();const m=new T.Mesh(cg,windOn(Std({color:'#d9cfa6',side:T.DoubleSide,roughness:.95,normalMap:clothN}),2.35));m.position.set(-RX+.09,2.06,c+s*(w/2+.12));m.castShadow=m.receiveShadow=true;scene.add(m)}
  box('#a5a196',[-RX+.09,3.27,c],[.03,.03,w+.9],scene,false)}
 fr.to(scene,PAINT)}
// 光束
{const t=tex(8,128,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(255,236,190,.5)');g.addColorStop(1,'rgba(255,236,190,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}),m=new T.MeshBasicMaterial({map:t,transparent:true,opacity:.07,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
 const d=[-SUN[0],-SUN[1],-SUN[2]],k=1.02/ -d[1]*-1;for(const c of WZ)for(const o of[-1.1,0,1.1]){const g=new T.BufferGeometry(),L=.29,a=[-RX+.05,3.05,c+o-.4],b=[-RX+.05,3.05,c+o+.4],e=v=>[v[0]+d[0]*L,v[1]+d[1]*L,v[2]+d[2]*L];g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...e(a),...e(b)],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,0,0,1,0],2));g.setIndex([0,1,2,1,3,2]);scene.add(new T.Mesh(g,m))}}
const DUST=(()=>{const n=170,p=new Float32Array(n*3);for(let i=0;i<n;i++){p[i*3]=rnd(-RX,-1);p[i*3+1]=rnd(.3,3.2);p[i*3+2]=rnd(ZF,ZB)}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));const m=new T.Points(g,new T.PointsMaterial({color:'#ffeec8',size:.012,transparent:true,opacity:.3,depthWrite:false}));scene.add(m);return m})();
// 前後牆
function wallX(z,dir){const m=new Mix();tiled(RX*2+.4,.95,.2,[0,.475,z+dir*-.1]);m.add(new T.BoxGeometry(RX*2+.4,HH-.95,.2),CRE,[0,(HH+.95)/2,z+dir*-.1]);m.add(new T.BoxGeometry(RX*2,.035,.04),'#c9c5b6',[0,.96,z+dir*.01]);m.add(new T.BoxGeometry(RX*2,.12,.04),'#5a4630',[0,.06,z+dir*.01]);m.to(scene,WALL)}
wallX(ZF,1);wallX(ZB,-1);
const STH=.14,STW=5.7,STD=2.35,gy=(x,z)=>Math.abs(x)<STW&&z<ZF+STD?STH:0; // 講台高度
const boardT=tex(2048,560,()=>{}),plaqueT=tex(1024,128,()=>{}),backT=tex(1536,448,()=>{});
let lines=1; const CHALK=['1 條魚 ＋ 1 條魚 ＝ ？','抽屜容積 ＝ 長 × 寬 × 魚','若小明摸了 3 條魚，求老師的血壓','摸魚者，罰寫一百遍'];
const smear=(c,W,H)=>{for(let i=0;i<60;i++){const x=R()*W,y=R()*H,l=rnd(120,420),g=c.createLinearGradient(x,0,x+l,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(230,240,230,${rnd(.02,.07)})`);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(x,y,l,rnd(14,46))}};
function drawBoard(){boardT.redo((c,W,H)=>{const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#37735d');g.addColorStop(1,'#265544');c.fillStyle=g;c.fillRect(0,0,W,H);smear(c,W,H);c.textBaseline='middle';c.textAlign='left';const w=(s,x,y,f,k)=>{c.font=f+'px '+FNT;c.fillStyle=k;c.globalAlpha=.86;c.fillText(s,x,y);c.globalAlpha=.25;c.fillText(s,x+1.5,y+1)};CHALK.slice(0,lines).forEach((s,i)=>w(s,90,96+i*116,64,'#f6f3e6'));w('今日值日生',1800,96,40,'#ffe08a');w('吳郭宇',1840,156,40,'#f6f3e6');c.globalAlpha=.85;c.strokeStyle='#ffb8a6';c.lineWidth=5;c.beginPath();c.ellipse(1920,370,74,36,0,0,7);c.moveTo(1846,370);c.lineTo(1806,336);c.lineTo(1806,404);c.closePath();c.stroke();c.beginPath();c.arc(1960,360,6,0,7);c.stroke();c.globalAlpha=1;
 // 擦掉一部分顆粒，做出粉筆質感
 c.fillStyle='rgba(46,99,79,.5)';for(let i=0;i<5200;i++)c.fillRect(R()*W,R()*H,rnd(1,2.6),rnd(1,2.6))})}
// 載入頁會先把字型載好；FONT0 為真時，黑板和海報畫一次就對，不用等字型再重畫
const FONT0=!!document.fonts&&document.fonts.check('40px Huninn','課');
!FONT0&&document.fonts&&document.fonts.load('40px Huninn',CHALK.join('')+'態反等固液氣免疫作用力重值鐵排掃鐘晴攻血速借滑要用重打撞開壞掉桌椅好去我說下課了嗎陰不定生氣得意急躁笑神聖的一票現在始表決單字拆解地震來啦大裂谷強酸腐蝕混合爆炸兵馬俑聽令烽火連城飛流直三千尺唰叉轟嗤咻硬扛震退蓄滿爆擊瀑煙河墨字刀山裂起怒忙罰立釘住挑釁全班給我站來你是在嗎都快不過了飛舞歸宗太慢桌椅排好去打掃說下課＋背後偷襲打不到正方繞還沒停隆宙風世界台灣日本義大利澳洲巴西美國印度埃及民意沸騰反對抗議表決主聽力測驗過去式昔傾石票表決罰毒蔓爆隕震甲巨球羽擺兵箭烽板擦粉筆瞬專心上課學習園地今日值日生吳郭宇三年一二班辦公室廁所樓梯分組人重新抽籤何小豚金瑜秋道錦理魏章尤沙定鮑曾羅非白戴石斑馬嘉田').then(()=>drawThemeSigns()).catch(()=>{});
{const bw=10.4,bh=2.6,by=2.12;plane(bw,bh,Std({map:boardT,roughness:.8}),[0,by,ZF+.07],[0,0,0]);
 for(const y of[by-bh/2-.06,by+bh/2+.06])rb(ALU,[0,y,ZF+.09],[bw+.3,.13,.17],scene,.02);for(const x of[-bw/2-.08,bw/2+.08]){rb(ALU,[x,by,ZF+.09],[.16,bh,.17],scene,.02);for(const y of[by-bh/2-.06,by+bh/2+.06])rb('#8f979b',[x,y,ZF+.095],[.2,.17,.19],scene,.05)}
 for(const x of[.62,3.78])rb(ALU,[x,by,ZF+.1],[.045,bh,.05],scene,.008);
 rb(ALU,[0,by-bh/2-.14,ZF+.2],[bw+.1,.035,.2],scene,.01);for(let i=0;i<7;i++)mesh(cylG,['#fbf8ee','#f2d565','#e79aa8'][i%3],[-2+i*.16,by-bh/2-.11,ZF+.22],[.012,.09,.012],scene,false).rotation.set(0,.4*i,PI/2);
 for(const[x,c]of[[-.3,'#2f6fb0'],[-3.6,'#b5483a'],[4.4,'#2f6fb0']]){rb(c,[x,by-bh/2-.085,ZF+.2],[.17,.04,.075],scene,.01);rb('#ddd6c4',[x,by-bh/2-.112,ZF+.2],[.16,.025,.07],scene,.005)}
 // 觸控大螢幕（分組名單全是虛構的）
 const cx=2.2,cy=by+.1,sw=2.86,shh=1.7,NM=['吳郭宇','何小豚','金瑜','秋道宇','錦理','魏宇','章宇','尤宇','沙定宇','鮑宇','曾宇','羅非宇','白戴宇','石斑','馬嘉宇','田宇'],CC=['#25a98a','#2f8fd0','#2f4fd0','#4a35c8','#7a35c0','#c03a8a','#cf3a3a','#d9822b'];
 const scT=tex(1200,714,(c,W,H)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f4f9ff');g.addColorStop(1,'#cfe4fa');c.fillStyle=g;c.fillRect(0,0,W,H);c.fillStyle='#ffffff';c.fillRect(0,0,W,74);c.fillStyle='#2b4a78';c.font='38px '+FNT;c.textBaseline='middle';c.textAlign='left';c.fillText('今日分組',34,38);c.fillStyle='#7b93b5';c.font='26px '+FNT;c.textAlign='right';c.fillText('2 人一組　重新抽籤',W-34,38);c.textAlign='center';CC.forEach((k,i)=>{const x=34+(i%4)*287,y=106+(i/4|0)*296;c.fillStyle='rgba(20,40,80,.2)';c.beginPath();c.roundRect(x+5,y+8,268,268,34);c.fill();c.fillStyle=k;c.beginPath();c.roundRect(x,y,268,268,34);c.fill();c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.roundRect(x+44,y+20,180,50,25);c.fill();c.fillStyle='#fff';c.font='34px '+FNT;c.fillText(i+1,x+134,y+46);c.font='46px '+FNT;c.fillText(NM[i*2],x+134,y+128);c.fillText(NM[i*2+1],x+134,y+200)})});
 rb('#15171a',[cx,cy,ZF+.15],[sw+.12,shh+.14,.13],scene,.025);plane(sw,shh,new T.MeshBasicMaterial({map:scT,color:'#e8eef5'}),[cx,cy,ZF+.217],[0,0,0]);
 const sb=new Mix();sb.add(rbox(sw+.1,.24,.12,.01),'#1b1d20',[cx,cy-shh/2-.2,ZF+.15]);for(let i=0;i<8;i++)sb.add(rbox(sw,.012,.02,.003),'#3b3f44',[cx,cy-shh/2-.29+i*.026,ZF+.212]);sb.to(scene,PAINT);
 // 黑板下的機櫃、管線
 const pv=new Mix();pv.add(new T.CylinderGeometry(.028,.028,RX*2-.2,12),'#8d9498',[0,.42,ZF+.05],[0,0,PI/2]);for(let i=0;i<12;i++)pv.add(rbox(.03,.08,.05,.006),'#7b8286',[-7.6+i*1.38,.42,ZF+.04]);pv.add(rbox(.5,.2,.2,.01),'#22262a',[-1.9,.72,ZF+.12]);pv.add(rbox(.62,.2,.22,.01),'#c9cdcc',[-1.3,.72,ZF+.12]);for(const x of[-1.44,-1.15])pv.add(rbox(.25,.15,.02,.005),'#17191b',[x,.72,ZF+.23]);
 for(let k=0;k<4;k++){const q=new T.CatmullRomCurve3([[-1.7,.64,.14],[-1.5,.5-k*.02,.15+k*.012],[-1,.47-k*.02,.13],[-.4,.55,.1],[.4,.68,.08]].map(v=>new T.Vector3(v[0],v[1],ZF+v[2])));pv.add(new T.TubeGeometry(q,24,.009,6),['#1f3f86','#2a55ad','#1b1d22','#1f3f86'][k])}pv.to(scene,PAINT);
 // 木頭講台
 const st=rep(tex(512,256,(x,w,h)=>{grain(x,w,h,'#8f6a4c','#523420','#b48f6c');x.fillStyle='rgba(30,16,8,.7)';for(let i=0;i<=4;i++)x.fillRect(0,i*64-1.5,w,3)}),5,2);rb(Std({map:st,bumpMap:st,bumpScale:.6,roughness:.5}),[0,STH/2,ZF+STD/2],[STW*2,STH,STD],scene,.012);rb('#5a3f2c',[0,STH-.012,ZF+STD-.01],[STW*2+.02,.03,.03],scene,.006);
 rb(DWOOD,[0,3.86,ZF+.05],[3.9,.46,.06],scene);plane(3.7,.37,Std({map:plaqueT,roughness:.4}),[0,3.86,ZF+.085],[0,0,0]);
 // 時鐘、喇叭
 mesh(cylG,'#3b3a38',[6.3,3.45,ZF+.05],[.3,.07,.3],scene).rotation.x=PI/2;const ct=tex(256,256,(x,w)=>{x.fillStyle='#f7f3e6';x.fillRect(0,0,w,w);x.translate(128,128);for(let i=0;i<12;i++){x.save();x.rotate(i*PI/6);x.fillStyle='#222';x.fillRect(-3,-112,6,i%3?12:22);x.restore()}x.lineCap='round';x.lineWidth=9;x.beginPath();x.moveTo(0,0);x.lineTo(-34,-46);x.stroke();x.lineWidth=5;x.beginPath();x.moveTo(0,0);x.lineTo(58,-66);x.stroke()});const cm=mesh(new T.CircleGeometry(.26,40),Std({map:ct,roughness:.3}),[6.3,3.45,ZF+.09],null,scene,false);
 {const g=new T.Group();g.position.set(-4.7,3.8,ZF+.17);g.rotation.x=.13;scene.add(g);rb(YW,[0,0,0],[.44,.66,.26],g,.02);const gr=rep(tex(64,64,(x,w,h)=>{x.fillStyle='#6a6a66';x.fillRect(0,0,w,h);x.fillStyle='#34342f';for(let i=0;i<8;i++)for(let j=0;j<8;j++)x.fillRect(i*8+1,j*8+1,5,5)}),5,8);rb(Std({map:gr,roughness:.8}),[0,.01,.13],[.35,.55,.03],g,.02);rb('#b9b9b0',[.1,-.23,.15],[.07,.025,.01],g,.006,false)}
 rb(DWOOD,[0,2.05,ZB-.05],[9.5,2.05,.06],scene);plane(9.2,1.8,Std({map:backT,roughness:.9}),[0,2.05,ZB-.085],[0,PI,0]);
 // 後方置物櫃
 const k=new Mix();const w=RX*2-3.2;k.add(rbox(w,.95,.42,.02),'#a8b3ac',[0,.475,ZB-.23]);const n=16;for(let i=0;i<n;i++)for(const y of[.25,.68]){k.add(rbox(w/n-.05,.38,.03,.01),['#7fa58f','#8fb39e','#76998a'][(i*3+y*10|0)%3],[-w/2+(i+.5)*w/n,y,ZB-.445]);k.add(rbox(.1,.025,.03,.008),'#d8d8d2',[-w/2+(i+.5)*w/n,y+.1,ZB-.468])}k.to(scene,PAINT);
 const pl=new Mix();for(let i=0;i<4;i++){const x=-5+i*3.4;pl.add(new T.CylinderGeometry(.13,.09,.2,18),'#a5583a',[x,1.05,ZB-.24]);for(let q=0;q<9;q++)pl.add(new T.SphereGeometry(.12,8,6),q%2?'#4c8a47':'#6aa655',[x+Math.sin(q*2.4)*.1,1.22+q*.028,ZB-.24+Math.cos(q*2.4)*.08],[q,q*2,0],[1,.35,.6])}pl.to(scene,CLOTH)}
// 天花板
const ceil=(w,d,x,y,z)=>{const m=box(Std({color:'#ffffff',roughness:.9,emissive:'#e6e6e6',emissiveIntensity:.34}),[x,y,z],[w,.2,d],scene);return m};
ceil(RX*2+.6,LZ+.4,0,HH+.1,CZ);for(const z of[-6,-2,2,6])rb(Std({color:'#f6f5f1',emissive:'#dcdcda',emissiveIntensity:.28}),[0,HH-.1,z],[RX*2,.2,.3],scene,.03);
const LAMP=new T.MeshBasicMaterial({color:'#ffffff'});for(const x of[-4.6,0,4.6])for(const z of[-7.2,-4,0,4,7.6]){rb('#d6d3c8',[x,HH-.12,z],[2,.08,.3],scene,.02,false);box(LAMP,[x,HH-.175,z],[1.9,.03,.18],scene,false)}
const fans=[[-3.4,-4],[3.4,-4],[-3.4,2.4],[3.4,2.4]].map(([x,z])=>{mesh(cylG,'#d8d8d0',[x,HH-.35,z],[.025,.7,.025],scene,false);const g=new T.Group();g.position.set(x,HH-.72,z);scene.add(g);mesh(sphG,Std({color:'#c9ccc6',metalness:.6,roughness:.3}),[0,0,0],[.17,.09,.17],g,false);for(let i=0;i<4;i++){const a=new T.Group();a.rotation.y=i*PI/2;g.add(a);const b=rb('#b9cfc4',[.66,0,0],[1,.012,.17],a,.006,false);b.rotation.x=.18}return g});

/* ---------- 走廊 ---------- */
const LEAF=[];
{const f=rep(tex(512,512,(x,w,h)=>{x.fillStyle='#a9b0a2';x.fillRect(0,0,w,h);speck(x,w,h,2200,['#87907f','#ccd3c2','#6d776b','#dfe4d6'],1,4.5);x.strokeStyle='#737c6e';x.lineWidth=5;x.strokeRect(0,0,w,h)}),3.6,(E1-E0)/1.2);
 plane(C1-RX+.2,E1-E0,Std({map:f,roughness:.3}),[(RX+C1+.2)/2,0,(E0+E1)/2],[-PI/2,0,0]);ceil(C1-C0+1.2,E1-E0,(C0+C1)/2+.5,3.75,(E0+E1)/2);
 const X=RX+.1,[A,B]=DOORS;for(const[a,b]of[[ZF,A[0]],[B[1],ZB]]){seg(X,a,b,1.1,HH,CRE);seg(X,a,b,0,1.1,GRN)}
 for(const[a,b]of DOORS){seg(X,a,b,2.55,HH,CRE);for(const z of[a,b])rb(DWOOD,[X,1.27,z],[.28,2.55,.1],scene);rb(DWOOD,[X,2.55,(a+b)/2],[.28,.1,b-a+.1],scene);
  LEAF.push(rb(DWOOD,[X+.18,1.24,b+.72],[.05,2.46,1.3]  ,scene),rb('#b9d6de',[X+.2,1.75,b+.72],[.03,.85,.8],scene,.01,false),mesh(sphG,Std({color:'#d8c27a',metalness:.9,roughness:.25}),[X+.23,1.1,b+.18],[.03,.03,.03],scene,false))}
 const z0=A[1],z1=B[0];seg(X,z0,z1,0,1.1,GRN);seg(X,z0,z1,2.75,HH,CRE);rb(DWOOD,[X,1.12,(z0+z1)/2],[.32,.06,z1-z0],scene);const n=8,w=z1-z0,fr=new Mix();for(let i=0;i<=n;i++)fr.add(rbox(.1,1.62,.06,.01),'#d9d6cc',[X,1.93,z0+i*w/n]);fr.add(rbox(.1,.06,w,.01),'#d9d6cc',[X,2.72,(z0+z1)/2]);fr.to(scene,PAINT);box(Std({color:'#cfe9f3',transparent:true,opacity:.16,roughness:.05,depthWrite:false}),[X,1.93,(z0+z1)/2],[.02,1.6,w],scene,false).receiveShadow=false;
 // 隔壁班
 const side=(w,names)=>tex(1536,Math.round(1536*HH/w),(c,W,H)=>{c.fillStyle=CRE;c.fillRect(0,0,W,H);const px=W/w;c.save();c.beginPath();c.rect(0,H*.735,W,H*.265);c.clip();c.scale(px*.8/512,px*.8/512);c.fillStyle=c.createPattern(tileT.image,'repeat');c.fillRect(0,0,99999,99999);c.restore();names.forEach((s,k)=>{const ww=W/names.length,x0=k*ww;c.save();c.translate(x0+ww*.06,H*.39);c.fillStyle='#5a3920';c.fillRect(-8,-8,px*1.4+16,H);c.fillStyle=c.createPattern(dwoodT.image,'repeat');c.fillRect(0,0,px*1.4,H);c.fillStyle='#9cc3cf';c.fillRect(px*.25,H*.07,px*.9,H*.2);c.fillStyle='rgba(255,255,255,.3)';c.beginPath();c.moveTo(px*.35,H*.27);c.lineTo(px*.75,H*.07);c.lineTo(px*.95,H*.07);c.lineTo(px*.55,H*.27);c.fill();c.restore();for(let j=0;j<2;j++){const x=x0+ww*.42+j*ww*.28,yw=H*.35,q=ww*.25,h=H*.36;c.fillStyle='#8a867a';c.fillRect(x-6,yw-6,q+12,h+12);const g=c.createLinearGradient(0,yw,0,yw+h);g.addColorStop(0,'#8fb7c4');g.addColorStop(1,'#4d6f78');c.fillStyle=g;c.fillRect(x,yw,q,h);c.fillStyle='rgba(255,255,255,.16)';c.beginPath();c.moveTo(x+q*.1,yw+h);c.lineTo(x+q*.4,yw);c.lineTo(x+q*.6,yw);c.lineTo(x+q*.3,yw+h);c.fill();c.fillStyle='#d9d6cc';c.fillRect(x+q/2-4,yw,8,h)}})});
 const sp=(w,z,nm)=>{plane(w,HH,Std({map:side(w,nm),roughness:.7}),[C0,HH/2,z],[0,PI/2,0]);box('#8a8474',[C0-1.2,HH/2,z],[2.2,HH,w-.5],scene)};sp(ZF-E0,(E0+ZF)/2,[]);sp(E1-ZB,(ZB+E1)/2,[]);
 const endT=(s,col)=>tex(512,512,(c,W,H)=>{c.fillStyle=CRE;c.fillRect(0,0,W,H);c.save();c.beginPath();c.rect(0,H*.735,W,H*.265);c.clip();c.scale(.18,.18);c.fillStyle=c.createPattern(tileT.image,'repeat');c.fillRect(0,0,9999,9999);c.restore();c.fillStyle='#5a3920';c.fillRect(W*.27,H*.33,W*.46,H);c.fillStyle=c.createPattern(dwoodT.image,'repeat');c.fillRect(W*.29,H*.35,W*.42,H);c.fillStyle='#3a2414';c.fillRect(W*.495,H*.35,W*.01,H);c.fillStyle=col;c.fillRect(W*.22,H*.14,W*.56,H*.13);c.fillStyle='#fff8e6';c.font=`${H*.09|0}px ${FNT}`;c.textAlign='center';c.textBaseline='middle';c.fillText(s,W/2,H*.21)});
 plane(C1-C0+.6,HH,Std({map:endT('廁　所','#2f6f86')}),[(C0+C1)/2,HH/2,E0],[0,0,0]);plane(C1-C0+.6,HH,Std({map:endT('樓　梯','#3a7a54')}),[(C0+C1)/2,HH/2,E1],[0,PI,0]);
 for(const[s,z]of[['三年二班',B[0]-.3],['三年二班',A[1]+.3]]){const t=tex(256,96,(c,W,H)=>{c.fillStyle='#24513f';c.fillRect(0,0,W,H);c.strokeStyle='#d8c27a';c.lineWidth=4;c.strokeRect(6,6,W-12,H-12);c.fillStyle='#fff8e6';c.font='50px '+FNT;c.textAlign='center';c.textBaseline='middle';c.fillText(s,W/2,H/2+3)}),m=Std({map:t,roughness:.4});plane(.9,.34,m,[C0+.55,3.05,z+.026],[0,0,0]);plane(.9,.34,m,[C0+.55,3.05,z-.026],[0,PI,0]);rb('#24513f',[C0+.55,3.05,z],[.94,.38,.045],scene)}
 const pw=new Mix();pw.add(new T.BoxGeometry(.2,1,E1-E0),'#e8ddc2',[C1+.1,.5,(E0+E1)/2]);pw.to(scene,WALL);rb('#8c3b2a',[C1+.1,1.04,(E0+E1)/2],[.34,.09,E1-E0],scene,.03);
 for(let z=E0+3;z<E1;z+=5.2){const p=new Mix();p.add(rbox(.42,3.7,.42,.03),'#e8ddc2',[C1-.2,1.85,z]);p.add(rbox(.45,1,.45,.03),GRN,[C1-.2,.5,z]);p.to(scene,WALL);blocks.push([C1-.2,z,.21,.21,1])}
 for(let z=E0+3;z<E1;z+=6){rb('#d6d3c8',[C0+2,3.6,z],[.3,.08,1.7],scene,.02,false);box(LAMP,[C0+2,3.55,z],[.18,.03,1.6],scene,false)}
 // 雜物
 const prop=(x,z,w,d,h,c,m=10)=>{const g=grp(x,z);rb(c,[0,h/2,0],[w,h,d],g,.03);foot.push([x,z,w/2,d/2]);phys(g,m,h/2,[[w/2,h/2,d/2,h/2]]);return g};
 for(const z of[-13.2,12.8]){const G=grp(C1-.3,z),g=new T.Group(),m=new Mix();g.rotation.y=PI;G.add(g);foot.push([C1-.3,z,.2,1]);for(const y of[.03,.45,.88])m.add(rbox(.4,.05,2,.01),0,[0,y,0]);for(const q of[-1,0,1])m.add(rbox(.4,.9,.05,.01),0,[0,.45,q*.97]);m.add(rbox(.03,.9,2,.01),0,[-.19,.45,0]);m.to(g,WOOD);const s=new Mix();for(let i=0;i<14;i++)s.add(rbox(.24,.1,.1,.04),['#b23a30','#ece8df','#2f5f86','#2b2b2e'][i%4],[.03,.11+(i>6?.42:0),-.82+(i%7)*.27]);s.to(g,CLOTH);phys(G,20,.45,[[.2,.45,1,.45]])}
 ['#3f7f56','#2f6f94','#b5483a'].forEach((c,i)=>{const g=prop(C1-.5,-17-i*.66,.5,.54,.86,c,6);rb('#33383a',[0,.88,0],[.54,.07,.58],g,.03)});
 {const G=prop(C1-.38,-19.4,.5,.7,1.35,Std({color:'#c4ccce',metalness:.75,roughness:.3}),24),g=new T.Group();g.rotation.y=PI;G.add(g);rb('#22313a',[.255,1.08,0],[.02,.26,.5],g,.01);rb('#8f999c',[.27,.8,0],[.1,.04,.5],g,.01)}
 for(const z of[ZB-4.6,-6.4,14.6,-1.2]){const g=grp(C1-.62,z),p=new Mix();p.add(new T.CylinderGeometry(.24,.17,.42,24),'#a5583a',[0,.21,0]);p.add(new T.TorusGeometry(.235,.03,8,24),'#b8694a',[0,.42,0],[PI/2,0,0]);p.add(new T.CylinderGeometry(.21,.21,.02,20),'#4a3322',[0,.41,0]);for(let i=0;i<34;i++){const a=i*2.4,h=i/34;p.add(new T.SphereGeometry(.19,8,6),['#3f7a3c','#5c9a4b','#79b35c'][i%3],[Math.sin(a)*(.27-.16*h),.5+h*.65,Math.cos(a)*(.27-.16*h)],[.6*Math.cos(a),a,.5],[.42,.12,1])}p.to(g,CLOTH);foot.push([C1-.62,z,.24,.24]);phys(g,5,.35,[[.2,.22,.2,.22],[.22,.4,.22,.84]])}
 {const m=new Mix();m.add(new T.CylinderGeometry(.085,.085,.42,20),'#b5281e',[C0+.14,.8,1.6]);m.add(new T.SphereGeometry(.085,16,10),'#b5281e',[C0+.14,1.01,1.6]);m.add(rbox(.05,.1,.05,.01),'#222222',[C0+.14,1.12,1.6]);m.to(scene,PAINT)}
}
/* ---------- 窗外 ---------- */
{const sky=tex(2048,512,(c,W,H)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#3f8fd0');g.addColorStop(.42,'#8cc6ea');g.addColorStop(.56,'#dff0f3');g.addColorStop(1,'#c5dcc0');c.fillStyle=g;c.fillRect(0,0,W,H);for(let i=0;i<13;i++){const x=R()*W,y=H*rnd(.2,.47),s=rnd(.6,1.5);for(let k=0;k<34;k++){const a=rnd(-110,110)*s,b=-Math.abs(rnd(0,46))*(1-Math.abs(a)/(130*s))*s,r=rnd(14,34)*s,q=c.createRadialGradient(x+a,y+b,1,x+a,y+b,r);q.addColorStop(0,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(x+a-r,y+b-r,r*2,r*2)}}});
 const s=new T.Mesh(new T.SphereGeometry(110,32,20),new T.MeshBasicMaterial({map:sky,side:T.BackSide,toneMapped:false}));s.position.y=-4;scene.add(s);
 const gt=tex(1024,1024,(c,W,H)=>{c.fillStyle='#7faa58';c.fillRect(0,0,W,H);speck(c,W,H,5000,['#6b9549','#95bd68','#86ad5c'],2,7);c.strokeStyle='#b5583f';c.lineWidth=92;c.beginPath();c.ellipse(W*.68,H/2,W*.12,H*.3,0,0,7);c.stroke();c.strokeStyle='#f2e8da';c.lineWidth=2.5;for(const k of[-30,-10,10,30]){c.beginPath();c.ellipse(W*.68,H/2,W*.12+k,H*.3+k,0,0,7);c.stroke()}});
 plane(200,200,new T.MeshLambertMaterial({map:gt}),[0,-3.7,0],[-PI/2,0,0]);
 const lf=new T.IcosahedronGeometry(1,5),p=lf.attributes.position,col=[],k=new T.Color();for(let i=0;i<p.count;i++){V0(p,i)}function V0(p,i){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.13*Math.sin(x*9+y*4)*Math.cos(z*8-y*5)+.09*Math.sin(x*21+z*17+y*13)+.045*Math.sin(x*43-y*37+z*31);p.setXYZ(i,x*n,y*n,z*n);k.set('#3b6b34').lerp(new T.Color('#a5c765'),clamp(y*.55+.42+.18*Math.sin(x*15+z*13),0,1));col.push(k.r,k.g,k.b)}lf.setAttribute('color',new T.Float32BufferAttribute(col,3));{const N=lf.attributes.normal,v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);v.x+=.28*Math.sin(v.y*19+v.z*7);v.y+=.28*Math.sin(v.z*17+v.x*9);v.z+=.28*Math.sin(v.x*18+v.y*8);v.normalize();N.setXYZ(i,v.x,v.y,v.z)}}
 const tr=new Mix(),LF=weld(lf),LV=[0,1,2,3].map(()=>new Mix());const tree=(x,z,s)=>{const lv=LV[(x>0?2:0)+(z>CZ?1:0)];tr.add(new T.CylinderGeometry(.16,.28,4.4,9),'#6d5138',[x,-1.6,z],[0,0,.03],[s,s,s]);for(let q=0;q<5;q++)lv.add(LF,0,[x+Math.sin(q*2.1)*1.15*s,.9*s+q*.42*s-.2,z+Math.cos(q*2.1)*1.15*s],[q,q*2,0],[1.3*s,1.05*s,1.3*s])};
 for(let i=0;i<7;i++)tree(-RX-6-(i%3)*2.4,ZF-3+i*4.1,1+.12*(i%3));for(let i=0;i<8;i++)tree(C1+6+(i%3)*2.2,E0+1+i*5.8,1+.1*(i%3));tr.to(scene,CLOTH,false);{const m=Std({vertexColors:true,roughness:.95});for(const q of LV)q.to(scene,m,false)}
 const bt=tex(1024,320,(c,W,H)=>{c.fillStyle='#d9c69c';c.fillRect(0,0,W,H);speck(c,W,H,2500,['#cbb68a','#e6d5b0'],2,8);for(let r=0;r<3;r++){c.fillStyle='#a9744a';c.fillRect(0,r*106+88,W,12);c.fillStyle='rgba(60,40,20,.25)';c.fillRect(0,r*106+100,W,7);for(let i=0;i<14;i++){const g=c.createLinearGradient(0,r*106+18,0,r*106+74);g.addColorStop(0,'#4d7386');g.addColorStop(1,'#9fc4cf');c.fillStyle=g;c.fillRect(i*73+12,r*106+18,50,56);c.fillStyle='#e6e0cf';c.fillRect(i*73+35,r*106+18,4,56)}}});
 const bm=new T.MeshLambertMaterial({map:bt});plane(80,17,bm,[70,4.6,0],[0,-PI/2,0]);plane(60,14,bm,[-46,3,4],[0,PI/2,0]);
}
// 實心區域：[中心x, 中心z, 半寬, 半深, 是否擋粉筆]
const rect=(a,b,c,d,t=1)=>blocks.push([(a+b)/2,(c+d)/2,(b-a)/2,(d-c)/2,t]);
rect(-20,-RX,E0-6,E1+6);rect(-20,C0,E0-6,ZF);rect(-20,C0,ZB,E1+6);rect(C1,C1+6,E0-6,E1+6);rect(-20,C1+6,E0-8,E0);rect(-20,C1+6,E1,E1+8);rect(RX,C0,ZF,DOORS[0][0]);rect(RX,C0,DOORS[0][1],DOORS[1][0]);rect(RX,C0,DOORS[1][1],ZB);rect(-RX+1.6,RX-1.6,ZB-.46,ZB,0);
for(const b of blocks){const w=new CN.Body({mass:0,shape:new CN.Box(new CN.Vec3(b[2],b[4]?3:.48,b[3]))});w.position.set(b[0],b[4]?3:.48,b[1]);world.addBody(w)}
{const w=new CN.Body({mass:0,shape:new CN.Box(new CN.Vec3(STW,STH/2,STD/2))});w.position.set(0,STH/2,ZF+STD/2);world.addBody(w)}

/* ---------- 可選學生：外型、頭髮、新魚 ---------- */
// 顏色取自制服實品照（附中是校規的 Pantone 2707C／296C），直接填布料的顏色，畫面上的色度就會吻合
// 制服參考五所知名高中的配色（不放校徽、校名）：建中卡其、北一女綠衫配黑褲裙、師大附中水藍配藏青、景美女中黃衫配黑褲裙、內湖高中咖啡細條紋配咖啡色長褲
const RL_LOOK=[
 {hero:1,skin:'#f0c29a',hair:'#2b1d18',shirt:'#c4bcaa',pants:'#c4bcaa',lp:1,shoe:'#23211f',style:0},
 {hero:1,rl:1,girl:1,seed:3,hgt:1,skin:'#e9b68e',hair:'#5c2f1b',brow:'#45220f',shirt:'#1f6a5c',pants:'#24252a',shoe:'#f3f2ee',style:'rl_pony',tieC:'#ff7a2e',eye:'#4a2a1a',build:.98,arm:.94,cul:'#24252a'},
 {hero:1,rl:2,seed:5,hgt:1.07,skin:'#d79a6c',hair:'#1f1b1d',brow:'#1a1516',shirt:'#c4d7ee',pants:'#061c2d',shoe:'#23252b',style:'rl_flat',eye:'#2a1a12',build:1.2,arm:1.26,sq:1,hs3:[.108,.12,.115],nose:.11,lp:1},
 {hero:1,rl:3,girl:1,seed:8,hgt:.95,skin:'#f8dcc2',hair:'#2f2c4a',brow:'#2f2c4a',shirt:'#f2e985',pants:'#24252a',shoe:'#f3f2ee',style:'rl_bob',glasses:true,glC:'#c23f5a',eye:'#3a3060',build:.95,arm:.92,cul:'#24252a'},
 // 操雲：高、厚實的宅男學生——蓬鬆黑短髮、粗平眉、眼神平靜、上粗下細的方框眼鏡；細條紋短袖襯衫、咖啡色長褲、後背包
 {hero:1,rl:4,seed:11,hgt:1.06,skin:'#f0c3a0',hair:'#1b1614',brow:'#1f1815',bw:25,calm:1,lip:'#cf7468',shirt:'#f3f1ec',pants:'#4b3528',shoe:'#dfe5ea',style:'rl_crop',glasses:true,half:1,glC:'#36474d',glR:'#d99f80',eye:'#1d1310',build:1.17,arm:1.12,belly:.015,bl:.028,hs3:[.108,.124,.117],nose:.125,lp:1,pin:'#b07a5c'},
 // 匹木予：冷靜可靠的女生——黑髮、齊瀏海、兩條辮子垂到胸前、眼神平靜；中山女高白襯衫配黑褲裙
 {hero:1,rl:5,girl:1,seed:14,hgt:.99,skin:'#f3d0b0',hair:'#1d1a20',brow:'#1d1a20',bw:13,calm:1,lip:'#c96f66',shirt:'#f2f4f1',pants:'#24252a',shoe:'#1c1d20',style:'rl_braid',eye:'#2a1c18',build:1.05,arm:1.02,cul:'#24252a'}];
let rlBl=0; // 目前這個人的肚子凸出多少（上衣輪廓和貼在上面的配件一起往前）
// 上衣輪廓：依體型縮放，後面的配件都貼著這個曲面長
function rl_rings(o,F,c){const d=shadeC(c,-.1);return[[.783,.128,.106,0,0,d],[.775,.149,.128,0,0,shadeC(c,-.05)],[.785,.151,.13],[.84,.1455,.121],[.9,.1445,.1155],[1,.147,.111,0,.002],[1.09,.148,.1],[1.135,.128,.087,0,-.004],[1.165,.09,.072,0,-.006],[1.195,.054,.056,0,-.004]].map(r=>{const q=rlBl*Math.exp(-Math.pow((r[0]-.86)/.12,2));return[r[0],r[1]*F+q*.35,r[2]*F+q*.8,0,(r[4]||0)+q*.55,r[5]||c]})}
// 曲面上的點：y 高度、a 方位（0=正面）、f 往外浮出多少
function rl_on(F,y,a,f=0){const L=rl_rings({},F,'#ffffff').slice(1);let i=0;while(i<L.length-2&&L[i+1][0]<y)i++;const A=L[i],B=L[i+1],t=clamp((y-A[0])/(B[0]-A[0]),0,1),m=k=>A[k]+(B[k]-A[k])*t,s=Math.sin(a),c=Math.cos(a);return[s*(m(1)*1.01+f),y,m(4)+c*(m(2)*1.01+f),s,.12,c]}
const rl_band=(m,F,c,P,w,th,f=.004)=>{const L=[];for(let i=0;i<P.length-1;i++)for(let k=0;k<5;k++){const u=k/5,p=P[i],q=P[i+1];L.push(rl_on(F,p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,f))}L.push(rl_on(F,...P[P.length-1],f));const g=new Mix();rl_tape(g,c,L,w,th);m.add(g.geo(),0)};
// 等寬的帶子（領口、背帶、毛巾）
function rl_tape(m,c,L,w,th,seg=8){const n=L.length,p=[],ix=[],uv=[],A=new T.Vector3(),N=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3();for(let i=0;i<n;i++){const a=L[Math.max(0,i-1)],b=L[Math.min(n-1,i+1)],o=L[i],W=typeof w=='function'?w(i/(n-1)):w;A.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();N.set(o[3],o[4],o[5]).normalize();C.crossVectors(A,N).normalize();D.crossVectors(C,A);for(let k=0;k<seg;k++){const q=(k+.5)/seg*PI*2,u=Math.sign(Math.cos(q))*Math.pow(Math.abs(Math.cos(q)),.6)*W,v=Math.sign(Math.sin(q))*Math.pow(Math.abs(Math.sin(q)),.6)*th;p.push(o[0]+C.x*u+D.x*v,o[1]+C.y*u+D.y*v,o[2]+C.z*u+D.z*v);uv.push(k/seg,i/n);if(i<n-1){const e=i*seg+k,f=i*seg+(k+1)%seg;ix.push(e,e+seg,f,f,e+seg,f+seg)}}}
 for(const j of[0,n-1]){const o=p.length/3,b=L[j];p.push(b[0],b[1],b[2]);uv.push(.5,.5);for(let k=0;k<seg;k++)j?ix.push(o,j*seg+k,j*seg+(k+1)%seg):ix.push(o,(k+1)%seg,k)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();m.add(g,c)}
function rl_torso(t,tor,o,F){rlBl=o.bl||0;const sh=o.shirt,g=loft(smR(rl_rings(o,F,sh),5),44,.016),p=g.attributes.position,put=(m,G,C,y,a,f,r=[0,0,0])=>{const q=rl_on(F,y,a,f);m.add(G,C,[q[0],q[1],q[2]],[r[0],a+r[1],r[2]])};
 // 穿褲裙的把下襬紮進去
 if(o.cul){for(let i=0;i<p.count;i++){const k=1-.2*(1-sst(.82,.89,p.getY(i)));p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}g.computeVertexNormals()}
 if(o.pin)plaid(tor,m=>m.add(g,0),10,.3,STRP);else t.add(g,0);
 // 襯衫領、門襟、釦子、左胸口袋
 for(const s of[-1,1]){const L=[];for(let i=0;i<=9;i++){const a=PI-(PI-.16)*i/9;L.push(rl_on(F,1.176-.03*Math.pow(i/9,3),a*s,.006+.007*Math.sin(i/9*PI)))}rl_tape(t,shadeC(sh,.02),L,u=>.019*(.62+.5*u),.007)}
 const y0=o.cul?.87:.795;rl_band(t,F,shadeC(sh,-.035),[0,.25,.5,.75,1].map(u=>[y0+(1.135-y0)*u,0]),.013,.004,.002);for(let i=0;i<5;i++)put(t,new T.SphereGeometry(.0075,8,6),o.cul?shadeC(sh,-.12):'#f4f1ea',1.105-i*(o.cul?.05:.06),0,.007);
 put(t,rbox(.07,.066,.01,.004),shadeC(sh,-.03),1.01,.62,.002);put(t,rbox(.07,.012,.013,.004),shadeC(sh,-.065),1.04,.62,.004);
 if(o.rl==4)for(const s of[-1,1]){rl_band(t,F,'#26314f',[[.85,s*1.25],[.93,s*.98],[1.02,s*.86],[1.1,s*.86],[1.165,s*1.05]],.019,.009,.01);put(t,rbox(.044,.016,.012,.004),'#c9ced6',.985,s*.9,.018)}}
// 七分寬褲：兩條很寬的褲管在正中間靠在一起，站著看像中長裙，跨步、出招才看得出是褲子
// 每條褲管是一整片布，從腰到小腿；膝蓋彎的時候由 cuStep 順著彎，不會斷成兩截
const CU_T=.035,CU_H=-.5,CU_K=.355,CU_N=24;
function rl_culotte(k,c,F){k.cu=[];
 // 褲管裡看不到的大腿拿掉、小腿上半縮細，大動作時才不會穿出來
 for(const l of[k.lL,k.lR]){const t=l.children.find(o=>o.isMesh);if(t){l.remove(t);t.geometry.dispose()}}for(const n of[k.kL,k.kR]){const p=n.children.find(o=>o.isMesh).geometry.attributes.position;for(let i=0;i<p.count;i++){const f=1-.75*sst(-.155,-.09,p.getY(i));p.setX(i,p.getX(i)*f);p.setZ(i,p.getZ(i)*f)}}
for(const[l,s]of[[k.lL,-1],[k.lR,1]]){const n=16,S=56,g=new T.BufferGeometry(),P=[],C=[],I=[],A=new T.Color(),D=new T.Color(shadeC(c,-.05)),B=new T.Color(c),mid=-s*.072*F;
  const ring=(y,u,q,f)=>{const out=(.081+.062*Math.pow(u,.85))*F*q,dz=(.133+.028*u)*F*q,ov=.006+.02*Math.pow(1-u,1.5);for(let i=0;i<S;i++){const t=i/S*PI*2,sn=Math.sin(t),cs=Math.cos(t),o=sn*s>0,pl=i%4,am=(.02+.075*u),v=pl==0?1-am:pl==2?1+am*.35:1-am*.25;
    // 外側是圓的，靠中間那一側前後拉平，兩條褲管才接得起來
    let x,z;if(o){x=mid+s*(.072*F+Math.abs(sn)*out);z=cs*dz}else{x=mid+s*(.072*F+ov)*(1-Math.pow(Math.abs(sn),1.1))-s*ov;z=Math.sign(cs)*Math.pow(Math.abs(cs),.26)*dz}
    const w=o||Math.abs(sn)<.9?v:1;P.push(o?mid+s*.072*F+(x-mid-s*.072*F)*w:x,y,z*w);A.copy(pl==0?D:B).multiplyScalar(f*(pl==0?.5:1));C.push(A.r,A.g,A.b)}};
  const R=[];for(let i=0;i<=n;i++){const u=i/n;R.push([CU_T+(CU_H-CU_T)*u,u,1,1])}R.push([CU_H-.004,1,.975,.8],[CU_H+.02,1,.955,.45],[CU_H+.16,.72,.95,.3]);R.forEach(r=>ring(...r));
  for(let j=1;j<R.length;j++)for(let i=0;i<S;i++){const a=(j-1)*S+i,b=(j-1)*S+(i+1)%S;I.push(a,a+S,b,b,a+S,b+S)}
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();const M_=new Mix();M_.add(g,0);const m=M_.to(l,CLOTH);m.frustumCulled=false;k.cu.push({m,s,l,kn:s<0?k.kL:k.kR,b:Float32Array.from(m.geometry.attributes.position.array),n:Float32Array.from(m.geometry.attributes.normal.array),w:0,v:0,r:0,z:new Float32Array((CU_N+1)*3)})}
 const b=new Mix();b.add(loft([[.7,.12*F,.1*F,0,.002,c],[.72,.15*F,.128*F,0,.002,c],[.8,.153*F,.13*F,0,.002,c],[.838,.15*F,.127*F,0,.003,c],[.842,.154*F,.131*F,0,.003,shadeC(c,.03)],[.872,.152*F,.128*F,0,.003,shadeC(c,.03)],[.876,.138*F,.114*F,0,.003,c]],36),0);b.to(k.body,CLOTH)}
// 組好之後再補的細節：手臂粗細、護腕、貼布、髮夾
function rl_extra(k,o,F){const s_=o.arm||1;for(const g of[k.aL,k.aR,k.eL,k.eR])for(const m of g.children)if(m.isMesh)m.geometry.scale(s_,1,s_);
 const on=(p,f,m=CLOTH)=>{const q=new Mix();f(q);q.to(p,m)},cuff=(p,y,r,h,c)=>on(p,m=>m.add(loft([[y,r*.9,r*.95,0,0,c],[y-.004,r*1.08,r*1.14,0,0,c],[y-h+.004,r*1.02,r*1.08,0,0,c],[y-h,r*.88,r*.93,0,0,c]],16),0));
 const tr=shadeC(o.shirt,-.045);for(const a of[k.aL,k.aR]){on(a,m=>m.add(loft([[-.128,.0665*s_,.0705*s_,0,0,tr],[-.132,.0695*s_,.0735*s_,0,0,tr],[-.152,.0695*s_,.0735*s_,0,0,tr],[-.156,.06*s_,.064*s_,0,0,tr]],18,.01),0));
  if(o.pin)plaid(a,m=>m.add(loft([[.026,.046,.051],[-.004,.0565,.0605],[-.07,.0615,.0655],[-.128,.0668,.0708]].map(q=>[q[0],q[1]*s_,q[2]*s_]),24,.02),0),4,.3,STRP)}
 if(o.cul)rl_culotte(k,o.cul,F);
 if(o.rl==1){cuff(k.eL,-.125,.034,.045,'#ff7a2e');cuff(k.eR,-.125,.034,.045,'#ff7a2e')}
 if(o.rl==2){cuff(k.eL,-.13,.043,.03,'#23252b');on(k.eR,m=>{for(let i=0;i<3;i++)m.add(loft([[-.12-i*.014,.041,.0435,0,0,'#f3e4c4'],[-.124-i*.014,.0435,.046,0,0,'#f3e4c4'],[-.135-i*.014,.042,.045,0,0,'#f3e4c4']],16),0)});on(k.hd,m=>{m.add(rbox(.3,.12,.05,.05),'#f2cfa4',[.53,-.44,.80],[.12,.55,.45]);m.add(rbox(.1,.105,.058,.03),'#fdeccf',[.53,-.44,.803],[.12,.55,.45])},PAINT)}
 if(o.rl==4)on(k.tor,m=>{const z=-.115*F;m.add(rbox(.27,.36,.13,.05),'#26314f',[0,.985,z-.075]);m.add(rbox(.21,.17,.05,.03),'#35456d',[0,.9,z-.15]);m.add(rbox(.2,.012,.054,.004),'#f28c28',[0,.985,z-.15]);m.add(new T.TorusGeometry(.035,.009,7,14,PI),'#1c1f25',[0,1.165,z-.07]);for(const s of[-1,1])m.add(rbox(.03,.13,.08,.014),'#35456d',[s*.145,.9,z-.075]);m.add(cyl(.026,.026,.12,14),'#7fc4e8',[.152,.95,z-.075])});
 if(o.rl==3)on(k.hd,m=>{for(const[y,a]of[[.44,.0],[.3,-.12]])m.add(rbox(.07,.07,.36,.03),'#f2b52a',[.93,y,.5],[.35+a,-.42,0])},PAINT)}
// 三種新髮型
function rl_hair(st,{m,c,c2,cap,ring,J}){
 if(st=='rl_pony'){cap(.46,.02,-.42);ring(8,-.95,.9,.3,1.13,.19,.08,.35);for(const s of[-1,1]){strand(m,c2,s*1.02,.55,s*1.3,2.5,.13,.06);strand(m,c,s*1.25,.6,s*1.45,2.05,.13,.03)}
  const Y=.86,Z=-.74;for(let i=0;i<21;i++){const a=PI*.42+i/20*PI*1.16,L=[],p0=1.05+1.0*Math.sin((i/20)*PI);for(let j=0;j<8;j++){const t=j/7,ph=p0+(.7-p0)*t,A=a+(PI-a)*t*t,r=1.06+.05*Math.sin(PI*t);L.push([Math.sin(ph)*Math.sin(A)*r,Math.cos(ph)*r,Math.sin(ph)*Math.cos(A)*r,Math.sin(ph)*Math.sin(A),Math.cos(ph),Math.sin(ph)*Math.cos(A)])}sweep(m,i%2?c2:c,L,.15,.07)}
  ring(6,-1.2,1.2,.1,.62,.24,.05);m.add(new T.TorusGeometry(.17,.075,9,18),'#ff7a2e',[0,Y,Z],[.85,0,0]);
  for(let i=0;i<9;i++){const a=i/9*PI*2,w=i==8?0:1,L=[];for(let j=0;j<10;j++){const t=j/9,f=Math.sin(PI*Math.min(1,.06+t*1.02))*.23*w,x=Math.sin(a)*f*1.25+.05*Math.sin(t*3+i),y=Y+.2+.42*Math.sin(Math.min(1,t*2.1)*PI*.5)*(1-t*.3)-2.75*Math.pow(t,1.6),z=Z-.2-.62*Math.sin(Math.min(1,t*1.5)*PI*.5)-.5*Math.pow(Math.max(0,t-.5)*2,2)+.2*Math.sin(PI*t)+Math.cos(a)*f;L.push([x,y,z,Math.sin(a)*w,.1,Math.cos(a)*w-(w?0:1)])}sweep(m,i%2?c2:c,L,.22,.15,7)}return 1}
 if(st=='rl_flat'){const g=new T.SphereGeometry(1,40,34),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const A=Math.atan2(x,z),a=Math.abs(A),lim=a<.75?.46:a<1.75?.46-.46*(a-.75):-.42*Math.min(1,(a-1.75)/.6);if(y>lim){const q=Math.hypot(x,z),u=sst(.12,.6,y),f=1.035*(1-u)+u/Math.pow(Math.pow(q/1.05,5)+Math.pow(Math.max(0,y)/1.2,5),.2),w=1+.012*Math.sin(A*22)*(1-u);x*=f*w;z*=f*w;y=y*f+(y>.6?.018*Math.sin(x*13)*Math.cos(z*12):0)}else{x*=.86;y*=.86;z*=.86}p.setXYZ(i,x,y,z)}g.computeVertexNormals();m.add(g,c);
  for(let i=0;i<34;i++){const a=i*2.4,q=.84*Math.sqrt(i/33),x=Math.sin(a)*q,z=Math.cos(a)*q;tuft(m,i%2?c2:c,[x,1.05-.1*Math.pow(q,5),z],[x*.16,1,z*.16+.03],.24+.035*J(i),.15,0,.9)}
  for(let i=0;i<9;i++){const a=(i-4)*.2;tuft(m,i%2?c2:c,[Math.sin(a)*.93,.5,Math.cos(a)*.9],[Math.sin(a)*.1,1,.1],.66+.02*J(i),.13,0,.7)}return 1}
 // 操雲：又厚又蓬的短髮，瀏海短短的蓋到額頭上緣，兩側蓬到耳朵上方
 if(st=='rl_crop'){cap(.52,.04,-.5);for(let i=0;i<15;i++){const a=-1.02+i*.146;strand(m,i%2?c2:c,a*.85-.22,.16,a+.05*J(i),1.04+.05*J(i,2)+.08*Math.abs(a),.18,.11,1.1)}for(let i=0;i<9;i++)strand(m,i%2?c:c2,-.9+i*.22,.05,-.8+i*.2+.08*J(i),.82+.05*J(i,2),.21,.2,1.1);
  for(const s of[-1,1]){ring(5,s*1.05,s*1.85,.3,1.36,.23,.13,0,1.1);ring(4,s*1.2,s*1.75,.75,1.52,.16,.07,0,1.06)}ring(9,PI*.55,PI*1.45,.45,1.95,.26,.15,0,1.08);ring(9,PI*.45,PI*1.55,.1,1.25,.29,.17,.25,1.1);for(let i=0;i<7;i++)strand(m,i%2?c:c2,i*.9,.03,i*.9+.45,.72,.25,.15,1.12);return 1}
 // 匹木予：齊瀏海＋兩條麻花辮，從耳後繞到胸前
 if(st=='rl_braid'){cap(.44,-.1,-.6);for(let i=0;i<13;i++){const a=-.84+i*.14;strand(m,i%2?c2:c,a*.6,.18,a,1.2+.02*J(i),.15,.04)}ring(10,PI*.55,PI*1.45,.2,1.95,.26,.08,0,1.07);
  for(const s of[-1,1]){ring(5,s*.95,s*1.75,.25,1.7,.2,.05,0,1.06);const P=t=>[s*(.92+.3*Math.sin(t*PI*.55)),-.42-1.75*t,-.28+.95*Math.sin(t*PI*.5)],n=9;for(let i=0;i<n;i++){const t=i/n,q=P(t),w=.2*(1-.32*t);for(const e of[-1,1])m.add(new T.SphereGeometry(1,12,9),e>0?c:c2,[q[0]+e*w*.42,q[1]-(e>0?.07:0),q[2]+.02*e],[.15,0,e*.62],[w*.78,w*.95,w*.72])}
   const e=P(1);m.add(new T.TorusGeometry(.085,.05,8,16),'#2f5f9e',[e[0],e[1]+.02,e[2]],[PI/2,0,0]);m.add(new T.ConeGeometry(.12,.34,9),c,[e[0],e[1]-.17,e[2]],[PI,0,0])}return 1}
 if(st=='rl_bob'){cap(.42,-.12,-.72);
  for(let i=0;i<10;i++){const a=-.86+i*.19;strand(m,i%2?c2:c,a*.55,.2,a,1.27+.03*J(i),.16,.03)}
  for(const s of[-1,1])for(let i=0;i<5;i++){const a=s*(1.08+i*.16),L=[];for(let j=0;j<9;j++){const t=j/8,ph=.3+t*1.35,f=Math.min(ph,1.45),d=Math.max(0,(t-.55)/.45),r=1.07+.09*Math.sin(PI*Math.min(1,t*1.1))-.12*d*d;L.push([Math.sin(f)*Math.sin(a)*r,Math.cos(f)*r-d*.78,Math.sin(f)*Math.cos(a)*r+d*(i<2?.1:0),Math.sin(f)*Math.sin(a),Math.cos(f)*.8,Math.sin(f)*Math.cos(a)])}sweep(m,i%2?c2:c,L,.19,.09)}
  for(let i=0;i<13;i++){const a=PI*.58+i/12*PI*.84,L=[];for(let j=0;j<9;j++){const t=j/8,ph=.25+t*1.45,f=Math.min(ph,1.5),d=Math.max(0,(t-.5)/.5),r=1.07+.12*Math.sin(PI*Math.min(1,t*1.05))-.2*d*d;L.push([Math.sin(f)*Math.sin(a)*r,Math.cos(f)*r-d*.8,Math.sin(f)*Math.cos(a)*r,Math.sin(f)*Math.sin(a),Math.cos(f)*.8,Math.sin(f)*Math.cos(a)])}sweep(m,i%2?c2:c,L,.2,.1)}
  ring(9,0,PI*1.78,.05,.95,.27,.05,.2);return 1}
 return 0}
/* 新魚：白帶魚（細長像刀）、旗魚（長吻＋帆，像重劍）、飛魚（大胸鰭，像短刀）；咬痕座標換算到吳郭魚的大小，沿用同一套破損 */
function rl_fish(f){const R_=f.id=='ribbon',S_=f.id=='sail',X0=R_?-.56:S_?-.45:-.42,L=R_?1.46:S_?.98:.78,h=f.h,g=new T.Group(),N=40,S=24,rings=[],ax=x=>(x-X0)/L;
 const pr=u=>R_?h*(u<.72?.16+.84*Math.pow(u/.72,.62):Math.sqrt(Math.max(.0004,1-Math.pow((u-.72)/.285,2.2)))):S_?h*Math.pow(Math.sin(PI*Math.pow(clamp(u,.004,.996),.8)),.85)*(1-.08*u)+.012:h*Math.pow(Math.sin(PI*Math.pow(clamp(u,.004,.996),.86)),.7)+.006,wd=R_?.36:S_?.5:.72,cy=x=>R_?.05*Math.pow(clamp(ax(x),0,1),2)-.012:0;
 for(let i=0;i<=N;i++){const u=i/N,r=Math.max(.004,pr(u));rings.push([X0+u*L,r*wd,r])}
 const geo=loft(rings,S);geo.rotateY(PI/2);geo.rotateZ(-PI/2);{const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+cy(p.getX(i)))}geo.computeVertexNormals();
 const p=geo.attributes.position,col=[],uv=[],A=new T.Color(f.c),B=new T.Color(f.b),G=new T.Color('#141c2a'),H=new T.Color(R_?'#5fa9e6':S_?'#4fc0f5':'#7fe0f0'),c=new T.Color();
 for(let i=0;i<p.count;i++){const x=p.getX(i),u=ax(x),y=(p.getY(i)-cy(x))/Math.max(.02,pr(clamp(u,.01,.99))),z=p.getZ(i);if(R_){c.copy(B).lerp(A,clamp(y*1.1-.25,0,1));c.lerp(H,.55*Math.exp(-Math.pow((y-.3)/.13,2)))}else if(S_){c.copy(A).lerp(B,clamp(.3-y*1.9,0,1));if(y>-.28)c.lerp(H,.75*Math.pow(Math.max(0,Math.sin(x*42)),6)*(1-clamp(y,0,1)*.5))}else{c.copy(A).lerp(B,clamp(.42-y*2.6,0,1));c.lerp(H,.6*Math.exp(-Math.pow((y-.12)/.14,2)))}
  const gl=R_?.62:S_?.27:.17;if(Math.abs(x-gl+.03*y*y)<.011&&Math.abs(y)<.7)c.lerp(G,.55);c.toArray(col,i*3);uv.push(x*3,Math.atan2(y,z)/PI*2)}
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 // 咬痕：把這條魚的長度對應到原本 0.88 長的座標
 const k=.8/L,M_=new T.Matrix4().makeScale(k,1,1).setPosition(-.42-(X0+.04)*k,0,0),U={uB:{value:BITE.map(b=>new T.Vector4(b[0],b[1]*h*.7,0,0))},uInv:{value:new T.Matrix4()}};
 const m=new T.Mesh(geo,Std({side:T.DoubleSide,vertexColors:true,roughness:.26,bumpMap:scaleT,envMapIntensity:1.5}));m.castShadow=true;g.add(m);bitten(m.material,U);m.onBeforeRender=()=>U.uInv.value.copy(g.matrixWorld).invert().premultiply(M_);
 const bn=new Mix(),sp=[];for(let i=0;i<=10;i++){const x=X0+L*(.05+.85*i/10);sp.push([x,cy(x),0,0,0,1])}rl_tape(bn,'#fffaf0',sp,R_?.009:.014,R_?.009:.014,6);for(let i=0;i<(R_?15:10);i++){const x=X0+L*(.12+.66*i/(R_?14:9)),l=pr(ax(x))*1.6;bn.add(new T.CylinderGeometry(.005,.008,l,6),'#fffaf0',[x,cy(x),0],[0,0,.22])}const bone=bn.to(g,PAINT,false);bone.visible=false;
 g.setDmg=d=>{bone.visible=d>.01;U.uB.value.forEach((v,i)=>v.w=Math.max(h*.8,.115)*clamp(d*6-i,0,1))};
 // 鰭：同一張帶鰭條的貼圖（旗魚的帆有斑點）
 const ft=tex(128,128,(x,w,q)=>{x.fillStyle=R_?'#cfe6f6':S_?'#2553b8':'#6fd0ec';x.fillRect(0,0,w,q);if(S_)for(let i=0;i<26;i++){x.fillStyle='#0f2358';x.beginPath();x.arc((i*37)%128,(i*53)%128,4+i%3,0,7);x.fill()}for(let i=0;i<16;i++){x.fillStyle=i%2?'rgba(0,10,40,.25)':'rgba(255,255,255,.28)';x.fillRect(i*8,0,3,q)}}),fm=Std({map:ft,side:T.DoubleSide,transparent:true,opacity:R_?.8:S_?.96:.86,roughness:.4});ft.wrapS=ft.wrapT=T.RepeatWrapping;ft.repeat.set(R_?6:S_?2.4:3.4,2);bitten(fm,U);
 const tail=new T.Group();g.add(tail);
 // 凹凸外緣的鰭：上緣點列＋下緣點列
 const web=(top,bot,z=0)=>{const P=[],I=[],U_=[];top.forEach((a,i)=>{const b=bot[i];for(const q of[a,b]){P.push(q[0],q[1],q[2]||z);U_.push(q[0],q[1])}if(i){const e=i*2;I.push(e-2,e-1,e,e,e-1,e+1)}});const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(P,3));q.setAttribute('uv',new T.Float32BufferAttribute(U_,2));q.setIndex(I);q.computeVertexNormals();return new T.Mesh(q,fm)};
 if(R_){const a=[],b=[];for(let i=0;i<=44;i++){const x=X0+L*(.06+.76*i/44),y=cy(x)+pr(ax(x))*.86;b.push([x,y]);a.push([x-.012,y+.036*Math.sin(PI*Math.pow(i/44,.7))+(i%2?.006:0)])}g.add(web(a,b));tail.position.set(X0,cy(X0),0);const w=new Mix();rl_tape(w,'#e8f3fb',[[.03,0,0,0,0,1],[-.05,-.004,0,0,0,1],[-.12,-.02,0,0,0,1],[-.17,-.045,0,0,0,1]],u=>.012*(1-u*.8),.006,6);w.to(tail,PAINT,false);
  // 下巴與尖牙
  const J=new Mix(),hx=X0+L;rl_tape(J,'#dfeaf2',[[hx-.17,cy(hx-.17)-.045,0,0,1,0],[hx-.08,cy(hx-.08)-.052,0,0,1,0],[hx+.012,cy(hx)-.028,0,0,1,0]],u=>.019*(1-u*.55),.011,8);for(const s of[-1,1])for(let i=0;i<4;i++)J.add(new T.ConeGeometry(.0045,.024,6),'#ffffff',[hx-.018-i*.026,cy(hx)-.02-i*.004,s*(.006+i*.0025)],[i%2?0:PI,0,0]);J.to(g,PAINT,false)}
 else if(S_){tail.position.x=X0+.02;for(const s of[1,-1])tail.add(web([[.05,s*.004],[-.03,s*.075],[-.1,s*.17],[-.185,s*.275]],[[.03,0],[-.035,s*.02],[-.075,s*.07],[-.185,s*.275]]));
  const a=[],b=[];for(let i=0;i<=22;i++){const u=i/22,x=.24-.52*u,y=pr(ax(x))*.9;b.push([x,y]);a.push([x-.05-.03*u,y+.31*Math.pow(Math.sin(PI*Math.min(1,.12+u*.9)),.55)*(1-.35*u)+(i%2?.014:0)])}g.add(web(a,b));
  g.add(web([[-.24,-.05],[-.29,-.125],[-.33,-.13]],[[-.16,-.075],[-.25,-.07],[-.33,-.13]]));for(const s of[-1,1]){const q=new T.Group();q.position.set(.2,-.06,s*h*.4);q.rotation.set(s*-.35,s*.42,0);q.add(web([[.02,.012,0],[-.12,-.02,0],[-.26,-.075,0]],[[.0,-.03,0],[-.13,-.055,0],[-.26,-.08,0]]));g.add(q)}
  const J=new Mix(),hx=X0+L;J.add(new T.CylinderGeometry(.0045,.03,.56,12),'#26406f',[hx+.23,.004,0],[0,0,-PI/2],[1,1,.8]);J.add(new T.CylinderGeometry(.006,.024,.2,10),'#c9d6e2',[hx+.05,-.03,0],[0,0,-PI/2-.02],[.8,1,.8]);J.to(g,PAINT)}
 else{tail.position.x=X0+.02;tail.add(web([[.05,.004],[-.04,.06],[-.15,.135]],[[.03,0],[-.04,.018],[-.15,.135]]));tail.add(web([[.03,0],[-.05,-.02],[-.21,-.2]],[[.05,-.004],[-.05,-.075],[-.21,-.2]]));
  g.add(web([[-.12,h*.72],[-.2,h*.62+.075],[-.27,h*.4+.03]],[[-.09,h*.7],[-.18,h*.55],[-.26,h*.33]]));
  // 又寬又長的胸鰭（像張開的翅膀）
  for(const s of[-1,1]){const q=new T.Group();q.position.set(.13,.018,s*h*.52);q.rotation.set(s*-.12,0,0);const a=[],b=[];for(let i=0;i<=10;i++){const u=i/10,w=PI*.5+.3+u*.9,l=.38*(1-.42*u*u)+(i%2?.016:0);a.push([Math.cos(w)*l*1.0,.05*u*(1-u)*4*.5,s*Math.sin(w)*l*.86]);b.push([-.012-u*.05,0,s*.004])}q.add(web(a,b));g.add(q);const v=new T.Group();v.position.set(-.1,-h*.6,s*h*.3);v.rotation.set(s*.75,s*.55,0);v.add(web([[.03,0],[-.08,-.012],[-.17,-.05]],[[0,-.012],[-.07,-.05],[-.15,-.09]]));g.add(v)}}
 // 眼睛
 for(const s of[-1,1]){const ex=R_?.76:S_?.38:.255,er=R_?.026:S_?.026:.03,rr=pr(ax(ex))*wd,ey=cy(ex)+pr(ax(ex))*.22,e=new T.Group();e.position.set(ex,ey,s*rr*.9);e.rotation.y=s>0?.22:PI-.22;g.add(e);sph(Std({color:R_?'#f2d84a':'#e9d9a0',roughness:.2}),[0,0,-er*.25],[er,er,er*.6],e,false);sph(Std({color:'#07090b',roughness:.05}),[0,0,er*.1],[er*.62,er*.62,er*.4],e,false);sph('#ffffff',[-er*.22,er*.26,er*.42],er*.15,e,false)}
 g.tail=tail;return g}
/* ---------- 魚（頭朝 +x） ---------- */
const scaleT=rep(tex(128,128,(x,w,h)=>{x.fillStyle='#777';x.fillRect(0,0,w,h);for(let r=0;r<9;r++)for(let i=-1;i<9;i++){const g=x.createRadialGradient(i*16+(r%2)*8+8,r*16,1,i*16+(r%2)*8+8,r*16,11);g.addColorStop(0,'#fff');g.addColorStop(.8,'#999');g.addColorStop(1,'#333');x.fillStyle=g;x.beginPath();x.arc(i*16+(r%2)*8+8,r*16,10,0,7);x.fill()}},false),5,5);
// 草魚的大鱗片：每片中間亮、邊緣一圈深色
const netT=rep(tex(128,128,(x,w)=>{x.fillStyle='#fff';x.fillRect(0,0,w,w);for(let q=0;q<9;q++)for(let i=-1;i<5;i++){x.beginPath();x.arc(i*32+(q%2)*16+16,q*16,17,0,7);x.fillStyle='#ffffff';x.fill();x.strokeStyle='#8a8468';x.lineWidth=3.5;x.stroke()}}),4,3);
function fin(pts,c){const s=new T.Shape();s.moveTo(...pts[0]);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];s.quadraticCurveTo((a[0]+b[0])/2+(b[1]-a[1])*.12,(a[1]+b[1])/2-(b[0]-a[0])*.12,b[0],b[1])}return new T.Mesh(new T.ShapeGeometry(s,5),c)}
// 魚的完整度：uB 是六個咬痕（xyz=位置、w=半徑），範圍內的魚肉不畫，露出裡面的魚骨
function bitten(m,U){m.onBeforeCompile=q=>{q.uniforms.uB=U.uB;q.uniforms.uInv=U.uInv;q.vertexShader='uniform mat4 uInv;varying vec3 vFP;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFP=(uInv*modelMatrix*vec4(transformed,1.0)).xyz;');
 q.fragmentShader='uniform vec4 uB[6];varying vec3 vFP;\n'+q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float bd=9.0;for(int i=0;i<6;i++)if(uB[i].w>0.001)bd=min(bd,distance(vFP,uB[i].xyz)-uB[i].w);
 bd+=.012*sin(vFP.x*70.0)*sin(vFP.y*60.0+vFP.z*50.0);bd=max(bd,max(vFP.x-.22,-.37-vFP.x));
 if(bd<0.0)discard;if(!gl_FrontFacing||bd<.018)diffuseColor.rgb=mix(vec3(.95,.42,.36),vec3(1.0,.78,.72),step(.5,fract(vFP.x*22.0)));`)};m.customProgramCacheKey=()=>'bite'}
const BITE=[[-.08,1],[.13,-1],[-.26,-1],[.12,1],[-.25,1],[-.06,-1]];
// 比目魚：扁平的橢圓，厚度在 y 方向，揮起來是整面拍下去、立起來就是一面盾牌；兩隻眼睛都在同一面（朝向老師那一面）
function flFish(f){const g=new T.Group(),nx=40,ns=36,P=[],C=[],U=[],I=[],c=new T.Color(),A=new T.Color(f.c),D=new T.Color('#5e4426'),L=new T.Color('#c39a62'),B=new T.Color(f.b),X=u=>-.36+.8*u,W=u=>f.h*Math.pow(Math.sin(PI*Math.pow(clamp(u,.003,.997),.92)),.62)+.012;
 for(let i=0;i<=nx;i++){const u=i/nx,w=W(u),t=.05*Math.pow(Math.sin(PI*clamp(u,.01,.99)),.5)+.006;for(let j=0;j<ns;j++){const a=j/ns*PI*2,y=Math.sin(a),z=Math.cos(a),e=Math.sign(y)*Math.pow(Math.abs(y),.8)*t;P.push(X(u),e,z*w);U.push(X(u)*3,z*w*3);if(y<.08){const n=Math.sin(X(u)*31+z*5)*Math.sin(z*w*37+X(u)*9);c.copy(A).lerp(D,n>.35?.75:Math.max(0,n)*.5).lerp(L,n<-.55?.7:0)}else c.copy(B);if(Math.abs(y)<.2)c.lerp(D,.35);C.push(c.r,c.g,c.b);if(i){const q=(i-1)*ns+j,k=(i-1)*ns+(j+1)%ns;I.push(q,q+ns,k,k,q+ns,k+ns)}}}
 const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('color',new T.Float32BufferAttribute(C,3));G.setAttribute('uv',new T.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();const m=new T.Mesh(G,Std({side:T.DoubleSide,vertexColors:true,roughness:.4,bumpMap:scaleT,bumpScale:1.1,envMapIntensity:1.2}));m.castShadow=true;g.add(m);
 // 兩側的鰭邊：一根根鰭條
 const ft=tex(64,64,(x,w,h)=>{x.fillStyle='#a07c4c';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){x.fillStyle=i%2?'#6b4e2c':'#c7a06a';x.fillRect(i*8,0,4,h)}});ft.wrapS=ft.wrapT=T.RepeatWrapping;const fm=Std({map:ft,side:T.DoubleSide,roughness:.5}),web=(a,b)=>{const p=[],u=[],x=[];a.forEach((q,i)=>{p.push(...q,...b[i]);u.push(i*.5,0,i*.5,1);if(i){const e=i*2;x.push(e-2,e-1,e,e,e-1,e+1)}});const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setAttribute('uv',new T.Float32BufferAttribute(u,2));q.setIndex(x);q.computeVertexNormals();const o=new T.Mesh(q,fm);o.castShadow=true;return o};
 for(const s of[-1,1]){const a=[],b=[];for(let i=0;i<=30;i++){const u=.06+.8*i/30;a.push([X(u),0,s*W(u)*.95]);b.push([X(u)-.02,.008*Math.sin(i*1.3),s*(W(u)+.062*Math.pow(Math.sin(PI*i/30),.6)+(i%2?.01:0))])}g.add(web(a,b))}
 const tail=new T.Group();tail.position.x=-.35;g.add(tail);{const a=[],b=[];for(let i=0;i<=10;i++){const v=i/5-1;a.push([.03,0,v*.035]);b.push([-.17+.03*v*v,0,v*.13])}tail.add(web(a,b))}
 // 眼睛、歪嘴、胸鰭
 const F=new Mix();for(const[x,z]of[[.29,.045],[.25,-.07]]){F.add(new T.SphereGeometry(.036,14,12),'#b08a54',[x,-.04,z]);F.add(new T.SphereGeometry(.027,14,12),'#f4e3a4',[x+.003,-.058,z]);F.add(new T.SphereGeometry(.016,12,10),'#0a0a0c',[x+.004,-.075,z]);F.add(new T.SphereGeometry(.005,8,6),'#ffffff',[x+.01,-.089,z-.006])}F.add(new T.TorusGeometry(.036,.007,7,14,PI*.9),'#4a321c',[.4,-.022,.035],[PI/2,0,-1.2]);for(let i=0;i<4;i++)F.add(new T.CapsuleGeometry(.006,.09-.012*i,3,6),'#7a5a34',[.1-.012*i,-.056,.03+i*.018],[0,-.35-.16*i,PI/2]);F.to(g,PAINT);
 g.setDmg=()=>{};g.tail=tail;return g}
function makeFish(f){if(f.id=='flounder')return flFish(f);if(f.rl)return rl_fish(f);
 const g=new T.Group(),N=34,S=26,rings=[],pr=u=>f.h*Math.pow(Math.sin(PI*Math.pow(clamp(u,.001,.999),.78)),.78)*(1-.1*u);
 for(let i=0;i<=N;i++){const u=i/N,r=Math.max(.012,pr(u)+(u<.12?(.12-u)*.22:0));rings.push([(u-.5)*.88,r*(f.id=='puffer'?.96:.56),r])}
 const geo=loft(rings,S);geo.rotateY(PI/2);geo.rotateZ(-PI/2);geo.computeVertexNormals();
 const p=geo.attributes.position,col=[],uv=[],A=new T.Color(f.c),B=new T.Color(f.b),K=new T.Color('#d8361f'),D=new T.Color('#5b4312'),G=new T.Color('#1b2226'),c=new T.Color();
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i)/f.h,z=p.getZ(i);c.copy(A).lerp(B,clamp(.45-y*1.5,0,1));if(y>.45)c.lerp(G,(y-.45)*.7);if(f.id=='koi'&&Math.sin(x*13+z*6)>.1&&y>-.3)c.copy(K);if(f.id=='puffer'&&y>.25&&Math.sin(x*26)*Math.sin(z*26)>.25)c.copy(D);if(f.id=='tilapia'&&y>-.4)c.lerp(G,.28*Math.max(0,Math.sin(x*36)));if(Math.abs(x-.2-.05*y*y*-1)<.014&&Math.abs(y)<.62)c.lerp(G,.65);if(x>.38)c.lerp(G,.18);c.toArray(col,i*3);uv.push(x*3,Math.atan2(y,z)/PI*2)}
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const U={uB:{value:BITE.map(b=>new T.Vector4(b[0],b[1]*f.h*.7,0,0))},uInv:{value:new T.Matrix4()}};
 const m=new T.Mesh(geo,Std({side:T.DoubleSide,vertexColors:true,roughness:.26,metalness:.32,bumpMap:scaleT,bumpScale:f.id=='puffer'?.2:1.6,envMapIntensity:1.5,...(f.id=='grass'?{map:netT,metalness:.12,roughness:.34}:{})}));m.castShadow=true;g.add(m);bitten(m.material,U);m.onBeforeRender=()=>U.uInv.value.copy(g.matrixWorld).invert();
 const bn=new Mix();bn.add(new T.CylinderGeometry(.013,.016,.76,8),'#fffaf0',[-.05,0,0],[0,0,PI/2]);for(let i=0;i<9;i++){const x=-.33+i*.066,l=pr(x/.88+.5)*1.5;bn.add(new T.CylinderGeometry(.006,.009,l,6),'#fffaf0',[x,0,0],[0,0,.22])}const bone=bn.to(g,PAINT,false);bone.visible=false;
 g.setDmg=d=>{bone.visible=d>.01;U.uB.value.forEach((v,i)=>v.w=Math.max(f.h*.74,.12)*clamp(d*6-i,0,1))};
 const ft=tex(64,64,(x,w,h)=>{x.fillStyle=f.id=='koi'?'#f4a18c':f.id=='tuna'?'#d9ab2e':f.c;x.fillRect(0,0,w,h);for(let i=0;i<16;i++){x.fillStyle=i%2?'rgba(0,0,0,.28)':'rgba(255,255,255,.16)';x.fillRect(0,i*4,w,2)}}),fm=Std({map:ft,side:T.DoubleSide,transparent:true,opacity:.93,roughness:.4});ft.wrapS=ft.wrapT=T.RepeatWrapping;ft.repeat.set(3,3);bitten(fm,U);
 const th=Math.max(.13,f.h*(f.id=='gold'?1.35:.95)),tail=new T.Group();tail.position.x=-.41;tail.add(fin([[.07,.02],[-.2,th],[-.11,0],[-.2,-th],[.07,-.02]],fm));g.add(tail);
 const top=fin([[-.24,0],[-.17,.09],[.02,.16],[.17,0]],fm);top.position.y=f.h*.8;g.add(top);const an=fin([[-.24,0],[-.2,-.09],[-.06,-.02],[-.04,0]],fm);an.position.y=-f.h*.62;g.add(an);
 for(const s of[-1,1]){const q=fin([[0,.03],[-.19,.1],[-.17,-.08],[0,-.02]],fm);q.position.set(.13,-f.h*.18,s*f.h*.5);q.rotation.y=s*.75;g.add(q);
  const ex=.3,er=Math.max(.022,f.h*.14),u=ex/.88+.5,rr=pr(u)*(f.id=='puffer'?.96:.56),ey=f.h*.18,ez=rr*.86;const e=new T.Group();e.position.set(ex,ey,s*ez);e.rotation.y=s>0?.35:PI-.35;g.add(e);sph(Std({color:'#cfae52',metalness:.5,roughness:.2}),[0,0,-er*.25],[er,er,er*.7],e,false);sph(Std({color:'#07090b',roughness:.05}),[0,0,er*.12],[er*.62,er*.62,er*.42],e,false);sph('#ffffff',[-er*.22,er*.26,er*.46],er*.13,e,false)}
 if(f.id=='puffer'){const cg=new T.ConeGeometry(.013,.09,7),sm=new Mix();for(let i=0;i<70;i++){const a=i*2.4,x=((i+.5)/70-.5)*.66,r=pr(x/.88+.5),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(x*.8,Math.cos(a)*r,Math.sin(a)*r).normalize()),e=new T.Euler().setFromQuaternion(q);sm.add(cg,'#f4e4b4',[x,Math.cos(a)*r,Math.sin(a)*r*.96],[e.x,e.y,e.z])}sm.to(g,PAINT,false)}
 g.tail=tail; return g}
// 用到哪種魚才做哪種：首頁只做手上那隻，其他的在摸魚時由 bgLoad 補齊
const fishRaw={},fishM=new Proxy(fishRaw,{get:(o,k)=>{if(!(k in o)){const f=FISH.find(f=>f.id===k);if(f)o[k]=makeFish(f)}return o[k]}});

/* ---------- 人臉貼圖：表情就是換一張臉 ---------- */
const EX={calm:{b:0,m:'line'},smile:{b:-.05,m:'smile'},blink:{e:'closed',b:0,m:'line'},worry:{b:-.35,r:.05,m:'wavy',sw:1},panic:{e:'wide',b:-.6,r:.12,m:'shout',sw:1,tear:1},scream:{e:'shut',b:-.5,r:.08,m:'shout',tear:1,sw:1},dizzy:{e:'spiral',b:-.3,m:'wavy'},
 sus:{e:'half',b:.35,m:'line'},stern:{b:.6,r:-.04,m:'frown'},rage:{e:'wide',b:1,r:-.06,m:'shout',red:.36,vein:1},grit:{b:1,r:-.06,m:'grit',red:.24,vein:1},evil:{e:'half',b:.75,r:-.03,m:'grin',red:.14},smug:{e:'happy',b:.15,r:.08,m:'grin'},shock:{e:'wide',b:-.7,r:.16,m:'o',pale:.3,sw:1},pain:{e:'shut',b:.5,m:'grit',red:.25},scared:{e:'wide',b:-.8,r:.12,m:'wavy',pale:.4,sw:1},ko:{e:'spiral',b:-.5,r:.06,m:'o',pale:.2}};
const faces={};
function faceTex(o,ex){return face2(o,ex);const key=(o.fid?'T'+o.fid:'')+[o.skin,o.eye,o.girl,o.teacher,ex].join();if(faces[key])return faces[key];const E=EX[ex],S=512,sk=new T.Color(o.skin);if(E.red)sk.lerp(new T.Color('#d2452e'),E.red);if(E.pale)sk.lerp(new T.Color('#c9d3e0'),E.pale);const css='#'+sk.getHexString(),dk='#'+sk.clone().multiply(new T.Color('#b5654a')).getHexString(),tc=!!o.teacher&&!o.young;
 return faces[key]=tex(S,S,x=>{x.fillStyle=css;x.fillRect(0,0,S,S);const px=u=>S*(.5+.5*u),py=v=>S*(.5-.5*v),soft=(u,v,r,c,a)=>{const g=x.createRadialGradient(px(u),py(v),1,px(u),py(v),r*S/2);g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=a;x.fillStyle=g;x.fillRect(px(u)-r*S,py(v)-r*S,r*2*S,r*2*S);x.globalAlpha=1};
  soft(-.5,-.3,.3,'#e8705a',E.pale?.1:.34);soft(.5,-.3,.3,'#e8705a',E.pale?.1:.34);soft(-.36,.12,.26,dk,.3);soft(.36,.12,.26,dk,.3);soft(0,-.26,.13,'#e07a5e',.35);soft(0,-.92,.5,dk,.5);
  x.lineCap=x.lineJoin='round';const ew=tc?.16:.185,eh=tc?.095:.15,ey=tc?-.02:-.03;
  for(const s of[-1,1]){const cx=s*.37,X=px(cx),Y=py(ey),w=ew*S/2,h=eh*S/2*(E.e=='wide'?1.32:E.e=='half'?.62:1);
   const almond=()=>{x.beginPath();x.moveTo(X-w,Y+h*.12);x.bezierCurveTo(X-w*.7,Y-h*1.25,X+w*.7,Y-h*1.25,X+w,Y+h*.05);x.bezierCurveTo(X+w*.6,Y+h*1.05,X-w*.6,Y+h*1.05,X-w,Y+h*.12)};
   if(!E.e||E.e=='wide'||E.e=='half'){x.save();almond();x.fillStyle='#fbf8f2';x.fill();x.clip();const ir=(E.e=='wide'?.052:tc?.058:.092)*S/2*1.15,iy=Y-(E.e=='half'?h*.1:0),g=x.createRadialGradient(X,iy+ir*.4,1,X,iy,ir);g.addColorStop(0,o.eye2||'#a06a3c');g.addColorStop(.75,o.eye||'#4a2a18');g.addColorStop(1,'#1c0f0a');x.fillStyle=g;x.beginPath();x.ellipse(X,iy,ir,ir*1.12,0,0,7);x.fill();x.fillStyle='#0d0706';x.beginPath();x.arc(X,iy,ir*.46,0,7);x.fill();x.fillStyle='rgba(20,8,4,.28)';x.fillRect(X-w,Y-h*1.4,w*2,h*.75);x.fillStyle='#fff';x.beginPath();x.arc(X-ir*.32,iy-ir*.4,ir*.27,0,7);x.arc(X+ir*.35,iy+ir*.4,ir*.12,0,7);x.fill();x.restore();
    x.strokeStyle='#2a1610';x.lineWidth=tc?6:o.girl?10:8;x.beginPath();x.moveTo(X-w,Y+h*.12);x.bezierCurveTo(X-w*.7,Y-h*1.25,X+w*.7,Y-h*1.25,X+w,Y+h*.05);x.stroke();if(o.girl){x.lineWidth=6;x.beginPath();x.moveTo(X+s*w*.92,Y-h*.1);x.lineTo(X+s*w*1.22,Y-h*.38);x.stroke()}
    x.strokeStyle=dk;x.lineWidth=3;x.beginPath();x.moveTo(X-w*.8,Y-h*1.12);x.quadraticCurveTo(X,Y-h*1.62,X+w*.8,Y-h*1.12);x.stroke();x.globalAlpha=.6;x.beginPath();x.moveTo(X-w*.6,Y+h*.92);x.quadraticCurveTo(X,Y+h*1.2,X+w*.6,Y+h*.92);x.stroke();x.globalAlpha=1}
   else{x.strokeStyle='#2a1610';x.lineWidth=9;x.beginPath();if(E.e=='closed'){x.moveTo(X-w,Y);x.quadraticCurveTo(X,Y+h*.6,X+w,Y)}if(E.e=='happy'){x.moveTo(X-w,Y+h*.3);x.quadraticCurveTo(X,Y-h*.9,X+w,Y+h*.3)}if(E.e=='shut'){x.moveTo(X+s*w,Y-h*.7);x.lineTo(X-s*w*.7,Y);x.lineTo(X+s*w,Y+h*.7)}if(E.e=='spiral'){x.save();almond();x.fillStyle='#fbf8f2';x.fill();x.restore();x.lineWidth=5;x.beginPath();for(let a=0;a<15;a+=.3)x.lineTo(X+Math.cos(a)*a*h*.075,Y+Math.sin(a)*a*h*.075)}x.stroke()}
   // 眉毛
   const by=py(ey+(tc?.2:.25)+(E.r||0)),bw=w*1.15,tl=E.b*h*(tc?1.5:.9);x.strokeStyle=o.brow||o.hair;x.lineWidth=tc?17:o.girl?8:12;x.beginPath();x.moveTo(X-s*bw*.85,by+tl*.5);x.quadraticCurveTo(X+s*bw*.1,by-h*.35-tl*.12,X+s*bw,by-tl*.42);x.stroke();
   if(tc){x.strokeStyle=dk;x.lineWidth=4;x.globalAlpha=.7;x.beginPath();x.moveTo(px(s*.2),py(-.3));x.quadraticCurveTo(px(s*.42),py(-.42),px(s*.4),py(-.62));x.stroke();x.beginPath();x.moveTo(X-w*.7,Y+h*2);x.quadraticCurveTo(X,Y+h*2.6,X+w*.7,Y+h*1.9);x.stroke();x.globalAlpha=1}
   if(E.tear){const g=x.createLinearGradient(0,Y,0,Y+90);g.addColorStop(0,'rgba(190,230,255,.95)');g.addColorStop(1,'rgba(190,230,255,.35)');x.fillStyle=g;x.beginPath();x.ellipse(X+s*w*.55,Y+h+36,9,38,0,0,7);x.fill()}}
  if(tc&&E.b>.4){x.strokeStyle=dk;x.lineWidth=5;for(const s of[-1,1]){x.beginPath();x.moveTo(px(s*.06),py(.1));x.lineTo(px(s*.075),py(.28));x.stroke()}}
  if(tc){x.strokeStyle=dk;x.lineWidth=3;x.globalAlpha=.55;for(const v of[.42,.5]){x.beginPath();x.moveTo(px(-.3),py(v));x.quadraticCurveTo(px(0),py(v+(E.b<0?.09:-.03)),px(.3),py(v));x.stroke()}x.globalAlpha=1}
  x.fillStyle=dk;for(const s of[-1,1]){x.beginPath();x.ellipse(px(s*.055),py(-.275),6,4,0,0,7);x.fill()}
  // 嘴
  const my=py(-.52),mw=(tc?.25:.17)*S/2;x.strokeStyle='#8a3a2c';x.lineWidth=6;x.beginPath();const mouth=(rx,ry,teeth)=>{x.save();x.beginPath();x.ellipse(px(0),my+ry*.25,rx,ry,0,0,7);x.fillStyle='#4a0f10';x.fill();x.clip();x.fillStyle='#c4524c';x.beginPath();x.ellipse(px(0),my+ry*1.1,rx*.75,ry*.6,0,0,7);x.fill();if(teeth){x.fillStyle='#fbf7ee';x.fillRect(px(0)-rx,my-ry,rx*2,ry*.52)}x.restore();x.beginPath();x.ellipse(px(0),my+ry*.25,rx,ry,0,0,7);x.stroke()};
  if(E.m=='line'){x.moveTo(px(0)-mw*.7,my);x.quadraticCurveTo(px(0),my+4,px(0)+mw*.7,my);x.stroke()}if(E.m=='smile'){x.moveTo(px(0)-mw*.8,my-6);x.quadraticCurveTo(px(0),my+20,px(0)+mw*.8,my-6);x.stroke()}if(E.m=='frown'){x.moveTo(px(0)-mw,my+14);x.quadraticCurveTo(px(0),my-12,px(0)+mw,my+14);x.stroke()}if(E.m=='wavy'){for(let i=0;i<=20;i++)x.lineTo(px(0)-mw+i*mw/10,my+Math.sin(i*1.25)*7);x.stroke()}
  if(E.m=='shout')mouth(mw*(tc?1.05:.95),tc?52:46,1);if(E.m=='o')mouth(mw*.55,32,0);
  if(E.m=='grit'||E.m=='grin'){const u=E.m=='grin'?-14:10;x.save();x.beginPath();x.moveTo(px(0)-mw*1.15,my+u);x.quadraticCurveTo(px(0),my+(E.m=='grin'?10:-16),px(0)+mw*1.15,my+u);x.quadraticCurveTo(px(0),my+(E.m=='grin'?58:40),px(0)-mw*1.15,my+u);x.fillStyle='#fbf7ee';x.fill();x.stroke();x.clip();x.strokeStyle='#b9a89a';x.lineWidth=3;for(let i=-4;i<5;i++){x.beginPath();x.moveTo(px(0)+i*mw*.27,my-30);x.lineTo(px(0)+i*mw*.27,my+60);x.stroke()}if(E.m=='grit'){x.beginPath();x.moveTo(px(0)-mw*1.2,my+12);x.lineTo(px(0)+mw*1.2,my+12);x.stroke()}x.restore()}
  if(tc&&o.must){x.fillStyle='#2e2622';x.beginPath();x.moveTo(px(0),py(-.345));for(const s of[1,-1]){x.quadraticCurveTo(px(s*.12),py(-.34),px(s*.25),py(-.43));x.quadraticCurveTo(px(s*.1),py(-.42),px(0),py(-.4))}x.fill()}if(tc&&(o.must||o.beard>1&&o.beard<5)){x.fillStyle=o.beard==4?'rgba(230,226,218,.3)':'rgba(50,40,40,.16)';for(let i=0;i<900;i++){const u=rnd(-.62,.62),v=rnd(-.98,-.45);x.fillRect(px(u),py(v),2,3)}}
  if(E.vein){x.strokeStyle='#a01c14';x.lineWidth=7;for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1]]){x.beginPath();x.moveTo(px(.46)+a*8,py(.42)+b*26);x.quadraticCurveTo(px(.46)+a*8,py(.42)+b*8,px(.46)+a*26,py(.42)+b*8);x.stroke()}}
  if(E.sw)for(const[u,v]of[[-.62,.22],[.6,.34],[.68,.02]]){x.fillStyle='rgba(200,234,255,.92)';x.strokeStyle='rgba(90,150,190,.7)';x.lineWidth=2;x.beginPath();x.moveTo(px(u),py(v)-20);x.quadraticCurveTo(px(u)+15,py(v)+8,px(u),py(v)+13);x.quadraticCurveTo(px(u)-15,py(v)+8,px(u),py(v)-20);x.fill();x.stroke()}
 })}
// 頭型：從球體捏出下顎、鼻子、眼窩
const headG=(tc=>{const g=new T.SphereGeometry(1,tc?44:32,tc?34:26),p=g.attributes.position,uv=g.attributes.uv,ga=(a,b,s)=>Math.exp(-(a*a+b*b)/s);for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=z>-.05;uv.setXY(i,f?.5+x*.49:x<0?.012:.988,f?.5+y*.49:.6);let sx=1,sz=1;if(y<0){sx=1-(tc?.24:.36)*Math.pow(-y,1.7);sz=z<0?1-.4*Math.pow(-y,1.2):1-.1*-y}if(z>0)z*=.93;x*=sx;z*=sz;if(z>.2){z+=(tc?.24:.15)*ga(x,(y+.2)*.9,tc?.017:.011)+(tc?.08:.05)*ga(x,(y-.02)*.6,.012);for(const s of[-1,1])z-=.055*ga(x-s*.36,(y-.0)*1.3,.03);z+=.03*ga(x*.7,y+.52,.014)+.05*ga(x,y+.86,.03);if(!tc)for(const s of[-1,1])z+=.03*ga(x-s*.42,y+.34,.05)}p.setXYZ(i,x,y,z)}g.computeVertexNormals();return g});
const HEAD=[headG(0),headG(1)];
// 一束頭髮：從根部長出、往下彎的錐形
function tress(m,c,p,d,len,w,sag=.5,fl=.45){const g=new T.ConeGeometry(1,1,7,5,true),P=g.attributes.position,D=new T.Vector3(...d).normalize(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),D),v=new T.Vector3(),k=new T.Color(c),C=[];for(let i=0;i<P.count;i++){const t=P.getY(i)+.5,r=Math.sin(PI*Math.min(1,.28+t*.72))*.95+.03;v.set(P.getX(i)/Math.max(.001,1-t)*r*w*(t>.99?0:1),t*len,P.getZ(i)/Math.max(.001,1-t)*r*w*fl*(t>.99?0:1)).applyQuaternion(q);P.setXYZ(i,p[0]+v.x,p[1]+v.y-sag*len*t*t,p[2]+v.z);const u=k.clone().offsetHSL(0,0,.05*Math.sin(t*3+p[0]*40)+.035*t);C.push(u.r,u.g,u.b)}g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();m.add(g,0)}
function hairMesh(o){const m=new Mix(),c=o.hair,st=o.style;const cap=(cut,s=1.09)=>{const g=new T.SphereGeometry(1,30,22),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const hide=(z>.1&&y<cut)||(z>-.35&&y<-.12&&Math.abs(x)>.3)||y<-.62;const k=hide?.8:s+.02*Math.sin(Math.atan2(x,z)*17);p.setXYZ(i,x*k*(y<-.2?.82:1),y*k,z*k)}g.computeVertexNormals();m.add(g,c)};
 if(o.teacher&&!o.hs){const g=new T.SphereGeometry(1,48,30),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const w=.03*Math.sin(Math.atan2(x,z)*23),top=.42+w+(z<-.5?.12:0),hide=y>top||z>.22-(y<-.05?.2:0)||y<(Math.abs(x)>.8?-.12:-.6)||(Math.abs(x)>.8&&z>-.32&&y<.12);const k=hide?.86:1.06+w*.6;p.setXYZ(i,x*k*(y<-.2?.86:1),y*k,z*k)}g.computeVertexNormals();m.add(g,c);
  for(const s of[-1,1])for(let i=0;i<8;i++){const a=s*(1.5+i*.2);tress(m,c,[Math.sin(a)*.97,.34+.02*(i%3),Math.cos(a)*.97],[Math.sin(a)*.12,-1,Math.cos(a)*.1],.46,.15,.02,.35)}for(let i=0;i<13;i++){const z=-.5+i*.075,q=Math.sqrt(1-z*z);tress(m,c,[-.84*q,.58*q,z],[1,.95,.03*(i-6)],1.95*q,.05,.5,.6)}}
 else{cap(.5);const T1=o.girl;
  if(st==5)for(let i=0;i<46;i++){const u=1-i/46*1.15,a=i*2.4,q=Math.sqrt(Math.max(0,1-u*u));if(Math.cos(a)*q>.55&&u<.75)continue;tress(m,c,[Math.sin(a)*q*.9,u*.95,Math.cos(a)*q*.9],[Math.sin(a)*q,u+.25,Math.cos(a)*q],rnd(.55,.95),.2,.05,.8)}
  if(st==8)for(let i=0;i<54;i++){const u=.98-i/54*1.2,a=i*2.4,q=Math.sqrt(Math.max(0,1-u*u)),x=Math.sin(a)*q,z=Math.cos(a)*q;if(z>.3&&u<.72)continue;const d=x<0?-1:1;tress(m,c,[x*.92,u*.94,z*.92],[x*1.25+d*.25,u*.35+.18+.25*Math.sin(i*1.7),z*.5-.55],.6+.35*((i*7%10)/10),.24,.3,.9)}
  if(o.beard==5)for(const s of[-1,1])for(let i=0;i<7;i++)tress(m,c,[s*(.03+i*.05),-.34-i*.012,.99-i*.02],[s*(.25+i*.1),-1,.12],.36-i*.012,.13,.08,.7)
  if(o.beard==1||o.beard==4){const L=o.beard==4?1.7:.8;for(let i=0;i<(o.beard==4?11:5);i++){const x=(i-(o.beard==4?5:2))*(o.beard==4?.1:.05);tress(m,c,[x,-.78-Math.abs(x)*-.4,.74-Math.abs(x)*.5],[x*.35,-1,.1],L*(1-Math.abs(x)*.7),.13,.02,.6)}for(const s of[-1,1])tress(m,c,[s*.03,-.36,.98],[s*.75,-.75,-.12],o.beard==4?.75:.55,.07,.1,.6)}
  if(o.beard==2)for(let i=0;i<30;i++){const a=(i%15-7)*.17,r=i<15?0:1;tress(m,c,[Math.sin(a)*(.8-r*.12),-.5-r*.24-.12*Math.cos(a*1.4),Math.cos(a)*(.84-r*.08)],[Math.sin(a)*.4,-1,Math.cos(a)*.35],.34,.13,.02,.5)}
  if(st==5||st==6||st==8)0;else for(let i=0;i<9;i++){const a=(i-4)*.27+(st%2?.06:-.05);tress(m,c,[Math.sin(a)*.72,.86-.05*Math.abs(i-4)*.6,Math.cos(a)*.62],[Math.sin(a)*.75+(st==3?.55:.12)*(i%2?1:.6),-.35,Math.cos(a)*.95],T1?.74:.62+.1*(i%3),.19,.62)}
  for(const s of[-1,1])for(let i=0;i<4;i++)if(st!=5&&st!=8)tress(m,c,[s*(.9+.03*i),.42-.02*i,.42-i*.3],[s*.28,-1,.05],st==7?.95:T1&&st!=2?1.25:.62,.2,.04);
  for(let i=0;i<9;i++){const a=PI+(i-4)*.32;tress(m,c,[Math.sin(a)*.93,-.05,Math.cos(a)*.98],[Math.sin(a)*.35,-1,Math.cos(a)*.35],st==1?1.5:st==6?1.5:st==7?.8:.55,.24,.02)}
  if(!T1)for(let i=0;i<9;i++){const a=i*2.4;tress(m,c,[Math.sin(a)*.4,.98,Math.cos(a)*.4-.1],[Math.sin(a)*.95,.55,Math.cos(a)*.95],.5,.17,.45)}
  if(st==2){for(let i=0;i<7;i++)tress(m,c,[(i-3)*.05,.42,-1.05],[(i-3)*.08,-.55,-.75],1.7,.2,.55,.8);m.add(new T.TorusGeometry(.17,.06,8,16),'#b23a4a',[0,.42,-1.12],[.6,0,0])}
  if(st==4)for(const s of[-1,1]){for(let i=0;i<5;i++)tress(m,c,[s*.98,.1,-.35+(i-2)*.05],[s*.42,-1,-.1+(i-2)*.06],1.35,.19,.05,.8);m.add(new T.TorusGeometry(.15,.055,8,16),'#3b7fa8',[s*1,.08,-.35],[PI/2,0,s*.3])}}
 return m}

const ST=1,TOON=false;
// 臉部貼圖不留畫布：畫完立刻把像素拿出來。手機（尤其 iPhone）記憶體不夠時畫布會變全黑，所以畫完先檢查，黑掉就換一張畫布重畫，最後保底用膚色
let fcC=null;// 同學的臉在畫面上最多約 200 像素寬，貼圖縮成一半就夠清楚，記憶體只要四分之一
const half2=(d,S)=>{const h=S/2,o=new Uint8ClampedArray(h*h*4);for(let y=0;y<h;y++)for(let x=0;x<h;x++)for(let c=0;c<4;c++){const i=(y*2*S+x*2)*4+c;o[(y*h+x)*4+c]=(d[i]+d[i+4]+d[i+S*4]+d[i+S*4+4]+2)>>2}return o};
function faceC(S,css,draw,half){let d=null;for(let n=0;n<3;n++){if(!fcC){fcC=document.createElement('canvas');fcC.width=fcC.height=S}const x=fcC.getContext('2d',{willReadFrequently:true});if(x){x.save();draw(x,S,S);x.restore();d=x.getImageData(0,0,S,S).data;if([[4,4],[S-5,S-5],[S>>1,S*.9|0]].every(([a,b])=>{const i=(b*S+a)*4;return d[i+3]>250&&d[i]+d[i+1]+d[i+2]>60}))break}d=null;fcC=null}
 if(!d){const c=new T.Color(css).getHex(T.SRGBColorSpace);d=new Uint8ClampedArray(S*S*4);for(let i=0;i<d.length;i+=4){d[i]=c>>16;d[i+1]=c>>8&255;d[i+2]=c&255;d[i+3]=255}}
 return half?dataT(half2(d,S),S/2,1):dataT(d,S,true)}
function face2(o,ex){const key=(o.fid?'T'+o.fid:'')+['N',o.calm?o.rl:'',o.skin,o.eye,o.girl,o.teacher,ex].join();if(faces[key])return faces[key];const E=EX[ex],S=512,sk=new T.Color(o.skin);if(E.red)sk.lerp(new T.Color('#e2452e'),E.red*.8);if(E.pale)sk.lerp(new T.Color(E.pc||'#c4d2ea'),E.pale);const css='#'+sk.getHexString(),dk='#'+sk.clone().multiply(new T.Color('#c07a68')).getHexString(),tc=!!o.teacher&&!o.young,LN=TOON?'#22141a':'#3a2018';
 const ft_=faces[key]=faceC(S,css,x=>{x.fillStyle=css;x.fillRect(0,0,S,S);x.lineCap=x.lineJoin='round';const px=u=>S*(.5+.5*u),py=v=>S*(.5-.5*v),blob_=(u,v,rx,ry,c,a)=>{x.globalAlpha=a;x.fillStyle=c;x.beginPath();x.ellipse(px(u),py(v),rx,ry,0,0,7);x.fill();x.globalAlpha=1};
  if(TOON){for(const s of[-1,1]){blob_(s*.52,-.36,34,17,'#f0705e',E.pale?.1:.3);if(!tc){x.strokeStyle='#d9584a';x.globalAlpha=.5;x.lineWidth=4;for(let i=0;i<3;i++){x.beginPath();x.moveTo(px(s*.52)-16+i*14,py(-.33));x.lineTo(px(s*.52)-22+i*14,py(-.4));x.stroke()}x.globalAlpha=1}}}
  else{for(const s of[-1,1])for(let r=5;r>0;r--)blob_(s*.52,-.34,r*12,r*10,'#ef6a50',.07)}
  const ey=tc?.0:-.06,W=(tc?.17:.19)*S/2,H=(TOON?(tc?.13:.27):(tc?.17:.21))*S/2;
  for(const s of[-1,1]){const X=px(s*(tc?.33:.37)),Y=py(ey),wide=E.e=='wide',half=E.e=='half',h=H*(wide?1.18:half?.6:1),w=TOON?W:H*(wide?1.12:1);
   if(!E.e||wide||half){const P=()=>{x.beginPath();if(TOON){x.moveTo(X-s*w*.95,Y+h*.35);x.quadraticCurveTo(X-s*w*.95,Y-h*.95,X+s*w*.1,Y-h);x.quadraticCurveTo(X+s*w*1.05,Y-h*(tc?.9:1),X+s*w*1.08,Y-h*(tc?-.05:.1));x.quadraticCurveTo(X+s*w*.8,Y+h,X,Y+h);x.quadraticCurveTo(X-s*w*.7,Y+h,X-s*w*.95,Y+h*.35)}else x.ellipse(X,Y,w,h,0,0,7);x.closePath()};
     if(!TOON){x.fillStyle=dk;x.globalAlpha=.55;x.beginPath();x.ellipse(X,Y+3,w+9,h+9,0,0,7);x.fill();x.globalAlpha=1}
     x.save();P();x.fillStyle='#fffdf8';x.fill();x.clip();
     if(TOON){const ir=(wide?.6:tc?.62:.78)*w,ih=(tc?1:1.28)*ir*(wide?.9:1),g=x.createLinearGradient(0,Y-ih,0,Y+ih);g.addColorStop(0,'#1a0d10');g.addColorStop(.45,o.eye||'#5a3018');g.addColorStop(1,o.eye2||'#c98a4a');x.fillStyle=g;x.beginPath();x.ellipse(X,Y+h*.06,ir,ih,0,0,7);x.fill();x.fillStyle='#120a0c';x.beginPath();x.ellipse(X,Y,ir*.42,ih*.45,0,0,7);x.fill();x.fillStyle='rgba(40,16,30,.32)';x.fillRect(X-w*1.2,Y-h*1.1,w*2.4,h*.5);x.fillStyle='#fff';x.beginPath();x.ellipse(X-ir*.34,Y-ih*.38,ir*.3,ih*.26,0,0,7);x.ellipse(X+ir*.38,Y+ih*.42,ir*.15,ih*.13,0,0,7);x.fill()}
     else{const r=(wide?.3:.46)*h;x.fillStyle='#17100e';x.beginPath();x.arc(X-s*w*.12,Y,r,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(X-s*w*.12-r*.35,Y-r*.4,r*.32,0,7);x.fill()}
     x.restore();
     // 平靜的眼神：上眼皮蓋住一點，加一條眼線
     if(o.calm&&!TOON&&!E.e){x.fillStyle=css;x.fillRect(X-w-12,Y-h-12,w*2+24,h*.62+12);x.strokeStyle='#2a1a14';x.lineWidth=11;x.beginPath();x.moveTo(X-s*w*.98,Y-h*.2);x.quadraticCurveTo(X,Y-h*.62,X+s*w*1.12,Y-h*.26);x.stroke();x.strokeStyle=dk;x.lineWidth=5;x.beginPath();x.moveTo(X-s*w*.7,Y-h*.78);x.quadraticCurveTo(X+s*w*.1,Y-h*.98,X+s*w*1.05,Y-h*.62);x.stroke()}
     x.strokeStyle=LN;if(TOON){x.lineWidth=tc?11:14;x.beginPath();x.moveTo(X-s*w*.98,Y-h*.1);x.quadraticCurveTo(X-s*w*.7,Y-h*1.02,X+s*w*.1,Y-h*1.02);x.quadraticCurveTo(X+s*w,Y-h*1.02,X+s*w*1.12,Y-h*.02);x.stroke();if(o.girl){x.lineWidth=8;x.beginPath();x.moveTo(X+s*w*1.05,Y-h*.4);x.lineTo(X+s*w*1.42,Y-h*.72);x.stroke()}x.lineWidth=5;x.beginPath();x.moveTo(X+s*w*.75,Y+h*.86);x.quadraticCurveTo(X+s*w*.2,Y+h*1.08,X-s*w*.35,Y+h*.98);x.stroke()}
     else if(half){x.fillStyle=dk;x.beginPath();x.ellipse(X,Y-h*.55,w*1.12,h*.62,0,0,7);x.fill()}}
   else{x.strokeStyle=LN;x.lineWidth=TOON?13:15;x.beginPath();const h2=H*.8;if(E.e=='closed'){x.moveTo(X-w,Y);x.quadraticCurveTo(X,Y+h2*.6,X+w,Y)}if(E.e=='happy'){x.moveTo(X-w,Y+h2*.3);x.quadraticCurveTo(X,Y-h2*.9,X+w,Y+h2*.3)}if(E.e=='shut'){x.moveTo(X+s*w,Y-h2*.7);x.lineTo(X-s*w*.7,Y);x.lineTo(X+s*w,Y+h2*.7)}if(E.e=='spiral'){x.save();x.fillStyle='#fffdf8';x.beginPath();x.arc(X,Y,w*1.05,0,7);x.fill();x.restore();x.lineWidth=7;x.beginPath();for(let a=0;a<15;a+=.3)x.lineTo(X+Math.cos(a)*a*w*.066,Y+Math.sin(a)*a*w*.066)}x.stroke()}
   // 眉毛
   const by=Y-H*(TOON&&!tc?1.42:1.62)-(E.r||0)*S*.4,bw=W*1.2,tl=E.b*(tc?34:26);x.strokeStyle=o.brow||o.hair;x.lineWidth=o.bw||(tc?26:TOON?(o.girl?9:15):22);x.beginPath();x.moveTo(X-s*bw*.85,by+tl*.6);x.quadraticCurveTo(X+s*bw*.1,by-12-tl*.15,X+s*bw,by-tl*.5);x.stroke();if(TOON&&tc){x.strokeStyle=LN;x.lineWidth=5;x.beginPath();x.moveTo(X-s*bw*.95,by+tl*.6+15);x.quadraticCurveTo(X+s*bw*.1,by+3-tl*.15,X+s*bw,by-tl*.5+13);x.stroke()}
   if(tc){x.strokeStyle=TOON?LN:dk;x.globalAlpha=TOON?.6:.9;x.lineWidth=TOON?5:11;x.beginPath();x.moveTo(X-W*.7,Y+H*1.5);x.quadraticCurveTo(X,Y+H*2,X+W*.75,Y+H*1.35);x.stroke();x.beginPath();x.moveTo(px(s*.2),py(-.26));x.quadraticCurveTo(px(s*.42),py(-.36),px(s*.42),py(-.55));x.stroke();x.beginPath();x.moveTo(px(s*.66),py(.02));x.lineTo(px(s*.78),py(.08));x.moveTo(px(s*.66),py(-.04));x.lineTo(px(s*.79),py(-.05));x.stroke();x.globalAlpha=1}
   if(E.tear){x.fillStyle='rgba(150,215,255,.92)';x.beginPath();x.ellipse(X+s*w*.55,Y+H+42,14,44,0,0,7);x.fill();if(TOON){x.strokeStyle='#3b7fb8';x.lineWidth=4;x.stroke()}}}
  if(tc){x.strokeStyle=TOON?LN:dk;x.globalAlpha=TOON?.55:.8;x.lineWidth=TOON?5:10;for(const v of[.5,.6]){x.beginPath();x.moveTo(px(-.3),py(v));x.quadraticCurveTo(px(0),py(v+(E.b<0?.09:-.05)),px(.3),py(v));x.stroke()}if(E.b>.4)for(const s of[-1,1]){x.beginPath();x.moveTo(px(s*.06),py(.14));x.lineTo(px(s*.09),py(.34));x.stroke()}x.globalAlpha=1}
  if(TOON&&!tc){x.strokeStyle=dk;x.lineWidth=6;x.beginPath();x.moveTo(px(.015),py(-.3));x.lineTo(px(-.03),py(-.34));x.stroke()}
  // 嘴
  const my=py(tc?-.56:-.56),mw=(tc?.25:.19)*S/2;x.strokeStyle=TOON?LN:'#7a2c22';x.lineWidth=TOON?7:10;const mouth=(rx,ry,t)=>{x.save();x.beginPath();x.ellipse(px(0),my+ry*.2,rx,ry,0,0,7);x.fillStyle='#5a1218';x.fill();x.clip();x.fillStyle='#e8656a';x.beginPath();x.ellipse(px(0),my+ry*1.1,rx*.8,ry*.6,0,0,7);x.fill();if(t){x.fillStyle='#fffaf0';x.fillRect(px(0)-rx,my-ry,rx*2,ry*.55)}x.restore();x.beginPath();x.ellipse(px(0),my+ry*.2,rx,ry,0,0,7);x.stroke()};x.beginPath();
  if(o.lip&&E.m=='line'){x.save();x.fillStyle=o.lip;x.globalAlpha=.85;x.beginPath();x.moveTo(px(0)-mw*.72,my);x.quadraticCurveTo(px(0)-mw*.3,my-15,px(0),my-9);x.quadraticCurveTo(px(0)+mw*.3,my-15,px(0)+mw*.72,my);x.quadraticCurveTo(px(0),my+27,px(0)-mw*.72,my);x.fill();x.restore();x.lineWidth=6;x.beginPath()}if(o.lip)blob_(.4,-.3,4.5,4.5,'#7a4a34',.8),x.beginPath();
  if(E.m=='line'){x.moveTo(px(0)-mw*.6,my);x.quadraticCurveTo(px(0),my+6,px(0)+mw*.6,my);x.stroke()}if(E.m=='smile'){x.moveTo(px(0)-mw*.8,my-8);x.quadraticCurveTo(px(0),my+24,px(0)+mw*.8,my-8);x.stroke()}if(E.m=='frown'){x.moveTo(px(0)-mw,my+16);x.quadraticCurveTo(px(0),my-14,px(0)+mw,my+16);x.stroke()}if(E.m=='wavy'){for(let i=0;i<=20;i++)x.lineTo(px(0)-mw+i*mw/10,my+Math.sin(i*1.25)*9);x.stroke()}
  if(E.m=='shout')mouth(mw*1.1,58,1);if(E.m=='o')mouth(mw*.6,36,0);
  if(E.m=='grit'||E.m=='grin'){const u=E.m=='grin'?-14:10;x.save();x.beginPath();x.moveTo(px(0)-mw*1.2,my+u);x.quadraticCurveTo(px(0),my+(E.m=='grin'?10:-18),px(0)+mw*1.2,my+u);x.quadraticCurveTo(px(0),my+(E.m=='grin'?62:46),px(0)-mw*1.2,my+u);x.fillStyle='#fffaf0';x.fill();x.stroke();x.clip();x.lineWidth=4;x.globalAlpha=.5;for(let i=-3;i<4;i++){x.beginPath();x.moveTo(px(0)+i*mw*.36,my-30);x.lineTo(px(0)+i*mw*.36,my+60);x.stroke()}x.restore()}
  if(E.vein){x.strokeStyle='#c01c14';x.lineWidth=10;for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1]]){x.beginPath();x.moveTo(px(.5)+a*9,py(.5)+b*30);x.quadraticCurveTo(px(.5)+a*9,py(.5)+b*9,px(.5)+a*30,py(.5)+b*9);x.stroke()}}
  if(E.sw)for(const[u,v]of[[-.64,.24],[.64,.32]]){x.fillStyle='rgba(180,226,255,.95)';x.strokeStyle='#3b7fb8';x.lineWidth=TOON?4:2;x.beginPath();x.moveTo(px(u),py(v)-26);x.quadraticCurveTo(px(u)+20,py(v)+10,px(u),py(v)+17);x.quadraticCurveTo(px(u)-20,py(v)+10,px(u),py(v)-26);x.fill();x.stroke()}
 E.bq&&E.bq(x,S);},!o.teacher&&!o.rl&&!o.hero);ft_.nm=fcC?normalOf(fcC,256,2.2,clayH):clayN.clone();ft_.nm.repeat.set(1,1);const d0=ft_.dispose.bind(ft_);ft_.dispose=()=>{ft_.nm.dispose();d0()};return ft_}
/* ================================================================
   黏土人物：腰、腳踝可動的骨架，外形全部由程式捏出來
   ================================================================ */
const shadeC=(c,l)=>'#'+new T.Color(c).offsetHSL(0,0,l).getHexString();
// 沿著一串中心點做粗細變化的條狀（頭髮、鬍子、眉毛）；N=厚度方向
function sweep(m,c,pts,w,th,seg=7){const n=pts.length,p=[],ix=[],uv=[],A=new T.Vector3(),B_=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3();for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],o=pts[i];A.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();B_.set(o[3],o[4],o[5]).normalize();C.crossVectors(A,B_).normalize();D.crossVectors(C,A);const t=i/(n-1),r=(t<.35?.72+t*.8:Math.pow(Math.max(0,1-(t-.35)/.65),.62))+.02;for(let k=0;k<seg;k++){const q=k/seg*PI*2,u=Math.cos(q)*w*r,v=Math.sin(q)*th*r;p.push(o[0]+C.x*u+D.x*v,o[1]+C.y*u+D.y*v,o[2]+C.z*u+D.z*v);uv.push(k/seg*2,t);if(i<n-1){const a_=i*seg+k,b_=i*seg+(k+1)%seg;ix.push(a_,a_+seg,b_,b_,a_+seg,b_+seg)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();m.add(g,c)}
// 貼著頭皮長的一束頭髮：az 方位（0=正面）、ph 從頭頂往下的角度；超過 1.75 之後直直垂下
function strand(m,c,az0,ph0,az1,ph1,w,lift=.1,r0=1.05){const L=[];for(let i=0;i<8;i++){const t=i/7,a=az0+(az1-az0)*t,ph=ph0+(ph1-ph0)*t,f=Math.min(ph,1.75),r=r0+.05*Math.sin(PI*t)+lift*t*t,dy=ph>1.75?(ph-1.75)*1.05:0;L.push([Math.sin(f)*Math.sin(a)*r,Math.cos(f)*r-dy,Math.sin(f)*Math.cos(a)*r,Math.sin(f)*Math.sin(a),Math.cos(f)*.9+.02,Math.sin(f)*Math.cos(a)])}sweep(m,c,L,w,w*.42)}
// 自由曲線的一束：從 p 往 d 長，sag 往下垂
function tuft(m,c,p,d,len,w,sag=.2,th=.55){const v=new T.Vector3(...d).normalize(),L=[];for(let i=0;i<7;i++){const t=i/6;L.push([p[0]+v.x*len*t,p[1]+v.y*len*t-sag*len*t*t,p[2]+v.z*len*t,p[0]*.6,.12,p[2]+.25])}sweep(m,c,L,w,w*th)}
function hairC(o){const m=new Mix(),c=o.hair,c2=shadeC(c,.035),st=o.style,sd=(o.seed||0)*1.7,J=(i,k=1)=>Math.sin(i*7.13+sd*3.1+k*2.7);
 const cap=(front,side,back)=>{const g=new T.SphereGeometry(1,30,22),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(Math.atan2(x,z)),lim=a<.75?front:a<1.75?front+(side-front)*((a-.75)/1):side+(back-side)*Math.min(1,(a-1.75)/.6),k=y>lim?1.055:.86;p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals();m.add(g,c)};
 // 一圈髮束：從頭頂附近往 a0~a1 方向梳下來
 const ring=(n,a0,a1,p0,p1,w,lift,tw=0,r0)=>{for(let i=0;i<n;i++){const u=n>1?i/(n-1):.5,a=a0+(a1-a0)*u;strand(m,i%2?c2:c,a-tw,p0,a+J(i)*.12,p1*(1+.07*J(i,2)),w,lift*(1+.5*J(i,3)),r0)}};
 if(rl_hair(st,{m,c,c2,cap,ring,J}))0;else if(st=='old'){cap(.62,.1,-.5);ring(9,PI*.52,PI*1.48,.7,2.5,.26,.05);m.add(new T.SphereGeometry(.3,14,10),c,[0,1.18,-.22]);m.add(new T.TorusGeometry(.2,.07,8,16),'#d63a2a',[0,.98,-.18],[PI/2-.15,0,0]);m.add(cyl(.035,.035,1.05,8),'#d9a43a',[0,1.2,-.22],[0,0,PI/2])}
 else if(st=='back'||st=='bun'){const f=st=='bun';cap(f?.5:.56,.06,f?-.3:-.5);for(let i=-6;i<=6;i++){const x=i*.138,q=Math.sqrt(1-x*x),L=[];for(let j=0;j<10;j++){const t=j/9,a=(f?1.06:.98)-.1*Math.abs(x)-t*(f?2.9:3.1),r=q*(1.045+(f?.03:.075)*Math.sin(PI*Math.min(1,t*1.5))),X=x*(f?1.05-.55*t*t:1.04);L.push([X,Math.cos(a)*r,Math.sin(a)*r,x,Math.cos(a)*q,Math.sin(a)*q])}sweep(m,i%2?c2:c,L,.115,.06)}
  for(const s of[-1,1])ring(4,s*1.3,s*2.0,.75,f?1.5:1.75,.2,.0,f?-s*.0:0);ring(7,PI*.62,PI*1.38,.8,f?1.7:2.05,.25,.0);if(f){m.add(new T.SphereGeometry(.36,18,14),c,[0,.12,-1.2],null,[1.05,.95,.8]);for(let i=0;i<7;i++){const L=[],p=i/7*PI*2;for(let j=0;j<8;j++){const t=j/7,a=p+t*2.1,r=.36*Math.sin(.25+t*1.35);L.push([Math.cos(a)*r,.12+Math.sin(a)*r*.95,-1.2-.31*Math.cos(.25+t*1.35),Math.cos(a)*r,Math.sin(a)*r,-.3])}sweep(m,i%2?c2:c,L,.1,.05)}m.add(new T.TorusGeometry(.27,.045,8,20),'#f2c23a',[0,.12,-1.0],null)}}
 else if(st=='part'){cap(.5,.12,-.42);for(let i=0;i<8;i++)strand(m,i%2?c2:c,-.75+i*.06,.32,-.75+i*.3,1.18+.05*J(i),.2,.07);ring(4,-1.1,-1.75,.5,1.6,.2,.02);ring(4,1.35,1.8,.5,1.6,.2,.02);ring(9,PI*.6,PI*1.4,.25,2.0,.25,.03);ring(5,PI*.8,PI*1.2,.1,1.3,.26,.05)}
 else if(st=='bob'){cap(.46,-.1,-.7);ring(8,-.95,.95,.25,1.24,.2,.05);for(const s of[-1,1])ring(5,s*1.12,s*1.75,.35,2.75,.24,.07);ring(10,PI*.56,PI*1.44,.35,2.85,.27,.06);ring(6,PI*.6,PI*1.4,.12,1.8,.3,.1)}
 else if(st=='long'){cap(.52,-.1,-.8);for(const s of[-1,1]){for(let i=0;i<4;i++)strand(m,i%2?c2:c,s*.08,.16+i*.05,s*(.72+i*.2),1.36+i*.12,.2,.04);ring(4,s*1.25,s*1.8,.3,3.3,.22,.02)}ring(10,PI*.58,PI*1.42,.3,3.7,.27,.02);ring(5,PI*.7,PI*1.3,.1,2.2,.32,.05)}
 else if(st=='pony'){cap(.46,.0,-.35);ring(7,-.9,.9,.3,1.16,.19,.06,.25);for(const s of[-1,1])strand(m,c2,s*1.0,.6,s*1.25,2.35,.13,.06);ring(9,PI*.5,PI*1.5,.3,1.75,.26,-.02);const y=o.low?-.15:.35;m.add(new T.TorusGeometry(.15,.06,8,14),o.tieC||'#e2483a',[0,y,-1.08],[.5,0,0]);for(let i=0;i<6;i++)tuft(m,i%2?c2:c,[(i-2.5)*.05,y,-1.08],[(i-2.5)*.13,-.55,-.62],1.55,.17,.45)}
 else if(st=='twin'){cap(.46,.0,-.35);ring(8,-.95,.95,.25,1.2,.19,.05);ring(9,PI*.5,PI*1.5,.3,1.75,.26,-.02);for(const s of[-1,1]){m.add(new T.TorusGeometry(.13,.055,8,14),o.tieC||'#2f8fe0',[s*1.0,.0,-.42],[0,0,s*.3]);for(let i=0;i<4;i++)tuft(m,i%2?c2:c,[s*1.0,.0,-.42+(i-1.5)*.05],[s*.55,-1,(i-1.5)*.12],1.3,.17,.1)}}
 else if(st=='wild'){cap(.55,.05,-.5);for(let i=0;i<46;i++){const u=.98-i/46*1.4,a=i*2.4,q=Math.sqrt(Math.max(0,1-u*u));if(Math.cos(a)*q>.5&&u<.6)continue;tuft(m,i%3?c:c2,[Math.sin(a)*q*.92,u*.95,Math.cos(a)*q*.92],[Math.sin(a)*q,u+.32,Math.cos(a)*q-.08],.62+.28*Math.abs(J(i)),.19,-.02,.7)}}
 else if(st=='genius'){cap(.6,.05,-.5);for(let i=0;i<11;i++){const a=-1.2+i*.24;strand(m,i%2?c2:c,a,.72,a*1.5+PI*(a>0?.35:-.35),1.0,.17,.35)}for(let i=0;i<34;i++){const s=i%2?1:-1,k=(i>>1)/17,a=s*(1.25+k*1.6),u=.75-((i*5)%17)/17*1.15,q=Math.sqrt(Math.max(0,1-u*u));tuft(m,i%3?c:c2,[Math.sin(a)*q*.94,u*.95,Math.cos(a)*q*.94],[Math.sin(a)*1.1,.12+.3*J(i),Math.cos(a)*.7-.25],.55+.25*Math.abs(J(i,2)),.17,.22,.7)}}
 else if(st=='comb'){const g=new T.SphereGeometry(1,30,20),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=y<.36&&y>-.55&&z<.28&&!(Math.abs(x)>.75&&z>-.25&&y<.02)?1.045:.86;p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals();m.add(g,c);for(const s of[-1,1])ring(5,s*1.45,s*2.4,1.15,1.95,.17,.0);ring(5,PI*.8,PI*1.2,1.15,2.1,.2,.0);for(let i=0;i<8;i++){const L=[],z=-.42+i*.1;for(let k=0;k<8;k++){const a=-1.12+k/7*2.1,q=Math.sqrt(1-z*z)*1.045;L.push([Math.sin(a)*q,Math.cos(a)*q,z+.05*Math.sin(k),Math.sin(a),Math.cos(a),z])}sweep(m,i%2?c2:c,L,.045,.035,6)}}
 else if(st=='crew'){cap(.48,.05,-.4);for(let i=0;i<30;i++){const u=1-i/30*.75,a=i*2.4,q=Math.sqrt(1-u*u);if(Math.cos(a)*q>.72)continue;tuft(m,i%2?c2:c,[Math.sin(a)*q*.98,u*.98,Math.cos(a)*q*.98],[Math.sin(a)*q*.8,u,Math.cos(a)*q*.8+.15],.26,.13,0,.8)}}
 else{ // 蓬鬆短髮（主角與男同學）：由髮旋往外梳，瀏海分束、髮尾微翹
  cap(.5,.05,-.48);ring(8,-1.0,1.0,.22,1.13,.21,.12,.3);for(const s of[-1,1])ring(3,s*1.2,s*1.65,.4,1.62,.19,.08);ring(9,PI*.55,PI*1.45,.55,2.02,.25,.16);ring(8,PI*.5,PI*1.5,.2,1.4,.27,.17,.25);for(let i=0;i<7;i++)strand(m,i%2?c:c2,i*.9,.05,i*.9+.5,.78,.23,.2)}
 // 鬍子
 const bd=o.beard;if(bd=='long'){for(let i=0;i<9;i++){const x=(i-4)/4;tuft(m,i%2?c2:c,[x*.5,-.6+Math.abs(x)*.32,.66-Math.abs(x)*.26],[x*.2,-1,.24-.12*Math.abs(x)],(o.bl||2.2)-Math.abs(x)*1.2,.17,.0,.6)}for(const s of[-1,1])tuft(m,c2,[s*.04,-.42,.95],[s*.95,-.5,.02],.85,.1,.5,.6)}
 if(bd=='full'){for(let r=0;r<2;r++)for(let i=0;i<11;i++){const a=(i-5)*.24;tuft(m,(i+r)%2?c2:c,[Math.sin(a)*(.84-r*.08),-.46-r*.22-.1*Math.cos(a),Math.cos(a)*(.84-r*.05)],[Math.sin(a)*.35,-1,Math.cos(a)*.3],.42,.14,0,.6)}for(const s of[-1,1])tuft(m,c,[s*.04,-.4,.96],[s,-.35,-.05],.5,.11,.3,.7)}
 if(bd=='stache')for(const s of[-1,1])for(let i=0;i<4;i++)tuft(m,i%2?c2:c,[s*(.03+i*.05),-.36-i*.02,1.0-i*.02],[s*(.5+i*.2),-.8,.12],.42-i*.03,.12,.12,.7);
 if(bd=='thin')for(const s of[-1,1])tuft(m,c,[s*.02,-.41,.97],[s*1,-.22,-.05],.34,.06,.35,.7);
 return m}
// 頭：圓潤的蛋形，下巴、顴骨、眼窩
const sqF=(x,y)=>{const a=Math.abs(x),b=Math.abs(y),h=Math.hypot(a,b);return h<.05?1:1+(h/Math.pow(a**5+b**5,.2)-1)*(y<0?.95:.7)};
function headC(tc,sq){const g=new T.SphereGeometry(1,36,28),p=g.attributes.position,uv=g.attributes.uv,ga=(a,b,s)=>Math.exp(-(a*a+b*b)/s);for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=z>-.05;uv.setXY(i,f?.5+x*.49:x<0?.012:.988,f?.5+y*.49:.6);let sx=1,sz=1;if(y<0){sx=1-(sq?.03:tc?.24:.27)*Math.pow(-y,1.8);sz=z<0?1-.42*Math.pow(-y,1.2):1-.05*-y}if(z>0)z*=.95;x*=sx;z*=sz;if(z>.2){for(const s of[-1,1]){z-=.06*ga(x-s*.36,(y-.02)*.95,.03);z+=.045*ga(x-s*.48,y+.34,.05)}z+=.05*ga(x,y+.86,.04)+.03*ga(x*.6,y-.22,.012)}if(sq){const f=sqF(x,y);x*=f;y*=f}p.setXYZ(i,x,y,z)}g.computeVertexNormals();return g}
const HEADC=[headC(0),headC(1),headC(1,1)];
const LEG_A=.355,LEG_B=.3;
// 環與環之間補平滑的過渡（不會過衝），讓肩膀、手臂、小腿的線條圓順
function smR(L,n){const o=[],q=L.length,T_=(i,c)=>{if(i<1||i>q-2)return 0;const a=L[i][c]-L[i-1][c],b=L[i+1][c]-L[i][c];return a*b<=0?0:2*a*b/(a+b)};for(let i=0;i<q-1;i++){const A=L[i],B_=L[i+1];for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t,r=[];for(let c=0;c<5;c++)r.push((2*t3-3*t2+1)*A[c]+(t3-2*t2+t)*T_(i,c)+(3*t2-2*t3)*B_[c]+(t3-t2)*T_(i+1,c));r.push(t<.5?A[5]:B_[5]);o.push(r)}}o.push(L[q-1]);return o}
function person2(o){const lof=(L,s,f)=>loft(smR(L,o.teacher||o.hero?3:2),s,f);
 const g=new T.Group(),k={g,o,ex:'',r2:1},b=k.body=new T.Group(),tc=!!o.teacher,fem=!!o.girl,F=tc?(fem?1.0:1.07)*(o.build||1):(fem?.95:1)*(o.rl?o.build:1),sh=o.shirt,sk=o.skin,pt=o.pants,sd=shadeC(sh,-.08),bl=o.belly||0,W=o.waist||(fem?.86:1);g.add(b);k.F=F;k.bl=bl;
 // 腰：上半身在 tw 裡轉，tor 保持原本座標
 const tw=k.waist=new T.Group(),tor=k.tor=new T.Group();tw.position.y=.84;tor.position.y=-.84;tw.add(tor);b.add(tw);
 const hip=new Mix();hip.add(lof([[.665,.075*F,.085*F,0,0,pt],[.69,.125*F,.105*F,0,-.004,pt],[.76,(fem?.142:.133)*F,.112*F+bl*.4,0,bl*.3-.004,pt],[.83,.122*F*W,.1*F+bl*.7,0,bl*.6,pt],[.87,.112*F*W,.092*F+bl*.7,0,bl*.6,pt]],22));hip.to(b,CLOTH);
 const t=new Mix();
 if(tc)t.add(lof([[.79,.128*F*W,.106*F+bl,0,bl*.7,sh],[.86,.124*F*W,.103*F+bl,0,bl*.8,sh],[.95,.136*F*(W+.04),.107*F+bl*.6,0,bl*.5,sh],[1.03,.15*F,(fem?.122:.112)*F+bl*.2,0,fem?.012:.004,sh],[1.095,.153*F,.101*F,0,0,sh],[1.135,.128*F,.087*F,0,-.004,sh],[1.165,.09*F,.072*F,0,-.006,sh],[1.195,.054*F,.056*F,0,-.004,sh]],24,.014));
 else if(o.rl)rl_torso(t,tor,o,F);else if(o.hero)t.add(lof([[.783,.128,.106,0,0,shadeC(sh,-.12)],[.775,.149,.128,0,0,shadeC(sh,-.08)],[.785,.151,.13,0,0,sh],[.84,.1455,.121,0,0,sh],[.9,.1445,.1155,0,0,sh],[1.0,.147,.111,0,.002,sh],[1.09,.148,.1,0,0,sh],[1.135,.128,.087,0,-.004,sh],[1.165,.09,.072,0,-.006,sh],[1.195,.054,.056,0,-.004,sh]],24,.02));else t.add(lof([[.7,.156*F,.13*F,0,0,sd],[.712,.16*F,.134*F,0,0,sh],[.8,.146*F,.122*F,0,0,sh],[.9,.14*F,.112*F,0,0,sh],[1.0,.147*F,.11*F,0,.002,sh],[1.09,.15*F,.1*F,0,0,sh],[1.135,.128*F,.087*F,0,-.004,sh],[1.165,.09*F,.072*F,0,-.006,sh],[1.195,.054*F,.056*F,0,-.004,sh]],24,.02));
 const nk=new Mix();nk.add(lof([[1.14,.052*F,.052*F,0,-.002,sk],[1.2,.043*F,.045*F,0,.002,sk],[1.28,.042*F,.044*F,0,.01,sk]],14));nk.to(tor,SKIN);
 if(o.rl)0;else if(!tc){for(const s of[-1,1])t.add(rbox(.075,.016,.055,.006),shadeC(sh,-.02),[s*.04,1.178,.064],[.62,s*-.4,s*-.5]);t.add(rbox(.013,.36,.01,.004),sd,[0,.93,.118],[.0,0,0]);for(let i=0;i<4;i++)t.add(new T.SphereGeometry(.008,8,6),'#8a97a8',[0,1.06-i*.085,.118]);t.add(rbox(.06,.062,.01,.004),shadeC(sh,-.035),[.075,1.02,.107],[-.04,.35,0]);if(!o.hero){t.add(rbox(.032,.03,.022,.008),o.trim||'#2f63b0',[0,1.142,.098]);for(const s of[-1,1])t.add(rbox(.055,.036,.014,.006),o.trim||'#2f63b0',[s*.036,1.136,.1],[0,0,s*.4])}}
 else if(o.collar!==0)for(const s of[-1,1])t.add(rbox(.06,.016,.05,.006),o.collar||sh,[s*.036,1.182,.06],[.55,s*-.45,s*-.5]);
 t.to(tor,CLOTH);
 const leg=s=>{const l=new T.Group();l.position.set(s*.072*F,.735,0);b.add(l);const a=new Mix(),lg=o.long||o.lp;
  if(lg)a.add(lof([[.05,.05*F,.06*F,s*-.006,0,pt],[.02,.076*F,.09*F,0,0,pt],[-.1,.077*F,.087*F,0,.002,pt],[-.24,.064*F,.07*F,0,.004,pt],[-.365,.053*F,.057*F,0,.002,pt]],14,.02));
  else{a.add(lof([[.05,.05,.06,s*-.006,0,pt],[.02,.076*F,.092*F,0,0,pt],[-.1,.085*F,.097*F,0,0,pt],[-.24,.092*F,.1*F,0,.003,pt],[-.262,.093*F,.101*F,0,.003,shadeC(pt,-.05)],[-.258,.06,.064,0,0,shadeC(pt,-.1)]],16,.03));a.add(lof([[-.2,.058*F,.064*F,0,.002,sk],[-.3,.05*F,.054*F,0,.004,sk],[-.365,.045*F,.049*F,0,.004,sk]],12))}a.to(l,CLOTH);
  const kn=new T.Group();kn.position.set(0,-LEG_A,0);l.add(kn);const c=new Mix();
  c.add(lg?lof([[.045,.03*F,.034*F,0,.004,pt],[.02,.053*F,.057*F,0,.003,pt],[-.09,.053*F,.06*F,0,-.008,pt],[-.2,.047*F,.053*F,0,-.003,pt],[-.3,.05*F,.058*F,0,.002,pt],[-.303,.03,.034,0,0,shadeC(pt,-.1)]],14,.015):lof([[.045,.026,.03,0,.004,sk],[.015,.045*F,.05*F,0,.004,sk],[-.08,.048*F,.056*F,0,-.01,sk],[-.17,.038*F,.043*F,0,-.004,sk],[-.2,.034,.038,0,-.002,sk],[-.202,.041,.045,0,-.002,'#fbfaf5'],[-.225,.042,.046,0,-.001,'#fbfaf5'],[-.31,.036,.041,0,0,'#fbfaf5']],14));c.to(kn,CLOTH);
  const ft=new T.Group();ft.position.set(0,-LEG_B,0);kn.add(ft);const f=new Mix(),so=o.shoe||'#2c4f8f',sl=tc?'#17120f':'#fbfaf5',y=-.083;
  if(o.heel){f.add(lof([[y+.012,.036,.1,0,.05,so],[y+.03,.038,.098,0,.046,so],[y+.055,.034,.07,0,.022,so],[y+.085,.032,.04,0,-.004,so]],16));f.add(cyl(.012,.009,.05,8),so,[0,y+.022,-.045])}
  else f.add(lof([[y,.043,.112,0,.036,sl],[y+.02,.046,.117,0,.037,sl],[y+.024,.043,.111,0,.035,so],[y+.055,.041,.096,0,.026,so],[y+.085,.037,.062,0,.0,so],[y+.11,.038,.048,0,-.008,so]],18));
  if(!tc)for(let i=0;i<3;i++)f.add(rbox(.042,.009,.012,.004),'#fbfaf5',[0,y+.086-i*.012,.038+i*.02],[.55,0,0]);f.to(ft,CLOTH);return[l,kn,ft]};
 [k.lL,k.kL,k.fL]=leg(-1);[k.lR,k.kR,k.fR]=leg(1);
 const HD=s=>{const h=new Mix();h.add(rbox(.036,.07,.066,.013,1),sk,[0,-.04,.002]);for(let i=0;i<4;i++){const z=-.024+i*.0168,y=-.08+Math.abs(i-1.4)*.005;h.add(new T.CapsuleGeometry(.0098,.022,3,7),sk,[s*-.006,y,z]);h.add(new T.CapsuleGeometry(.0094,.022,3,7),sk,[s*-.024,y-.009,z],[0,0,s*-1.2])}h.add(new T.CapsuleGeometry(.0112,.03,3,8),sk,[s*-.02,-.046,.04],[-.6,0,s*-.5]);const q=h.geo(),z=tc?(fem?1:1.14):1.02;q.scale(z,z,z);q.translate(0,-.205,0);return q};
 const arm=s=>{const a=new T.Group();a.position.set(s*.139*F,1.105,-.002);tor.add(a);const m=new Mix(),lg=o.long;
  if(lg)m.add(lof([[.05,.008*F,.012*F,s*-.016,0,sh],[.044,.026*F,.031*F,s*-.012,0,sh],[.028,.043*F,.047*F,s*-.006,0,sh],[-.004,.052*F,.055*F,0,0,sh],[-.07,.047*F,.05*F,0,0,sh],[-.17,.042*F,.045*F,0,0,sh],[-.245,.039*F,.042*F,0,0,sh]],14,.02));
  else{m.add(lof([[.05,.008,.012,s*-.016,0,sh],[.044,.026,.031,s*-.012,0,sh],[.028,.043,.048,s*-.006,0,sh],[-.004,.053,.057,0,0,sh],[-.07,.058,.062,0,0,sh],[-.135,.064,.068,0,0,sh],[-.148,.064,.068,0,0,sd],[-.142,.042,.044,0,0,sd]],14,.02));m.add(lof([[-.1,.04,.042,0,0,sk],[-.19,.036,.038,0,0,sk],[-.245,.033,.036,0,0,sk]],12))}m.to(a,CLOTH);
  const e=new T.Group();e.position.set(0,-.235,0);a.add(e);const c=new Mix();c.add(lg?lof([[.03,.026*F,.03*F,0,0,sh],[.012,.039*F,.042*F,0,0,sh],[-.07,.039*F,.042*F,0,0,sh],[-.185,.035*F,.038*F,0,0,sh],[-.188,.022,.026,0,0,shadeC(sh,-.12)]],12,.015):lof([[.03,.022,.026,0,0,sk],[.01,.034,.037,0,0,sk],[-.06,.036,.039,0,0,sk],[-.15,.027,.03,0,0,sk],[-.205,.022,.027,0,0,sk]],12));if(lg)c.add(lof([[-.17,.025,.028,0,0,sk],[-.21,.023,.027,0,0,sk]],10));c.add(HD(s),0);c.to(e,SKIN);return[a,e]};
 [k.aL,k.eL]=arm(-1);[k.aR,k.eR]=arm(1);
 const h=k.head=new T.Group();h.position.set(0,1.21,o.hunch?.035:.004);tor.add(h);const hs=o.hs3||(tc?(fem?[.095,.118,.108]:[.097,.126,.111]):[.1,.12,.111]),hd=k.hd=new T.Group();hd.position.set(0,hs[1]*.93,.012);hd.scale.set(...hs);h.add(hd);
 k.fm=Std({roughness:.8,bumpScale:2.5});const fm=new T.Mesh(HEADC[o.sq?2:tc&&!o.young?1:0],k.fm);fm.castShadow=fm.receiveShadow=true;hd.add(fm);
 const er=new Mix(),ns=o.nose||(tc?(fem?.1:.16):.085);for(const s of[-1,1]){er.add(new T.SphereGeometry(1,12,10),sk,[s*.99,-.1,-.06],[0,s*.35,s*-.1],[.09,.23,.15]);er.add(new T.SphereGeometry(1,8,6),shadeC(sk,-.1),[s*1.055,-.09,-.03],[0,s*.35,0],[.035,.13,.08])}
 er.add(new T.SphereGeometry(ns,14,12),shadeC(sk,-.02),[0,-.24,.97],null,[1,1,1.05]);if(tc&&!fem){er.add(new T.SphereGeometry(ns*.62,10,8),shadeC(sk,-.02),[0,-.1,.95],null,[.8,1.7,.7]);for(const s of[-1,1])er.add(new T.SphereGeometry(ns*.5,8,6),shadeC(sk,-.03),[s*ns*.8,-.27,.93])}er.to(hd,SKIN);
 {const H_=hairC(o);if(o.sq)for(let i=0;i<H_.p.length;i+=3)if(H_.p[i+2]<.75||H_.p[i+1]>0){const f=sqF(H_.p[i],H_.p[i+1]);H_.p[i]*=f;H_.p[i+1]*=f}H_.to(hd,HAIR)};k.gl=new T.Group();h.add(k.gl);
 if(o.glasses&&o.half){ // 眉框眼鏡：上緣粗的深色框，下緣細金屬
  const m=new Mix(),y=hs[1]*.93-.003,P=q=>{const c=Math.cos(q),s=Math.sin(q);return new T.Vector3(.0335*Math.sign(c)*Math.pow(Math.abs(c),.55),.0265*Math.sign(s)*Math.pow(Math.abs(s),.6),0)},tube=(a,b,r,n,cl)=>new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:n+1-(cl?1:0)},(_,i)=>P(a+(b-a)*i/n)),!!cl),n*2,r,7,!!cl);
  for(const s of[-1,1]){const X=s*.0395;m.add(tube(0,PI*2,.0019,28,1),o.glR,[X,y,.122],[0,s*.2,0]);m.add(tube(.12,PI-.12,.0046,16),o.glC,[X,y+.0008,.1225],[0,s*.2,0]);m.add(rbox(.013,.0075,.008,.002),o.glR,[s*.077,y+.0165,.113],[0,s*.35,0]);m.add(rbox(.0045,.006,.115,.002),o.glC,[s*.086,y+.015,.056],[0,s*-.16,0])}m.add(rbox(.016,.0032,.005,.0015),o.glR,[0,y+.0135,.127]);m.add(rbox(.013,.0026,.005,.0012),o.glR,[0,y+.007,.127]);m.to(k.gl,PAINT)}
 else if(o.glasses){const m=new Mix(),gy_=hs[1]*.93-.002,gc=o.glC||'#26222a';for(const s of[-1,1]){m.add(new T.TorusGeometry(.0305,.0042,8,26),gc,[s*.0375,gy_,.122],[0,s*.2,0]);m.add(rbox(.005,.007,.12,.002),gc,[s*.083,gy_+.004,.058],[0,s*-.2,0])}m.add(rbox(.02,.0055,.006,.002),gc,[0,gy_+.004,.126]);m.to(k.gl,PAINT)}
 if(o.rl)rl_extra(k,o,F);k.face=n=>{if(n!=k.ex){k.ex=n;k.fm.map=faceTex(o,n);k.fm.normalMap=k.fm.map.nm||clayN;k.fm.needsUpdate=!k.rd;k.rd=1}};k.face('calm');k.sh=blob(.62*(tc?1.3:1),.5*(tc?1.3:1));k.pw=0;k.pa=[0,0];k.wx=[0,0];k.fz=[0,0];k.pr2=[0,0];return k}

/* ---------- 收尾姿勢：腰帶動、重心轉移、雙腳踩地、手臂與武器避開身體、裙襬跟著腿 ---------- */
const sV=new T.Vector3(),sW=new T.Vector3(),sM=new T.Matrix4(),sI=new T.Matrix4(),sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function settle(k,dt,plant,air){if(!k.r2)return;const b=k.body,R=b.rotation,x=R.x,z=R.z;let y=R.y%(PI*2);if(y>PI)y-=PI*2;if(y<-PI)y+=PI*2;
 // 軀幹：大動作由腰扭轉，倒地或轉圈時整個身體一起
 const whole=Math.max(sst(.65,1.05,Math.abs(x)),sst(.6,1,Math.abs(z))),spin=sst(1.2,1.7,Math.abs(y)),fy=spin+(1-spin)*.36,fx=whole+(1-whole)*.3,fz=whole+(1-whole)*.45;
 R.set(x*fx,y*fy,z*fz);k.waist.rotation.set(x*(1-fx),y*(1-fy),z*(1-fz));
 const st=k.sat?0:1;b.position.z=st*(1-whole)*clamp(x,-.5,.7)*.2;if(plant&&!k.sat)b.position.y-=(1-whole)*(.05*Math.min(1,Math.abs(y))+.06*Math.min(1,Math.abs(x)*1.5)+.012);
 // 腿
 k.pw=damp(k.pw,plant?1:0,16,dt);if(!k.sat){b.updateMatrix();sI.copy(b.matrix).invert();let low=9;
  for(let i=0;i<2;i++){const l=i?k.lR:k.lL,kn=i?k.kR:k.kL,f=i?k.fR:k.fL,s=i?1:-1,rx=l.rotation.x,v=dt>0?(rx-k.pr2[i])/dt:0;k.pr2[i]=rx;
   const kick=sst(.95,1.25,-rx),w=k.pw*(1-kick);let fxx=rx,fk=kn.rotation.x;if(!plant){fk=Math.max(fk*.5,.1+clamp(-v*.1,0,1.35)+Math.max(0,rx)*.55)}else if(kick>0)fk*=.4;
   if(w>.01){const tz=clamp(-Math.sin(rx)*.62,-.42,.46);const o=k.fz[i];k.fz[i]=damp(o,tz,18,dt);const mv=dt>0?Math.min(.09,Math.abs(k.fz[i]-o)/dt*.035):0;sV.set(s*(.085+.05*Math.min(1,Math.abs(tz)*2.4)+.02)*k.F,.083+mv,k.fz[i]).applyMatrix4(sI);const dx=sV.x-l.position.x,dy=sV.y-l.position.y,dz=sV.z,L=clamp(Math.hypot(dx,dy,dz),.3,LEG_A+LEG_B-.004),c1=Math.acos(clamp((LEG_A*LEG_A+L*L-LEG_B*LEG_B)/(2*LEG_A*L),-1,1)),bend=PI-Math.acos(clamp((LEG_A*LEG_A+LEG_B*LEG_B-L*L)/(2*LEG_A*LEG_B),-1,1)),hx=Math.atan2(-dz,-dy)-c1,hz_=Math.asin(clamp(dx/L,-.9,.9));
     l.rotation.x=fxx+(hx-fxx)*w;l.rotation.z=hz_*w;kn.rotation.x=fk+(bend-fk)*w}else{l.rotation.x=fxx;l.rotation.z=0;kn.rotation.x=fk;k.fz[i]=clamp(-Math.sin(rx)*.62,-.42,.46)}
   const tot=R.x+l.rotation.x+kn.rotation.x;f.rotation.set(clamp(-tot,-1,.9)*(w>.5?1:.35+.65*w)+(1-w)*clamp(l.rotation.x,0,.6)*.5,s*.14,clamp(-l.rotation.z-R.z,-.5,.5)*w);
   const a=R.x+l.rotation.x,y0=b.position.y+l.position.y*Math.cos(R.x)-Math.cos(a)*LEG_A-Math.cos(tot)*LEG_B-.083;low=Math.min(low,y0)}
  if(air&&whole<.2){const w=low+k.g.position.y/k.g.scale.y;if(w<0)b.position.y-=w}
  if(!air&&whole<.2)b.position.y-=clamp(low,-.2,.02+.1*(1-k.pw))*(1-k.pw)}
 else{k.fL.rotation.set(0,-.1,0);k.fR.rotation.set(0,.1,0);k.lL.rotation.z=k.lR.rotation.z=0}
 b.updateMatrix();k.waist.updateMatrix();
 // 手臂與武器：碰到身體或頭就把手臂往外推，武器碰到地就抬起來
 const T1=k.F;for(let i=0;i<2;i++){const a=i?k.aR:k.aL,e=i?k.eR:k.eL,s=i?1:-1,wp=i?k.wR:k.wL,z0=a.rotation.z,held_=wp&&wp.visible&&wp.tp&&wp.tp[1][1]>.45;let n=0,hit=1;e.updateMatrix();
  if(held_)wp.updateMatrix();
  for(;n<(k.np?1:11)&&hit;n++){a.rotation.z=z0+s*.085*n;a.updateMatrix();hit=0;for(let q=0;q<(held_?8:3)&&!hit;q++){if(q<3){sV.set(0,q?-.09-.13*(q-1):0,0);sV.applyMatrix4(e.matrix).applyMatrix4(a.matrix)}else{sV.set(0,-.3+(q-3)*.3,0);const top=wp.tp[1][1];if(sV.y>top)continue;sV.applyMatrix4(wp.matrix).applyMatrix4(e.matrix).applyMatrix4(a.matrix)}
     const m=q<3?.036*T1:.03,y_=sV.y,bz=k.bl*.6;if(y_>.66&&y_<1.16){const rx=(.15-(y_>1.08?.03:0))*T1+m-(q==0?.03:0),rz=.108*T1+k.bl+m;if((sV.x/rx)**2+((sV.z-bz)/rz)**2<1)hit=1}else if(y_>=1.16&&y_<1.52){if(Math.hypot(sV.x/(.112+m),(y_-1.355)/(.14+m),(sV.z-.012)/(.125+m))<1)hit=1}}}
  const need=(n-1)*.085;k.pa[i]=need>k.pa[i]?damp(k.pa[i],need,40,dt):damp(k.pa[i],need,10,dt);a.rotation.z=z0+s*k.pa[i];a.updateMatrix();
  if(held_){const x0=wp.rotation.x;let d=0;sM.copy(b.matrix).multiply(k.waist.matrix).multiply(k.tor.matrix.makeTranslation(0,-.84,0)).multiply(a.matrix).multiply(e.matrix);const ly=(dx)=>{wp.rotation.x=x0+dx;wp.updateMatrix();sV.set(0,wp.tp[1][1]*1.02,0).applyMatrix4(wp.matrix).applyMatrix4(sM);return sV.y};let y1=ly(0);if(y1<.05){const g1=ly(.12),dir=g1>y1?1:-1;for(let q=1;q<14;q++){d=dir*.1*q;if(ly(d)>=.05)break}}k.wx[i]=damp(k.wx[i],d,Math.abs(d)>Math.abs(k.wx[i])?45:12,dt);wp.rotation.x=x0+k.wx[i]}}
 // 布料：長袍、披風、衣襬
 if(k.cu)cuStep(k,dt);if(k.cl)for(const q of k.cl)clothStep(k,q,dt)}
// 寬褲：中心線從大腿慢慢彎到小腿，褲口稍微慢半拍；左右張開的腿不會把褲管帶開
function cuStep(k,dt){for(const q of k.cu){const rx=q.l.rotation.x,h=Math.min(dt,.05),vel=h>0?clamp((rx-q.r)/h,-14,14):0;q.r=rx;if(h>0){q.v+=((-vel*.03-q.w)*150-q.v*15)*h;q.w=clamp(q.w+q.v*h,-.3,.3)}else if(k.sat)q.w=q.v=0;
  const bend=q.kn.rotation.x*.96,Z=q.z,H=(CU_T-CU_H)/CU_N;let y=CU_T,z=0;for(let i=0;i<=CU_N;i++){const Y=CU_T-H*i,u=i/CU_N,a=bend*(1-sst(-CU_K-.09,-CU_K+.13,Y))+q.w*u*u;Z[i*3]=y;Z[i*3+1]=z;Z[i*3+2]=a;y-=Math.cos(a)*H;z-=Math.sin(a)*H}
  const P=q.m.geometry.attributes.position,p=P.array,b=q.b,N_=q.m.geometry.attributes.normal,o=N_.array,nn=q.n,sq=k.sat?.72:1,lz=q.l.rotation.z,rz=-clamp(lz,-.11,.11);for(let i=0;i<p.length;i+=3){const f=clamp((CU_T-b[i+1])/H,0,CU_N-.001),j=(f|0)*3,t=f-(f|0),a=Z[j+2]+(Z[j+5]-Z[j+2])*t,cy=Z[j]+(Z[j+3]-Z[j])*t,cz=Z[j+1]+(Z[j+4]-Z[j+1])*t,zz=b[i+2]*sq,sa=Math.sin(a),ca=Math.cos(a);o[i]=nn[i];o[i+1]=nn[i+1]*ca-nn[i+2]*sa;o[i+2]=nn[i+1]*sa+nn[i+2]*ca;p[i]=b[i]-rz*(b[i+1]-CU_T);p[i+1]=cy-sa*zz;p[i+2]=cz+ca*zz}
  P.needsUpdate=N_.needsUpdate=true}}
/* ---------- 布料模擬：每個頂點用彈簧追著身體跑，越往下越鬆；長袍會被腿撐開，走動與揮擊時甩動 ---------- */
const cM=new T.Matrix4(),cI=new T.Matrix4(),cJ=[0,1].map(()=>[new T.Vector3(),new T.Vector3(),new T.Vector3()]);
function clothOf(k,m,o){const b=Float32Array.from(m.geometry.attributes.position.array),n=b.length/3,w=new Float32Array(n);let lo=9,hi=-9;for(let i=0;i<n;i++){lo=Math.min(lo,b[i*3+1]);hi=Math.max(hi,b[i*3+1])}for(let i=0;i<n;i++)w[i]=clamp((hi-b[i*3+1])/(hi-lo),0,1);m.frustumCulled=false;(k.cl=k.cl||[]).push({m,b,w,n,x:new Float32Array(n*3),v:new Float32Array(n*3),gap:.012,soft:1,...o})}
function clothStep(k,q,dt){const g=q.m.geometry,P_=g.attributes.position,p=P_.array,b=q.b;q.m.updateWorldMatrix(true,false);cM.copy(q.m.matrixWorld);cI.copy(cM).invert();const e=cM.elements,f=cI.elements;
 if(q.legs)for(let i=0;i<2;i++){const l=i?k.lR:k.lL,kn=i?k.kR:k.kL,J=cJ[i];l.updateMatrix();kn.updateMatrix();J[0].copy(l.position);J[1].set(0,-LEG_A,0).applyMatrix4(l.matrix);J[2].set(0,-LEG_B-.02,0).applyMatrix4(kn.matrix).applyMatrix4(l.matrix);for(const n of[0,1]){const a=J[n],c=J[n+1],d=Math.abs(a.y-c.y);J[3+n]=Math.min(2.2,a.distanceTo(c)/Math.max(.05,d))}}
 const far=!q.on||Math.hypot(q.x[0]-e[12],q.x[2]-e[14])>2.5||dt<=0;q.on=1;const N=dt>.02?2:1,h=Math.min(dt,.05)/N;
 for(let i=0;i<q.n;i++){const j=i*3,w=q.w[i];let x=b[j],y=b[j+1],z=b[j+2],need=0,u=0,v=0;const r=Math.hypot(x,z);
  if(q.legs&&r>.03){u=x/r;v=z/r;for(const J of cJ){let cx,cz,rr;if(y>J[1].y){const t=clamp((J[0].y-y)/Math.max(.05,J[0].y-J[1].y),0,1);cx=J[0].x+(J[1].x-J[0].x)*t;cz=J[0].z+(J[1].z-J[0].z)*t;rr=(.09-.02*t)*J[3]}else{const t=clamp((J[1].y-y)/Math.max(.05,J[1].y-J[2].y),0,1);cx=J[1].x+(J[2].x-J[1].x)*t;cz=J[1].z+(J[2].z-J[1].z)*t;rr=(.07+.02*t)*J[4]}need=Math.max(need,cx*u+cz*v+rr*k.F+q.gap)}need=r+(need-r)*sst(q.k0||.02,(q.k0||.02)+.2,w);if(need>r){x=u*need;z=v*need}}
  // 風與走動的波紋
  const wv=w*w*.012*q.soft*Math.sin(clock*3.1+x*9+y*7+z*5);x+=wv;z+=wv*.8;
  const tx=e[0]*x+e[4]*y+e[8]*z+e[12],ty=e[1]*x+e[5]*y+e[9]*z+e[13],tz=e[2]*x+e[6]*y+e[10]*z+e[14];
  if(far||w<.04){q.x[j]=tx;q.x[j+1]=ty;q.x[j+2]=tz;q.v[j]=q.v[j+1]=q.v[j+2]=0}
  else{const K=1500*Math.pow(1-w,2.4)+(q.soft>1?70:120),D_=2*Math.sqrt(K)*(.34+.3*(1-w));for(let s=0;s<N;s++)for(let c=0;c<3;c++){const t=c?c==1?ty:tz:tx,i_=j+c,a=1/(1+D_*h+K*h*h);q.v[i_]=(q.v[i_]+K*h*(t-q.x[i_]))*a;q.x[i_]+=q.v[i_]*h}
   const mx=.34*w*q.soft+.02,dx=q.x[j]-tx,dy=q.x[j+1]-ty,dz=q.x[j+2]-tz,l=Math.hypot(dx,dy,dz);if(l>mx){const m=mx/l;q.x[j]=tx+dx*m;q.x[j+1]=ty+dy*m;q.x[j+2]=tz+dz*m}}
  const X=q.x[j],Y=Math.max(q.x[j+1],q.fl||.012),Z=q.x[j+2];let a=f[0]*X+f[4]*Y+f[8]*Z+f[12],y2=f[1]*X+f[5]*Y+f[9]*Z+f[13],c=f[2]*X+f[6]*Y+f[10]*Z+f[14];
  if(q.legs&&need){const d=a*u+c*v;if(d<need){a+=u*(need-d);c+=v*(need-d)}}
  // 最後把落在腿裡的點沿水平方向推出來
  if(q.legs&&w>Math.max(.12,(q.k0||0)*1.7)&&r>.03)for(let it=0;it<2;it++)for(const J of cJ)for(let n=0;n<2;n++){const A=J[n],B_=J[n+1],dx=B_.x-A.x,dy=B_.y-A.y,dz=B_.z-A.z,t=clamp(((a-A.x)*dx+(y2-A.y)*dy+(c-A.z)*dz)/(dx*dx+dy*dy+dz*dz),0,1),px=a-A.x-dx*t,py=y2-A.y-dy*t,pz=c-A.z-dz*t,R0=(n?.064-.002*t:k.o.long?.09-.028*t:.1)*k.F+q.gap*.6,C=px*px+py*py+pz*pz-R0*R0;if(C<0){const b_=px*u+pz*v,s_=-b_+Math.sqrt(b_*b_-C);a+=u*s_;c+=v*s_}}if(q.back!==undefined&&c>b[j+2]+.02)c=b[j+2]+.02;
  p[j]=a;p[j+1]=y2;p[j+2]=c}
 P_.needsUpdate=true;g.computeVertexNormals()}

/* ---------- 人物（面向 +z，身高約 1.5，老師再放大） ---------- */
const person=person2;
function sit(k,on){k.sat=on;k.lL.rotation.x=k.lR.rotation.x=on?-1.5:0;k.kL.rotation.x=k.kR.rotation.x=on?1.45:.04;k.body.position.y=on?-.225:0;if(on&&k.cu)cuStep(k,0)}

/* ---------- 課桌椅 ---------- */
const COL=[-5.1,-1.7,1.7,5.1], ROW=[-3.9,-.7,2.5,5.7], SC=1, DX=COL[SC], DZ=ROW[3], SX=DX, SZ=DZ+.72;
const dkA=new Mix().add(rbox(1.25,.05,.78,.024,3),0,[0,.848,0]).geo(),dkB=(()=>{const m=new Mix(),c='#d6d0ba';m.add(rbox(.98,.018,.56,.006),c,[0,.6,0]);for(const s of[-1,1])m.add(rbox(.018,.24,.58,.006),c,[s*.49,.71,0],[0,0,s*-.06]);m.add(rbox(.98,.24,.018,.006),c,[0,.71,-.28]);m.add(rbox(1,.03,.02,.008),c,[0,.605,.285]);['#2f5f86','#b5483a','#e9e4d6','#4f8a62','#d0a23f'].forEach((k,i)=>m.add(rbox(.2,.03+.012*(i%3),.4,.004),k,[-.34+i*.165,.635+.02*(i%2),.03],[0,(i-2)*.08,0]));m.add(rbox(.3,.05,.36,.01),'#3a3f46',[.2,.7,.02],[0,.12,.04]);return m.geo()})(),chA=new Mix().add(rbox(.46,.03,.44,.014),0,[0,.44,0]).add(rbox(.46,.2,.025,.012),0,[0,.86,.245],[.1,0,0]).geo();
const tube=(m,p,l,r=.017,rot)=>m.add(new T.CylinderGeometry(r,r,l,10),'#ddd8c6',p,rot);
const BG='#d9d3bd',dkM=(()=>{const m=new Mix();for(const a of[-.565,.565]){for(const b of[-.27,.27]){m.add(rbox(.05,.8,.045,.006),BG,[a,.42,b]);m.add(rbox(.056,.36,.051,.006),BG,[a,.62,b]);for(let i=0;i<6;i++)m.add(new T.SphereGeometry(.0065,6,5),'#4a4a44',[a+Math.sign(a)*.0255,.12+i*.05,b])}m.add(rbox(.05,.04,.62,.01),BG,[a,.03,0]);for(const b of[-.3,.3])m.add(rbox(.055,.025,.05,.008),'#2b2c2a',[a,.012,b]);m.add(rbox(.045,.04,.55,.008),BG,[a,.8,0]);
 for(const b of[-.12,.16]){m.add(new T.TorusGeometry(.032,.006,6,12,PI*1.25),BG,[a+Math.sign(a)*.034,.665,b],[0,0,a>0?PI*.95:PI*.8]);m.add(new T.CylinderGeometry(.006,.006,.09,6),BG,[a+Math.sign(a)*.028,.72,b])}}m.add(rbox(1.1,.05,.03,.008),BG,[0,.3,-.27]);return m.geo()})(),chM=(()=>{const m=new Mix();for(const a of[-.2,.2]){tube(m,[a,.21,-.18],.43);tube(m,[a,.48,.23],.97,.015,[.03,0,0]);tube(m,[a,.16,.02],.42,.012,[PI/2,0,0])}return m.geo()})();
const put=(g,m,par)=>{const q=new T.Mesh(g,m);q.castShadow=q.receiveShadow=true;par.add(q);return q};
function desk(x,z,mine){
 const g=grp(x,z);put(dkA,YW,g);put(dkM,PAINT,g);
 if(!mine){put(dkB,PAINT,g);const k=grp(x-.1,z+.05,.873),b=new Mix(),c=['#3f6f93','#a8463a','#d0a23f','#4f8a62'][Math.abs(Math.round(x*3+z))%4];b.add(rbox(.3,.012,.22,.004),c,[0,.006,0]);b.add(rbox(.285,.035,.205,.004),'#f4efe0',[.004,.03,0]);b.add(rbox(.3,.012,.22,.004),c,[0,.054,0]);b.add(rbox(.15,.002,.06,.0005),'#f4efe0',[0,.061,-.03]);b.to(k,CLOTH);phys(k,.4,.03,[[.15,.03,.11,.03]])}
 else{const b=new Mix();b.add(rbox(.42,.012,.3,.004),'#f6f2e6',[-.3,.877,-.08],[0,.06,0]);for(let i=0;i<8;i++)b.add(rbox(.32,.001,.003,.0004),'#8fb0c4',[-.3,.884,-.18+i*.028],[0,.06,0]);b.add(rbox(.24,.05,.085,.02),'#c96a3a',[.36,.895,-.16],[0,.3,0]);b.add(new T.CylinderGeometry(.006,.006,.17,8),'#d9b23c',[.05,.88,-.02],[PI/2,0,.7]);b.to(g,CLOTH)}
 const c=grp(x,z+.72);put(chA,YW,c);put(chM,PAINT,c);foot.push(mine?[x,z,.64,.4]:[x,z+.31,.64,.72]);
 const pd=phys(g,12,.5,[[.62,.435,.39,.435]],{mine}),pc=phys(c,5,.4,[[.25,.22,.24,.225],[.25,.26,.03,.72,.27]],{mine,chair:1});pd.sh=blob(1.6,1.15);pc.sh=blob(.72,.72);sync(pd);sync(pc);return {g,c,pd,pc}}
const mine=desk(DX,DZ,true);
{const X=-4.1,Z=ZF+1.78,g=grp(X,Z,STH),s=new T.Shape([[-.4,.94],[.4,.94],[.4,1.2],[-.4,1.0]].map(p=>new T.Vector2(...p))),e=new T.ExtrudeGeometry(s,{depth:1.2,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2});e.translate(0,0,-.6);e.rotateY(-PI/2);
 {const P=e.attributes.position,U=e.attributes.uv,N=e.attributes.normal;for(let i=0;i<P.count;i++)Math.abs(N.getX(i))>.6?U.setXY(i,P.getZ(i)*1.1+.5,P.getY(i)*1.4):U.setXY(i,P.getX(i)*.8+.5,(P.getZ(i)+P.getY(i))*1.1)}put(e,OW,g);rb(OW,[0,.47,.02],[.92,.94,.56],g,.012);rb('#7a4a2a',[0,.03,.02],[.98,.06,.62],g,.01);for(const[a,w]of[[-.2,.13],[.02,.11]])rb('#cfc6b4',[a,1.07,.413],[w,.075,.004],g,.002,false);
 foot.push([X,Z,.62,.42]);phys(g,26,.55,[[.6,.13,.4,1.07],[.46,.47,.28,.47,.02]])}
// 抽屜與水
const drawer=new T.Group();drawer.position.set(0,.52,0);mine.g.add(drawer);
rb(BEI,[0,.01,0],[1.12,.03,.66],drawer,.008,false);rb(BEI,[0,.13,.33],[1.16,.27,.035],drawer,.012);rb(BEI,[0,.13,-.32],[1.12,.24,.03],drawer,.008,false);for(const s of[-1,1])rb(BEI,[s*.55,.13,0],[.03,.24,.66],drawer,.008,false);
rb(Std({color:'#c9b06a',metalness:.85,roughness:.3}),[0,.13,.36],[.2,.035,.03],drawer,.012,false);
box(new T.MeshBasicMaterial({map:tex(256,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,8,w/2,h/2,w*.6);g.addColorStop(0,'#3fa7b5');g.addColorStop(1,'#0f4f63');x.fillStyle=g;x.fillRect(0,0,w,h);x.strokeStyle='rgba(200,250,255,.35)';x.lineWidth=2;for(let i=0;i<26;i++){x.beginPath();x.ellipse(R()*w,R()*h,rnd(8,26),rnd(6,16),R()*3,0,7);x.stroke()}})}),[0,.035,0],[1.07,.02,.61],drawer,false);
const pond=new T.Group();drawer.add(pond);
const water=new T.Mesh(new T.PlaneGeometry(1.07,.61,28,16),Std({color:'#8fdbe6',transparent:true,opacity:.36,roughness:.05,metalness:.1,envMapIntensity:2.2,depthWrite:false}));water.rotation.x=-PI/2;water.position.y=.2;drawer.add(water);
const rings=[0,1,2].map(i=>{const r=new T.Mesh(new T.RingGeometry(.93,1,40),new T.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false}));r.rotation.x=-PI/2;r.position.y=.21;r.t=i/3;drawer.add(r);return r});
// 手的模型（第一人稱共用）：手掌朝下、指尖朝 -z
function handGeo(s,curl,c='#eebd94'){const m=new Mix();m.add(rbox(.082,.034,.09,.016,3),c,[0,0,0]);for(let i=0;i<4;i++){const x=(i-1.5)*.0195,l=[.034,.042,.039,.029][i];const y1=-Math.sin(curl)*.02,z1=-.045-Math.cos(curl)*.018;m.add(new T.CapsuleGeometry(.0102,l*.6,4,10),c,[x,y1,z1],[PI/2-curl,0,0]);m.add(new T.CapsuleGeometry(.0096,l*.55,4,10),c,[x,y1-Math.sin(curl*1.9)*.026-.004,z1-Math.cos(curl*1.9)*.028],[PI/2-curl*1.9,0,0]);m.add(rbox(.011,.003,.012,.002),'#f7d5bd',[x,y1-Math.sin(curl*1.9)*.032+.006,z1-Math.cos(curl*1.9)*.038],[curl*1.9*-1,0,0])}m.add(new T.CapsuleGeometry(.0125,.045,4,10),c,[s*-.05,-.006,-.015],[PI/2,0,s*-.55]);return m}
const hand=new T.Group();scene.add(hand);
{const m=handGeo(1,.28);m.add(loft([[0,.028,.022,0,0,'#eebd94'],[.12,.034,.03,0,0,'#eebd94'],[.3,.045,.042,0,0,'#eebd94']],16),0,[0,.0,.04],[1.1,0,0]);m.to(hand,SKIN,false);const c=new Mix();c.add(loft([[0,.074,.07,0,0,'#ffffff'],[.02,.08,.076,0,0,'#28507e'],[.035,.078,.074,0,0,'#ffffff'],[.4,.1,.1,0,0,'#ffffff']],20,.02),0,[0,.12,.29],[1.1,0,0]);c.to(hand,CLOTH,false)}
hand.scale.setScalar(1.25);hand.visible=false;

const SK=['#f0c29a','#e6b088','#f6d0ae','#d59b72'],HR=['#241a17','#3a2519','#17161c','#54331f','#2e2220'],kids=[];let n=0;
for(const z of ROW)for(let i=0;i<4;i++){if(z==DZ&&i==SC)continue;const dk=desk(COL[i],z),girl=n%2==1,k=person({skin:SK[n%4],hair:HR[(n*3)%5],shirt:'#ffffff',pants:girl?'#2a3f63':'#33476a',style:girl?['bob','pony','twin'][(n>>1)%3]:[0,'part','crew'][(n>>1)%3],girl,glasses:n%6==4,seed:n,eye:['#4a2a18','#3a2418','#5a3218'][n%3]});k.home=[COL[i],z+.72];k.pc=dk.pc;k.pc.kid=k;k.ph=R()*9;scene.add(k.g);kids.push(k);n++}
function resetKids(){for(const k of kids){Object.assign(k,{x:k.home[0],z:k.home[1],r:PI,st:'sit',down:0,gone:0,panic:0,wait:rnd(.15,1.3),wp:null,tw:0});k.g.scale.setScalar(1);sit(k,true)}}
resetKids();
const me=person(RL_LOOK[0]);scene.add(me.g);{const mp=new Map();me.g.traverse(o=>{if(!o.isMesh)return;const m=o.material;if(!mp.has(m)){const q=m===me.fm?m:m.clone();rimOn(q,'#fff4e0',.36);mp.set(m,q)}o.material=mp.get(m)})}
let tea=person({must:1,fid:'x',skin:'#e3ad84',hair:'#2c2521',brow:'#231c19',shirt:'#b9cfdb',pants:'#3d3833',teacher:1,long:1,shoe:'#241812',style:9,eye:'#2e1c12',eye2:'#6a4228'});tea.g.scale.setScalar(1.21);scene.add(tea.g);
const chalk=mesh(cylG,'#fbf8ee',[0,-.33,.01],[.008,.07,.008],tea.eR,false);chalk.rotation.x=.9;
let eraser=new T.Group();eraser.position.set(0,-.33,.03);tea.eL.add(eraser);rb(DWOOD,[0,0,.02],[.27,.13,.05],eraser,.012,false);const feltM=Std({color:'#ffffff',emissive:'#ff2a12',emissiveIntensity:0});rb(feltM,[0,0,.065],[.26,.12,.045],eraser,.008,false);
const glowT=tex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'rgba(255,225,205,1)');g.addColorStop(.22,'rgba(255,70,40,.9)');g.addColorStop(.6,'rgba(230,15,10,.36)');g.addColorStop(1,'rgba(200,0,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}),gildT=tex(256,256,(x,w,h)=>{const g=x.createRadialGradient(128,128,3,128,128,128);g.addColorStop(0,'rgba(255,255,235,1)');g.addColorStop(.2,'rgba(255,220,60,.95)');g.addColorStop(.5,'rgba(255,180,0,.38)');g.addColorStop(1,'rgba(255,170,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h);x.translate(128,128);x.fillStyle='rgba(255,240,150,.95)';for(let i=0;i<4;i++){x.rotate(PI/4);const l=i%2?122:78;x.beginPath();x.moveTo(-l,0);x.lineTo(0,-7);x.lineTo(l,0);x.lineTo(0,7);x.fill()}}),gildM=new T.SpriteMaterial({map:gildT,transparent:true,depthWrite:false,depthTest:false,toneMapped:false}),glowM=new T.SpriteMaterial({map:glowT,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
{const s=new T.Sprite(glowM);s.name='glow';s.position.z=.06;eraser.add(s)}
eraser.rotation.y=PI; // 手臂往前伸時，白色絨面朝下
let eraser2=eraser.clone();eraser2.rotation.set(0,PI,0);tea.eR.add(eraser2);
const shot=mesh(cylG,'#fbf8ee',[0,-9,0],[.022,.14,.022],scene);

/* ---------- 漫畫字與粒子 ---------- */
const st={};
function stamp(s,c){const key=s+c;return st[key]||(st[key]=tex(s.length>1?90*s.length+60:140,140,(x,w,h)=>{if(s=='●'){const g=x.createRadialGradient(w/2,h/2,2,w/2,h/2,w*.42);g.addColorStop(0,c);g.addColorStop(.5,c+'aa');g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,w,h);return}x.font='88px '+FNT;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=18;x.strokeStyle='#17352b';x.strokeText(s,w/2,h/2);x.fillStyle=c;x.fillText(s,w/2,h/2)}))}
const parts=[];
function pop(s,c,p,size=.4,v=[0,1,0],life=.9){const t=stamp(s,c),m=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:false}));m.position.set(...p);m.sz=size;m.ar=t.image.width/t.image.height;m.v=v;m.life=m.max=life;m.renderOrder=9;scene.add(m);parts.push(m)}

/* ---------- 移動、碰撞、尋路 ---------- */
function move(o,dx,dz,r=.27){const k=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));for(let s=0;s<k;s++){o.x+=dx/k;o.z+=dz/k;for(let q=0;q<2;q++)for(const b of(o===P||o===ME)&&dyn.length?[...blocks,...dyn]:blocks){const ex=b[2]+r,ez=b[3]+r,ax=o.x-b[0],az=o.z-b[1];if(Math.abs(ax)<ex&&Math.abs(az)<ez){if(ex-Math.abs(ax)<ez-Math.abs(az))o.x=b[0]+Math.sign(ax||1)*ex;else o.z=b[1]+Math.sign(az||1)*ez}}}}
const inWall=(x,z)=>blocks.some(b=>b[4]&&Math.abs(x-b[0])<b[2]&&Math.abs(z-b[1])<b[3]);
function ray(x,z,dx,dz,max){let d=0;while(d<max&&!inWall(x+dx*d,z+dz*d))d+=.12;return Math.min(d,max)}
function sees(a,b){const d=Math.hypot(b.x-a.x,b.z-a.z)||.01;return ray(a.x,a.z,(b.x-a.x)/d,(b.z-a.z)/d,d)>=d-.01}
const CS=.3,GW=Math.ceil((C1+.2+RX)/.3),GH=Math.ceil((E1-E0)/.3),gx=x=>clamp(Math.floor((x+RX)/CS),0,GW-1),gz=z=>clamp(Math.floor((z-E0)/CS),0,GH-1),cx=i=>-RX+(i+.5)*CS,cz=j=>E0+(j+.5)*CS;
const grid=L=>{const o=new Uint8Array(GW*GH);for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)o[j*GW+i]=L.some(b=>Math.abs(cx(i)-b[0])<b[2]+.22&&Math.abs(cz(j)-b[1])<b[3]+.22)?0:1;return o};
const openHome=grid([...blocks,...foot]),openBoss=grid(blocks);
function flood(D,x,z,O=openBoss){const free_=(i,j)=>i>=0&&j>=0&&i<GW&&j<GH&&O[j*GW+i];D.fill(1e6);const q=[gz(z)*GW+gx(x)];D[q[0]]=0;for(let h=0;h<q.length;h++){const c=q[h],i=c%GW,j=(c-i)/GW,d=D[c];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){if(!a&&!b||!free_(i+a,j+b)||(a&&b&&(!free_(i+a,j)||!free_(i,j+b))))continue;const o=(j+b)*GW+i+a,e=d+(a&&b?1.414:1);if(e<D[o]-1e-3){D[o]=e;q.push(o)}}}}
function descend(D,p){const i=gx(p.x),j=gz(p.z);let b=1e9,r=null;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++){const u=i+a,v=j+c;if(u<0||v<0||u>=GW||v>=GH||(!a&&!c))continue;const d=D[v*GW+u]+Math.hypot(cx(u)-p.x,cz(v)-p.z)*.4;if(d<b){b=d;r=[cx(u),cz(v)]}}return r}
const homeD=new Float32Array(GW*GH),bossD=new Float32Array(GW*GH);flood(homeD,SX,SZ,openHome);
const stepHome=()=>Math.hypot(SX-P.x,SZ-P.z)<.75&&P.z>DZ+.5?[SX,SZ]:descend(homeD,P);

/* ---------- 推、踢、砸：人和家具的互動 ---------- */
const la=new CN.Vec3(),lb=new CN.Vec3(),cq=new CN.Quaternion();
// 找出人（半徑 r 的圓柱）離物體最近的點
function near(p,x,z){const b=p.b,y=clamp(b.position.y,.1,1.3);la.set(x-b.position.x,y-b.position.y,z-b.position.z);b.quaternion.conjugate(cq);cq.vmult(la,lb);lb.set(clamp(lb.x,p.lo[0],p.hi[0]),clamp(lb.y,p.lo[1],p.hi[1]),clamp(lb.z,p.lo[2],p.hi[2]));b.quaternion.vmult(lb,la);la.vadd(b.position,la);return Math.hypot(la.x-x,la.z-z)}
function shove(p,dx,dz,v,up,tip){if(p.bq)return;const b=p.b;b.wakeUp();b.velocity.x=b.velocity.x*.3+dx*v;b.velocity.z=b.velocity.z*.3+dz*v;b.velocity.y=Math.max(b.velocity.y,up);b.angularVelocity.x+=dz*tip;b.angularVelocity.z-=dx*tip;b.angularVelocity.y+=rnd(-1,1)*tip*.1}
function bump(o,r,vx,vz,who){for(const p of props){if(p.bq&&who!='kid')continue;if(p.mine&&who=='me'&&(seated||Math.hypot(SX-o.x,SZ-o.z)<.6&&p.chair))continue;if(Math.abs(p.b.position.x-o.x)>2.2||Math.abs(p.b.position.z-o.z)>2.2)continue;
  const d=near(p,o.x,o.z);if(d>=r||la.y>1.5)continue;let nx=la.x-o.x,nz=la.z-o.z,l=d;if(l<.01){nx=p.b.position.x-o.x;nz=p.b.position.z-o.z;l=Math.hypot(nx,nz)||1}nx/=l;nz/=l;
  const v=vx*nx+vz*nz,k=who=='me'?(v>5?1:.62):who=='kid'?.55:1.25;
  if(v>.1){const c=p.b.velocity.x*nx+p.b.velocity.z*nz;if(c<v*k){p.b.wakeUp();p.b.velocity.x+=nx*(v*k-c);p.b.velocity.z+=nz*(v*k-c);if((v>5&&who=='me')||who=='tea'){shove(p,nx,nz,Math.max(2.6,v*.8),1.3,who=='tea'?2.4:3.5);if(who=='me')p.by=1.2;if(clock-(p.snd||0)>.4){p.snd=clock;sfx.crash()}}}}
  if(who=='me'&&!p.small&&!fly){move(o,-nx*(r-d)*.9,-nz*(r-d)*.9);if(v>SPD*.76&&(p.ct=(p.ct||0)+.017)>.13){p.ct=0;autoKick()}}if(who=='kid'&&!p.small)move(o,-nx*(r-d)*.55,-nz*(r-d)*.55,.2)}}
// 在前方扇形內把家具打飛
function blast(range,cone,v,up,tip){let n=0;const fx=-Math.sin(yaw),fz=-Math.cos(yaw);for(const p of props){if(p.mine&&seated)continue;const d=near(p,P.x,P.z);if(d>range)continue;const ax=p.b.position.x-P.x,az=p.b.position.z-P.z,l=Math.hypot(ax,az)||1;if((ax*fx+az*fz)/l<cone)continue;const m=p.small?1.3:clamp(1.35-p.b.mass*.02,.75,1.25),w=cone<-.5?0:.65;let dx=fx*w+ax/l*(1-w),dz=fz*w+az/l*(1-w);const q=Math.hypot(dx,dz)||1;shove(p,dx/q,dz/q,v*m,up*m,tip);p.by=1.4;n++}if(n){sfx.crash();shake=Math.max(shake,.12)}return n}
let stunT=0,row=0,rowAt=-9,gUntil=-9,gTry=-9,wh=0,dash=null,dashCd=0,dodged=0,pdt=.016,gbT=0,kickT=0,smug=0,shock=0,pain=0,screamT=0;
function autoKick(){if(kickT>0||atk||guard||fly)return;kickT=.5;sfx.whoosh()}
function kickHit(){const n=blast(1.15,.35,5.2,2,5.5),fx=-Math.sin(yaw),fz=-Math.cos(yaw);if(n&&!free&&!fight&&TS.s=='write'&&TS.t>.5){TS.t=.5;toast('太大聲了！老師聽到了',1.2)}
 if(n&&free)scare(P.x,P.z,3,3)}
function fell(k,dir,pw){if(k.down>0)return;k.down=k==tea?0:2.6;k.dir=dir;k.pw=pw;if(k.st=='sit')k.st='stand'}
// 半徑內的人開始驚慌逃跑
function scare(x,z,rad,sec){for(const k of kids)if(Math.hypot(k.x-x,k.z-z)<rad){k.panic=Math.max(k.panic,sec*rnd(.7,1.3));k.wait=Math.min(k.wait,rnd(.05,.4))}}
function physUpdate(dt){world.step(1/60,dt,3);
 for(const p of props){const b=p.b;if(b.sleepState==2){if(p.moved){sync(p);p.moved=0}continue}p.moved=1;
  if(b.position.y<-1||b.position.y>6||!isFinite(b.position.x)){resetProp(p);continue}sync(p);
  if(p.by>0){p.by-=dt;const s=Math.hypot(b.velocity.x,b.velocity.z);if(s>2){const x=b.position.x,z=b.position.z;
   if(fight&&B.st!='dead'&&near(p,TS.x,TS.z)<.5){p.by=0;pop('匡！','#ff7a3c',[TS.x,1.5,TS.z],.35,[0,.4,0],.5);sfx.crash();b.velocity.x*=-.3;b.velocity.z*=-.3} // 桌椅只會彈開：不扣血、不加破防，免得把老師卡在牆角刷
   if(!p.small)for(const k of kids)if(!(k.down>0)&&Math.hypot(k.g.position.x-x,k.g.position.z-z)<.75&&p.kid!=k){fell(k,Math.atan2(b.velocity.x,b.velocity.z),.8);add(20);sfx.slap()}}}
  if(p.kid&&p.kid.st=='sit'&&(Math.hypot(b.position.x-p.home[0],b.position.z-p.home[2])>.4||b.position.y<p.home[1]-.1)){p.kid.gone=1;if(free)p.kid.panic=4;fell(p.kid,Math.atan2(b.velocity.x,b.velocity.z),.5)}}}
function resetRoom(){for(const p of props)resetProp(p);resetKids()}
function fixMine(){for(const p of props)if(p.mine)resetProp(p)}

/* ---------- 第一人稱手臂與魚（獨立一層，不會穿牆） ---------- */
const vs=new T.Scene(),vc=new T.PerspectiveCamera(60,1,.02,10);vs.environment=scene.environment;vs.add(new T.HemisphereLight('#eef5ff','#c9a878',1.5));{const l=new T.DirectionalLight('#ffe8c4',2.6);l.position.set(-2.4,2.6,1.6);vs.add(l)}
function fpArm(s){const g=new T.Group(),a=new T.Group();g.add(a);const m=handGeo(-s,s>0?1.25:.75);m.add(loft([[0,.026,.021,0,0,'#eebd94'],[.1,.031,.027,0,0,'#eebd94'],[.26,.044,.04,0,0,'#eebd94']],18),0,[0,0,.035],[1.95,0,s*-.3]);m.to(a,SKIN,false);
 const c=new Mix();c.add(loft([[0,.07,.066,0,0,'#ffffff'],[.012,.074,.07,0,0,'#28507e'],[.03,.074,.07,0,0,'#28507e'],[.045,.073,.069,0,0,'#ffffff'],[.2,.09,.086,0,0,'#ffffff'],[.55,.115,.11,0,0,'#ffffff']],26,.025),0,[s*.055,-.075,.215],[1.95,0,s*-.3]);c.to(a,CLOTH,false);a.scale.setScalar(1.3);vs.add(g);return g}
const leg=new T.Group();{const a=mesh(new T.CapsuleGeometry(.085,.55,8,20),'#33476a',[0,-.12,.34],null,leg,false);a.rotation.x=1.15;rb('#ece9e2',[0,.02,0],[.14,.28,.11],leg,.045,false);rb('#8b8f94',[0,.02,-.06],[.145,.29,.03],leg,.012,false);leg.visible=false;vs.add(leg)}
const armR=fpArm(1),armL=fpArm(-1),grip=new T.Group();armR.add(grip);
// 姿勢：手的位置、魚的角度（z=π/2 魚頭朝上，z=π 橫擺）
const POSE={idle:[.22,-.24,-.85,-.3,0,1.42],guard:[.27,-.06,-.72,0,.1,3.0],pet:[.2,-.13,-.72,-.2,0,2.6]};
// 每一下的 [蓄力, 命中] 姿勢；輕重各四種，依連段順序與前一下輪替
const LM=[[[.36,-.02,-.75,-.2,0,.9],[-.14,-.1,-.85,-.9,0,2.6]],[[-.25,-.02,-.75,-.3,0,2.9],[.3,-.12,-.85,-.9,0,.5]],[[.2,-.15,-.5,-1.3,0,1.6],[.05,-.05,-1.15,-1.5,0,1.57]],[[.15,-.5,-.8,-1.6,0,1.9],[.05,.1,-.85,-.1,0,1.7]]];
const HM=[[[.1,.3,-.6,.8,0,1.6],[.03,-.28,-.95,-1.5,0,1.6]],[[.5,.1,-.6,0,-.6,.3],[-.35,-.1,-.8,-.7,.4,3.1]],[[.25,-.6,-.7,-1.9,0,1.9],[0,.2,-.8,.3,0,1.6]],[[-.4,.1,-.6,0,.6,3],[.4,-.1,-.8,-.7,-.4,.2]]];
// 第五下是終結技：前兩下決定屬性、第三下決定輕重、最後兩下決定招式 → 2^5 = 32 種
const PRE={LL:{n:'疾風',post:25},LH:{n:'迴游',heal:10},HL:{n:'逆流',push:1.1,m:1.12},HH:{n:'怒濤',m:1.35}},MID={L:{n:'迅',m:1,d:.85},H:{n:'剛',m:1.25,d:1}};
const FIN={LL:{n:'百裂魚',dur:1,hits:[.16,.32,.48,.64,.8],m:.75,post:7,k:'flurry'},LH:{n:'飛魚斬',dur:.8,hits:[.6],m:3,post:32,k:'leap'},HL:{n:'大橫掃',dur:.75,hits:[.5],m:2.5,post:28,k:'spin'},HH:{n:'巨魚天降',dur:1.15,hits:[.62],m:4.2,post:45,k:'giant'}};
let atk=null,buf='',seq='',seqT=0,hop=0,spin=0,grow=1;
const vp=[...POSE.idle];let lpos=[-.5,-.7,-.7];

/* ---------- 狀態 ---------- */
const PAR_HP=5; // 完美格擋回復的體力（開打後不能摸魚回血）
let mode='menu',free=false,score=0,time=90,strikes=0,cur=FISH[0],held=null,petHeld=false,petP=0,intent=null,seated=true,swing=-1,combo=0,comboT=0,hits=0,pets=0,parries=0,caught=0,yaw=0,pitch=-.04,blend=0,open=0,shake=0,clock=0,toastT=0,expo=0,pulse=0;
let prac=0; // 自由練習：不掉鑰匙、不存進度。1 體力無限、2 有血量
let pracHp=false;try{pracHp=localStorage.getItem('moyu-prac-hp')=='1'}catch(e){}
let PHP=180; // 體力上限，每位學生可以不同（ROLES 的 hp）
let fight=false,php=PHP,guard=false,gHold=false,gst=100,gRest=9,gShown=-1,guardT=9,win=.26,lastG=-9,inv=0,hurt=0,slow=0,flash=0,lock=true,lookT=0,bob=0;
let best=0,dex={};try{best=+localStorage.getItem('moyu-best')||0;dex=JSON.parse(localStorage.getItem('moyu-dex')||'{}')||{}}catch(e){}
// 圖鑑：跟存檔分開放，重新開始也不會清掉。win=打倒過的老師 top=打到第幾位（0 起算）
let rec={win:{},top:-1},recNew=0;try{const q=JSON.parse(localStorage.getItem('moyu-rec')||'null');if(q&&q.win)rec={win:q.win,top:Number.isFinite(q.top)?q.top:-1}}catch(e){}
const putRec=()=>{try{localStorage.setItem('moyu-rec',JSON.stringify(rec))}catch(e){}};
const save=()=>{try{localStorage.setItem('moyu-best',best);localStorage.setItem('moyu-dex',JSON.stringify(dex))}catch(e){}};
const SPD=3,TZ=ZF+.95;let fly=null,flyY=0;
let P={x:SX,z:SZ,r:PI};const ME=P,KV={x:0,z:0},joy={x:0,y:0},keys={},TS={s:'write',t:5,x:-1.5,z:TZ,tx:-1.5};
let PM=150,HPMAX=750,spamT=-9;const B={hp:HPMAX,show:false,st:'',t:0,post:0,cr:0,want:'range',flash:0,pf:0,len:1,again:0,side:1,ang:0};
function toast(s,t=1.5){$('toast').textContent=s;$('toast').classList.add('on');toastT=t}
function add(v){score+=v;$('score').textContent=score}
function showFish(){gShown=-1;for(const m of Object.values(fishRaw)){m.setDmg(0);m.removeFromParent();m.rotation.set(0,0,0);m.position.set(0,0,0)}
 const m=fishM[cur.id]; if(held||mode=='menu'){const s=.25+cur.len*.29;m.scale.setScalar(s);m.position.x=(cur.id=='flounder'?.2:.37)*s;(TP||mode=='menu'?gripI:grip).add(m)}else{m.scale.setScalar(cur.id=='puffer'?.42:cur.id=='gold'?.5:cur.ps||.58);m.position.y=.13;pond.add(m)}rl_show();
 ui();}
function setT(s,t){TS.s=s;TS.t=t;const e=$('stat'),g=$('edge');const c=s=='warn'?'warn':s=='look'?'look':'';e.className=c;g.className=mode=='play'?c:'';e.textContent=free?'自由玩，盡量鬧':s=='warn'?'老師要轉身了！':s=='look'?'老師在看！坐好！':s=='stun'?'老師被魚打暈了':'老師在寫黑板，快摸';if(s=='warn')sfx.warn();if(s=='look'){sfx.look();expo=0}if(s=='write'){TS.tx=rnd(-2.7,.1);lines=lines%4+1;drawBoard()}}
function fishBar(){const d=1-gst/100;$('fbite').childNodes.forEach((c,i)=>c.setAttribute('r',15*clamp(d*6-i,0,1)));$('fbody').setAttribute('fill',gst<35?'#ff4a3a':'#ff9a3c');$('fic').setAttribute('aria-label','魚的完整度 '+Math.round(gst)+'%')}
function ui(){$('fic').hidden=!fight;const f=fight;$('acts').className=f||held?'fight':'';$('hit').hidden=$('heavy').hidden=$('seq').hidden=$('dodge').hidden=!held;$('guard').hidden=$('lock').hidden=$('hpc').hidden=!f;$('stat').hidden=f;$('pet').hidden=f||!!after;$('tcard').hidden=free||f||!!after;$('boss').hidden=!(f&&B.show)}
function seat(){fixMine();P.x=SX;P.z=SZ;seated=true;tvK=0;yaw=0;pitch=-.04;KV.x=KV.z=0}
function start(f,i=0,load=0,pr=0){tchOff();prac=pr;rl_go();audio();bgLoad();bgm(0,.1);clearShots();endCine();hideExtras();stage=f?9:i;equip(stage);setTheme(stage);tip(false);B.rh=B.dir=0;B.leap=B.spin=B.both=false;B.hist=[];free=f;mode='play';score=0;time=90;strikes=combo=hits=pets=parries=0;held=null;cur=rl_own();petP=0;intent=null;stopAtk();caught=0;lines=0;fight=false;php=PHP=ROLES[ROLE].hp||180;guard=gHold=false;gst=100;gRest=9;B.kv=B.pr=B.pend=0;hurt=inv=slow=zt=0;clearShots();fly=dash=null;dashCd=dodged=0;flyY=0;smug=shock=pain=0;stunT=row=wh=0;gUntil=gTry=rowAt=-9;shot.position.y=-9;TS.x=-1.5;TS.z=TZ;Object.assign(B,{hp:HPMAX,show:false,st:'',post:0,q:[],stage:0,pend:0,thr:0,same:0,side:1,p2:false,last:'',n:0});seat();showFish();setT('write',5);add(0);drawLives();ui();resetRoom();kickT=0;$('menu').hidden=$('end').hidden=true;$('hud').hidden=false;if(load){held=cur;seated=false;showFish();enterAfter(true);return}
 time=!f&&stage?60:90;$('time').textContent=time;tlx=TS.x;tlz=TS.z;loadVox(D.id);
 warm();prepare();sfx.bell();toast(f?'想怎麼玩都行':prac==2?'自由練習：會扣血，按住摸魚！':prac?'自由練習：體力無限，按住摸魚！':'按住摸魚！被抓到就開打',2.6);$('hpc').classList.toggle('inf',prac==1)}
// 先把站起來、開打會用到的材質都準備好，切換視角時才不會頓一下
function warm(){const h=held,t=TP,v=me.g.visible;try{scene.traverse=bmTrav;held=cur;TP=true;showFish();me.g.visible=true;rend.compile(scene,cam);TP=false;showFish();rend.compile(vs,vc)}catch(e){}delete scene.traverse;held=h;TP=t;me.g.visible=v;showFish()}
function drawLives(){}
const icon=(c,on)=>`<svg viewBox="0 0 60 32"><path d="M4 5 16 16 4 27c14 0 14-5 20-3 14 6 28 0 33-8C52 8 38 2 24 8 18 10 18 5 4 5Z" fill="${on?c:'#0005'}"/>${on?'<circle cx="46" cy="14" r="2.6" fill="#17352b"/>':''}</svg>`;
const dexHtml=()=>FISH.map(f=>`<div>${RL_SH[f.id]&&dex[f.id]?rl_ico(f.id):icon(f.c,dex[f.id])}${dex[f.id]?f.n:'還沒摸到'}</div>`).join('');
function finish(ok,ko){const wasFight=fight;endCine();if(wasFight&&!ok&&!paused)say('w');after=0;tip(false);bgm(0,1.2);mode='end';tchOff();petHeld=guard=gHold=false;intent=null;joy.x=joy.y=0;fight=false;clearShots();hurt=0;fly=null;flyY=0;resetRoom();setT('write',9);TS.x=-1.5;TS.z=TZ;try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}
 const nb=!prac&&score>best;if(nb)best=score;save();$('hud').hidden=true;$('end').hidden=false;
 $('etitle').textContent=prac&&ok?`練習完成，打倒${D.t}！`:ko?'全校老師都被魚打倒了！畢業快樂':!ok?(wasFight?`輸給${D.t}，去走廊罰站`:'被叫去走廊罰站'):score<150?'下課！摸魚學徒':score<400?'下課！摸魚達人':'下課！摸魚大師';
 $('escore').textContent=score;$('einfo').textContent=`摸到 ${pets} 條魚，打中 ${hits} 次${wasFight?`，格擋 ${parries} 次、側閃 ${dodged} 次`:''}。${prac?'練習不計紀錄':nb?'新紀錄！':'最高紀錄 '+best}${recNew?'　新學生「操雲」「匹木予」解鎖了！':''}`;recNew=0;
 $('dex').innerHTML=dexHtml();sfx.bell();$('again').textContent=prac?'再練一次':SV?'回到走廊':'再上一節課';$('restart').hidden=!ko}

/* ---------- 粉筆：紅色圓柱預警 → 直線飛行，不追蹤 ---------- */
const laneG=new T.CylinderGeometry(1,1,1,18,1,true),shots=[],CH=['#ffffff','#ffe15a','#ff9fb4','#9fe0ff','#ffffff'];
function clearShots(){clearHaz();$('voteq').hidden=true;$('hud').classList.remove('danger');for(const s of shots){scene.remove(s.lane,s.core,s.m);if(s.glow)scene.remove(s.glow)}shots.length=0}
function lane(delay,off,tele,i,fast,side=0,grp=null){const mk=o=>{const m=new T.Mesh(laneG,new T.MeshBasicMaterial({color:'#ff1e14',transparent:true,opacity:o,depthWrite:false,side:T.DoubleSide}));m.visible=false;scene.add(m);return m};
 const Q=SHOT[D.id]||SHOT.tut,ck=(Q.c||CH)[i%(Q.c||CH).length],m=new T.Mesh(Q.g(),new T.MeshStandardMaterial({color:ck,emissive:ck,emissiveIntensity:.35,roughness:.5}));m.scale.set(...Q.s);m.visible=false;scene.add(m);shots.push({s:'wait',t:delay,off,tele,fast,side,grp,sp:0,lane:mk(.3),core:mk(.9),m,d:0})}
const FAST=.5,tele0=.2; // 秒：講台上丟的粉筆，預警出現到打中的總時間
function place(s){ // 鎖定當下的位置，之後不再改變；同一組共用同一次鎖定
 const G=s.grp||s.G||{};if(G.a===undefined){const P=MP?mpT():ME;G.a=Math.atan2(P.x-TS.x,P.z-TS.z);G.D=Math.max(1.2,Math.hypot(P.x-TS.x,P.z-TS.z));G.x=TS.x;G.z=TS.z;if(MP)mpEv({t:'pl',g:s.pk,a:G.a,D:G.D,x:G.x,z:G.z})}
 const a=G.a+s.off,D=G.D,dx=Math.sin(a),dz=Math.cos(a),sx=Math.cos(a)*s.side,sz=-Math.sin(a)*s.side;
 s.sp=s.fast?Math.max(20,(D-1)/(FAST-tele0)):20+(1-B.hp/HPMAX)*5;
 s.o=new T.Vector3(G.x+dx*.5+sx,1.5,G.z+dz*.5+sz);s.v=new T.Vector3(dx*(D-.5),1.08-1.5,dz*(D-.5)).normalize();s.len=inWall(s.o.x,s.o.z)?.01:Math.max(.5,ray(s.o.x,s.o.z,dx,dz,D+4));
 for(const m of[s.lane,s.core]){m.position.copy(s.o).addScaledVector(s.v,s.len/2);m.quaternion.setFromUnitVectors(UP,s.v);m.visible=true}s.lane.scale.set(.04,s.len,.04)}
const UP=new T.Vector3(0,1,0);
// 陣型：row 一排並飛、col 一列連發（同一條線）、fan 扇形、seq 連續瞄準；回傳整組所需時間
const TELE={row:1,col:.9,fan:1,seq:.8};
function pattern(k,n,te,fast){if(MP)MP.sn=shots.length;const g={},c=(n-1)/2;if(k=='row')for(let i=0;i<n;i++)lane(0,0,te,i,fast,(i-c)*.82,g);if(k=='fan')for(let i=0;i<n;i++)lane(0,(i-c)*.17,te,i,fast,0,g);if(k=='col')for(let i=0;i<n;i++)lane(0,0,te+i*.36,i,fast,0,g);if(k=='seq')for(let i=0;i<n;i++)lane(i*.42,0,te,i,fast);
 if(k=='wall')for(let j=0;j<2;j++)for(let i=0;i<n;i++)lane(0,0,te+j*.5,i,fast,(i-c)*.82,g);if(MP)mpShots(g,{k,n,te,fast});return te+(k=='col'?(n-1)*.36:k=='seq'?(n-1)*.42:k=='wall'?.5:0)+.12}
function volley(){const h=B.hp/HPMAX,q=h>.7?0:h>.35?1:2,L=[['row','col','fan'],['row','col','fan','seq'],['row','col','fan','seq','wall','wall']][q];let k=L[R()*L.length|0];if(k==B.lp)k=L[(L.indexOf(k)+1)%L.length];B.lp=k;return pattern(k,{row:[3,5,7],col:[3,4,5],fan:[3,5,7],seq:[2,3,4],wall:[5,5,5]}[k][q],(TELE[k]||1)*(q==2?.85:1))}
function dropShot(i){const s=shots[i];if(s.glow)scene.remove(s.glow);scene.remove(s.lane,s.core,s.m);for(const m of[s.lane,s.core,s.m])m.material.dispose();shots.splice(i,1)}
// 金色提示：畫面中央金圈縮小、格擋鍵亮金光，命中前 0.12 秒縮到最小並停住，這時按格擋剛好

// 金圈在命中前幾秒出現；操雲比較晚（ROLES 的 cue），紅圈不變
const CUE=.38,cueT=()=>ROLES[ROLE].cue||CUE;let cueAt=-9;
function cue(sec,red){if(clock-cueAt<.1)return;cueAt=clock;$('cue').className=red?'red':'';if(red){tone(620,310,.2,.4,'square');tone(620,310,.2,.3,'square',.1)}else tone(1760,1760,.07,.3,'triangle');if(!red)tone(2640,2640,.12,.26,'triangle',.06);const ms=Math.max(140,sec*1000/bq_ts()),of=clamp((ms-120)/(ms*1.12),.2,.8);
 // 內圈固定不動，外圈縮到和它重疊就是完美格擋的時機（紅光不能擋，所以沒有內圈）
 $('cue2').getAnimations().forEach(a=>a.cancel());if(!red)$('cue2').animate([{opacity:.95,background:'#ffd21f2e',transform:'scale(1)'},{opacity:1,background:'#ffd21f2e',transform:'scale(1)',offset:of-.01},{opacity:1,background:'#fff3b0e6',transform:'scale(1.1)',offset:of},{opacity:1,background:'#ffd21f99',transform:'scale(1)',offset:.92},{opacity:0,background:'#ffd21f00',transform:'scale(1.25)'}],{duration:ms*1.12,easing:'linear'});
 $('cue').animate([{transform:'scale(1.25)',opacity:.35},{transform:'scale(.4)',opacity:1,offset:red?.89:of},{transform:'scale(.4)',opacity:1,offset:.92},{transform:'scale(.52)',opacity:0}],{duration:ms*1.12,easing:'linear'});
 if(!red)$('guard').animate([{background:'#ffd21f',color:'#3a2200',transform:'scale(1.22)',boxShadow:'0 0 0 9px #ffd21f88,0 0 42px 18px #ffc400'},{background:'#ffd21f',color:'#3a2200',transform:'scale(1.06)',boxShadow:'0 0 0 5px #ffd21f88,0 0 30px 10px #ffc400',offset:.85},{transform:'scale(1)'}],{duration:ms*1.15})}
// 按下格擋、閃避或點一下圈圈：提示立刻收掉（只關提示，格擋判定不變）
function uncue(){const o=[];for(const i of['cue','cue2','guard'])for(const a of $(i).getAnimations())if(!(a instanceof CSSTransition))o.push([i,a]);for(const[i,a]of o){const e=$(i),k=getComputedStyle(e),v=k.opacity,t=k.transform;a.cancel();if(i!='guard')e.animate([{opacity:v,transform:t},{opacity:0,transform:t}],{duration:90})}}
function gild(s){s.gold=1;s.m.material.color.set('#ffc400');s.m.material.emissive.set('#ffb000');s.m.material.emissiveIntensity=1.6;s.m.scale.multiplyScalar(1.3);for(const m of[s.lane,s.core])m.material.color.set('#ffc81e');s.lane.material.opacity=.75;s.core.material.opacity=1;const g=new T.Sprite(gildM);g.scale.setScalar(1.15);s.glow=g;scene.add(g)}
function dust(p,n=5,c='#ffffff'){for(let i=0;i<n;i++)pop('●',c,[p.x,p.y,p.z],.09,[rnd(-1.6,1.6),rnd(0,2),rnd(-1.6,1.6)],.45)}
function shotsUpdate(dt){for(let i=shots.length;i--;){const s=shots[i];if(!s)continue;s.t-=dt;
 if(s.s=='wait'){if(s.t<=0){if(mpG()&&!mpPl(s)){if(s.t<-2)dropShot(i);continue}s.s='tele';s.t=s.tele;place(s)}continue}
 if(s.s=='tele'){const k=1-Math.max(0,s.t)/s.tele;s.core.scale.set(.04*k,s.len,.04*k);if(!s.gold)s.lane.material.opacity=.42+.16*Math.sin(clock*22);{const dx=P.x-s.o.x,dz=P.z-s.o.z,h=Math.hypot(s.v.x,s.v.z),al=(dx*s.v.x+dz*s.v.z)/h,lat=Math.abs(dx*s.v.z-dz*s.v.x)/h,ti=s.t+(al-.5)/s.sp;if(!s.gold&&lat<.5&&al>0&&ti<cueT()){gild(s);cue(ti)}if(s.glow)s.glow.position.copy(s.o)}if(s.t<=0){s.s='fly';s.m.visible=true;s.m.position.copy(s.o);s.m.quaternion.setFromUnitVectors(UP,s.v);sfx.chalk(s.side*.25);spark([s.o.x,s.o.y,s.o.z],'#ffffff',.5,.16);puffs(s.o.x,s.o.y,s.o.z,2,.3)}continue}
 const p=s.m.position;
 if(s.glow)s.glow.position.copy(p);if(s.s=='ref'){V.set(TS.x,1.35,TS.z).sub(p);const d=V.length();p.addScaledVector(V.normalize(),Math.min(d,28*dt));s.m.rotation.x+=dt*30;if(d<.45){dust(p,6,'#ffd34d');dropShot(i);if(B.st!='dead'){sfx.refl();hurtBoss(16,false);if(!morph())addPost(24);if(full())stagger();else if(!B.leap&&!['hop','intro','stagger'].includes(B.st)&&!morph())parried(.7,2.4)}}continue}
 const sp=s.sp;s.d+=sp*dt;p.copy(s.o).addScaledVector(s.v,s.d);s.lane.material.opacity=Math.max(0,s.lane.material.opacity-dt*.5);s.core.material.opacity=Math.max(0,s.core.material.opacity-dt*1.6);
 const dx=P.x-p.x,dz=P.z-p.z,al=dx*s.v.x+dz*s.v.z,lat=Math.abs(dx*s.v.z-dz*s.v.x)/Math.hypot(s.v.x,s.v.z);
 if(!s.gold&&lat<.5&&al>0&&(al-.5)/sp<cueT()){gild(s);cue((al-.5)/sp)}if(s.glow){s.glow.position.copy(p);s.glow.scale.setScalar(1.1+.25*Math.sin(clock*50))}
 if(lat<.46&&al<.5&&al>-.3-sp*dt){const r=incoming(s.o.x,s.o.z,9,7,2);if(MP&&r!='safe'&&s.pid)mpAct({t:'pd',k:s.pid});if(r=='perfect'){s.s='ref';s.lane.visible=s.core.visible=false;add(30);continue}if(r!='safe'){dust(p,7);dropShot(i);continue}}
 if(!s.ev&&al<0&&lat<1.9){s.ev=1;if(Math.abs(al)<1.6)evade()}
 if(s.d>s.len){dust(p,5);dropShot(i)}}}

/* ---------- 打擊特效 ---------- */
// 特效貼圖：RGB 永遠是純白，只用透明度畫形狀；一般混色（不用加亮疊色），疊在任何顏色上都還是白的
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// 特效貼圖：先建空的，開始遊戲後才算內容；開打或進走廊前一定會先算完
const LAZY=[],lazyAll=()=>{while(LAZY.length)LAZY.shift()()};
function whiteT(n,f){const d=new Uint8Array(n*n*4),t=new T.DataTexture(d,n,n);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 LAZY.push(()=>{if(!t.isDataTexture)return;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+.5)/n*2-1,y=(j+.5)/n*2-1,k=(j*n+i)*4;d[k]=d[k+1]=d[k+2]=255;d[k+3]=Math.round(255*clamp(f(x,y,Math.hypot(x,y),Math.atan2(y,x)),0,1))}t.needsUpdate=true});return t}
const arcT=whiteT(256,(x,y,q,a)=>{const c=Math.max(0,1-Math.abs(a)/1.35),w=.42*Math.pow(c,.6);return w<.01?0:ss(.92-w,.9,q)*(1-ss(.9,.94,q))*ss(0,.25,c)}),ringT=whiteT(256,(x,y,q)=>ss(.68,.88,q)*(1-ss(.9,.97,q))),puffT=whiteT(128,(x,y,q)=>.8*Math.pow(Math.max(0,1-q),1.4)),starT=whiteT(256,(x,y,q,a)=>{const l=(u,v,L)=>Math.abs(u)<L?(1-ss(.0,.05*(1-Math.abs(u)/L)+.004,Math.abs(v))):0,h=.7071;return Math.max(1-ss(.1,.3,q),l(x,y,.96),l(y,x,.96),l((x+y)*h,(x-y)*h,.6),l((x-y)*h,(x+y)*h,.6))}),planeG=new T.PlaneGeometry(1,1),fx=[];
function fxAdd(m,life,s0,s1,o,mv,sx=1){m.scale.set(s0*sx,s0,s0);scene.add(m);fx.push({m,life,max:life,s0,s1,o,mv,sx})}
const fxMat=(map,c,sprite=true)=>{const p={map,color:c,transparent:true,depthWrite:false,toneMapped:false};return sprite?new T.SpriteMaterial(p):new T.MeshBasicMaterial({...p,side:T.DoubleSide})};
function slash(p,c,size,rot,life=.24,sx=1){{const u=new T.Sprite(fxMat(arcT,'#1a2438'));u.material.rotation=rot;u.material.depthTest=false;u.position.set(...p);u.renderOrder=-1;fxAdd(u,life,size*.72,size*1.32,.75,null,sx)}const m=new T.Sprite(fxMat(arcT,c));m.material.rotation=rot;m.material.depthTest=false;m.position.set(...p);fxAdd(m,life,size*.65,size*1.2,1,null,sx)}
function spark(p,c,size,life=.2){const m=new T.Sprite(fxMat(starT,c));m.material.depthTest=false;m.material.rotation=R()*3;m.position.set(...p);fxAdd(m,life,size*.62,size*1.05,.72)}
function wave(x,z,c,size,life=.45){{const u=new T.Mesh(planeG,fxMat(ringT,'#1a2438',false));u.rotation.x=-PI/2;u.position.set(x,.04+gy(x,z),z);fxAdd(u,life,size*.24,size*1.1,.6)}const m=new T.Mesh(planeG,fxMat(ringT,c,false));m.rotation.x=-PI/2;m.position.set(x,.05+gy(x,z),z);fxAdd(m,life,size*.2,size,1)}
function puffs(x,y,z,n,size,c='#ffffff'){for(let i=0;i<n;i++){const m=new T.Sprite(fxMat(puffT,c)),a=R()*7;m.material.rotation=R()*6;m.position.set(x,y,z);fxAdd(m,rnd(.45,.85),size*.5,size*rnd(1.1,1.9),.42,[Math.cos(a)*rnd(.6,2),rnd(.2,1.1),Math.sin(a)*rnd(.6,2)])}}
// 板擦、武器殘影
const TP0=[[0,-.12,.06],[0,.13,.06]];
function mkTrail(){const n=12,g=new T.BufferGeometry(),p=new Float32Array(n*6),c=new Float32Array(n*8),ix=[];for(let i=0;i<n-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,4));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));m.frustumCulled=false;scene.add(m);return{m,n,h:[]}}
const trails=[mkTrail(),mkTrail()],tA=new T.Vector3(),tB=new T.Vector3(),tC=new T.Color();
function fxUpdate(dt){piecesUpdate(dt);meTrail();for(let i=fx.length;i--;){const f=fx[i];f.life-=dt;if(f.life<=0){scene.remove(f.m);f.m.material.dispose();fx.splice(i,1);continue}const u=1-f.life/f.max;{const q=f.s0+(f.s1-f.s0)*(1-(1-u)*(1-u));f.m.scale.set(q*f.sx,q,q)}f.m.material.opacity=f.o*(1-u*u);if(f.rs)f.m.rotateY(f.rs*dt*(1-u));if(f.mv){f.m.position.x+=f.mv[0]*dt;f.m.position.y+=f.mv[1]*dt;f.m.position.z+=f.mv[2]*dt;f.mv[0]*=1-2.5*dt;f.mv[2]*=1-2.5*dt}}
 const act=fight&&(B.st=='wind'&&B.t<.2||B.st=='cast'&&D.mv&&Math.abs(B.len-B.t-B.mv.at)<.15||(B.trT=(B.trT||0)-dt)>0);if(fight)tea.g.updateMatrixWorld(true);[eraser,eraser2].forEach((e,q)=>{const T0=trails[q],use=act&&e.visible&&(B.hand==2||B.hand==q);if(use){tA.set(...(e.tt||e.tp||TP0)[0]).applyMatrix4(e.matrixWorld);tB.set(...(e.tt||e.tp||TP0)[1]).applyMatrix4(e.matrixWorld);T0.h.unshift([tA.x,tA.y,tA.z,tB.x,tB.y,tB.z])}else T0.h.pop();if(T0.h.length>T0.n)T0.h.length=T0.n;T0.m.visible=T0.h.length>1;if(!T0.m.visible)return;const p=T0.m.geometry.attributes.position,c=T0.m.geometry.attributes.color;tC.set(B.kind=='G'?'#ff3018':'#ffffff');for(let i=0;i<T0.n;i++){const h=T0.h[Math.min(i,T0.h.length-1)],k=Math.pow(Math.max(0,1-i/T0.h.length),1.5)*.6;p.setXYZ(i*2,h[0],h[1],h[2]);p.setXYZ(i*2+1,h[3],h[4],h[5]);c.setXYZW(i*2,tC.r,tC.g,tC.b,k*.1);c.setXYZW(i*2+1,tC.r,tC.g,tC.b,k)}p.needsUpdate=c.needsUpdate=true})}
// 老師揮擊：弧光 + 粉塵 + 重擊的地面衝擊波
function swingFx(K,r){B.trT=.12;teaFx(null,K,B.dir);const f=[P.x-TS.x,P.z-TS.z],l=Math.hypot(...f)||1,k=Math.min(l*.55,1.1),x=TS.x+f[0]/l*k,z=TS.z+f[1]/l*k,c=K=='G'?'#ff4024':'#ffffff',big=K!='w',rot=B.alt&&!big?(B.hand==1?-.2:PI+.2):-PI/2+(B.hand==1?-.5:B.hand==2?0:.5);
 if(B.dir||B.both)for(const q of B.both?[1,-1]:[B.dir])slash([x-q*Math.cos(B.ang)*.22,1.25+gy(TS.x,TS.z),z+q*Math.sin(B.ang)*.22],c,big?2.1:1.5,-PI/2-q*.22,big?.34:.24,.5);else slash([x,1.32+gy(TS.x,TS.z),z],c,big?1.7:1.15,rot,big?.32:.2);if(big){slash([x,1.25,z],'#ffffff',1.2,rot+.35,.2);wave(x,z,c,K=='G'?6:3.6,K=='G'?.6:.42);puffs(x,.35,z,K=='G'?12:7,.75);shake=Math.max(shake,K=='G'?.4:.2)}else puffs(x,1.2,z,2,.38);
 if(r=='hit'||r=='break'){const p=eye(.75,-.1);spark(p,K=='G'?'#ff5030':'#ffffff',big?.75:.42,.22);puffs(p[0],p[1],p[2],big?8:4,.4,'#ffffff')}if(r=='perfect'){const p=eye(.85,-.05);spark(p,'#ffd83a',.8,.28);slash(p,'#ffe98a',.75,PI/2,.22);wave(P.x,P.z,'#ffd83a',2.6,.4)}}

/* ---------- 受擊與格擋 ---------- */
function facing(x,z){let d=(Math.atan2(-(x-P.x),-(z-P.z))-yaw)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;return Math.abs(d)<1.35}
// 被板擦打中：飛越整間教室，貼上後面的布告欄；在走廊則飛到走廊盡頭
function launch(){const room=P.x<RX+.1;let x1,z1;if(room){x1=clamp(P.x+(P.x-TS.x)*.6,-4.1,4.1);z1=ZB-.42}else{x1=clamp(P.x,C0+.7,C1-.8);z1=P.z>=TS.z?E1-.4:E0+.4}
 const d=Math.hypot(x1-P.x,z1-P.z);fly={t:0,dur:clamp(d/19,.3,.95),x0:P.x,z0:P.z,x1,z1,room,hit:0};seated=false;KV.x=KV.z=0;stopAtk();guard=false;petHeld=false}
const papers=[];
function flyUpdate(dt){const f=fly;f.t+=dt;const u=Math.min(1,f.t/f.dur),px=P.x,pz=P.z;P.x=f.x0+(f.x1-f.x0)*u;P.z=f.z0+(f.z1-f.z0)*u;pvx=dt>0?(P.x-px)/dt:0;pvz=dt>0?(P.z-pz)/dt:0;
 flyY=u<1?Math.sin(u*PI*.5)*.75+Math.sin(u*PI)*.35:.75;
 if(u>=1&&!f.hit){f.hit=1;f.end=f.t+.75;shake=.65;hurt=.3;sfx.crash();tone(80,35,.4,.8,'triangle');toast(f.room?'貼上布告欄了！':'撞上走廊盡頭！',1);
  for(let i=0;i<10;i++){const m=new T.Mesh(new T.PlaneGeometry(.15,.21),Std({color:['#fbf7ea','#f6dc92','#cfe6ee','#f4c5b4'][i%4],side:T.DoubleSide}));m.position.set(P.x+rnd(-1,1),rnd(1.6,2.7),P.z-Math.sign(f.z1-f.z0||1)*rnd(.5,1.3));if(Math.abs(m.position.x-P.x)<.35)m.position.x+=.6;m.v=[rnd(-.5,.5),rnd(.2,1.3),-Math.sign(f.z1-f.z0||1)*rnd(.4,1.6)];m.ph=R()*6;m.life=4;scene.add(m);papers.push(m)}
  for(let i=0;i<8;i++)pop('●','#e9dcc0',[P.x+rnd(-.5,.5),1.6+rnd(-.4,.4),P.z],.12,[rnd(-1.5,1.5),rnd(0,1.5),-Math.sign(f.z1-f.z0||1)*rnd(.5,2)],.6)}
 if(f.hit&&f.t>f.end){const s=(f.t-f.end)/.35;flyY=.75*Math.max(0,1-s*s);P.z=f.z1-Math.sign(f.z1-f.z0||1)*(f.room?.37:.2)*Math.min(1,s);if(s>=1){fly=null;flyY=0;inv=.8}}}
function papersUpdate(dt){for(let i=papers.length;i--;){const m=papers[i];m.life-=dt;if(m.life<0){scene.remove(m);m.geometry.dispose();m.material.dispose();papers.splice(i,1);continue}if(m.position.y>.02){m.v[1]=Math.max(-.7,m.v[1]-3*dt);m.position.x+=(m.v[0]+Math.sin(clock*4+m.ph)*.4)*dt;m.position.y+=m.v[1]*dt;m.position.z+=m.v[2]*dt;m.v[2]*=1-dt;m.rotation.x=Math.sin(clock*3+m.ph)*.9;m.rotation.z=Math.sin(clock*2+m.ph)*.5}else{m.position.y=.018;m.rotation.set(-PI/2,0,m.ph)}}}
function knock(x,z,f){const a=P.x-x,b=P.z-z,l=Math.hypot(a,b)||1;KV.x=a/l*f;KV.z=b/l*f}
const wp_sh=()=>wp_r()==5; // 盾劍：面向攻擊按住格擋就不會被破防
function incoming(x,z,dmg,push,chip,kind){if(kind===undefined&&lt_can(x,z)){lt_q.push({t:LATE(),a:[x,z,dmg,push,chip]});return'late'}dmg*=bq_dm();if(B.bo_r){dmg*=1.5;push*=2}if(bo_pin>0){guard=false;guardT=9}if(sc_is(0)){dmg*=2;push*=2}if(dash&&!caught&&!fly){evade();return'safe'}if(caught||inv>0||fly||mode!='play')return'safe';
 if((guardT<win||guard&&(clock>spamT||wp_sh()))&&facing(x,z)){if(wp_sh()&&(kind=='G'||guardT>=win))return shBlock(x,z,dmg,push,kind);if(kind!='G'&&guardT>=win&&!B.chain)return blockHit(x,z,dmg,push,kind);if(guardT<win||kind=='G'){if(kind!='G'){gst=Math.min(100,gst+12);parries++;if(php<PHP){php=Math.min(PHP,php+PAR_HP);pop('+'+PAR_HP,'#7dffa0',eye(.9,.16),.16,[0,.45,0],.8)}guardT=0;win=.12*LV.gw;gUntil=gTry=spamT=-9;wh=row=0;hs=Math.max(hs,.07);camK.f+=6;camK.x-=.03;stunT=0;zoomT(.5);flash=1;sfx.parry();toast('格擋成功！',.7);{const p=eye(.75);boomP(p[0],p[1],p[2],'gold',{n:22,v:6,s:.17,al:1});octo(p[0],p[1],p[2],'gold',3.2,.34,1);moon(P.x,1.1,P.z,yaw+PI,PI/2,1.5,'gold',.3)}const p=eye(.9);pop('✦','#ffd34d',p,.5,[0,.3,0],.35);for(let i=0;i<7;i++)pop('●','#ffd34d',p,.05,[rnd(-1.5,1.5),rnd(-.5,1.5),rnd(-1.5,1.5)],.4);if(!B.show){B.show=true;ui()}return'perfect'}
  if(kind=='G'){guard=false;guardT=9;gbT=1.6;gst=0;gRest=0;hitMe(dmg);inv=.55;shake=.6;hurt=.4;flash=.6;sfx.brk();toast('破防！紅光不能擋',1.3);const p=eye(.8);for(let i=0;i<14;i++)pop('●','#ffb340',p,.07,[rnd(-2,2),rnd(-1,2),rnd(-2,2)],.5);return'break'}}}
 if(wp_armor(dmg,kind))return'hit';
 // 沒擋住：被打出硬直，連擊會一路吃到第 3 下，之後才有機會擋回來
 if(D.ult&&(kind=='w'||B.chain)&&kind!='G'&&kind!='p'){stunT=.5;push*=.2}else if(kind=='w'){row=clock-rowAt<1.3?row+1:1;rowAt=clock;stunT=row<=3?.52:.06;push*=.55;if(row==1)toast('防禦被打破！',.9);if(row<=2&&B.q&&(B.ext||0)<1&&D.mv&&fight){B.ext=(B.ext||0)+1;B.q.unshift(Object.keys(D.mv)[0])}}
 {const p=eye(.35,-.1);if(atk&&kind!='p'){dmg*=1.2;stunT=Math.max(stunT,.6);B.row=0;pop('攻擊被打斷！','#ff5a3a',[p[0],p[1]+.55,p[2]],.3,[0,.5,0],.8)}boomP(p[0],p[1],p[2],kind=='G'?'red':TK[D.id][0],{n:kind=='w'?9:16,v:4.6,s:.17,sh:TK[D.id][1]});octo(p[0],p[1],p[2],'red',kind=='w'?1.6:2.6,.28,1)}
 hitMe(dmg);meHurt(kind!='w'&&kind!='p');knock(x,z,push);inv=B.chain?.05:kind=='w'?.12:kind=='p'?.3:.55;shake=.35;hurt=.35;stopAtk();sfx.hurt(kind=='W');return'hit'}
// 操雲的寬限：打到後 late 秒內才按格擋，仍然算完美格擋。先把這一下暫緩，時間到還沒按才真的受傷；紅光沒有寬限
const LATE=()=>ROLES[ROLE].late||0,lt_q=[];let lt_on=0;
function lt_can(x,z){return LATE()>0&&!lt_on&&fight&&mode=='play'&&php>0&&!caught&&!dash&&!fly&&!lev&&inv<=0&&bo_pin<=0&&gbT<=0&&!(guardT<win)&&!guard&&(stunT<=0||B.chain)&&gUntil-clock<LATE()&&cineT<=0&&facing(x,z)}
function lt_step(dt){if(!fight){lt_q.length=0;return}for(let i=0;i<lt_q.length;i++){const q=lt_q[i];q.t-=dt;if(q.t>0&&!(guardT<win))continue;lt_q.splice(i--,1);lt_on=1;const r=q.f?q.f():q.o?hurtP(...q.a,q.o):incoming(...q.a);lt_on=0;if(r=='perfect')add(30)}}
// 盾牌格擋：魚不會壞、不會硬直；紅光扣四分之一的體力
function shBlock(x,z,dmg,push,kind){const g=kind=='G',p=eye(.75,-.05);boomP(p[0],p[1],p[2],g?'red':'wp5',{n:g?16:9,v:g?5:3.4,s:.15});octo(p[0],p[1],p[2],g?'gold':'wp5',g?2.8:2,.28,1);knock(x,z,push*(g?.45:.2));inv=g?.35:.1;shake=Math.max(shake,g?.35:.1);flash=Math.max(flash,.25);sfx.blockF();if(g){const d=Math.max(1,Math.round(dmg*.25));hitMe(d);sfx.clang();pop('擋住！ -'+d,'#ffd9a0',eye(.9,.3),.3,[0,.5,0],.8)}return'block'}
// 普通防禦：不扣體力、老師沒有破綻，但魚會被打掉一塊；魚被打爛就破防
function blockHit(x,z,dmg,push,kind){{const p=eye(.7,-.05);boomP(p[0],p[1],p[2],'me',{n:9,v:3.4,s:.13});octo(p[0],p[1],p[2],'me',1.9,.26,1)}gst=Math.max(0,gst-(kind=='W'?36:kind=='w'?19:13)*wp_gd());gRest=0;const p=eye(.85,-.05);for(let i=0;i<(gst?5:16);i++)pop('●','#ffffff',p,.06,[rnd(-1.6,1.6),rnd(-.2,1.8),rnd(-1.6,1.6)],.5);
 if(gst>0){knock(x,z,push*.4);inv=.1;shake=Math.max(shake,.12);flash=Math.max(flash,.25);sfx.blockF();if(gst<35)sfx.weak();if(gst<35)toast('魚快被打爛了！',.7);return'block'}
 guard=false;guardT=9;gbT=1.8;stunT=.9;stopAtk();hitMe(dmg);knock(x,z,push);inv=.9;shake=.5;hurt=.4;sfx.crush();toast('魚被打爛，破防了！',1.3);return'crush'}
function hitMe(d){if(prac!=1)php=Math.max(0,php-d)}
function eye(d,y=0){return[P.x-Math.sin(yaw)*d,(TP?1.18:1.5)+y+(TP?flyY:0),P.z-Math.cos(yaw)*d]}

/* ---------- 老師王戰 ---------- */
const TIP=3.8;
function tip(on){$('tip').hidden=!on;$('guard').classList.toggle('tip',on);if(on)$('tipk').textContent=(matchMedia('(pointer:fine)').matches?'鍵盤 K 或滑鼠右鍵。':'')+'長按是普通防禦，魚會被打壞；紅圈不能擋，要側閃'+wp_tip()}
// 點一下提示面板就關掉，老師馬上開始
function tipOff(){if($('tip').hidden||cineT>0)return false;tip(false);if(B.st=='intro')B.t=Math.min(B.t,.25);return true}
$('tip').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();tipOff()});
function startFight(){lazyAll();if(!prac&&stage>svOpen()){SV={stage:0,...SV,open:stage,v:2};putSave()}if(!prac&&stage>rec.top){const o=rl_open();rec.top=stage;putRec();if(rl_open()>o)recNew=1}fight=true;B.used={};B.ft=0;B.iz=B.izT=0;B.t0=clock;B.dueT=0;B.big=B.bk=0;after=0;cineAt={};spamT=-9;B.arm=0;B.chain=B.keep=B.re=B.fol=0;B.mv=B.path=null;B.hr=null;seated=false;intent=null;petHeld=false;$('edge').className='';bgm(1);B.st='intro';B.t=stage==0?TIP:.9;tip(stage==0&&!MP);startCine(D.t,D.sub,'i',1.5);B.cr=0;lock=true;$('lock').classList.add('on');flood(bossD,P.x,P.z);ui();sfx.look();kids.forEach(k=>{k.wait=rnd(.3,1.2)+Math.min(Math.hypot(k.x-TS.x,k.z-TS.z),Math.hypot(k.x-P.x,k.z-P.z))*.12})}
// 型態切換中：無敵，而且不會被打斷
const morph=()=>['burst','runback','grab','phase'].includes(B.st),boardD=new Float32Array(GW*GH),BZ=ZF+1;
// 衝擊波：把玩家、同學、桌椅往外震開（不扣血）
function repulse(v){wave(TS.x,TS.z,'#ffffff',9,.7);wave(TS.x,TS.z,'#ff4024',6,.6);puffs(TS.x,.5,TS.z,12,1);shake=.6;sfx.boom();
 if(v)meOut(()=>{if(MP&&dst()>(v>20?7:5))return;fly=dash=null;flyY=0;seated=false;stopAtk();guard=false;knock(TS.x,TS.z,v);stunT=.7;inv=Math.max(inv,1.5);flash=.6});
 for(const k of kids){const x=k.x-TS.x,z=k.z-TS.z;if(Math.hypot(x,z)<4.5)fell(k,Math.atan2(x,z),1.2)}
 for(const p of props){if(p.mine&&seated)continue;const x=p.b.position.x-TS.x,z=p.b.position.z-TS.z,l=Math.hypot(x,z)||1;if(l<4.5)shove(p,x/l,z/l,7-l,2.4,4)}}
const TOUGH=.55; // 老師半血以下受到的傷害倍率（導師不套用）
const MY_DMG=1.5; // 玩家對老師的傷害倍率
function hurtBoss(d,crit){d*=MY_DMG*bq_df();if(sc_is(1)){sc_immune();return}if(morph())return;if(!D.ult){const a=Math.max(0,Math.min(d,B.hp-HPMAX*.5));d=a+(d-a)*TOUGH}if(MP)mpDmg(d,crit);else B.hp=Math.max(unused().length?Math.min(B.hp,HPMAX*.04):0,B.hp-d);B.flash=Math.max(B.flash,.11);pain=.45;add(Math.round(d));if(!B.show){B.show=true;ui()}pop((crit?'爆擊 ':'')+Math.round(d),crit?'#ffd34d':'#ffffff',[TS.x+rnd(-.3,.3),2,TS.z],(crit?.42:.3)*clamp(Math.hypot(TS.x-P.x,TS.z-P.z)/3.2,.4,1),[0,.6,0],.8);
 if(!MP&&B.hp<=0&&B.st!='dead')bossDead()}
function bossDead(){bgm(0,2.2);B.st='dead';B.t=2.8;slow=.5;clearShots();add(500+Math.round(php/PHP*300));toast('老師倒下了！',2.6);sfx.got()}
// 被完美格擋：往後彈開、連招中斷，露出一點破綻
const full=()=>!B.bo_b&&B.post>=PM&&!(B.big>0);
function parried(t,v){if(noAu()){mpAct({t:'pr',T:wp_par(t),v});return}t=(MP?t:wp_par(t))*LV.gs;if(B.bo_b){bo_keep();return}if(B.big>0&&B.t>0&&(B.st=='wind'||B.st=='cast'))return;B.chain=B.keep=B.re=0;B.path=null;if(B.pend>0){B.stage++;B.pend=0}B.q=[];B.pr=t;B.kv=v;B.dir=0;B.leap=B.spin=B.both=false;shock=t;sfx.repel(t>1);go('rec',t);puffs(TS.x,.2,TS.z,4,.5);for(let i=shots.length;i--;)if(shots[i].s=='wait'||shots[i].s=='tele')dropShot(i)}
function stagger(){if(noAu())return;if(B.bo_b){bo_keep();return}staggerFx();B.chain=B.keep=B.re=0;B.path=null;if(B.pend>0){B.stage++;B.pend=0}B.q=[];B.row=0;B.hitT=0;B.same=2;B.lastFar=false;B.st='stagger';B.t=B.len=2.4;B.gn=(B.gn|0)+1;B.post=0}
function staggerFx(){sc_pause();boomP(TS.x,1.3,TS.z,'gold',{n:30,v:7,s:.26,sh:'shard'});octo(TS.x,1.3,TS.z,'gold',4.6,.45,1);ring2(TS.x,TS.z,'gold',7,.6);slow=.22;shake=.4;wave(TS.x,TS.z,'#ffd83a',6,.6);spark([TS.x,1.4,TS.z],'#ffd83a',1.3,.3);puffs(TS.x,1,TS.z,9,.7);sfx.got();toast('老師破防，快打！',1.2);dropWait()}
const dropWait=()=>{for(let i=shots.length;i--;)if(shots[i].s=='wait'||shots[i].s=='tele')dropShot(i)};
// w=連打中的快速一擊 W=收尾重拍（擊飛） G=發光蓄力（一般格擋會被破防） C=粉筆
// l/r=從玩家左／右側快速橫掃 L/R=側面重掃 S=轉身一圈重掃 J=跳起重砸 X=雙板擦左右夾擊（第二階段） g=發光側掃（不能擋）
const MIX1=['wwW','wwwW','wwdW','wdwW','wwG','wwwG','lrW','rlW','llR','rrL','lrlR','rlrL','wlrW','wrlS','lwrJ','rwlJ','lrS','rdlL','ldrR','LR','RL','lrg','wrlG','wlJ'],
 MIX2=['wwwwW','wwdwwW','wdwwW','wwwdG','wwwwwW','dwwwG','wwCwwW','lrlrX','rlrlX','lrlrS','LRS','RLJ','lrLrlR','wlwrX','rrllX','lrCrlR','SrlX','wlrdJ','JlrX','lrlg','rlRg','dlrlS','XlrJ','lwrwlG'],
 LEAP1=['J','JlR','JrL','JwW'],LEAP2=['JlrX','JrlS','JLR','Jlrg'];
function quick(){const h=B.hp/HPMAX;return pattern(R()<.5?'col':'row',h>.5?2:3,h>.5?.7:.6)}
// 接下一招；板擦需要夠近，否則結束連段
function nextMove(d,h,rest,first){if(noAu()||bo_go())return;B.q=B.q||[];if(h<.05&&unused().length){B.q=[];B.chain=B.keep=B.re=0;B.p2?castSp(unused()[0]):go('rec',.3);return}while(B.q.length){const m=B.q[0];if(m=='.'){B.q.shift();go('gap',.4);return}if(m=='>'){B.q.shift();if(d<2.7)continue;B.keep=1;rush();return}if(m=='<'){B.q.shift();if(d<3.8&&hopAway(4.2)){B.keep=1;return}continue}
  if(m.length>1&&m[0]=='*'){B.q.shift();castSp(m.slice(1));return}if(m=='C'){B.q.shift();go('aim',quick());return}
  const M=D.mv&&D.mv[m],mx=M?M.r*LV.r*(B.big>0?1.2:1)+(M.lu?1.6:.9)+(M.leap?4:0):m=='J'?7.5:D.ult?4.4:3.6;if(d>mx){if(B.re)break;B.re=1;B.keep=1;rush();return}B.re=0;B.q.shift();M?mvWind(M,h,first):windup(m,h,first);return}
 B.q=[];B.re=B.keep=B.chain=0;if(!B.lk2&&d<3.4&&R()<LV.ex){B.lk2=1;combo_(B.p2?D.c2:D.c1,d,h);return}B.lk2=0;go('rec',D.ult?Math.min(rest,.42):rest*LV.rs)}
const REACH={w:2.3,W:2.2,G:2.6},SIDE={l:['w',1,2.5],r:['w',-1,2.5],L:['W',1,2.6],R:['W',-1,2.6],S:['W',0,2.7],g:['G',0,2.8],J:['W',0,2.6],X:['W',0,2.5]};
function windup(m,h,first){const o=m,sp=SIDE[m],slow_=m=='d',p=h<=.5;if(slow_)m='w';if(sp)m=sp[0];if(first)B.ext=0;B.kind=m;B.mv=null;B.reach=(sp?sp[2]:REACH[m])+(D.rx||0);
 B.leap=o=='J';B.spin=o=='S';B.both=o=='X';B.dir=sp&&!B.leap&&!B.both?sp[1]||(R()<.5?1:-1):0;
 // 左側用左邊那隻手、右側用右邊那隻手；第一階段只有一個板擦，換手拿
 B.hand=B.dir?(B.dir>0?0:1):B.both?2:m=='w'?(B.p2?(B.n=(B.n||0)+1)%2:0):B.p2?2:0;B.rh=B.hand==1;B.alt=!B.alt;B.tg=B.sn=0;
 go('wind',(B.chain?.44:1)*D.sp*(m=='G'?1.25:1)*(B.leap?(p?.8:.95):B.spin?(p?.74:.86):B.both?.68:m=='G'?(p?1.05:1.25):m=='W'?(first?(p?.62:.74):B.dir?.56:.5):slow_?.78:B.dir?(first?(p?.54:.66):(p?.42:.48)):first?(p?.5:.6):(p?.34:.4)));
 const ox=-B.dir*Math.cos(B.ang)*.8,oz=B.dir*Math.sin(B.ang)*.8;
 if(m=='G'){sfx.charge()}else if(m=='W'||first){pop('！','#ff3b30',[TS.x+ox,2.1,TS.z+oz],.4,[0,.3,0],.4);sfx.warn()}if(B.leap)sfx.leapUp();if(B.spin)sfx.spin()}
function go(st,t){if(noAu())return;t=bq_go(st,t);t=sc_go(st,t);B.st=st;B.t=B.len=t;B.gn=(B.gn|0)+1}
// 找最空曠的方向往後跳開
function hopAway(far){const a0=Math.atan2(TS.x-P.x,TS.z-P.z);let best=-1,ba=a0;for(const o of[0,.55,-.55,1.05,-1.05,1.5,-1.5]){const a=a0+o,l=Math.min(far,ray(TS.x,TS.z,Math.sin(a),Math.cos(a),far+.6)-.55)-Math.abs(o)*.5;if(l>best){best=l;ba=a}}if(best<1)return false;B.hx=Math.sin(ba)*Math.min(far,best+.4);B.hz=Math.cos(ba)*Math.min(far,best+.4);go('hop',.46);sfx.whoosh();return true}
function decide(d,los){if(B.stage>0){go('perch',.15);return}let far=R()<(D.far?.8:.45);if(B.same>=2)far=!B.lastFar;B.same=far==B.lastFar?(B.same||0)+1:1;B.lastFar=far;
 if(far){if(d>5.5||!hopAway(rnd(3.6,5)))go('ready',rnd(.35,.6)*LV.rs)}
 else if(d<3)go('press',rnd(.35,.7)*LV.rs);else if(D.ult&&d<7&&los&&R()<.4)leapSet(d,B.hp/HPMAX);else if(d<8&&los&&R()<.55)rush();else go('move',3.5)}
function rush(){if(bo_turn())return;go('rush',1.5);B.rs=.36;pop('！','#ff3b30',[TS.x,2.1+(B.gy||0),TS.z],.45,[0,.3,0],.4);sfx.warn()}
function strikeSet(d,h){if(noAu())return;combo_(B.p2?D.c2:D.c1,d,h)}
// 最近四套出過的招不重複
function combo_(L,d,h){const H=B.hist=B.hist||[],C=L.filter(c=>!H.includes(c)),c=(C.length?C:L)[R()*(C.length||L.length)|0];H.push(c);if(H.length>4)H.shift();B.last=c;B.q=/[ *]/.test(c)?c.split(' '):[...c];B.keep=B.re=B.chain=B.pc=0;nextMove(d,h,.6,1)}
function leapSet(d,h){combo_(B.p2?LEAP2:LEAP1,d,h)}
const burstFx=()=>{bgm(0,.5);sfx.charge();say('p');toast('老師暴怒了！',1.4)};
function bossUpdate(dt){if(cineT>0){B.ang=turn(B.ang,Math.atan2(P.x-TS.x,P.z-TS.z),12*pdt);return}
 B.t-=dt;B.cr-=dt;if((B.hitT=(B.hitT||0)-dt)<=0){B.post=Math.max(0,B.post-dt*6);if(!MP)B.row=0}B.flash-=dt;
 const dx=P.x-TS.x,dz=P.z-TS.z,d=Math.hypot(dx,dz)||.01,h=B.hp/HPMAX,face=Math.atan2(dx,dz),los=sees(TS,P);
 if(B.kv>.05){move(TS,-dx/d*B.kv*dt,-dz/d*B.kv*dt);B.kv*=Math.exp(-6*dt)}B.pr=(B.pr||0)-dt;
 if((B.pf-=dt)<0){B.pf=.35;flood(bossD,P.x,P.z)}
 if(!B.p2&&h<=.5&&['move','rec','ready','press'].includes(B.st)){B.q=[];B.chain=B.keep=0;B.stage=B.kv=B.pr=0;B.bm=0;clearShots();go('burst',.95);burstFx()}
 if(!(B.stage>0))B.ft+=dt;if((B.izT-=dt)<0&&B.iz>0)B.iz=Math.max(0,B.iz-LV.tz*.12*dt);
 const stage=gy(TS.x,TS.z)>0;
 {const q=los&&(B.stage||0)<=0&&['move','ready','press'].includes(B.st)&&dueSp(h);if(q){B.dueT=clock+(h<.3?2.5:5);B.q=[];B.keep=B.re=0;castSp(q)}}
 if(B.st=='burst'){B.ang=turn(B.ang,face,8*dt);if(!B.bm&&B.t<.45){B.bm=1;repulse(26);flood(boardD,0,BZ)}if(B.t<=0){B.sp=0;go('runback',5)}}
 else if(B.st=='runback'){const e=Math.hypot(TS.x,TS.z-BZ);if(e<.3||B.t<=0){TS.x=e<1.2||B.t<=0?0:TS.x;TS.z=BZ;B.bm=0;go('grab',.95)}else{const[tx,tz]=e<.8?[0,BZ]:descend(boardD,TS)||[0,BZ],ax=tx-TS.x,az=tz-TS.z,l=Math.hypot(ax,az)||1,v=Math.min(l,8*dt);TS.x+=ax/l*v;TS.z+=az/l*v;B.ang=turn(B.ang,Math.atan2(ax,az),16*dt);if((B.sp-=dt)<0){B.sp=.17;sfx.step();puffs(TS.x,.2+gy(TS.x,TS.z),TS.z,1,.6)}}}
 else if(B.st=='grab'){B.ang=turn(B.ang,PI,16*dt);if(!B.bm&&B.t<.5){B.bm=1;B.p2=true;sfx.slam();shake=.35;puffs(TS.x,1.7,ZF+.35,9,.8)}if(B.t<=0){go('phase',1.7);sfx.reveal();bgm(2);repulse(MP||d<5?16:0);toast(D.p2t,1.8)}}
 else if(B.st=='phase'){B.ang=turn(B.ang,face,12*dt);if(B.t<=0)D.lines?castSp(unused()[0]||D.lines.s[0].slice(1)):rush()}
 else if(B.st=='gap'){B.ang=turn(B.ang,face,8*dt);if(B.t<=0)nextMove(d,h,.8)}
 else if(B.st=='cast')castUpdate(dt,d,h)
 else if(B.st=='intro'){B.ang=turn(B.ang,face,9*dt);if(B.t<=0){tip(false);B.stage=5;B.thrown=0;B.wl=0;go('perch',.35)}}
 else if(B.st=='perch'){ // 開場站在講台上：舉手 → 0.5 秒快速粉筆，共五輪
  // 五輪丟完之前不近身：玩家靠太近就先跳開，看不到人就等一下
  B.ang=turn(B.ang,face,9*dt);if(B.t<=0){if(B.stage<=0)go('move',4);else if(!los){if((B.wl=(B.wl||0)+1)>20){B.stage=0;go('move',4)}else B.t=.3}else if(d<3.4&&hopAway(4.5));else{B.stage--;B.pend=.45;go('aim',B.stage==0?2.1:1)}}}
 else if(B.st=='move'){ // 走過去，途中不亂丟
  const sp=(D.ms+(1-h)*1)*bq_ms()*LV.ms*sc_ms();if(d<1.95&&los){B.ang=face;strikeSet(d,h)}
  else{const[tx,tz]=d<1.2?[P.x,P.z]:descend(bossD,TS),ax=tx-TS.x,az=tz-TS.z,l=Math.hypot(ax,az)||1;TS.x+=ax/l*Math.min(l,sp*dt);TS.z+=az/l*Math.min(l,sp*dt);B.ang=turn(B.ang,Math.atan2(ax,az),9*dt);if(B.t<=0){if(los)R()<(D.far?.15:.4)?rush():(B.ang=face,farSet(d,h));else B.t=1.5}}}
 else if(B.st=='hop'){const k=dt/B.len;move(TS,B.hx*k*1.0,B.hz*k*1.0);B.ang=turn(B.ang,face,12*dt);if(B.t<=0){puffs(TS.x,.2,TS.z,5,.6);wave(TS.x,TS.z,'#ffffff',2.2,.35);B.stage>0?go('perch',.1):B.keep?(B.keep=0,nextMove(d,h,.8)):go('ready',rnd(.4,.75)*LV.rs)}}
 else if(B.st=='ready'){B.ang=turn(B.ang,face,9*dt);if(d>2.2){const v=1.2*B.side*dt*bq_ms()*sc_ms();move(TS,Math.cos(face)*v,-Math.sin(face)*v)}if(d<1.9&&los){strikeSet(d,h)}else if(B.t<=0){B.side*=R()<.5?-1:1;if(!los)go('move',4);else if((B.thr||0)<(D.far?3:2)&&R()<(D.far?.85:.66)){B.thr=(B.thr||0)+1;B.ang=face;D.ult&&R()<.3?go('aim',volley()):farSet(d,h)}else{B.thr=0;D.ult&&d<7&&R()<.35?leapSet(d,h):d<9?rush():go('move',3)}}}
 else if(B.st=='press'){B.ang=turn(B.ang,face,9*dt);const v=(d>1.8?2.6:0)*dt*bq_ms()*sc_ms(),s=1.5*B.side*dt*bq_ms()*sc_ms();move(TS,Math.sin(face)*v+Math.cos(face)*s,Math.cos(face)*v-Math.sin(face)*s);if(B.t<=0){B.side*=-1;d<2.3&&los?strikeSet(d,h):go('move',3)}}
 else if(B.st=='rush'){if(B.rs<=0&&(B.pfT=(B.pfT||0)-dt)<0){B.pfT=.06;puffs(TS.x,.2,TS.z,1,.55)}B.ang=turn(B.ang,face,(B.rs>0?12:5)*dt);if((B.rs-=dt)<=0){move(TS,Math.sin(B.ang)*(D.ult?15:9*LV.ms)*bq_ms()*dt*sc_ms(),Math.cos(B.ang)*(D.ult?15:9*LV.ms)*bq_ms()*dt*sc_ms());if(d<(D.ult?2.6:2.2)){if(B.keep){B.keep=0;nextMove(d,h,.8)}else strikeSet(d,h)}else if(B.t<=0||!los){B.keep=B.re=0;B.q=[];go('rec',D.ult?.2:.5)}}}
 else if(B.st=='aim'){B.ang=turn(B.ang,face,2*dt);if(B.pend>0&&(B.pend-=dt)<=0){B.thrown++;pattern(['col','row','fan','row','seq'][B.stage],[3,5,3,3,1][B.stage],tele0,1)};if(B.t<=0){if(B.q&&B.q.length)nextMove(d,h,.6);else if(B.stage>0)go('perch',.2);else go('rec',.55)}}
 else if(B.st=='wind'){const K=B.kind,g=K=='G',MV=B.mv,lu=MV?MV.lt||.15:g?.2:.14,ls=MV?MV.lu||(D.ult?10:6):D.ult?12:g?8:7;if(B.dir?B.t>.12:B.t>Math.min(.24,B.len*.45))B.ang=turn(B.ang,face,(B.dir?14:g?3.2:6)*dt);
  if(!bo_bk()&&B.dir&&B.t>.16&&B.t<.62){const v=-B.dir*(K=='w'?3.2:3.8)*dt;move(TS,Math.cos(face)*v,-Math.sin(face)*v)} // 繞到玩家側面
  if(B.leap){if(B.t<B.len*.6&&d>1.5){const v=Math.min(12,(d-1.5)/Math.max(B.t,dt||.016))*dt;move(TS,dx/d*v,dz/d*v);B.ang=face}}else if(!bo_bk()&&B.t<lu&&d>1.25)move(TS,Math.sin(B.ang)*ls*dt,Math.cos(B.ang)*ls*dt);
  if(MP)meOut(()=>mpWind(dt));
  if(!MP&&g&&R()<dt*30)pop('●',R()<.5?'#ff5a3a':'#ff2a1a',[TS.x+rnd(-.7,.7),rnd(1.2,2.6),TS.z+rnd(-.7,.7)],.05,[0,rnd(.4,1.2),0],.4);
  if(!MP&&!B.tg&&B.t<(g?CUE:cueT())-.02){B.tg=1;if((B.leap||d<B.reach+1.2)&&!bo_bk()){cue(B.t,g);if(!g)pop('✦','#ffd21f',[TS.x,2.05+(B.gy||0),TS.z],.5,[0,.1,0],.3)}else sfx.ting()}
  if(!MP&&!B.sn&&B.t<.13){B.sn=1;MV?mvSwing(MV):sfx.swing(K,-B.dir)}
  if(MP&&B.t<=0)return mpBlow(h);
  if(B.t<=0&&!g&&(B.lt||0)<LATE()&&d<B.reach&&lt_can(TS.x,TS.z)){B.lt=(B.lt||0)+dt;B.t=1e-4} // 操雲：晚一點按也來得及
  if(B.t<=0){B.lt=0;let da=(face-B.ang)%(PI*2);if(da>PI)da-=PI*2;if(da<-PI)da+=PI*2;
   let res='';const hx=TS.x-B.dir*Math.cos(face)*.8,hz=TS.z+B.dir*Math.sin(face)*.8;if(d<B.reach&&Math.abs(da)<(MV&&MV.a||(B.dir?1.3:1))){const fl=MV?MV.fly:!D.ult||g,r=res=K=='w'?incoming(hx,hz,(MV?8.5:8)*D.dm,3.2,2,'w'):incoming(hx,hz,(g?23:15)*D.dm,g?8:fl?12:6,4,K);if(r=='hit'&&D.ult&&!g){chainStart()}
    if(r=='perfect'){MV?mvFx(MV,r):swingFx(K,r);add(g?120:50);B.post+=K=='W'?46:22;shock=g?.9:.35;if(full()){stagger();return}if(B.q.length&&(B.big>0||K=='w'&&(B.pc=(B.pc||0)+1)<LV.pn)){pop('還沒停！','#ffd34d',[TS.x,2.15,TS.z],.34,[0,.4,0],.5);nextMove(Math.hypot(P.x-TS.x,P.z-TS.z),h,.8);return}parried(K=='W'?1.4:.8,K=='W'?4:2.8);return}
    if((r=='hit'&&K!='w'&&fl&&!B.chain)||r=='break'){shake=.5;launch();smug=2.4}}else if(d<B.reach+1.9)evade();
   if(g&&evAt==dashAt&&clock-dashAt<.45){B.post+=55;if(full()){stagger();return}}
   if(res!='perfect')MV?mvFx(MV,res):swingFx(K,res);if(MV)B.fol=.34;if(B.leap){wave(TS.x,TS.z,'#ffffff',6,.55);puffs(TS.x,.3,TS.z,8,.7);shake=Math.max(shake,.35);sfx.land()}if(B.both)sfx.clap();
   dust({x:TS.x+Math.sin(B.ang),y:1.3,z:TS.z+Math.cos(B.ang)},K=='w'?2:g?10:5,g?'#ff5a3a':'#ffffff');if(g)shake=Math.max(shake,.25);
   if(B.st!='dead')fly?(B.q=[],B.keep=B.re=0,go('rec',.95)):nextMove(Math.hypot(P.x-TS.x,P.z-TS.z),h,g?1.5:MV&&K=='W'?1.15:.95)}}
 else if(B.st=='rec'||B.st=='stagger'){if(B.t<=0)decide(d,los)}
 else if(B.st=='dead'){if(B.t<=0&&!MP)return won()}
 // 不要跟玩家疊在一起
 if(MP)meOut(mpApart);else if(d<1.2&&!fly&&B.st!='dead')move(P,dx/d*(1.2-d),dz/d*(1.2-d));
 bossHud(h)}
function bossHud(h){
 $('hud').classList.toggle('danger',B.st=='wind'&&B.kind=='G'&&!fly);
 $('bhp').style.width=h*100+'%';$('blag').style.width=h*100+'%';$('bpost').style.width=(B.st=='stagger'?100:Math.min(100,B.post/PM*100))+'%';{const u=B.bo_b||clock<(B.nb||0)?0:Math.min(1,(B.iz||0)/LV.tz);$('bbrk').style.width=u*100+'%';$('bbrk').style.background=u>=1?'#e6fbff':'#3fb8ff'}$('bpost').style.background=B.st=='stagger'?'#fff':B.post>PM*.65?'#ffe03a':'#ffb13d';
}
function teaFace(dt){bq_pose(dt);sc_pose(dt);gbT-=dt;$('guard').style.opacity=gbT>0||stunT>0?.38:1;smug-=dt;shock-=dt;pain-=dt;let f='calm';const h=B.hp/HPMAX,s=B.st;
 if(after)f='ko';else if(fight){if(s=='dead')f='ko';else if(pain>0)f='pain';else if(shock>0)f='shock';else if(s=='stagger')f='dizzy';else if(smug>0)f='smug';else if(s=='intro'||morph()||s=='rush')f='rage';else if(s=='hop')f='smug';else if(s=='cast')f='rage';else if(s=='wind')f=B.kind=='G'?(B.t>.3?'grit':'rage'):B.t>B.len*.4?'evil':'rage';else if(s=='aim')f=shots.some(q=>q.s=='fly')?'rage':'grit';else if(h<.25)f='scared';else if(s=='rec')f=h<.5?'grit':'stern';else f=h<.6?'rage':'stern'}
 else f=TS.s=='warn'?'sus':TS.s=='look'?(caught?'rage':'stern'):TS.s=='stun'?'dizzy':(clock%4<.12?'blink':'calm');
 f=bq_face(f);tea.face(f);const e=tea.aL.rotation.x,g=tea.aR.rotation.x,run=fight&&(s=='move'||s=='runback'||s=='rush'&&B.rs<=0);tea.eL.rotation.x=run?-1.1:e<-1.5?-.35:-.3;tea.eR.rotation.x=run?-1.1:TS.s=='write'&&!fight?-.35:g<-1.5?-.5:-.25;
 if(D.mv&&B.pe&&fight&&!run){tea.eR.rotation.x=B.pe[0];tea.eL.rotation.x=B.pe[1]}
 tea.kL.rotation.x=.06+Math.max(0,tea.lL.rotation.x*-1.1+.1)*(run?1.1:.5);tea.kR.rotation.x=.06+Math.max(0,tea.lR.rotation.x*-1.1+.1)*(run?1.1:.5);
 const c=fight&&(s=='stagger'||s=='dead'||pain>0||h<.35);tea.gl.rotation.z=damp(tea.gl.rotation.z,c?.2:0,10,dt);tea.gl.position.y=damp(tea.gl.position.y,c?-.012:0,10,dt);tea.sh.position.set(TS.x,.013,TS.z);tea.sh.visible=!after&&(s!='dead'||!fight);tea.g.visible=!noTea}
function bossPose(){bo_armPose();const b=tea.body,s=B.st;tea.g.position.set(TS.x,0,TS.z);tea.g.rotation.y=B.ang;b.rotation.set(0,0,0);b.position.y=0;tea.head.rotation.set(.12,0,0);tea.aR.rotation.set(-.25,0,0);tea.aL.rotation.set(-.35,0,0);tea.lL.rotation.x=tea.lR.rotation.x=0;
 if(s=='intro'){tea.aR.rotation.x=-1.5;tea.aL.rotation.x=-2.7+Math.sin(clock*20)*.2;b.rotation.x=.12}
 if(s=='move'){const w=Math.sin(clock*11)*.7;tea.lL.rotation.x=w;tea.lR.rotation.x=-w;tea.aR.rotation.x=shots.some(q=>q.s=='tele')?-2.8:shots.some(q=>q.s=='fly'&&q.d<2.5)?-1.2:-w*.7;tea.aL.rotation.x=w*.7-.4;b.position.y=Math.abs(Math.sin(clock*11))*.05}
 if(s=='aim'){const f=shots.some(q=>q.s=='fly'&&q.d<2.5);tea.aR.rotation.x=f?-1.2:-2.85+Math.sin(clock*30)*.05;b.rotation.y=f?.35:-.35;b.rotation.x=f?.2:-.12}
 if(s=='burst'){const u=B.t>.45;b.rotation.x=u?.6:-.3;b.position.y=u?-.16:0;b.position.x=0;tea.aL.rotation.set(u?-1.2:-1.7,0,u?.8:-1.35);tea.aR.rotation.set(u?-1.2:-1.7,0,u?-.8:1.35);tea.lL.rotation.x=u?-.5:.3;tea.lR.rotation.x=u?.4:-.3;tea.head.rotation.x=u?.35:-.35}
 if(s=='runback'){const w=Math.sin(clock*17)*1.05;b.rotation.x=.3;b.position.y=Math.abs(Math.sin(clock*17))*.07;tea.lL.rotation.x=w;tea.lR.rotation.x=-w;tea.aL.rotation.set(-w,0,.15);tea.aR.rotation.set(w,0,-.15)}
 if(s=='grab'){const u=B.t>.5;tea.aL.rotation.set(u?-2.9:-1.5,0,.1);tea.aR.rotation.set(u?-2.9:-1.5,0,-.1);b.rotation.x=u?-.15:.25}
 if(s=='phase'){const u=1-B.t/B.len;tea.aL.rotation.set(-2.8*Math.min(1,u*2.5),0,.35);tea.aR.rotation.set(-2.8*Math.min(1,u*2.5),0,-.35);b.rotation.x=u<.4?.2:-.16;b.position.x=0}
 if(s=='wind'){const K=B.kind,k=B.t/B.len,up=B.t>(K=='w'?.11:.13),sw=(a,sd)=>{if(K=='w'&&B.alt)a.rotation.set(up?-1.5:-1.35,0,sd*(up?1.15:-.75));else a.rotation.set(up?-2.9:-.75,0,sd*(up?.12:-.12))},side=(a,q)=>a.rotation.set(up?-1.5:-1.4,0,q*(up?-1.4:.85));
  if(B.hand!=1)sw(tea.aL,1);if(B.hand)sw(tea.aR,-1);if(B.hand==1)tea.aL.rotation.set(-.7,0,.3);else if(!B.hand)tea.aR.rotation.set(-.7,0,-.3);
  const yw=B.hand==2?0:B.hand==1?-1:1;b.rotation.y=(up?.45:-.4)*yw;b.rotation.x=up?(K=='G'?-.22-.05*Math.sin(clock*40):-.14):K=='w'?.2:.38;tea.lL.rotation.x=up?.25:-.45;tea.lR.rotation.x=up?-.2:.35;if(K=='G')b.position.y=-.05*(1-k)*(up?1:0);
  if(B.dir){const big=K!='w',q=B.dir;side(q>0?tea.aL:tea.aR,q);(q>0?tea.aR:tea.aL).rotation.set(-.7,0,q*-.3);b.rotation.y=q*(up?-(big?.85:.6):(big?.75:.5));b.rotation.x=up?.04:.16;b.rotation.z=q*(up?-.12:.1);if(B.spin){const u=clamp((1-k)*1.12,0,1);b.rotation.y+=q*PI*2*u*u*(3-2*u)}}
  if(B.both){side(tea.aL,1);side(tea.aR,-1);b.rotation.y=0;b.rotation.x=up?-.1:.25}
  if(B.leap){const u=clamp((1-k-.4)/.6,0,1);b.rotation.y=0;if(u<=0){b.rotation.x=.4;b.position.y=-.12;tea.aL.rotation.x=tea.aR.rotation.x=.7}else if(up){tea.lL.rotation.x=-.9;tea.lR.rotation.x=.5}}}
 if(s=='cast'&&!D.mv){const w=Math.sin(clock*22)*.05,u=B.fired?1:0;tea.aL.rotation.set(-2.7+u*.5+w,0,u?1:.25);tea.aR.rotation.set(-2.7+u*.5-w,0,u?-1:-.25);b.rotation.x=u?.12:-.18;tea.head.rotation.x=-.1;b.position.y=u?-.05:.03}
 if(D.mv)mvPose(s);if(D.robe){const q=1-.6*D.robe;tea.lL.rotation.x*=q;tea.lR.rotation.x*=q}
 if(B.blkT>0){B.blkT-=pdt;tea.aL.rotation.set(-1.75,0,-.45);tea.aR.rotation.set(B.p2?-1.75:-1.2,0,.45);b.rotation.x=-.12}
 if(s=='perch'){tea.aR.rotation.x=-1.9}
 if(s=='hop'){const u=1-B.t/B.len;b.rotation.x=-.28+.3*u;b.position.y=0;tea.lL.rotation.x=-.75*Math.sin(u*PI);tea.lR.rotation.x=.45*Math.sin(u*PI);tea.aL.rotation.set(-1.1,0,.6);tea.aR.rotation.set(-1.1,0,-.6)}
 if(s=='ready'||s=='press'){const w=Math.sin(clock*9)*.22;tea.lL.rotation.x=-.25+w;tea.lR.rotation.x=.2-w;b.rotation.x=.12;b.position.y=-.03+Math.abs(w)*.06;tea.aL.rotation.set(-1.35,0,.25);tea.aR.rotation.set(-.95,0,-.25)}
 if(s=='rush'){if(B.rs>0){b.rotation.x=.42;b.position.y=-.1;tea.lL.rotation.x=-.6;tea.lR.rotation.x=.5;tea.aL.rotation.x=.7;tea.aR.rotation.x=.7}else{const w=Math.sin(clock*19)*1;b.rotation.x=.34;tea.lL.rotation.x=w;tea.lR.rotation.x=-w;tea.aL.rotation.set(.8,0,.2);tea.aR.rotation.set(.8,0,-.2)}}
 if(s=='rec'&&B.pr>0){const u=Math.min(1,B.pr/.35);b.rotation.x=-.34*u;b.position.y=-.03;tea.aL.rotation.set(-2.2,0,-.95*u);tea.aR.rotation.set(-1.9,0,.95*u);tea.lL.rotation.x=.4*u;tea.lR.rotation.x=-.5*u;tea.head.rotation.x=-.2*u}
 else if(s=='rec'){tea.aL.rotation.x=-.7;if(B.p2)tea.aR.rotation.x=-.7;b.rotation.x=.25+Math.sin(clock*8)*.04}
 if(s=='stagger'){b.rotation.x=-.18;b.rotation.z=Math.sin(clock*7)*.15;tea.head.rotation.z=Math.sin(clock*7)*.4;tea.aL.rotation.x=tea.aR.rotation.x=-.6;TS.p=(TS.p||0)-.016;if(TS.p<0){TS.p=.3;pop('★','#ffd34d',[TS.x+rnd(-.4,.4),1.9,TS.z+rnd(-.4,.4)],.09,[0,.6,0],.6)}}
 if(s=='dead'){const a=clamp((2.8-B.t)/.5,0,1);b.rotation.x=-1.5*a*a;b.position.y=.12*a;tea.aL.rotation.x=tea.aR.rotation.x=-2.6}
 for(const n of['aL','aR','lL','lR']){const e=tea[n].rotation,q=B['s'+n]||(B['s'+n]=[e.x,e.z]),k=1-Math.exp(-(s=='wind'?34:18)*pdt);q[0]+=(e.x-q[0])*k;q[1]+=(e.z-q[1])*k;e.x=q[0];e.z=q[1]}
 b.position.x=0;reactPose()}

/* ---------- 動作 ---------- */
function doTake(){held=cur=rl_own();pulse=.45;sfx.splash();showFish();toast('拿出'+cur.n+'！');vp[1]=-.8;if(!free&&!after)startFight()}
function doPut(){held=null;pulse=.45;sfx.splash();showFish()}
function pressPet(){if(mode!='play'||caught||cineT>0||fight||after)return;petHeld=true;intent='pet';if(!seated)fixMine()}
function stopAtk(){wp_stop();atk=null;swing=-1;buf='';seq='';seqT=0;hop=spin=0;drawSeq()}
function drawSeq(){[...$('seq').children].forEach((e,i)=>{const c=seq[i];e.className=c||'';e.textContent=c?wp_sq(c,i):''})}
function pressAtk(k){if(bq_dl(0,k))return;if(mode!='play'||caught||fly||lev||cineT>0||stunT>0||!held)return;if(wp_press(k))return;intent=null;if(atk){if(!atk.fin&&swing>.25)buf=k;return}begin(k)}
function begin(k){if(wp_r())return wp_begin(k);guard=false;guardT=9;if(seq.length>=5||seqT<=0)seq='';const pv=seq.slice(-1),i=seq.length;seq+=k;buf='';swing=0;drawSeq();if(seq.length==5)sfx.fin(FIN[seq.slice(3)].k);else k=='L'?sfx.pl(i):sfx.ph(i);
 if(seq.length==5){const p=PRE[seq.slice(0,2)],q=MID[seq[2]],f=FIN[seq.slice(3)];atk={fin:f.k,dur:f.dur*q.d,hits:f.hits,h:0,m:f.m*(p.m||1)*q.m,post:f.post+(p.post||0)/f.hits.length,heal:(p.heal||0)/f.hits.length,push:(p.push||.35),pose:f.k=='spin'?[[.55,-.02,-.6,-.3,-.9,.3],[-.5,-.08,-.75,-.5,.5,3.1]]:HM[0],heavy:f.k!='flurry'};toast(p.n+'・'+q.n+'・'+f.n,1.3);}
 else atk=k=='L'?{dur:.36,hits:[.42],h:0,m:.8,post:6,push:.08,pose:LM[(i+(pv=='H'?1:0))%4]}:{dur:.64,hits:[.52],h:0,m:1.8,post:17,push:.3,pose:HM[(i+(pv=='H'?1:0))%4],heavy:1}}
// 側閃：依搖桿方向閃（沒推就往右），0.3 秒無敵
function pressDodge(){if(bq_dl(2))return;if(mode=='play')uncue();if(mode!='play'||caught||fly||lev||cineT>0||dash||dashCd>0||seated||!held||stunT>0)return;let x=joy.x+((keys.KeyD||keys.ArrowRight)?1:0)-((keys.KeyA||keys.ArrowLeft)?1:0),y=joy.y+((keys.KeyS||keys.ArrowDown)?1:0)-((keys.KeyW||keys.ArrowUp)?1:0);
 if(Math.hypot(x,y)<.25){x=1;y=0}if(y<0&&Math.abs(x)>.2){y*=.3}const l=Math.hypot(x,y),c=Math.cos(yaw),s=Math.sin(yaw);x/=l;y/=l;dash={t:.34,dx:x*c+y*s,dz:y*c-x*s,ok:0};dashAt=clock;dashCd=.62;stopAtk();guard=false;petHeld=false;sfx.dodge()}
// 在攻擊落下的瞬間閃開：短暫慢動作
let dashAt=-9,evAt=-9;
function evade(){if(clock-dashAt>.42||evAt==dashAt)return;evAt=dashAt;dodged++;zoomT(.5);add(20);toast('閃過！',.6);sfx.evade()}
function pressGuard(){gHold=true;if(bq_dl(1))return;if(mode=='play')uncue(); // 按下的瞬間是完美格擋判定，之後持續按著就是普通防禦
 if(mode=='play'&&fight&&B.st=='intro')B.t=Math.min(B.t,.5); // 看懂了，按格擋就提早開打
 if(mode!='play'||fly||lev||cineT>0||!fight||dash||(stunT>0&&!B.chain)||clock<gUntil)return;if(gbT>0){pop('✕','#ff6a4a',eye(.9),.1,[0,.2,0],.3);return}
 wh=clock-gTry<1.1?wh+1:0;gTry=clock;win=[.18,.07,0][Math.min(wh,2)]*LV.gw;guardT=0;gUntil=clock+win+(LATE()?.08:.24);if(wh>1){spamT=clock+.4;gst=Math.max(4,gst-7);gRest=0;toast('亂按沒用，等兩圈重疊！',.7)}stopAtk();sfx.guard()}
function target(all){let b=9,r=null;for(const k of [tea,...mobs,...kids]){if(k.down>0||(k==tea&&after)||k.st=='up'||(k==tea&&fight&&B.st=='hop')||(k==tea&&(TS.s=='stun'&&!fight||B.st=='dead')))continue;const p=k.g.position,dx=p.x-P.x,dz=p.z-P.z,d=Math.hypot(dx,dz),c=(-dx*Math.sin(yaw)-dz*Math.cos(yaw))/(d||1);if(d>wp_rg()+(all?.5:atk&&atk.fin?.4:0)||(c<.4&&!all))continue;const w=d-c*1.5-(k==tea&&fight?3:k.mob?3.2:0);if(w<b){b=w;r={k,x:p.x,z:p.z}}}return r}
function strike(){if(wp_strike())return;const A=atk;meFx(A);if(A.fin=='spin')blast(1.9,-1,5.5,2.2,5);else if(A.fin=='giant')blast(2.6,.1,7,3.5,7);else if(A.heavy)blast(1.25,.45,4,1.6,4.5);else blast(1,.6,2,.6,1.5);if(A.fin=='giant'){shake=.5;sfx.block();const p=eye(1.8);for(let i=0;i<12;i++)pop('●','#e6d9bd',[p[0],.15,p[2]],.16,[Math.cos(i*.52)*3,rnd(.5,1.6),Math.sin(i*.52)*3],.6)}
 if(A.fin=='spin'){for(const k of kids)if(!(k.down>0)&&Math.hypot(k.g.position.x-P.x,k.g.position.z-P.z)<2.3&&k!=tea)hitOne(k,A)}
 if(ge_hit(A))return;if(!A.nr)bq_smash(A);const t=target(A.fin=='spin');if(wp_r()==4)for(const k of[...mobs])if(!(t&&t.k==k)&&k.st!='up'){const x=k.g.position.x-P.x,z=k.g.position.z-P.z,d=Math.hypot(x,z)||1;if(d<wp_rg()&&(A.fin=='spin'||(-x*Math.sin(yaw)-z*Math.cos(yaw))/d>.2))hitOne(k,A)}if(t)hitOne(t.k,A)}
function hitOne(k,A){if(k==tea&&!A.nr&&teaDodge())return;const x=k.g.position.x,z=k.g.position.z;hits++;combo=comboT>0?combo+1:1;comboT=4;shake=Math.max(shake,A.heavy?.12+.08*held.pow:.015);if(A.heavy)duck(.45,.35);sfx.hit(A.heavy,A.fin);if(A.wp)wp_hitS(A);if(k.mob){hs=Math.max(hs,A.heavy?.09:.045);{const d=A.fin?4:A.heavy?2:1;k.hp-=d;if(MP&&k.id)mpAct({t:'mb',i:k.id,d})}dust({x:k.x,y:1.2,z:k.z},5,'#a8764f');move(k,(k.x-P.x)*.2,(k.z-P.z)*.2);k.st=k.st=='hit'?'go':k.st;k.t=Math.max(k.t,.6);if(k.hp<=0){add(40);mobDie(mobs.indexOf(k))}return}const side=A.fin?(A.fin=='spin'?1:0):seq.length%2?-1:1;if(k==tea&&fight&&!morph()&&(B.st=='rec'||B.st=='stagger'||B.st=='aim'||B.st=='wind'||B.st=='cast'))impact(A,side);else{hs=Math.max(hs,A.heavy?.06:.03);camK.f+=A.heavy?3:1}if(k==tea&&fight&&(B.pr>0||B.st=='stagger'))sfx.counter(A.heavy);
 pop(A.wp?wp_wd(A):A.heavy?'砰！':'啪！',A.heavy?'#ff7a3c':'#ffd34d',[x-(x-P.x)*.3+rnd(-.2,.2),1.45+rnd(-.1,.2),z-(z-P.z)*.3],(A.fin?.5:A.heavy?.42:.32)*clamp(Math.hypot(x-P.x,z-P.z)/4,.32,1),[0,.4,0],.5);for(let i=0;i<(A.heavy?7:3);i++)pop('★','#ffd34d',[x,1.35,z],.07,[rnd(-2,2),rnd(1,3),rnd(-2,2)],.6);
 if(k==tea&&fight&&morph()){sfx.clang();pop('無敵','#ffffff',[x-(x-P.x)*.35,1.7,z-(z-P.z)*.35],.24,[0,.4,0],.5);stopAtk();return}
 if(k==tea&&fight&&sc_is(1)){sc_immune();return}if(k==tea&&fight&&B.arm>0){if(A.heavy){B.arm-=A.nr?0:A.fin?2:1;for(let i=0;i<9;i++)pop('●',['#8a7a68','#b9a88a'][i%2],[TS.x,1.3,TS.z],rnd(.08,.18),[rnd(-3,3),rnd(1,3),rnd(-3,3)],.6);sfx.crush();if(B.arm<=0){B.arm=0;tea.rock.visible=false;B.q=[];go('rec',1.6);B.pr=1.6;shock=1.2;toast('岩石護甲碎了！',1.2)}else toast('護甲裂開了！',.7)}else{sfx.clang();pop('護甲','#d9c3a0',[x-(x-P.x)*.35,1.7,z-(z-P.z)*.35],.26,[0,.4,0],.5)}hurtBoss((7+held.pow*5)*A.m*.15,false);return}
 if(k==tea&&fight&&B.arm<=0&&!morph()){brkAdd(A);if(!A.far&&!A.nr&&canBreak())breakAtk()}if(!(k==tea&&fight&&(B.arm>0||!['rec','stagger','aim','wind','cast'].includes(B.st))))meHitFx(x-(x-P.x)*.35,1.3,z-(z-P.z)*.35,A,k==tea&&B.st=='stagger');
 if(k==tea&&fight){if(B.bo_b)A=bo_sneak(A);const s=B.bo_b?'rec':B.st,open=s=='rec'||s=='stagger'||s=='aim';
  if(!open&&s!='wind'&&s!='cast'){B.blkT=.32;B.blk=(B.blk||0)+1;hurtBoss((7+held.pow*5)*A.m*.12,false);pain=0;B.flash=0;sfx.clang();pop('鏘！','#dfe8ee',[x-(x-P.x)*.35,1.5,z-(z-P.z)*.35],.34,[0,.4,0],.5);stopAtk();stunT=.3;if(B.blk==1)toast('被擋下！等他出現破綻',1);if(B.st!='dead'&&(B.blk%2==0||R()<.35)&&s!='intro'&&s!='phase')MP?mpAct({t:'cn'}):strikeSet(Math.hypot(x-P.x,z-P.z),B.hp/HPMAX);return}
  if((s=='rec'||s=='aim')&&!A.nr&&(B.row||0)+(A.rw&&(A.fl||!A.fin)?A.rw/2:0)>=(B.pr>0?LV.row:3)){clash(Math.hypot(x-P.x,z-P.z));return}if(s=='wind'||s=='cast')A={...A,m:A.m*.3,post:A.post*.15,push:0};}
 if(k==tea&&fight){const c=B.st=='stagger';if(A.heal)php=Math.min(PHP,php+A.heal);hurtBoss((7+held.pow*5+rnd(0,2))*A.m*(c?1.8:1),c||A.crit);if(!c){if(MP)MP.rt=2.6;else B.hitT=2.6;B.row=(B.row||0)+wp_rw(A);addPost(B.st=='wind'||B.st=='cast'?A.post:(A.pf||Math.max(A.post,A.fin?40/A.hits.length:A.heavy?26:19)));if(B.st=='rec'&&B.row<=(B.pr>0?5:2)){if(MP)MP.hq.e=A.ex||(A.heavy?.62:.5);else B.t=Math.max(B.t,A.ex||(A.heavy?.62:.5))}if(B.row>1&&B.post<PM)toast('連續命中 '+Math.round(B.row),.6)}spark([x-(x-P.x)*.4,1.35,z-(z-P.z)*.4],c?'#ffd83a':'#ffffff',A.heavy?.7:.42,.18);if(A.heavy)slash([x-(x-P.x)*.45,1.35,z-(z-P.z)*.45],'#ffffff',.95,R()*6,.2);const d=Math.hypot(x-P.x,z-P.z)||1,f=A.push*(.6+held.pow*.4);if(MP)MP.hq.k=Math.max(MP.hq.k||0,f*(A.heavy?7.5:6.5));else B.kv=Math.max(B.kv||0,f*(A.heavy?7.5:6.5));if(full()&&B.st!='dead')stagger();return}
 const pt=(k==tea?100:20)*Math.min(combo,5);add(pt);pop('+'+pt,'#ffffff',[x,1.8,z],.22,[0,.9,0],1);const kd=Math.atan2(x-P.x,z-P.z),kp=held.pow*(A.heavy?1.5:.8);scare(x,z,5.5,6);
 if(k==tea)setT('stun',2.6);else{k.panic=7;fell(k,kd,kp);if(combo>1&&!A.fin)toast(combo+' 連擊！')}}
const needFish=()=>!free&&!after&&!fight&&!held&&!caught;
function bust(){caught=.5;petHeld=false;intent=null;shot.t=0;shot.done=0;shot.from=[TS.x,1.9,TS.z];toast('被抓到了！開打！',1.4)}

/* ---------- 輸入 ---------- */
const stick=$('stick');let sid=null;
/* 手機偶爾會漏送「放開」，舊手指的紀錄清不掉就會卡住。這裡用 e.touches（真的還在螢幕上的手指）核對，不在了就 tLost(指標編號)；
   位子被佔住時用 again(e,f) 先記著，核對後發現舊手指早就不在，就把這次按下補做一次。按著不動、兩指同時按都還在 e.touches 裡，不會被誤放 */
const again=(()=>{const own=new Map();let fresh=[],retry=[];const gone=p=>{if(own.delete(p))tLost(p)},away=e=>[...own].filter(([,t])=>t===null?!e.touches.length:![...e.touches].some(q=>q.identifier===t)).map(q=>q[0]);
 addEventListener('pointerdown',e=>{if(!e.isTrusted)return;tLost(e.pointerId);if(e.pointerType!='mouse'){own.set(e.pointerId,null);fresh.push(e)}},true);
 addEventListener('touchstart',e=>{away(e).forEach(gone);for(const t of e.changedTouches){for(const[p,i]of[...own])if(i===t.identifier)gone(p);let k=-1,m=40;fresh.forEach((q,i)=>{const d=Math.hypot(q.clientX-t.clientX,q.clientY-t.clientY);if(d<m){m=d;k=i}});if(k>=0)own.set(fresh.splice(k,1)[0].pointerId,t.identifier)}const l=retry;retry=[];for(const f of l)f();retry=[];if(e.touches.length===e.changedTouches.length)fresh=[]},{capture:true,passive:true});
 for(const n of['touchend','touchcancel'])addEventListener(n,e=>{const l=away(e);if(l.length)setTimeout(()=>l.forEach(gone),60)},{capture:true,passive:true}); // 等一下再放：讓正常的 pointerup 先處理
 return(e,f)=>{if(e.isTrusted&&e.pointerType!='mouse')retry.push(f)}})();
const HB=[]; // 按住型按鍵：各自記住是哪幾根手指按著，只有自己的手指都離開才放開
function tLost(p){if(p===sid)stOff();if(p===did)did=null;for(const h of HB)if(h.p.delete(p)&&!h.p.size)h.off()}
function tchOff(){stOff();did=null;for(const h of HB)if(h.p.size){h.p.clear();h.off()}}
const allOff=()=>{tchOff();wp_hold(0);bq_in.length=0;for(const k in keys)keys[k]=0;petHeld=guard=gHold=false};
function sm(e){const r=stick.getBoundingClientRect(),R_=r.width*.35;let x=(e.clientX-r.left-r.width/2)/R_,y=(e.clientY-r.top-r.height/2)/R_;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy.x=x;joy.y=y;$('knob').style.transform=`translate(${x*r.width*.32}px,${y*r.width*.32}px)`}
// 手機、iPad 橫拿：左半邊按哪裡搖桿就出現在哪裡，放開回到左下角
const LAND=matchMedia('(orientation:landscape) and (pointer:coarse)'),stHome=()=>{stick.style.left=stick.style.top=stick.style.bottom='';stick.classList.remove('on')};
function stFloat(e){if(!LAND.matches||e.pointerType=='mouse'||mode!='play'||e.clientX>innerWidth*.42)return false;if(sid!==null){again(e,()=>stFloat(e));return true}const h=$('hud').getBoundingClientRect(),q=stick.offsetWidth/2;stick.style.left=clamp(e.clientX-h.left,q+4,h.width)-q+'px';stick.style.top=clamp(e.clientY-h.top,q+4,h.height-q-4)-q+'px';stick.style.bottom='auto';stick.classList.add('on');sid=e.pointerId;try{stick.setPointerCapture(sid)}catch(_){}sm(e);return true}
// 放開：手指滑出螢幕、被系統手勢打斷時，搖桿自己可能收不到事件，所以改在整個視窗聽；所有手指都離開或切到別的畫面時也一定歸零
const stOff=()=>{sid=null;joy.x=joy.y=0;$('knob').style.transform='';stHome()},su=e=>{if(e.pointerId===sid)stOff()};
addEventListener('resize',()=>{if(sid===null)stHome()});
const stDown=e=>{if(stFloat(e))return;if(sid!==null){again(e,()=>stDown(e));return}sid=e.pointerId;try{stick.setPointerCapture(sid)}catch(_){}sm(e)};stick.addEventListener('pointerdown',stDown);
addEventListener('pointermove',e=>{if(e.pointerId!==sid)return;if(e.pointerType=='mouse'&&!e.buttons)stOff();else sm(e)},true);for(const v of['pointerup','pointercancel'])addEventListener(v,su,true);stick.addEventListener('lostpointercapture',su);
for(const v of['blur','pagehide'])addEventListener(v,()=>allOff());document.addEventListener('visibilitychange',()=>{if(document.hidden)allOff()});
// 從螢幕邊緣開始拖時，不要被瀏覽器的「上一頁」手勢搶走
for(const q of[stick,canvas])q.addEventListener('touchstart',e=>{if(mode=='play'&&e.cancelable)e.preventDefault()},{passive:false});
// 轉頭：畫面空白處或按鈕上拖曳都可以
let did=null,lx=0,ly=0;const look=(dx,dy)=>{if(fight&&lock&&B.st!='dead')return;yaw-=dx;pitch=clamp(pitch-dy,-1.1,.9);lookT=.7};
const lookStart=e=>{if(did===null){did=e.pointerId;lx=e.clientX;ly=e.clientY}else again(e,()=>lookStart(e))};
function hold(id,dn,up){const b=$(id),h={p:new Set(),off(){b.classList.remove('dn');up&&up()}};HB.push(h);b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){}b.classList.add('dn');h.p.add(e.pointerId);lookStart(e);dn()});const q=e=>{if(h.p.delete(e.pointerId)&&!h.p.size)h.off()};for(const v of['pointerup','pointercancel'])addEventListener(v,q);b.addEventListener('lostpointercapture',q)}
hold('pet',pressPet,()=>petHeld=false);hold('hit',()=>pressAtk('L'));hold('heavy',()=>{wp_hold(1,'b');pressAtk('H')},()=>wp_hold(0,'b'));hold('dodge',pressDodge);hold('guard',pressGuard,()=>gHold=guard=false);
const togLock=()=>{lock=!lock;$('lock').classList.toggle('on',lock)};$('lock').addEventListener('click',togLock);
canvas.addEventListener('pointerdown',e=>{if(stFloat(e))return;if(e.pointerType=='mouse'&&mode=='play'){if(document.pointerLockElement){if(tipOff())return;if(e.button==0)pressAtk('L');if(e.button==2)pressGuard();return}try{const r=canvas.requestPointerLock&&canvas.requestPointerLock();r&&r.catch&&r.catch(()=>{})}catch(_){}}if(mode=='play'&&Math.hypot(e.clientX-innerWidth/2,e.clientY-innerHeight/2)<170)uncue();lookStart(e)});
addEventListener('pointermove',e=>{if(document.pointerLockElement){look(e.movementX*.0025,e.movementY*.0025);return}if(e.pointerId===did){look((e.clientX-lx)*.0062,(e.clientY-ly)*.005);lx=e.clientX;ly=e.clientY}});
for(const v of['pointerup','pointercancel','lostpointercapture'])addEventListener(v,e=>{if(e.pointerId===did)did=null;if(document.pointerLockElement&&e.button==2)gHold=guard=false});
addEventListener('keydown',e=>{if(mode!='play'||e.ctrlKey||e.metaKey)return;const c=e.code;if(MP&&(c=='KeyP'||c=='Escape')){if(!e.repeat&&c=='KeyP'){allOff();LB.ask()}return}if(c=='KeyP'||c=='Escape'){if(!e.repeat)paused==1?unpause():pause();return}if(paused)return;if(/^Arrow|Space/.test(c))e.preventDefault();if(e.repeat)return;keys[c]=1;if(c=='Enter')tipOff();if(c=='KeyJ')pressPet();if(c=='KeyK'){pressGuard()}if(c=='Space')pressAtk('L');if(c=='KeyE'||c=='KeyL'){wp_hold(1,c);pressAtk('H')};if(c=='KeyQ')togLock();if(/^Shift/.test(c))pressDodge()});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code=='KeyE'||e.code=='KeyL')wp_hold(0,e.code);if(e.code=='KeyJ')petHeld=false;if(e.code=='KeyK')gHold=guard=false});
for(const v of['contextmenu','gesturestart','dblclick'])document.addEventListener(v,e=>e.preventDefault());
$('play').onclick=()=>{if(!SV)start(false)};
// 重新開始：打倒隱藏老師後才會出現，按了還要再確認一次
const rsAsk=()=>{$('rsp').hidden=false;$('rs_x').focus({preventScroll:true})};$('restart').onclick=$('rs_m').onclick=rsAsk;$('rs_x').onclick=()=>{$('rsp').hidden=true};$('rs_ok').onclick=()=>{$('rsp').hidden=true;SV=null;putSave();start(false)};
const hpUi=()=>{$('pr_hp').setAttribute('aria-checked',pracHp);$('pr_hs').textContent=pracHp?'開：會扣血，體力歸零就輸':'關：體力無限，不會輸'};$('pr_hp').onclick=()=>{pracHp=!pracHp;try{localStorage.setItem('moyu-prac-hp',pracHp?1:0)}catch(e){}hpUi()};
$('cont').onclick=resume;$('free').onclick=()=>{$('prp').hidden=false;hpUi();$('pr_l').innerHTML=BOSS.slice(0,9).map((b,i)=>`<button data-i="${i}">${bkFace(b.look,true)}<b>${b.t}</b><small>${b.room}</small></button>`).join('');$('pr_x').focus({preventScroll:true})};$('pr_x').onclick=()=>{$('prp').hidden=true;$('free').focus()};$('pr_l').onclick=e=>{const b=e.target.closest('button');if(b){$('prp').hidden=true;start(false,+b.dataset.i,0,pracHp?2:1)}};$('again').onclick=()=>prac?start(false,stage,0,prac):resume();
$('home').onclick=()=>goHome();
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'靜音':'有聲';if(master)master.gain.value=muted?0:.5;for(const e of MUS.el)if(e)e.muted=muted};

/* ---------- 同學：坐著上課 / 驚慌逃跑 / 跌倒 / 回座位 ---------- */
const doorZ=DOORS.map(d=>(d[0]+d[1])/2);
function pickWay(k){const inR=k.x<RX;for(let q=0;q<9;q++){let w;if(inR)w=R()<.3?{x:C0+1.6,z:doorZ[R()<.5?0:1],door:1}:{x:rnd(-RX+.8,RX-.8),z:rnd(ZF+1,ZB-1.2)};else w=R()<.2?{x:RX-1.4,z:doorZ[R()<.5?0:1],door:1}:{x:rnd(C0+.5,C1-.8),z:clamp(k.z+rnd(-9,9),E0+1,E1-1)};if(w.door&&Math.abs(k.z-w.z)>.55)w={x:inR?RX-.7:C0+.8,z:w.z};
  const a=Math.hypot(w.x-TS.x,w.z-TS.z),b=Math.hypot(w.x-P.x,w.z-P.z);if((Math.min(a,b)>4.6||q>6)&&sees(k,w)){k.wp=w;k.tw=rnd(1.2,3);return}}k.wp=null;k.tw=.3}
function kidsUpdate(dt){screamT-=dt;const S=Math.sin;
 for(let n=0;n<kids.length;n++){const k=kids[n],b=k.body,dT=Math.hypot(k.x-TS.x,k.z-TS.z),dP=Math.hypot(k.x-P.x,k.z-P.z),near=Math.min(dT,dP);k.panic=Math.max(0,k.panic-dt);k.blink=(k.blink||rnd(1,4))-dt;if(k.blink<-.12)k.blink=rnd(1.5,5);
  if(k.down>0){ // 跌倒：往受力方向倒下，不打轉
   k.down-=dt;const t=2.6-k.down,a=t<.3?t/.3:k.down<.5?Math.max(0,k.down)/.5:1;if(t<.3){const v=2.6*(k.pw||1);move(k,S(k.dir)*v*dt,Math.cos(k.dir)*v*dt,.2)}if(k.sat)sit(k,false);
   k.g.position.set(k.x,(t<.3?S(t/.3*PI)*.28*(k.pw||1):0)+a*.1,k.z);k.r=k.dir;k.g.rotation.set(0,k.r,0);b.rotation.set(1.42*a,0,0);k.aL.rotation.set(-2.5+S(clock*10+n)*.2,0,.25);k.aR.rotation.set(-2.5-S(clock*10+n)*.2,0,-.25);k.eL.rotation.x=k.eR.rotation.x=-.5;k.lL.rotation.x=.15+S(clock*9+n)*.2;k.lR.rotation.x=.15-S(clock*9+n)*.2;k.head.rotation.set(-.5,0,0);k.face(t<.6?'scream':'dizzy');k.sh.visible=false;
   if(k.down<=0){b.rotation.set(0,0,0);k.st=fight||k.panic>0?'run':k.gone||Math.hypot(k.x-k.home[0],k.z-k.home[1])>.4?'back':'sit';k.tw=0;if(k.st=='sit'){k.x=k.home[0];k.z=k.home[1];k.r=PI;sit(k,true)}}continue}
  if(k.st!='run'&&(fight||k.panic>0)&&mode=='play'){k.wait-=dt*(near<6||k.panic>0?1:.35);if(k.wait<0){k.st='run';k.tw=0;sit(k,false);pop('！','#ffd34d',[k.x,1.85,k.z],.3,[0,.3,0],.5)}}
  if(k.st=='run'&&!fight&&k.panic<=0){k.st='back';k.tw=8}
  k.sh.visible=true;let v=0;
  if(k.st=='run'||k.st=='back'){let ax=0,az=0,sp=k.st=='run'?(near<4?3:2.4):1.8;
   if(k.st=='run'){k.tw-=dt;if(k.tw<=0||!k.wp||Math.hypot(k.wp.x-k.x,k.wp.z-k.z)<.45){const w=k.wp;if(w&&!w.door&&(Math.abs(k.x-(RX-.7))<.6||Math.abs(k.x-(C0+.8))<.6)&&doorZ.some(z=>Math.abs(z-k.z)<.6)&&R()<.7){k.wp={x:k.x<RX?C0+1.7:RX-1.6,z:k.z,door:1};k.tw=2}else pickWay(k)}
    if(k.wp){ax=k.wp.x-k.x;az=k.wp.z-k.z;const l=Math.hypot(ax,az)||1;ax/=l;az/=l}
    for(const[o,d,q]of[[TS,dT,fight?1.5:0],[P,dP,.9]])if(d<3.6&&d>.01){ax+=(k.x-o.x)/d*q*(3.6-d);az+=(k.z-o.z)/d*q*(3.6-d)}
    for(const o of kids)if(o!=k&&!(o.down>0)){const x=k.x-o.x,z=k.z-o.z,d=x*x+z*z;if(d<.4&&d>1e-4){ax+=x*1.6;az+=z*1.6}}
    if(R()<dt*.035&&fight)fell(k,k.r,.7);if(screamT<0&&near<6){screamT=rnd(.5,1.3);const f=rnd(700,1050);tone(f,f*1.35,.28,.05,'sawtooth');if(R()<.6)pop(['啊！','救命！','快跑！'][R()*3|0],'#ffffff',[k.x,1.8,k.z],.2,[0,.5,0],.8)}}
   else{if(k.gone){sp=0;if(k.x!=k.home[0]&&Math.hypot(k.home[0]-k.x,k.home[1]+.5-k.z)>.3){sp=2.2;ax=k.home[0]-k.x;az=k.home[1]+.5-k.z}}else{ax=k.home[0]-k.x;az=k.home[1]-k.z;k.tw-=dt;if(Math.hypot(ax,az)<.12||k.tw<0){k.st='sit';k.x=k.home[0];k.z=k.home[1];k.r=PI;sit(k,true);sp=0}}}
   const l=Math.hypot(ax,az);if(sp&&l>.01){ax/=l;az/=l;const ox=k.x,oz=k.z;if(k.st=='run')move(k,ax*sp*dt,az*sp*dt,.2);else{k.x+=ax*sp*dt;k.z+=az*sp*dt}if(k.st=='run'&&near<14)bump(k,.2,ax*sp,az*sp,'kid');v=dt>0?Math.min(1.2,Math.hypot(k.x-ox,k.z-oz)/dt/3.4):0;k.vs=damp(k.vs||0,v,10,dt);k.r=turn(k.r,Math.atan2(ax,az),9*dt)}else k.vs=damp(k.vs||0,0,10,dt)}
  k.g.position.set(k.x,0,k.z);k.g.rotation.set(0,k.r,0);
  if(k.st=='sit'){b.rotation.set(.05+S(clock*1.3+k.ph)*.012,0,0);const w=S(clock*.5+k.ph)>0;k.aL.rotation.set(-.85,0,.12);k.eL.rotation.x=-.75;k.aR.rotation.set(-.8,0,-.12);k.eR.rotation.x=-.85+S(clock*9+k.ph)*.05*w;k.head.rotation.set((w?.3:.02)+S(clock*.9+k.ph)*.05,S(clock*.37+k.ph*2)*.22,0);const g=fight||k.panic>0?'worry':near<2.2&&mode=='play'&&!seated?'worry':'calm';k.face(k.blink<0&&g=='calm'?'blink':g)}
  else if(k.st=='run'){const p=clock*13+k.ph,q=k.vs||0;k.lL.rotation.x=S(p)*.95*q;k.lR.rotation.x=-S(p)*.95*q;k.kL.rotation.x=.25+Math.max(0,-Math.cos(p))*1.25*q;k.kR.rotation.x=.25+Math.max(0,Math.cos(p))*1.25*q;b.position.y=Math.abs(S(p))*.05*q;b.rotation.set(.16*q,S(p)*.08,0);const up=n%3;
   if(up==0){k.aL.rotation.set(-2.75+S(p)*.25,0,.3);k.aR.rotation.set(-2.75-S(p)*.25,0,-.3);k.eL.rotation.x=k.eR.rotation.x=-.45}else if(up==1){k.aL.rotation.set(-2.1,0,-.35);k.aR.rotation.set(-2.1,0,.35);k.eL.rotation.x=k.eR.rotation.x=-2}else{k.aL.rotation.set(-S(p)*1.1,0,.12);k.aR.rotation.set(S(p)*1.1,0,-.12);k.eL.rotation.x=k.eR.rotation.x=-1.45}
   k.head.rotation.set(-.12,S(clock*3+k.ph)*.35,0);k.face(near<3.4||n%2?'panic':'scream')}
  else{const p=clock*8+k.ph,q=k.vs||0;k.lL.rotation.x=S(p)*.55*q;k.lR.rotation.x=-S(p)*.55*q;k.kL.rotation.x=k.kR.rotation.x=.1+.3*q;b.rotation.set(0,0,0);b.position.y=0;k.aL.rotation.set(-S(p)*.5*q,0,.1);k.aR.rotation.set(S(p)*.5*q,0,-.1);k.eL.rotation.x=k.eR.rotation.x=-.3;k.head.rotation.set(0,0,0);k.face('worry')}
  k.sh.position.set(k.x,.013,k.z);if(k.g.visible)settle(k,dt,k.st!='sit'&&(k.vs||0)<.12&&!(k.down>0),k.down>0)}}

/* ================================================================
   九位各科老師＋隱藏導師：造型、武器、普攻動畫
   姿勢寫法：R/L=右左手臂 xyz、B=身體 xyz、H=頭 xyz、W/V=右左手武器角度、E=手肘(右,左)、G=腿(左,右)、y=身體高度
   ================================================================ */
const PDEF={R:[-.5,0,.1],L:[-.5,0,-.1],B:[0,0,0],H:[.1,0,0],W:[1.9,0,0],V:[1.9,0,0],E:[-.3,-.3],G:[-.2,.2],y:[0]};
const ps=s=>{const o={};for(const t of s.trim().split(/\s+/))o[t[0]]=t.slice(1).split(',').map(Number);return o};
// 普攻：c=蓄力 s=打出 f=收招 K=種類(w 輕 W 重 G 紅光) d=蓄力秒數 r=距離 a=角度 lu=前衝速度 dir=從哪側 fly=打飛
const mvs=(o)=>{for(const k in o){const m=o[k];m.id=k;m.c=ps(m.c);m.s=ps(m.s);m.f=ps(m.f||'');m.K=m.K||'w';m.r=m.r||2.4}return o};
const dr=(par,fn,mat=CLOTH)=>{const m=new Mix();fn(m);return m.to(par,mat)};
const wepG=(par,rot,tp,fn)=>{const g=new T.Group();g.position.set(0,-.31,.01);g.rotation.set(...rot);fn(g);g.tp=tp;const s=new T.Sprite(glowM);s.name='glow';s.position.set(...tp[1]);s.visible=false;g.add(s);par.add(g);return g};
const cyl=(r0,r1,h,n=12)=>new T.CylinderGeometry(r0,r1,h,n);
const GLOW=(c,i=1.2)=>Std({color:c,emissive:c,emissiveIntensity:i,roughness:.4});
const METAL=c=>Std({color:c,metalness:.85,roughness:.28,envMapIntensity:1.3});
const wordT={};function wordTex(s,bg='#fffdf2',fg='#1b2c52',f=92){const k=s+bg+fg;return wordT[k]||(wordT[k]=tex(Math.max(128,s.length*(/[\u4e00-\u9fff]/.test(s)?100:56)+44),128,(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.lineWidth=6;x.strokeRect(5,5,w-10,h-10);x.fillStyle=fg;x.font=f+'px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText(s,w/2,h/2+5)}))}
const wordMesh=(s,h=.3,bg,fg)=>{const t=wordTex(s,bg,fg),w=h*t.image.width/128,sd=M(fg||'#1b2c52'),fr=new T.MeshStandardMaterial({map:t,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:.35});return new T.Mesh(new T.BoxGeometry(w,h,.05),[sd,sd,sd,sd,fr,fr])};
// 長外套、裙襬
const skirt=(k,c,y0,y1,r0=.15,r1=.2,rim)=>dr(k.body,m=>m.add(loft([[y0,r1,r1*.86,0,.01,c],[(y0+y1)/2,(r0+r1)/2,(r0+r1)/2*.84,0,.01,c],[y1,r0,r0*.86,0,.01,c]],22,.05)).add(loft([[y0-.012,r1*1.02,r1*.88,0,.01,rim||c],[y0+.02,r1*1.015,r1*.875,0,.01,rim||c]],22,.05)));
const lapel=(k,c,inn)=>dr(k.body,m=>{m.add(rbox(.085,.3,.02,.006),inn,[0,1.02,.112],[-.05,0,0]);for(const s of[-1,1])m.add(rbox(.05,.3,.018,.006),c,[s*.056,1.02,.12],[-.05,0,s*.16])});

const BOSS=[
{ id:'chi',n:'國文',t:'國文老師',sub:'詩仙上身',room:'國文教室',hp:1020,dm:.8,sp:1.12,ms:3.1,br:.94,col:'#e9f4ff',
 look:{skin:'#e8bd94',hair:'#1c1a1c',brow:'#1c1a1c',shirt:'#e9ecee',pants:'#cfd6da',shoe:'#22262b',long:1,hs:1,style:6,tie:0,belly:0,glasses:false,beard:1,eye:'#2b1a10',eye2:'#5a3820'},
 dress(k){skirt(k,'#e9ecee',.13,.86,.145,.235,'#31506e');dr(k.body,m=>{for(const s of[-1,1])m.add(rbox(.04,.34,.02,.006),'#31506e',[s*.036,1.02,.112],[-.06,0,s*-.22]);m.add(loft([[.8,.15,.128,0,.015,'#31506e'],[.86,.152,.128,0,.015,'#31506e']],22))});for(const e of[k.eL,k.eR])dr(e,m=>m.add(loft([[.02,.06,.06,0,0,'#e9ecee'],[-.14,.085,.095,0,-.01,'#e9ecee'],[-.2,.1,.115,0,-.015,'#dfe5e8'],[-.205,.102,.117,0,-.015,'#31506e']],16)));dr(k.head,m=>{m.add(new T.SphereGeometry(.05,14,10),'#1c1a1c',[0,.262,-.02]);m.add(cyl(.006,.006,.17,8),'#c9a34e',[0,.262,-.02],[0,0,PI/2])})},
 wR:k=>wepG(k.eR,[1.9,0,0],[[0,.35,0],[0,1.12,0]],g=>{dr(g,m=>{m.add(cyl(.018,.022,1,14),'#6b2f1e',[0,.32,0]);m.add(cyl(.026,.024,.07,14),'#d9b45a',[0,.83,0]);m.add(loft([[.86,.03,.03,0,0,'#e9e2d2'],[.94,.052,.052,0,0,'#40404a'],[1.04,.036,.036,0,0,'#121218'],[1.17,.003,.003,0,0,'#08080c']],16));m.add(new T.TorusGeometry(.022,.006,6,14),'#c23b2e',[0,-.2,0])},PAINT)}),
 wL:k=>wepG(k.eL,[1.5,0,0],[[-.2,.3,0],[.2,.3,0]],g=>{const f=tex(512,256,(x,w,h)=>{x.fillStyle='#fbf6e8';x.fillRect(0,0,w,h);x.strokeStyle='#8a97a5';x.lineWidth=3;for(let i=0;i<=16;i++){x.beginPath();x.moveTo(i*w/16,0);x.lineTo(i*w/16,h);x.stroke()}x.fillStyle='#2b3440';x.font='88px '+FNT;x.textAlign='center';x.fillText('風　雅',w/2,150)}),a=new T.RingGeometry(.12,.5,32,1,PI*.14,PI*.72),m=new T.Mesh(a,Std({map:f,side:T.DoubleSide,roughness:.8}));const U=a.attributes.uv,Q=a.attributes.position;for(let i=0;i<U.count;i++){const an=Math.atan2(Q.getY(i),Q.getX(i)),r=Math.hypot(Q.getX(i),Q.getY(i));U.setXY(i,1-(an-PI*.14)/(PI*.72),(r-.12)/.38)}m.castShadow=true;g.add(m);dr(g,q=>{for(let i=0;i<=8;i++){const an=PI*(.14+.72*i/8);q.add(rbox(.012,.44,.008,.002),'#6b2f1e',[Math.cos(an)*.24,Math.sin(an)*.24,-.006],[0,0,an-PI/2])}},PAINT)}),
 robe:1,idle:'R-.95,.1,-.1 L-.7,0,-.1 W1.75,0,.2 V.65,0,.15 B.06,.35,0 E-.5,-.35 G-.25,.25',
 mv:{ // 劍盾：毛筆劍斬、扇面盾擊
  a:{d:.44,r:2.5,h:1,c:'R-1.9,0,1.1 W2,0,-.3 L-1.2,0,.4 B-.05,.75,0 G.2,-.25',s:'R-1.45,0,-.9 W2.6,0,.4 L-.6,0,-.4 B.16,-.6,0 G-.45,.35',f:'R-1.2,0,-1.1 B.14,-.7,0'},
  b:{d:.4,r:2.5,h:1,c:'R-1.5,0,-1.1 W2.3,0,.7 L-1,0,.2 B0,-.7,0 G-.2,.2',s:'R-1.5,0,1.0 W2.6,0,-.3 L-.8,0,-.5 B.1,.65,0 G-.4,.3',f:'R-1.1,0,1.2 B.05,.7,0'},
  f:{d:.46,r:2.2,h:0,snd:'fan',c:'L-1.6,0,-1.2 V1.2,0,-.4 R-.6,0,.3 B0,-.7,0 y-.05 G.3,-.2',s:'L-1.6,0,.5 V1.55,0,.1 R-.4,0,.6 B.22,.5,0 G-.55,.4',f:'L-1.5,0,.7 B.2,.55,0'},
  t:{d:.52,K:'W',r:3,a:.7,h:1,lu:10,fx:'thrust',c:'R-1.1,0,.4 W3,0,0 L-1.55,0,.2 E-1.5,-.3 B.05,.8,0 y-.08 G-.5,.5',s:'R-1.55,0,-.1 W3.12,0,0 L-.4,0,-.5 E0,-.3 B.3,-.5,0 y-.1 G-.8,.7',f:'R-1.5,0,-.1 W3.1,0,0 B.25,-.4,0'},
  H:{d:.72,K:'W',r:2.7,h:1,fly:1,lu:7,fx:'slam',c:'R-3,0,.1 W1.5,0,0 L-2.6,0,-.3 B-.28,.1,0 y.02 G.35,-.3',s:'R-.8,0,-.1 W2.5,0,0 L-.5,0,-.4 B.5,-.1,0 y-.14 G-.6,.5',f:'R-.7,0,-.1 W2.5,0,0 B.5,0,0 y-.14'},
  g:{d:1.05,K:'G',r:3,h:1,fly:1,spin:1,c:'R-1.6,0,1.3 W2.4,0,0 L-1.4,0,-1.2 B.1,.9,0 y-.12',s:'R-1.5,0,-.6 W2.8,0,0 L-1.5,0,.4 B.2,-.7,0 y-.06',f:'R-1.4,0,-.9 B.2,-.8,0'}},
 c1:['f a b','a b t','f . H','b a f','t . a b','a a H','f b t'],c2:['f a b t','a b a H','t f g','b a . t H','f f a b t','a b *fall','f . . g'],
 f1:['*ink','> t','*ink > a b','*smoke > f a','*fall'],f2:['*wave > f a b','*fall','*smoke *ink','> t f H','*ink *ink > g'],p2t:'詩興大發，拿筆來！',
 lines:{s:['*fall','*smoke','*wave']} },

{ id:'eng',n:'英文',t:'英文老師',sub:'Miss 刀鋒',room:'英文教室',hp:1100,dm:.78,sp:.98,ms:3.7,br:1.04,col:'#ffd7ea',
 look:{skin:'#f3cdaa',hair:'#7a3b22',brow:'#5a2c1a',shirt:'#d8456e',pants:'#2a2430',shoe:'#c22348',long:1,hs:1,style:1,girl:1,young:1,tie:0,belly:0,glasses:true,eye:'#4a6b4a',eye2:'#7fae7a'},
 dress(k){skirt(k,'#2a2430',.44,.84,.14,.165);lapel(k,'#b5325a','#fff6ee');dr(k.body,m=>{m.add(new T.TorusGeometry(.06,.022,8,20),'#ffd34d',[0,1.185,.01],[PI/2+.2,0,0]);m.add(rbox(.05,.17,.02,.01),'#ffd34d',[.04,1.09,.135],[-.1,0,.2])})},
 wR:k=>wepG(k.eR,[1.9,0,0],[[0,.4,0],[0,1.75,0]],g=>{const t=wordTex('NEVER STOP LEARNING ENGLISH !','#fff8e8','#b3123f',84),b=new T.Mesh(new T.BoxGeometry(1.62,.15,.022),[0,0,0,0,1,1].map(i=>i?new T.MeshStandardMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.3,metalness:.3,roughness:.3}):METAL('#f3d9e2')));b.rotation.z=PI/2;b.position.y=1;b.castShadow=true;g.add(b);dr(g,m=>{m.add(new T.ConeGeometry(.106,.2,4),'#fff8e8',[0,1.9,0],[0,PI/4,0],[1,1,.15]);m.add(rbox(.2,.035,.06,.01),'#d9b45a',[0,.17,0]);m.add(cyl(.019,.019,.36,10),'#3a1420',[0,-.02,0]);m.add(new T.SphereGeometry(.028,10,8),'#d9b45a',[0,-.21,0])},PAINT)}),
 idle:'R-1.15,0,-.35 L-1.2,0,.45 W1.35,0,.1 B.08,.25,0 E-.6,-.7 G-.35,.3',
 mv:{ // 長刀：居合、袈裟、突刺
  a:{d:.36,r:2.9,h:1,c:'R-2.5,0,.7 L-2.2,0,.7 W1.7,0,-.3 B-.1,.6,0 G.2,-.3',s:'R-1,0,-.7 L-1,0,-.1 W2.6,0,.3 B.25,-.55,0 G-.5,.4',f:'R-.7,0,-.9 L-.8,0,0 W2.7,0,.4 B.25,-.7,0'},
  b:{d:.34,r:2.9,h:1,c:'R-.6,0,-.9 L-.7,0,.1 W2.8,0,.6 B.15,-.7,0',s:'R-2.1,0,.5 L-1.9,0,.8 W2.1,0,-.3 B-.12,.6,0 G-.4,.3',f:'R-2.4,0,.7 L-2.1,0,.9 B-.15,.7,0'},
  l:{d:.42,r:3,h:1,dir:1,c:'R-1.5,0,-1.2 L-1.5,0,-.1 W2.6,0,.8 B.05,-.95,0 y-.05',s:'R-1.5,0,.9 L-1.4,0,1 W2.7,0,-.2 B.1,.75,0 G-.5,.4',f:'R-1.4,0,1.2 B.08,.9,0'},
  r:{d:.42,r:3,h:1,dir:-1,c:'R-1.5,0,1.3 L-1.5,0,.9 W2.4,0,-.6 B.05,.95,0 y-.05',s:'R-1.5,0,-.8 L-1.4,0,-.1 W2.7,0,.3 B.1,-.75,0 G-.5,.4',f:'R-1.4,0,-1.1 B.08,-.9,0'},
  i:{d:.7,K:'W',r:3.4,a:.8,h:1,lu:13,lt:.18,fly:1,c:'R-.75,0,-1 L-.8,0,-.4 W3.6,0,1 E-1.1,-1 B.42,-.8,0 y-.18 G-.9,.6',s:'R-1.5,0,1.1 L-.4,0,-.8 W2.7,0,-.3 B.15,.8,0 y-.1 G-.7,.6',f:'R-1.3,0,1.4 B.1,.95,0 y-.08'},
  d:{d:.82,r:2.9,h:1,fake:1,c:'R-2.7,0,.6 L-2.4,0,.6 W1.5,0,-.2 B-.2,.5,0 G.3,-.3',s:'R-.9,0,-.5 L-.9,0,0 W2.6,0,.2 B.32,-.4,0 G-.5,.4',f:'R-.7,0,-.7 B.3,-.5,0'},
  g:{d:1,K:'G',r:3.3,h:1,fly:1,fx:'slam',c:'R-3,0,.2 L-2.8,0,.3 W1.1,0,0 B-.3,0,0 y.04',s:'R-.8,0,-.1 L-.8,0,.1 W2.5,0,0 B.5,0,0 y-.12 G-.7,.5',f:'R-.7,0,-.1 L-.7,0,.1 B.5,0,0 y-.12'}},
 c1:['a b a d','a b a','l r','r l a','a d','b a i','l r d'],c2:['a b a b a d','l r l r i','a b d a g','i a b l r','r l a b d','a b a *spell'],
 f1:['> i','*word > l r','*spell','*cut','*word *word'],f2:['*quiz > a b a','*spell > i','*cut > l r','*quiz','> i *word a b'],p2t:'好老師，我不當了！',lines:{s:['*spell','*quiz','*cut']} },

{ id:'mat',n:'數學',t:'數學老師',sub:'幾何狂人',room:'數學教室',hp:1190,dm:.85,sp:.98,ms:3.4,br:1,col:'#cfe6ff',
 look:{skin:'#e6b68c',hair:'#26211f',brow:'#1d1917',shirt:'#5f86b8',pants:'#4a443c',shoe:'#2b2119',long:1,hs:1,style:0,tie:0,glasses:true,eye:'#2e1c12',eye2:'#6a4228'},
 dress(k){dr(k.body,m=>{for(let i=-2;i<=2;i++)m.add(rbox(.006,.33,.004,.001),'#e8eef6',[i*.05,1,.125-Math.abs(i)*.013+.004],[-.06,i*.2,0]);for(let j=0;j<5;j++)m.add(loft([[.86+j*.065,.158-(j>3?.004:0)-Math.abs(j-2)*.002,.133-j*.004,0,.008,'#e8eef6'],[.866+j*.065,.158-(j>3?.004:0)-Math.abs(j-2)*.002,.133-j*.004,0,.008,'#e8eef6']],24));m.add(rbox(.07,.05,.01,.002),'#fff',[.085,1.1,.128])})},
 wR:k=>wepG(k.eR,[2,0,0],[[0,.5,0],[0,1.5,0]],g=>{dr(g,m=>{for(const s of[-1,1]){m.add(cyl(.016,.022,1.25,12),s<0?'#c9d0d6':'#e2b23c',[s*.055,.9,0],[0,0,s*-.045]);}m.add(new T.ConeGeometry(.02,.22,12),'#eef3f6',[-.028,1.63,0]);m.add(cyl(.014,.02,.13,10),'#2c2c30',[.028,1.58,0]);m.add(new T.SphereGeometry(.06,16,12),'#d14a34',[0,.28,0],0,[1.4,1,1]);m.add(cyl(.018,.018,.55,10),'#8f979d',[0,.02,0]);m.add(rbox(.2,.02,.03,.006),'#c9d0d6',[0,.86,0])},PAINT)}),
 wL:k=>wepG(k.eL,[1.6,0,0],[[-.2,.1,0],[.25,.5,0]],g=>{const s=new T.Shape([[0,0],[.62,0],[0,.62]].map(p=>new T.Vector2(...p))),h=new T.Path([[.1,.1],[.36,.1],[.1,.36]].map(p=>new T.Vector2(...p)));s.holes.push(h);const e=new T.ExtrudeGeometry(s,{depth:.018,bevelEnabled:false});e.translate(-.12,-.06,0);const m=new T.Mesh(e,Std({color:'#7fd0ff',transparent:true,opacity:.72,roughness:.15,metalness:.1,side:T.DoubleSide}));m.castShadow=true;g.add(m)}),
 idle:'R-1.05,0,.1 L-.65,0,-.15 W2.5,0,.1 V.85,0,.2 B.1,.4,0 E-.6,-.35 G-.3,.35',
 mv:{ // 圓規長槍＋三角板
  a:{d:.42,r:2.9,a:.6,h:1,lu:6,fx:'thrust',c:'R-1,0,.3 W3,0,0 E-1.5,-.5 L-1.4,0,.2 B.05,.7,0 G-.3,.4',s:'R-1.55,0,-.05 W3.1,0,0 E0,-.4 B.22,-.35,0 G-.6,.5',f:'R-1.4,0,0 W3.1,0,0 B.18,-.25,0'},
  A:{d:.26,r:2.9,a:.6,h:1,lu:5,fx:'thrust',c:'R-1.1,0,.2 W3.1,0,0 E-1.3,-.5 B.1,.35,0',s:'R-1.6,0,-.05 W3.1,0,0 E0,-.4 B.22,-.35,0 G-.6,.5',f:'R-1.4,0,0 W3.1,0,0 B.18,-.25,0'},
  s:{d:.46,r:2.3,h:0,c:'L-2.7,0,-.5 V1.2,0,.3 R-.7,0,.3 B-.1,-.6,0 G.2,-.2',s:'L-.9,0,.6 V2,0,.2 R-.5,0,.5 B.25,.55,0 G-.5,.4',f:'L-.7,0,.7 B.22,.6,0'},
  l:{d:.5,K:'W',r:3,h:1,dir:1,c:'R-1.5,0,-1.1 W2.9,0,.7 L-1.2,0,-.2 B.05,-1,0 y-.05',s:'R-1.5,0,.9 W2.9,0,-.3 L-.6,0,-.6 B.12,.8,0 G-.5,.4',f:'R-1.4,0,1.2 B.1,.95,0'},
  r:{d:.5,K:'W',r:3,h:1,dir:-1,c:'R-1.5,0,1.3 W2.8,0,-.5 L-1.2,0,.2 B.05,1,0 y-.05',s:'R-1.5,0,-.8 W2.9,0,.3 L-.7,0,-.5 B.12,-.8,0 G-.5,.4',f:'R-1.4,0,-1.1 B.1,-.95,0'},
  H:{d:.8,K:'W',r:2.8,h:1,leap:1,fly:1,fx:'slam',c:'R-3,0,.1 W2.9,0,0 L-2.7,0,-.4 B-.2,.1,0',s:'R-.7,0,-.1 W3,0,0 L-.6,0,-.4 B.55,0,0 y-.14 G-.5,.5',f:'R-.7,0,-.1 W3,0,0 B.5,0,0 y-.14'},
  g:{d:1,K:'G',r:3.2,h:1,spin:1,fly:1,c:'R-1.5,0,1.35 W2.9,0,0 L-1.4,0,-1.2 B.12,.9,0 y-.1',s:'R-1.5,0,-.6 W3,0,0 L-1.4,0,.3 B.2,-.7,0',f:'R-1.4,0,-.9 B.18,-.8,0'}},
 c1:['s a','s s a','a A A','l r','a . r','s a H','a A l'],c2:['a A A A r','s a *iso','l r A A','s s g','a A H','r l a A g'],
 f1:['*iso','> a A','*right','*circle','*iso > s a'],f2:['*circle *right','*iso *iso > a A','*right *iso','*circle > l r','> a A A H'],p2t:'終極公式，展開！',lines:{s:['*iso','*right','*circle']} },

{ id:'geo',n:'地理',t:'地理老師',sub:'行走的地圖',room:'地理教室',hp:1290,dm:.88,sp:1.02,ms:3.3,br:.97,col:'#d9f2c9',
 look:{skin:'#c98e62',hair:'#3a2a1e',brow:'#2a1d14',shirt:'#c9b98a',pants:'#6b6a48',shoe:'#5a3a22',long:1,hs:1,style:3,tie:0,glasses:false,beard:2,eye:'#2a3a20',eye2:'#5f7a48'},
 dress(k){dr(k.head,m=>{m.add(cyl(.1,.122,.09,22),'#7d8553',[0,.225,.0]);m.add(cyl(.125,.19,.035,26),'#7d8553',[0,.175,.0]);m.add(loft([[.182,.126,.126,0,0,'#4a4f30'],[.2,.123,.123,0,0,'#4a4f30']],22))});dr(k.body,m=>{for(const s of[-1,1]){m.add(rbox(.11,.31,.03,.012),'#7a5a34',[s*.085,1,.11],[-.06,s*.25,0]);m.add(rbox(.07,.06,.02,.006),'#92703f',[s*.09,.92,.13]);m.add(rbox(.03,.34,.02,.006),'#4a3420',[s*.1,1.04,.1],[-.1,0,s*.1])}m.add(rbox(.25,.36,.14,.05),'#5d7a48',[0,1.02,-.17]);m.add(cyl(.045,.045,.3,14),'#c96f3a',[0,1.24,-.17],[0,0,PI/2])})},
 wR:k=>wepG(k.eR,[1.9,0,0],[[0,.4,0],[0,.43,0]],g=>{dr(g,m=>{m.add(cyl(.022,.022,.62,12),'#7a4a2a',[0,.12,0]);m.add(cyl(.028,.028,.05,14),'#d9b45a',[0,.41,0]);m.add(new T.TorusGeometry(.026,.009,8,14),'#aeb6ba',[0,.45,0])},PAINT);const t=tex(512,256,(x,w,h)=>{x.fillStyle='#2f82c4';x.fillRect(0,0,w,h);const L=[[80,70,60,40],[120,150,30,55],[250,60,50,34],[265,130,44,58],[360,60,95,44],[420,165,40,22]];x.fillStyle='#6fb04a';for(const[a,b,c,d]of L)for(let i=0;i<16;i++){x.beginPath();x.ellipse(a+rnd(-c,c)*.6,b+rnd(-d,d)*.6,c*rnd(.25,.5),d*rnd(.25,.5),R()*3,0,7);x.fill()}x.fillStyle='#f4f8fb';x.fillRect(0,0,w,14);x.fillRect(0,h-16,w,16);x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=1.5;for(let i=1;i<6;i++){x.beginPath();x.moveTo(0,i*h/6);x.lineTo(w,i*h/6);x.stroke()}});const b=new T.Group();g.add(b);mesh(sphG,Std({map:t,roughness:.3}),[0,0,0],[.24,.24,.24],b);dr(b,m=>{m.add(new T.TorusGeometry(.275,.014,8,36,PI*1.1),'#d9b45a',[0,0,0],[0,0,-PI*.55]);for(let i=0;i<8;i++){const a=i*PI/4;m.add(new T.ConeGeometry(.03,.09,8),'#d9b45a',[Math.cos(a)*.26,0,Math.sin(a)*.26],[Math.sin(a)*PI/2,0,-Math.cos(a)*PI/2])}},PAINT);flailMk(g,b)}),
 idle:'R-.8,0,.25 L-1.1,0,.2 W1.3,0,-.2 B.1,.3,0 E-.5,-.5 G-.3,.3',
 mv:{ // 流星錘
  a:{d:.5,r:2.8,h:1,snd:'heavy',c:'R-1.9,0,1.3 W1.7,0,-.7 L-1,0,-.2 B-.05,.85,0 G.2,-.3',s:'R-1.4,0,-.8 W2.7,0,.5 L-.4,0,-.7 B.2,-.65,0 G-.5,.4',f:'R-1.1,0,-1.1 W2.8,0,.8 B.18,-.8,0'},
  b:{d:.46,r:2.8,h:1,snd:'heavy',c:'R-1.3,0,-1.2 W2.8,0,1.1 L-.8,0,.3 B.1,-.9,0',s:'R-1.6,0,.9 W2.7,0,-.4 L-1.2,0,-.5 B.1,.7,0 G-.45,.35',f:'R-1.4,0,1.2 W2.7,0,-.8 B.05,.85,0'},
  c:{d:.95,K:'W',r:3.1,h:1,spin:1,fly:1,snd:'heavy',c:'R-2.9,0,.7 W2.2,0,0 L-1.2,0,-1 B-.05,.5,0 y-.04',s:'R-1.5,0,-.4 W3,0,0 L-1.2,0,-.5 B.2,-.5,0 G-.5,.4',f:'R-1.3,0,-.8 B.18,-.7,0'},
  H:{d:.82,K:'W',r:2.8,h:1,fly:1,lu:6,fx:'slam',c:'R-3.1,0,.1 W1.1,0,0 L-2.9,0,-.1 B-.35,0,0 y.03 G.3,-.3',s:'R-.8,0,0 W2.9,0,0 L-.8,0,.1 B.55,0,0 y-.16 G-.7,.5',f:'R-.7,0,0 W2.9,0,0 B.55,0,0 y-.16'},
  k:{d:.4,r:2,h:0,snd:'kick',kick:1,c:'R-.8,0,.7 L-.9,0,-.7 B-.05,.3,0 G.5,.1',s:'R-.7,0,.9 L-.7,0,-.9 B-.32,.1,0 G-1.6,.15',f:'B-.1,0,0 G-.6,.2'},
  g:{d:1.1,K:'G',r:3.3,h:1,spin:1,fly:1,snd:'heavy',c:'R-1.6,0,1.4 W2.9,0,0 L-1.5,0,-1.2 B.15,1,0 y-.12',s:'R-1.5,0,-.7 W3,0,0 L-1.4,0,.2 B.2,-.8,0',f:'R-1.3,0,-1 B.2,-.9,0'}},
 c1:['a b H','k a','a b','b a k','k . H','a c','b c'],c2:['a b a H','k a b c','c g','b a k H','a b *mount','k c H'],
 f1:['*mount > a b','*rift','> k a','*rock *rock','*rift > H'],f2:['*tilt a b H','*mount *mount','*rift *mount','*tilt c g','*rock *rock > c'],p2t:'整個世界，都在我腦海裡！',lines:{s:['*mount','*rift','*tilt']} },

{ id:'civ',n:'公民',t:'公民老師',sub:'鐵面大法官',room:'公民教室',hp:1500,dm:1,sp:1.12,ms:2.7,br:.9,col:'#ffd9d2',size:1.32,
 look:{skin:'#efc59e',hair:'#1a1518',brow:'#1a1518',shirt:'#2c2f3d',pants:'#2c2f3d',shoe:'#141418',long:1,hs:1,style:7,girl:1,young:1,tie:0,belly:0,glasses:true,eye:'#2a1a14',eye2:'#5a3a2a'},
 dress(k){skirt(k,'#16161d',.2,.95,.15,.225,'#7a2dbf');lapel(k,'#7a2dbf','#f8f8fa');dr(k.body,m=>{for(const s of[-1,1])m.add(rbox(.1,.05,.14,.02),'#16161d',[s*.15,1.165,0],[0,0,s*-.25]);m.add(rbox(.05,.09,.02,.006),'#ffffff',[0,1.13,.12])});for(const e of[k.eL,k.eR])dr(e,m=>m.add(loft([[.02,.06,.06,0,0,'#16161d'],[-.17,.085,.09,0,0,'#16161d'],[-.19,.087,.092,0,0,'#7a2dbf']],16)))},
 wR:k=>wepG(k.eR,[1.9,0,0],[[0,.7,0],[0,1.35,0]],g=>{dr(g,m=>{m.add(cyl(.026,.03,1.3,14),'#6a3a1e',[0,.5,0]);m.add(cyl(.17,.17,.5,26),'#8a4a24',[0,1.15,0],[PI/2,0,0]);for(const s of[-1,0,1])m.add(cyl(.178,.178,.05,26),'#d9b45a',[0,1.15,s*.2],[PI/2,0,0]);m.add(new T.SphereGeometry(.042,12,10),'#d9b45a',[0,-.16,0])},PAINT)}),
 robe:1,idle:'R-.9,0,-.2 L-1.05,0,.5 W1.1,0,.15 B.05,.3,0 E-.5,-.8 G-.2,.25',
 mv:{ // 雙手巨錘
  a:{d:.72,K:'W',r:2.8,h:1,lu:5,fly:0,fx:'slam',snd:'heavy',c:'R-2.9,0,.2 L-2.7,0,.4 W1.3,0,0 B-.25,.3,0 G.3,-.3',s:'R-.95,0,-.2 L-.95,0,.2 W2.4,0,0 B.45,-.15,0 y-.1 G-.6,.45',f:'R-.85,0,-.2 L-.85,0,.2 B.45,-.1,0 y-.1'},
  l:{d:.7,K:'W',r:3,h:1,dir:1,fly:1,snd:'heavy',c:'R-1.4,0,-1.1 L-1.4,0,-.4 W2.6,0,.6 B.05,-1.1,0',s:'R-1.5,0,.8 L-1.4,0,.9 W2.8,0,-.2 B.12,.8,0 G-.5,.4',f:'R-1.3,0,1.1 B.1,1,0'},
  r:{d:.66,K:'W',r:3,h:1,dir:-1,snd:'heavy',c:'R-1.4,0,1.2 L-1.4,0,.8 W2.5,0,-.6 B.05,1.05,0',s:'R-1.5,0,-.7 L-1.4,0,-.1 W2.8,0,.3 B.12,-.8,0 G-.5,.4',f:'R-1.3,0,-1 B.1,-1,0'},
  p:{d:.36,r:2.2,h:1,fx:'thrust',c:'R-1.1,0,.1 L-1.1,0,.4 W2.9,0,0 E-1.4,-1.3 B-.05,.3,0',s:'R-1.55,0,-.1 L-1.5,0,.2 W3,0,0 E-.1,-.2 B.25,-.1,0 G-.5,.4',f:'R-1.4,0,0 L-1.3,0,.2 B.15,0,0'},
  H:{d:1.02,K:'W',r:2.9,h:1,leap:1,fly:1,fx:'slam',snd:'heavy',c:'R-3.1,0,.1 L-3,0,.2 W1,0,0 B-.3,0,0',s:'R-.8,0,0 L-.8,0,.1 W2.5,0,0 B.6,0,0 y-.18 G-.7,.6',f:'R-.8,0,0 L-.8,0,.1 B.6,0,0 y-.18'},
  g:{d:1.2,K:'G',r:3.4,h:1,spin:1,fly:1,snd:'heavy',c:'R-1.5,0,1.3 L-1.5,0,1 W2.8,0,0 B.12,1.1,0 y-.1',s:'R-1.5,0,-.6 L-1.5,0,0 W2.9,0,0 B.2,-.8,0',f:'R-1.3,0,-1 B.18,-1,0'}},
 c1:['a . a','p p a','p r l','r l','p a','l . a','p p H'],c2:['r l a','p p r H','a a g','p l r a','a . H','p p p *stamp'],
 f1:['*stamp','*ticket','*ticket > p p a','> r l','*vote'],f2:['*vote *stamp3','*stamp3','*ticket *ticket > H','*vote > a a','> g'],p2t:'進入緊急狀態！',lines:{s:['*stamp','*vote','*ticket']} },

{ id:'che',n:'化學',t:'化學老師',sub:'瘋狂鍊金術士',room:'化學教室',hp:1280,dm:.85,sp:1,ms:3,br:1.03,col:'#c9ffb0',far:1,
 look:{skin:'#ecc6a6',hair:'#d9d6cf',brow:'#8f8b84',shirt:'#f6f8fa',pants:'#4a5560',shoe:'#2a2a2e',long:1,hs:1,style:5,tie:0,belly:0,glasses:false,eye:'#3a6a3a',eye2:'#7fd05f'},
 dress(k){skirt(k,'#f6f8fa',.34,.95,.155,.225,'#dfe6ea');lapel(k,'#eef2f5','#5a8f4a');dr(k.body,m=>{m.add(rbox(.07,.09,.012,.003),'#ffffff',[-.09,.98,.125]);for(let i=0;i<3;i++)m.add(cyl(.008,.008,.09,8),['#6fe04a','#e04ad0','#ffb52a'][i],[-.11+i*.02,1.03,.132])});const g=k.gog=new T.Group();k.head.add(g);dr(g,m=>{for(const s of[-1,1])m.add(new T.TorusGeometry(.036,.011,8,24),'#3b3f46',[s*.042,.115,.128],[0,s*.2,0]);m.add(loft([[.1,.108,.125,0,.0,'#22252b'],[.128,.108,.125,0,.0,'#22252b']],24))},PAINT);for(const s of[-1,1]){const l=new T.Mesh(new T.CircleGeometry(.034,24),Std({color:'#b9ff7a',emissive:'#5fd02a',emissiveIntensity:.35,transparent:true,opacity:.45,roughness:.05}));l.position.set(s*.042,.115,.131);l.rotation.y=s*.2;g.add(l)}
  k.orb=new T.Group();k.g.add(k.orb);['#6fe04a','#e04ad0','#ffb52a','#4ac8ff'].forEach((c,i)=>{const f=flask(c,.9);f.userData.a=i*PI/2;k.orb.add(f)})},
 wR:k=>wepG(k.eR,[1.7,0,0],[[0,.5,0],[0,1.2,0]],g=>{dr(g,m=>{m.add(cyl(.017,.02,1.35,14),'#c4e6ee',[0,.35,0]);m.add(new T.SphereGeometry(.055,14,12),'#d6472f',[0,-.36,0],0,[1,1.5,1]);for(let i=0;i<6;i++)m.add(new T.TorusGeometry(.02,.003,6,14),'#3a4a54',[0,.3+i*.1,0],[PI/2,0,0]);for(let i=0;i<3;i++){const a=i*2.09;m.add(cyl(.008,.008,.26,8),'#b9c4ca',[Math.cos(a)*.07,1.08,Math.sin(a)*.07],[Math.sin(a)*.4,0,-Math.cos(a)*.4])}},PAINT);const f=flask('#6fe04a',1);f.position.y=1.12;g.add(f)}),
 robe:.7,idle:'R-1.15,0,.35 L-1.3,0,-.3 W1.45,0,-.1 B0,.3,0 E-.5,-.9 G-.15,.2',
 mv:{ // 法師：法杖揮打（近身才用）
  a:{d:.46,r:2.6,h:1,c:'R-2,0,1.1 W2,0,-.4 L-.8,0,-.5 B-.05,.7,0',s:'R-1.4,0,-.7 W2.7,0,.4 L-1.4,0,-.8 B.15,-.5,0 G-.4,.3',f:'R-1.1,0,-.9 B.12,-.6,0'},
  s:{d:.55,r:2.7,a:1.3,h:0,fx:'splash',snd:'splash',c:'L-.6,0,-1.1 R-.8,0,.4 B.1,-.8,0 y-.05 E-.3,-1.1',s:'L-1.6,0,.6 R-.7,0,.6 B.15,.6,0 E-.3,0 G-.4,.4',f:'L-1.4,0,.8 B.1,.7,0'},
  H:{d:.75,K:'W',r:2.8,h:1,fly:1,fx:'slam',c:'R-3,0,.1 W1.7,0,0 L-2.8,0,-.4 B-.25,0,0 y.04',s:'R-.9,0,-.1 W2.7,0,0 L-.9,0,.1 B.42,0,0 y-.1 G-.5,.4',f:'R-.8,0,-.1 L-.8,0,.1 B.4,0,0 y-.1'},
  g:{d:1,K:'G',r:3.1,h:1,fly:1,fx:'burst',c:'R-2.9,0,.9 L-2.9,0,-.9 W1.5,0,0 B-.2,0,0 y.1',s:'R-1.4,0,1.2 L-1.4,0,-1.2 W2.2,0,0 B.25,0,0 y-.05',f:'R-1.2,0,1.2 L-1.2,0,-1.2 B.2,0,0'}},
 c1:['s <','a s <','s . H','a a <','s H'],c2:['s a g','a s < *tube','s H < *flask','g < *pool'],
 f1:['*tube *tube','*tube','*flask','*pool *tube','*tube *flask','*mix','*acid *tube'],f2:['*pool *mix','*acid *mix','*acid *flask','*tube *tube *flask','*flask *flask','*pool *tube *mix','*tube *mix'],p2t:'催化劑，加速反應！',lines:{s:['*acid','*flask','*pool','*mix']} },

{ id:'ear',n:'地科',t:'地科老師',sub:'隕石召喚者',room:'地科教室',hp:1500,dm:.95,sp:1.05,ms:3,br:.95,col:'#ffe2b8',far:1,
 look:{skin:'#d9a06c',hair:'#8a4a22',brow:'#6a3818',shirt:'#e8e2d2',pants:'#3f5a78',shoe:'#4a3626',long:1,hs:1,style:2,girl:1,young:1,tie:0,belly:0,glasses:false,eye:'#3a5a7a',eye2:'#7ab0d8'},
 dress(k){dr(k.body,m=>{for(const s of[-1,1]){m.add(rbox(.12,.34,.03,.012),'#e07a2a',[s*.085,1,.11],[-.06,s*.25,0]);m.add(rbox(.12,.03,.034,.008),'#f4f4e8',[s*.085,.95,.114],[-.06,s*.25,0]);m.add(rbox(.12,.36,.03,.012),'#e07a2a',[s*.08,1.01,-.1],[0,s*-.2,0])}m.add(rbox(.27,.05,.23,.015),'#5a4028',[0,.8,0]);for(let i=0;i<3;i++)m.add(rbox(.05,.06,.03,.01),'#7a5a38',[-.1+i*.1,.78,.12])});dr(k.head,m=>{m.add(new T.SphereGeometry(.13,22,12,0,7,0,PI/2),'#f2c230',[0,.15,-.005],0,[1,.95,1.05]);m.add(rbox(.22,.012,.1,.005),'#f2c230',[0,.155,.13],[.12,0,0]);m.add(cyl(.03,.034,.03,14),'#fff8d0',[0,.215,.115],[PI/2,0,0])},PAINT);
  k.rock=new T.Group();k.body.add(k.rock);const rk=(p,s)=>{const m=mesh(new T.IcosahedronGeometry(1,0),Std({color:'#8a7a68',roughness:.95,flatShading:true}),p,s,k.rock);m.rotation.set(R()*6,R()*6,0)};for(let i=0;i<22;i++){const a=i*2.4,y=.8+(i%6)*.075;rk([Math.sin(a)*.17,y,Math.cos(a)*.15],[.07,.06,.05])}for(const s of[-1,1]){rk([s*.2,1.16,0],[.1,.08,.1]);rk([s*.12,1.22,-.05],[.07,.06,.07])}k.rock.visible=false},
 wR:k=>wepG(k.eR,[1.9,0,0],[[0,.5,0],[0,1.05,0]],g=>{dr(g,m=>{m.add(cyl(.022,.028,1.1,12),'#7a4a2a',[0,.4,0]);m.add(rbox(.1,.1,.14,.02),'#5a6268',[0,.95,0]);m.add(new T.ConeGeometry(.055,.42,8),'#aab4ba',[0,.93,.27],[PI/2+.12,0,0]);m.add(rbox(.09,.1,.2,.02),'#8a949a',[0,.95,-.15]);m.add(cyl(.032,.032,.2,12),'#c23b2e',[0,-.05,0])},PAINT)}),
 idle:'R-.9,0,.2 L-1.1,0,.1 W1.4,0,-.1 B.1,.35,0 E-.5,-.5 G-.3,.3',
 mv:{ // 地質鎬
  a:{d:.5,r:2.5,h:1,snd:'heavy',c:'R-2.8,0,.4 W1.5,0,-.2 L-.8,0,-.3 B-.18,.45,0 G.2,-.3',s:'R-.9,0,-.3 W2.6,0,.1 L-.4,0,-.5 B.35,-.35,0 G-.55,.4',f:'R-.7,0,-.4 B.35,-.4,0'},
  b:{d:.46,r:2.6,h:1,snd:'heavy',c:'R-.7,0,-.7 W3,0,.6 L-.9,0,.2 B.3,-.7,0 y-.08',s:'R-2.2,0,.5 W2.2,0,-.2 L-1,0,-.6 B-.1,.6,0 G-.4,.3',f:'R-2.5,0,.7 B-.14,.7,0'},
  u:{d:.44,r:2.1,h:0,snd:'punch',c:'L-.5,0,-.4 R-.9,0,.3 E-.5,-1.8 B.1,-.7,0',s:'L-1.6,0,.3 R-.6,0,.4 E-.5,0 B.2,.6,0 G-.6,.5',f:'L-1.4,0,.4 B.15,.5,0'},
  H:{d:.86,K:'W',r:2.7,h:1,fly:1,fx:'slam',snd:'heavy',lu:6,c:'R-3.1,0,.1 L-2.9,0,.1 W1.2,0,0 B-.32,0,0 y.04 G.3,-.3',s:'R-.7,0,-.1 L-.7,0,.1 W2.7,0,0 B.6,0,0 y-.16 G-.7,.5',f:'R-.7,0,-.1 L-.7,0,.1 B.6,0,0 y-.16'},
  x:{d:.6,K:'W',r:2.4,h:0,lu:14,lt:.26,fly:1,snd:'punch',fx:'slam',c:'L-.9,0,-.3 R-.8,0,.5 B.5,-.6,0 y-.16 G-.9,.7',s:'L-1.3,0,.6 R-.4,0,.8 B.55,.5,0 y-.1 G-.9,.8',f:'L-1.2,0,.6 B.4,.4,0 y-.08'},
  g:{d:1.1,K:'G',r:3.1,h:1,spin:1,fly:1,snd:'heavy',c:'R-1.5,0,1.3 W2.6,0,0 L-1.4,0,-1.1 B.15,1,0 y-.12',s:'R-1.5,0,-.7 W2.8,0,0 L-1.3,0,.2 B.22,-.8,0',f:'R-1.3,0,-1 B.2,-.9,0'}},
 c1:['a b <','a u','b a','u a <','a . H','u u H'],c2:['a b x','u a b <','x a g','a b H','u u *quake'],
 f1:['*rock *rock *rock','*quake *rock','*meteor','> a b','*rock *boulder'],f2:['*armor *meteor > x','*lava > a b','*lava *rock','*quake *rock *rock','*meteor *rock','*rock *rock *boulder','> x a H'],p2t:'感受地球的憤怒！',lines:{s:['*lava','*meteor','*quake','*armor']} },

{ id:'phy',n:'物理',t:'物理老師',sub:'相對論拳法',room:'物理教室',hp:1620,dm:1,sp:.94,ms:3.7,br:1.06,col:'#ffe9a0',
 look:{skin:'#e6bd9c',hair:'#e9e6df',brow:'#c9c4b8',shirt:'#8d7a5f',pants:'#5c5a57',shoe:'#5a3a24',long:1,hs:1,style:8,tie:0,belly:.02,glasses:false,beard:5,eye:'#3a2a1c',eye2:'#6a4c30'},
 dress(k){lapel(k,'#6f5d46','#f6f2e6');dr(k.body,m=>{m.add(rbox(.045,.2,.018,.006),'#2f3644',[0,1.04,.128],[-.06,0,0]);for(let i=0;i<3;i++)m.add(new T.SphereGeometry(.009,8,6),'#3b2c1e',[.012,.93-i*.05,.138]);for(const s of[-1,1])m.add(rbox(.075,.012,.012,.003),'#5c4c38',[s*.085,.87,.13])})},
 wR:k=>wepG(k.eR,[0,0,0],[[0,.05,0],[0,-.12,0]],()=>{}),wL:k=>wepG(k.eL,[0,0,0],[[0,.05,0],[0,-.12,0]],()=>{}),
 idle:'R-1.25,0,-.15 L-1.5,0,.25 B.1,.45,0 E-1.35,-1 G-.45,.4 y-.06',
 mv:{ // 空手道
  j:{d:.28,r:2.1,h:0,snd:'punch',fx:'thrust',c:'L-1.1,0,.1 R-1.2,0,-.1 E-1.5,-1.7 B.05,.2,0 y-.05',s:'L-1.6,0,.15 R-1.2,0,-.1 E-1.5,0 B.18,.55,0 y-.05 G-.6,.5',f:'L-1.4,0,.2 E-1.4,-.8 B.12,.45,0'},
  k:{d:.32,r:2.2,h:1,snd:'punch',fx:'thrust',c:'R-.6,0,.2 L-1.4,0,.3 E-1.9,-1.1 B.05,.8,0 y-.06',s:'R-1.6,0,-.15 L-.9,0,-.2 E0,-1.6 B.22,-.6,0 y-.08 G-.7,.6',f:'R-1.4,0,-.1 B.15,-.4,0'},
  c:{d:.44,r:2.3,h:1,snd:'chop',c:'R-2.7,0,.8 L-1.4,0,.2 E-.9,-1.2 B-.1,.6,0',s:'R-1.1,0,-.6 L-.7,0,-.4 E-.05,-1.5 B.25,-.5,0 y-.05 G-.5,.4',f:'R-.9,0,-.7 B.22,-.55,0'},
  l:{d:.5,K:'W',r:2.6,h:0,dir:1,kick:1,snd:'kick',c:'R-1.2,0,.5 L-1.2,0,-.6 E-1.2,-1.2 B-.05,-.8,0 G.6,.05',s:'R-.8,0,.9 L-.8,0,-.8 E-.6,-.6 B-.25,.9,.35 G-1.75,.2',f:'B-.1,.7,.1 G-.7,.2'},
  r:{d:.5,K:'W',r:2.6,h:1,dir:-1,kick:1,snd:'kick',c:'R-1.2,0,.6 L-1.2,0,-.5 E-1.2,-1.2 B-.05,.8,0 G.05,.6',s:'R-.8,0,.8 L-.8,0,-.9 E-.6,-.6 B-.25,-.9,-.35 G.2,-1.75',f:'B-.1,-.7,-.1 G.2,-.7'},
  H:{d:.78,K:'W',r:2.6,h:1,leap:1,fly:1,fx:'slam',snd:'chop',c:'R-3,0,.3 L-1.3,0,.2 E-.3,-1.3 B-.15,.3,0',s:'R-.8,0,-.2 L-.6,0,-.6 E0,-1.4 B.6,-.2,0 y-.18 G-.7,.6',f:'R-.8,0,-.2 B.6,-.2,0 y-.18'},
  g:{d:.95,K:'G',r:2.8,h:1,lu:15,lt:.24,fly:1,snd:'punch',fx:'thrust',c:'R-.5,0,.4 L-1.5,0,.1 E-2,-.2 B.15,1,0 y-.18 G-.7,.7',s:'R-1.6,0,-.1 L-.5,0,-.4 E0,-1.9 B.35,-.7,0 y-.12 G-1,.8',f:'R-1.5,0,-.1 B.3,-.6,0 y-.1'}},
 c1:['j k c','j j k','j k l','r l','k c . H','j k r','c c H'],c2:['j k j k l','r l H','j k c g','j j k r l','k c *grav','l r j k H'],
 f1:['*bowl > j k','> j k c','*feather > l r','*pend','*bowl'],f2:['*feather *bowl2','*giant > r l H','*giant > j k c H','*bowl2 > j k g','*grav > r l','*pend *pend','*feather > H'],p2t:'能量全開！',lines:{s:['*giant','*bowl','*feather','*grav']} },

{ id:'his',n:'歷史',t:'歷史老師',sub:'千古女帝',room:'歷史教室',hp:1780,dm:1.02,sp:.96,ms:3.4,br:.98,col:'#ffd98a',size:1.04,
 look:{skin:'#e0b48c',hair:'#e6e2da',brow:'#cfcac0',shirt:'#5b2226',pants:'#33262a',shoe:'#1a1416',long:1,hs:1,style:0,tie:0,belly:.02,glasses:false,beard:4,eye:'#3a2414',eye2:'#7a5030'},
 dress(k){skirt(k,'#5b2226',.12,.86,.155,.25,'#d9b45a');dr(k.body,m=>{m.add(loft([[.79,.166,.142,0,.012,'#d9b45a'],[.85,.166,.142,0,.012,'#d9b45a']],22));for(let r=0;r<4;r++)for(let i=0;i<7;i++){const a=(i-3)*.42;m.add(rbox(.052,.062,.014,.004),r%2?'#6a6f5c':'#7d8268',[Math.sin(a)*.168,.9+r*.062,Math.cos(a)*.142+.01],[-.06,a,0])}for(const s of[-1,1])for(let i=0;i<3;i++)m.add(rbox(.12-.012*i,.035,.15-.01*i,.012),'#7d8268',[s*(.165+i*.018),1.17-i*.036,0],[0,0,s*-.45])});dr(k.head,m=>{m.add(rbox(.17,.022,.3,.004),'#1b1718',[0,.29,.01],[.05,0,0]);m.add(cyl(.075,.09,.08,18),'#1b1718',[0,.245,-.01]);for(const s of[-1,1])for(let i=0;i<6;i++){m.add(cyl(.0015,.0015,.09,4),'#d9b45a',[(i-2.5)*.03,.235,s>0?.155:-.135]);m.add(new T.SphereGeometry(.007,8,6),['#d6342a','#f2f0e8','#3f8f6a'][i%3],[(i-2.5)*.03,.2,s>0?.155:-.135])}})},
 wR:k=>wepG(k.eR,[1.9,0,0],[[0,.8,0],[0,1.65,0]],g=>{dr(g,m=>{m.add(cyl(.02,.022,2,12),'#4a2a1c',[0,.45,0]);m.add(new T.ConeGeometry(.05,.34,4),'#7fae8a',[0,1.63,0],[0,PI/4,0],[1,1,.35]);m.add(rbox(.5,.075,.022,.006),'#7fae8a',[.2,1.36,0]);m.add(new T.ConeGeometry(.05,.16,4),'#7fae8a',[.5,1.36,0],[0,0,-PI/2],[1,1,.3]);m.add(rbox(.07,.24,.02,.006),'#6a9a78',[.05,1.26,0]);m.add(new T.TorusGeometry(.03,.012,8,16),'#d9b45a',[0,1.42,0],[PI/2,0,0]);for(let i=0;i<8;i++)m.add(new T.ConeGeometry(.012,.16,6),'#c23b2e',[Math.cos(i*.8)*.028,1.12,Math.sin(i*.8)*.028],[PI+.15*Math.sin(i*.8),0,.15*Math.cos(i*.8)])},PAINT)}),
 robe:1,idle:'R-.7,0,.5 L-1.1,0,.2 W1.25,0,-.3 B0,.35,0 E-.4,-.6 G-.25,.3',
 mv:{ // 長戟
  a:{d:.46,r:3.2,a:.6,h:1,lu:5,fx:'thrust',c:'R-1,0,.3 L-1.3,0,.4 W3,0,0 E-1.4,-.5 B.05,.75,0',s:'R-1.55,0,-.05 L-1.3,0,.3 W3.1,0,0 E0,-.4 B.24,-.4,0 G-.7,.6',f:'R-1.4,0,0 W3.1,0,0 B.2,-.3,0'},
  l:{d:.52,r:3.3,h:1,dir:1,c:'R-1.5,0,-1.1 L-1.4,0,-.1 W2.8,0,.7 B.05,-1,0',s:'R-1.5,0,.9 L-1.3,0,.9 W2.9,0,-.2 B.12,.8,0 G-.5,.4',f:'R-1.3,0,1.2 B.1,.95,0'},
  r:{d:.5,r:3.3,h:1,dir:-1,c:'R-1.5,0,1.3 L-1.4,0,.8 W2.6,0,-.6 B.05,1,0',s:'R-1.5,0,-.8 L-1.3,0,-.1 W2.9,0,.3 B.12,-.8,0 G-.5,.4',f:'R-1.3,0,-1.1 B.1,-.95,0'},
  d:{d:.85,r:3.2,a:.6,h:1,lu:9,fake:1,fx:'thrust',c:'R-.9,0,.5 L-1.4,0,.5 W3,0,0 E-1.7,-.4 B-.05,1,0 y-.05',s:'R-1.55,0,-.05 L-1.2,0,.3 W3.1,0,0 E0,-.4 B.3,-.45,0 G-.8,.7',f:'R-1.4,0,0 W3.1,0,0 B.22,-.3,0'},
  H:{d:.86,K:'W',r:3.1,h:1,fly:1,lu:7,fx:'slam',c:'R-3.1,0,.1 L-2.9,0,.2 W1.2,0,0 B-.3,.1,0 y.03',s:'R-.8,0,-.1 L-.8,0,.2 W2.8,0,0 B.55,0,0 y-.14 G-.7,.5',f:'R-.7,0,-.1 L-.7,0,.2 B.55,0,0 y-.14'},
  g:{d:1.05,K:'G',r:3.7,h:1,spin:1,fly:1,c:'R-1.5,0,1.3 L-1.4,0,1 W2.9,0,0 B.12,1,0 y-.1',s:'R-1.5,0,-.6 L-1.4,0,0 W3,0,0 B.2,-.8,0',f:'R-1.3,0,-1 B.18,-.9,0'}},
 c1:['l r a','a a','r l d','a . H','l r','a d','r a H'],c2:['l r l a','a a d H','r l g','a l r d','l r H *arrows','d a a g'],
 f1:['*army','*arrows','> a a','*army > l r','*fire > a','*pit > a'],f2:['*fire *army','*pit *arrows','*pit > l r H','*arrows > d a','*army *arrows','*fire > l r H','> d g'],p2t:'朕的江山，豈容放肆！',lines:{s:['*pit','*army','*arrows','*fire']} },

{ id:'tut',n:'導師',t:'隱藏 Boss　導師',sub:'板擦與粉筆之神',room:'三年二班',hp:2120,dm:1.05,sp:.46,ms:7,br:1.16,col:'#ffffff',ult:1,dual:1,rx:1,
 look:{skin:'#e3ad84',hair:'#2c2521',brow:'#231c19',shirt:'#b9cfdb',pants:'#3d3833',long:1,shoe:'#241812',style:9,must:1,eye:'#2e1c12',eye2:'#6a4228'},
 c1:['wwwwwwX','lrlrlrX','wwlrwwS','rlrlJlrX','XlrSwwJ','wwwwlrlrG','JlrwwX','SrlwwwX'],c2:['wwlrlrXSJ','lrlrwwwwXG','SrlrlXJlrX','JXlrSwwwwG','wwwwwwlrlrXJ','XSXSlrwwG'],
 f1:['*fly > w w l r X','*blink w w w l r X','*blink S r l X','> l r l r X','*fly *blink l r X','*standup l r X'],f2:['*taunt','*standup w w l r X','*rain','*fly *blink w w l r S X','*blink J *blink l r X G','*rain *blink w w w w','*blink X S J'],p2t:'全部給我，留校察看！',lines:{s:['*taunt','*fly','*rain','*blink','*standup','*busy']} }
];
for(const b of BOSS){if(b.mv){mvs(b.mv);b.idleP={...PDEF,...ps(b.idle)}}}
function flask(c,s=1){const g=new T.Group(),gl=new T.Mesh(FLG,Std({color:'#e8fbff',transparent:true,opacity:.3,roughness:.04,metalness:.1,envMapIntensity:2,depthWrite:false})),li=new T.Mesh(FLL,GLOW(c,.9));g.add(li,gl);g.scale.setScalar(s);g.li=li;return g}
const FLG=(()=>loft([[-.11,.09,.09,0,0,'#fff'],[-.09,.105,.105,0,0,'#fff'],[.03,.045,.045,0,0,'#fff'],[.06,.026,.026,0,0,'#fff'],[.14,.026,.026,0,0,'#fff'],[.15,.034,.034,0,0,'#fff']],18))(),FLL=(()=>loft([[-.1,.082,.082,0,0,'#fff'],[-.085,.094,.094,0,0,'#fff'],[-.01,.062,.062,0,0,'#fff']],18))();

const VOX={"chi":{"i":[0.1,5.063],"s0":[5.363,3.046],"s1":[8.609,2.366],"s2":[11.175,2.435],"p":[13.809,2.953],"w":[16.962,3.207],"l":[20.369,5.351]},"eng":{"i":[0.1,2.527],"s0":[2.827,1.12],"s1":[4.147,1.124],"s2":[5.471,1.221],"p":[6.892,2.332],"w":[9.424,2.81],"l":[12.434,2.758]},"mat":{"i":[0.1,2.863],"s0":[3.163,1.606],"s1":[4.97,1.711],"s2":[6.881,1.146],"p":[8.226,2.163],"w":[10.589,2.442],"l":[13.231,3.573]},"geo":{"i":[0.1,3.93],"s0":[4.23,1.349],"s1":[5.779,0.98],"s2":[6.959,1.348],"p":[8.507,3.833],"w":[12.54,3.435],"l":[16.176,2.285]},"civ":{"i":[0.1,2.69],"s0":[2.99,1.606],"s1":[4.796,2.506],"s2":[7.502,1.454],"p":[9.156,3.374],"w":[12.73,2.215],"l":[15.145,4.035]},"che":{"i":[0.1,2.185],"s0":[2.485,2.277],"s1":[4.961,1.909],"s2":[7.07,2.453],"p":[9.724,3.104],"w":[13.027,4.151],"l":[17.379,3.6]},"ear":{"i":[0.1,3.515],"s0":[3.816,1.279],"s1":[5.294,1.746],"s2":[7.24,1.835],"p":[9.275,2.626],"w":[12.1,4.093],"l":[16.393,2.743]},"phy":{"i":[0.1,4.831],"s0":[5.131,3.146],"s1":[8.476,3.069],"s2":[11.745,1.606],"p":[13.551,2.68],"w":[16.431,4.645],"l":[21.276,5.088]},"his":{"i":[0.1,3.816],"s0":[4.116,2.443],"s1":[6.759,1.241],"s2":[8.2,2.233],"p":[10.633,3.433],"w":[14.265,3.139],"l":[17.605,2.659]},"tut":{"i":[0.1,4.832],"s0":[5.132,2.16],"s1":[7.492,2.794],"s2":[10.486,1.09],"p":[11.777,3.341],"w":[15.318,3.927],"l":[19.445,2.892]}};

/* ================================================================
   教室主題：黑板、匾額、佈告欄、牆色、3D 布置；魚缸存檔點、鑰匙、下一間教室的門
   ================================================================ */
let themeI=9,themeG=null,themeTex=[],themeUpdF=null;
const CHALK0=CHALK.slice();
const thT=(w,h,f)=>{const t=tex(w,h,f);themeTex.push(t);return t};
// 一包：同材質的零件合併成一個 mesh，減少 draw call
const selfGlow=m=>{m.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;')};m.customProgramCacheKey=()=>'selfglow';return m};
const kit=g=>{const o={p:new Mix(),c:new Mix(),m:new Mix(),gl:new Mix(),e:new Mix(),end(){if(o.p.i.length)o.p.to(g,PAINT);if(o.c.i.length)o.c.to(g,CLOTH);if(o.m.i.length)o.m.to(g,Std({vertexColors:true,metalness:.88,roughness:.26,envMapIntensity:1.35}));if(o.e.i.length){const m=selfGlow(Std({vertexColors:true,emissive:'#ffffff',emissiveIntensity:.35,roughness:.35})),f=m.onBeforeCompile;m.onBeforeCompile=q=>{f(q);gradeFx(q)};m.customProgramCacheKey=()=>'glowgrd';o.e.to(g,m,false)};if(o.gl.i.length){const q=o.gl.to(g,Std({vertexColors:true,transparent:true,opacity:.3,roughness:.04,envMapIntensity:2,depthWrite:false}),false);q.receiveShadow=false}}};return o};
const wallPic=(g,t,w,h,x,y,z,ry=0)=>{const m=plane(w,h,Std({map:t,roughness:.8,side:T.DoubleSide}),[x,y,z],[0,ry,0],g);m.castShadow=false;return m};
const LK=.95,LZ_=ZB-.25; // 置物櫃頂面
const hang=(k,x,y,z,r=.004)=>k.p.add(cyl(r,r,4.1-y,5),'#6b6b66',[x,(4.1+y)/2,z]);
const books=(k,x,y,z,cs,w=.3)=>cs.forEach((c,i)=>{k.p.add(rbox(w,.05,.22,.006),c,[x+Math.sin(i*5)*.02,y+.03+i*.056,z],[0,Math.sin(i*3)*.18,0]);k.p.add(rbox(w-.012,.036,.222,.003),'#f4efe0',[x+Math.sin(i*5)*.02+.006,y+.03+i*.056,z+.004],[0,Math.sin(i*3)*.18,0])});
const vtext=(x,s,cx,y0,f,step=1.12)=>{x.font=f+'px '+FNT;x.textAlign='center';x.textBaseline='middle';[...s].forEach((c,i)=>x.fillText(c,cx,y0+i*f*step))};
// 一排小卡（同一張圖集）
function cards(g,list,at,w,h,draw){const n=list.length,cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols),t=thT(cols*128,rows*Math.round(128*h/w),(x,W,H)=>{const cw=W/cols,ch=H/rows;list.forEach((s,i)=>{x.save();x.translate((i%cols)*cw,(i/cols|0)*ch);x.beginPath();x.rect(0,0,cw,ch);x.clip();draw(x,s,i,cw,ch);x.restore()})}),m=new Mix();
 list.forEach((s,i)=>{const q=new T.PlaneGeometry(w,h),u=q.attributes.uv,c=i%cols,r=i/cols|0;for(let k=0;k<4;k++)u.setXY(k,(c+u.getX(k))/cols,1-(r+1-u.getY(k))/rows);const[p,ro,two]=at(i,n);m.add(q,'#ffffff',p,ro);if(two)m.add(q,'#ffffff',[p[0],p[1],p[2]-.008],[0,PI,0])});return m.to(g,Std({map:t,vertexColors:true,roughness:.8}),true)}
const poster=(w,h,bg,fn)=>thT(w,h,(x,W,H)=>{x.fillStyle=bg;x.fillRect(0,0,W,H);x.strokeStyle='rgba(0,0,0,.18)';x.lineWidth=10;x.strokeRect(5,5,W-10,H-10);x.textAlign='center';x.textBaseline='middle';fn(x,W,H)});
const frameP=(k,x,y,w,h,c='#5a3920')=>{for(const s of[-1,1]){k.p.add(rbox(w+.1,.05,.04,.008),c,[x,y+s*(h/2+.02),ZF+.03]);k.p.add(rbox(.05,h+.1,.04,.008),c,[x+s*(w/2+.02),y,ZF+.03])}};

const THEME=[
{ board:['飛流直下三千尺，疑是老師噴口水','床前明月光，低頭摸魚忙','默寫出師表，錯一字罰十遍','莊子曰：子非魚，安知魚之摸？'],plaque:'詩書禮樂',back:'詩 詞 天 地',cards:['詩','詞','曲','賦','書','畫','魚'],tint:'#fff6e4',
 decor(g){const k=kit(g),sc=(s,sub,x)=>{const t=thT(256,768,(c,W,H)=>{c.fillStyle='#8a6a3e';c.fillRect(0,0,W,H);c.fillStyle='#f6eed8';c.fillRect(20,56,W-40,H-112);speck(c,W,H,260,['#e6d9b8','#fff8e6'],1,5);c.fillStyle='#20202a';vtext(c,s,W*.6,140,82);c.fillStyle='#4a4a50';vtext(c,sub,W*.24,330,28);c.fillStyle='#c0281e';c.fillRect(W*.18,H-190,44,44);c.fillStyle='#f6eed8';c.font='26px '+FNT;c.fillText('魚印',W*.18+22,H-166,38)});wallPic(g,t,.78,2.34,x,2.05,ZF+.05);for(const y of[.88,3.22]){k.p.add(cyl(.032,.032,.9,12),'#4a2a1c',[x,y,ZF+.07],[0,0,PI/2]);for(const s of[-1,1])k.p.add(new T.SphereGeometry(.045,10,8),'#c9a34e',[x+s*.46,y,ZF+.07])}};
  sc('飛流直下三千','李白瀑布遊記',-7.6);sc('床前摸魚光','靜夜思考中',-6.45);sc('學而時習之','不亦累乎',7.65);
  // 大筆架與毛筆
  k.p.add(rbox(1.1,.05,.24,.015),'#5a2a1c',[.1,LK+.03,LZ_]);for(const s of[-1,1])k.p.add(rbox(.05,.72,.05,.012),'#5a2a1c',[.1+s*.5,LK+.4,LZ_]);k.p.add(rbox(1.2,.05,.06,.015),'#6b3524',[.1,LK+.76,LZ_]);
  for(let i=0;i<5;i++){const x=-.28+i*.19,l=.3+.05*(i%3);k.p.add(cyl(.014,.017,l,10),['#c99a5a','#2f5f4f','#7a2a22'][i%3],[x,LK+.72-l/2,LZ_]);k.p.add(loft([[0,.003,.003,0,0,'#141418'],[.05,.024,.024,0,0,'#22222a'],[.13,.019,.019,0,0,'#efe6d2']],12),0,[x,LK+.6-l,LZ_])}
  books(k,-3.3,LK,LZ_,['#2f4f6f','#7a2a22','#3f6a4a','#2f4f6f','#a07a3a'],.36);
  // 青花瓷瓶與梅枝
  k.p.add(loft([[0,.07,.07,0,0,'#f2f6f8'],[.06,.12,.12,0,0,'#3f6fb0'],[.08,.125,.125,0,0,'#f2f6f8'],[.22,.13,.13,0,0,'#f2f6f8'],[.24,.125,.125,0,0,'#3f6fb0'],[.32,.06,.06,0,0,'#f2f6f8'],[.4,.045,.045,0,0,'#f2f6f8'],[.42,.062,.062,0,0,'#3f6fb0']],24),0,[3.5,LK,LZ_]);
  for(let i=0;i<4;i++){const a=(i-1.5)*.38;k.c.add(cyl(.006,.012,.62,6),'#4a3024',[3.5+Math.sin(a)*.28,LK+.66,LZ_],[0,0,-a]);for(let q=0;q<7;q++)k.c.add(new T.SphereGeometry(.026,7,5),q%3?'#f29ab0':'#d8486a',[3.5+Math.sin(a)*(.2+q*.055)+Math.sin(q*3)*.03,LK+.58+q*.055,LZ_+Math.cos(q*2)*.03])}
  // 燈籠
  for(const[x,z]of[[-6.6,-2],[-1.3,-2],[1.3,-2],[6.6,-2],[-6.6,5.7],[0,5.7],[6.6,5.7]]){hang(k,x,3.6,z);k.e.add(loft([[-.24,.1,.1,0,0,'#e0b24a'],[-.21,.11,.11,0,0,'#d2281e'],[-.1,.22,.22,0,0,'#e8382a'],[0,.25,.25,0,0,'#f04a34'],[.1,.22,.22,0,0,'#e8382a'],[.21,.11,.11,0,0,'#d2281e'],[.24,.1,.1,0,0,'#e0b24a']],14,.02),0,[x,3.36,z]);k.p.add(cyl(.025,.04,.2,8),'#e0b24a',[x,3.02,z])}
  // 角落的大筆與筆筒
  k.p.add(loft([[0,.2,.2,0,0,'#2f4f6f'],[.5,.24,.24,0,0,'#3f6f9a'],[.54,.25,.25,0,0,'#e0b24a']],22),0,[-7.8,0,ZF+.62]);for(let i=0;i<3;i++){k.p.add(cyl(.03,.036,1.35,12),['#7a2a22','#c99a5a','#2f5f4f'][i],[-7.9+i*.11,1.05,ZF+.6+.06*(i%2)],[.04*(i-1),0,-.09*(i-1)]);k.p.add(loft([[0,.045,.045,0,0,'#efe6d2'],[.12,.06,.06,0,0,'#3a3a44'],[.32,.004,.004,0,0,'#101014']],14),0,[-7.9+i*.11+.06*(i-1),1.72,ZF+.6+.06*(i%2)],[.04*(i-1),0,-.09*(i-1)])}
  k.end()} },

{ board:['Fish is swimming. 摸魚進行式','To fish or not to fish?','單字小考：昨天說的，就是今天','I am studying.（騙人的例句）'],plaque:'英語教室',back:'ENGLISH CORNER',cards:['Aa','Bb','Cc','Hi!','OK','?!','Zzz'],tint:'#fff0f4',
 decor(g){const k=kit(g),A=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],C=['#e2445c','#2f86d0','#ffc23a','#3fae6a','#8a56c8'];
  for(const[z,x0,x1]of[[-2,-8,8],[5.7,-8,8]]){for(let i=0;i<24;i++){const u=i/24,v=(i+1)/24,X=q=>x0+(x1-x0)*q,Y=q=>3.72-.34*Math.sin(PI*q);const a=Math.atan2(Y(v)-Y(u),X(v)-X(u));k.p.add(cyl(.006,.006,(x1-x0)/24,4),'#f4f0e4',[X((u+v)/2),Y((u+v)/2),z],[0,0,a+PI/2])}
   cards(g,A,(i,n)=>{const q=(i+.5)/n;return[[x0+(x1-x0)*q,3.72-.34*Math.sin(PI*q)-.2,z],[0,0,0],1]},.42,.42,(x,s,i,w,h)=>{x.fillStyle=C[i%5];x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font=h*.72+'px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText(s,w/2,h*.55)})}
  wallPic(g,poster(512,720,'#1f4f9a',(x,W,H)=>{x.fillStyle='#fff';x.font='74px '+FNT;x.fillText('MIND',W/2,90);x.fillText('THE FISH',W/2,176);x.strokeStyle='#e2382f';x.lineWidth=46;x.beginPath();x.arc(W/2,410,140,0,7);x.stroke();x.fillStyle='#17357a';x.fillRect(40,372,W-80,76);x.fillStyle='#fff';x.font='54px '+FNT;x.fillText('UNDERWATER',W/2,412);x.font='38px '+FNT;x.fillText('下一站：下課',W/2,640)}),1.15,1.62,-7.35,2.1,ZF+.06);frameP(k,-7.35,2.1,1.15,1.62,'#f4f0e4');
  wallPic(g,poster(360,640,'#ffe9a8',(x,W,H)=>{x.fillStyle='#b3123f';x.font='54px '+FNT;x.fillText('KEEP',W/2,110);x.fillText('CALM',W/2,190);x.font='34px '+FNT;x.fillText('AND',W/2,270);x.font='54px '+FNT;x.fillText('SPEAK',W/2,350);x.fillText('ENGLISH',W/2,430);x.font='30px '+FNT;x.fillText('（講中文罰十元）',W/2,540)}),.8,1.42,7.65,1.95,ZF+.06);
  // 字母積木
  const bt=thT(512,128,(x,W,H)=>[...'ABCD'].forEach((s,i)=>{x.fillStyle=C[i];x.fillRect(i*128,0,128,128);x.fillStyle='#fff8e8';x.fillRect(i*128+12,12,104,104);x.fillStyle=C[i];x.font='92px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText(s,i*128+64,70)})),bm=new Mix();[[0,-.32,.14,.1],[1,.02,.14,-.12],[2,.36,.14,.2],[3,.05,.42,.35]].forEach(([n,x,y,r])=>{const q=new T.BoxGeometry(.27,.27,.27),u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,(n+u.getX(i))/4);bm.add(q,'#fff',[.1+x,LK+y,LZ_],[0,r,0])});bm.to(g,Std({map:bt,vertexColors:true,roughness:.6}));
  books(k,-3.3,LK,LZ_,['#1f4f9a','#b3123f','#1f4f9a','#e0b24a'],.42);
  // 鐘塔
  const tw=(x,y,z)=>{k.p.add(rbox(.26,.5,.26,.01),'#c9a566',[x,y+.25,z]);for(let i=0;i<4;i++)k.p.add(rbox(.02,.46,.28,.004),'#a8854a',[x-.1+i*.066,y+.25,z]);k.p.add(rbox(.32,.24,.32,.012),'#d8b878',[x,y+.61,z]);k.p.add(new T.ConeGeometry(.21,.32,4),'#4a5a5a',[x,y+.88,z],[0,PI/4,0]);k.m.add(cyl(.006,.006,.12,6),'#e0b24a',[x,y+1.08,z]);k.e.add(cyl(.1,.1,.02,24),'#fffbe8',[x,y+.61,z-.165],[PI/2,0,0]);k.p.add(rbox(.012,.08,.01,.002),'#222',[x,y+.64,z-.178]);k.p.add(rbox(.06,.012,.01,.002),'#222',[x-.025,y+.61,z-.178])};tw(3.5,LK,LZ_);
  // 紅色電話亭
  {const x=-7.75,z=ZF+.55,R_='#c8202a';k.p.add(rbox(.86,.12,.8,.02),'#7a1018',[x,.06,z]);k.p.add(rbox(.88,.26,.82,.03),R_,[x,2.2,z]);k.p.add(rbox(.76,.1,.7,.04),R_,[x,2.38,z]);for(const a of[-1,1])for(const b of[-1,1])k.p.add(rbox(.08,2.05,.08,.012),R_,[x+a*.38,1.1,z+b*.35]);for(let i=0;i<=5;i++){const y=.42+i*.32;k.p.add(rbox(.7,.03,.03,.005),R_,[x,y,z+.36]);k.p.add(rbox(.03,.03,.64,.005),R_,[x+.39,y,z])}for(const s of[-.13,.13]){k.p.add(rbox(.02,1.62,.03,.004),R_,[x+s,1.22,z+.36]);k.p.add(rbox(.03,1.62,.02,.004),R_,[x+.39,1.22,z+s])}k.p.add(rbox(.7,.34,.03,.006),R_,[x,.28,z+.36]);k.gl.add(new T.BoxGeometry(.72,1.65,.66),'#d8f0fa',[x,1.22,z]);k.p.add(rbox(.24,.36,.1,.02),'#1c1c20',[x,1.35,z-.24]);k.e.add(rbox(.6,.14,.02,.005),'#fffbe8',[x,2.2,z+.415]);wallPic(g,thT(256,56,(c,W,H)=>{c.fillStyle='#fffbe8';c.fillRect(0,0,W,H);c.fillStyle='#22222a';c.font='38px '+FNT;c.textAlign='center';c.textBaseline='middle';c.fillText('TELEPHONE',W/2,31)}),.6,.13,x,2.2,z+.427)}
  k.end()} },

{ board:['證明：摸魚時間 ＝ 上課時間 × 100%','設 x 為魚，求老師的血壓','這題很簡單，我只講一次','已知 1＋1＝魚，試求 魚÷2'],plaque:'唯數不破',back:'數 學 樂 園',cards:['π','△','√','∑','∞','÷','○'],tint:'#eff6ff',
 decor(g){const k=kit(g),so=new Mix(),ed=[];const S=[[new T.IcosahedronGeometry(.3,0),'#ff7a4a'],[new T.BoxGeometry(.42,.42,.42),'#3f9ae0'],[new T.TetrahedronGeometry(.36,0),'#ffc93a'],[new T.OctahedronGeometry(.34,0),'#56c07a'],[new T.DodecahedronGeometry(.3,0),'#b06ae0'],[new T.ConeGeometry(.25,.5,4),'#f0608a'],[new T.TorusKnotGeometry(.18,.055,70,8),'#38c0c8']],W_=[[-6.6,-2],[-1.4,-2],[1.4,-2],[6.6,-2],[-6.6,5.7],[0,5.7],[6.6,5.7]];
  S.forEach(([q,c],i)=>{const[x,z]=W_[i],y=3.18,r=[.4+i,.7*i,.3];hang(k,x,y,z);so.add(q,c,[x,y,z],r);if(i<6){const e=new T.EdgesGeometry(q).attributes.position,m=TR([x,y,z],r,[1.01,1.01,1.01]),v=new T.Vector3();for(let j=0;j<e.count;j++){v.fromBufferAttribute(e,j).applyMatrix4(m);ed.push(v.x,v.y,v.z)}}});so.to(g,Std({vertexColors:true,roughness:.35,flatShading:true}));{const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(ed,3));g.add(new T.LineSegments(q,new T.LineBasicMaterial({color:'#ffffff'})))}
  // 牆上教具：大三角板、量角器
  {const s=new T.Shape([[0,0],[1.35,0],[0,1.35]].map(p=>new T.Vector2(...p)));s.holes.push(new T.Path([[.26,.26],[.72,.26],[.26,.72]].map(p=>new T.Vector2(...p))));const e=new T.ExtrudeGeometry(s,{depth:.03,bevelEnabled:false});k.p.add(e,'#e2a83a',[-8.1,1.55,ZF+.05]);for(let i=1;i<13;i++){k.p.add(rbox(.006,i%5?.05:.09,.006,.001),'#4a3010',[-8.1+i*.1,1.57+(i%5?.01:.03),ZF+.085])}
   const h=new T.Shape();h.absarc(0,0,.62,0,PI);h.lineTo(-.62,0);const o=new T.Path();o.absarc(0,.07,.36,0,PI);h.holes.push(o);k.p.add(new T.ExtrudeGeometry(h,{depth:.03,bevelEnabled:false,curveSegments:26}),'#5fb8e8',[-6.35,2.55,ZF+.05]);for(let i=1;i<18;i++){const a=i*PI/18;k.p.add(rbox(.006,i%3?.05:.09,.006,.001),'#123a5a',[-6.35+Math.cos(a)*.57,2.55+Math.sin(a)*.57,ZF+.085],[0,0,a-PI/2])}}
  wallPic(g,poster(420,620,'#17324a',(x,W,H)=>{x.strokeStyle='rgba(255,255,255,.18)';x.lineWidth=2;for(let i=1;i<10;i++){x.beginPath();x.moveTo(i*W/10,90);x.lineTo(i*W/10,H-90);x.moveTo(20,90+i*(H-180)/10);x.lineTo(W-20,90+i*(H-180)/10);x.stroke()}x.strokeStyle='#fff';x.lineWidth=5;x.beginPath();x.moveTo(20,H/2);x.lineTo(W-20,H/2);x.moveTo(W/2,90);x.lineTo(W/2,H-90);x.stroke();x.strokeStyle='#ffd34d';x.lineWidth=8;x.beginPath();for(let i=0;i<=80;i++){const u=i/80*2-1;x.lineTo(W/2+u*180,H/2-Math.sin(u*6)*110)}x.stroke();x.fillStyle='#fff';x.font='40px '+FNT;x.fillText('魚躍函數',W/2,50);x.fillText('y＝sin 魚',W/2,H-46)}),.86,1.27,7.62,1.95,ZF+.06);frameP(k,7.62,1.95,.86,1.27,'#c9ced2');
  // 算盤
  {const x=.1,y=LK;k.p.add(rbox(1.25,.05,.1,.01),'#5a2f1c',[x,y+.03,LZ_]);k.p.add(rbox(1.25,.05,.1,.01),'#5a2f1c',[x,y+.62,LZ_]);k.p.add(rbox(1.2,.025,.07,.005),'#5a2f1c',[x,y+.43,LZ_]);for(const s of[-1,1])k.p.add(rbox(.05,.64,.1,.01),'#5a2f1c',[x+s*.61,y+.32,LZ_]);for(let i=0;i<11;i++){const X=x-.53+i*.106;k.m.add(cyl(.006,.006,.58,6),'#c9b06a',[X,y+.32,LZ_]);for(let q=0;q<5;q++){const Y=q==4?y+.5+(i%3?0:.05):y+.09+q*.062+(q>(i*7)%5?.06:0);k.p.add(new T.SphereGeometry(.045,8,5),i%3?'#a8432f':'#d9822b',[X,Y,LZ_],undefined,[1,.6,1])}}}
  // π 立牌
  k.e.add(rbox(.5,.09,.12,.03),'#ffd34d',[-3.3,LK+.55,LZ_],[0,0,.05]);k.e.add(rbox(.09,.5,.12,.03),'#ffd34d',[-3.42,LK+.28,LZ_],[0,0,-.06]);k.e.add(rbox(.09,.5,.12,.03),'#ffd34d',[-3.16,LK+.28,LZ_],[0,0,.08]);
  books(k,3.5,LK,LZ_,['#2f6fa8','#d9822b','#4f8a62'],.36);k.p.add(new T.SphereGeometry(.12,20,14),'#f0608a',[3.45,LK+.3,LZ_]);k.p.add(new T.ConeGeometry(.13,.36,24),'#56c07a',[6.3,LK+.18,LZ_]);k.p.add(cyl(.11,.11,.3,24),'#3f9ae0',[-6.3,LK+.15,LZ_]);
  // 角落的巨大鉛筆與直尺
  k.p.add(cyl(.09,.09,1.7,6),'#ffc23a',[-7.9,1.02,ZF+.45],[.06,0,.08]);k.p.add(new T.ConeGeometry(.09,.26,6),'#f0d0a0',[-7.98,2,ZF+.51],[.06,0,.08]);k.p.add(new T.ConeGeometry(.032,.09,6),'#22222a',[-7.99,2.1,ZF+.52],[.06,0,.08]);k.p.add(cyl(.094,.094,.14,6),'#f07a90',[-7.83,.09,ZF+.4],[.06,0,.08]);
  k.p.add(rbox(.2,2,.03,.006),'#e8d49a',[-7.45,1,ZF+.28],[-.1,0,-.05]);for(let i=0;i<19;i++)k.p.add(rbox(i%5?.05:.1,.007,.034,.001),'#3a2a18',[-7.5-.0+(i-9)*.005,.12+i*.095,ZF+.28+(9-i)*.0095],[-.1,0,-.05]);
  k.end()} },

{ board:['臺灣最高峰：玉山；全班最低分：你','洋流帶走魚群，下課帶走學生','等高線越密，老師越氣','請在地圖上標出你神遊到哪裡'],plaque:'環遊世界',back:'世 界 之 窗',cards:['山','河','海','島','雨','風','魚'],tint:'#f3fbe9',
 decor(g){const k=kit(g),land=(x,W,H)=>{const bl=[[.2,.3,.12,.13],[.28,.62,.06,.16],[.5,.28,.06,.08],[.52,.52,.08,.17],[.68,.3,.17,.14],[.84,.68,.07,.07],[.75,.5,.04,.06]];for(const[a,b,c,d]of bl)for(let i=0;i<26;i++){x.fillStyle=['#7fb552','#95c060','#c9b36a'][i%3];x.beginPath();x.ellipse((a+rnd(-c,c)*.7)*W,(b+rnd(-d,d)*.7)*H,c*W*rnd(.15,.4),d*H*rnd(.15,.4),R()*3,0,7);x.fill()}};
  const gt=thT(1024,512,(x,W,H)=>{x.fillStyle='#2f82c4';x.fillRect(0,0,W,H);land(x,W,H);x.fillStyle='#f6fafc';x.fillRect(0,0,W,26);x.fillRect(0,H-34,W,34);x.strokeStyle='rgba(255,255,255,.3)';x.lineWidth=2;for(let i=1;i<12;i++){x.beginPath();x.moveTo(i*W/12,0);x.lineTo(i*W/12,H);x.stroke()}for(let i=1;i<6;i++){x.beginPath();x.moveTo(0,i*H/6);x.lineTo(W,i*H/6);x.stroke()}}),gm=Std({map:gt,roughness:.35});
  // 落地大地球儀
  const G=new T.Group();G.position.set(-7.55,1.35,ZF+.78);G.rotation.z=-.4;g.add(G);const gb=mesh(sphG,gm,[0,0,0],[.52,.52,.52],G);k.m.add(new T.TorusGeometry(.6,.025,10,48,PI*1.15),'#d9b45a',[-7.55,1.35,ZF+.78],[0,0,-PI/2-.45]);k.p.add(cyl(.05,.07,.62,14),'#6a3a1e',[-7.55,.44,ZF+.78]);k.p.add(cyl(.36,.4,.08,24),'#6a3a1e',[-7.55,.04,ZF+.78]);k.m.add(new T.TorusGeometry(.34,.016,8,32),'#d9b45a',[-7.55,.09,ZF+.78],[PI/2,0,0]);
  wallPic(g,thT(1024,640,(x,W,H)=>{x.fillStyle='#d6ebf4';x.fillRect(0,0,W,H);land(x,W,H*.94);x.strokeStyle='rgba(40,90,130,.28)';x.lineWidth=2;for(let i=1;i<12;i++){x.beginPath();x.moveTo(i*W/12,0);x.lineTo(i*W/12,H);x.stroke()}for(let i=1;i<7;i++){x.beginPath();x.moveTo(0,i*H/7);x.lineTo(W,i*H/7);x.stroke()}x.fillStyle='#fff';x.fillRect(0,H-70,W,70);x.fillStyle='#2f5f86';x.font='44px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText('世界摸魚漁場分布圖',W/2,H-33);x.font='34px '+FNT;for(const[a,b]of[[.4,.45],[.12,.55],[.62,.62],[.9,.42]]){x.fillStyle='#e2382f';x.beginPath();x.arc(a*W,b*H,9,0,7);x.fill();x.fillText('魚',a*W+28,b*H-4)}}),2.25,1.4,-6.85,2.55,ZF+.06);frameP(k,-6.85,2.55,2.25,1.4);
  wallPic(g,poster(400,600,'#fdf6e0',(x,W,H)=>{x.fillStyle='#3a5a3a';x.font='44px '+FNT;x.fillText('等高線',W/2,60);for(let i=0;i<7;i++){x.strokeStyle=['#8a5a2a','#a06a34','#b57e44','#c99658','#d9ae70','#8ab060','#6a9a50'][i];x.lineWidth=5;x.beginPath();for(let a=0;a<=64;a++){const t=a/64*PI*2,r=26+i*22+8*Math.sin(t*3+i*.3);x.lineTo(W/2+Math.cos(t)*r,310+Math.sin(t)*r*1.05)}x.stroke()}x.fillStyle='#c23b2e';x.beginPath();x.moveTo(W/2,296);x.lineTo(W/2-13,322);x.lineTo(W/2+13,322);x.fill();x.font='32px '+FNT;x.fillText('老師的怒氣',W/2,540)}),.84,1.26,7.62,1.95,ZF+.06);
  // 山脈模型
  {const q=new T.PlaneGeometry(1.5,.36,44,14);q.rotateX(-PI/2);const p=q.attributes.position,c=[],K=new T.Color();for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),e=Math.min(1,(.75-Math.abs(x))*5)*Math.min(1,(.18-Math.abs(z))*14);const y=Math.max(0,e)*(.1+.2*Math.exp(-((x+.3)**2)*18)+.38*Math.exp(-((x-.18)**2)*22)+.04*Math.sin(x*31+z*20)+.03*Math.cos(x*53));p.setY(i,y);K.set(y<.06?'#4f94c4':y<.14?'#8ab55a':y<.24?'#5f8a48':y<.36?'#9a7a54':'#ffffff');c.push(K.r,K.g,K.b)}q.setAttribute('color',new T.Float32BufferAttribute(c,3));q.computeVertexNormals();k.c.add(q,0,[.1,LK+.05,LZ_]);k.p.add(rbox(1.56,.06,.4,.012),'#6a4326',[.1,LK+.03,LZ_])}
  // 方向指標
  {const x=3.5;k.p.add(cyl(.02,.025,.95,10),'#6a4326',[x,LK+.47,LZ_]);[['#d9822b',.8,.12],['#3f8ac0',.62,-.14],['#4f9a5a',.44,.1]].forEach(([c,y,o])=>{k.p.add(rbox(.5,.13,.03,.01),c,[x+o,LK+y,LZ_-.03]);k.p.add(new T.ConeGeometry(.092,.12,4),c,[x+o+Math.sign(o)*.3,LK+y,LZ_-.03],[0,0,-Math.sign(o)*PI/2],[1,1,.23])})}
  mesh(sphG,gm,[-3.3,LK+.27,LZ_],[.19,.19,.19],g);k.m.add(new T.TorusGeometry(.22,.012,8,30,PI*1.1),'#d9b45a',[-3.3,LK+.27,LZ_],[0,0,-PI/2]);k.p.add(cyl(.09,.12,.05,18),'#6a3a1e',[-3.3,LK+.025,LZ_]);
  books(k,6.3,LK,LZ_,['#4f8a62','#c9b36a','#2f5f86'],.36);
  // 雲與熱氣球
  for(const[x,z]of[[-6.6,-2],[6.6,-2],[-6.6,5.7],[6.6,5.7]]){hang(k,x,3.4,z);for(let i=0;i<6;i++)k.c.add(new T.SphereGeometry(.17,12,8),'#ffffff',[x-.32+i*.13,3.3+.09*Math.sin(i*1.3+.4),z+.05*Math.cos(i*2)],undefined,[1,.85,.8])}
  for(const[x,z,c]of[[-1.4,-2,'#e2564a'],[1.4,-2,'#f0b83a'],[0,5.7,'#4f9ad0']]){hang(k,x,3.6,z);k.c.add(loft([[-.3,.07,.07,0,0,'#fff4dc'],[-.16,.2,.2,0,0,c],[0,.27,.27,0,0,'#fff4dc'],[.14,.24,.24,0,0,c],[.27,.1,.1,0,0,c]],16,.03),0,[x,3.4,z]);k.p.add(rbox(.12,.09,.12,.015),'#8a5a30',[x,2.94,z]);for(const s of[-1,1])k.p.add(cyl(.004,.004,.14,4),'#6a4326',[x+s*.05,3.04,z])}
  k.end();themeUpdF=t=>{gb.rotation.y=t*.25}} },

{ board:['權利：下課十分鐘；義務：寫作業','投票請蓋章，摸魚請低調','依校規第八條，摸魚者褫奪下課權','少數服從多數，全班服從老師'],plaque:'公平正義',back:'公 民 廣 場',cards:['法','票','權','責','公','平','魚'],tint:'#fbf1ff',
 decor(g){const k=kit(g),V='#7a3fb0';
  // 圈票處
  {const x=-7.6,z=ZF+.6;for(const s of[-1,1])k.p.add(rbox(.05,1.9,.95,.01),'#e8e4ee',[x+s*.52,.95,z]);k.p.add(rbox(1.1,.06,.98,.01),'#e8e4ee',[x,1.92,z]);k.p.add(rbox(1,.05,.5,.01),'#c9a06a',[x,.95,z-.2]);k.p.add(rbox(1.1,.26,.04,.01),V,[x,1.78,z+.48]);const c=new T.PlaneGeometry(.98,1.2,40,1),p=c.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*52)*.035);c.computeVertexNormals();const cm=new T.Mesh(c,Std({color:'#5b8fd0',side:T.DoubleSide,roughness:.95}));cm.position.set(x,1.1,z+.42);cm.castShadow=true;g.add(cm);wallPic(g,thT(256,64,(q,W,H)=>{q.fillStyle=V;q.fillRect(0,0,W,H);q.fillStyle='#fff';q.font='46px '+FNT;q.textAlign='center';q.textBaseline='middle';q.fillText('圈　票　處',W/2,35)}),1,.24,x,1.78,z+.503)}
  // 投票箱
  {const x=.1;k.p.add(rbox(.66,.52,.36,.02),'#d8232a',[x,LK+.26,LZ_]);k.p.add(rbox(.7,.06,.4,.015),'#a8141a',[x,LK+.53,LZ_]);k.p.add(rbox(.34,.012,.05,.003),'#1a0a0a',[x,LK+.563,LZ_]);k.p.add(rbox(.2,.24,.006,.001),'#fffdf4',[x,LK+.64,LZ_],[.08,.1,.12]);k.m.add(rbox(.1,.12,.04,.012),'#d9b45a',[x,LK+.46,LZ_-.2]);wallPic(g,thT(256,160,(q,W,H)=>{q.fillStyle='#d8232a';q.fillRect(0,0,W,H);q.fillStyle='#fff';q.font='66px '+FNT;q.textAlign='center';q.textBaseline='middle';q.fillText('投票箱',W/2,60);q.font='30px '+FNT;q.fillText('一人一票　魚也一票',W/2,122)}),.56,.34,x,LK+.24,LZ_-.186,PI)}
  // 天平
  {const x=3.5,y=LK;k.m.add(cyl(.17,.2,.05,24),'#d9b45a',[x,y+.025,LZ_]);k.m.add(cyl(.018,.028,.72,14),'#d9b45a',[x,y+.4,LZ_]);k.m.add(new T.SphereGeometry(.04,14,10),'#d9b45a',[x,y+.79,LZ_]);k.m.add(rbox(.78,.03,.03,.01),'#d9b45a',[x,y+.7,LZ_],[0,0,.1]);for(const s of[-1,1]){const X=x+s*.37,Y=y+.7+s*.037;for(let i=0;i<3;i++){const a=i*2.09;k.m.add(cyl(.003,.003,.32,4),'#b9933a',[X+Math.cos(a)*.055,Y-.15,LZ_+Math.sin(a)*.055],[-Math.sin(a)*.35,0,Math.cos(a)*.35])}k.m.add(loft([[-.05,.03,.03,0,0,'#d9b45a'],[-.02,.11,.11,0,0,'#d9b45a'],[0,.13,.13,0,0,'#e8c870']],22),0,[X,Y-.3,LZ_])}k.c.add(new T.SphereGeometry(.05,12,8),'#ff8a3a',[x-.37,y+.4,LZ_],undefined,[1.4,.7,.6]);k.c.add(new T.ConeGeometry(.04,.07,4),'#ff8a3a',[x-.46,y+.4,LZ_],[0,0,-PI/2],[1,1,.4])}
  books(k,-3.3,LK,LZ_,['#7a1c22','#23324a','#7a1c22','#2f5a3a','#23324a'],.42);
  // 法槌
  k.p.add(cyl(.12,.13,.05,24),'#5a2f1a',[6.3,LK+.025,LZ_]);k.p.add(cyl(.075,.075,.22,20),'#8a4a24',[6.3,LK+.13,LZ_],[0,0,PI/2]);for(const s of[-1,1])k.m.add(cyl(.078,.078,.02,20),'#d9b45a',[6.3+s*.07,LK+.13,LZ_],[0,0,PI/2]);k.p.add(cyl(.014,.018,.34,10),'#8a4a24',[6.3,LK+.2,LZ_-.15],[-1.1,0,0]);
  const ban=thT(512,768,(q,W,H)=>[['公正','依法行政'],['自由','下課自由']].forEach(([a,b],i)=>{const X=i*256;q.fillStyle=i?'#23406a':V;q.fillRect(X,0,256,H);q.strokeStyle='#e8c870';q.lineWidth=8;q.strokeRect(X+16,16,224,H-32);q.fillStyle='#ffe9b0';vtext(q,a,X+128,170,120);q.fillStyle='#fff';vtext(q,b,X+128,470,54)}));
  const bn=new Mix();for(const[x,i]of[[7.65,0]]){const q=new T.PlaneGeometry(.75,2.2),u=q.attributes.uv;for(let j=0;j<4;j++)u.setX(j,(i+u.getX(j))/2);bn.add(q,'#fff',[x,2,ZF+.06]);k.m.add(cyl(.02,.02,.9,10),'#d9b45a',[x,3.12,ZF+.07],[0,0,PI/2])}
  for(const[x,z,i]of[[-6.6,-2,1],[-1.4,-2,0],[1.4,-2,1],[6.6,-2,0],[-6.6,5.7,0],[0,5.7,1],[6.6,5.7,0]])for(const f of[0,PI]){const q=new T.PlaneGeometry(.5,.75),u=q.attributes.uv;for(let j=0;j<4;j++)u.setX(j,(i+u.getX(j))/2);bn.add(q,'#fff',[x,3.35,z+(f?-.006:.006)],[0,f,0]);if(!f){k.m.add(cyl(.012,.012,.6,8),'#d9b45a',[x,3.73,z],[0,0,PI/2]);hang(k,x,3.73,z)}}bn.to(g,Std({map:ban,vertexColors:true,roughness:.9}));
  wallPic(g,poster(512,512,'#fff8ee',(x,W,H)=>{x.fillStyle=V;x.font='52px '+FNT;x.fillText('選舉公報',W/2,60);[['1 號','吳郭魚','政見：天天下課'],['2 號','黑鮪魚','政見：廢除小考']].forEach(([a,b,c],i)=>{const y=120+i*186;x.fillStyle=i?'#d9ecf8':'#ffe4cf';x.fillRect(36,y,W-72,168);x.fillStyle='#c23b2e';x.font='40px '+FNT;x.fillText(a,100,y+44);x.fillStyle=i?'#16365c':'#7d8c94';x.beginPath();x.ellipse(100,y+110,44,22,0,0,7);x.moveTo(60,y+110);x.lineTo(34+10,y+88);x.lineTo(44,y+132);x.fill();x.fillStyle='#2a2430';x.font='50px '+FNT;x.fillText(b,310,y+56);x.font='34px '+FNT;x.fillText(c,310,y+120)})}),1.05,1.05,-6.2,2.55,ZF+.06);frameP(k,-6.2,2.55,1.05,1.05,'#d9b45a');
  k.end()} },

{ board:['H₂O ＋ 魚 → 魚湯','守則：不准喝、不准聞、不准摸','爆炸前請先舉手','催化劑：只會讓你更快被罵'],plaque:'小心爆炸',back:'實 驗 紀 錄',cards:['H','O','Na','Cl','Fe','Au','魚'],tint:'#f0fff4',
 decor(g){const k=kit(g),L=new Mix(),fl=(x,y,z,c,s=1)=>{k.gl.add(FLG,'#bfe4ee',[x,y+.11*s,z],undefined,[s,s,s]);L.add(FLL,c,[x,y+.11*s,z],undefined,[s,s,s])},tb=(x,y,z,c,h=.3)=>{k.gl.add(cyl(.032,.032,h,12),'#e8fbff',[x,y+h/2,z]);L.add(cyl(.026,.026,h*.6,12),c,[x,y+h*.32,z])},C=['#54e03a','#e84ad8','#ffb52a','#3ac0ff','#ff5a4a'];
  // 器材櫃
  {const x=-7.6,z=ZF+.42,w=1.25;for(const s of[-1,1])k.p.add(rbox(.05,2.2,.5,.01),'#dfe8ea',[x+s*w/2,1.1,z]);k.p.add(rbox(w+.05,.05,.5,.01),'#dfe8ea',[x,2.2,z]);k.p.add(rbox(w,2.2,.03,.005),'#cfdadd',[x,1.1,z-.24]);k.p.add(rbox(w,.55,.5,.01),'#6f97a4',[x,.28,z]);k.m.add(rbox(.12,.02,.03,.006),'#e8eef0',[x-.1,.42,z+.27]);k.m.add(rbox(.12,.02,.03,.006),'#e8eef0',[x+.1,.42,z+.27]);for(const y of[.58,1.12,1.66])k.p.add(rbox(w-.05,.03,.46,.005),'#eef4f5',[x,y,z]);for(let r=0;r<3;r++)for(let i=0;i<4;i++){const X=x-.44+i*.29,Y=.6+r*.54;(i+r)%3==2?(tb(X-.05,Y,z,C[(i+r)%5]),tb(X+.05,Y,z,C[(i+r+2)%5],.36)):fl(X,Y,z,C[(i*2+r)%5],1.15)}k.gl.add(new T.BoxGeometry(w-.05,1.58,.015),'#d8f0fa',[x,1.4,z+.25])}
  // 週期表
  wallPic(g,thT(1024,600,(x,W,H)=>{x.fillStyle='#f8fbff';x.fillRect(0,0,W,H);x.fillStyle='#23405a';x.font='50px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText('元素週期表（魚類版）',W/2,46);const E=['H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca'],cw=W/18.6,ch=62;let n=0;for(let r=0;r<7;r++)for(let c=0;c<18;c++){if((r==0&&c>0&&c<17)||(r>0&&r<3&&c>1&&c<12))continue;x.fillStyle=['#ffb3a0','#ffd98a','#bfe3a0','#a8dcf0','#d3bdf0'][c<2?0:c<12?1:c<15?2:c<17?3:4];x.fillRect(14+c*cw,90+r*ch,cw-4,ch-4);x.fillStyle='#23303a';x.font='26px '+FNT;x.fillText(E[n]||(n%7==3?'魚':'·'),14+c*cw+cw/2-2,90+r*ch+ch/2-1);n++}}),2.1,1.23,-6.85,3.05,ZF+.06);
  wallPic(g,poster(400,440,'#ffd21f',(x,W,H)=>{x.fillStyle='#1a1a1a';x.beginPath();x.moveTo(W/2,46);x.lineTo(W-60,290);x.lineTo(60,290);x.fill();x.fillStyle='#ffd21f';x.fillRect(W/2-13,120,26,100);x.beginPath();x.arc(W/2,252,15,0,7);x.fill();x.fillStyle='#1a1a1a';x.font='56px '+FNT;x.fillText('小心老師',W/2,360)}),.8,.88,7.62,2.1,ZF+.06);
  // 蒸餾裝置
  {const x=.1;k.p.add(rbox(1.2,.04,.34,.01),'#4a5258',[x,LK+.02,LZ_]);for(const s of[-.42,.42]){k.m.add(cyl(.01,.01,.72,8),'#c9d0d4',[x+s,LK+.38,LZ_+.05]);k.m.add(rbox(.16,.014,.014,.004),'#c9d0d4',[x+s*.8,LK+.52,LZ_+.03])}fl(x-.34,LK+.22,LZ_,'#54e03a',1.5);k.p.add(cyl(.05,.07,.14,14),'#3a6fb0',[x-.34,LK+.11,LZ_]);L.add(new T.ConeGeometry(.03,.1,8),'#ffb52a',[x-.34,LK+.21,LZ_]);k.gl.add(new T.TubeGeometry(new T.CatmullRomCurve3([[-.34,.56,0],[-.2,.72,0],[0,.62,0],[.2,.48,0],[.34,.42,0]].map(v=>new T.Vector3(...v))),30,.02,8),'#e8fbff',[x,LK,LZ_]);for(let i=0;i<16;i++){const a=i*.9;L.add(new T.SphereGeometry(.012,6,5),'#54e03a',[x-.06+i*.018,LK+.65-i*.0125+.03*Math.sin(a),LZ_+.03*Math.cos(a)])}fl(x+.38,LK+.04,LZ_,'#ffb52a',1.35)}
  fl(-3.55,LK,LZ_,'#e84ad8',1.4);fl(-3.2,LK,LZ_,'#3ac0ff',1.1);fl(6.2,LK,LZ_,'#ff5a4a',1.5);fl(-6.3,LK,LZ_,'#54e03a',1.4);k.p.add(rbox(.62,.03,.14,.006),'#b98a54',[3.5,LK+.18,LZ_]);k.p.add(rbox(.62,.03,.14,.006),'#b98a54',[3.5,LK+.02,LZ_]);for(const s of[-1,1])k.p.add(rbox(.03,.2,.14,.006),'#b98a54',[3.5+s*.3,LK+.1,LZ_]);for(let i=0;i<6;i++)tb(3.28+i*.09,LK+.03,LZ_,C[i%5],.32);
  // 分子模型
  const mol=(x,z,A,B)=>{hang(k,x,3.4,z);const p=A.map(a=>[x+a[0],3.22+a[1],z+a[2],a[3],a[4]]);for(const[a,b,c,c1,r]of p)k.p.add(new T.SphereGeometry(r,16,12),c1,[a,b,c]);for(const[i,j]of B){const a=new T.Vector3(...p[i]),b=new T.Vector3(...p[j]),d=b.clone().sub(a),e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));k.p.add(cyl(.022,.022,d.length(),8),'#e8e8e4',a.add(b).multiplyScalar(.5).toArray(),[e.x,e.y,e.z])}},R1='#e2382f',W1='#ffffff',K1='#33363c',B1='#3a7ad8';
  const w2=[[[0,0,0,R1,.15],[-.24,-.17,0,W1,.1],[.24,-.17,0,W1,.1]],[[0,1],[0,2]]],me=[[[0,0,0,K1,.14],[0,.27,0,W1,.09],[.25,-.1,0,W1,.09],[-.13,-.1,.22,W1,.09],[-.13,-.1,-.22,W1,.09]],[[0,1],[0,2],[0,3],[0,4]]],bz=[[0,1,2,3,4,5].map(i=>[Math.cos(i*PI/3)*.27,Math.sin(i*PI/3)*.27,0,i%2?K1:B1,.09]),[0,1,2,3,4,5].map(i=>[i,(i+1)%6])];[[-6.6,-2,w2],[-1.4,-2,bz],[1.4,-2,me],[6.6,-2,w2],[-6.6,5.7,me],[0,5.7,bz],[6.6,5.7,w2]].forEach(([x,z,m])=>mol(x,z,...m));
  const lm=selfGlow(Std({vertexColors:true,emissive:'#ffffff',emissiveIntensity:.5,roughness:.3}));L.to(g,lm,false);
  k.end();themeUpdF=t=>{lm.emissiveIntensity=.5+.15*Math.sin(t*2.3)}} },

{ board:['地球是圓的，你的分數也是圓的','流星來了快許願：不要點到我','芮氏規模七：老師拍桌','恐龍滅絕原因：上課睡覺'],plaque:'仰望星空',back:'地 球 日 誌',cards:['日','月','星','岩','雲','震','魚'],tint:'#eef2ff',
 decor(g){const k=kit(g),PL=[['#ffb62a',.36,0,5.7],['#b9a08a',.1,-1.3,-2],['#e8c070',.15,1.3,-2],['#3f8fd8',.18,-6.6,-2],['#d8603a',.14,6.6,-2],['#d9a878',.28,-6.6,5.7],['#e8d29a',.23,6.6,5.7]];
  const pt=thT(896,128,(x,W,H)=>PL.forEach(([c],i)=>{const X=i*128;x.save();x.beginPath();x.rect(X,0,128,H);x.clip();x.fillStyle=c;x.fillRect(X,0,128,H);const K=new T.Color(c);for(let j=0;j<(i==3?14:12);j++){const q=K.clone().offsetHSL(0,0,rnd(-.12,.12));x.fillStyle=i==3?(j%2?'#6fb04a':'#f4f8fb'):'#'+q.getHexString();x.globalAlpha=.7;if(i==3){x.beginPath();x.ellipse(X+R()*128,R()*H,rnd(8,24),rnd(6,14),R()*3,0,7);x.fill()}else x.fillRect(X,j*H/12+rnd(-3,3),128,rnd(4,12))}x.restore()})),pm=new Mix();
  PL.forEach(([c,r,x,z],i)=>{const q=new T.SphereGeometry(r,26,18),u=q.attributes.uv;for(let j=0;j<u.count;j++)u.setX(j,(i+.02+.96*u.getX(j))/7);const y=3.2;hang(k,x,y+r,z);if(i)pm.add(q,'#fff',[x,y,z],[0,i,.2]);else{const s=mesh(q,Std({color:'#ffb62a',emissive:'#ff9a1a',emissiveIntensity:1,map:null}),[x,y,z],null,g,false)}if(i==6)for(const[a,b]of[[.32,.4],[.42,.47]]){const rg=new T.RingGeometry(a,b,48);k.c.add(rg,'#d8c08a',[x,y,z],[PI/2+.4,.2,0]);k.c.add(rg,'#d8c08a',[x,y,z],[-PI/2+.4,-.2,0])}if(i==3){k.c.add(new T.SphereGeometry(.05,12,8),'#dcdcd8',[x+.32,y+.08,z])}});pm.to(g,Std({map:pt,vertexColors:true,roughness:.7}));
  // 星圖
  wallPic(g,thT(1024,700,(x,W,H)=>{const q=x.createRadialGradient(W/2,H/2,20,W/2,H/2,W*.6);q.addColorStop(0,'#26346e');q.addColorStop(1,'#0c1230');x.fillStyle=q;x.fillRect(0,0,W,H);for(let i=0;i<420;i++){x.fillStyle=`rgba(255,255,255,${rnd(.2,1)})`;x.beginPath();x.arc(R()*W,R()*H,rnd(.6,2.6),0,7);x.fill()}const cs=(pts,n,tx,ty)=>{x.strokeStyle='rgba(150,190,255,.8)';x.lineWidth=3;x.beginPath();pts.forEach(p=>x.lineTo(...p));x.stroke();x.fillStyle='#fff6c8';for(const p of pts){x.beginPath();x.arc(...p,7,0,7);x.fill()}x.fillStyle='#bcd4ff';x.font='34px '+FNT;x.textAlign='center';x.fillText(n,tx,ty)};cs([[120,160],[190,130],[260,150],[330,190],[350,270],[450,280],[470,200],[340,190]],'北斗七魚',270,330);cs([[640,430],[720,380],[830,390],[900,440],[830,500],[720,500],[640,440],[580,380],[580,500],[640,440]],'雙魚座',750,580);cs([[180,480],[260,560],[340,470],[420,570],[500,480]],'瞌睡座',340,640);x.fillStyle='#fff';x.font='46px '+FNT;x.fillText('今晚看得到的星空',W*.68,90)}),2.2,1.5,-6.85,2.6,ZF+.06);frameP(k,-6.85,2.6,2.2,1.5,'#2b2f45');
  wallPic(g,poster(400,620,'#fbf4e2',(x,W,H)=>{x.fillStyle='#5a3a20';x.font='46px '+FNT;x.fillText('地層剖面',W/2,56);[['#7fae5a','草皮'],['#a8794a','表土'],['#c9a068','砂岩'],['#8f8a80','頁岩'],['#6a5a50','化石魚'],['#d8582a','岩漿']].forEach(([c,s],i)=>{x.fillStyle=c;x.beginPath();x.moveTo(30,100+i*80);for(let q=0;q<=10;q++)x.lineTo(30+q*34,100+i*80+10*Math.sin(q+i));x.lineTo(W-30,190+i*80);x.lineTo(30,190+i*80);x.fill();x.fillStyle='#fff';x.font='34px '+FNT;x.fillText(s,W/2,146+i*80)})}),.84,1.3,7.62,1.95,ZF+.06);
  // 火山模型
  k.c.add(loft([[0,.46,.18,0,0,'#5a7a44'],[.1,.38,.165,0,0,'#6a5a48'],[.28,.22,.13,0,0,'#5a4a40'],[.44,.12,.09,0,0,'#4a3a34'],[.46,.09,.07,0,0,'#ff6a2a'],[.42,.05,.04,0,0,'#ffb02a']],26,.05),0,[.1,LK,LZ_]);k.e.add(cyl(.08,.08,.02,16),'#ff7a2a',[.1,LK+.455,LZ_],undefined,[1,1,.75]);for(let i=0;i<3;i++)k.e.add(rbox(.03,.3,.02,.008),'#ff6a2a',[.02+i*.09,LK+.3,LZ_-.115-.0*i],[-.42,0,(1-i)*-.35]);for(let i=0;i<7;i++)k.c.add(new T.SphereGeometry(.07+.012*i,10,8),'#d9d5cf',[.1+Math.sin(i*2)*.05,LK+.54+i*.055,LZ_+Math.cos(i*2)*.03]);
  // 水晶與岩石
  const rk=new Mix();const cr=(x,y,z,c,s=1)=>{for(let i=0;i<7;i++){const a=i*2.4,h=(.18+.2*((i*7)%4)/3)*s;rk.add(cyl(.028*s,.034*s,h,6),c,[x+Math.sin(a)*.07*s,y+h/2,z+Math.cos(a)*.05*s],[Math.cos(a)*.28,0,-Math.sin(a)*.3]);rk.add(new T.ConeGeometry(.028*s,.06*s,6),c,[x+Math.sin(a)*(.07*s+h*.29),y+h*.97+.02*s,z+Math.cos(a)*(.05*s+h*.27)],[Math.cos(a)*.28,0,-Math.sin(a)*.3])}};cr(-3.35,LK,LZ_,'#a86ae8',1.1);cr(3.5,LK,LZ_,'#4ac0e0',1.1);cr(6.3,LK,LZ_,'#f090b8',.9);
  for(const[x,z,s,c]of[[-8,ZF+.6,.42,'#8a7a68'],[-7.45,ZF+.5,.28,'#6f6a66'],[-7.7,ZF+.95,.17,'#a08a6a'],[8,ZF+.45,.22,'#7a6a5c']])rk.add(new T.IcosahedronGeometry(s,1),c,[x,s*.55,z],[x,z,s],[1.1,.8,.9]);cr(-7.95,.55,ZF+.6,'#7ad8f0',1.5);rk.to(g,Std({vertexColors:true,flatShading:true,roughness:.35,metalness:.1,envMapIntensity:1.2}));
  // 望遠鏡
  {const x=-6.75,z=ZF+.62;for(let i=0;i<3;i++){const a=i*2.09+.5;k.p.add(cyl(.018,.022,1.15,8),'#8a5a30',[x+Math.cos(a)*.17,.55,z+Math.sin(a)*.17],[-Math.sin(a)*.3,0,Math.cos(a)*.3])}k.p.add(cyl(.08,.065,.75,20),'#f2f2ee',[x,1.28,z],[1.05,.5,0]);const d=[Math.sin(.5)*Math.sin(1.05),Math.cos(1.05),Math.cos(.5)*Math.sin(1.05)];for(const[t,r]of[[.38,.095],[-.3,.075]])k.p.add(cyl(r,r,.07,20),'#23406a',[x+d[0]*t,1.28+d[1]*t,z+d[2]*t],[1.05,.5,0])}
  k.end()} },

{ board:['牛頓第一定律：摸魚者恆摸魚','F ＝ m a，老師的手刀除外','作用力 ＝ 反作用力，打魚也會痛','摩擦力不足，導致成績下滑'],plaque:'力量至上',back:'力 與 運 動',cards:['F','m','a','v','g','E','魚'],tint:'#fffbe6',
 decor(g){const k=kit(g);
  // 牛頓擺（會動）
  const N=[];{const x=.1,y=LK,z=LZ_;k.p.add(rbox(1,.06,.34,.015),'#2a2c32',[x,y+.03,z]);for(const a of[-1,1])for(const b of[-1,1])k.m.add(cyl(.012,.012,.7,8),'#d8dee2',[x+a*.44,y+.4,z+b*.13]);for(const b of[-1,1])k.m.add(cyl(.012,.012,.9,8),'#d8dee2',[x,y+.75,z+b*.13],[0,0,PI/2]);const m=METAL('#e4eaee'),bg=(()=>{const q=new Mix();q.add(new T.SphereGeometry(.068,20,14),'#fff',[0,-.5,0]);for(const b of[-1,1])q.add(cyl(.002,.002,.52,4),'#888',[0,-.25,b*.065],[b*.255,0,0]);return q.geo()})();for(let i=0;i<5;i++){const q=new T.Group();q.position.set(x-.272+i*.136,y+.75,z);const e=new T.Mesh(bg,m);e.castShadow=true;q.add(e);g.add(q);N.push(q)}}
  // 保齡球與球瓶
  {const c=['#2a4fd0','#d0282e','#1f1f26'],b=(x,y,z,r,q)=>{k.p.add(new T.SphereGeometry(r,24,18),q,[x,y,z]);for(let i=0;i<3;i++)k.p.add(cyl(.014,.014,.02,8),'#0a0a0c',[x-.03+.03*i,y+r*.95-(i==1?0:.004),z+(i==1?.03:-.01)])},pn=(x,y,z,s)=>k.p.add(loft([[0,.05,.05,0,0,'#fbfaf6'],[.12,.078,.078,0,0,'#fbfaf6'],[.24,.05,.05,0,0,'#fbfaf6'],[.27,.04,.04,0,0,'#d0282e'],[.29,.038,.038,0,0,'#fbfaf6'],[.31,.038,.038,0,0,'#d0282e'],[.35,.046,.046,0,0,'#fbfaf6'],[.41,.03,.03,0,0,'#fbfaf6']],18),0,[x,y,z],undefined,[s,s,s]);
   k.p.add(rbox(1.1,.08,.5,.02),'#6a4326',[-7.6,.34,ZF+.5]);k.p.add(rbox(1.1,.08,.5,.02),'#6a4326',[-7.6,.94,ZF+.5]);for(const s of[-1,1])k.p.add(rbox(.07,1.1,.5,.02),'#6a4326',[-7.6+s*.55,.55,ZF+.5]);for(let i=0;i<3;i++){b(-7.95+i*.35,.54,ZF+.5,.16,c[i]);b(-7.95+i*.35,1.14,ZF+.5,.16,c[(i+1)%3])}for(let i=0;i<3;i++)pn(-3.5+i*.2,LK,LZ_+(i%2?.07:-.04),1.05);b(-3.85,LK+.15,LZ_,.15,'#2a4fd0')}
  // 斜面、砝碼、磁鐵
  {const s=new T.Shape([[0,0],[.8,0],[0,.42]].map(p=>new T.Vector2(...p))),e=new T.ExtrudeGeometry(s,{depth:.26,bevelEnabled:false});k.p.add(e,'#d9a04a',[3.1,LK,LZ_-.13]);k.p.add(rbox(.16,.12,.16,.015),'#3f8ac0',[3.42,LK+.31,LZ_],[0,0,-.483]);const t=new T.TorusGeometry(.13,.045,12,24,PI);k.p.add(t,'#d0282e',[6.3,LK+.22,LZ_]);for(const s of[-1,1]){k.p.add(cyl(.045,.045,.13,14),'#d0282e',[6.3+s*.13,LK+.155,LZ_]);k.p.add(cyl(.046,.046,.08,14),'#eef0f2',[6.3+s*.13,LK+.05,LZ_])}for(let i=0;i<3;i++){k.m.add(cyl(.07-.014*i,.07-.014*i,.15-.03*i,18),'#d9b45a',[-6.5+i*.18,LK+.075-.015*i,LZ_]);k.m.add(new T.SphereGeometry(.026-.004*i,10,8),'#d9b45a',[-6.5+i*.18,LK+.17-.03*i,LZ_])}}
  // 滑輪組、羽毛與鐵球
  for(const[x,z]of[[-6.6,-2],[6.6,5.7]]){hang(k,x,3.66,z,.008);k.m.add(new T.TorusGeometry(.14,.03,10,28),'#c9d0d4',[x,3.52,z]);k.p.add(cyl(.12,.12,.03,24),'#c23b2e',[x,3.52,z],[PI/2,0,0]);for(const s of[-1,1]){k.p.add(cyl(.006,.006,s<0?.42:.26,5),'#e8dcc0',[x+s*.14,3.52-(s<0?.21:.13),z]);k.m.add(cyl(.075,.085,.16,18),s<0?'#6a7278':'#d9b45a',[x+s*.14,3.52-(s<0?.5:.34),z])}}
  for(const[x,z]of[[6.6,-2],[-6.6,5.7],[0,5.7]]){hang(k,x-.22,3.2,z);k.m.add(new T.SphereGeometry(.17,22,16),'#4a4f56',[x-.22,3.18,z]);hang(k,x+.24,3.45,z);const f=new T.SphereGeometry(1,12,10);k.c.add(f,'#ffffff',[x+.24,3.2,z],[0,.3,.25],[.075,.26,.012]);k.c.add(cyl(.005,.005,.62,5),'#d8cdb0',[x+.24,3.16,z],[0,0,.25])}
  for(const x of[-1.4,1.4]){hang(k,x,3.3,-2);for(let i=0;i<3;i++)k.e.add(new T.TorusGeometry(.27,.01,6,40),['#3ac0ff','#ff5a8a','#ffd34d'][i],[x,3.25,-2],[PI/2+i*1.05,i*1.05,0]);k.e.add(new T.SphereGeometry(.07,14,10),'#ff9a2a',[x,3.25,-2])}
  wallPic(g,poster(720,560,'#1d2333',(x,W,H)=>{x.fillStyle='#ffd34d';x.font='130px '+FNT;x.fillText('E＝mc²',W/2,170);x.fillStyle='#fff';x.font='52px '+FNT;x.fillText('能量 ＝ 摸魚 × 光速²',W/2,300);x.strokeStyle='#5fc8ff';x.lineWidth=5;for(let i=0;i<3;i++){x.beginPath();x.ellipse(W/2,440,120,38,i*PI/3,0,7);x.stroke()}x.fillStyle='#ff7a4a';x.beginPath();x.arc(W/2,440,15,0,7);x.fill()}),1.95,1.5,-6.85,2.45,ZF+.06);frameP(k,-6.85,2.45,1.95,1.5,'#c9d0d4');
  wallPic(g,poster(400,600,'#fff4d8',(x,W,H)=>{x.fillStyle='#8a2a1a';x.font='60px '+FNT;x.fillText('劈磚須知',W/2,70);for(let i=0;i<4;i++){x.fillStyle='#b5573a';x.fillRect(70,190+i*62,118,48);x.fillRect(212,190+i*62,118,48)}x.strokeStyle='#ffb52a';x.lineWidth=12;x.beginPath();x.moveTo(200,140);x.lineTo(180,240);x.lineTo(222,310);x.lineTo(188,450);x.stroke();x.fillStyle='#3a2a20';x.font='38px '+FNT;x.fillText('1. 吸氣',W/2,490);x.fillText('2. 喊痛',W/2,545)}),.84,1.26,7.62,1.95,ZF+.06);
  k.end();themeUpdF=t=>{const s=Math.sin(t*3.4);N.forEach((q,i)=>q.rotation.z=i==0?Math.min(0,-s*.6):i==4?Math.max(0,-s*.6):0)}} },

{ board:['秦始皇統一六國，沒有統一便當','背下來就好，不要問為什麼','歷史會重演，你的分數也是','西元前就有人上課摸魚'],plaque:'鑑往知來',back:'歷 史 長 河',cards:['夏','商','周','秦','漢','唐','魚'],tint:'#fff3df',
 decor(g){const k=kit(g),Z='#a8784e',Z2='#8f6340',
  // 兵馬俑像
  sol=(x,z,y=0,s=1)=>{const a=(q,c,p,r,sc)=>{const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion(),new T.Vector3(s,s,s));k.c.add(q.clone().applyMatrix4(TR(p,r,sc)).applyMatrix4(m),c)};a(rbox(.62,.1,.5,.02),'#7a6a58',[0,.05,0]);for(const d of[-1,1])a(loft([[.1,.085,.1,0,0,Z2],[.5,.075,.08,0,0,Z],[.72,.1,.1,0,0,Z]],14),0,[d*.1,0,0]);a(loft([[.62,.23,.17,0,0,Z2],[.8,.2,.15,0,0,Z],[1.05,.2,.14,0,0,Z],[1.3,.23,.14,0,0,Z],[1.42,.1,.09,0,0,Z2]],20,.03),0,[0,0,0]);for(let r=0;r<5;r++)for(let i=0;i<5;i++)a(new T.BoxGeometry(.075,.085,.02),(r+i)%2?'#96683f':'#b58658',[(i-2)*.082,.86+r*.092,.145-Math.abs(i-2)*.012],[0,(i-2)*.2,0]);for(const d of[-1,1]){a(rbox(.17,.07,.2,.03),'#96683f',[d*.25,1.35,0],[0,0,d*-.35]);a(loft([[0,.055,.055,0,0,Z],[-.3,.05,.05,0,0,Z]],12),0,[d*.29,1.32,0]);a(loft([[0,.05,.05,0,0,Z2],[-.26,.04,.04,0,0,Z]],12),0,[d*.29,1.04,0],[d>0?-1.3:-.9,0,0]);a(new T.SphereGeometry(.045,10,8),Z,[d*.29,d>0?.97:.88,d>0?.26:.21])}a(loft([[1.4,.065,.065,0,0,Z],[1.5,.1,.105,0,.01,Z],[1.62,.115,.12,0,0,Z],[1.72,.1,.11,0,0,Z2],[1.76,.06,.07,0,0,Z2]],18),0,[0,0,0]);a(new T.SphereGeometry(.05,10,8),Z2,[.04,1.8,-.03]);for(const d of[-1,1]){a(rbox(.035,.01,.012,.003),'#5a3a24',[d*.042,1.6,.118]);a(rbox(.045,.012,.014,.003),'#5a3a24',[d*.042,1.635,.118],[0,0,d*.15])}a(rbox(.022,.05,.03,.008),Z,[0,1.58,.125]);a(rbox(.075,.014,.012,.004),'#5a3a24',[0,1.535,.115]);k.p.add(cyl(.016*s,.016*s,1.9*s,8),'#5a3422',[x+.29*s,y+.98*s,z+.28*s]);k.m.add(new T.ConeGeometry(.045*s,.24*s,4),'#8ab89a',[x+.29*s,y+2.04*s,z+.28*s],undefined,[1,1,.35])};
  sol(-7.75,ZF+.62);sol(8,ZF+.32,0,.8);sol(6.3,LZ_,LK,.42);sol(-6.3,LZ_,LK,.42);
  // 青銅鼎
  {const x=.1,y=LK,B='#5f8a6e',D='#3f6a54',q=new Mix();q.add(rbox(.66,.34,.3,.02),B,[x,y+.42,LZ_]);q.add(rbox(.72,.05,.34,.012),D,[x,y+.6,LZ_]);for(const a of[-1,1]){for(const b of[-1,1])q.add(cyl(.036,.03,.28,12),D,[x+a*.27,y+.14,LZ_+b*.1]);q.add(new T.TorusGeometry(.075,.02,8,18,PI),D,[x+a*.31,y+.62,LZ_],[0,PI/2,0]);q.add(rbox(.03,.3,.05,.008),D,[x+a*.34,y+.42,LZ_])}for(let i=0;i<4;i++)q.add(new T.TorusGeometry(.045,.01,6,14),'#86b094',[x-.22+i*.147,y+.44,LZ_-.155]);for(let i=0;i<9;i++)q.add(new T.SphereGeometry(.014,6,5),'#86b094',[x-.28+i*.07,y+.54,LZ_-.153]);q.to(g,Std({vertexColors:true,metalness:.55,roughness:.5}))}
  // 竹簡
  {const w=1.15,sl=new Mix(),t=thT(1024,512,(x,W,H)=>{for(let i=0;i<16;i++){x.fillStyle=['#d9b878','#cfa964','#e0c288'][i%3];x.fillRect(i*64,0,62,H);x.fillStyle='#5a3f1c';x.fillRect(i*64+62,0,2,H)}x.fillStyle='#22180c';['天下之魚皆朕','上課睡覺者斬','遲到者築長城','作業未交者戍'].forEach((s,i)=>vtext(x,s,960-i*256,66,58,1.24));x.fillStyle='#8c2f22';for(const y of[24,H-28])x.fillRect(0,y,W,6)});for(let i=0;i<16;i++){const q=new T.BoxGeometry(w*2/16-.008,1,.025),u=q.attributes.uv,p=q.attributes.position;for(let j=0;j<u.count;j++)u.setXY(j,(i+.5+p.getX(j)/(w*2/16))/16,p.getY(j)+.5);sl.add(q,'#fff',[-6.85-w+(i+.5)*w*2/16,2.65,ZF+.07])}sl.to(g,Std({map:t,vertexColors:true,roughness:.7}))}
  wallPic(g,poster(360,900,'#f2e4c4',(x,W,H)=>{x.strokeStyle='#8c2f22';x.lineWidth=8;x.beginPath();x.moveTo(110,90);x.lineTo(110,H-60);x.stroke();[['夏','抓魚'],['商','用魚占卜'],['周','封魚建國'],['秦','統一魚價'],['漢','絲路賣魚'],['唐','吟詩釣魚'],['今','上課摸魚']].forEach(([a,b],i)=>{const y=130+i*108;x.fillStyle='#8c2f22';x.beginPath();x.arc(110,y,34,0,7);x.fill();x.fillStyle='#fff';x.font='42px '+FNT;x.fillText(a,110,y+3);x.fillStyle='#3a2416';x.font='36px '+FNT;x.fillText(b,240,y+3)});x.font='40px '+FNT;x.fillText('摸魚年表',W/2,50)}),.8,2,7.35,2.05,ZF+.06);
  // 陶瓶與卷軸
  k.c.add(loft([[0,.08,.08,0,0,'#8a4a2a'],[.1,.15,.15,0,0,'#a85a34'],[.2,.16,.16,0,0,'#22180f'],[.23,.158,.158,0,0,'#c9753f'],[.34,.09,.09,0,0,'#a85a34'],[.44,.07,.07,0,0,'#a85a34'],[.47,.1,.1,0,0,'#8a4a2a']],24),0,[-3.5,LK,LZ_]);k.p.add(loft([[0,.06,.06,0,0,'#9ac0a8'],[.12,.12,.12,0,0,'#a8d0b8'],[.24,.1,.1,0,0,'#a8d0b8'],[.34,.035,.035,0,0,'#9ac0a8'],[.4,.055,.055,0,0,'#9ac0a8']],22),0,[-3.12,LK,LZ_]);
  for(let i=0;i<5;i++){k.c.add(cyl(.045,.045,.5,14),'#ead9b0',[3.5+(i-1)*.1*(i<3?1:0)+(i>2?(i-3.5)*.1:0),LK+.05+(i>2?.08:0),LZ_],[PI/2,0,0],[1,.7,1]);}for(let i=0;i<3;i++)k.p.add(cyl(.012,.012,.42,8),'#6a2a1c',[3.4+i*.1,LK+.05,LZ_],[PI/2,0,0]);
  // 吊掛：旌旗
  const fl=thT(512,256,(x,W,H)=>[...'秦漢'].forEach((s,i)=>{x.fillStyle=i?'#8c1f1f':'#22222a';x.fillRect(i*256,0,256,H);x.strokeStyle='#d9b45a';x.lineWidth=8;x.strokeRect(i*256+14,14,228,H-28);x.fillStyle='#e8c870';x.font='150px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText(s,i*256+128,H/2+8)})),fm=new Mix();for(const[x,z,i]of[[-6.6,-2,0],[-1.4,-2,1],[1.4,-2,0],[6.6,-2,1],[-6.6,5.7,1],[0,5.7,0],[6.6,5.7,1]]){hang(k,x,3.72,z);k.p.add(cyl(.016,.016,.78,8),'#5a3422',[x,3.72,z],[0,0,PI/2]);for(const f of[0,PI]){const q=new T.PlaneGeometry(.66,.66),u=q.attributes.uv;for(let j=0;j<4;j++)u.setX(j,(i+u.getX(j))/2);fm.add(q,'#fff',[x,3.38,z+(f?-.006:.006)],[0,f,0])}for(let q=0;q<7;q++)k.c.add(new T.ConeGeometry(.03,.09,5),'#d9b45a',[x-.28+q*.093,3.01,z],[PI,0,0])}fm.to(g,Std({map:fl,vertexColors:true,roughness:.9}));
  k.end()} },

{ board:CHALK0,plaque:'專心上課',back:'學 習 園 地',cards:null,tint:'#ffffff',decor(){} }
];
function drawThemeSigns(){const h=THEME[themeI];drawBoard();plaqueT.redo((c,W,H)=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#a52a20');g.addColorStop(1,'#7c1712');c.fillStyle=g;c.fillRect(0,0,W,H);c.font='84px '+FNT;c.textAlign='center';c.textBaseline='middle';[...h.plaque].forEach((s,i,a)=>{c.fillStyle='#4d0c08';c.fillText(s,W*(i+.5)/a.length+3,H/2+7);c.fillStyle='#e9c25a';c.fillText(s,W*(i+.5)/a.length,H/2+4)})});
 backT.redo((c,W,H)=>{c.fillStyle='#b98d5b';c.fillRect(0,0,W,H);speck(c,W,H,5200,['#8f6436','#d9b17c','#a87843'],1,3);c.textAlign='center';c.textBaseline='middle';c.font='58px '+FNT;c.fillStyle='#8c1f18';c.fillText(h.back,W/2,50);['#fbf7ea','#f6dc92','#cfe6ee','#f4c5b4','#d9ebc6','#fbf7ea','#f6dc92'].forEach((k,i)=>{const x=60+i*206,y=100+(i%2)*16,q3=['#d9653a','#3b7fa8','#d9a23a'][i%3];c.save();c.translate(x+90,y+145);c.rotate((i%3-1)*.025);c.shadowColor='rgba(50,25,5,.5)';c.shadowBlur=10;c.shadowOffsetY=5;c.fillStyle=k;c.fillRect(-88,-140,176,280);c.shadowColor='transparent';c.fillStyle=q3;if(!h.cards||h.cards[i]=='魚'){c.beginPath();c.ellipse(0,-50,52,24,0,0,7);c.moveTo(-46,-50);c.lineTo(-80,-76);c.lineTo(-80,-24);c.fill()}else{c.beginPath();c.arc(0,-56,62,0,7);c.fill();c.fillStyle='#fffaf0';c.font=(h.cards[i].length>2?50:h.cards[i].length>1?62:84)+'px '+FNT;c.fillText(h.cards[i],0,-51)}c.fillStyle='#6b6458';for(let q=0;q<6;q++)c.fillRect(-64,22+q*17,q==5?70:128,4);c.fillStyle='#c0392b';c.beginPath();c.arc(0,-130,7,0,7);c.fill();c.restore()})})}
function setTheme(i){themeI=i;const h=THEME[i];if(themeG){const keep=new Set([boxG,sphG,cylG,FLG,FLL]),km=new Set([PAINT,CLOTH,SKIN,HAIR,WALL,TILE,...Object.values(mats)]);themeG.traverse(o=>{if(o.geometry&&!keep.has(o.geometry))o.geometry.dispose();if(o.material&&!km.has(o.material))o.material.dispose()});scene.remove(themeG);for(const t of themeTex)t.dispose()}
 themeTex=[];themeUpdF=null;CHALK.splice(0,CHALK.length,...h.board);WALL.color.set(h.tint);themeG=new T.Group();h.decor(themeG);scene.add(themeG);themeG.traverse(o=>{for(const m of[].concat(o.material||[]))if(!m.isSpriteMaterial&&!m.isShaderMaterial&&!m.isPointsMaterial&&!m.isLineBasicMaterial&&!Object.prototype.hasOwnProperty.call(m,'onBeforeCompile'))gradeOn(m);const m=o.material;if(m&&m.emissive&&!m.userData.ei){m.userData.ei=1;m.emissiveIntensity*=.6}});drawThemeSigns();themeFont&&themeFont.then(()=>{if(themeG&&themeI==i&&!setTheme.ok){setTheme.ok=1;setTheme(i)}})}
// 字型載入完成後，整個主題（含海報）重畫一次
let themeFont=null;
if(FONT0)setTheme.ok=1;else if(document.fonts){const s=[...new Set(THEME.map(h=>[...h.board,h.plaque,h.back,...(h.cards||[]),h.decor.toString()].join('')).join('')+'態反等固液氣免疫作用力重值鐵排掃鐘晴攻血速借滑要用重打撞開壞掉桌椅好去我說下課了嗎陰不定生氣得意急躁笑神聖的一票現在始表決單字拆解地震來啦大裂谷強酸腐蝕混合爆炸兵馬俑聽令烽火連城飛流直三千尺唰叉轟嗤咻硬扛震退蓄滿爆擊瀑煙河墨字刀山裂起怒忙罰立釘住挑釁全班給我站來你是在嗎都快不過了飛舞歸宗太慢桌椅排好去打掃說下課＋背後偷襲打不到正方繞還沒停隆宙風世界台灣日本義大利澳洲巴西美國印度埃及民意沸騰反對抗議表決主聽力測驗過去式昔傾石票表決罰毒蔓爆隕震甲巨球羽擺兵箭烽板擦粉筆瞬專心上課學習園地今日值日生吳郭宇存檔點教室導師國文英數理化地科公民歷史三年二班')].filter(c=>c>'~'||/[\w!?'’.,=]/.test(c)).join('');themeFont=document.fonts.load('40px Huninn',s).catch(()=>{});themeFont.then(()=>setTimeout(()=>{setTheme.ok?drawThemeSigns():setTheme(themeI);setTheme.ok=1},0))}
const themeUpd=t=>themeUpdF&&themeUpdF(t);

/* ---------- 光暈貼圖 ---------- */
const softT=c=>tex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,c+'ff');g.addColorStop(.35,c+'88');g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,w,h)}),halo=(t,s,o=.8)=>{const m=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,opacity:o,depthWrite:false,toneMapped:false}));m.scale.setScalar(s);return m},floorGlow=(t,s,o=.7)=>{const m=new T.Mesh(new T.PlaneGeometry(s,s),new T.MeshBasicMaterial({map:t,transparent:true,opacity:o,depthWrite:false,toneMapped:false}));m.rotation.x=-PI/2;m.position.y=.02;m.renderOrder=2;return m};
const blueT=softT('#6fd8ff'),goldT=softT('#ffd23a');
const signT=(s,bg,fg,f=62,w=512,h=128)=>tex(w,h,(x,W,H)=>{x.fillStyle=bg;x.beginPath();x.roundRect(4,4,W-8,H-8,26);x.fill();x.strokeStyle=fg;x.lineWidth=7;x.beginPath();x.roundRect(12,12,W-24,H-24,20);x.stroke();x.fillStyle=fg;x.font=f+'px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText(s,W/2,H/2+4,W-60)});

/* ---------- 魚缸存檔點：原點在地面中央，正面 +z ---------- */
function mkTank(o={}){const g=new T.Group(),k=kit(g),Y=.72,w=1.1,h=.62,d=.5;
 // 木櫃
 {const m=new Mix();m.add(rbox(1.16,.06,.56,.015),0,[0,.69,0]);m.add(rbox(1.1,.58,.5,.015),0,[0,.38,0]);m.to(g,DWOOD)}for(const s of[-1,1]){k.p.add(rbox(.5,.46,.02,.01),'#8a5a34',[s*.265,.38,.255]);k.m.add(new T.SphereGeometry(.02,10,8),'#d9b45a',[s*.05,.4,.28]);k.p.add(rbox(.08,.09,.46,.01),'#3a2414',[s*.48,.045,0])}
 // 缸體邊框
 for(const y of[Y+.012,Y+h])for(const s of[-1,1]){k.p.add(rbox(w+.03,.03,.025,.006),'#23282d',[0,y,s*d/2]);k.p.add(rbox(.025,.03,d+.03,.006),'#23282d',[s*w/2,y,0])}
 // 底砂、石頭、水草、小城堡
 {const q=new T.PlaneGeometry(w-.03,d-.03,20,10);q.rotateX(-PI/2);const p=q.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,.035+.018*Math.sin(p.getX(i)*9)+.01*Math.sin(p.getZ(i)*17));q.computeVertexNormals();k.c.add(q,'#f0dca8',[0,Y,0]);for(let i=0;i<9;i++)k.c.add(new T.IcosahedronGeometry(.03+.018*(i%3),1),['#8a8f94','#b9a58a','#6f7a84'][i%3],[-.46+i*.115,Y+.05,-.12+.1*Math.sin(i*4)],[i,i,0],[1.2,.8,1]);
  const cs=(x,s)=>{k.c.add(cyl(.045*s,.05*s,.2*s,12),'#c98a7a',[x,Y+.12*s+.02,-.1]);k.c.add(new T.ConeGeometry(.06*s,.09*s,12),'#7a4a9a',[x,Y+.265*s+.02,-.1])};cs(.24,1.1);cs(.36,.8);k.c.add(rbox(.15,.1,.05,.008),'#c98a7a',[.3,Y+.08,-.1]);k.c.add(cyl(.02,.02,.055,10),'#2a1a20',[.3,Y+.07,-.1],[PI/2,0,0])}
 const pl=new Mix();for(let b=0;b<7;b++){const x=[-.45,-.38,-.31,-.05,.02,.46,.41][b],z=[-.12,.05,-.15,-.17,-.12,.08,-.05][b],H=.24+.16*((b*5)%3)/2;const q=new T.PlaneGeometry(.045,H,1,9),p=q.attributes.position;for(let i=0;i<p.count;i++){const u=(p.getY(i)+H/2)/H;p.setX(i,p.getX(i)*(1-u*.8)+.022*Math.sin(u*7+b));p.setZ(i,.02*Math.cos(u*6+b))}q.computeVertexNormals();pl.add(q,b%3?'#3fa84a':'#7acc4a',[x,Y+.04+H/2,z],[0,b,0])}pl.to(g,Std({vertexColors:true,side:T.DoubleSide,roughness:.6,emissive:'#1a5a20',emissiveIntensity:.3}),false);
 k.end();
 // 背板、水、玻璃
 const bk=new T.Mesh(new T.PlaneGeometry(w-.02,h-.03),new T.MeshBasicMaterial({map:mkTank.t||(mkTank.t=tex(256,128,(x,W,H)=>{const q=x.createLinearGradient(0,0,0,H);q.addColorStop(0,'#8fe6ff');q.addColorStop(.5,'#2fa6dc');q.addColorStop(1,'#125a9a');x.fillStyle=q;x.fillRect(0,0,W,H);x.fillStyle='rgba(255,255,255,.14)';for(let i=0;i<6;i++){x.beginPath();x.moveTo(i*46+6,0);x.lineTo(i*46+26,0);x.lineTo(i*46+50,H);x.lineTo(i*46-6,H);x.fill()}})),toneMapped:false,side:T.DoubleSide}));bk.position.set(0,Y+h/2,-d/2+.012);g.add(bk);
 const wt=box(Std({color:'#6fd0f0',emissive:'#1f7ab0',emissiveIntensity:.25,transparent:true,opacity:.2,roughness:.05,depthWrite:false}),[0,Y+h*.44,0],[w-.03,h*.84,d-.03],g,false);wt.renderOrder=3;const sf=plane(w-.03,d-.03,Std({color:'#d8f8ff',transparent:true,opacity:.5,roughness:.05,envMapIntensity:2,depthWrite:false,side:T.DoubleSide}),[0,Y+h*.86,0],[-PI/2,0,0],g);sf.renderOrder=4;
 const gl=box(Std({color:'#eafcff',transparent:true,opacity:.1,roughness:.02,envMapIntensity:2.4,depthWrite:false}),[0,Y+h/2,0],[w,h,d],g,false);gl.renderOrder=5;
 // 燈罩
 rb(Std({color:'#2a3036',roughness:.4}),[0,Y+h+.05,-.08],[w+.02,.06,.26],g,.015);box(new T.MeshBasicMaterial({color:'#e8fbff'}),[0,Y+h+.017,-.08],[w-.12,.008,.18],g,false);
 // 魚
 const fs=[['gold',.24,.2,.38],['koi',.23,.36,-.3],['saury',.2,.29,.55]].map(([id,s,y,sp],i)=>{const m=makeFish(FISH.find(f=>f.id==id));m.setDmg&&m.setDmg(0);m.scale.setScalar(s);m.traverse(q=>q.castShadow=false);g.add(m);return{m,y,sp,ph:i*2.1}});
 const bm=new T.SpriteMaterial({map:mkTank.b||(mkTank.b=tex(64,64,(x)=>{x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=5;x.beginPath();x.arc(32,32,24,0,7);x.stroke();x.fillStyle='rgba(220,250,255,.35)';x.fill();x.fillStyle='#fff';x.beginPath();x.arc(23,23,6,0,7);x.fill()})),transparent:true,depthWrite:false,toneMapped:false}),bs=[];for(let i=0;i<12;i++){const s=new T.Sprite(bm);s.renderOrder=4;g.add(s);bs.push(s)}
 // 光與招牌
 const fg=floorGlow(blueT,2.6,.55);g.add(fg);const hl=halo(blueT,2.1,.32);hl.position.set(0,Y+.3,-.34);g.add(hl);
 const sg=new T.Sprite(new T.SpriteMaterial({map:mkTank.s=mkTank.s||signT('存檔點','#0f5a86','#ffffff',74,384,128),transparent:true,toneMapped:false,depthWrite:false}));sg.scale.set(.66,.22,1);g.add(sg);
 return{g,upd(t){for(const f of fs){const a=t*f.sp+f.ph,c=Math.cos(a),s=Math.sin(a);f.m.position.set(c*.36,Y+f.y+.02*Math.sin(t*1.3+f.ph),s*.1+.03);f.m.rotation.y=Math.atan2(-c*.1*f.sp,-s*.36*f.sp);if(f.m.tail)f.m.tail.rotation.y=Math.sin(t*9+f.ph)*.5}bs.forEach((b,i)=>{const u=(t*(.22+.05*(i%4))+i*.29)%1;b.position.set(-.18+(i%3)*.02+.015*Math.sin(t*5+i)+(i>7?.62:0),Y+.07+u*.46,-.02+.02*(i%2));b.scale.setScalar(.012+.018*u+.004*(i%3))});sg.position.set(0,1.62+.03*Math.sin(t*2.2),0);fg.material.opacity=.5+.12*Math.sin(t*2);hl.material.opacity=.3+.06*Math.sin(t*2)},
 dispose(){g.traverse(q=>{if(q.geometry&&q.geometry!==boxG&&q.geometry!==sphG&&q.geometry!==cylG)q.geometry.dispose()});g.removeFromParent()}}}

/* ---------- 鑰匙：原點在地面，鑰匙浮在約 1 公尺 ---------- */
function mkKey(name){const g=new T.Group(),K=new T.Group();g.add(K);const gm=Std({vertexColors:true,metalness:.75,roughness:.2,emissive:'#ff9a00',emissiveIntensity:.35,envMapIntensity:1.6}),m=new Mix(),c='#ffd23a';
 m.add(new T.TorusGeometry(.115,.032,14,34),c,[0,.24,0]);for(const s of[-1,1])m.add(new T.TorusGeometry(.05,.02,10,20),c,[s*.075,.335,0]);m.add(new T.SphereGeometry(.036,14,10),'#ff5a4a',[0,.24,0]);m.add(cyl(.026,.026,.44,14),c,[0,-.08,0]);for(const y of[.1,.06])m.add(new T.TorusGeometry(.034,.012,8,18),c,[0,y,0],[PI/2,0,0]);m.add(rbox(.13,.05,.035,.008),c,[.07,-.26,0]);m.add(rbox(.1,.045,.035,.008),c,[.055,-.18,0]);m.add(rbox(.03,.05,.036,.006),c,[.125,-.22,0]);m.to(K,gm);
 // 掛牌
 const L=new T.Group();L.position.set(0,-.36,0);g.add(L);const t=signT(name,'#fff4d0','#7a4200',74,Math.max(320,name.length*92+90),128),tw=.24*t.image.width/128,tm=new T.SpriteMaterial({map:t,transparent:true,toneMapped:false}),tg=new T.Sprite(tm);tg.scale.set(tw,.24,1);tg.position.y=.98;L.add(tg);
 const h1=halo(goldT,1.5,.6);h1.position.set(0,1.12,0);h1.renderOrder=-1;g.add(h1);const fg=floorGlow(goldT,1.7,.8);g.add(fg);
 // 光柱，遠處也看得到
 const bt=mkKey.t||(mkKey.t=tex(8,128,(x,W,H)=>{const q=x.createLinearGradient(0,0,0,H);q.addColorStop(0,'rgba(255,214,70,0)');q.addColorStop(1,'rgba(255,214,70,.75)');x.fillStyle=q;x.fillRect(0,0,W,H)})),bm=new T.Mesh(new T.CylinderGeometry(.24,.3,2.9,24,1,true),new T.MeshBasicMaterial({map:bt,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false,toneMapped:false}));bm.position.y=1.45;g.add(bm);
 return{g,upd(t){const y=1.18+.06*Math.sin(t*2.4);K.position.y=y;K.rotation.y=t*2;K.rotation.z=.12;L.position.y=-.36+.06*Math.sin(t*2.4);h1.position.y=y+.08;h1.material.opacity=.5+.15*Math.sin(t*4);bm.material.opacity=.42+.1*Math.sin(t*3);fg.material.opacity=.7+.2*Math.sin(t*4)},dispose(){g.traverse(q=>q.geometry&&q.type=='Mesh'&&q.geometry.dispose());t.dispose();g.removeFromParent()}}}

/* ---------- 下一間教室的門：原點在門底中央，正面 +x ---------- */
function mkDoor(){const g=new T.Group(),k=kit(g),W=1.3,H=2.3,wd=new Mix();
 wd.add(rbox(.06,H,W,.012),0,[-.03,H/2,0]);wd.to(g,DWOOD);
 const fm=Std({color:'#6a4224',roughness:.5,emissive:'#ffb52a',emissiveIntensity:0}),fr=new Mix();for(const s of[-1,1])fr.add(rbox(.14,H+.12,.11,.015),'#fff',[0,(H+.1)/2,s*(W/2+.055)]);fr.add(rbox(.14,.13,W+.24,.015),'#fff',[0,H+.07,0]);fr.to(g,fm);
 // 門板凹板、玻璃窗、門把、鎖
 for(const s of[-1,1]){k.p.add(rbox(.03,.72,.5,.012),'#7d4f2b',[.008,.52,s*.29]);k.p.add(rbox(.02,.58,.38,.01),'#5f3a1e',[.022,.52,s*.29])}
 for(const y of[1.24,2.02])k.p.add(rbox(.05,.05,.86,.008),'#4a2c16',[.015,y,0]);for(const s of[-1,0,1])k.p.add(rbox(.05,.8,.045,.008),'#4a2c16',[.015,1.63,s*.41]);
 const gm=Std({color:'#a9d6e4',emissive:'#ffcf6a',emissiveIntensity:.05,roughness:.06,envMapIntensity:2});box(gm,[.006,1.63,0],[.02,.75,.8],g,false);
 k.m.add(rbox(.02,.26,.09,.01),'#d9b45a',[.012,1.03,.54]);k.m.add(cyl(.014,.014,.08,10),'#d9b45a',[.05,1.08,.54],[0,0,PI/2]);k.m.add(rbox(.03,.028,.17,.012),'#e8c870',[.09,1.08,.47]);k.p.add(cyl(.013,.013,.008,12),'#120a06',[.025,.98,.54],[0,0,PI/2]);k.p.add(rbox(.008,.035,.01,.002),'#120a06',[.025,.962,.54]);k.m.add(rbox(.012,.22,W-.08,.004),'#b9a06a',[.006,.12,0]);k.end();
 // 門牌
 rb('#24513f',[.02,H+.33,0],[.06,.36,1.36],g,.015);const st=tex(512,128,()=>{}),sm=new T.MeshStandardMaterial({map:st,emissive:'#ffffff',emissiveMap:st,emissiveIntensity:.1,roughness:.5}),sp=plane(1.28,.3,sm,[.056,H+.33,0],[0,PI/2,0],g);
 // 有鑰匙：光暈與箭頭
 const on=new T.Group();g.add(on);const hl=new T.Mesh(new T.PlaneGeometry(2.6,3.6),new T.MeshBasicMaterial({map:goldT,transparent:true,opacity:.5,depthWrite:false,toneMapped:false}));hl.rotation.y=PI/2;hl.position.set(.1,1.35,0);on.add(hl);const fg=floorGlow(goldT,2,.8);fg.position.x=.7;on.add(fg);
 const ar=new T.Group();{const s=new T.Shape([[-.09,.3],[.09,.3],[.09,.08],[.22,.08],[0,-.2],[-.22,.08],[-.09,.08]].map(p=>new T.Vector2(...p))),e=new T.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2});e.translate(0,0,-.035);const m=new T.Mesh(e,GLOW('#ffc81e',.7));ar.add(m)}on.add(ar);
 let nm='',op=null,won_=0;const draw=()=>st.redo((x,w,h)=>{x.fillStyle=op?'#8a5200':'#24513f';x.fillRect(0,0,w,h);x.strokeStyle=op?'#fff0a8':'#d8c27a';x.lineWidth=8;x.strokeRect(10,10,w-20,h-20);x.fillStyle=op?'#fff6c8':'#fff8e6';x.font='70px '+FNT;x.textAlign='center';x.textBaseline='middle';x.fillText(nm,w/2-(won_?38:0),h/2+4,w-(won_?130:50));if(won_){x.strokeStyle='#ffd23a';x.lineWidth=13;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(w-104,h/2+2);x.lineTo(w-80,h/2+26);x.lineTo(w-40,h/2-26);x.stroke()}});
 themeFont&&themeFont.then(draw);
 const o={g,set(name,open,w=0){nm=name;op=!!open;won_=w;draw();on.visible=op;fm.emissiveIntensity=op?.55:0;gm.emissiveIntensity=op?.7:.05;sm.emissiveIntensity=op?.75:.1},upd(t){if(!op)return;ar.position.set(.75,2.02+.12*Math.sin(t*4),0);ar.rotation.y=PI/2+.6*Math.sin(t*2);hl.material.opacity=.34+.12*Math.sin(t*3);fg.material.opacity=.6+.2*Math.sin(t*3);fm.emissiveIntensity=.45+.2*Math.sin(t*3)}};o.set('',false);return o}

/* ================================================================
   戰鬥擴充：打擊感、動畫播放、危險區、投射物、各科特色技能
   ================================================================ */
let D=BOSS[9],stage=0,after=0,hs=0,cineT=0,cineLen=1,cineSp=null,pois=0,poisT=0,lev=null,windF=null,tiltR=0,slowZ=0,brn=0,acd=0,dotT=0,pinT=0,pinN=0,pinY=0;
const camK={x:0,y:0,r:0,f:0},hz=[],pjs=[],mobs=[],dyn=[],plumes=[];
const cp=(a,b)=>{const q=[];for(let i=0;i<Math.max(a.length,b.length);i++)q.push(a[i]===undefined?b[i]:a[i]);return q};
const lp=(a,b,k)=>a.map((v,i)=>v+((b[i]||0)-v)*k);
const face_=()=>Math.atan2(P.x-TS.x,P.z-TS.z),dst=()=>Math.hypot(P.x-TS.x,P.z-TS.z)||.01;
const inRoom=(x,z)=>P.x<RX?[clamp(x,-RX+.7,RX-.7),clamp(z,ZF+.7,ZB-1)]:[clamp(x,C0+.4,C1-.4),clamp(z,E0+.6,E1-.6)];

/* ---------- 地理老師的流星錘：鎖鍊用 Verlet 模擬，錘頭有重量，會垂、會拖、會甩 ---------- */
const FL_N=9,FL_L=.84,FL_R=.24,fV=new T.Vector3(),fW=new T.Vector3(),fI=new T.Matrix4(),fQ=new T.Quaternion(),fR=new T.Quaternion(),fY=new T.Vector3(0,1,0);
function flailMk(g,ball){const lk=[];for(let i=0;i<FL_N-2;i++){const m=new Mix();m.add(new T.TorusGeometry(.036,.0115,7,12),i%2?'#8f9aa2':'#c4ccd2',[0,0,0],[0,i%2?PI/2:0,0],[1,1.6,1]);lk.push(m.to(g,PAINT))}
 g.tt=[[0,.42,0],[0,1.2,0]];g.fl={ball,lk,p:null,q:null,ac:0,tw:0,hit:0,gl:null}}
function flailUpdate(dt){const g=eraser2,F=g&&g.fl;if(!F||!tea.g.visible)return;tea.g.updateMatrixWorld(true);const S=tea.g.scale.x,L=FL_L*S/FL_N,r=FL_R*S,ax=fV.set(0,.42,0).applyMatrix4(g.matrixWorld),A=[ax.x,ax.y,ax.z];fW.set(0,1.42,0).applyMatrix4(g.matrixWorld).sub(ax).normalize();const D_=[fW.x,fW.y,fW.z];
 const rest=()=>{F.p=[];F.q=[];for(let i=0;i<=FL_N;i++){const v=[A[0],A[1]-L*i,A[2]];F.p.push(v);F.q.push([...v])}F.a=[...A];F.ac=0};
 if(!F.p||Math.hypot(A[0]-F.a[0],A[1]-F.a[1],A[2]-F.a[2])>1.4)rest();
 const s=fight?B.st:'',M=B.mv,at=s=='wind'?B.t:s=='cast'&&M?Math.abs(B.len-B.t-M.at):9,kick=M&&M.kick;
 // 揮出去的瞬間把錘頭往揮擊方向帶，讓它在打中的時候剛好甩直；大招蓄力時在頭上繞圈
 const fling=!kick&&(at<.17||B.trT>0),whirl=!kick&&!fling&&s=='wind'&&B.len>.6;
 const n=Math.min(8,Math.floor((F.ac=Math.min(F.ac+dt,.07))/(1/120)));F.ac-=n/120;const a0=F.a,c=[TS.x,TS.z],by=tea.g.position.y,P_=F.p,Q_=F.q,e=FL_N;
 for(let k=1;k<=n;k++){const u=k/n,B0=[a0[0]+(A[0]-a0[0])*u,a0[1]+(A[1]-a0[1])*u,a0[2]+(A[2]-a0[2])*u];
  for(let i=1;i<=e;i++){const p=P_[i],q=Q_[i],f=i==e?.996:.985;for(let j=0;j<3;j++){const v=(p[j]-q[j])*f;q[j]=p[j];p[j]+=v}p[1]-=15/14400}
  const b=P_[e];if(fling)for(let j=0;j<3;j++)b[j]+=(B0[j]+D_[j]*L*e-b[j])*.13;
  else if(whirl){F.tw+=.105;b[0]+=(B0[0]+Math.sin(F.tw)*L*e*.8-b[0])*.05;b[1]+=(B0[1]+.18-b[1])*.05;b[2]+=(B0[2]+Math.cos(F.tw)*L*e*.8-b[2])*.05}
  {const x=b[0]-B0[0],y=b[1]-B0[1],z=b[2]-B0[2],l=Math.hypot(x,y,z),m=L*e*.995;if(l>m){const f=m/l;b[0]=B0[0]+x*f;b[1]=B0[1]+y*f;b[2]=B0[2]+z*f}}
  P_[0][0]=B0[0];P_[0][1]=B0[1];P_[0][2]=B0[2];const pull=(o,m)=>{const x=m[0]-o[0],y=m[1]-o[1],z=m[2]-o[2],f=L/(Math.hypot(x,y,z)||1e-4);m[0]=o[0]+x*f;m[1]=o[1]+y*f;m[2]=o[2]+z*f};
  for(let w=0;w<6;w++){for(let i=e-1;i>0;i--)pull(P_[i+1],P_[i]);for(let i=0;i<e-1;i++)pull(P_[i],P_[i+1])}pull(P_[e-1],b)
  for(let i=1;i<=e;i++){const p=P_[i],q=Q_[i],R_=i==e?r:.03,G_=gy(p[0],p[2])+R_;
   if(p[1]<G_){const vy=(p[1]-q[1])*120;p[1]=G_;q[1]=G_+(i==e?vy/120*.25:0);q[0]+=(p[0]-q[0])*.12;q[2]+=(p[2]-q[2])*.12;if(i==e&&vy<-3.2&&F.hit<=0&&fight){F.hit=.35;puffs(p[0],G_-R_+.08,p[2],3,.5);tone(110,55,.12,.28,'triangle')}}
   const y=p[1]-by,x=p[0]-c[0],z=p[2]-c[1],d=Math.hypot(x,z)||1e-4,R2=(i==e?.2*S+r*.8:.17*S);if(y>.2&&y<1.55*S&&d<R2&&i>2){p[0]=c[0]+x/d*R2;p[2]=c[1]+z/d*R2}}
  for(let i=0;i<e;i++)pull(P_[i],P_[i+1])}
 F.a=A;F.hit-=dt;P_[0]=[...A];
 fI.copy(g.matrixWorld).invert();fR.setFromRotationMatrix(fI);const loc=(m,x,y,z,dx,dy,dz)=>{m.position.set(x,y,z).applyMatrix4(fI);fQ.setFromUnitVectors(fY,fW.set(dx,dy,dz).normalize());m.quaternion.copy(fR).multiply(fQ)};
 F.lk.forEach((m,i)=>{const a=P_[i],b=P_[i+1];loc(m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,b[0]-a[0],b[1]-a[1],b[2]-a[2])});
 const b=P_[e],a=P_[e-3];loc(F.ball,b[0],b[1],b[2],b[0]-a[0],b[1]-a[1],b[2]-a[2]);g.tt[1]=[F.ball.position.x,F.ball.position.y,F.ball.position.z];if(F.gl||(F.gl=g.getObjectByName('glow')))F.gl.position.copy(F.ball.position)}

/* ---------- 換老師 ---------- */
let mats_=[];
function dropTea(){if(!tea)return;scene.remove(tea.g,tea.sh);tea.g.traverse(o=>{if(o.isMesh&&o.geometry!==sphG&&o.geometry!==boxG&&o.geometry!==cylG&&o.geometry!==FLG&&o.geometry!==FLL&&!HEADC.includes(o.geometry)&&o.geometry!==chalk.geometry)o.geometry.dispose()});for(const m of mats_)m.dispose();for(const k in faces)if(k.startsWith('T'+tea.o.fid)){faces[k].dispose();delete faces[k]}}
function mkEraser(){const e=new T.Group();e.position.set(0,-.33,.03);rb(DWOOD,[0,0,.02],[.27,.13,.05],e,.012,false);rb(feltM,[0,0,.065],[.26,.12,.045],e,.008,false);const s=new T.Sprite(glowM);s.name='glow';s.position.z=.06;e.add(s);e.rotation.y=PI;e.tp=[[0,-.12,.06],[0,.13,.06]];return e}
/* ---------- 黏土版服裝 ---------- */
// 弧形布片：rings=[y,半徑x,半徑z,偏z]，角度 a0~a1（0=正面），有厚度
function shell(m,c,rings,a0,a1,th=.012,n=14){const p=[],ix=[],q=n+1,R_=rings.length;for(const o of[th,0])for(const[y,a,b,oz=0,A0=a0,A1=a1]of rings)for(let i=0;i<=n;i++){const t=A0+(A1-A0)*i/n;p.push(Math.sin(t)*(a+o),y,Math.cos(t)*(b+o)+oz)}const N=R_*q,f=(a,b,c_,d)=>ix.push(a,b,c_,b,d,c_),up=rings[1][0]>rings[0][0];for(let j=0;j<R_-1;j++)for(let i=0;i<n;i++){const a=j*q+i;up?f(a,a+1,a+q,a+q+1):f(a,a+q,a+1,a+q+1);const b=N+a;up?f(b,b+q,b+1,b+q+1):f(b,b+1,b+q,b+q+1)}
 for(let i=0;i<n;i++)for(const[j,s]of[[0,1],[R_-1,0]]){const a=j*q+i,b=N+a;(s==1)==up?f(a,b,a+1,b+1):f(a,a+1,b,b+1)}for(let j=0;j<R_-1;j++)for(const[i,s]of[[0,1],[n,0]]){const a=j*q+i,b=N+a;(s==1)==up?f(a,a+q,b,b+q):f(a,b,a+q,b+q)}
 const g0=new T.BufferGeometry();g0.setAttribute('position',new T.Float32BufferAttribute(p,3));g0.setIndex(ix);const g=g0.toNonIndexed();g.computeVertexNormals();{const P=g.attributes.position,M_=g.attributes.normal,H={};for(let i=0;i<P.count;i++){const k=[P.getX(i).toFixed(4),P.getY(i).toFixed(4),P.getZ(i).toFixed(4)].join();(H[k]=H[k]||[]).push(i)}const v=new T.Vector3(),w=new T.Vector3(),o=[];for(const k in H)for(const i of H[k]){v.set(0,0,0);const nx=M_.getX(i),ny=M_.getY(i),nz=M_.getZ(i);for(const j of H[k]){w.fromBufferAttribute(M_,j);if(w.x*nx+w.y*ny+w.z*nz>.5)v.add(w)}v.normalize();o.push([i,v.x,v.y,v.z])}for(const[i,x,y,z]of o)M_.setXYZ(i,x,y,z)}m.add(g,c)}
// 會跟著腿動的裙襬／長袍（settle 每格更新形狀）
function robe(k,c,y0,y1,r0,r1,rim,o={}){const F=k.F,L=[],n=15;for(let i=0;i<=n;i++){const t=i/n,y=y1+(y0-y1)*t,r=(r0+(r1-r0)*Math.pow(t,.8))*F;L.push([y,r,r*(.84+.1*t),0,.004,rim&&i>=n-2?rim:c])}L.push([y0+.012,r1*F*.9,r1*F*.82,0,.004,shadeC(c,-.12)]);const m=new Mix();m.add(loft(L,30,o.fold??.035));const q=m.to(k.hip,CLOTH);clothOf(k,q,{legs:1,gap:o.gap??.012,soft:o.soft||1,k0:o.k0||.02});return q}
const RT=(F,e=0,W=1,y0=.79,y1=1.15)=>[[.72,.15,.125],[.79,.137*W,.114],[.86,.133*W,.111],[.95,.143*(W+.03),.114],[1.03,.154,.118],[1.095,.157,.107],[1.135,.139,.092],[1.165,.1,.076]].filter(q=>q[0]>=y0-.001&&q[0]<=y1+.001).map(q=>[q[0],q[1]*F+e,q[2]*F+e]);
const cuffs=(k,c,y,r,w=.03,c2)=>{for(const e of[k.eL,k.eR])dr(e,m=>m.add(loft([[y+w,r*.94,r,0,0,c],[y,r,r*1.06,0,0,c],[y-.004,r*.8,r*.86,0,0,c2||shadeC(c,-.1)]],16)))};
const belt=(m,c,F,y=.8,h=.034,b=0,W=1)=>m.add(loft([[y-h/2-.004,(.128*W)*F,.106*F+b,0,b*.5,c],[y-h/2,(.141*W)*F,.118*F+b,0,b*.5,c],[y+h/2,(.14*W)*F,.117*F+b,0,b*.5,c],[y+h/2+.004,(.128*W)*F,.106*F+b,0,b*.5,c]],28));
const button=(m,c,x,y,z,r=.009)=>m.add(new T.SphereGeometry(r,10,8),c,[x,y,z],0,[1,1,.6]);
/* 老師服裝共用零件：平滑的身體輪廓、西裝外套（V 領＋翻領）、襯衫領、領帶、掛繩 */
const RSF=(F,e=0,W=1,y0=.7,y1=1.2)=>smR(RT(F,e,W,0,9).map(q=>[q[0],q[1],q[2],0,0,0]),3).filter(q=>q[0]>=y0-.001&&q[0]<=y1+.001).map(q=>[q[0],q[1],q[2],0]);
const onB=(F,e,W,y,a)=>{const L=RSF(F,e,W);let i=1;while(i<L.length-1&&L[i][0]<y)i++;const A=L[i-1],B_=L[i],t=clamp((y-A[0])/(B_[0]-A[0]),0,1);return[Math.sin(a)*(A[1]+(B_[1]-A[1])*t),y,Math.cos(a)*(A[2]+(B_[2]-A[2])*t)]};
const band=(m,c,F,W,e,y0,y1)=>shell(m,c,[0,.5,1].map(t=>{const y=y0+(y1-y0)*t;return[y,onB(F,e,W,y,PI/2)[0],onB(F,e,W,y,0)[2]]}),0,PI*2,.003,36);
const inner=(m,c,F,W=1,e=.004,a=.95)=>shell(m,c,[...RSF(F,e,W,.78).map(q=>W<1?[q[0],q[1],q[2]+.008*sst(.9,.98,q[0])*(1-sst(1.06,1.14,q[0])),0]:q),[1.18,.078*F,.066*F,0],[1.197,.056*F,.058*F,0]],-a,a,.005,16);
function coat(m,c,F,o={}){const{e=.013,W=1,y0=.72,btn=.9,base=.03,top=.66,hem=.2,lc,lw=.3,th=.013}=o,op=y=>y>btn?base+(top-base)*Math.pow((y-btn)/(1.165-btn),.9):base+(hem-base)*Math.pow((btn-y)/(btn-y0),1.6),L=RSF(F,e,W,y0).map(q=>{const f=(o.fl||0)*(1-sst(.76,.9,q[0])),g=W<1?.006*sst(.9,.98,q[0])*(1-sst(1.06,1.14,q[0])):0;return[q[0],q[1]+f,q[2]+f+g,0]});shell(m,c,L.map(q=>[q[0],q[1],q[2],0,op(q[0]),PI*2-op(q[0])]),0,0,th,34);
 if(lc){const V_=L.filter(q=>q[0]>=btn-.001),f=q=>{const u=(q[0]-btn)/(1.165-btn);return o.rib?lw:lw*(u<.7?.12+.88*u/.7:1-(u-.7)*1.1)};for(const s of[-1,1])shell(m,lc,V_.map(q=>{const a=op(q[0])-.015,b=a+f(q);return[q[0],q[1]+th-.004,q[2]+th-.004,0,s>0?a:-b,s>0?b:-a]}),0,0,.009,6)}}
const collar=(m,c)=>shell(m,c,[[1.152,.09,.086,.002,.34,PI*2-.34],[1.17,.076,.077,.002,.24,PI*2-.24],[1.19,.063,.066,.002,.14,PI*2-.14],[1.207,.056,.059,.004,.08,PI*2-.08]],0,0,.008,26);
const tie=(m,c,F,y0=.88,W=1,e=.012)=>{const L=[],z=y=>onB(F,e,W,Math.min(y,1.15),0)[2];for(let i=0;i<=9;i++){const t=i/9,y=y0+(1.145-y0)*t;L.push([y,t<.12?.006+.022*t/.12:.028-.014*t,.006,0,z(y),c])}m.add(loft(L,12));m.add(loft([[1.138,.012,.01,0,z(1.138)+.002,shadeC(c,-.05)],[1.15,.017,.013,0,z(1.15)-.001,shadeC(c,-.05)],[1.174,.02,.013,0,.078,shadeC(c,-.05)],[1.178,.012,.008,0,.075,shadeC(c,-.05)]],12))};
const cord=(m,c,F,W,e,y,r=.0038)=>{const P_=[];for(const s of[-1,1])for(let i=0;i<5;i++){const t=(s<0?i:4-i)/4,q=onB(F,e,W,1.155-(1.155-y)*t,s*.72*(1-t));P_.push(new T.Vector3(...q))}P_.splice(4,1);m.add(new T.TubeGeometry(new T.CatmullRomCurve3(P_),30,r,7),c)};
const pin=(m,g,c,F,W,e,y,a,r=[0,0,0])=>m.add(g,c,onB(F,e,W,y,a),[r[0],a+r[1],r[2]]);
// 格子布：貼圖沿著身體或袖子繞一圈，rep=一圈幾格、cell=每格高度
const PLAID=Std({roughness:.95,normalMap:clothN,map:tex(256,256,(x,w,h)=>{x.fillStyle='#2f7ff0';x.fillRect(0,0,w,h);const S=(c,p,q)=>{x.fillStyle=c;x.fillRect(p*w,0,q*w,h);x.fillRect(0,p*h,w,q*h)};S('rgba(12,30,92,.62)',.0,.36);S('rgba(255,255,255,.85)',.66,.07);S('rgba(255,206,60,.9)',.17,.035);x.globalAlpha=.1;for(let i=-w;i<w;i+=6){x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.moveTo(i,0);x.lineTo(i+h,h);x.stroke()}x.globalAlpha=1})});PLAID.map.wrapS=PLAID.map.wrapT=T.RepeatWrapping;
// 細直條紋襯衫（操雲）
const STRP=Std({roughness:.95,normalMap:clothN,map:tex(256,64,(x,w,h)=>{x.fillStyle='#f3f1ec';x.fillRect(0,0,w,h);x.fillStyle='#b07a5c';for(let i=0;i<8;i++)x.fillRect(i*32+13,0,5,h)})});STRP.map.wrapS=STRP.map.wrapT=T.RepeatWrapping;STRP.map.anisotropy=8;
function plaid(par,fn,rep,cell,mat=PLAID){const m=new Mix();fn(m);const g=m.geo().toNonIndexed(),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i+=3){let r=0;for(let j=0;j<3;j++){let a=Math.atan2(p.getX(i+j),p.getZ(i+j))/(PI*2);if(j){if(a-r>.5)a-=1;if(r-a>.5)a+=1}else r=a;u.setXY(i+j,a*rep,p.getY(i+j)/cell)}}const q=new T.Mesh(g,mat);q.castShadow=q.receiveShadow=true;par.add(q);return q}
const belt_=(k,c,F)=>dr(k.body,m=>belt(m,c,F,.785,.03,.004,.96));
const DR={
 // 國文：深藍唐裝外套、盤扣、老花眼鏡，胸前插鋼筆
 chi(k){const F=k.F,c='#2458c8',d='#183f98',g='#f0c04a';dr(k.body,m=>{coat(m,c,F,{base:0,hem:0,btn:1.16,top:0,y0:.7,e:.012});shell(m,d,RSF(F,.026,1,.72,1.15),-.075,.075,.004,4);for(let i=0;i<5;i++){const y=1.115-i*.085;for(const s of[-1,1])pin(m,new T.CapsuleGeometry(.0055,.036,4,8),g,F,1,.032,y,s*.2,[0,0,PI/2]);pin(m,new T.SphereGeometry(.0105,12,10),g,F,1,.034,y,0)}shell(m,d,[[1.15,.084,.08,.002,.1,PI*2-.1],[1.18,.066,.068,.002,.08,PI*2-.08],[1.212,.057,.06,.004,.07,PI*2-.07]],0,0,.008,26);
  for(const s of[-1,1])pin(m,rbox(.078,.012,.01,.004),d,F,1,.027,.83,s*.8);pin(m,rbox(.056,.01,.01,.004),d,F,1,.027,1.045,.56);pin(m,cyl(.0052,.0052,.05,10),'#1a1a22',F,1,.03,1.062,.5);pin(m,rbox(.004,.034,.004,.001),g,F,1,.037,1.056,.5)});cuffs(k,'#ffffff',-.186,.046,.045,'#dfe6f2')},
 eng(k){const F=k.F,c='#f0307e',d='#b8175a';robe(k,'#2a1f3a',.47,.86,.112,.146,'#2a1f3a',{fold:.004,gap:.006,k0:.13});dr(k.body,m=>{inner(m,'#fff6ee',F,.9,.009);coat(m,c,F,{W:.9,e:.018,btn:.9,top:.6,hem:.3,lc:d,lw:.32,fl:.03,y0:.77});for(const s of[-1,1])pin(m,rbox(.066,.016,.012,.005),d,F,.9,.05,.835,s*.85);pin(m,new T.SphereGeometry(.0105,12,10),'#ffd84a',F,.9,.034,.89,.07);m.add(new T.TorusGeometry(.05,.02,8,20),'#ffd21f',[0,1.182,.004],[PI/2+.2,0,0]);m.add(new T.SphereGeometry(.024,12,10),'#ffd21f',[.018,1.158,.092]);for(const s of[-1,1])m.add(rbox(.032,.11,.014,.006),'#ffd21f',[.018+s*.016,1.11,.134],[-.2,0,s*.16])});dr(k.head,m=>{for(const s of[-1,1])m.add(new T.SphereGeometry(.0125,10,8),'#fff4e8',[s*.1,.055,.012])});cuffs(k,'#ffffff',-.19,.04)},
 // 數學：格子襯衫紮進褲子、皮帶、超緊牛仔褲（褲管反折）
 mat(k){const F=k.F,w='#2f7ff0',j='#2f62b4',j2='#8fb4e8',st='#e8a83a';plaid(k.body,m=>shell(m,w,RSF(F,.006,1,.79,1.165),0,PI*2,.008,40),14,.066);
  for(const a of[k.aL,k.aR]){const s=a==k.aL?-1:1;plaid(a,m=>m.add(loft(smR([[.058,.012*F,.018*F,s*-.012,0,w],[.046,.036*F,.04*F,s*-.008,0,w],[.02,.055*F,.058*F,s*-.002,0,w],[-.03,.0555*F,.058*F,0,0,w],[-.1,.05*F,.053*F,0,0,w],[-.245,.044*F,.047*F,0,0,w]],3),18,.015)),5,.066)}
  for(const e of[k.eL,k.eR])plaid(e,m=>m.add(loft(smR([[.034,.03*F,.034*F,0,0,w],[.012,.044*F,.047*F,0,0,w],[-.07,.044*F,.047*F,0,0,w],[-.18,.04*F,.043*F,0,0,w],[-.186,.026,.03,0,0,w]],3),18,.015)),5,.066);cuffs(k,'#1c4fae',-.194,.043*F,.03);
  dr(k.body,m=>{collar(m,'#2a6cdc');shell(m,'#1c4fae',RSF(F,.0165,1,.8,1.135),-.1,.1,.003,4);for(let i=0;i<5;i++)pin(m,new T.SphereGeometry(.0078,10,8),'#ffffff',F,1,.021,1.115-i*.064,0);
   shell(m,'#1c4fae',[.985,1.01,1.045].map(y=>[y,onB(F,.0165,1,y,PI/2)[0],onB(F,.0165,1,y,0)[2]]),.38,.86,.005,6);pin(m,cyl(.0048,.0048,.06,8),'#ffffff',F,1,.026,1.05,.5);pin(m,cyl(.0048,.0048,.06,8),'#e8322a',F,1,.026,1.05,.62);
   belt(m,'#6a3414',F,.786,.042,.014,1.02);m.add(rbox(.066,.052,.012,.006),'#f0c040',[0,.786,.136*F]);m.add(rbox(.042,.028,.014,.004),'#6a3414',[0,.786,.137*F]);m.add(rbox(.03,.007,.017,.002),'#f0c040',[.006,.786,.1375*F]);for(const s of[-1,1])for(const a of[.55,1.5,2.5])m.add(rbox(.014,.056,.008,.003),j,[Math.sin(a)*s*.15*F,.784,Math.cos(a)*.131*F],[0,a*s,0])});
  // 緊身：把褲管收到貼著腿，膝蓋最細、小腿微微鼓起
  const slim=(q,f)=>{const g=q.geometry,p=g.attributes.position;for(let i=0;i<p.count;i++){const s=f(p.getY(i));p.setX(i,p.getX(i)*s);p.setZ(i,p.getZ(i)*s)}g.computeVertexNormals()};
  for(const l of[k.lL,k.lR])slim(l.children[0],y=>.97-.13*sst(.02,.3,-y));for(const n of[k.kL,k.kR])slim(n.children[0],y=>.86-.1*sst(.1,.28,-y));
  for(const n of[k.kL,k.kR])dr(n,m=>m.add(loft([[-.25,.036*F,.042*F,0,.002,j2],[-.252,.045*F,.051*F,0,.002,j2],[-.292,.046*F,.052*F,0,.002,j2],[-.295,.034,.04,0,.002,j2]],18)));
  for(const l of[k.lL,k.lR]){const s=l==k.lL?-1:1;dr(l,m=>{for(let i=0;i<9;i++)m.add(rbox(.0035,.018,.004,.001),st,[s*.0715*F*(1-.022*i),-.01-i*.036,.004])})}
  dr(k.hip,m=>{for(const s of[-1,1]){m.add(rbox(.075,.08,.012,.008),'#3a70c4',[s*.062,.715,-.108*F],[.12,s*-.3,0]);m.add(rbox(.06,.004,.014,.001),st,[s*.062,.74,-.111*F],[.12,s*-.3,0])}})},
 // 地理：綠色 V 領毛衣、黃襯衫、領帶，脖子掛指南針
 geo(k){const F=k.F,c='#2f9e4c',d='#1f7a38';dr(k.body,m=>{inner(m,'#ffdc5a',F);tie(m,'#d2542a',F);collar(m,'#ffdc5a');coat(m,c,F,{base:0,hem:0,btn:.985,top:.6,y0:.76,e:.013,lc:d,lw:.13,rib:1});
  m.add(loft([[.735,.146*F,.126*F,0,0,d],[.74,.156*F,.134*F,0,0,d],[.782,.156*F,.133*F,0,0,d],[.79,.146*F,.124*F,0,0,d]],34));band(m,'#ffe9a0',F,1,.0265,.84,.885);band(m,'#d2542a',F,1,.0265,.9,.925);
  cord(m,'#5a3418',F,1,.034,.985);const p=onB(F,.04,1,.955,0);m.add(new T.CylinderGeometry(.033,.033,.012,26),'#e0aa30',p,[PI/2,0,0]);m.add(new T.CylinderGeometry(.027,.027,.014,24),'#fffaf0',[p[0],p[1],p[2]+.001],[PI/2,0,0]);for(const s of[-1,1])m.add(new T.ConeGeometry(.006,.02,4),s>0?'#e8322a':'#2a3a5a',[s*.005,p[1]+s*.009,p[2]+.009],[0,0,s>0?-.5:PI-.5]);m.add(new T.TorusGeometry(.009,.003,6,14),'#e0aa30',[0,p[1]+.039,p[2]])});cuffs(k,'#ffdc5a',-.196,.04,.03);cuffs(k,d,-.172,.047,.04)},
 // 公民：紫色套裝、白襯衫、窄裙，胸口天平別針
 civ(k){const F=k.F,c='#6a2cc8',d='#4c1c98',g='#f2c23a',W=.9;robe(k,'#35206a',.45,.86,.114,.146,0,{fold:.004,gap:.006,k0:.13});dr(k.body,m=>{inner(m,'#ffffff',F,W,.009);collar(m,'#ffffff');coat(m,c,F,{W,e:.018,btn:.91,top:.6,hem:.34,lc:d,lw:.34,fl:.03,y0:.77});for(let i=0;i<2;i++)pin(m,new T.SphereGeometry(.01,12,10),g,F,W,.032,.9-i*.055,.07);for(let i=0;i<3;i++)pin(m,new T.SphereGeometry(.0055,8,6),'#d8dce8',F,W,.016,1.125-i*.05,0);for(const s of[-1,1])pin(m,rbox(.066,.016,.012,.005),d,F,W,.046,.835,s*.85);
  const p=onB(F,.043,W,1.06,.74),A=.74,q=(x,y,g_,r)=>m.add(g_,g,[p[0]+Math.cos(A)*x,p[1]+y,p[2]-Math.sin(A)*x],[0,A,r||0]);q(0,0,rbox(.005,.044,.006,.002));q(0,.02,rbox(.046,.005,.006,.002));q(0,-.022,rbox(.022,.005,.006,.002));for(const s of[-1,1])q(s*.021,.004,new T.SphereGeometry(.0085,10,8))});cuffs(k,'#ffffff',-.194,.039,.026);cuffs(k,c,-.17,.043,.05,d);dr(k.head,m=>{for(const s of[-1,1])m.add(new T.SphereGeometry(.0095,10,8),g,[s*.098,.06,.008])})},
 che(k){const F=k.F,c='#ffffff';robe(k,c,.33,.88,.122,.19,'#dff0ee');dr(k.body,m=>{m.add(loft([[.812,.146*F,.122*F,0,.002,'#d6e4e8'],[.818,.154*F,.13*F,0,.002,'#eef6f8'],[.848,.153*F,.129*F,0,.002,'#eef6f8'],[.855,.145*F,.121*F,0,.002,'#d6e4e8']],28));for(const x of[-.04,.04])button(m,'#37b8c8',x,.833,.127*F,.01);inner(m,'#86e02a',F);coat(m,c,F,{e:.013,btn:.86,base:.12,top:.62,hem:.12,y0:.8,lc:'#e2ecee',lw:.3});m.add(rbox(.032,.2,.014,.006),'#9a35e0',[0,1.03,.124]);m.add(rbox(.034,.03,.02,.008),'#9a35e0',[0,1.145,.098]);m.add(rbox(.066,.07,.014,.005),'#eef4f4',[-.095,1.0,.118],[0,-.5,0]);['#5fe03a','#ff3fc0','#ffae1a'].forEach((q,i)=>m.add(cyl(.008,.008,.075,10),q,[-.115+i*.019,1.045,.112+i*.007]))});for(const e of[k.eL,k.eR])dr(e,m=>{m.add(loft([[-.14,.041,.045,0,0,'#2fc46a'],[-.15,.043,.047,0,0,'#2fc46a'],[-.2,.034,.038,0,0,'#2fc46a']],16));m.add(rbox(.05,.085,.08,.02),'#2fc46a',[0,-.25,.002])});const g=k.gog=new T.Group();k.head.add(g);dr(g,m=>{for(const s of[-1,1])m.add(new T.TorusGeometry(.033,.0115,10,26),'#ff8a1a',[s*.0385,.122,.125],[0,s*.22,0]);m.add(loft([[.108,.1,.116,0,.012,'#2a2430'],[.136,.1,.116,0,.012,'#2a2430']],24))},PAINT);for(const s of[-1,1]){const l=new T.Mesh(new T.CircleGeometry(.031,24),Std({color:'#b9ff7a',emissive:'#5fd02a',emissiveIntensity:.35,transparent:true,opacity:.36,roughness:.05}));l.position.set(s*.0385,.122,.13);l.rotation.y=s*.22;g.add(l)}},
 // 地科：橘色外套、湖水綠襯衫，掛教師識別證，星球徽章
 ear(k){const F=k.F,c='#ff7420',d='#d8540c',W=.92;dr(k.body,m=>{inner(m,'#22b0c4',F,W,.009);collar(m,'#22b0c4');for(let i=0;i<5;i++)pin(m,new T.SphereGeometry(.0062,8,6),'#eafcff',F,W,.016,1.115-i*.062,0);coat(m,c,F,{W,e:.018,btn:.84,base:.3,top:.72,hem:.36,y0:.735,lc:d,lw:.12,rib:1});for(const s of[-1,1])pin(m,rbox(.074,.066,.012,.008),d,F,W,.03,.83,s*.86);cord(m,'#2a4a9a',F,W,.024,1.0,.0045);const p=onB(F,.036,W,.955,0);m.add(rbox(.056,.076,.007,.004),'#ffffff',p,[-.05,0,0]);m.add(rbox(.056,.018,.009,.003),'#2a6ad8',[0,p[1]+.028,p[2]-.001],[-.05,0,0]);m.add(rbox(.022,.026,.009,.003),'#e8b48a',[-.012,p[1]-.002,p[2]],[-.05,0,0]);for(let i=0;i<2;i++)m.add(rbox(.02,.005,.009,.002),'#8a94a8',[.015,p[1]+.004-i*.013,p[2]],[-.05,0,0]);
  const b=onB(F,.036,W,1.06,.86);m.add(new T.SphereGeometry(.015,14,12),'#ffe08a',b,0,[1,1,.8]);m.add(new T.TorusGeometry(.022,.003,6,22),'#fff6d8',b,[1.2,.5,.2])});belt_(k,'#5a3418',F);cuffs(k,'#22b0c4',-.194,.039,.026);cuffs(k,d,-.172,.043,.03)
  k.rock=new T.Group();k.body.add(k.rock);const rk=(p,s)=>{const m=mesh(new T.IcosahedronGeometry(1,1),Std({color:'#8a7a68',roughness:.95}),p,s,k.rock);m.rotation.set(R()*6,R()*6,0)};for(let i=0;i<22;i++){const a=i*2.4,y=.8+(i%6)*.07;rk([Math.sin(a)*.165,y,Math.cos(a)*.14],[.07,.06,.05])}for(const s of[-1,1]){rk([s*.17,1.16,0],[.09,.07,.09]);rk([s*.1,1.2,-.06],[.06,.05,.06])}k.rock.visible=false},
 phy(k){const F=k.F,c='#a85a24';dr(k.body,m=>{shell(m,'#1f8fa8',RT(F,.006,1,.79,1.1),.0,PI*2,.01,28);shell(m,c,RT(F,.018,1,.72,1.165),.42,PI*2-.42,.018,26);for(const s of[-1,1]){m.add(rbox(.05,.22,.02,.008),'#8a4418',[s*.074,1.05,.124],[-.06,s*.34,s*.2]);m.add(rbox(.075,.06,.022,.008),'#8a4418',[s*.108,.82,.115],[0,s*.6,0]);m.add(new T.SphereGeometry(.026,12,10),'#e8322a',[s*.026,1.15,.105],0,[1.25,.9,.6])}m.add(new T.SphereGeometry(.012,10,8),'#b01a14',[0,1.15,.112]);for(let i=0;i<4;i++)button(m,'#ffd84a',0,1.06-i*.065,.137)});for(const a of[k.aL,k.aR])dr(a,m=>m.add(loft([[.056,.016*F,.022*F,a==k.aL?.012:-.012,0,c],[.04,.047*F,.051*F,0,0,c],[.004,.058*F,.061*F,0,0,c],[-.07,.052*F,.055*F,0,0,c],[-.245,.044*F,.047*F,0,0,c]],14,.02)));for(const e of[k.eL,k.eR])dr(e,m=>{m.add(loft([[.03,.034*F,.038*F,0,0,c],[.01,.045*F,.048*F,0,0,c],[-.07,.045*F,.048*F,0,0,c],[-.175,.041*F,.044*F,0,0,c],[-.178,.03,.034,0,0,'#6a3010']],14,.02));m.add(new T.SphereGeometry(.03,10,8),'#6a3414',[0,-.0,-.035],0,[1,1.3,.6])})},
 // 歷史：個子小小的女老師，圓眼鏡、短髮、酒紅針織外套、藍領結、百褶裙，掛一只懷錶
 his(k){const F=k.F,c='#c8242e',d='#93161f',g='#f2bc3a',n='#23407e',W=.9;robe(k,'#5a2036',.43,.86,.114,.168,'#7a3048',{fold:.05,gap:.006,k0:.13});dr(k.body,m=>{inner(m,'#fffaf0',F,W,.009);collar(m,'#fffaf0');coat(m,c,F,{W,e:.018,btn:.99,base:.03,top:.58,hem:.16,y0:.77,lc:d,lw:.13,rib:1,fl:.032});for(let i=0;i<4;i++)pin(m,new T.SphereGeometry(.0095,12,10),g,F,W,.036+.006*(i>1)+.01*(i>2),.955-i*.05,.06);
  for(const s of[-1,1]){m.add(new T.SphereGeometry(.027,14,12),n,[s*.03,1.142,.106],[.2,0,s*-.15],[1.2,.78,.5]);m.add(rbox(.022,.075,.008,.004),n,[s*.017,1.1,.115],[-.28,0,s*.24]);pin(m,rbox(.066,.014,.012,.005),d,F,W,.05,.835,s*.85)}m.add(new T.SphereGeometry(.012,10,8),shadeC(n,-.06),[0,1.142,.114]);
  const p=onB(F,.042,W,1.045,.74),q=(y,g_,c_,x=0,r=0)=>m.add(g_,c_,[p[0]+Math.cos(.74)*x,p[1]+y,p[2]-Math.sin(.74)*x],[r,.74,0]);for(const s of[-1,1])q(0,rbox(.021,.028,.008,.003),s>0?'#fff4d8':g,s*.011)});
  cuffs(k,'#fffaf0',-.194,.039,.026);cuffs(k,d,-.172,.044,.036);dr(k.head,m=>{m.add(rbox(.036,.011,.012,.004),g,[.083,.172,.075],[.1,.85,-.35]);m.add(rbox(.036,.011,.012,.004),'#e8322a',[.088,.154,.076],[.1,.85,-.35])},PAINT)},
 tut(k){const F=k.F;dr(k.body,m=>{m.add(loft([[.85,.006,.004,0,.168,'#c8141c'],[.89,.034,.009,0,.166,'#e8222a'],[.95,.031,.009,0,.157,'#e8222a'],[1.03,.026,.009,0,.137,'#e8222a'],[1.09,.02,.01,0,.12,'#e8222a'],[1.14,.017,.01,0,.103,'#e8222a'],[1.16,.02,.014,0,.09,'#c8141c']],12));belt(m,'#2b1a12',F,.795,.034,.03);m.add(rbox(.044,.034,.014,.004),'#f2c23a',[0,.795,.168]);m.add(rbox(.07,.07,.012,.005),'#4aa8ee',[.086,1.01,.116],[0,.5,0]);m.add(rbox(.009,.07,.011,.003),'#ffffff',[.076,1.045,.124]);m.add(rbox(.009,.07,.011,.003),'#e8222a',[.094,1.045,.117])})}};
const LK_={
 chi:{skin:'#e6b48c',hair:'#d4d8de',brow:'#c4c8d0',shirt:'#2458c8',pants:'#2c3040',shoe:'#1a1a22',style:'back',beard:'long',bl:.95,glasses:true,glC:'#6a4a22',hunch:1,build:.97,collar:0,nose:.16},
 eng:{skin:'#f6c9a4',hair:'#c2471c',brow:'#8a2f12',shirt:'#f0307e',pants:'#3a2c48',shoe:'#e01e62',style:'bob',heel:1,glasses:true,glC:'#7a1030',collar:0,eye:'#2f8a4a'},
 mat:{skin:'#eab68a',hair:'#1c1820',brow:'#1c1820',shirt:'#2f7ff0',pants:'#2f62b4',shoe:'#8a4a20',style:'part',glasses:true,collar:0,build:.96},
 geo:{skin:'#d2905e',hair:'#5a3018',brow:'#4a2410',shirt:'#2f9e4c',pants:'#8a6238',shoe:'#6a3a1a',style:'part',sq:1,beard:'stache',build:1.08,collar:0,nose:.17,hs3:[.1,.122,.111]},
 civ:{skin:'#f2c39c',hair:'#241a2c',brow:'#241a2c',shirt:'#6a2cc8',pants:'#3a2c48',shoe:'#1a1020',style:'bun',heel:1,glasses:true,glC:'#b8862a',collar:0,eye:'#5a20b0'},
 che:{skin:'#f0c4a0',hair:'#f6f4f0',brow:'#d8d4cc',shirt:'#ffffff',pants:'#3a3f6a',shoe:'#e8482a',style:'wild',collar:'#86e02a',build:.95,nose:.19},
 ear:{skin:'#e2a472',hair:'#a84a18',brow:'#6a2c0e',shirt:'#ff7420',pants:'#2f4f96',shoe:'#8a4a1c',style:'pony',tieC:'#22b0c4',collar:0,eye:'#2a78b8'},
 phy:{skin:'#eebc96',hair:'#f4f2ee',brow:'#d0ccc4',shirt:'#fff4dc',pants:'#5a4a3c',shoe:'#4a2814',style:'genius',beard:'stache',collar:'#fff4dc',nose:.2,belly:.012},
 his:{girl:1,young:1,skin:'#f4c8a2',hair:'#33211f',brow:'#33211f',shirt:'#c8242e',pants:'#43283a',shoe:'#4a2016',style:'bob',glasses:true,glC:'#2a1a18',collar:0,eye:'#7a4a20',hs3:[.103,.124,.114]},
 tut:{skin:'#e6a67a',hair:'#2a2220',brow:'#1c1614',shirt:'#5ab8f6',pants:'#4a3a34',shoe:'#22140e',style:'comb',beard:'thin',belly:.03,collar:'#8ad0ff',build:1.06,nose:.18}};
for(const b of BOSS){const o=b.look;b.look={long:1,girl:o.girl,young:o.young,eye:o.eye,eye2:o.eye2,...LK_[b.id]};const f=b.dress,d=DR[b.id];b.dress=k=>{k.hip=k.body;k.body=k.tor;d(k);if(b.id=='che'){k.orb=new T.Group();k.g.add(k.orb);['#6fe04a','#e04ad0','#ffb52a','#4ac8ff'].forEach((c,i)=>{const f=flask(c,.9);f.userData.a=i*PI/2;k.orb.add(f)})}k.body=k.hip}}
{const w=BOSS[0].wR,f=BOSS[0].wL;BOSS[0].wR=k=>{const g=w(k);g.scale.set(1.75,.86,1.75);return g};BOSS[0].wL=k=>{const g=f(k);g.scale.setScalar(.8);return g}}
// 出場順序：公民、英文、地科、地理、化學、歷史、數學、物理、國文；血量與傷害跟著順序走
{const O=['civ','eng','ear','che','his','geo','mat','phy','chi'],id=BOSS.map(b=>b.id),hp=[1020,1100,1190,1290,1400,1500,1560,1660,1780],dm=[.8,.8,.85,.88,.9,.95,.97,1,1.02];
 for(const L of[THEME,BOSS])L.splice(0,9,...O.map(k=>L[id.indexOf(k)]));for(let i=0;i<9;i++)BOSS[i].hp=hp[i],BOSS[i].dm=dm[i]}
// 難度曲線：前三位小幅、第四位起明顯變難（隱藏導師不套用）
// w 預備時間 c 特技預備 am 預備動作幅度 r 攻擊範圍 rs 收招空檔 ms 移動 pm 破防門檻 nb 打斷冷卻 tz 韌性（中斷值累積到這個數才打得斷） pn 連招中要連續完美格擋幾次才會停 row 能連砍幾下 ex 連招後再接一套的機率 dv 完美閃避機率
const LVT={w:[1,.96,.92,.83,.77,.71,.65,.6,.55],c:[1,.97,.94,.88,.83,.78,.73,.68,.63],am:[1,.98,.96,.91,.87,.84,.8,.77,.74],r:[1,1.02,1.04,1.08,1.11,1.14,1.17,1.2,1.23],rs:[1,.97,.94,.86,.8,.74,.68,.62,.56],ms:[1,1.03,1.06,1.12,1.16,1.2,1.24,1.28,1.32],pm:[1,1.02,1.05,1.25,1.4,1.55,1.7,1.85,2],nb:[9,9,10,11,12,13,14,15,16],tz:[60,64,70,80,90,100,110,120,130],pn:[1,1,1,2,2,2,3,3,3],row:[6,6,6,5,5,5,4,4,4],ex:[0,0,.06,.16,.22,.28,.34,.4,.45],dv:[0,0,.08,.16,.22,.28,.34,.4,.45],gw:[1.5,1.5,1.5,1,1,1,1,1,1],gs:[1.5,1.5,1.5,1,1,1,1,1,1]},
 LV0={w:1,c:.62,am:1,r:1,rs:.52,ms:1.3,pm:2.5,nb:17,tz:150,pn:1,row:4,ex:.35,dv:.5,gw:1,gs:1};
let LV=LV0;
// 老師的完美閃避：沒有破綻時側身躲開，馬上反擊；破防、被完美格擋後不會閃
function teaDodge(){if(noAu())return mpDodge();if(B.bo_b)return false;if(!fight||!LV.dv||B.big>0||B.pr>0||B.arm>0||B.stage>0||clock<(B.dg||0)||!['rec','ready','press','move'].includes(B.st)||!MP&&R()>LV.dv)return false;const a=Math.atan2(P.x-TS.x,P.z-TS.z);let s=R()<.5?1:-1,ok=0;for(let i=0;i<2&&!ok;i++){if(i)s=-s;ok=ray(TS.x,TS.z,Math.cos(a)*s,-Math.sin(a)*s,2.4)>2.1}if(!ok)return false;
 B.dg=clock+3.2;B.row=0;B.kv=0;B.hx=Math.cos(a)*s*1.7;B.hz=-Math.sin(a)*s*1.7;const L=B.p2?D.c2:D.c1,c=L[R()*L.length|0];B.q=/[ *]/.test(c)?c.split(' '):[...c];B.keep=1;B.re=0;B.lk2=1;go('hop',.3);smug=.8;slow=Math.max(slow,.1);dodgeFx();return true}
function dodgeFx(){
 pop('完美閃避','#9fe4ff',[TS.x,2.15,TS.z],.4,[0,.5,0],.7);puffs(TS.x,.3,TS.z,6,.7);ring2(TS.x,TS.z,'cyan',3.2,.4);sfx.whoosh();tone(1500,2400,.12,.2,'triangle')}
function equip(i){D=BOSS[i];HPMAX=D.hp;LV=D.ult?LV0:Object.fromEntries(Object.entries(LVT).map(([k,v])=>[k,v[i]]));PM=150*LV.pm;dropTea();tea=person({...D.look,teacher:1,fid:D.id});tea.g.scale.setScalar(D.size||1.21);scene.add(tea.g);D.dress&&D.dress(tea);
 if(D.id=='tut'){eraser=mkEraser();tea.eL.add(eraser);eraser2=mkEraser();tea.eR.add(eraser2)}else{eraser=D.wL?D.wL(tea):wepG(tea.eL,[0,0,0],[[0,0,0],[0,.01,0]],()=>{});eraser2=D.wR(tea);tea.wL=eraser;tea.wR=eraser2}
 tea.eR.add(chalk);chalk.position.set(0,-.33,.01);
 const map=new Map();mats_=[];tea.g.traverse(o=>{if(!o.isMesh||o===chalk)return;const c=m=>{if(m===feltM)return m;if(!map.has(m)){const q=m===tea.fm?m:m.clone();q.fl=q.emissive&&!q.emissiveMap&&!(q.emissiveIntensity>0&&q.emissive.getHex());rimOn(q,D.rim||'#ffffff',.42);if(m.uvw)q.uvw=m.uvw;map.set(m,q);mats_.push(q)}return map.get(m)};o.material=Array.isArray(o.material)?o.material.map(c):c(o.material)});
 for(const m of mats_)if(m.fl){m.emissive.set('#ffffff');m.emissiveIntensity=0}
 $('bname').textContent=D.t+'　'+D.sub;B.mv=null;B.fol=0;B.cur=null;for(const n of['saL','saR','slL','slR'])B[n]=null;loadVox(D.id)}
function flashTea(v){for(const m of mats_)if(m.fl)m.emissiveIntensity=v}

/* ---------- 每位老師獨立的動作 ---------- */
const CH_=['R','L','B','H','W','V','E','G','y'];
const idleP=()=>D.idleP||PDEF;
function snap(){return B.cur?JSON.parse(JSON.stringify(B.cur)):{...idleP()}}
const smallC=(M,I)=>M.ca||(M.ca=LV.am>=1?M.c:Object.fromEntries(CH_.filter(c=>M.c[c]).map(c=>{const d=I[c]||PDEF[c];return[c,lp(d,cp(M.c[c],d),LV.am)]})));
function mvPose(s){const M=B.mv,I=idleP(),b=tea.body;let A,C,k;
 if((s=='wind'||s=='cast')&&M&&M.c){const H=s=='cast'?M.at:B.len;let el=B.len-B.t;const ts=M.K=='w'?.11:.13;if(cineT>0)el=Math.min(H-ts-.001,(cineLen-cineT)*.8);
  if(el<H-ts){const t1=Math.max(.07,(H-ts)*(M.fake?.4:.66)),u=Math.min(1,el/t1);A=B.from||I;C=smallC(M,I);k=1-Math.pow(1-u,3)}else{const u=clamp((el-(H-ts))/ts,0,1);A=smallC(M,I);C=M.s;k=u*u*(3-2*u)}
  if(s=='cast'&&el>H+.3){A=M.s;C=M.hold?M.s:I;k=clamp((el-H-.3)/.35,0,1)}B.fol=.34}
 else if(B.fol>0&&M&&M.s&&(s=='rec'||s=='gap'||s=='press'||s=='ready')&&!(B.pr>0)){B.fol-=pdt;const u=1-Math.max(0,B.fol)/.34;A=M.s;C=Object.keys(M.f||{}).length?M.f:I;k=Math.min(1,u*2.2);if(u>.5){A=C;C=I;k=(u-.5)*2}}
 else{const calm=['ready','press','gap','move','perch','hop','intro','rec'].includes(s)&&!(B.pr>0);if(!calm){tea.wR.rotation.set(...I.W);tea.wL.rotation.set(...I.V);B.pe=null;B.cur=null;return}
  const br=Math.sin(clock*2.4)*.05,q={...I,R:[I.R[0]+br,I.R[1],I.R[2]],L:[I.L[0]-br,I.L[1],I.L[2]]};B.cur=B.cur||q;const f=1-Math.exp(-13*pdt);const o={};for(const c of CH_)o[c]=lp(B.cur[c]||PDEF[c],cp(q[c]||[],PDEF[c]),f);B.cur=o;
  if(s!='perch'){tea.aR.rotation.set(...o.R);tea.aL.rotation.set(...o.L)}else tea.aL.rotation.set(...o.L);if(s=='ready'||s=='press'||s=='gap'||s=='rec'){b.rotation.set(...o.B);tea.lL.rotation.x=o.G[0]+(s=='press'||s=='ready'?Math.sin(clock*9)*.2:0);tea.lR.rotation.x=o.G[1]-(s=='press'||s=='ready'?Math.sin(clock*9)*.2:0);b.position.y=o.y[0]}else if(s=='intro')b.rotation.y=o.B[1]*.5;tea.wR.rotation.set(...o.W);tea.wL.rotation.set(...o.V);B.pe=o.E;hold_();return}
 const o={};for(const c of CH_){const d=I[c]||PDEF[c],a=cp(A[c]||[],d),e=cp(C[c]||[],d);o[c]=lp(a,e,k)}B.cur=o;
 tea.aR.rotation.set(...o.R);tea.aL.rotation.set(...o.L);b.rotation.set(...o.B);tea.head.rotation.set(o.H[0]-o.B[0]*.5,-o.B[1]*.55,-o.B[2]*.5);b.position.y=o.y[0];tea.lL.rotation.x=o.G[0];tea.lR.rotation.x=o.G[1];tea.wR.rotation.set(...o.W);tea.wL.rotation.set(...o.V);B.pe=o.E;
 if(s=='wind'){const u=1-B.t/B.len;if(M.spin){const v=clamp(u*1.1,0,1);b.rotation.y+=(M.sd||-1)*-PI*2*v*v*(3-2*v)}if(M.K=='G'&&B.t>.15)b.position.x=Math.sin(clock*60)*.012}
 hold_()}
function hold_(){for(const n of['aL','aR','lL','lR']){const e=tea[n].rotation;B['s'+n]=[e.x,e.z]}}
function mvWind(M,h,first){B.mv=M;B.from=snap();B.kind=M.K;B.reach=M.r*LV.r*(B.big>0?1.2:1);B.leap=!!M.leap;B.spin=!!M.spin;B.both=false;B.dir=M.dir||0;B.hand=M.h===0?0:1;B.rh=true;B.alt=!B.alt;B.tg=B.sn=0;if(first)B.ext=0;
 go('wind',Math.max(Math.min(M.d*D.sp,(M.K=='G'?.55:M.K=='W'?.34:.23)+(first?.08:0)),M.d*D.sp*LV.w*(h<=.5?.86:1)*(first?1.12:1)));const ox=-B.dir*Math.cos(B.ang)*.8,oz=B.dir*Math.sin(B.ang)*.8;
 if(M.K=='G')sfx.charge();else if(M.K=='W'||first){pop('！','#ff3b30',[TS.x+ox,2.2,TS.z+oz],.4,[0,.3,0],.4);sfx.warn()}if(B.leap)sfx.leapUp();if(B.spin)sfx.spin()}
const HEAVYS={heavy(p){nz(.4,140,900,1.2,{att:.16,pan:p});tone(60,130,.3,.4,'triangle',0,p)},punch(p){nz(.13,900,2600,.7,{att:.05,pan:p});tone(200,90,.09,.3,'triangle',.05,p)},kick(p){nz(.24,300,1700,.9,{att:.09,pan:p});tone(110,60,.14,.4,'triangle',.08,p)},chop(p){nz(.17,1600,4200,.6,{att:.06,pan:p})},fan(p){nz(.22,1200,3200,.6,{att:.05,q:1.6,pan:p});nz(.05,3500,2500,.5,{at:.14})},splash(p){nz(.35,700,2600,.7,{att:.09,pan:p});sfx.bub()}};
function mvSwing(M){const p=-(M.dir||0)*.7;M.snd?HEAVYS[M.snd](p):sfx.swing(M.K,-(M.dir||0))}
// 攻擊特效：弧光／突刺／砸地
function mvFx(M,r){po_sw(M,r);B.trT=.12;teaFx(M,M.K,M.dir);const a=B.ang,fx_=Math.sin(a),fz=Math.cos(a),d=Math.min(dst()*.6,M.r*.6),x=TS.x+fx_*d,z=TS.z+fz*d,c=M.K=='G'?'#ff4024':'#ffffff',big=M.K!='w',y=1.28+gy(TS.x,TS.z);
 if(M.fx=='thrust'){const p=eye(1.2,-.12);spark([x,y,z],c,big?1.15:.75,.16);slash([x,y,z],c,big?1.3:.9,PI/2,.16,.35);if(big)wave(x,z,c,3,.35)}
 else if(M.fx=='slam'){slash([x,y,z],c,1.8,-PI/2,.3);wave(x,z,c,M.K=='G'?6:4.4,.5);puffs(x,.3,z,10,.8);shake=Math.max(shake,.28);sfx.land()}
 else if(M.fx=='splash'){for(let i=0;i<14;i++)pop('●',['#6fe04a','#c9ff9a'][i%2],[TS.x+fx_*.6,1.2,TS.z+fz*.6],rnd(.05,.13),[fx_*rnd(2,5)+rnd(-1.4,1.4),rnd(0,2.4),fz*rnd(2,5)+rnd(-1.4,1.4)],.5)}
 else if(M.fx=='burst'){wave(TS.x,TS.z,c,7,.55);wave(TS.x,TS.z,'#9aff5a',5,.45);puffs(TS.x,.6,TS.z,12,1,'#c9ff9a');shake=Math.max(shake,.3)}
 else{const m=M.s.B[1]<0?1:-1;slash([x,y,z],c,big?2.2:1.6,M.kick?0:M.dir?-PI/2+M.dir*.2:-PI/2+m*.6,big?.32:.22,M.dir||big?.6:1);if(big){wave(x,z,c,3.6,.42);puffs(x,.35,z,6,.7);shake=Math.max(shake,.2)}}
 if(r=='hit'||r=='break'){const p=eye(.75,-.1);spark(p,c,big?.8:.5,.22);puffs(p[0],p[1],p[2],big?8:4,.4)}if(r=='perfect'){const p=eye(.85,-.05);spark(p,'#ffd83a',.9,.28);slash(p,'#ffe98a',.75,PI/2,.22);wave(P.x,P.z,'#ffd83a',2.6,.4)}}

/* ---------- 打擊感 ---------- */
function impact(A,side){const fin=A.fin&&A.fin!='flurry';hs=Math.max(hs,A.hs?A.hs:fin?.18:A.fin?.045:A.heavy?.12:.05);
 camK.y+=side*(fin?.03:A.heavy?.045:.018);camK.x+=fin||A.heavy?.05:.016;camK.r+=side*(A.heavy?.05:.018);camK.f+=fin?10:A.heavy?6:1.6;
 B.hr={t:0,s:side,p:fin?1.5:A.heavy?1.1:.55};B.flash=A.heavy?.16:.11}
function meHurt(h){hs=Math.max(hs,h?.09:.05);camK.x-=h?.09:.04;camK.r+=rnd(-1,1)*(h?.12:.05);camK.f-=h?6:2}
// 被打中的反應：第一格就大幅後仰，之後回正
function reactPose(){const r=B.hr;if(!r)return;if(hs<=0)r.t+=pdt;const a=r.p*Math.exp(-r.t*7.5)*Math.cos(r.t*9);if(r.t>.6){B.hr=null;return}const b=tea.body;b.rotation.x-=.42*a;b.rotation.y+=r.s*.55*a;b.rotation.z+=r.s*.2*a;tea.head.rotation.x-=.45*a;tea.head.rotation.y+=r.s*.8*a;tea.head.rotation.z+=r.s*.35*a;tea.aL.rotation.x-=.5*a;tea.aR.rotation.x-=.5*a;b.position.y-=.05*Math.max(0,a);if(hs>0){b.position.x+=Math.sin(clock*0+hs*900)*.035*r.p}}
// 中斷：每種武器每一下有固定的中斷值（BRK），打中就累積，滿了老師的韌性（LV.tz）之後，下一次在蓄力中打中就會打斷。
// 打斷後歸零，冷卻時間內不累積，所以不能一直打斷；停手兩秒會慢慢退。紅光與大招不能打斷
const BRK=[[10,24,45],[4,10,24],[18,42,75],[5,14,30],[40,80,130],[8,18,34]];
function brkAdd(A){if(A.nr||A.far||B.bo_b||clock<(B.nb||0))return;const q=BRK[wp_r()],n=A.fin?(A.n||A.hits.length):1,v=(A.fin?q[2]/n:A.heavy?q[1]:q[0])*(1+.35*(A.lv||0));if(MP){MP.hq.z=(MP.hq.z||0)+v;return}B.iz=Math.min(LV.tz,(B.iz||0)+v);B.izT=2}
function canBreak(){if(B.bo_b||B.big>0||clock<(B.nb||0)||(B.iz||0)<LV.tz)return false;if(B.st=='wind')return B.kind!='G';if(B.st=='cast'&&B.cs)return !!SP[B.cs].y&&!B.fired;return false}
function breakAtk(){if(noAu())return;B.nb=clock+LV.nb*[.6,.85,.5,.7,.25,.7][wp_r()];B.iz=0;B.q=[];B.keep=B.re=0;B.mv=null;B.leap=B.spin=B.both=false;B.dir=0;B.path=null;go('rec',1);B.pr=1;B.kv=4;shock=1;addPost(16);breakFx()}
function breakFx(){boomP(TS.x,1.4,TS.z,'gold',{n:20,v:6,s:.22,sh:'shard'});toast('打斷！',.8);pop('打斷！','#ffd34d',[TS.x,2.15,TS.z],.42,[0,.5,0],.7);sfx.crush();spark([TS.x,1.4,TS.z],'#ffd83a',1.2,.25);wave(TS.x,TS.z,'#ffd83a',3.4,.4)}

// 老師反擊：連續硬砍會被架開，換老師出手（完美格擋打出的破綻可以多砍幾下）
function clash(d){B.row=0;if(!MP)B.pr=B.kv=0;stopAtk();stunT=.42;knock(TS.x,TS.z,4.5);sfx.clang();sfx.crush();hs=Math.max(hs,.1);shake=Math.max(shake,.3);const x=(TS.x*.55+P.x*.45),z=(TS.z*.55+P.z*.45);pop('攻擊被打斷！','#ff5a3a',[x,2,z],.42,[0,.5,0],.8);boomP(x,1.3,z,'red',{n:16,v:5,s:.2,sh:'shard'});octo(x,1.3,z,'red',3,.32,1);if(noAu()){mpAct({t:'cl'});return}B.q=[];B.keep=B.re=0;B.ang=face_();strikeSet(d,B.hp/HPMAX)}

/* ---------- 漫畫聚焦演出：1 秒後才還給玩家控制權 ---------- */
function startCine(t,sub,v,len=1.05){cineT=cineLen=len;stopAtk();dash=null;guard=gHold=false;inv=Math.max(inv,.4);$('cine').hidden=false;$('cinet').textContent=t;$('cines').textContent=sub||'';$('cinet').className=[...t].length>8?'l':[...t].length>5?'m':'';$('cine').classList.remove('go_');void $('cine').offsetWidth;$('cine').classList.add('go_');$('hud').classList.add('cin');say(v);nz(.4,500,4200,.7,{att:.12});tone(70,40,.6,.8);chime(554.4,.2,1.4,.05);shake=.18}
function endCine(){cineT=0;$('cine').hidden=true;$('hud').classList.remove('cin');inv=Math.max(inv,.25)}

/* ---------- 語音 ---------- */
const VB={};let vsrc=null,vel_=null;
Object.assign(VOX,{"civ2":{"protest":[0.1,1.332]},"eng2":{"listen":[0.1,2.115],"past":[2.414,1.072]},"ear2":{"plate":[0.1,1.52],"cosmos":[1.82,3.076]},"geo2":{"monsoon":[0.1,1.486],"world":[1.786,1.536]},"che2":{"acid":[0.1,1.761],"states":[2.061,1.856]},"his2":{"pit":[0.1,1.659]},"mat2":{"pyth":[0.1,1.155],"root":[1.455,0.96],"curve":[2.615,1.376]},"phy2":{"giant":[0.1,2.926],"react":[3.226,1.527],"equal":[4.953,2.136]},"chi2":{"poem":[0.1,2.022],"seven":[2.322,1.984],"poem0":[4.506,2.21],"poem1":[6.916,1.935],"poem2":[9.052,2.023],"poem3":[11.274,2.429],"poem4":[13.903,2.345],"poem5":[16.447,2.425],"poem6":[19.072,2.77],"poem7":[22.043,1.929],"poem8":[24.171,1.85],"poem9":[26.221,2.711]},"tut2":{"standup":[0.1,2.392],"taunt":[2.692,2.875],"busy":[5.767,1.757],"desks":[7.724,1.754],"clean":[9.678,1.524],"hush":[11.401,2.164],"mood":[13.766,2.327]}});
function loadVox(id){if(!/2$/.test(id))loadVox(id+'2');if(!ac||VB[id]!==undefined||!VOX[id])return;VB[id]=null;take('audio/voice/'+id+'.mp3?v=3').then(b=>new Promise((y,x)=>ac.decodeAudioData(b,y,x))).then(b=>VB[id]=b).catch(()=>{try{VB[id]=new Audio('audio/voice/'+id+'.mp3?v=3')}catch(e){}})}
function say(k,n=0){if(B.bqB&&/^s\d/.test(k))return;const I=VOX[D.id]&&VOX[D.id][k]?D.id:D.id+'2',q=VOX[I]&&VOX[I][k],b=VB[I];if(!q||!ac)return;if(!b){const id=D.id;if(b===null&&n<8)setTimeout(()=>D.id==id&&fight&&say(k,n+1),120);return}if(vsrc){try{vsrc.stop()}catch(e){}vsrc=null}
 if(b.play){b.muted=muted;b.currentTime=q[0];b.play().catch(()=>{});clearTimeout(vel_);vel_=setTimeout(()=>b.pause(),q[1]*1000);return}
 const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;g.gain.value=1.9;s.connect(g);g.connect(master);s.start(0,q[0],q[1]);vsrc=s;duck(.4,q[1]+.5)}

/* ---------- 危險區 ---------- */
const DNG='#ff2a1a',discT=whiteT(256,(x,y,q)=>q>1?0:.3*(1-ss(.96,1,q))+.7*ss(.86,.92,q)*(1-ss(.96,1,q))),fillT=whiteT(128,(x,y,q)=>.75*(1-ss(.94,1,q))),boxT=whiteT(128,(x,y)=>{const m=Math.max(Math.abs(x),Math.abs(y));return .32+.68*ss(.86,.93,m)}),solidT=whiteT(8,()=>.6),annT=whiteT(512,(x,y,q)=>q>1?0:q<.34?0:.42+.58*Math.max(1-ss(.0,.03,Math.abs(q-.36)),ss(.96,.98,q)));
const flat=(map,c,w,d,x,z,a=0,o=.8)=>{const m=new T.Mesh(planeG,new T.MeshBasicMaterial({map,color:c,transparent:true,opacity:o,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4}));m.rotation.set(-PI/2,0,a);m.scale.set(w,d,1);m.position.set(x,.03+gy(x,z)+R()*.01,z);m.renderOrder=3;m.own=1;return m};
function addHz(o){o.t=0;if(CX){o.k=CX.k+'.'+CX.n++;o.tg=CX.tg}if(!o.nofx)o.sk=FXK;o.ms=o.ms||[];for(const m of o.ms)scene.add(m);hz.push(o);return o}
function killHz(i){const h=hz[i];hz.splice(i,1);for(const m of h.ms){scene.remove(m);m.traverse(q=>{if(q.own){q.material.dispose();if(q.ownG)q.geometry.dispose()}})}if(h.blk){const j=dyn.indexOf(h.blk);if(j>=0)dyn.splice(j,1)}}
function clearHaz(){mpClr();wp_reset();bq_reset();bo_reset();po_reset();sc_reset();ge_reset();cv_reset();while(hz.length)killHz(hz.length-1);for(const p of pjs)rmPj(p);pjs.length=0;for(const m of mobs)scene.remove(m.g,m.sh);mobs.length=0;dyn.length=0;pois=brn=acd=pinT=0;lev=null;windF=null;slowZ=0;for(const p of plumes)vs.remove(p);plumes.length=0;$('run').hidden=true}
const later=(t,fn)=>MP&&CX?mpLater(t,fn):addHz({life:t,end:fn});
function hurtP(x,z,dmg,push,o={}){if(o.y&&lt_can(x,z)){lt_q.push({t:LATE(),a:[x,z,dmg,push],o});return'late'}const r=incoming(x,z,dmg*D.dm,push,0,o.y?'p':'G');if(r=='hit'||r=='break'){meHurt(!o.y);if(o.fly&&!lev)launch();if(o.pois)pois=Math.max(pois,o.pois)}return r}
// 圓形預警
function disc(o){const c=o.c||DNG,m=flat(discT,c,o.r*2,o.r*2,o.x,o.z),f=flat(fillT,c,.1,.1,o.x,o.z,0,.5),ic=SG[FXK]&&o.r>1.2?flat(badgeT(SG[FXK].g,SG[FXK].c),'#ffffff',o.r*.95,o.r*.95,o.x,o.z,yaw,.92):null;if(ic)ic.renderOrder=4;
 return addHz({life:o.t,ms:ic?[m,f,ic]:[m,f],zone:{x:o.x,z:o.z,r:o.r},upd(dt,h){if(o.follow&&(MP&&h.k?!mpLock(h,o.t-(o.lockT||.4),dt):h.t<o.t-(o.lockT||.4))){const k=1-Math.exp(-(o.fk||7)*dt),P=FP(h);h.zone.x+=(P.x-h.zone.x)*k;h.zone.z+=(P.z-h.zone.z)*k;for(const q of h.ms){q.position.x=h.zone.x;q.position.z=h.zone.z}}const u=h.t/o.t;f.scale.set(o.r*2*u,o.r*2*u,1);m.material.opacity=.7+.3*Math.sin(h.t*(10+u*26));o.tick&&o.tick(u,h)},
  end(h){const z=h.zone,d=Math.hypot(P.x-z.x,P.z-z.z);let r='';if(MP&&o.dmg)mpNpc(z,o.dmg);if(o.dmg&&d<o.r+.12)r=hurtP(z.x+(d<.1?-Math.sin(yaw)*.3:0),z.z+(d<.1?-Math.cos(yaw)*.3:0),o.dmg,o.push===undefined?7:o.push,o);else if(o.dmg&&d<o.r+1.3)evade();o.fn&&o.fn(z.x,z.z,r);const q=SG[FXK];if(q&&q.hit)q.hit(z.x,z.z,o.r)}})}
// 長條預警：從 (x,z) 往角度 a 延伸 l 公尺
function strip(o){const c=o.c||DNG,sx=Math.sin(o.a),sz=Math.cos(o.a),m=flat(boxT,c,o.w,o.l,o.x+sx*o.l/2,o.z+sz*o.l/2,o.a),f=flat(solidT,c,o.w*.96,.1,o.x,o.z,o.a,.45);
 return addHz({life:o.t,ms:[m,f],zone:{x:o.x,z:o.z,a:o.a,w:o.w,l:o.l},upd(dt,h){const u=h.t/o.t,l=Math.max(.05,o.l*u);f.scale.set(o.w*.96,l,1);f.position.x=o.x+sx*l/2;f.position.z=o.z+sz*l/2;m.material.opacity=.7+.3*Math.sin(h.t*(10+u*26))},end(h){let r='';if(MP&&o.dmg)mpNpc(h.zone,o.dmg);if(o.dmg&&inZ(h.zone,.1))r=hurtP(o.x,o.z,o.dmg,o.push===undefined?8:o.push,o);else if(o.dmg&&inZ({...h.zone,w:o.w+2},0))evade();o.fn&&o.fn(r);const q=SG[FXK];if(q&&q.line&&o.dmg)q.line(o.x,o.z,o.a,o.l)}})}
function inZ(z,m=0){const dx=P.x-z.x,dz=P.z-z.z;if(z.r!==undefined){const d=Math.hypot(dx,dz);return z.out?d>z.r-m&&d<z.R:d<z.r+m}const al=dx*Math.sin(z.a)+dz*Math.cos(z.a),la=dx*Math.cos(z.a)-dz*Math.sin(z.a);return al>-m&&al<z.l+m&&Math.abs(la)<z.w/2+m}
function escDir(z){const dx=P.x-z.x,dz=P.z-z.z;if(z.r!==undefined){const d=Math.hypot(dx,dz)||1;return z.out?[-dx/d,-dz/d]:d<.15?[Math.cos(yaw),-Math.sin(yaw)]:[dx/d,dz/d]}const la=dx*Math.cos(z.a)-dz*Math.sin(z.a),s=la<0?-1:1;return[Math.cos(z.a)*s,-Math.sin(z.a)*s]}
function hzUpdate(dt){let e=null,et=9;slowZ=0;for(let i=hz.length;i--;){const h=hz[i];if(!h)continue;h.t+=dt;FXK=h.sk||null;hzFx(h,dt);if(h.zone&&!h.quiet&&inZ(h.zone)&&h.life-h.t<et&&h.life-h.t<1.5){e=h.zone;et=h.life-h.t}if(h.upd&&h.upd(dt,h)===false||h.t>=h.life){const j=hz.indexOf(h);if(j>=0)killHz(j);if(h.t>=h.life-1e-6){h.end&&(h.k?mpEnd(h):h.end(h));const q=SG[h.sk];if(q&&q.end&&h.ms[0]&&h.life>.5&&!h.zone&&fight)q.end(h)}}FXK=null;if(!fight&&!after)return}
 const el=$('run');if(e&&cineT<=0){const v=escDir(e),rx=v[0]*Math.cos(yaw)-v[1]*Math.sin(yaw),fy=-v[0]*Math.sin(yaw)-v[1]*Math.cos(yaw);el.hidden=false;el.firstElementChild.style.transform=`rotate(${Math.atan2(rx,fy)}rad)`;}else el.hidden=true}

/* ---------- 投射物：黃色可完美格擋反彈，紅色要閃 ---------- */
function rmPj(p){const q=SG[p.sk];if(q&&q.pj&&p.s!='wait'&&fight){const m=p.m.position;boomP(m.x,m.y,m.z,q.pj[1],{n:12,v:4.5,s:q.pj[2]*1.25,sh:q.pj[0]});octo(m.x,m.y,m.z,q.pj[1],1.8,.28,1)}scene.remove(p.m);if(p.gl)scene.remove(p.gl);p.m.traverse(q=>{if(q.own)q.material.dispose()})}
function pj(o){o.sk=FXK;if(CX){o.k=CX.k+'j'+CX.j++;o.tg=CX.tg}o.t=o.delay||0;o.s='wait';o.m.visible=!!o.show;o.m.position.set(o.x,o.y0||1.3,o.z);scene.add(o.m);if(o.sc)o.m.scale.multiplyScalar(o.sc);pjs.push(o);return o}
function pjUpdate(dt){for(let i=pjs.length;i--;){const p=pjs[i];if(!p)continue;const m=p.m;if(p.s!='wait'&&SG[p.sk]&&SG[p.sk].pj){const q=SG[p.sk].pj;for(let j=rate(dt,55);j--;)piece(q[0],m.position.x+rnd(-.1,.1),m.position.y+rnd(-.1,.1),m.position.z+rnd(-.1,.1),rnd(-.8,.8),rnd(-.4,.9),rnd(-.8,.8),q[2]*rnd(.7,1.3),rc(q[1]),.34,1)}
 if(p.s=='wait'){p.t-=dt;if(p.show){if(p.face){const P=FP(p);m.rotation.set(0,Math.atan2(P.x-m.position.x,P.z-m.position.z),0)}else m.rotation.y+=dt*4;p.hov&&p.hov(p,dt)}if(p.t<=0){const P=p.k?mpAim(p):ME;if(!P)continue;p.s='fly';m.visible=true;const a=Math.atan2(P.x-m.position.x,P.z-m.position.z)+(p.off||0),D_=Math.hypot(P.x-m.position.x,P.z-m.position.z);p.v=new T.Vector3(Math.sin(a)*D_,1.15-m.position.y,Math.cos(a)*D_).normalize();p.o=m.position.clone();p.d=0;p.max=Math.max(D_+5,6);if(p.look!==0)m.rotation.set(0,a,0);p.snd?p.snd():sfx.chalk(0)}continue}
 if(p.gl)p.gl.position.copy(m.position);
 if(p.s=='ref'){V.set(TS.x,1.35,TS.z).sub(m.position);const d=V.length();m.position.addScaledVector(V.normalize(),Math.min(d,26*dt));m.rotation.x+=dt*22;if(d<.5){dust(m.position,6,'#ffd34d');rmPj(p);pjs.splice(i,1);if(B.st!='dead'&&fight){sfx.refl();hurtBoss(14,false);if(!morph()){addPost(18);if(full())stagger();else if(!B.leap&&!['hop','intro','stagger','cast'].includes(B.st))parried(.7,2.4)}}}continue}
 const st_=p.sp*dt;p.d+=st_;m.position.addScaledVector(p.v,st_);if(p.spin){m.rotation.x+=p.spin*dt;m.rotation.z+=p.spin*.6*dt}p.tick&&p.tick(p,dt);
 const dx=P.x-m.position.x,dz=P.z-m.position.z,h=Math.hypot(p.v.x,p.v.z)||1,al=(dx*p.v.x+dz*p.v.z)/h,lat=Math.abs(dx*p.v.z-dz*p.v.x)/h,r=p.r||.5;
 if(!p.cued&&lat<r+.1&&al>0&&(al-.45)/p.sp<(p.y?cueT():CUE)){p.cued=1;cue((al-.45)/p.sp,!p.y);if(p.y){const g=p.gl=new T.Sprite(gildM);g.scale.setScalar(1.2);scene.add(g)}}
 if(!p.done&&lat<r&&al<.45&&al>-.35-st_){const q=hurtP(p.o.x,p.o.z,p.dmg||9,p.push||4,p);if(p.k&&q!='safe')mpAct({t:'pd',k:p.k});if(q=='perfect'){p.s='ref';add(30);continue}if(q!='safe'){p.boom?p.boom(m.position):dust(m.position,7,p.c||'#ffffff');rmPj(p);pjs.splice(i,1);continue}p.done=1}
 if(!p.ev&&al<0&&lat<1.6){p.ev=1;evade()}
 if(p.d>p.max||m.position.y<0||inWall(m.position.x,m.position.z)){p.boom?p.boom(m.position,1):dust(m.position,4,p.c||'#ffffff');rmPj(p);pjs.splice(i,1)}}}
const hand_=(o=.45,y=1.55)=>[TS.x+Math.sin(B.ang)*.5+Math.cos(B.ang)*o,y+gy(TS.x,TS.z),TS.z+Math.cos(B.ang)*.5-Math.sin(B.ang)*o];
// 拋物線丟到指定地點
function lob(m,x,z,t,fn,h=2.2,from){const f=from||hand_();scene.add(m);return addHz({life:t,ms:[m],upd(dt,q){const u=Math.min(1,q.t/t);m.position.set(f[0]+(x-f[0])*u,f[1]*(1-u)+.15*u+Math.sin(u*PI)*h,f[2]+(z-f[2])*u);m.rotation.x+=dt*9;m.rotation.z+=dt*5},end:()=>fn&&fn(x,z)})}

/* ---------- 技能用模型（共用快取） ---------- */
const G_={},gm=(k,f)=>{if(G_[k])return G_[k];const r=R;R=R0;try{return G_[k]=f()}finally{R=r}};
const ROCKM=Std({color:'#8a7a68',roughness:.95,flatShading:true}),LAVA=GLOW('#ff7a2a',1.6),FIREM=()=>new T.MeshBasicMaterial({map:fireT(),transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,color:'#ffffff'});
const rockMesh=(s=1,m=ROCKM)=>{const g=gm('rock',()=>{const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.86+.2*Math.sin(x*5+y*3)*Math.cos(z*4);p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals();return g}),q=new T.Mesh(g,m);q.scale.setScalar(s);q.castShadow=true;return q};
const waterT=()=>gm('wt',()=>rep(tex(256,256,(x,w,h)=>{x.fillStyle='rgba(120,200,240,.55)';x.fillRect(0,0,w,h);for(let i=0;i<90;i++){x.fillStyle=['rgba(255,255,255,.75)','rgba(190,235,255,.7)','rgba(60,150,215,.45)'][i%3];x.fillRect(R()*w,R()*h,rnd(2,9),rnd(30,150))}}),2,1));
const fireT=()=>gm('ft',()=>tex(128,128,(x,w,h)=>{x.clearRect(0,0,w,h);for(const[c,s]of[['rgba(255,60,10,.85)',1],['rgba(255,150,20,.9)',.72],['rgba(255,235,120,.95)',.42]])for(let i=0;i<7;i++){const a=w*(i+.5)/7,b=h*s*(.6+.4*Math.sin(i*2.3+1));x.fillStyle=c;x.beginPath();x.moveTo(a-w*.12,h);x.quadraticCurveTo(a-w*.1*s,h-b*.5,a,h-b);x.quadraticCurveTo(a+w*.1*s,h-b*.5,a+w*.12,h);x.fill()}}));
function fireSprite(x,z,s=1){const m=new T.Sprite(new T.SpriteMaterial({map:fireT(),transparent:true,depthWrite:false,toneMapped:false}));m.own=1;m.position.set(x,.5*s+gy(x,z),z);m.scale.set(s,s,1);m.ph=R()*6;m.s0=s;return m}
const flick=(ms,t)=>{for(const m of ms)if(m.isSprite){const s=m.s0*(1+.18*Math.sin(t*17+m.ph));m.scale.set(s*(1+.1*Math.sin(t*23+m.ph)),s,1)}};
function column(x,z,r,life=.85){const m=new T.Mesh(gm('col',()=>new T.CylinderGeometry(1,1.12,1,26,1,true)),new T.MeshBasicMaterial({map:waterT(),transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false,toneMapped:false}));m.own=1;m.scale.set(r,4.2,r);m.position.set(x,2.1,z);addHz({life,ms:[m],upd(dt,h){waterT().offset.y+=dt*2.6;const u=h.t/life;m.material.opacity=.92*(1-u*u);m.scale.x=m.scale.z=r*(1+.12*u)}});for(let i=0;i<16;i++)pop('●',i%2?'#ffffff':'#9fdcff',[x,.3,z],rnd(.08,.2),[Math.cos(i)*rnd(1,3.4),rnd(1,3.6),Math.sin(i)*rnd(1,3.4)],.7);wave(x,z,'#bfe9ff',r*4.4,.6);puffs(x,.4,z,6,.9,'#dff4ff')}
function boomFx(x,z,s=1,c='#ff8a2a'){spark([x,.9,z],'#fff3c0',2*s,.22);wave(x,z,c,4.6*s,.5);puffs(x,.5,z,9,1.1*s);for(let i=0;i<12;i++)pop('●',i%2?c:'#ffe27a',[x,.6,z],rnd(.08,.2)*s,[Math.cos(i*.52)*rnd(1,4),rnd(1,4),Math.sin(i*.52)*rnd(1,4)],.6);shake=Math.max(shake,.32*s);tone(90,26,.6,.9);nz(.55,900,70,1.6,{type:'lowpass'})}
const burn=(o)=>{o.bt=(o.bt||0)-pdt;if(o.bt<=0&&inv<=0&&!dash&&!fly&&!lev){o.bt=.55;hitMe(o.d*D.dm);hurt=.25;sfx.hurt(0);camK.x-=.02;return true}return false};
function soldierGeo(){return gm('sold',()=>{const c='#a8764f',e='#8a5c3a',m=new Mix();m.add(loft([[0,.09,.12,-.09,0,e],[.4,.075,.085,-.08,0,c],[.62,.09,.1,-.07,0,c]],12)).add(loft([[0,.09,.12,.09,0,e],[.4,.075,.085,.08,0,c],[.62,.09,.1,.07,0,c]],12)).add(loft([[.55,.21,.17,0,0,e],[.8,.18,.14,0,0,c],[1.02,.2,.15,0,0,c],[1.2,.19,.13,0,0,c],[1.27,.07,.07,0,0,c]],18));for(let r=0;r<5;r++)for(let i=0;i<5;i++)m.add(rbox(.066,.07,.02,.006),(r+i)%2?'#96653f':'#7f5434',[(i-2)*.07,.78+r*.075,.15-Math.abs(i-2)*.012]);for(const s of[-1,1])m.add(new T.CapsuleGeometry(.05,.3,4,10),c,[s*.24,1,.08],[-.6,0,s*.1]);m.add(new T.SphereGeometry(.115,18,14),'#b98560',[0,1.41,.01],0,[.92,1.1,1]).add(new T.SphereGeometry(.06,12,10),e,[.04,1.55,-.03]).add(rbox(.13,.018,.02,.004),e,[0,1.44,.115]).add(rbox(.06,.012,.02,.004),e,[0,1.35,.115]);for(const s of[-1,1])m.add(new T.SphereGeometry(.014,8,6),'#ff5a1a',[s*.042,1.42,.113]);m.add(cyl(.016,.016,1.9,8),'#5a3a22',[.27,1,.3]).add(new T.ConeGeometry(.04,.22,4),'#7fae8a',[.27,2.05,.3],0,[1,1,.4]);return m.geo()})}
function golemGeo(){return gm('gol',()=>{const m=new Mix(),I=()=>new T.IcosahedronGeometry(1,1),c='#8a7a68',e='#6b5d4e';for(const q of[-1,1])m.add(I(),e,[q*.16,.2,0],[.3,q,0],[.13,.24,.15]).add(I(),c,[q*.42,1.02,.04],[0,q,.3*q],[.15,.17,.16]).add(I(),e,[q*.47,.62,.12],[.4,0,q*.2],[.15,.26,.17]).add(new T.SphereGeometry(.028,8,6),'#ff7a1a',[q*.07,1.43,.17]);m.add(I(),c,[0,.86,0],[.2,.4,0],[.36,.42,.28]).add(I(),e,[0,1.4,.03],[.5,.2,0],[.19,.17,.18]).add(rbox(.3,.035,.03,.004),'#ff7a1a',[0,.92,.27],[0,0,.5]).add(rbox(.22,.03,.03,.004),'#ff7a1a',[.03,.78,.265],[0,0,-.6]);return m.geo()})}
function addMob(x,z,rk){const id=CX?CX.k+'b'+CX.b++:0;if(mobs.length>=4||mpG()&&mobs.some(q=>q.id===id))return;[x,z]=inRoom(x,z);const g=new T.Group(),m=new T.Mesh(rk?golemGeo():soldierGeo(),CLOTH);m.castShadow=true;g.add(m);g.position.set(x,-1.8,z);scene.add(g);mobs.push({mob:1,id,rk,g,m,x,z,hp:rk?4:3,down:0,t:.8,st:'up',a:0,sh:blob(.7,.6)});puffs(x,.2,z,6,.8,'#d9b98a');sfx.crash()}
function mobDie(i){if(mobs[i].bq){bq_die(i);return}const k=mobs[i];mobs.splice(i,1);scene.remove(k.g,k.sh);for(let j=0;j<16;j++)pop('●',['#a8764f','#7f5434','#c99a6e'][j%3],[k.x+rnd(-.2,.2),rnd(.3,1.6),k.z+rnd(-.2,.2)],rnd(.06,.16),[rnd(-2.6,2.6),rnd(.5,3),rnd(-2.6,2.6)],.7);puffs(k.x,.7,k.z,6,.8,'#e0c3a0');sfx.crush()}
function mobUpdate(dt){for(let i=mobs.length;i--;){if(mobs[i].bq){bq_mob(mobs[i],i,dt);continue}const k=mobs[i],F=MP?mpMobT(k,dt):P,dx=F.x-k.x,dz=F.z-k.z,d=Math.hypot(dx,dz)||.01;k.t-=dt;k.a=turn(k.a,Math.atan2(dx,dz),7*dt);let y=0,lean=0;
 if(k.st=='up'){y=-1.8*Math.max(0,k.t/.8);if(k.t<=0)k.st='go'}
 else if(k.st=='go'){if(d>1.55){let ax=dx/d,az=dz/d;for(const o of mobs)if(o!=k){const x=k.x-o.x,z=k.z-o.z,q=x*x+z*z;if(q<1.2){ax+=x*.9;az+=z*.9}}move(k,ax*2.2*dt,az*2.2*dt,.25);y=Math.abs(Math.sin(clock*9+i))*.05;lean=.08}else if(k.t<=0&&!mpG()){k.st='hit';k.t=.85;k.c=0;if(MP)mpEv({t:'mh',i:k.id,x:r3(k.x),z:r3(k.z)});pop('！','#ff3b30',[k.x,2.1,k.z],.3,[0,.3,0],.4)}}
 else if(k.st=='hit'){lean=k.t>.14?-.3:.5;if(!k.c&&k.t<cueT()){k.c=1;if(!MP||Math.hypot(P.x-k.x,P.z-k.z)<2.6)cue(k.t)}if(k.t<=0){k.st='go';k.t=rnd(1.4,2.4);sfx.swing('w',0);if(MP)mpNpc({x:k.x,z:k.z,r:1.9},9);if((MP?Math.hypot(P.x-k.x,P.z-k.z):d)<2.1){const r=hurtP(k.x,k.z,9,3.5,{y:1});if(r=='perfect'){add(40);if(MP)mpAct({t:'mb',i:k.id,d:9});mobDie(i);continue}}}}
 k.g.position.set(k.x,y+gy(k.x,k.z),k.z);k.g.rotation.set(0,k.a,0);k.m.rotation.x+=(lean-k.m.rotation.x)*Math.min(1,dt*18);k.sh.position.set(k.x,.013+gy(k.x,k.z),k.z)}}

/* ---------- 特色技能 ---------- */
// dur=整招秒數 at=出手時間 cine=招式名 v=語音 y=1 可格擋可打斷
const pc=s=>ps(s),VQ=[['滿 18 歲可以投公民投票',1],['立法委員一任是四年',1],['總統一任是四年',1],['選票可以拍照上傳',0],['可以代替家人投票',0],['監察院屬於司法院',0],['無記名投票是為了保密',1],['行政院負責制定法律',0]];
const SP={
 /* 國文 */
 fall:{dur:1.5,at:.6,cine:'飛流直下三千尺',v:'s0',p:{c:pc('R-2.9,0,.3 L-2.9,0,-.3 W1.4,0,0 B-.3,0,0 y.03'),s:pc('R-1.2,0,-.1 L-1.2,0,.1 W2.5,0,0 B.4,0,0 y-.1'),f:pc('')},fire(d,h){const n=h<=.5?6:4;for(let i=0;i<n;i++)later(i*.62+.01,()=>disc({x:P.x,z:P.z,r:1.45,t:.95,follow:1,fk:5,lockT:.5,dmg:14,push:5,fn:(x,z)=>{column(x,z,1.25);sfx.splash();nz(.7,2600,400,1.3)}}))}},
 smoke:{dur:1.3,at:.55,cine:'大漠孤煙直',v:'s1',p:{c:pc('R-1.4,0,1.3 L-1.4,0,-1.3 W2.4,0,-.5 B.1,.9,0 y-.08'),s:pc('R-2.6,0,.2 L-2.6,0,-.2 W2,0,0 B-.15,-.4,0 y.05'),f:pc('')},fire(){const g=new T.Group(),m=gm('smk',()=>Std({color:'#cdb58c',transparent:true,opacity:.55,roughness:1,depthWrite:false,side:T.DoubleSide}));for(let i=0;i<9;i++){const r=.22+i*.085,q=new T.Mesh(gm('smg',()=>new T.TorusGeometry(1,.34,8,22)),m);q.rotation.x=PI/2;q.scale.set(r,r,.5);q.position.y=.15+i*.38;q.i=i;g.add(q)}const p=hand_(0);let x=p[0],z=p[2],a=B.ang;const zn={x,z,r:1.25};
  addHz({life:h_(5.5,7),ms:[g],zone:zn,quiet:1,upd(dt,h){const w=Math.atan2(P.x-x,P.z-z);a=turn(a,w,1.5*dt);const o={x,z};move(o,Math.sin(a)*2.9*dt,Math.cos(a)*2.9*dt,.3);x=zn.x=o.x;z=zn.z=o.z;g.position.set(x,0,z);for(const q of g.children){q.rotation.z+=dt*(9-q.i*.5);q.position.x=Math.sin(h.t*5+q.i*.7)*.1*q.i*.3;q.position.z=Math.cos(h.t*4+q.i*.7)*.1*q.i*.3}if(R()<dt*26)puffs(x,.3,z,1,.7,'#e6d3ae');if(R()<dt*3)nz(.4,300,900,.3,{att:.2});const d=Math.hypot(P.x-x,P.z-z);if(d<.95&&!(h.cd>h.t)){h.cd=h.t+1.4;hurtP(x,z,13,10)}}})}},
 wave:{dur:1.6,at:.7,cine:'黃河之水天上來',v:'s2',p:{c:pc('R-1.5,0,1.35 L-1.5,0,-1 W2.6,0,-.4 B.1,1.1,0 y-.12 G-.6,.5'),s:pc('R-1.6,0,-.7 L-1.6,0,.6 W2.7,0,.4 B.2,-.7,0 G-.6,.5'),f:pc('')},fire(d,h){const go_=()=>{const a=face_(),ox=TS.x,oz=TS.z,m=new T.Mesh(gm('wvg',()=>{const g=new T.PlaneGeometry(10,2.1,40,8),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=(p.getY(i)+1.05)/2.1,x=p.getX(i);p.setZ(i,.75*y*y-.25+Math.sin(x*1.7)*.12);p.setY(i,y*(1.75+.22*Math.sin(x*2.3)))}g.computeVertexNormals();return g}),gm('wvm',()=>Std({map:rep(tex(512,256,(x,w,H)=>{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#fff8e4');g.addColorStop(.2,'#e2c07e');g.addColorStop(1,'#a87838');x.fillStyle=g;x.fillRect(0,0,w,H);for(let i=0;i<70;i++){x.fillStyle=i%2?'rgba(255,250,230,.5)':'rgba(120,78,30,.3)';x.beginPath();x.ellipse(R()*w,R()*H,rnd(10,50),rnd(2,6),0,0,7);x.fill()}}),2,1),side:T.DoubleSide,roughness:.25})));m.rotation.y=a;let s=.8;sfx.splash();nz(2.2,300,900,1,{att:.8});
   addHz({life:2.6,ms:[m],upd(dt,q){const sp=6.4,o=s;s+=sp*dt;m.position.set(ox+Math.sin(a)*s,0,oz+Math.cos(a)*s);if(R()<dt*40){const u=rnd(-4.5,4.5);puffs(m.position.x+Math.cos(a)*u,1.5,m.position.z-Math.sin(a)*u,1,.6,'#fff4dc')}const dx=P.x-ox,dz=P.z-oz,al=dx*Math.sin(a)+dz*Math.cos(a),la=Math.abs(dx*Math.cos(a)-dz*Math.sin(a));const ti=(al-s-.4)/sp;if(!q.c&&la<5&&ti>0&&ti<.42){q.c=1;cue(ti,1);redSign(ti)}if(!q.h&&la<5&&al-s<.5&&al-s>-.6){const r=hurtP(m.position.x,m.position.z,15,13);q.h=1}}})};go_();if(h<=.5)later(1.25,go_)}},
 ink:{dur:.85,at:.42,y:1,p:{c:pc('R-1.7,0,1.2 W2.1,0,-.4 L-1,0,.2 B0,.8,0'),s:pc('R-1.4,0,-.9 W2.7,0,.4 L-.8,0,-.3 B.15,-.6,0'),f:pc('')},fire(){for(let i=0;i<3;i++){const m=new T.Mesh(gm('ink',()=>new T.TorusGeometry(.34,.075,8,20,PI*1.1)),gm('inkm',()=>Std({color:'#15151c',roughness:.2})));const p=hand_(0,1.35);pj({m,x:p[0],y0:p[1],z:p[2],sp:12,y:1,delay:i*.34,dmg:9,c:'#2a2a34',tick:(q,dt)=>m.rotation.z+=dt*12})}}},
 /* 英文 */
 word:{dur:.8,at:.4,y:1,p:{c:pc('L-2.4,0,-.7 R-1,0,-.2 B-.05,-.6,0'),s:pc('L-1.4,0,.3 R-.9,0,.2 B.18,.5,0'),f:pc('')},fire(){const W_=['HOMEWORK','GRAMMAR','LISTEN','QUIET!','SPELLING'];for(let i=0;i<2;i++){const m=wordMesh(W_[R()*5|0],.32),p=hand_(i?.6:-.6,1.5);pj({m,x:p[0],y0:p[1],z:p[2],sp:11.5,y:1,delay:i*.42,dmg:10,r:.6})}}},
 spell:{dur:2.1,at:.6,cine:'單字拆解',v:'s0',y:1,p:{c:pc('R-3,0,.2 L-2.6,0,.1 W1.6,0,0 B-.25,.2,0'),s:pc('R-1.5,0,-.2 L-1.3,0,.1 W3,0,0 B.2,-.2,0'),hold:1,f:pc('')},fire(d,h){const w=[...['EXAMS','STUDY','FOCUS','BOOKS'][R()*4|0],...(h<=.5?'!!!':'!')],p=hand_(0,1.7);w.forEach((c,i)=>{const m=wordMesh(c,.42,i%2?'#ffe15a':'#fffdf2','#b3123f'),k=(i-(w.length-1)/2)*.5;pj({m,show:1,face:1,x:TS.x+Math.cos(B.ang)*k,y0:2.35,z:TS.z-Math.sin(B.ang)*k,sp:14,y:1,delay:.35+i*.3,dmg:8})})}},
 quiz:{dur:1.7,at:.6,cine:'突擊小考',v:'s1',p:{c:pc('R-1.2,0,1.2 L-1.6,0,-1.1 W2,0,-.3 B-.1,.4,0'),s:pc('R-2.7,0,.4 L-2.7,0,-.4 W1.5,0,0 B-.2,0,0 y.04'),f:pc('')},fire(d,h){const go_=()=>{const x=P.x,z=P.z,ws=['WHO?','WHAT?','WHEN?','WHERE?','WHY?','HOW?','WHICH?','WHOSE?'],ms=ws.map((w,i)=>{const m=wordMesh(w,.34,'#ffffff','#7a2dbf');scene.add(m);return m}),T_=1.15;disc({x,z,r:1.75,t:T_,dmg:17,push:8,fn:()=>{spark([x,1.2,z],'#ffffff',2,.25);wave(x,z,'#d9a8ff',5,.5);puffs(x,1,z,8,.8);sfx.clap()}});addHz({life:T_,ms,upd(dt,q){const u=q.t/T_,r=u<.68?3.6:3.6*(1-Math.pow((u-.68)/.32,2));ms.forEach((m,i)=>{const a=i*PI/4+u*1.6;m.position.set(x+Math.sin(a)*r,1.35+.12*Math.sin(q.t*6+i),z+Math.cos(a)*r);m.rotation.y=a+PI})}})};go_();if(h<=.5)later(1.3,go_)}},
 cut:{dur:1.7,at:1.15,cine:'一字長刀',v:'s2',p:{c:pc('R-3,0,.2 L-2.8,0,.3 W.9,0,0 B-.35,0,0 y.04 G.3,-.3'),s:pc('R-.8,0,-.1 L-.8,0,.1 W2.6,0,0 B.55,0,0 y-.14 G-.7,.5'),f:pc('')},pre(d,h){const a=face_(),l=9.5,t=1.12,cut=(b)=>{const m=wordMesh('PLEASE READ THIS SENTENCE ALOUD !',.62,'#fff8e8','#b3123f');m.scale.x=l/m.geometry.parameters.width;m.rotation.order='YXZ';m.rotation.y=b-PI/2;m.visible=false;strip({x:TS.x,z:TS.z,a:b,w:1.5,l,t,dmg:20,push:11,fly:1,fn:()=>{m.visible=true;const X=TS.x,Z=TS.z;addHz({life:.45,ms:[m],upd(dt,q){m.position.set(X+Math.sin(b)*l/2,.35,Z+Math.cos(b)*l/2)}});for(let i=1;i<7;i++){puffs(X+Math.sin(b)*i*1.4,.3,Z+Math.cos(b)*i*1.4,2,.8);spark([X+Math.sin(b)*i*1.4,.6,Z+Math.cos(b)*i*1.4],'#ffffff',1,.2)}shake=.4;sfx.land();sfx.swing('W',0)}})};cut(a);if(h<=.5){cut(a+.42);cut(a-.42)}},fire(){}},
 /* 數學 */
 iso:{dur:1.35,at:.55,cine:'等腰三角形',v:'s0',y:1,p:{c:pc('R-1.4,0,1.4 L-1.4,0,-1.4 W2.6,0,-.6 B-.15,0,0 y.03'),s:pc('R-1.5,0,-.6 L-1.5,0,.6 W2.8,0,.5 B.25,0,0 y-.06'),f:pc('')},fire(){const T_=.85,a=face_();for(const s of[-1,1]){const m=triMesh('#ffd21f'),b=a+PI+s*1.05,x=P.x+Math.sin(b)*3.6,z=P.z+Math.cos(b)*3.6;pj({m,show:1,x,y0:1.25,z,sp:15,y:1,delay:T_,dmg:11,look:1,snd:()=>sfx.swing('W',s),hov:(p)=>{p.m.scale.setScalar(.6+.4*Math.min(1,(T_-p.t)/.3))}});strip({x,z,a:b+PI,w:.35,l:3.6,t:T_,c:'#ffc81e'})}}},
 right:{dur:1.75,at:1.02,cine:'直角三角形',v:'s1',p:{c:pc('R-1,0,.3 L-1.4,0,.3 W3,0,0 E-1.6,-.4 B.35,.7,0 y-.16 G-.8,.6'),s:pc('R-1.55,0,-.05 L-.5,0,-.5 W3.1,0,0 E0,-.3 B.4,-.3,0 y-.12 G-1,.9'),hold:1,f:pc('')},pre(d,h){const a=face_(),s=R()<.5?1:-1,l=Math.max(1.8,d*.7071),a1=a+s*PI/4,c=inRoom(TS.x+Math.sin(a1)*l,TS.z+Math.cos(a1)*l),a2=Math.atan2(P.x-c[0],P.z-c[1]),L2=Math.hypot(P.x-c[0],P.z-c[1])+2.6,e=inRoom(c[0]+Math.sin(a2)*L2,c[1]+Math.cos(a2)*L2);const l1=Math.hypot(c[0]-TS.x,c[1]-TS.z);strip({x:TS.x,z:TS.z,a:a1,w:1.3,l:l1,t:1.08,dmg:15,push:8});strip({x:c[0],z:c[1],a:a2,w:1.4,l:L2,t:1.25,dmg:19,push:10,fly:1,fn:()=>{shake=.3;sfx.swing('W',s);for(let i=1;i<5;i++)slash([c[0]+Math.sin(a2)*i,1.1,c[1]+Math.cos(a2)*i],'#ffffff',1.3,i,.25)}});B.pathN=[c,e]},fire(){B.path=B.pathN;sfx.swing('W',0)}},
 circle:{dur:1.9,at:.5,cine:'完美的圓',v:'s2',p:{c:pc('R-2.6,0,.8 L-.8,0,-.6 W2.4,0,-.3 B-.1,.5,0'),s:pc('R-1.8,0,-.6 L-1,0,-.6 W2.8,0,.3 B.1,-.4,0 y-.05'),f:pc('')},fire(d,h){const x=P.x,z=P.z,out=R()<.5,A_=(o,t0)=>later(t0+.01,()=>{toast(o?'圈外危險！留在圈內':'圈內危險！快出去',1.2);if(o){const m=flat(annT,DNG,13,13,x,z,0,.85),z_={x,z,r:2.35,R:6.5,out:1};addHz({life:1.45,ms:[m],zone:z_,upd(dt,q){m.material.opacity=.6+.35*Math.sin(q.t*(9+q.t*14))},end(){if(inZ(z_,-.1))hurtP(x,z,18,-6);wave(x,z,'#ffffff',13,.5);shake=.3;sfx.land()}})}else disc({x,z,r:2.35,t:1.45,dmg:18,push:9,fn:()=>{wave(x,z,'#ffffff',5.4,.5);boomFx(x,z,1.1,'#7fd0ff')}})});A_(out,0);if(h<=.5)A_(!out,1.55)}},
 /* 地理 */
 mount:{dur:1.6,at:.7,cine:'造山運動',v:'s0',p:{c:pc('R-3.1,0,.2 L-2.8,0,-.2 W1.2,0,0 B-.3,0,0 y.03'),s:pc('R-.7,0,0 L-.7,0,0 W2.9,0,0 B.6,0,0 y-.18 G-.7,.5'),f:pc('')},fire(d){const a=face_(),n=6;sfx.land();for(let i=0;i<n;i++){const l=1.6+i*Math.max(1.05,d/3.4),x=TS.x+Math.sin(a)*l,z=TS.z+Math.cos(a)*l;if(inWall(x,z))break;later(i*.13+.01,()=>disc({x,z,r:1,t:.85,dmg:15,push:8,fn:(x,z)=>{const m=new T.Mesh(gm('mtn',()=>{const g=new T.ConeGeometry(1,1,7,4),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y>-.49&&y<.49)p.setXYZ(i,p.getX(i)*rnd(.75,1.25),y+rnd(-.06,.06),p.getZ(i)*rnd(.75,1.25))}g.computeVertexNormals();return g}),gm('mtm',()=>Std({color:'#7a8a54',roughness:1,flatShading:true})));m.castShadow=true;const H=rnd(1.2,1.75);m.rotation.y=R()*6;const blk=[x,z,.45,.45,0];dyn.push(blk);addHz({life:6,ms:[m],blk,upd(dt,q){const u=q.t<.14?q.t/.14:q.t>5.4?(6-q.t)/.6:1;m.scale.set(.85,H*Math.max(.02,u),.85);m.position.set(x,H*u/2-.02,z)}});puffs(x,.3,z,6,.8,'#d9cba8');shake=Math.max(shake,.2);sfx.crash()}}))}}},
 rift:{dur:1.7,at:1,cine:'大裂谷',v:'s1',p:{c:pc('R-3,0,.1 L-2.9,0,0 W1.3,0,0 B-.35,0,0 y.04'),s:pc('R-.6,0,0 L-.6,0,0 W3,0,0 B.65,0,0 y-.2 G-.7,.6'),f:pc('')},pre(d,h){const a=face_();for(const o of h<=.5?[-.8,-.4,0,.4,.8]:[-.5,0,.5]){const b=a+o,l=Math.max(3,ray(TS.x,TS.z,Math.sin(b),Math.cos(b),9)),X=TS.x,Z=TS.z;strip({x:X,z:Z,a:b,w:1,l,t:1.02,dmg:16,push:4,fn:()=>{const m=flat(riftT(),'#ffffff',1.15,l,X+Math.sin(b)*l/2,Z+Math.cos(b)*l/2,b,1),q={x:X,z:Z,a:b,w:.85,l};shake=.4;for(let i=1;i<l;i+=1.3)puffs(X+Math.sin(b)*i,.2,Z+Math.cos(b)*i,1,.7,'#c9a884');addHz({life:4.6,ms:[m],zone:q,quiet:1,d:5,upd(dt,z){m.material.opacity=Math.min(1,(4.6-z.t)*2);if(inZ(q)&&!fly){slowZ=1;burn(z)}}})}})}},fire(){sfx.land();sfx.boom()}},
 tilt:{dur:1.1,at:.6,cine:'板塊傾斜',v:'s2',p:{c:pc('R-1.4,0,1.2 L-1.4,0,-1.2 W1.6,0,-.5 B0,0,-.3'),s:pc('R-1.4,0,1.2 L-1.4,0,-1.2 W1.6,0,-.5 B.05,0,.35 y-.05'),f:pc('')},fire(){windF={t:4,v:1.75,tea:1};toast('地面傾斜，往外跑！',1.4);nz(2.5,60,160,1.6,{att:.6,type:'lowpass'})}},
 rock:{dur:.72,at:.38,y:1,p:{c:pc('L-2.8,0,-.5 R-.8,0,.3 B-.2,-.6,0 G.3,-.3'),s:pc('L-1,0,.4 R-.6,0,.4 B.35,.5,0 G-.5,.4'),f:pc('')},fire(){const p=hand_(-.4,1.7);pj({m:rockMesh(.2),x:p[0],y0:p[1],z:p[2],sp:14.5,y:1,dmg:11,push:6,spin:9,c:'#b9a88a',boom:q=>{dust(q,8,'#b9a88a');sfx.crash()}})}},
 /* 公民 */
 stamp:{dur:1.5,at:.6,cine:'神聖的一票',v:'s0',p:{c:pc('R-3,0,.2 L-2.9,0,-.1 W1.1,0,0 B-.3,0,0 y.04'),s:pc('R-1,0,-.1 L-1,0,.1 W2.4,0,0 B.45,0,0 y-.12 G-.5,.4'),f:pc('')},fire(){stampAt(2.05,1.25,21)}},
 stamp3:{dur:2.6,at:.6,cine:'神聖的一票',v:'s0',p:{c:pc('R-3,0,.2 L-2.9,0,-.1 W1.1,0,0 B-.3,0,0 y.04'),s:pc('R-1,0,-.1 L-1,0,.1 W2.4,0,0 B.45,0,0 y-.12 G-.5,.4'),hold:1,f:pc('')},fire(){for(let i=0;i<3;i++)later(.01+i*.72,()=>stampAt(1.7,1.15,17))}},
 vote:{dur:4.2,at:.6,cine:'現在開始，表決',v:'s1',p:{c:pc('L-.8,0,-.3 R-.8,0,.1 W1.2,0,0 B0,-.3,0'),s:pc('L-3,0,-.1 R-.8,0,.2 W1.2,0,0 B-.1,.2,0 y.03'),hold:1,f:pc('')},fire(){const q=VQ[R()*VQ.length|0],yes=q[1],T_=3.3,room=P.x<RX,x0=clamp(P.x,-4.5,4.5),mk=(s,c,t)=>{const w=s<0?x0+RX:RX-x0,X=s<0?(-RX+x0)/2:(RX+x0)/2,m=flat(solidT,c,w,LZ-1,X,CZ,0,.42),n=flat(voteSignT(t),'#ffffff',2,2,clamp(x0+s*1.7-Math.sin(yaw)*2.6,-RX+1,RX-1),clamp(P.z-Math.cos(yaw)*2.6,ZF+1,ZB-1),yaw,1);return[m,n]};if(!room){stampAt(2,1.2,20);return}
  $('voteq').innerHTML=`「${q[0]}」<b><i style="color:#1668d0">○ 對：站藍色</i>　<i style="color:#c24a08">✕ 錯：站橘色</i></b>`;const oL=yawL()?1:-1,cw=Math.cos(yaw)>=0?1:-1;/* 畫面左邊對應世界 -x*cw */const sideO=yawL()?-cw:cw;$('voteq').hidden=false;const ms=[...mk(sideO,'#2f8fff','○'),...mk(-sideO,'#ff9a2a','✕')];const good=yes?sideO:-sideO,ks_=CX&&CX.k;
  addHz({life:T_,ms,vq:1,upd(dt,h){const l=T_-h.t;if(Math.ceil(l)!=h.k&&l<3){h.k=Math.ceil(l);tone(880,880,.08,.25,'square')}},end(){$('voteq').hidden=true;const s=P.x>=x0?1:-1;if(MP&&(MP.down||P.x>RX))return;if(MP)mpAct({t:'vo',k:ks_,g:s==good?1:0});if(s!=good){boomFx(P.x,P.z,1,'#ff4024');toast('答錯了！',1);incoming(P.x+.3,P.z,24*D.dm,6,0,'G')}else{toast(MP?'答對了！':'答對了！老師愣住了',1.2);sfx.got();if(!MP&&!morph()&&B.st!='dead'){B.q=[];B.path=null;go('rec',1.6);B.pr=1.6;B.post+=20}}}})}},
 ticket:{dur:1.9,at:.45,cine:'罰單連發',v:'s2',y:1,p:{c:pc('L-.9,0,.5 R-.9,0,0 W1.1,0,0 B.05,.6,0 E-.5,-1.5'),s:pc('L-1.5,0,-.4 R-.9,0,.1 W1.1,0,0 B.1,-.3,0 E-.5,-.1'),hold:1,f:pc('')},fire(d,h){const n=h<=.5?7:5;for(let i=0;i<n;i++){const m=wordMesh('罰單',.3,'#ffd9d2','#b3121a'),p=hand_(-.35,1.45);pj({m,x:p[0],y0:p[1],z:p[2],sp:13,y:1,delay:i*.27,dmg:7,off:(i%3-1)*.05})}}},
 /* 化學 */
 tube:{dur:.8,at:.4,y:1,p:{c:pc('R-2.6,0,.6 L-1.2,0,-.4 W1.9,0,-.2 B-.1,.6,0'),s:pc('R-1.3,0,-.4 L-1.6,0,-.5 W2.7,0,.2 B.2,-.4,0'),f:pc('')},fire(d,h){const n=h<=.5?3:2;for(let i=0;i<n;i++){const c=['#6fe04a','#e04ad0','#ffb52a'][i],m=flask(c,1.15),p=hand_((i-.5)*.7,1.7);pj({m,show:1,x:p[0],y0:p[1],z:p[2],sp:12.5,y:1,delay:.12+i*.36,dmg:7,pois:1.6,spin:7,c,boom:q=>{dust(q,8,c);sfx.weak&&nz(.18,5200,3000,.8)}})}}},
 flask:{dur:1.35,at:.55,cine:'劇毒藥劑',v:'s0',p:{c:pc('R-2.9,0,.5 L-1.4,0,-.6 W1.6,0,-.2 B-.25,.5,0 y.03'),s:pc('R-1.1,0,-.4 L-.8,0,-.6 W2.6,0,.2 B.35,-.4,0'),f:pc('')},fire(d,h){const n=h<=.5?3:2;for(let i=0;i<n;i++)later(.01+i*.45,()=>{const[x,z]=inRoom(P.x+pvx*.35*(i%2),P.z+pvz*.35*(i%2));lob(flask('#6fe04a',1.8),x,z,.95,()=>{});disc({x,z,r:1.55,t:.95,c:'#7ae02a',dmg:9,push:3,pois:6,fn:(x,z)=>{puffs(x,.5,z,9,1.1,'#b9ff8a');wave(x,z,'#8aff4a',4,.5);nz(.3,5200,1800,1.1)}})})}},
 pool:{dur:1.35,at:.55,cine:'毒液蔓延',v:'s1',p:{c:pc('L-2.8,0,-.6 R-2.8,0,.6 W1.4,0,0 B-.25,0,0 y.04'),s:pc('L-1.2,0,-1.1 R-1.2,0,1.1 W2,0,-.3 B.35,0,0 y-.08'),f:pc('')},fire(d,h){const a=face_(),L=h<=.5?[[0,0],[2.1,0],[-2.1,0],[0,2.1],[0,-2.1]]:[[0,0],[2.1,.6],[-2.1,.6]];for(const[u,v]of L){const[x,z]=inRoom(P.x+Math.cos(a)*u+Math.sin(a)*v,P.z-Math.sin(a)*u+Math.cos(a)*v);lob(flask('#6fe04a',1.2),x,z,.9,()=>{});disc({x,z,r:1.05,t:.9,c:'#7ae02a',dmg:7,push:2,pois:3,fn:(x,z)=>poolAt(x,z)})}}},
 mix:{dur:1.7,at:.6,cine:'混合大爆炸',v:'s2',p:{c:pc('R-1.5,0,1.4 L-1.5,0,-1.4 W2.2,0,-.5 B-.1,0,0'),s:pc('R-1.6,0,-.5 L-1.6,0,.5 W2.6,0,.4 B.2,0,0 y-.05'),f:pc('')},fire(d,h){const x=P.x,z=P.z,a=face_();for(const s of[-1,1])lob(flask(s>0?'#ff4a2a':'#4ac8ff',1.9),x,z,1.25,()=>{},2.8,[TS.x+Math.cos(a)*s*2.4,1.8,TS.z-Math.sin(a)*s*2.4]);disc({x,z,r:2.5,t:1.25,c:'#ff7a1a',dmg:22,push:12,fly:1,fn:(x,z)=>{boomFx(x,z,1.7);boomFx(x+.8,z-.6,1,'#c04aff')}});for(const q of hz.filter(q=>q.pool)){const p=q.pool;q.life=Math.min(q.life,q.t+1.3);disc({x:p[0],z:p[1],r:1.7,t:1.28,c:'#ff7a1a',dmg:15,push:8,fn:(x,z)=>boomFx(x,z,1.1,'#8aff4a')})}}},
 /* 地科 */
 meteor:{dur:2.2,at:.6,cine:'隕石雨',v:'s0',p:{c:pc('R-.6,0,.4 L-.6,0,-.4 W1.5,0,0 B.35,0,0 y-.12'),s:pc('R-3,0,.3 L-3,0,-.3 W1.3,0,0 B-.3,0,0 y.05'),hold:1,f:pc('')},fire(d,h){const n=h<=.5?14:9;for(let i=0;i<n;i++)later(.01+i*.2,()=>{const k=i%3==0,[x,z]=inRoom(P.x+(k?0:rnd(-3.4,3.4)),P.z+(k?0:rnd(-3.4,3.4))),T_=1.15,g=new T.Group();g.add(rockMesh(.42),fireSprite(0,0,1.5));g.children[1].position.set(0,.55,0);scene.add(g);disc({x,z,r:1.25,t:T_,dmg:15,push:7,fn:(x,z)=>boomFx(x,z,.95)});addHz({life:T_,ms:[g],upd(dt,q){const u=q.t/T_,y=HH*.95*(1-Math.pow(u,2.2))+.2;g.position.set(x+(1-u)*1.6,y,z-(1-u)*1.2);g.children[0].rotation.x+=dt*8;g.visible=u>.35;g.children[1].visible=u<.8}})})}},
 quake:{dur:1.5,at:.62,cine:'地震來啦',v:'s1',p:{c:pc('R-3,0,.2 L-3,0,-.2 W1.2,0,0 B-.3,0,0 y.1'),s:pc('R-.6,0,.1 L-.6,0,-.1 W2.8,0,0 B.7,0,0 y-.22 G-.6,.6'),f:pc('')},fire(d,h){const n=h<=.5?3:2,X=TS.x,Z=TS.z;for(let i=0;i<n;i++)later(.01+i*.85,()=>{sfx.land();shake=.4;const m=flat(ringT,'#ff5a2a',1,1,X,Z,0,1),m2=flat(ringT,'#ffd9a0',1,1,X,Z,0,.8);let r=.6;addHz({life:1.9,ms:[m,m2],upd(dt,q){const sp=6.2;r+=sp*dt;m.scale.set(r*2.12,r*2.12,1);m2.scale.set(r*1.9,r*1.9,1);const d=Math.hypot(P.x-X,P.z-Z),ti=(d-r-.25)/sp;if(R()<dt*30){const a=R()*7;puffs(X+Math.sin(a)*r,.15,Z+Math.cos(a)*r,1,.6,'#d9b98a')}if(!q.c&&ti>0&&ti<.4){q.c=1;cue(ti,1);redSign(ti)}if(!q.h&&d-r<.3){q.h=1;if(d-r>-.6)hurtP(X,Z,14,8)}}})})}},
 armor:{dur:1.2,at:.6,cine:'岩石護甲',v:'s2',p:{c:pc('R-1,0,1 L-1,0,-1 W1.4,0,0 B.3,0,0 y-.15'),s:pc('R-1.7,0,-.6 L-1.7,0,.6 W1.4,0,.4 B-.12,0,0 y0'),f:pc('')},fire(){B.arm=3;tea.rock.visible=true;puffs(TS.x,1,TS.z,14,1,'#d9c3a0');sfx.crash();sfx.boom();toast('岩石護甲！用重打敲碎',1.6)}},
 boulder:{dur:1.3,at:.75,p:{c:pc('R-3,0,.2 L-3,0,-.2 W1.2,0,0 B-.35,0,0 y.04'),s:pc('R-1,0,0 L-1,0,0 W2.6,0,0 B.5,0,0 y-.1'),f:pc('')},pre(){rollBall(rockMesh(.7),.7,1.7,.75,10,19)},fire(){sfx.leapUp()}},
 /* 物理 */
 bowl:{dur:1.25,at:.72,cine:'牛頓牌保齡球',v:'s0',p:{c:pc('R.9,0,.2 L-1.2,0,-.3 E-.1,-1 B.4,.5,0 y-.18 G-.6,.7'),s:pc('R-1.8,0,0 L-.6,0,-.6 E0,-.8 B.45,-.3,0 y-.2 G-1,.8'),f:pc('')},pre(){rollBall(bowlMesh(),.42,1.15,.74,13.5,21)},fire(){sfx.swing('W',0)}},
 bowl2:{dur:2,at:.72,cine:'牛頓牌保齡球',v:'s0',p:{c:pc('R.9,0,.2 L.9,0,-.2 E-.1,-.1 B.45,0,0 y-.18 G-.6,.7'),s:pc('R-1.8,0,0 L-1.8,0,0 E0,0 B.5,0,0 y-.2 G-1,.8'),f:pc('')},pre(){for(let i=0;i<3;i++)later(.01+i*.5,()=>rollBall(bowlMesh(),.42,1.15,.74,13.5,18,(i-1)*.06))},fire(){sfx.swing('W',0)}},
 feather:{dur:1,at:.5,cine:'羽毛遮眼',v:'s1',p:{c:pc('R-1.2,0,1.3 L-1.2,0,-1.3 B-.1,0,0'),s:pc('R-1.7,0,-.5 L-1.7,0,.5 E-.1,-.1 B.25,0,0'),f:pc('')},fire(){nz(.8,900,2400,.6,{att:.3});for(let i=0;i<34;i++){const m=new T.Mesh(gm('fea',()=>new T.PlaneGeometry(.11,.34)),gm('feam',()=>new T.MeshBasicMaterial({map:tex(64,192,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#fdfdfb';x.beginPath();x.moveTo(32,4);x.bezierCurveTo(66,50,60,130,36,176);x.lineTo(28,176);x.bezierCurveTo(4,130,-2,50,32,4);x.fill();x.strokeStyle='#b9c2cc';x.lineWidth=2;for(let i=0;i<13;i++){x.beginPath();x.moveTo(32,24+i*11);x.lineTo(i%2?56:8,14+i*11);x.stroke()}x.lineWidth=4;x.beginPath();x.moveTo(32,8);x.lineTo(32,190);x.stroke()}),transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false})));m.position.set(rnd(-.42,.42),rnd(.1,1.3),rnd(-.75,-.42));m.renderOrder=20;m.v=rnd(.14,.3);m.ph=R()*6;m.life=rnd(3.2,4.6);vs.add(m);plumes.push(m)}}},
 grav:{dur:1.6,at:.6,cine:'重力反轉',v:'s2',p:{c:pc('R-.6,0,.4 L-.6,0,-.4 B.35,0,0 y-.15 E-.8,-.8'),s:pc('R-2.9,0,.5 L-2.9,0,-.5 B-.25,0,0 y.12 E-.1,-.1'),hold:1,f:pc('')},fire(d,h){for(let i=0;i<(h<=.5?2:1);i++)later(.01+i*1.5,()=>disc({x:P.x,z:P.z,r:1.75,t:1.2,follow:1,fk:4,lockT:.55,c:'#a04aff',tick:(u,q)=>{if(R()<.5){const a=R()*7,r=R()*1.7;pop('●','#c99aff',[q.zone.x+Math.sin(a)*r,.1,q.zone.z+Math.cos(a)*r],.07,[0,2.4,0],.7)}},fn:(x,z)=>{wave(x,z,'#c99aff',5,.6);tone(120,620,.7,.4,'triangle');if(Math.hypot(P.x-x,P.z-z)<1.85&&!dash&&inv<=0&&!fly){lev={t:0};stopAtk();guard=false;stunT=1.5;toast('重力反轉！',.9)}else if(Math.hypot(P.x-x,P.z-z)<3.2)evade();for(const p of props)if(Math.hypot(p.b.position.x-x,p.b.position.z-z)<2.4){p.b.wakeUp();p.b.velocity.y=5.5}}}))}},
 pend:{dur:1.25,at:.6,y:1,p:{c:pc('L-1.5,0,-1.3 R-1,0,.4 B0,-.6,0'),s:pc('L-1.5,0,.6 R-.9,0,.4 B.1,.5,0'),f:pc('')},fire(){const s=R()<.5?1:-1,a=yaw,T_=.85,x=P.x,z=P.z,rx=Math.cos(a)*s,rz=-Math.sin(a)*s,g=new T.Group(),b=mesh(sphG,METAL('#c9d2d8'),[0,-2.6,0],[.34,.34,.34],g);b.material.own=0;mesh(cylG,'#dfe4e6',[0,-1.3,0],[.012,2.6,.012],g,false);g.position.set(x,3.95,z);strip({x:x+rx*2.6,z:z+rz*2.6,a:Math.atan2(-rx,-rz),w:.8,l:5.2,t:T_,c:'#ffc81e'});const o={c:0,h:0};addHz({life:T_+.5,ms:[g],upd(dt,q){const u=q.t-T_,an=q.t<T_-.38?1.15:1.15*Math.cos(Math.min(PI,(q.t-T_+.38)/.38*PI/2));g.rotation.set(0,0,0);g.quaternion.setFromAxisAngle(new T.Vector3(-rz,0,rx).normalize(),an);if(!o.c&&q.t>T_-cueT()){o.c=1;Math.hypot(P.x-x,P.z-z)<1.4&&cue(T_-q.t)}if(!o.h&&q.t>=T_){o.h=1;sfx.swing('W',s);if(Math.hypot(P.x-x,P.z-z)<.9){const r=hurtP(x+rx,z+rz,14,9,{y:1});if(r=='perfect'){parriedFar()}}else evade()}}})}},
 /* 歷史 */
 army:{dur:1.4,at:.6,cine:'兵馬俑聽令',v:'s0',p:{c:pc('R-1,0,.4 L-1.2,0,.4 W1.2,0,0 B.1,.2,0 y-.05'),s:pc('R-2.9,0,.3 L-1.4,0,-.8 W1.4,0,0 B-.15,0,0 y.04'),hold:1,f:pc('')},fire(d,h){const a=face_(),n=h<=.5?3:2;for(let i=0;i<n;i++){const b=a+(i-(n-1)/2)*1.1;addMob(TS.x+Math.sin(b)*1.8,TS.z+Math.cos(b)*1.8)}toast('兵馬俑！打碎他們',1.3)}},
 arrows:{dur:1.9,at:.6,cine:'萬箭齊發',v:'s1',p:{c:pc('R-1.2,0,.6 L-1.6,0,-.3 W1.2,0,-.3 B0,.6,0'),s:pc('R-1.7,0,-.2 L-1.2,0,-.5 W2.9,0,0 B.15,-.3,0'),hold:1,f:pc('')},fire(d,h){for(let w=0;w<(h<=.5?3:2);w++)later(.01+w*.95,()=>{const L=[[P.x,P.z]];for(let i=0;i<9;i++)L.push([P.x+rnd(-3.8,3.8),P.z+rnd(-3.8,3.8)]);for(const[X,Z]of L){const[x,z]=inRoom(X,Z),T_=1.1,g=gm('arw',()=>{const m=new Mix();for(let i=0;i<9;i++){const a=i*2.4,r=.8*Math.sqrt(i/9),q=[Math.sin(a)*r,(i%3)*.22,Math.cos(a)*r];m.add(cyl(.012,.012,.7,5),'#7a5232',q);m.add(new T.ConeGeometry(.03,.12,5),'#9fb0b4',[q[0],q[1]-.38,q[2]],[PI,0,0]);m.add(rbox(.07,.12,.006,.001),'#c23b2e',[q[0],q[1]+.3,q[2]])}return m.geo()}),m=new T.Mesh(g,PAINT);m.rotation.y=R()*6;scene.add(m);disc({x,z,r:.95,t:T_,dmg:14,push:5,fn:(x,z)=>{puffs(x,.2,z,2,.5);addHz({life:1,ms:[m],upd(){}});nz(.08,1800,700,.5)}});const hh=addHz({life:T_-.005,ms:[m],upd(dt,q){const u=q.t/T_;m.visible=u>.7;m.position.set(x,.45+(1-u)*12,z)}});hh.arr=m}nz(.9,2600,700,.8,{att:.5})})}},
 fire:{dur:1.6,at:.65,cine:'烽火連城',v:'s2',p:{c:pc('R-1.5,0,1.3 L-1.4,0,-1 W2.7,0,-.4 B.05,.9,0 y-.08'),s:pc('R-1.5,0,-.8 L-1.4,0,.4 W2.9,0,.3 B.15,-.7,0'),f:pc('')},fire(d,h){const x=(P.x+TS.x)/2,z=(P.z+TS.z)/2,r=4.6,ms=[];for(let i=0;i<30;i++){const a=i*PI/15,X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;if(!inWall(X,Z))ms.push(fireSprite(X,Z,1.25))}nz(1.2,300,1200,1,{att:.4});addHz({life:7,ms,d:8,upd(dt,q){flick(ms,q.t);const k=Math.hypot(P.x-x,P.z-z);if(Math.abs(k-r)<.5&&burn(q)){const s=k<r?-1:1;KV.x=(P.x-x)/k*s*5;KV.z=(P.z-z)/k*s*5}}});const a0=face_();for(const o of h<=.5?[-.7,0,.7]:[-.4,.4]){const b=a0+o,X=TS.x,Z=TS.z,l=6;strip({x:X,z:Z,a:b,w:1.1,l,t:1,dmg:14,push:6,fn:()=>{const f=[];for(let i=1;i<=6;i++)f.push(fireSprite(X+Math.sin(b)*i*l/6.2,Z+Math.cos(b)*i*l/6.2,1.15));const zn={x:X,z:Z,a:b,w:.9,l};addHz({life:3,ms:f,zone:zn,quiet:1,d:7,upd(dt,q){flick(f,q.t);if(inZ(zn))burn(q)}})}})}}},
 /* 導師（隱藏） */
 fly:{dur:.75,at:.35,cine:'板擦飛舞',v:'s0',y:1,p:{},fire(d,h){const n=h<=.5?10:7;for(let i=0;i<n;i++){const e=mkEraser();e.scale.setScalar(1.35);const a0=i*PI*2/n;pj({m:e,show:1,x:TS.x,y0:1.5,z:TS.z,sp:20,y:1,delay:.55+i*.2,dmg:9,spin:14,hov:(p,dt)=>{const a=a0+clock*6;p.m.position.set(TS.x+Math.sin(a)*1.35,1.45+.3*Math.sin(a*2),TS.z+Math.cos(a)*1.35)}})}}},
 rain:{dur:2.5,at:.4,cine:'粉筆歸宗',v:'s1',p:{},fire(d,h){const n=300,m=new T.InstancedMesh(cylG,gm('chk',()=>Std({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:.5})),n),o=new T.Object3D(),W_=h<=.5?6:4;m.frustumCulled=false;const cols=CH.map(c=>new T.Color(c));for(let i=0;i<n;i++)m.setColorAt(i,cols[i%5]);const T0=.95,T1=.46;let a=face_(),tg=[];
   for(let w=0;w<W_;w++)later(T0+w*T1+.01,()=>{const b=face_();strip({x:TS.x,z:TS.z,a:b,w:1.9,l:12,t:.42,dmg:15,push:7,fn:()=>{sfx.chalk();sfx.swing('W',0);shake=.25;tg[w]=[b,0]}})});
   addHz({life:T0+W_*T1+.8,ms:[m],upd(dt,q){for(let i=0;i<n;i++){const w=i%W_,g=tg[w],k=(i/W_|0)/(n/W_);if(g){const s=(q.t-(T0+w*T1+.43))*26-k*3,l=((i*7.3)%1-.5);o.position.set(TS.x+Math.sin(g[0])*s+Math.cos(g[0])*(((i*37)%100)/100-.5)*1.8,Math.max(.25,2.5+(((i*53)%100)/100)*.8-s*.26),TS.z+Math.cos(g[0])*s-Math.sin(g[0])*(((i*37)%100)/100-.5)*1.8);o.rotation.set(PI/2,0,-g[0]);o.rotation.order='YXZ';o.rotation.set(PI/2+.25,g[0],0);o.scale.set(.036,s<0||s>13?.001:.34,.036)}else{const u=Math.min(1,q.t/T0),r=(3.2-2.1*u)*(.5+.5*((i*29)%100)/100),an=i*2.4+q.t*(5+u*7);o.position.set(TS.x+Math.sin(an)*r,2.2+(((i*13)%100)/100)*1.2*(1-u*.4),TS.z+Math.cos(an)*r);o.rotation.set(1.2,an,0);o.scale.set(.026,.24,.026)}o.updateMatrix();m.setMatrixAt(i,o.matrix)}m.instanceMatrix.needsUpdate=true}})}},
 blink:{dur:.22,at:.08,cine:'太慢了',v:'s2',p:{},fire(){puffs(TS.x,1,TS.z,10,1);for(const o of[0,.7,-.7,1.5,-1.5,PI]){const a=yaw+o;if(ray(P.x,P.z,Math.sin(a),Math.cos(a),2.2)>=2.15){TS.x=P.x+Math.sin(a)*1.9;TS.z=P.z+Math.cos(a)*1.9;break}}B.ang=face_();tlx=TS.x;tlz=TS.z;puffs(TS.x,1,TS.z,10,1);wave(TS.x,TS.z,'#ffffff',3,.3);nz(.2,3000,600,.8);tone(900,200,.15,.3)}}
};
Object.assign(SP,{
 acid:{dur:1.35,at:.55,cine:'強酸腐蝕',p:{c:pc('R-2.9,0,.5 L-1.4,0,-.6 W1.6,0,-.2 B-.25,.5,0 y.03'),s:pc('R-1.1,0,-.4 L-.8,0,-.6 W2.6,0,.2 B.35,-.4,0'),f:pc('')},fire(d,h){const n=h<=.5?4:3;for(let i=0;i<n;i++)later(.01+i*.32,()=>{const[x,z]=inRoom(P.x+pvx*.4*(i%2)+(i>1?rnd(-2,2):0),P.z+pvz*.4*(i%2)+(i>1?rnd(-2,2):0));lob(flask('#eaff2a',1.7),x,z,.95,()=>{});disc({x,z,r:1.35,t:.95,c:'#e2f51a',dmg:6,push:2,fn:(x,z)=>puddle(x,z,1.35,5,'#d8f01a','#fbffb0',corrode)})})}},
 lava:{dur:1.6,at:.65,cine:'岩漿噴發',p:{c:pc('R-3,0,.2 L-3,0,-.2 W1.2,0,0 B-.3,0,0 y.1'),s:pc('R-.6,0,.1 L-.6,0,-.1 W2.8,0,0 B.7,0,0 y-.22 G-.6,.6'),f:pc('')},fire(d,h){const n=h<=.5?5:3,a=R()*7;for(let i=0;i<n;i++){const q=a+i*PI*2/Math.max(1,n-1),[x,z]=inRoom(P.x+(i?Math.sin(q)*2.9:0),P.z+(i?Math.cos(q)*2.9:0));disc({x,z,r:1.25,t:1.15,c:'#ff6a1a',dmg:9,push:3,fn:(x,z)=>{boomFx(x,z,.7);puddle(x,z,1.25,8,'#ff5a12','#ffe27a',ignite,1)}})}const b=face_();for(const o of[-1,1])addMob(TS.x+Math.sin(b+o)*1.8,TS.z+Math.cos(b+o)*1.8,1);shake=.4;sfx.boom()}},
 giant:{dur:1.5,at:.7,cine:'站在巨人的肩膀上',p:{c:pc('R-.6,0,.4 L-.6,0,-.4 B.35,0,0 y-.15 E-.8,-.8'),s:pc('R-2.9,0,.5 L-2.9,0,-.5 B-.25,0,0 y.12 E-.1,-.1'),hold:1,f:pc('')},fire(){B.big=12;shake=.5;sfx.boom();wave(TS.x,TS.z,'#b48cff',7,.6);wave(TS.x,TS.z,'#ffffff',5,.5);puffs(TS.x,.4,TS.z,14,1.1);tone(60,150,.9,.5,'triangle');toast('巨人化！攻擊不會被打斷',1.6)}},
 pit:{dur:1.6,at:.65,cine:'焚書坑儒',p:{c:pc('R-1.5,0,1.3 L-1.4,0,-1 W2.7,0,-.4 B.05,.9,0 y-.08'),s:pc('R-1.5,0,-.8 L-1.4,0,.4 W2.9,0,.3 B.15,-.7,0'),f:pc('')},fire(d,h){const n=h<=.5?6:4,L=[];for(let i=0,k=0;i<n&&k<60;k++){const a=R()*7,r=i?rnd(2.1,4.6):0,[x,z]=inRoom(P.x+Math.sin(a)*r,P.z+Math.cos(a)*r);if(i&&(L.some(q=>Math.hypot(q[0]-x,q[1]-z)<2.2)||inWall(x,z)))continue;L.push([x,z]);i++}for(const[x,z]of L)disc({x,z,r:.95,t:1.15,c:'#ff7a1a',dmg:8,push:4,fn:pitAt});toast('地上會塌！別踩進坑裡',1.5)}},
 bury:{dur:1.75,at:.95,p:{c:pc('R-3,0,.2 L-3,0,-.2 W1.2,0,0 B-.35,0,0 y.12'),s:pc('R-.7,0,0 L-.7,0,0 W2.8,0,0 B.6,0,0 y-.2 G-.7,.6'),f:pc('')},pre(){const a=Math.atan2(TS.x-P.x,TS.z-P.z);B.path=[[P.x+Math.sin(a)*1.7,P.z+Math.cos(a)*1.7]]},fire(){boomFx(P.x,P.z,1.3,'#ff4a1a');shake=.7;sfx.slam();if(MP)mpNpc({x:TS.x,z:TS.z,r:2.4},26);meOut(()=>{pinT=0;if(dst()<3.4)hurtP(TS.x,TS.z,26,13,{fly:1})})}}
});
// 地上的灼傷區：岩漿、強酸
function puddle(x,z,r,life,c,c2,hit,fire){const m=flat(fillT,c,r*2.1,r*2.1,x,z,0,.95),m2=flat(discT,c2,r*2.1,r*2.1,x,z,0,.7),f=[];if(fire)for(let i=0;i<4;i++){const a=i*1.57+R(),q=r*rnd(.35,.75);f.push(fireSprite(x+Math.sin(a)*q,z+Math.cos(a)*q,.7))}addHz({life,ms:[m,m2,...f],zone:{x,z,r},quiet:1,upd(dt,q){const k=Math.min(1,(life-q.t)*1.4);m2.scale.setScalar(r*2.1*(1+.04*Math.sin(q.t*4)));m.material.opacity=.95*k;m2.material.opacity=.7*k;flick(f,q.t);for(const s of f)s.material.opacity=k;if(R()<dt*8)pop('●',c2,[x+rnd(-r,r)*.7,.1,z+rnd(-r,r)*.7],rnd(.05,.12),[0,rnd(.5,1.3),0],.6);if(k>.5&&Math.hypot(P.x-x,P.z-z)<r*.95)hit()}})}
// 焚書坑儒的坑：踩到會被釘住，老師立刻衝過來補一記大招；側閃可以飛越
const pitT=()=>gm('pit',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);const ring=(r,j,c)=>{x.fillStyle=c;x.beginPath();for(let i=0;i<22;i++){const a=i*PI/11,q=r*(1+j*Math.sin(i*7.3)*.5);x.lineTo(128+Math.cos(a)*q,128+Math.sin(a)*q)}x.closePath();x.fill()};ring(120,.1,'#7a5a3c');ring(106,.12,'#4a3220');ring(92,.1,'#1a0f08');const g=x.createRadialGradient(128,128,10,128,128,88);g.addColorStop(0,'#000');g.addColorStop(.75,'#080402');g.addColorStop(1,'#08040200');x.fillStyle=g;x.fillRect(0,0,w,w)}));
function pitAt(x,z){const m=flat(pitT(),'#ffffff',2,2,x,z,R()*6,1),ms=[m];puffs(x,.2,z,7,.9,'#d9b98a');sfx.crash();for(let i=0;i<3;i++){const a=i*2.1+R(),X=x+Math.sin(a)*1.02,Z=z+Math.cos(a)*1.02,b=new T.Mesh(gm('bkb',()=>new T.BoxGeometry(.26,.07,.34)),gm('bkm'+i,()=>Std({color:['#7a2f26','#2f4f7a','#c9a34e'][i]})));b.position.set(X,.04+gy(X,Z),Z);b.rotation.y=R()*6;b.castShadow=true;ms.push(b,fireSprite(X,Z,.55))}
 addHz({life:9,ms,zone:{x,z,r:.78},quiet:1,upd(dt,q){flick(ms,q.t);m.material.opacity=Math.min(1,(9-q.t)*2);if(q.t<.5||q.t>8.6||clock<pinN||pinT>0||dash||fly||lev||inv>0||cineT>0||B.st=='dead'||MP&&MP.down||Math.hypot(P.x-x,P.z-z)>.72)return;
  P.x=x;P.z=z;pinN=clock+5;stopAtk();guard=false;const go_=!morph()&&!['stagger','hop'].includes(B.st)&&!(B.pr>0)&&dst()<9&&sees(TS,P);pinT=stunT=go_?1.25:.8;ignite();sfx.crush();shake=Math.max(shake,.25);puffs(x,.3,z,6,.8,'#d9b98a');toast('掉進坑裡，被釘住了！',1.1);if(go_){if(MP)mpAct({t:'by'});else{B.q=[];B.keep=B.re=0;castSp('bury')}}q.life=Math.min(q.life,q.t+1.6)}})}

/* ---------- A：民意沸騰／聽力測驗／過去式 ---------- */
var cv_n=0;
const cv_M=new T.Matrix4(),cv_A=new T.Matrix4(),cv_O=new T.Object3D();
function cv_mat(x,y,z,ry,rx,s){cv_O.position.set(x,y,z);cv_O.rotation.order='YXZ';cv_O.rotation.set(rx,ry,0);cv_O.scale.setScalar(s);cv_O.updateMatrix();return cv_O.matrix}
/* 抗議同學：身體、上衣（換色）、腿、四種標語牌，全部是 InstancedMesh */
function cv_crowdGeo(){return gm('cv_cg',()=>{const sk='#efbf96',hr='#2b1d18',b=new Mix(),s=new Mix(),l=new Mix();
 b.add(new T.SphereGeometry(.15,14,10),sk,[0,1.36,0],0,[.95,1.05,.95]).add(new T.SphereGeometry(.165,14,8,0,PI*2,0,PI*.52),hr,[0,1.385,-.015],[-.25,0,0]).add(cyl(.05,.06,.1,8),sk,[0,1.19,0]);
 for(const q of[-1,1])b.add(new T.SphereGeometry(.02,6,5),'#1b1512',[q*.055,1.38,.135]).add(rbox(.05,.012,.01,.003),hr,[q*.055,1.425,.137],[0,0,-q*.35]).add(new T.CapsuleGeometry(.042,.24,3,8),sk,[q*.13,1.48,.13],[.35,0,q*.35]).add(new T.SphereGeometry(.052,8,6),sk,[q*.03,1.63,.19]);
 b.add(new T.SphereGeometry(.036,8,6),'#7a1a1a',[0,1.29,.128],0,[1,1.15,.5]).add(cyl(.016,.016,.75,6),'#a8794a',[0,1.78,.2]).add(loft([[.56,.15,.11,0,0,'#2c3f6e'],[.72,.155,.115,0,0,'#2c3f6e']],12));
 s.add(loft([[.68,.165,.12,0,0,'#ffffff'],[.9,.165,.125,0,0,'#ffffff'],[1.08,.18,.125,0,0,'#ffffff'],[1.17,.09,.08,0,0,'#ffffff']],14));for(const q of[-1,1])s.add(new T.CapsuleGeometry(.062,.13,3,8),'#ffffff',[q*.2,1.2,.04],[.5,0,q*.25]);
 l.add(new T.CapsuleGeometry(.065,.42,3,8),'#2c3f6e',[0,-.26,0]).add(rbox(.1,.08,.2,.02),'#f4f4f4',[0,-.55,.04]);return[b.geo(),s.geo(),l.geo()]})}
const cv_SG=[['反對','#fffdf2','#c2181f'],['抗議','#ffe15a','#1b2c52'],['表決','#d6342a','#ffffff'],['民主','#dff3ff','#14508c']];
function cv_crowd(){const k=cv_n++%3;return gm('cv_cr'+k,()=>{const g=cv_crowdGeo(),I=(g,m,n,sh)=>{const q=new T.InstancedMesh(g,m,n);q.frustumCulled=false;q.castShadow=!!sh;return q},sg=gm('cv_sg',()=>new T.BoxGeometry(.78,.46,.03));
 const o={b:I(g[0],PAINT,34,1),s:I(g[1],PAINT,34,1),l:I(g[2],PAINT,68),w:cv_SG.map((w,i)=>I(sg,gm('cv_sm'+i,()=>{const t=wordTex(w[0],w[1],w[2]);return new T.MeshStandardMaterial({map:t,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:.4,roughness:.8})}),10))};o.s.setColorAt(0,new T.Color('#fff'));o.ms=[o.b,o.s,o.l,...o.w];return o})}
/* 一排人從 x=-dir*7.9 衝到另一側，z=g 附近留空隙 */
function cv_row(dir,g,gap,v){const W_=1.35,X0=-dir*7.9,L=15.8,run=L/v,c=cv_crowd(),ps=[],col=['#ffffff','#ffd9d2','#cfe6ff','#fff0b8','#d7f5cf'],ry=dir*PI/2,k_=new T.Color();
 for(let z=ZF+.55,i=0;z<ZB-.4;z+=.68)if(Math.abs(z-g)>gap/2+.12&&ps.length<34)ps.push({z,o:rnd(-.22,.22),p:R()*6,s:rnd(.94,1.08),w:i++%4});
 ps.forEach((p,i)=>c.s.setColorAt(i,k_.set(col[R()*5|0])));c.s.instanceColor.needsUpdate=true;c.b.count=c.s.count=ps.length;c.l.count=ps.length*2;
 const lo=g-gap/2-ZF,hi=ZB-g-gap/2,band=(w,z)=>{const m=flat(boxT,DNG,17,w,0,z,0,.8),f=flat(solidT,DNG,.1,w*.97,0,z,0,.5);m.w=w;return[m,f]},A_=band(lo,ZF+lo/2),B_=band(hi,ZB-hi/2),G=flat(boxT,'#2bff76',17,gap,0,g,0,.75);
 const ar=new T.Mesh(gm('cv_ar',()=>{const m=new Mix();m.add(new T.ConeGeometry(.34,.5,4),'#3dff83',[0,.25,0],[PI,PI/4,0]).add(rbox(.24,.5,.24,.03),'#3dff83',[0,.72,0]);return m.geo()}),gm('cv_am',()=>GLOW('#25e868',.9)));
 for(const[z,w]of[[ZF,lo],[ZB,hi]])addHz({life:W_+Math.max(.05,clamp((P.x-X0)*dir,0,L)/v),zone:{x:-dir*8.5,z,a:ry,w:w*2,l:17}});
 let put=(X,t,q,sc)=>{const n=[0,0,0,0];ps.forEach((p,i)=>{const j=q?Math.abs(Math.sin(t*11+p.p))*.13:Math.abs(Math.sin(t*7+p.p))*.2,x=X+p.o,y=gy(x,p.z)+j,s=p.s*sc,le=q?.2:0;cv_M.copy(cv_mat(x,y,p.z,ry,le,s));c.b.setMatrixAt(i,cv_M);c.s.setMatrixAt(i,cv_M);
   for(const e of[0,1]){cv_A.makeRotationX(q?Math.sin(t*15+p.p+e*PI)*.95:0);cv_A.setPosition((e?1:-1)*.085,.62,0);c.l.setMatrixAt(i*2+e,cv_A.premultiply(cv_M))}
   cv_A.makeRotationZ(Math.sin(t*9+p.p)*.12);cv_A.setPosition(0,2.12,.225);c.w[p.w].setMatrixAt(n[p.w]++,cv_A.premultiply(cv_M))});c.w.forEach((m,i)=>m.count=n[i]);for(const m of c.ms)m.instanceMatrix.needsUpdate=true};
 put(X0,0,0,.01);sfx.warn();nz(W_,260,700,.5,{att:W_*.7});
 addHz({life:W_+run+.18,ms:[...c.ms,...A_,...B_,G,ar],quiet:1,upd(dt,h){const t=h.t,q=t>=W_,u=Math.min(1,t/W_),X=X0+dir*Math.min(L,Math.max(0,t-W_)*v),sc=t<.25?.01+t*3.96:t>W_+run?Math.max(.01,1-(t-W_-run)/.18):1;put(X,t,q,sc);
   for(const[m,f]of[A_,B_]){f.scale.x=Math.max(.05,17*u);f.position.x=-dir*(8.5-8.5*u);m.material.opacity=q?.5:.7+.3*Math.sin(t*(10+u*20));f.material.opacity=q?.28:.5}
   G.material.opacity=.6+.25*Math.sin(t*8);ar.position.set(clamp(P.x,-7.5,7.5),1.75+.18*Math.sin(t*7)+gy(P.x,g),g);ar.rotation.y=t*2.4;ar.visible=!h.h&&Math.abs(P.z-g)>.5;
   if(!q)return;if(!h.go){h.go=1;sfx.swing('W',0);nz(run,500,160,1.1,{att:.1});for(let i=0;i<4;i++)tone(rnd(210,330),rnd(160,220),.3,.12,'sawtooth',i*.09)}
   if(R()<dt*22){const p=ps[R()*ps.length|0];puffs(X-dir*.4,.15,p.z,1,.55,'#e8dcc4')}if((h.sh=(h.sh||0)-dt)<0){h.sh=.42;const p=ps[R()*ps.length|0];pop('！','#ff4a3a',[X,2.7,p.z],.4,[dir*4,.4,0],.5)}
   if(h.h||P.x>RX+.1)return;const al=(P.x-X)*dir,ti=(al-.5)/v,bad=Math.abs(P.z-g)>gap/2-.02;if(al<-.6){h.h=1;return}if(!h.c&&bad&&ti>0&&ti<.4){h.c=1;cue(ti,1);redSign(ti)}
   if(al<.5){if(bad){h.h=1;const r=hurtP(P.x-dir,P.z+(P.z<g?-.35:.35),12,9);if(r=='safe')evade();else{shake=Math.max(shake,.4);sfx.slam&&sfx.slam()}}}}})}
function cv_protest(d,h){const n=h<=.5?4:3,gap=h<=.5?2.3:2.6,lo=ZF+1.9,hi=ZB-1.9;let g=clamp(P.z,lo,hi),dir=R()<.5?1:-1,s=R()<.5?1:-1;{const ex=Math.max(0,(n-1)*2.6+1.35+15.8/(h<=.5?9.5:8.6)+.25-B.t);B.t+=ex;B.len+=ex}toast('同學衝過來了！站到綠色空隙',1.7);
 for(let i=0;i<n;i++)later(.01+i*2.6,()=>{if(B.st=='dead')return;if(P.x>RX){stampAt(1.6,1.2,14);return}if(!i)g=clamp(P.z,lo,hi);const q=rnd(2.1,2.7);if(g+s*q>hi||g+s*q<lo)s=-s;g+=s*q;if(R()<.5)s=-s;cv_row(dir,g,gap,h<=.5?9.5:8.6);dir=-dir})}
/* 聲波環：先三聲示範，再照同樣的節奏打到玩家。em=每一圈「碰到玩家」的拍點，環的速度隨距離微調，慢動作的延遲(lag)也補回來，所以拍子不會跑掉 */
function cv_listen(d,h){const lo=h<=.5,[a,b]=lo?[[.82,1.15],[1.15,.82]][R()*2|0]:[.9,.9],n=lo?5:3,sp=7.4,D0=.12,demo=[D0,D0+a,D0+a+b],em=[];let e=demo[2]+1.65;for(let i=0;i<n;i++){em.push(e);e+=i%2?b:a}
 const ex=Math.max(0,em[n-1]-.15-B.t);B.t+=ex;B.len+=ex;toast(lo?'注意節奏有長有短！聽完側閃五次':'先聽三拍，再照節奏側閃三次',1.9);
 const bg=gm('cv_bg',()=>new T.CylinderGeometry(1,1,1,56,1,true)),bt=gm('cv_bt',()=>tex(8,64,(x,w,H)=>{const g=x.createLinearGradient(0,H,0,0);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,H)}));
 const rs=em.map((t,i)=>{const m=flat(ringT,'#ff2a4a',1,1,0,0,0,1),k=flat(ringT,'#ffd9e6',1,1,0,0,0,.8),w=new T.Mesh(bg,new T.MeshBasicMaterial({map:bt,color:'#ff4f86',transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide,toneMapped:false}));w.own=1;w.renderOrder=5;for(const q of[m,k,w])q.visible=false;return{t,ms:[m,k,w],x:0,z:0,rad:0}});let di=0,lag=0;
 addHz({life:em[n-1]+2.6,ms:rs.flatMap(r=>r.ms),quiet:1,upd(dt,q){if(B.st=='dead')return false;zt=0;zNo=clock+.1;if(slow>0)lag+=dt*7.33;const t=q.t+lag;
  while(di<3&&t>=demo[di]){di++;tone(988,988,.2,.42,'sine');tone(1976,1976,.12,.12,'sine');ring2(TS.x,TS.z,'cyan',5,.42);pop('♪','#7fe0ff',[TS.x-Math.cos(B.ang)*.85,1.75+gy(TS.x,TS.z),TS.z+Math.sin(B.ang)*.85],.6,[0,.7,0],.6);pop(''+di,'#ffffff',[TS.x+Math.cos(B.ang)*.85,1.75+gy(TS.x,TS.z),TS.z-Math.sin(B.ang)*.85],.8,[0,.15,0],.62)}
  rs.forEach((r,i)=>{if(!r.on){const D=Math.hypot(P.x-TS.x,P.z-TS.z);if(r.t-t<=clamp(D/sp,.3,1.3)){r.on=1;r.x=TS.x;r.z=TS.z;for(const m of r.ms){m.visible=true;m.position.x=r.x;m.position.z=r.z}r.ms[2].position.y=.5;nz(.25,500,1500,.45,{att:.04});boomP(r.x,1.5,r.z,'pink',{n:8,v:4,s:.14,al:1})}}
   const ti=r.t-t,dd=r.on?Math.hypot(P.x-r.x,P.z-r.z):99;if(r.on)r.rad+=(r.h?sp:clamp((dd-.2-r.rad)/Math.max(ti,.02),2,17))*dt;const rad=r.rad;
   if(r.on){const o=rad>14?Math.max(0,1-(rad-14)/6):1;r.ms[0].scale.set(rad*2.14,rad*2.14,1);r.ms[1].scale.set(rad*1.98,rad*1.98,1);r.ms[2].scale.set(rad,.9+.25*Math.sin(t*16+i),rad);r.ms[0].material.opacity=o;r.ms[1].material.opacity=.75*o;r.ms[2].material.opacity=(r.h?.35:.8)*o;if(o<=0)for(const m of r.ms)m.visible=false}
   if(r.h)return;if(!r.c&&ti<.4&&(!i||rs[i-1].h)){r.c=1;cue(Math.max(.1,ti),1);redSign(ti)}
   if(r.on&&dd-rad<.25){r.h=1;tone(988,988,.2,.36,'sine');const k=hurtP(dd<.15?P.x+Math.sin(yaw)*-.3:r.x,dd<.15?P.z-Math.cos(yaw)*.3:r.z,lo?11:13,6);if(k=='safe')pop('♪','#8affc0',eye(1.1,.35),.3,[0,.6,0],.5);else boomP(P.x,1.1,P.z,'pink',{n:12,v:4,s:.16,sh:'shard'})}})}})}
/* 過去式：老師一秒前的殘影。整個老師合成一個 SkinnedMesh（每個零件＝一根骨頭），直接套用一秒前錄下的世界矩陣；只畫 2 次（先寫深度、再上色） */
const CV_PAST_DMG=.5,CV_PAST_LAG=1,CV_PAST_LIFE=12; // 傷害倍率（0＝只有視覺）、落後秒數、持續秒數
var cv_gh=null;
function cv_reset(){const g=cv_gh;if(!g)return;cv_gh=null;for(const m of g.ms){scene.remove(m);m.material.dispose()}g.ms[0].geometry.dispose();g.sk.dispose()}
function cv_ghost(){cv_reset();tea.g.updateMatrixWorld(true);const src=[],vis=o=>{for(;o&&o!==tea.g;o=o.parent)if(!o.visible)return false;return true};
 tea.g.traverse(o=>{if(!o.isMesh||!vis(o)||!o.geometry.attributes.normal)return;const m=Array.isArray(o.material)?o.material[0]:o.material;if(m.transparent&&m!==tea.fm)return;src.push(o)});
 let nv=0,ni=0;for(const o of src){const g=o.geometry;nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
 const p=new Float32Array(nv*3),n=new Float32Array(nv*3),si=new Uint16Array(nv*4),sw=new Float32Array(nv*4),ix=new Uint32Array(ni);let v=0,q=0;
 src.forEach((o,b)=>{const g=o.geometry,P_=g.attributes.position,N=g.attributes.normal,c=P_.count;for(let i=0;i<c;i++){const j=v+i;p[j*3]=P_.getX(i);p[j*3+1]=P_.getY(i);p[j*3+2]=P_.getZ(i);n[j*3]=N.getX(i);n[j*3+1]=N.getY(i);n[j*3+2]=N.getZ(i);si[j*4]=b;sw[j*4]=1}
  if(g.index){const I=g.index.array;for(let i=0;i<I.length;i++)ix[q++]=I[i]+v}else for(let i=0;i<c;i++)ix[q++]=v+i;v+=c});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));g.setIndex(new T.BufferAttribute(ix,1));
 const bones=src.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=b.matrixWorldAutoUpdate=false;return b}),sk=new T.Skeleton(bones,src.map(()=>new T.Matrix4()));
 const m1=new T.MeshBasicMaterial({colorWrite:false,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:8,transparent:true}),m2=Std({color:'#7a3cff',emissive:'#6a2cff',emissiveIntensity:.55,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:8});rimOn(m2,'#e6c8ff',1.5);
 const ms=[m1,m2].map((m,i)=>{const o=new T.SkinnedMesh(g,m);o.bindMode='detached';o.bind(sk,new T.Matrix4());o.frustumCulled=false;o.castShadow=o.receiveShadow=false;o.renderOrder=6+i*.5;o.visible=false;return o});
 return cv_gh={ms,sk,bones,src,H:[],free:[],nv}}
/* 每格錄一次；取一秒前那格。老師普攻揮出時記下位置與方向，一秒後殘影打出同一下 */
function cv_past(d,h){for(let i=hz.length;i--;)if(hz[i].cvp)killHz(i);const G=cv_ghost(),ev=[],n=G.src.length;let last=null,cur=null;toast('過去式！一秒前的老師也會打人',1.7);
 addHz({life:CV_PAST_LAG+CV_PAST_LIFE,ms:G.ms,quiet:1,cvp:1,upd(dt,q){if(cv_gh!==G)return false;if(B.st=='dead'||B.st=='stagger'){puffs(G.ms[1].visible&&cur?cur.x:TS.x,1,cur?cur.z:TS.z,6,.9,'#cdb0ff');cv_reset();return false}
   if(dt<=0)return;const t=q.t;
   // 揮出判定：上一格還在 wind 而且時間剛好走完
   if(last&&CV_PAST_DMG>0&&(MP?last.bw<MP.bw:last.st=='wind'&&last.t<=last.dt+.002&&!(B.st=='wind'&&B.t<=last.t&&B.t>0))&&t+CV_PAST_LAG<q.life)ev.push({t:t-dt+CV_PAST_LAG,x:TS.x,z:TS.z,a:B.ang,K:last.K,r:last.r,arc:last.arc,dir:last.dir,M:last.M});
   last={st:B.st,bw:MP&&MP.bw,t:B.t,dt,K:B.kind,r:B.reach,arc:B.mv&&B.mv.a||(B.dir?1.3:1),dir:B.dir,M:B.mv};
   const f=G.free.pop()||{m:new Float32Array(n*16)};f.t=t;f.x=TS.x;f.z=TS.z;f.a=B.ang;tea.g.updateMatrixWorld(true);for(let i=0;i<n;i++)f.m.set(G.src[i].matrixWorld.elements,i*16);G.H.push(f);
   while(G.H.length>1&&G.H[1].t<=t-CV_PAST_LAG)G.free.push(G.H.shift());
   const o=G.H[0];if(o.t>t-CV_PAST_LAG)return;cur=o;for(let i=0;i<n;i++)G.bones[i].matrixWorld.fromArray(o.m,i*16);
   if(!q.on){q.on=1;for(const m of G.ms)m.visible=true;ring2(o.x,o.z,'purple',4.4,.5);boomP(o.x,1.2,o.z,'purple',{n:14,v:4,s:.18,sh:'shard'});tone(300,900,.4,.2,'sine')}
   // 和本尊疊在一起時淡掉，免得糊成一團
   const gap=Math.hypot(o.x-TS.x,o.z-TS.z),k=Math.min(1,(t-CV_PAST_LAG)/.3,(q.life-t)/.5);G.ms[1].material.opacity=k*(.2+.42*ss(.1,.8,gap));
   if(R()<dt*16)piece('gem',o.x+rnd(-.4,.4),rnd(.2,2),o.z+rnd(-.4,.4),0,rnd(.4,1.2),0,rnd(.06,.12),rc('purple'),.6,0,1);
   for(let i=ev.length;i--;){const e=ev[i],lf=e.t-t,D_=Math.hypot(P.x-e.x,P.z-e.z),fa=Math.atan2(P.x-e.x,P.z-e.z),red=e.K=='G';
    if(!e.w&&lf<.4){e.w=1;pop('！','#c77dff',[e.x,2.3+gy(e.x,e.z),e.z],.42,[0,.3,0],.4)}
    if(!e.c&&lf<CUE-.02){e.c=1;if(D_<e.r+1.2){const no=red||!facing(e.x,e.z);cue(lf,no);if(no)redSign(lf)}}
    if(lf>0)continue;ev.splice(i,1);let da=(fa-e.a)%(PI*2);if(da>PI)da-=PI*2;if(da<-PI)da+=PI*2;
    const y=1.25+gy(e.x,e.z),X=e.x+Math.sin(e.a)*.5,Z=e.z+Math.cos(e.a)*.5,s=clamp(e.r*.62,1.1,1.8);sfx.swing(e.K,-(e.dir||0));moon(X,y,Z,e.a,e.M&&(e.M.fx=='slam'||e.M.fx=='thrust')?PI/2:e.dir?e.dir*.15:.5,s,'purple',.3,e.dir>0?8:-8);if(e.K!='w')wave(e.x+Math.sin(e.a)*1.2,e.z+Math.cos(e.a)*1.2,'#b48cff',3.4,.4);
    if(D_<e.r&&Math.abs(da)<e.arc){if(MP)mpNpc({x:e.x,z:e.z,r:e.r*.8},(e.K=='w'?8.5:red?23:15)*CV_PAST_DMG);const w=hurtP(e.x,e.z,(e.K=='w'?8.5:red?23:15)*CV_PAST_DMG,e.K=='w'?2.5:5,red?{}:{y:1});if(w=='perfect'){add(40);addPost(8);boomP(e.x,1.3,e.z,'purple',{n:14,v:5,s:.18,sh:'shard'})}}else if(D_<e.r+1.5)evade()}},end(){if(cv_gh===G)cv_reset()}})}
Object.assign(SP,{
 protest:{dur:5.2,at:.6,cine:'民意沸騰',p:{c:pc('L-.8,0,-.3 R-.8,0,.1 W1.2,0,0 B0,-.3,0'),s:pc('L-3,0,-.1 R-.8,0,.2 W1.2,0,0 B-.1,.2,0 y.03'),hold:1,f:pc('')},fire:cv_protest},
 listen:{dur:2.4,at:.55,cine:'聽力測驗',p:{c:pc('L-2.4,0,-.7 R-1,0,-.2 B-.05,-.6,0'),s:pc('R-2.7,0,.4 L-2.7,0,-.4 W1.5,0,0 B-.2,0,0 y.04'),hold:1,f:pc('')},fire:cv_listen},
 past:{dur:1.5,at:.6,cine:'過去式',p:{c:pc('R-1.2,0,1.2 L-1.6,0,-1.1 W2,0,-.3 B-.1,.4,0'),s:pc('R-1.4,0,-.9 W2.7,0,.4 L-.8,0,-.3 B.15,-.6,0'),f:pc('')},fire:cv_past}});
/* ---------- 地科：板塊隆起、宇宙巨觀視角；地理：季風、世界地理 ---------- */
var ge_C=null,ge_W=null,ge_N=0;
const GE_HIT=.5,GE_MAX=5,GE_K=17,GE_Z=-500,GE_R=2.8; // GE_HIT=打手掌／腳的傷害倍率 GE_MAX=國家最多掉幾個 GE_K=老師放大倍率 GE_Z=宇宙空間的位置（離教室很遠，教室自然看不到）
Object.assign(SP,{
 plate:{dur:1.6,at:.65,cine:'板塊隆起',p:{c:pc('R-3,0,.2 L-3,0,-.2 W1.2,0,0 B-.3,0,0 y.1'),s:pc('R-.6,0,.1 L-.6,0,-.1 W2.8,0,0 B.7,0,0 y-.22 G-.6,.6'),f:pc('')},fire(d,h){ge_plate(d,h)}},
 cosmos:{dur:14,at:.7,cine:'宇宙巨觀視角',p:{c:pc('R-.6,0,.4 L-.6,0,-.4 B.35,0,0 y-.15 E-.8,-.8'),s:pc('R-2.9,0,.5 L-2.9,0,-.5 B-.25,0,0 y.12 E-.1,-.1'),hold:1,f:pc('')},fire(d,h){ge_in(h)}},
 monsoon:{dur:1.3,at:.6,cine:'季風',p:{c:pc('R-1.4,0,1.2 L-1.4,0,-1.2 W1.6,0,-.5 B0,0,-.3'),s:pc('R-1.7,0,-.9 L-1.7,0,.9 W1.6,0,.5 B.15,0,.3 y-.05'),f:pc('')},fire(d,h){ge_wind(h)}},
 world:{dur:1.4,at:.65,cine:'世界地理',p:{c:pc('R-3.1,0,.2 L-2.8,0,-.2 W1.2,0,0 B-.3,0,0 y.03'),s:pc('R-1.2,0,0 L-1.2,0,0 W2.6,0,0 B.35,0,0 y-.1 G-.5,.4'),f:pc('')},fire(d,h){ge_drop(0,++ge_N,h,GE_L.map((_,i)=>i).sort(()=>R()-.5))}}
});
const ge_ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function ge_kill(k){for(let i=hz.length;i--;)if(hz[i]&&hz[i][k])killHz(i)}
function ge_reset(){ge_W=null;if(ge_C)ge_leave()}
function ge_tick(dt){if(ge_C)ge_cosTick(dt)}

/* 板塊隆起 */
const ge_rockG=()=>gm('ge_rk',()=>{const m=new Mix(),C=['#3f2415','#a8551f','#5a3018','#d08a35','#7a3c1c','#b8682a','#4a2816','#c67c30'],q=n=>{const s=Math.sin(n*91.7)*4371.3;return s-Math.floor(s)};let y=-.1;for(let i=0;i<8;i++){const H=[.4,.17,.3,.14,.3,.2,.24,.3][i],w=[1.08,.98,1.02,.9,.94,.82,.84,.7][i],g=new T.BoxGeometry(w,H,w*.98,2,1,2),p=g.attributes.position;for(let j=0;j<p.count;j++){const a=p.getX(j),b=p.getY(j),c=p.getZ(j),k=Math.round(a*7)*3+Math.round(c*7)*11+i*37+(b>0?5:0);p.setXYZ(j,a*(1+.16*(q(k)-.5)),b+(i==7&&b>0?.34*(q(k+3)-.35):.05*(q(k+3)-.5)),c*(1+.16*(q(k+7)-.5)))}m.add(g,C[i],[(q(i)-.5)*.1,y+H/2,(q(i+20)-.5)*.1],[(q(i+4)-.5)*.07,(q(i+9)-.5)*.3,(q(i+6)-.5)*.1]);y+=H-.02}return m.geo()});
const ge_crackT=()=>gm('ge_ck',()=>tex(128,1024,(x,w,h)=>{x.clearRect(0,0,w,h);const L=[];for(let i=0;i<=24;i++)L.push([w/2+(i%2?1:-1)*rnd(4,24),i*h/24]);const go_=(c,k)=>{x.strokeStyle=c;x.lineWidth=k;x.lineJoin='miter';x.beginPath();L.forEach(p=>x.lineTo(...p));x.stroke();x.lineWidth=k*.6;for(let i=1;i<24;i++){const s=i%2?1:-1;x.beginPath();x.moveTo(...L[i]);x.lineTo(L[i][0]+s*26,L[i][1]+18);x.lineTo(L[i][0]+s*34,L[i][1]+40);x.stroke()}};go_('#f0c078',17);go_('#1a0d06',10)}));
function ge_plate(d,h){ge_kill('geW');const a0=face_(),room=P.x<RX,X=TS.x,Z=TS.z,T_=1.15,W_=ge_W={s:[],k:CX&&CX.k},s0=1.45,ck=[];
 const m=gm('ge_rm',()=>{const m=new T.InstancedMesh(ge_rockG(),rimOn(Std({vertexColors:true,flatShading:true,roughness:1}),'#ffe8c8',.12),64);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;return m}),o=new T.Object3D();m.count=0;
 for(const f of room?(h<=.5?[0,.72,-.72,1.5,-1.5]:[0,.85,-.85]):[0]){const a=a0+f,sx=Math.sin(a),sz=Math.cos(a),l=Math.min(f?7:Math.max(5,d+2),ray(X,Z,sx,sz,10)-1);if(l<s0+1.6&&f)continue;const L_=Math.max(1.6,l-s0),gap=s0+L_*rnd(.5,.62),k=f?0:1;
  strip({x:X+sx*s0,z:Z+sz*s0,a,w:1.25,l:L_,t:T_,dmg:16,push:8,fly:1,fn:()=>{for(let s=s0+.42,i=0;s<s0+L_-.2;s+=.82,i++){const x=X+sx*s,z=Z+sz*s;if(Math.abs(s-gap)<.95||inWall(x,z)||room&&(Math.abs(x)>RX-1||z>ZB-1.6||z<ZF+.9)||W_.s.length>=64)continue;W_.s.push({x,z,a:a+rnd(-.2,.2)+PI*(i%2),h:rnd(.82,1.12),d:i*.03,t:0,b:null,k})}shake=.55;sfx.crash();sfx.boom();sfx.land()}});ck.push(flat(ge_crackT(),'#ffffff',1.05,L_,X+sx*(s0+L_/2),Z+sz*(s0+L_/2),a,.95))}
 addHz({life:T_,ms:ck,geW:1,quiet:1,upd(dt,q){for(const c of ck)c.material.opacity=.55+.45*Math.min(1,q.t/T_*1.4);shake=Math.max(shake,.05);if(R()<dt*24&&ck.length){const c=ck[R()*ck.length|0],l=rnd(-.5,.5)*c.scale.y,r=c.rotation.z;puffs(c.position.x+Math.sin(r)*l,.15,c.position.z+Math.cos(r)*l,1,.45,'#d9b98a')}}});nz(T_,60,170,1.3,{att:.7,type:'lowpass'});
 const life=T_+12.4,off=s=>{if(s.b){const j=dyn.indexOf(s.b);if(j>=0)dyn.splice(j,1);s.b=null}},smash=(s,v,net)=>{if(MP&&!net){if(!s.sd){s.sd=1;mpAct({t:'sm',x:+s.x.toFixed(2),z:+s.z.toFixed(2)})}return}off(s);s.x_=1;boomP(s.x,.8,s.z,'rock',{n:11,v:4.5,up:4,s:.3,sh:'rock'});puffs(s.x,.7,s.z,4,.9,'#d9c3a0');if(clock-(W_.sn||0)>.12){W_.sn=clock;sfx.crash();sfx.crush()}if(v)shake=Math.max(shake,.22)};W_.smash=smash;
 addHz({life,ms:[m],geW:1,quiet:1,upd(dt,q){const left=life-q.t;W_.s=W_.s.filter(s=>!s.x_);W_.s.forEach((s,i)=>{s.t+=dt;const u=clamp((s.t-s.d)/.16,0,1),y=-2.1*(1-u*(2-u))-2.1*ge_ease(.7,0,left);
   if(u>0&&!s.b&&left>.7){s.b=[s.x,s.z,.42,.42,0];dyn.push(s.b);puffs(s.x,.2,s.z,2,.9,'#d9b98a');if(i%2)boomP(s.x,.2,s.z,'rock',{n:5,v:3,up:7,s:.22,sh:'rock'})}
   if(left<=.7)off(s);else if(s.b){if(!mpG()&&Math.hypot(TS.x-s.x,TS.z-s.z)<.98&&B.st!='dead')smash(s,1);else if(!fly&&!dash&&Math.abs(P.x-s.x)<.5&&Math.abs(P.z-s.z)<.5)smash(s,0)} // 玩家剛好卡在裡面：碎掉
   o.position.set(s.x,y,s.z);o.rotation.set(0,s.a,0);o.scale.set(1,s.h,1);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.count=W_.s.length;m.instanceMatrix.needsUpdate=true}})}

/* 宇宙巨觀視角：把玩家和老師搬到離教室很遠的星空，結束再搬回來，教室本身完全不動 */
function ge_sky(){return gm('ge_sky',()=>{const g=new T.Group(),B_=(t,o={})=>new T.MeshBasicMaterial({map:t,toneMapped:false,...o});
 const dome=new T.Mesh(new T.SphereGeometry(118,40,24),B_(tex(2048,1024,(x,w,h)=>{const b=x.createLinearGradient(0,0,0,h);b.addColorStop(0,'#05051a');b.addColorStop(.36,'#150f45');b.addColorStop(.5,'#3a2380');b.addColorStop(.54,'#241a66');b.addColorStop(1,'#080820');x.fillStyle=b;x.fillRect(0,0,w,h);
  for(let i=0;i<90;i++){const u=R()*w,v=h*.34+Math.sin(u/w*PI*4)*h*.09+rnd(-90,90),r=rnd(50,190);for(const X of[u,u-w,u+w]){const q=x.createRadialGradient(X,v,0,X,v,r),c=['255,90,190','90,130,255','70,220,255','255,170,90','170,80,255'][i%5];q.addColorStop(0,`rgba(${c},.17)`);q.addColorStop(1,`rgba(${c},0)`);x.fillStyle=q;x.fillRect(X-r,v-r,r*2,r*2)}}
  for(let i=0;i<2600;i++){x.fillStyle=`rgba(255,255,255,${rnd(.25,1)})`;const s=i%60?rnd(.6,1.7):rnd(2,3.4);x.beginPath();x.arc(R()*w,R()*h,s,0,7);x.fill()}}),{side:T.BackSide,depthWrite:false}));dome.renderOrder=-5;dome.rotation.y=2;g.add(dome);
 const fl=new T.CircleGeometry(112,64),fg=new T.Mesh(fl,B_(tex(1024,1024,(x,w)=>{const q=x.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);q.addColorStop(0,'rgba(74,70,190,.96)');q.addColorStop(.16,'rgba(62,48,160,.92)');q.addColorStop(.5,'rgba(60,30,130,.75)');q.addColorStop(1,'rgba(40,20,110,0)');x.fillStyle=q;x.fillRect(0,0,w,w);for(let i=0;i<60;i++){const a=R()*7,r=rnd(60,460),X=w/2+Math.cos(a)*r,Y=w/2+Math.sin(a)*r,s=rnd(30,110),c=['255,110,210','80,170,255','160,90,255'][i%3],k=x.createRadialGradient(X,Y,0,X,Y,s);k.addColorStop(0,`rgba(${c},.2)`);k.addColorStop(1,`rgba(${c},0)`);x.fillStyle=k;x.fillRect(X-s,Y-s,s*2,s*2)}}),{transparent:true,depthWrite:false}));fg.rotation.x=-PI/2;fg.position.y=-.03;fg.renderOrder=-3;g.add(fg);
 const gt=rep(tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.strokeStyle='rgba(120,170,255,.35)';x.lineWidth=12;x.strokeRect(0,0,w,w);x.strokeStyle='rgba(215,235,255,.95)';x.lineWidth=4;x.strokeRect(0,0,w,w);for(let i=0;i<9;i++){x.fillStyle='rgba(255,255,255,.8)';x.beginPath();x.arc(R()*w,R()*w,rnd(1,2.6),0,7);x.fill()}}),1,1),gg=new T.CircleGeometry(60,48,0,PI*2),gp=gg.attributes.position,gu=gg.attributes.uv,gc=[];for(let i=0;i<gp.count;i++){gu.setXY(i,gp.getX(i)/3,gp.getY(i)/3);gc.push(1,1,1,i?0:.95)}gg.setAttribute('color',new T.Float32BufferAttribute(gc,4));const gr=new T.Mesh(gg,B_(gt,{transparent:true,depthWrite:false,vertexColors:true}));gr.rotation.x=-PI/2;gr.position.y=-.02;gr.renderOrder=-2;g.add(gr);g.gr=gr;
 const band=(cs,n=22)=>tex(512,256,(x,w,h)=>{for(let y=0;y<h;y++){x.fillStyle=cs[Math.floor((Math.sin(y*.09)*.5+.5+Math.sin(y*.31)*.22+1)*cs.length)%cs.length];x.fillRect(0,y,w,1)}for(let i=0;i<n;i++){x.fillStyle=cs[i%cs.length]+'99';x.beginPath();x.ellipse(R()*w,R()*h,rnd(20,90),rnd(3,9),0,0,7);x.fill()}}),spot=(a,L)=>tex(512,256,(x,w,h)=>{x.fillStyle=a;x.fillRect(0,0,w,h);for(let i=0;i<46;i++){x.fillStyle=L[i%L.length];x.beginPath();x.ellipse(R()*w,h*.12+R()*h*.76,rnd(8,52),rnd(6,24),R()*3,0,7);x.fill()}});
 const pl=(t,r,p)=>{const m=new T.Mesh(gm('ge_sp',()=>new T.SphereGeometry(1,36,24)),new T.MeshStandardMaterial({map:t,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:.32,roughness:1,envMapIntensity:.2}));m.scale.setScalar(r);m.position.set(...p);g.add(m);return m};
 g.pl=[pl(band(['#e8b070','#c9803f','#f4d8a4','#a85a34']),13,[-52,26,-72]),pl(spot('#2f7fe0',['#4fb45a','#3f9a4c','#d9c98a','#eef6ff']),7,[44,24,-80]),pl(spot('#c2502c',['#a03c20','#dc7a48','#8a3018']),4.5,[62,9,-52]),pl(spot('#c8c4bc',['#a8a49c','#8e8a84','#dcd8d0']),3.2,[-27,33,-62]),pl(band(['#6fd0e8','#4aa8d8','#a4e8f4']),6,[-74,10,-34])];
 const ri=new T.RingGeometry(1.35,2.15,64),rp=ri.attributes.position,ru=ri.attributes.uv;for(let i=0;i<rp.count;i++)ru.setXY(i,(Math.hypot(rp.getX(i),rp.getY(i))-1.35)/.8,.5);const rm=new T.Mesh(ri,B_(tex(256,8,(x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<w;i++){x.fillStyle=`rgba(255,${200+30*Math.sin(i*.2)|0},150,${Math.max(0,.45+.4*Math.sin(i*.13)+.15*Math.sin(i*.6))})`;x.fillRect(i,0,1,h)}}),{transparent:true,side:T.DoubleSide,depthWrite:false}));rm.scale.setScalar(13);rm.position.copy(g.pl[0].position);rm.rotation.set(1.25,.35,0);g.add(rm);return g})}
const ge_mt=()=>gm('ge_mt',()=>rimOn(Std({vertexColors:true,roughness:.85}),'#ffffff',.3)),ge_col=(c,k=.86)=>{const q=new T.Color(c),h={};q.getHSL(h);return'#'+q.setHSL(h.h,h.s,h.l*k).getHexString()};
// 巨大手掌（掌心朝下、手指朝玩家）、手臂、鞋子、褲管
function ge_hand(s){const k=ge_col(D.look.skin||'#e2a472',.84);return gm('ge_h'+s+D.id,()=>{const m=new Mix(),d=new T.Color(k).multiplyScalar(.86).getHexString(),n='#ffe3cf';m.add(rbox(2.7,.8,2.3,.36),k,[0,.46,-.55]);for(let i=0;i<4;i++){const x=(i-1.5)*.68,l=[1.15,1.45,1.35,.9][s<0?i:3-i];m.add(new T.CapsuleGeometry(.33,l,8,16),k,[x*1.04,.4,.75+l/2],[PI/2,0,-x*.05]);m.add(new T.SphereGeometry(.2,14,10),n,[x*1.07,.66,.92+l],[.2,0,0],[1,.35,1.2]);m.add(new T.SphereGeometry(.3,12,10),'#'+d,[x,.72,.42],0,[1,.45,.8])}m.add(new T.CapsuleGeometry(.4,1.05,8,16),k,[-s*1.65,.42,.0],[PI/2,0,s*.62]);m.add(new T.SphereGeometry(.24,14,10),n,[-s*2.0,.74,.58],0,[1,.35,1.2]);m.add(new T.SphereGeometry(1.02,20,14),k,[0,.85,-1.55],0,[1.05,.75,.9]);return m.geo()})}
const ge_foot=()=>gm('ge_f'+D.id,()=>{const c=D.look.shoe||'#8a4a1c',m=new Mix(),d='#'+new T.Color(c).multiplyScalar(.6).getHexString();m.add(rbox(2.7,.5,5,.22),'#efe6d4',[0,.26,.2]);for(let i=0;i<6;i++)m.add(rbox(2.4,.12,.36,.04),'#5a4a3a',[0,.0,-1.7+i*.76]);m.add(new T.SphereGeometry(1,26,18),c,[0,.7,1.25],0,[1.28,1.05,1.4]);m.add(rbox(2.4,1.7,3,.6),c,[0,1.15,-.75]);m.add(cyl(1.15,1.2,.9,24),d,[0,2.1,-.95]);for(let i=0;i<4;i++)m.add(new T.CapsuleGeometry(.11,1.1,6,10),'#fff6e0',[0,1.62+i*.17,1.05-i*.36],[0,0,PI/2]);return m.geo()});
const ge_armG=(c,q)=>gm('ge_a'+c+q,()=>{const m=new Mix(),d='#'+new T.Color(c).multiplyScalar(.75).getHexString();m.add(loft(q?[[0,1.3,1.3,0,0,d],[.02,1.5,1.5,0,0,d],[.05,1.45,1.45,0,0,c],[1,2.4,2.4,0,0,c]]:[[0,.8,.8,0,0,d],[.03,1.12,1.1,0,0,d],[.09,1.15,1.12,0,0,d],[.095,1.02,1,0,0,c],[.45,1.05,1,0,0,c],[1,1.2,1.15,0,0,c]],26,.03));return m.geo()});
function ge_in(h){if(ge_C)return;const lo=h<=.5;fly=dash=null;flyY=0;lev=null;pinT=0;KV.x=KV.z=0;stopAtk();for(const p of pjs)rmPj(p);pjs.length=0;inv=Math.max(inv,1.4);
 meOut(()=>ge_in2(lo))}
function ge_in2(lo){fly=dash=null;flyY=0;KV.x=KV.z=0;inv=Math.max(inv,1.4);
 ge_C={t:0,out:-1,k:0,j:0,p:[P.x,P.z],s:[TS.x,TS.z],n:lo?6:4,i:0,nx:1.5,gap:lo?1.55:2.3,T:lo?1.08:1.25,q:[],sh:[new T.Vector3(),new T.Vector3()]};
 P.x=MP?mpSlot()*2.4:0;P.z=GE_Z;TS.x=0;TS.z=GE_Z-4;yaw=0;if(MP)mpCos(1);pitch=0;B.ang=0;B.path=null;B.kv=0;flash=1;shake=.4;const g=ge_sky();g.position.set(0,0,GE_Z);scene.add(g);sfx.boom();sfx.reveal();tone(70,260,1.4,.5,'triangle');nz(1.6,200,2600,.8,{att:1});toast('無限大的宇宙！看影子躲開，打他的手掌',2.2);wave(0,GE_Z,'#b48cff',12,.9)}
function ge_leave(){const C=ge_C;ge_C=null;ge_kill('geC');scene.remove(ge_sky());P.x=C.p[0];P.z=C.p[1];TS.x=C.s[0];TS.z=C.s[1];if(MP)mpCos(0);fly=dash=null;flyY=0;KV.x=KV.z=0;tea.aL.visible=tea.aR.visible=true;tea.g.scale.setScalar(D.size||1.21);tea.g.position.set(TS.x,0,TS.z);B.gy=gy(TS.x,TS.z);B.path=null;B.kv=0;B.pf=0;B.ang=face_();yaw=Math.atan2(-(TS.x-P.x),-(TS.z-P.z));pitch=0;tlx=TS.x;tlz=TS.z;stopAtk();inv=Math.max(inv,1.1);flash=1}
function ge_cosTick(dt){const C=ge_C;C.t+=dt;if(B.st!='cast'||B.cs!='cosmos'){ge_leave();return}B.t=Math.max(B.t,.6);const F=MP?mpT():P;
 if(!mpG()&&C.out<0&&C.i<C.n&&C.t>=C.nx){C.nx=C.t+C.gap;if(MP){MP.tgT=0;mpPick();mpX(mpK(B.ks)+'s'+C.i,'cosmos',(i=>()=>ge_smash(i))(C.i++))}else ge_smash(C.i++)}
 if(C.out<0&&C.i>=C.n&&!C.q.length&&C.t>C.nx-.9){C.out=0;sfx.whoosh();tone(260,70,.8,.4,'triangle')}
 if(C.out>=0&&(C.out+=dt)>.75){if(mpG())return;ge_leave();B.t=0;puffs(TS.x,1,TS.z,12,1.1);wave(TS.x,TS.z,'#b48cff',6,.6);toast('回到教室了',.9);return}
 C.k=ge_ease(.1,1.3,C.t)*(1-(C.out<0?0:ge_ease(0,.7,C.out)));const r=4+27*C.k,ft=C.q.some(q=>q.foot&&q.t<q.T+q.st+.2);C.j=damp(C.j,ft?1:0,ft?5:7,dt);if(!mpG()){TS.x=damp(TS.x,F.x,2.2,dt);TS.z=F.z-r}
 const g=ge_sky();g.position.set(P.x,0,P.z);g.gr.position.set(0,-.02,0);g.gr.material.map.offset.set(P.x/3%1,-P.z/3%1);g.pl.forEach((p,i)=>p.rotation.y+=dt*(.05+i*.02))}
function ge_smash(i){const C=ge_C,foot=i%3==2,s=i%2?1:-1,T_=C.T+(foot?.2:0),st=1.05,g=new T.Group(),q={foot,s_:foot?0:s,t:0,T:T_,st,x:P.x,z:P.z,dn:0,sq:0,g};FXK='cosmos';
 const dd=disc({x:P.x,z:P.z,r:GE_R,t:T_,follow:1,fk:4.5,lockT:.55,dmg:22,push:13,fn:(x,z)=>{q.dn=1;q.x=x;q.z=z;shake=.75;sfx.boom();sfx.slam();sfx.land();wave(x,z,'#ffffff',11,.6);wave(x,z,'#b48cff',15,.8);puffs(x,.3,z,14,1.5,'#cdbcff');for(let j=0;j<14;j++){const a=j*.45;puffs(x+Math.sin(a)*2.6,.2,z+Math.cos(a)*2.6,1,1.1,'#cdbcff')}boomP(x,.4,z,'bolt',{n:26,v:9,up:7,s:.34});const b=h_.blk=[x,z-.1,1.45,foot?2.1:1.6,0];dyn.push(b)}}),
 sh=flat(fillT,'#05031a',1,1,P.x,P.z,0,.2);dd.geC=1;sh.renderOrder=2;FXK=null;
 const hm=new T.Mesh(foot?ge_foot():ge_hand(s),ge_mt()),am=new T.Mesh(ge_armG(foot?ge_col(D.look.pants||'#2f4f96',1):ge_col(D.look.shirt||'#ff7420',.88),foot),ge_mt()),up=new T.Vector3(0,1,0),v=new T.Vector3(),w=new T.Vector3();hm.castShadow=am.castShadow=true;g.add(hm,am);g.visible=false;C.q.push(q);sfx.whoosh();nz(T_,120,500,.7,{att:T_*.9});
 const h_=addHz({life:T_+st+.5,ms:[g,sh],geC:1,nofx:1,upd(dt,h){const t=q.t=h.t,z=dd.zone,S=C.sh[s<0?0:1],H=foot?22:8.5,sl=foot?.17:.14,u=t/T_;if(!q.dn){q.x=z.x;q.z=z.z;if(!h.c&&t>T_-.42){h.c=1;if(Math.hypot(P.x-z.x,P.z-z.z)<GE_R+.4){cue(.42,1);redSign(.42)}}}
   const e=ge_ease(0,.5,u),dn=clamp((t-(T_-sl))/sl,0,1),lf=clamp((t-T_-st)/.5,0,1);let y=H*(1-dn*dn)+lf*lf*H*(foot?1.6:1);q.up=lf>0;q.sq=Math.max(0,q.sq-dt*5);
   hm.position.set(q.x,y+.02,q.z);if(!foot){if(e<1)hm.position.lerpVectors(v.copy(S).add(w.set(s*1,-3,5)),hm.position.clone(),e);if(lf>0)hm.position.lerp(v.copy(S).add(w.set(s,-3,5)),lf*lf)}else hm.position.y=y+(1-e)*24+.02;
   hm.rotation.x=foot?0:-.5*(1-dn)+(lf*-.5);{const k=1-.14*q.sq-(q.dn?.2*Math.exp(-(t-T_)*14):0);hm.scale.set(1.05+.1*q.sq,k,1.05+.1*q.sq)}
   if(foot){am.position.set(hm.position.x,hm.position.y+2,hm.position.z-.95);w.set(0,1,-.16).normalize();am.scale.set(1,46,1)}else{am.position.set(0,.95,-1.75).applyEuler(hm.rotation).add(hm.position);w.copy(S).sub(am.position);am.scale.set(1,Math.max(1,w.length()),1);w.normalize()}am.quaternion.setFromUnitVectors(up,w);g.visible=true;
   sh.position.x=q.x;sh.position.z=q.z;{const k=GE_R*2*(.45+.55*Math.min(1,u))*(1-lf);sh.scale.set(k,k,1);sh.material.opacity=.25+.6*Math.min(1,u)}if(lf>=1)return false}});}
// 打手掌（或腳）：和打本體一樣扣血
// 玩家的重打一次敲碎面前最近的一塊岩壁；輕打沒用
function ge_chop(){if(!ge_W||!ge_W.smash)return;let b=null,m=1.9;for(const s of ge_W.s){if(!s.b||s.x_)continue;const x=s.x-P.x,z=s.z-P.z,d=Math.hypot(x,z)||1;if(d<m&&(-x*Math.sin(yaw)-z*Math.cos(yaw))/d>.3){m=d;b=s}}if(b){ge_W.smash(b,1);hs=Math.max(hs,.09);pop('砰！','#ff7a3c',[b.x,1.7,b.z],.4,[0,.4,0],.5)}}
function ge_hit(A){const C=ge_C;if(!C){if(A.heavy&&!A.nr)ge_chop();return false}for(const q of C.q)if(q.dn&&!q.up){const d=Math.hypot(P.x-q.x,P.z-q.z);if(d>3.6+held.len*.6)continue;const l=d||1,x=q.x-(q.x-P.x)/l*1.5,z=q.z-(q.z-P.z)/l*1.5,X=TS.x,Z=TS.z;q.sq=1;hits++;combo=comboT>0?combo+1:1;comboT=4;shake=Math.max(shake,A.heavy?.2:.04);sfx.hit(A.heavy,A.fin);impact(A,seq.length%2?-1:1);meHitFx(x,1.2,z,A,false);spark([x,1.3,z],'#ffffff',A.heavy?.9:.6,.2);pop(A.wp?wp_wd(A):A.heavy?'砰！':'啪！',A.heavy?'#ff7a3c':'#ffd34d',[x,1.9,z],A.heavy?.7:.5,[0,.4,0],.5);
   if(A.heal)php=Math.min(PHP,php+A.heal);TS.x=x;TS.z=z;hurtBoss((7+held.pow*5+rnd(0,2))*A.m*GE_HIT,false);if(ge_C){TS.x=X;TS.z=Z;if(MP)addPost(Math.max(0,Math.min(PM*.95-B.post,A.post*.5)));else B.post=Math.min(PM*.95,B.post+A.post*.5)}break}return true}
// 每格最後擺老師：變巨大、站遠、往下看；出手的那隻手臂換成大手
function ge_pose(){const C=ge_C;if(!C)return;C.q=C.q.filter(q=>q.t<q.T+q.st+.48);const k=C.k,g=tea.g,s=(D.size||1.21)*(1+(GE_K-1)*k),w=Math.sin(clock*1.3);g.scale.setScalar(s);g.position.set(TS.x,-14*k+C.j*C.j*60,TS.z);g.rotation.y=0;const b=tea.body.rotation,m=k*k;b.x=b.x*(1-m)+m*(.2+.03*w);b.y=b.y*(1-m)+m*.05*w;b.z*=1-m;tea.head.rotation.set(.22*m,Math.sin(clock*.7)*.12*m,0);
 [[tea.aL,-1],[tea.aR,1]].forEach(([a,d],i)=>{const on=C.q.some(q=>!q.foot&&q.g.visible&&(q.s_===d));a.visible=!on;a.rotation.set(a.rotation.x*(1-m)-m*(.9+.12*w),0,a.rotation.z*(1-m)+m*d*(.75+.06*w))});g.updateMatrixWorld(true);tea.aL.getWorldPosition(C.sh[0]);tea.aR.getWorldPosition(C.sh[1]);B.gy=6*k;tea.sh.visible=false}
function ge_cam(){const C=ge_C;if(!C||!TP||cineT>0)return;const k=C.k,s=Math.sin(yaw),c=Math.cos(yaw),b=cam.aspect<1?11.5:9.2;cam.position.lerp(A.set(P.x+s*b+c*.9+rnd(-1,1)*shake*.18,4.3+rnd(-1,1)*shake*.18,P.z+c*b-s*.9),k);W.lerp(A.set(P.x-s*10,4.7,P.z-c*10),k);cam.lookAt(W)}

/* 季風 */
const ge_arT=()=>gm('ge_ar',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.lineJoin='round';for(const[c,l]of[['#12304a',26],['#ffffff',0]]){x.beginPath();for(const p of[[128,18],[224,122],[164,122],[164,236],[92,236],[92,122],[32,122]])x.lineTo(...p);x.closePath();if(l){x.strokeStyle=c;x.lineWidth=l;x.stroke()}else{x.fillStyle=c;x.fill()}}}));
function ge_wind(h){ge_kill('geM');const lo=h<=.5,room=P.x<RX,L=7.4,ev=lo?1.3:1.85,V_=1.8,n=room?(lo?4:3):2,tw=[],o=new T.Object3D(),RG=2;
 for(let k=0;k<90&&tw.length<n;k++){const a=R()*7,r=rnd(3.1,5.6),[x,z]=inRoom(P.x+Math.sin(a)*r,P.z+Math.cos(a)*r);if(Math.hypot(x-P.x,z-P.z)<2.5||inWall(x,z)||tw.some(q=>Math.hypot(q[0]-x,q[1]-z)<3)||Math.hypot(x-TS.x,z-TS.z)<1.4)continue;tw.push([x,z,R()*7])}
 const sm=gm('ge_ws',()=>{const m=new T.InstancedMesh(new T.BoxGeometry(.014,.014,1),new T.MeshBasicMaterial({color:'#f2fbff',transparent:true,opacity:.6,depthWrite:false,toneMapped:false}),80);m.frustumCulled=false;return m}),tm=gm('ge_tw',()=>{const m=new T.InstancedMesh(new T.LatheGeometry([[.16,0],[.2,.3],[.27,.7],[.4,1.3],[.52,1.9],[.72,2.5],[.98,3.05],[1.15,3.35]].map(p=>new T.Vector2(...p)),28),new T.MeshBasicMaterial({map:tex(512,512,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='rgba(120,150,150,.34)';x.fillRect(0,0,w,h);x.lineCap='round';for(let i=0;i<70;i++){const y=R()*h*1.3-h*.15,X=R()*w,l=rnd(120,330);x.strokeStyle=['rgba(255,255,255,.95)','rgba(70,98,104,.85)','rgba(196,222,214,.9)'][i%3];x.lineWidth=rnd(3,15);for(const o of[0,-w,w]){x.beginPath();x.moveTo(X+o,y);x.quadraticCurveTo(X+o+l*.5,y-l*.12,X+o+l,y-l*.34);x.stroke()}}}),transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}),4*RG);m.frustumCulled=false;return m});tm.count=tw.length*RG;
 const S=[];for(let i=0;i<80;i++)S.push([rnd(-6.5,6.5),rnd(.15,3.3),rnd(-6.5,6.5),rnd(.7,1.4)]);const ar=flat(ge_arT(),'#8fe4ff',1.7,1.7,P.x,P.z,0,.9),ds=tw.map(q=>flat(discT,DNG,2,2,q[0],q[1],0,.9));ar.renderOrder=5;
 // 風向：六成五的機會往龍捲風吹，而且每次至少轉 60 度
 const pick=old=>{for(let i=0;i<24;i++){let a=R()*PI*2;if(tw.length&&R()<.65){const q=tw[R()*tw.length|0];a=Math.atan2(q[0]-P.x,q[1]-P.z)}if(old===undefined||Math.cos(a-old)<.5)return a}return old+2};let dir=pick(),nx=pick(dir),next=1+ev,cd=0,told=0;const SQ=MP?[]:null;if(SQ)for(let o=nx,i=0;i<8;i++)SQ.push(o=pick(o));
 toast('季風來了！逆風走，別被吹進龍捲風',1.8);nz(L,350,1500,.75,{att:.7});sfx.whoosh();
 addHz({life:L,ms:[sm,tm,ar,...ds],geM:1,quiet:1,upd(dt,q){const t=q.t,f=Math.min(1,t/.9)*Math.min(1,(L-t)/.5),on=t>1;if(t>next){dir=nx;nx=SQ?SQ.shift()||0:pick(dir);next=t+ev;sfx.whoosh();nz(.5,500,2400,.8,{att:.1})}
  const warn=next-t<.65&&next<L-.4;if(warn&&told!=next){told=next;tone(700,980,.12,.25,'triangle')}
  if(on&&!fly&&!lev&&!dash&&B.st!='dead'&&!(MP&&MP.down))move(P,Math.sin(dir)*V_*f*dt,Math.cos(dir)*V_*f*dt);
  if(on)for(const p of props)if(R()<dt*1.2){p.b.wakeUp();p.b.velocity.x+=Math.sin(dir)*1.3;p.b.velocity.z+=Math.cos(dir)*1.3}
  {const a=warn?nx:dir;ar.position.set(P.x-Math.sin(yaw)*2.5,.05+gy(P.x-Math.sin(yaw)*2.5,P.z-Math.cos(yaw)*2.5),P.z-Math.cos(yaw)*2.5);ar.rotation.z=a+PI;ar.material.color.set(warn?'#ffd21f':'#8fe4ff');const k=warn?2+.25*Math.sin(t*26):1.65;ar.scale.set(k,k,1);ar.material.opacity=f*(warn?1:.72)}
  const sp=(on?9:4)*f;S.forEach((s,i)=>{s[0]+=Math.sin(dir)*sp*s[3]*dt;s[2]+=Math.cos(dir)*sp*s[3]*dt;if(s[0]>6.5)s[0]-=13;if(s[0]<-6.5)s[0]+=13;if(s[2]>6.5)s[2]-=13;if(s[2]<-6.5)s[2]+=13;o.position.set(P.x+s[0],s[1]+Math.sin(t*3+i)*.06,P.z+s[2]);o.rotation.set(0,dir,0);o.scale.set(1,1,.02+f*s[3]*1.1);if((o.position.x-cam.position.x)**2+(o.position.z-cam.position.z)**2<3.4)o.scale.setScalar(.001);o.updateMatrix();sm.setMatrixAt(i,o.matrix)});sm.instanceMatrix.needsUpdate=true;
  tw.forEach(([x,z,p],j)=>{for(let i=0;i<RG;i++){const k=(i?.68:1)*(.15+.85*f);o.position.set(x,.03+gy(x,z),z);o.rotation.set(Math.sin(t*3+p)*.06,-t*(i?11:7.5)-p,Math.cos(t*2.6+p)*.06);o.scale.set(k,.05+f*(i?.96:1),k);o.updateMatrix();tm.setMatrixAt(j*RG+i,o.matrix)}ds[j].material.opacity=f*(.65+.3*Math.sin(t*9));if(R()<dt*9*f)piece('gem',x+rnd(-.5,.5),rnd(.1,2.6),z+rnd(-.5,.5),rnd(-3,3),2,rnd(-3,3),rnd(.08,.16),rc('green'),.4,0);
   if(on&&f>.6&&t>cd&&Math.hypot(P.x-x,P.z-z)<.98){cd=t+1.3;const r=hurtP(x,z,13,10);if(r!='safe'){puffs(x,1,z,8,1);toast('被捲進龍捲風！',.9)}}});tm.instanceMatrix.needsUpdate=true}})}

/* 世界地理：[國名, 顏色, 經緯度輪廓…] */
const GE_L=[
['台灣','#3fae5a',[121.5,25.3,122,25,121.85,24.5,121.6,24,121.4,23.2,121.1,22.75,120.9,22.3,120.85,21.9,120.7,22,120.6,22.4,120.3,22.6,120.1,23,120.15,23.7,120.4,24.2,120.7,24.6,121,25]],
['日本','#e8505a',[140.9,41.5,141.5,41.4,141.5,40.5,142,39.6,141.5,38.3,141,38.2,141,37,140.6,36.3,140.8,35.7,140.3,35.1,139.8,34.9,139.8,35.5,139.2,35.2,138.8,34.6,138.3,34.9,137.2,34.6,136.8,34.9,136.5,34.4,135.8,33.5,135.1,34,135.2,34.6,133.9,34.4,132.5,34.2,131.1,33.95,131,34.4,132.6,35.4,133.3,35.6,135.3,35.7,136,35.7,136.1,36.3,136.7,37.3,137.3,37.5,137,36.8,138.5,37.3,139.4,38.2,140,39.5,139.9,40.5,140.3,41.2],[140.1,41.6,141,41.8,140.9,42.4,141.8,42.5,143.2,42,143.6,42.8,145.5,43.2,145.2,44.2,143.5,44.3,141.9,45.5,141.6,45.2,141.7,43.8,141.2,43.2,140.4,43.3,139.8,42.4],[130.8,33.8,131.7,33.6,132,32.8,131.4,31.4,130.7,31.1,130.2,31.3,130.2,32.3,129.8,32.7,129.7,33.3,130.4,33.7],[134.5,34.1,134.7,33.8,134.2,33.3,133.6,33.5,133,32.8,132.5,33.2,132.4,33.5,133,34,133.6,34.1]],
['義大利','#4aa564',[7.5,43.8,8.7,44.4,9.8,44.1,10.5,43,11.1,42.4,12.2,41.8,13,41.2,14,40.8,14.5,40.6,15.3,40,15.7,39.9,16.1,38.8,15.7,38,16.1,37.9,16.6,38.4,17.1,39,16.5,39.7,16.9,40.4,17.9,40.3,18.4,39.8,18.5,40.2,17.4,40.9,16,41.5,16.1,41.9,15.2,41.9,14.2,42.5,13.6,43.5,12.4,44.2,12.4,45.3,13.7,45.6,13.6,46.5,12.2,47,10.5,46.9,10.1,46.3,9,46,8.4,46.4,7.8,45.9,6.8,45.8,6.7,45.1,7,44.3],[12.4,38,13.4,38.2,15.6,38.2,15.1,37.4,15.1,36.7,14.3,37,12.5,37.6],[8.2,40.9,9.2,41.2,9.8,40.5,9.6,39.2,8.9,38.9,8.4,39.2]],
['澳洲','#e0913a',[113.7,-22.5,114.1,-21.8,116.8,-20.6,119,-20,121.5,-19,122.2,-17.2,123.6,-17.2,124.4,-16.4,126.8,-14,128.3,-14.9,129.6,-14.9,130.8,-12.4,132.6,-11.5,135,-12.2,136.8,-12.2,135.9,-15,139.3,-17.4,140.9,-17.4,141.6,-14.2,142.5,-10.8,143.6,-14.2,145.3,-15,146.2,-18.8,149,-20.5,150.8,-23.3,153.1,-25.5,153.5,-28.5,152.5,-32.3,150.9,-34.5,149.9,-37.4,146.4,-39,143.6,-38.8,140.6,-38,138.5,-35.5,137.8,-33,135.9,-34.8,134,-32.6,131.2,-31.5,127.5,-32.2,124,-33,123.5,-33.9,120,-33.9,118,-35,115.1,-34.3,115.7,-31.8,114.9,-29.2,113.4,-26.2,114.1,-24],[144.7,-40.8,148.2,-40.9,148,-43,146.7,-43.6,145.4,-42.5]],
['巴西','#f0c22e',[-51.5,4.2,-49.9,1.2,-48,-.8,-44.4,-2.6,-40,-2.9,-37,-4.9,-35.2,-5.4,-34.8,-7.5,-36.5,-10.6,-38.5,-13,-39,-17.5,-40.8,-21.9,-44.7,-23.2,-48.5,-26,-48.7,-28.5,-50.5,-30.5,-53.4,-33.7,-55.8,-30.6,-57.6,-30.2,-53.8,-27.1,-54.5,-25.6,-54.3,-24,-57.9,-22.1,-57.6,-18,-60,-16.3,-60.5,-13.8,-65,-12,-65.4,-9.7,-69.5,-11,-70.6,-9.5,-73.2,-9.4,-73.8,-7.3,-70,-4.3,-69.4,-1.1,-69.8,1.1,-67.1,1.2,-65.5,.8,-64,2.2,-62.8,3.7,-60.7,5.2,-60,2.7,-58.5,1.3,-56,2,-52.7,2.3]],
['美國','#4a86e0',[-124.6,48.4,-122.8,49,-95.2,49,-93,48.6,-89.5,48,-88.3,46.9,-84.8,46.6,-87.5,45,-87.6,41.7,-86.4,42,-86.2,44.6,-84.8,45.8,-83.4,45,-82.5,42.6,-83,41.6,-79,42.8,-76.5,43.5,-75,45,-71.4,45.2,-69,47.4,-67,45,-70.6,43,-70,41.7,-74,40.6,-76,37,-75.6,35.3,-78,34,-81.2,31.7,-80,26.9,-80.4,25.2,-81.8,26.1,-82.8,28,-84,30,-89.4,30.2,-89.3,29.1,-94,29.6,-97.2,27.7,-97.2,26,-99.2,26.5,-101.5,29.8,-104.5,29.7,-106.5,31.8,-111,31.3,-114.8,32.5,-117.1,32.5,-118.5,34,-120.6,34.6,-122.5,37.5,-124.3,40.3,-124,46.2]],
['印度','#f08a3c',[74.5,37,78.8,35.5,79,32.5,81,30.2,80.2,28.8,84,27.4,88.1,26.4,88.2,27.9,89,26.9,92,27,94,29,97.2,28.2,95.2,26.5,94,23.9,92.6,22.2,91.5,23.5,92.3,25,89.9,25.3,88.3,26,88.2,24.3,89,21.8,86.9,21.3,85,19.4,82.3,16.6,80.2,15.5,80.2,13.2,79.8,10.4,78.2,8.9,77.5,8.1,76.3,10,74.8,13.2,73.3,17,72.8,20.5,72.4,21.8,70.9,20.8,69,22.3,70.3,23,68.3,23.7,71,24.5,70,27.8,72.8,29.5,74.6,31.2,75.3,32.4,73.9,34.2]],
['埃及','#e6c060',[25,31.6,29,30.9,31,31.6,32.3,31.2,34.2,31.3,34.9,29.5,34.2,27.8,32.6,29.9,33.6,27.8,35.5,24,36.8,22,25,22]]];
const ge_land=i=>gm('ge_ld'+i,()=>{const Q=GE_L[i].slice(2),A_=Q.flat(),ys=A_.filter((_,j)=>j%2),xs=A_.filter((_,j)=>j%2==0),my=(Math.min(...ys)+Math.max(...ys))/2,mx=(Math.min(...xs)+Math.max(...xs))/2,c=Math.cos(my*PI/180);let r=0;for(let j=0;j<A_.length;j+=2)r=Math.max(r,Math.hypot((A_[j]-mx)*c,A_[j+1]-my));const k=2.65/r,sh=Q.map(q=>{const p=[];for(let j=0;j<q.length;j+=2)p.push(new T.Vector2((q[j]-mx)*c*k,(q[j+1]-my)*k));return new T.Shape(p)}),g=new T.ExtrudeGeometry(sh,{depth:.34,bevelEnabled:true,bevelSize:.05,bevelThickness:.06,bevelSegments:2,steps:1});g.translate(0,0,-.17);return g});
const ge_nmT=s=>gm('ge_nm'+s,()=>tex(s.length*150+60,200,(x,w,h)=>{x.clearRect(0,0,w,h);x.font='140px '+FNT;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=30;x.strokeStyle='#1a2a4a';x.strokeText(s,w/2,h/2+6);x.fillStyle='#ffffff';x.fillText(s,w/2,h/2+6)}));
function ge_board(i){const[n,c]=GE_L[i],g=new T.Group(),q=new T.Group(),m=new T.Mesh(ge_land(i),[gm('ge_t'+i,()=>rimOn(Std({color:ge_col(c,.84),roughness:.9}),'#ffffff',.15)),gm('ge_sd',()=>rimOn(Std({color:'#7a4a28',roughness:1}),'#ffffff',.12))]),w=n.length>2?3:2.4,pg=gm('ge_np'+n,()=>new T.PlaneGeometry(w,w*200/(n.length*150+60))),pm=gm('ge_nq'+n,()=>new T.MeshBasicMaterial({map:ge_nmT(n),transparent:true,depthWrite:false,toneMapped:false}));m.castShadow=true;g.add(q);q.add(m);for(const s of[1,-1]){const p=new T.Mesh(pg,pm);p.position.z=s*.26;if(s<0)p.rotation.x=PI;p.renderOrder=7;q.add(p)}g.q=q;return g}
function ge_drop(i,id,h,ord){if(id!=ge_N||i>=GE_MAX||B.st=='dead')return;const T_=(h<=.5?2.7:3.2)+.7,lk=.7,nm=GE_L[ord[i%ord.length]][0],g=ge_board(ord[i%ord.length]),yw=yaw,s0=[TS.x+Math.sin(B.ang)*.9,3.05,TS.z+Math.cos(B.ang)*.9],F_=MP?mpT():P,[x0,z0]=inRoom((TS.x+F_.x)/2,(TS.z+F_.z)/2);
 const dd=disc({x:x0,z:z0,r:2.75,t:T_,dmg:26,push:13,fly:1,tick(u,q){if(MP&&q.k?!mpLock(q,T_-lk,pdt):q.t<T_-lk){const z=q.zone,P=FP(q),dx=P.x-z.x,dz=P.z-z.z,d=Math.hypot(dx,dz)||1,s=Math.min(d,2.75*pdt);z.x+=dx/d*s;z.z+=dz/d*s;for(const m of q.ms){m.position.x=z.x;m.position.z=z.z}}else if(!q.lk){q.lk=1;tone(300,150,.35,.4,'square');if(Math.hypot(P.x-q.zone.x,P.z-q.zone.z)<3)redSign(lk)}if(!q.c&&q.t>T_-.42){q.c=1;Math.hypot(P.x-q.zone.x,P.z-q.zone.z)<3&&cue(.42,1)}},
  fn:(x,z,r)=>{shake=.8;sfx.boom();sfx.slam();sfx.crash();wave(x,z,'#ffffff',10,.6);for(let j=0;j<12;j++)puffs(x+Math.sin(j*.52)*2.4,.2,z+Math.cos(j*.52)*2.4,1,1.1,'#d9c39a');for(const p of props){const dx=p.b.position.x-x,dz=p.b.position.z-z,l=Math.hypot(dx,dz)||1;if(l<3)shove(p,dx/l,dz/l,5,2.4,3)}
   if(r=='hit'||r=='break')toast(`被${nm}砸中了！`,1.2);if((MP||r!='hit'&&r!='break')&&i+1<GE_MAX)later(.75,()=>ge_drop(i+1,id,h,ord))}});
 if(dd.ms[2])dd.ms[2].scale.multiplyScalar(.55);if(!i)toast('國家掉下來了！看準時機側閃',1.7);nz(T_,140,60,.5,{att:T_*.9,type:'lowpass'});
 addHz({life:T_+1.35,ms:[g],quiet:1,nofx:1,upd(dt,q){const t=q.t,z=dd.zone,e=ge_ease(.6,1.4,t),dn=clamp((t-(T_-.13))/.13,0,1),out=ge_ease(T_+.95,T_+1.35,t),hy=3.75-1.15*ge_ease(1.3,T_-lk,t)+(t>T_-lk?.14*Math.sin(t*46)*(1-dn):0),fy=gy(z.x,z.z)+.24;g.position.set(s0[0]+(z.x-s0[0])*e,s0[1]+(hy-s0[1])*e,s0[2]+(z.z-s0[2])*e);if(dn>0)g.position.y=hy+(fy-hy)*dn*dn;g.position.y-=out*.7;g.rotation.y=yw;g.q.rotation.set(-PI/2*e+(1-dn)*e*.05*Math.sin(t*2.2),0,0);g.q.scale.setScalar((.36+.64*e)*ge_ease(0,.2,t))}})}
Object.assign(SP,{
 states:{dur:1.5,at:.7,cine:'物體三態',p:{c:pc('R-1,0,1 L-1,0,-1 W1.4,0,0 B.3,0,0 y-.15'),s:pc('R-2.9,0,.5 L-2.9,0,-.5 B-.25,0,0 y.12 E-.1,-.1'),hold:1,f:pc('')},fire(){sc_set(0)}},
 react:{dur:2.5,at:1.5,cine:'反作用力',y:1,p:{c:pc('R-2.9,0,.4 L-2.9,0,-.4 B-.2,0,0 y.03 E-.1,-.1'),s:pc('R-1.6,0,-.1 L-.6,0,-.5 E0,-1.6 B.35,-.5,0 y-.1 G-1,.8'),hold:1,f:pc('')},pre(){sc_react()},fire(){const q=scR;if(!q||q.a===undefined)return;q.go=1;B.path=[[q.ox+Math.sin(q.a)*q.l,q.oz+Math.cos(q.a)*q.l]];B.pathT=q.l/30+.6;sfx.swing('W',0);sfx.whoosh();shake=.3;puffs(TS.x,.3,TS.z,8,.9)}},
 equal:{dur:4.3,at:.6,cine:'重力等值',p:{c:pc('R-.6,0,.4 L-.6,0,-.4 B.35,0,0 y-.15 E-.8,-.8'),s:pc('R-2.9,0,.5 L-2.9,0,-.5 B-.25,0,0 y.12 E-.1,-.1'),hold:1,f:pc('')},fire(d,h){const n=h<=.5?3:2,gap=h<=.5?1.85:2.25;scSafe=null;if(n>2){B.t+=1.5;B.len+=1.5}for(let i=0;i<n;i++)later(.01+i*gap,()=>sc_drop(i));toast('踩羽毛格！鐵球會痛，羽毛不會',1.8)}}
});
/* ---- 物體三態：固 → 液 → 氣，各 5 秒 ---- */
var scS=null,scP=null,scR=null,scSafe=null,scN=0,scIm=-9;
const SC_T=5,SC_MIN=.38,SC_I=[['固','red','固態！傷害和擊退變兩倍','#9fe4ff'],['液','water','液態！打不動，小心閃開','#4ab8ff'],['氣','green','氣態！速度變兩倍','#e6fff0']];
function sc_is(i){return !!scS&&scS.i===i}
function sc_ms(){return sc_is(2)?2:1}
// 氣態：預備動作減半，但至少留 .38 秒；金圈看的是 B.t，所以會自動一致
function sc_go(st,t){if(!sc_is(2))return t;if(st=='wind')return Math.max(SC_MIN,t/2);if(st=='hop')return t/2;if(st=='cast'&&B.mv&&!SP[B.cs].pre){const a=B.mv.at,b=Math.max(SC_MIN,a/2);B.mv.at=b;return b+Math.max(.1,(t-a)/2)}return t}
function sc_immune(){if(clock-scIm<.25)return;scIm=clock;sfx.bub();pop('免疫','#8fdcff',[TS.x+rnd(-.2,.2),1.5+gy(TS.x,TS.z),TS.z],.42,[0,.6,0],.7);for(let i=0;i<9;i++)piece('gem',TS.x,.5,TS.z,rnd(-3,3),rnd(2,4),rnd(-3,3),rnd(.08,.16),rc('water'),.5,9,1)}
const sc_mat=i=>gm('scm'+i,()=>new T.MeshStandardMaterial(i==1?{color:'#2f9ff0',transparent:true,opacity:.74,roughness:.06,metalness:.15,emissive:'#0c5fae',emissiveIntensity:.45,envMapIntensity:1.5}:{color:'#dffcef',transparent:true,opacity:.36,roughness:1,emissive:'#bff5dc',emissiveIntensity:.35,depthWrite:false}));
const sc_pudT=()=>gm('scpud',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);const b=(r,c,k)=>{x.fillStyle=c;x.beginPath();for(let i=0;i<=60;i++){const a=i*PI/30,q=r*(1+.07*Math.sin(a*3+k)+.06*Math.sin(a*5+k*2));x.lineTo(128+Math.cos(a)*q,128+Math.sin(a)*q)}x.fill()};b(112,'rgba(10,60,140,.85)',0);b(103,'rgba(50,160,240,.92)',.1);b(74,'rgba(120,210,255,.6)',.8);x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=7;x.lineCap='round';x.beginPath();x.arc(128,128,82,3.5,4.6);x.stroke();x.beginPath();x.arc(128,128,82,4.8,5);x.stroke()}));
const sc_iceG=()=>gm('scice',()=>{const m=new Mix(),c=['#d8f6ff','#8fdcff','#5fb8f0'],up=new T.Vector3(0,1,0),e=new T.Euler();const s=(x,y,z,dx,dy,dz,l,r,k)=>{const v=new T.Vector3(dx,dy,dz).normalize();e.setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,v));m.add(new T.ConeGeometry(r,l,5),c[k%3],[x+v.x*l*.35,y+v.y*l*.35,z+v.z*l*.35],[e.x,e.y,e.z])};
 for(let i=0;i<16;i++){const a=i*2.4,y=.62+(i%6)*.1;s(Math.sin(a)*.15,y,Math.cos(a)*.13,Math.sin(a),.55,Math.cos(a),.2+.05*(i%3),.055,i)}
 for(const q of[-1,1])for(let i=0;i<5;i++)s(q*(.15+i*.022),1.2-i*.012,(i%2?-.06:.05),q*(.35+i*.18),1-i*.1,(i%2?-.35:.25),.42-i*.05,.062,i);
 for(let i=0;i<7;i++){const a=i*PI*2/7;s(Math.sin(a)*.2,.02,Math.cos(a)*.18,Math.sin(a),.9,Math.cos(a),.34,.08,i)}return m.geo()});
// 換狀態：先完整復原，再套新的外觀
function sc_set(i,t){sc_reset();if(!fight||!tea||B.st=='dead'||morph())return;const S=scS={i,t:t||SC_T,tea,o:[],c:[],k:[1,1],ms:[],n:0,tr:0},I=SC_I[i],add_=(m,p)=>{p.add(m);S.ms.push(m);return m};
 if(i==0){for(const m of mats_)if(m.color){S.c.push([m,m.color.clone(),m.roughness]);m.color.lerp(new T.Color('#4fb4f0'),.55);if(m.roughness!==undefined)m.roughness=.28}add_(new T.Mesh(sc_iceG(),gm('scicm',()=>new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.86,roughness:.08,metalness:.1,flatShading:true,emissive:'#2a8fd0',emissiveIntensity:.3,envMapIntensity:1.6}))),tea.body)}
 else{const q=sc_mat(i);tea.g.traverse(o=>{if(!o.isMesh||o===chalk||o.material===tea.fm||o.userData.scx)return;S.o.push([o,o.material]);o.material=q})}
 S.pud=i<2?add_(flat(i?sc_pudT():discT,i?'#ffffff':'#9fe8ff',1,1,TS.x,TS.z,0,.9),scene):null;
 if(i==2){S.fog=[];const m=gm('scfog',()=>new T.SpriteMaterial({map:puffT,color:'#bdf5d8',transparent:true,opacity:.85,depthWrite:false,toneMapped:false}));for(let k=0;k<9;k++)S.fog.push(add_(new T.Sprite(m),scene))}
 S.lab=add_(new T.Sprite(new T.SpriteMaterial({map:badgeT(I[0],I[1]),transparent:true,depthTest:false,toneMapped:false})),scene);S.lab.renderOrder=11;S.lab.material.userData.sc=1;
 toast(I[2],1.7);pop(I[0]+'態','#ffffff',[TS.x,2.3+gy(TS.x,TS.z),TS.z],.8,[0,.5,0],1.1);const K=['cyan','water','green'][i];octo(TS.x,1.2,TS.z,K,4.4,.45,1);ring2(TS.x,TS.z,K,6,.6);boomP(TS.x,1.1,TS.z,K,{n:26,v:5,s:.2,sh:i?'gem':'shard'});puffs(TS.x,i==1?.3:1,TS.z,i==2?14:7,1,I[3]);shake=Math.max(shake,.2);
 i==0?(sfx.crush(),tone(1400,2600,.3,.25,'triangle')):i==1?(sfx.splash(),sfx.bub()):(nz(1,900,5200,.8,{att:.2}),sfx.whoosh());sc_pose(0)}
// 可以重複呼叫：材質、顏色、比例、附加模型全部還原
// 破防：暫停計時、先變回原狀，破防結束後從剩下的時間接著變
function sc_pause(){const q=scS?{i:scS.i,t:scS.t}:scP;sc_reset();scP=q}
function sc_reset(){const S=scS;scS=scP=null;scR=null;if(!S)return;for(const[o,m]of S.o)o.material=m;for(const[m,c,r]of S.c){m.color.copy(c);if(r!==undefined)m.roughness=r}for(const m of S.ms){m.parent&&m.parent.remove(m);if(m.own||m.material.userData.sc)m.material.dispose()}if(S.tea)S.tea.g.scale.setScalar((D.size||1.21)*(1+.45*(B.bk||0)))}
function sc_tick(dt){const S=scS;if(!S){if(scP){if(B.st=='dead'||morph())scP=null;else if(B.st!='stagger')sc_set(scP.i,scP.t)}return}if(B.st=='dead'||morph()||S.tea!==tea){sc_reset();return}
 if((S.t-=dt)<=0&&!mpG()){if(S.i<2)sc_set(S.i+1);else{sc_reset();puffs(TS.x,1,TS.z,10,1);ring2(TS.x,TS.z,'white',4,.45);toast('老師恢復原狀了',1)}return}
 const idle=['rec','ready','press','gap','aim'].includes(B.st)&&!(B.pr>0),d=dst(),h=gy(TS.x,TS.z);
 if(S.i==0){if(R()<dt*12){const a=R()*7;piece('shard',TS.x+Math.sin(a)*.6,rnd(.2,1.9)+h,TS.z+Math.cos(a)*.6,0,.5,0,rnd(.06,.13),rc('cyan'),.6,1)}}
 else if(S.i==1){const F=MP?mpT():P,d=Math.hypot(F.x-TS.x,F.z-TS.z)||.01;if(!mpG()&&idle&&d>1.9){const v=2.2*dt;move(TS,(F.x-TS.x)/d*v,(F.z-TS.z)/d*v)}
  if((S.n-=dt)<=0&&(!S.lp||Math.hypot(TS.x-S.lp[0],TS.z-S.lp[1])>.4)){S.n=.16;S.lp=[TS.x,TS.z];const s=rnd(.9,1.3),m=flat(sc_pudT(),'#ffffff',s,s,TS.x,TS.z,R()*6,.7);addHz({life:2.2,ms:[m],nofx:1,quiet:1,upd(dt,q){m.material.opacity=.7*Math.min(1,(2.2-q.t)*.9)}})}
  if(R()<dt*16)piece('gem',TS.x+rnd(-.6,.6),.3+h,TS.z+rnd(-.6,.6),rnd(-1,1),rnd(1.5,3),rnd(-1,1),rnd(.07,.14),rc('water'),.5,9,1)}
 else{if(idle&&!mpG())B.t-=dt;if(R()<dt*14)puffs(TS.x+rnd(-.4,.4),rnd(.2,1.7)+h,TS.z+rnd(-.4,.4),1,.7,'#dffcef')}}
// 每格外觀（在 bossPose 之後）：液態壓扁，出招時湧起來讓預備動作看得見
function sc_pose(dt){const S=scS;if(!S||S.tea!==tea)return;const b=(D.size||1.21)*(1+.45*(B.bk||0)),h=gy(TS.x,TS.z),up=['wind','cast','rush'].includes(B.st),w=Math.sin(clock*7)*.05,T_=S.i==1?(up?[1.12,.72]:[1.45,.42]):[1,1],f=dt?1-Math.exp(-13*dt):0;
 for(const j of[0,1])S.k[j]+=(T_[j]-S.k[j])*f;const l=S.i==1?1:0;tea.g.scale.set(b*(S.k[0]+w*l),b*(S.k[1]+w*.5*l),b*(S.k[0]-w*l));
 if(S.i==2)tea.g.position.y+=.16+.07*Math.sin(clock*4);
 if(S.i>0)sc_mat(S.i).emissiveIntensity=(S.i==1?.45:.35)+(B.flash>.07?1:0);
 if(S.pud){const s=S.i==1?2.9+.15*Math.sin(clock*5):2.2;S.pud.position.set(TS.x,.05+h,TS.z);S.pud.scale.set(s,s*(1-.04*Math.sin(clock*6)),1);S.pud.rotation.z=S.i==1?Math.sin(clock*1.3)*.3:0}
 if(S.fog)S.fog.forEach((m,k)=>{const a=clock*(1.6+k%3*.5)+k*.7,r=.42+.16*(k%3);m.position.set(TS.x+Math.sin(a)*r,.25+k*.2+h+.1*Math.sin(clock*3+k),TS.z+Math.cos(a)*r);const s=.95+.25*Math.sin(clock*2+k);m.scale.set(s,s*.8,1)});
 const e=S.t<1?.8+.2*Math.sin(S.t*25):1,s=.62*e;S.lab.scale.set(s,s,1);S.lab.position.set(TS.x,(S.i==1&&!up?1.35:2.55)+h,TS.z);S.lab.visible=B.st!='dead'}
/* ---- 反作用力：扣了幾趴血，這一擊就打幾點 ---- */
const sc_pct=()=>Math.max(10,Math.round((1-B.hp/HPMAX)*100));
function sc_react(){const g=new T.Group(),A_=1.5,add_=(m,o)=>{if(o)m.own=1;g.add(m);return m},core=add_(new T.Mesh(sphG,gm('scrc',()=>new T.MeshBasicMaterial({color:'#fff6c8',toneMapped:false})))),sh=add_(new T.Mesh(sphG,gm('scrs',()=>new T.MeshBasicMaterial({color:'#a05cff',transparent:true,opacity:.5,depthWrite:false,toneMapped:false})))),st_=add_(new T.Sprite(new T.SpriteMaterial({map:starT,color:'#ffe27a',transparent:true,depthWrite:false,toneMapped:false})),1),num=new T.Sprite(new T.SpriteMaterial({map:stamp('-10','#ffe15a'),transparent:true,depthTest:false,toneMapped:false}));num.own=1;num.renderOrder=12;
 for(const h of hz)if(h.nofx&&h.ms[0]&&h.ms[0].renderOrder==11&&h.ms[0].isSprite)h.life=Math.min(h.life,.6);/* 徽章先讓位給能量球上的數字 */tone(90,520,A_,.35,'triangle');sfx.charge();toast('老師扣多少血，就打你多少！',1.6);
 const q=scR=addHz({life:3,ms:[g,num],nofx:1,upd(dt,q){if(!q.go&&(B.st!='cast'||B.cs!='react')||B.st=='dead'||morph()){scR=null;return false}
  const p=q.h?q.p:sc_pct(),h=gy(TS.x,TS.z),u=Math.min(1,q.t/1.3),e=1-(1-u)*(1-u),r=(.12+.5*p/100)*e*(1+.05*Math.sin(clock*30));q.p=p;q.r=r;
  if(!q.go){g.position.set(TS.x,2.35+r+h,TS.z);if(q.a===undefined&&!mpG())B.ang=turn(B.ang,MP?mpFace(q):face_(),9*dt);
   for(let i=rate(dt,30+p*.6);i--;){const a=R()*7,k=rnd(1.4,2.6),y=rnd(.1,2.6);piece(i%2?'bolt':'gem',TS.x+Math.sin(a)*k,y,TS.z+Math.cos(a)*k,-Math.sin(a)*k*2.6,(2.4-y)*2.6,-Math.cos(a)*k*2.6,rnd(.1,.22),i%3?rc('bolt'):'#ff4a36',.36,0,i%2?0:1)}
   if(q.t>=.95&&q.a===undefined&&(!mpG()||q.net)){const F=MP&&FP(q),a=q.a=q.net?q.net[0]:MP?mpFace(q):face_();q.ox=q.net?q.net[1]:TS.x;q.oz=q.net?q.net[2]:TS.z;q.l=q.net?q.net[3]:Math.max(1,Math.min((F?Math.hypot(F.x-TS.x,F.z-TS.z):dst())+2.6,ray(TS.x,TS.z,Math.sin(a),Math.cos(a),17)-.5));if(MP&&!mpG())mpEv({t:'ra',k:q.k,a:[a,q.ox,q.oz,q.l]});q.z={x:q.ox,z:q.oz,a,w:1.5,l:q.l+.6};B.ang=a;strip({...q.z,t:A_-q.t+.02,c:'#ffc81e'});sfx.warn()}}
  if(q.a!==undefined){const sx=Math.sin(q.a),sz=Math.cos(q.a),al=(P.x-q.ox)*sx+(P.z-q.oz)*sz,s=(TS.x-q.ox)*sx+(TS.z-q.oz)*sz,ti=(q.go?0:Math.max(0,A_-q.t))+Math.max(0,al-s-1.3)/30;
   if(!q.c&&ti<CUE&&inZ(q.z,.1)){q.c=1;cue(ti)}
   if(q.go){g.position.set(TS.x+sx*.75,1.25+h,TS.z+sz*.75);for(let i=rate(dt,90);i--;)piece('bolt',g.position.x,1.25+h,g.position.z,-sx*4+rnd(-2,2),rnd(-1,2),-sz*4+rnd(-2,2),rnd(.15,.3),rc('bolt'),.35,0);
    if(!q.h&&al-s<1.35){q.h=1;if(inZ(q.z,.1))sc_hit(q,sx,sz);else evade()}
    if(!B.path){if(MP)mpNpc(q.z,p*.6);const x=g.position.x,z=g.position.z;boomFx(x,z,.6+p/100,'#a05cff');octo(x,1.2,z,'bolt',2.4+p*.03,.4,1);ring2(x,z,'bolt',4+p*.03,.5);if(!q.h){q.h=1;evade()}scR=null;return false}}}
  num.visible=q.t>.5;core.scale.setScalar(r*.62);sh.scale.setScalar(r);st_.scale.setScalar(r*3.4);st_.material.rotation=clock*3;
  if(q.n!==p){q.n=p;num.material.map=stamp('-'+p,'#ffe15a')}const t=num.material.map.image,s=(.34+.36*p/100)*(q.go?.8:.5+.5*e);num.scale.set(s*t.width/t.height,s,1);num.position.set(g.position.x,g.position.y+(q.go?r+.25:0),g.position.z)}})}
function sc_hit(q,sx,sz){const p=q.p,r=hurtP(TS.x,TS.z,p/D.dm,12,{y:1,fly:p>=40?1:0});if(!MP)B.path=null;
 if(r=='perfect'){ // 反彈一半給老師（抵銷半血後的減傷，實際就是一半）
  const k=Math.round(p/2),a=D.ult?k:Math.max(0,B.hp-HPMAX*.5),d=k<=a?k:a+(k-a)/TOUGH;add(80);sfx.refl();hurtBoss(d/MY_DMG,true);boomP(TS.x,1.3,TS.z,'gold',{n:26,v:7,s:.24,sh:'bolt'});octo(TS.x,1.3,TS.z,'gold',4.4,.45,1);shake=.5;toast('反作用力！彈回去 '+k+' 點',1.4);
  if(B.st!='dead'&&!morph()){addPost(40);if(full())stagger();else parried(1.4,4)}}
 else if(r=='block'){const k=Math.round(p/(wp_sh()?4:2));if(!wp_sh())gst=Math.max(5,gst-30);hitMe(k);hurt=.3;meHurt(1);shake=.35;pop('-'+k,'#ff4a36',eye(.9,.35),.42,[0,.6,0],1);toast(wp_sh()?'盾牌擋下來了！':'只擋住一半！',1)}
 else if(r=='hit'||r=='crush'){shake=.4+p*.004;pop('-'+p,'#ff4a36',eye(.9,.35),.5,[0,.6,0],1)}}
/* ---- 重力等值：鐵球和羽毛一起落下 ---- */
const sc_mark=k=>gm('scmk'+k,()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);const rr=(p,c)=>{x.fillStyle=c;x.fillRect(p,p,w-p*2,w-p*2)};
 if(k){rr(3,'rgba(90,0,0,.9)');rr(9,'rgba(255,60,40,.42)');const g=x.createRadialGradient(128,128,8,128,128,92);g.addColorStop(0,'rgba(15,4,4,.92)');g.addColorStop(.65,'rgba(30,6,6,.75)');g.addColorStop(1,'rgba(60,0,0,0)');x.fillStyle=g;x.fillRect(0,0,w,w);x.strokeStyle='#ff2414';x.lineWidth=15;x.beginPath();x.arc(128,128,100,0,7);x.stroke();x.strokeStyle='#ffd9c8';x.lineWidth=4;x.beginPath();x.arc(128,128,109,0,7);x.stroke()}
 else{rr(3,'#ffffff');rr(12,'rgba(60,165,255,.92)');rr(24,'rgba(196,234,255,.95)');x.translate(128,128);x.rotate(.6);sc_quill(x,58,104)}}));
function sc_quill(x,a,b){x.fillStyle='#ffffff';x.strokeStyle='#2a78c8';x.lineJoin='round';x.lineWidth=b*.07;x.beginPath();x.moveTo(0,-b*.92);x.bezierCurveTo(a*.95,-b*.5,a*.85,b*.35,b*.05,b*.6);x.lineTo(-b*.05,b*.6);x.bezierCurveTo(-a*.85,b*.35,-a*.95,-b*.5,0,-b*.92);x.stroke();x.fill();x.lineWidth=b*.035;for(let i=0;i<8;i++){const y=-b*.6+i*b*.14;x.beginPath();x.moveTo(0,y+b*.1);x.lineTo((i%2?1:-1)*a*.5,y-b*.02);x.stroke()}x.lineWidth=b*.06;x.beginPath();x.moveTo(0,-b*.7);x.lineTo(0,b*.95);x.stroke()}
// 兩組輪流用的 InstancedMesh（前一波淡出時下一波已經開始）
const sc_im=k=>gm('scim'+k,()=>{const f=(g,m,n,o)=>{const q=new T.InstancedMesh(g,m,n);q.frustumCulled=false;q.renderOrder=o;q.count=0;return q},B_=(map,o)=>new T.MeshBasicMaterial({map,transparent:true,opacity:o,depthWrite:false,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4});
 return{iron:f(planeG,B_(sc_mark(1),.95),80,3),safe:f(planeG,B_(sc_mark(0),.95),80,3),ball:f(gm('scbg',()=>new T.SphereGeometry(1,16,12)),gm('scbm',()=>new T.MeshStandardMaterial({color:'#5c6670',metalness:.75,roughness:.28,envMapIntensity:1.5})),320,0),fea:f(gm('scfg',()=>new T.PlaneGeometry(.42,.84)),new T.MeshBasicMaterial({map:gm('scft',()=>tex(128,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.translate(64,128);sc_quill(x,56,118)})),transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false}),320,4)}});
const scO=new T.Object3D(),scD=new Float32Array(GW*GH);
function sc_drop(n){if(B.st=='dead')return;const T_=1.7,room=P.x<RX+.1,A_=MP&&CX&&CX.a?CX.a:null,nx=room?8:2,nz_=8,x0=room?-RX:C0,cw=room?RX*2/8:(C1-C0)/2,zz=[];
 if(room){zz.push([ZF,STD]);for(let j=0;j<7;j++)zz.push([ZF+STD+j*(LZ-STD)/7,(LZ-STD)/7])}else{const a=clamp(P.z-9,E0,E1-18);for(let j=0;j<8;j++)zz.push([a+j*2.25,2.25])}
 const C=[],pi=clamp(Math.floor((P.x-x0)/cw),0,nx-1);let pj_=0;zz.forEach((z,j)=>{if(P.z>=z[0])pj_=j});flood(scD,P.x,P.z);
 for(let j=0;j<nz_;j++)for(let i=0;i<nx;i++){const x=x0+(i+.5)*cw,z=zz[j][0]+zz[j][1]/2,k=i+j*nx;C.push({k,x,z,w:cw,d:zz[j][1],y:gy(x,z),me:i==pi&&j==pj_,l:scD[gz(z)*GW+gx(x)]*CS,old:!!(scSafe&&scSafe.has(k)),s:0})}
 // 腳下一定是鐵球；走得到的鄰近格至少兩格是羽毛，而且和上一波不同
 if(A_)for(const c of C)c.me=A_.some(p=>Math.abs(p[0]-c.x)<=c.w/2&&Math.abs(p[1]-c.z)<=c.d/2);
 let near_=C.filter(c=>!c.me&&c.l<3.6).sort((a,b)=>(a.old-b.old)*9+a.l-b.l);if(!A_)near_.slice(0,2).forEach(c=>c.s=1);
 // 多人：每個站著的人都各自算走得到的格子，每人至少兩格；附近的格子都站了人就放寬，寧可有人腳下就是羽毛
 else{let n=0;for(const p of A_){flood(scD,p[0],p[1]);const l=c=>scD[gz(c.z)*GW+gx(c.x)]*CS,L=C.map(c=>[l(c),c]).filter(q=>q[0]<3.6).sort((a,b)=>(a[1].me-b[1].me)*99+(b[1].s-a[1].s)*30+(a[1].old-b[1].old)*9+a[0]-b[0]);for(const[,c]of L.slice(0,2)){if(!c.s)n++;c.s=1}}near_={length:n}}
 const rest=C.filter(c=>!c.me&&!c.s).map(c=>[R()+(c.old?.8:0),c]).sort((a,b)=>a[0]-b[0]);let m=Math.round(C.length*.33)-(A_?near_.length:Math.min(2,near_.length));for(const[,c]of rest){if(m--<=0)break;c.s=1}
 scSafe=new Set(C.filter(c=>c.s).map(c=>c.k));scSafe.dbg=[C,A_];
 const I=sc_im(scN++%2),L=[],F=[];I.iron.count=I.safe.count=0;for(const c of C){const q=c.s?I.safe:I.iron;scO.position.set(c.x,.045+c.y,c.z);scO.rotation.set(-PI/2,0,0);scO.scale.set(c.w*.985,c.d*.985,1);scO.updateMatrix();q.setMatrixAt(q.count++,scO.matrix);
  if(c.s)for(let i=0;i<8;i++)F.push([c.x+((i%2)-.5)*c.w*.5+rnd(-.2,.2),c.y,c.z+((i>>1)/3-.5)*c.d*.74+rnd(-.1,.1),R()*6,R()*6]);else for(let i=0;i<4;i++)L.push([c.x+(i%2-.5)*c.w*.5,c.y,c.z+((i>>1)-.5)*c.d*.5])}
 for(const q of[I.iron,I.safe]){q.instanceMatrix.needsUpdate=true}I.ball.count=L.length;I.fea.count=F.length;const r0=.5,H0=HH-.55-r0,tf=Math.sqrt(2*H0/9.8);nz(T_,260,90,.5,{att:T_*.8});tone(700,130,T_,.22,'triangle');
 const cell=()=>C.find(c=>Math.abs(P.x-c.x)<=c.w/2&&Math.abs(P.z-c.z)<=c.d/2),bad=()=>{const c=cell();return c&&!c.s&&!C.some(q=>q.s&&Math.abs(P.x-q.x)<q.w/2+.06&&Math.abs(P.z-q.z)<q.d/2+.06)?c:null};
 // 同一條自由落體公式：鐵球和羽毛同時落地
 addHz({life:T_+.45,ms:[I.iron,I.safe,I.ball,I.fea],nofx:1,upd(dt,q){const t=q.t,f=t-(T_-tf),y=r0+(f<=0?H0:Math.max(0,H0-4.9*f*f)),a=t-T_,g=Math.min(1,t/.35);
  if(!q.c&&a>-.42){q.c=1;if(bad()){cue(-a,1);redSign(-a)}}
  if(!q.h&&a>=0){q.h=1;const c=bad();if(c)hurtP(P.x-Math.sin(yaw)*.3,P.z-Math.cos(yaw)*.3,20,4);else{evade();if(cell()){pop('羽毛不痛','#dff4ff',[P.x,2,P.z],.32,[0,.5,0],.9)}}shake=Math.max(shake,.55);sfx.boom();sfx.slam();sfx.crash();const k=C.filter(c=>!c.s&&Math.hypot(c.x-P.x,c.z-P.z)<6);for(let i=0;i<9&&k.length;i++){const c=k[R()*k.length|0];puffs(c.x,.25,c.z,1,1,'#d9cba8');boomP(c.x,.2,c.z,'rock',{n:4,v:3,up:4,s:.15,sh:'rock'})}for(const p of props)if(R()<.4){p.b.wakeUp();p.b.velocity.y+=1.3}}
  const b=a<=0?1:Math.max(0,1-Math.max(0,a-.15)/.28),yb=a>0?r0+.5*Math.sin(Math.min(1,a/.3)*PI)*(a<.3?1:0)*.35:y;
  I.iron.material.opacity=(a<0?.82+.16*Math.sin(t*(9+t*9)):b)*g;I.safe.material.opacity=(a<0?.95:b)*g;I.fea.material.opacity=a<=0?1:b;
  for(let i=0;i<L.length;i++){const p=L[i],s=r0*g*b*(Math.hypot(p[0]-cam.position.x,p[2]-cam.position.z)<1.3?0:1);scO.position.set(p[0],p[1]*(f<=0?0:1)+yb,p[2]);scO.rotation.set(0,0,0);scO.scale.setScalar(Math.max(1e-4,s));scO.updateMatrix();I.ball.setMatrixAt(i,scO.matrix)}
  for(let i=0;i<F.length;i++){const p=F[i],s=g*(Math.hypot(p[0]-cam.position.x,p[2]-cam.position.z)<1?1e-4:1);scO.position.set(p[0],(f<=0?0:p[1])+(a>0?.12:y+(p[3]-3)*.08),p[2]);scO.rotation.set(a>0?-PI/2:.35*Math.sin(p[4]+t*2),a>0?0:p[3]+t*1.2,a>0?p[3]:.5*Math.sin(p[3]+t*3));scO.scale.setScalar(s);scO.updateMatrix();I.fea.setMatrixAt(i,scO.matrix)}
  I.ball.instanceMatrix.needsUpdate=I.fea.instanceMatrix.needsUpdate=true}}).scC=C}

/* ---------- D：畢氏定理、次方根、線方程式、詩興大發、七步成詩 ---------- */
var po_root=0,po_pl=null,po_bag=[],po_last=-1;
const PO_V=['黃河之水天上來','床前明月光','舉頭望明月','抽刀斷水水更流','兩岸猿聲啼不住','輕舟已過萬重山','長風破浪會有時','十步殺一人','白髮三千丈','煙花三月下揚州'],PO_7=[...'煮豆燃豆萁相煎'],PO_F='"Yuji Boku","BiauKai","DFKai-SB","標楷體","Kaiti TC",'+FNT;
{const s=[...new Set(PO_V.join('')+PO_7.join('')+'李白')].join(''),l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Yuji+Boku&display=swap&text='+encodeURIComponent(s);l.onload=()=>document.fonts.load('40px "Yuji Boku"',s).catch(()=>{});document.head.append(l);if(document.fonts)document.fonts.load('40px Huninn',s+'畢根線詩七迴力圓安全yxrsin=²√→').catch(()=>{});
 const e=document.createElement('div');e.id='po_v';e.hidden=true;e.style.cssText='position:fixed;left:0;right:0;top:clamp(110px,30vh,320px);z-index:8;pointer-events:none;text-align:center;white-space:nowrap;line-height:1.25;color:#0d0f16;-webkit-text-stroke:min(1.5vw,12px) #fffaf0;paint-order:stroke fill;font-size:min(12.4vw,17vh,112px);font-family:'+PO_F.replace(/"/g,"'");document.body.append(e)}
function po_reset(){po_root=0;po_pl=null;const e=$('po_v');if(e)e.hidden=true}
// 借用別招的特效配色
function po_as(k,f){const o=FXK;FXK=k;f();FXK=o}
const po_tx=(s,c)=>gm('po_t'+s+c,()=>tex(s.length*76+90,170,(x,w,h)=>{x.clearRect(0,0,w,h);x.font='bold 118px '+FNT;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';const k=Math.min(1,(w-40)/x.measureText(s).width);x.translate(w/2,h/2+6);x.scale(k,k);x.lineWidth=26;x.strokeStyle='#141a2c';x.strokeText(s,0,0);x.fillStyle=c;x.fillText(s,0,0)}));
function po_sp(s,c,h){const t=po_tx(s,c),m=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));m.own=1;m.renderOrder=10;m.scale.set(h*t.image.width/t.image.height,h,1);return m}
const po_gr=()=>gm('po_gr',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.fillStyle='rgba(255,255,255,.42)';x.fillRect(0,0,w,w);x.strokeStyle='#ffffff';for(let i=0;i<=8;i++){x.lineWidth=i%8?3:14;x.beginPath();x.moveTo(i*32,0);x.lineTo(i*32,w);x.moveTo(0,i*32);x.lineTo(w,i*32);x.stroke()}}));
// 一塊面閃白後淡掉
function po_flash(x,z,a,w,l,c,t=.35){const m=flat(solidT,c,w,l,x+Math.sin(a)*l/2,z+Math.cos(a)*l/2,a,1);addHz({life:t,ms:[m],nofx:1,upd(dt,q){m.material.opacity=1.4*(1-q.t/t)}})}
// 線→面：細長條往兩側展開到 w1，展開完爆炸
function po_plane(o){const cx=o.x+Math.sin(o.a)*o.l/2,cz=o.z+Math.cos(o.a)*o.l/2,m=flat(boxT,DNG,o.w1,o.l,cx,cz,o.a,.6),g=flat(po_gr(),'#ffd21f',o.w0,o.l,cx,cz,o.a,.95);g.renderOrder=4;
 return addHz({life:o.t,ms:[m,g],zone:{x:o.x,z:o.z,a:o.a,w:o.w1,l:o.l},upd(dt,q){const u=q.t/o.t;g.scale.x=o.w0+(o.w1-o.w0)*u*u*(3-2*u);m.material.opacity=.5+.3*Math.sin(q.t*(10+u*26))},end(q){if(MP)mpNpc(q.zone,o.dmg);if(inZ(q.zone,.05))hurtP(o.x,o.z,o.dmg,o.push,{y:o.y,fly:o.fly});else if(inZ({...q.zone,w:o.w1+2.4}))evade();
  po_flash(o.x,o.z,o.a,o.w1,o.l,'#fff6b0');const n=Math.min(26,o.w1*o.l*1.1|0);for(let i=0;i<n;i++){const u=rnd(-.5,.5)*o.w1,s=R()*o.l;piece(i%2?'tri':'gem',o.x+Math.sin(o.a)*s+Math.cos(o.a)*u,.1,o.z+Math.cos(o.a)*s-Math.sin(o.a)*u,rnd(-.8,.8),rnd(3,7),rnd(-.8,.8),rnd(.13,.3),rc('yellow'),.6,10)}ring2(cx,cz,'yellow',o.w1*1.1,.4);shake=Math.max(shake,o.fly?.45:.16);o.fly?sfx.boom():nz(.2,1800,300,.9)}})}
// 普通近戰出手後：從那一擊的方向再展開一塊面（被打中硬直時多給一點反應時間）
function po_sw(M,r){if(!(po_root>0)||r=='perfect'||!fight)return;const a=B.ang,w=M.K=='w'?2.4:3,ht=r=='hit'||r=='break';if(ht&&po_pl){const i=hz.indexOf(po_pl);if(i>=0)killHz(i)}po_as('root',()=>po_pl=po_plane({x:TS.x+Math.sin(a)*.35,z:TS.z+Math.cos(a)*.35,a,w0:.18,w1:w,l:3.1,t:ht?1.05:.55,dmg:9,push:4,y:1}))}
const PO_C=[['y = sin x','#4ad8ff','cyan'],['y = x²','#ffd21f','yellow'],['r = 迴力圓','#ff6ab4','pink']];
// 沿函數曲線飛的光球：先畫出整條曲線，再等速飛過去
function po_curve(k){const K=PO_C[k],ox=TS.x,oz=TS.z,d=Math.max(dst(),1.5),sg=R()<.5?1:-1,uv=[],N=180,r=.55,W0=.8,sp=9;let f=face_();
 if(k==0){const L=d+4.5,m=Math.max(1,Math.round(d/2.3)),A_=Math.min(1.35,d*.3);for(let i=0;i<=N;i++){const u=L*i/N;uv.push([u,sg*A_*Math.sin(PI*m*u/d)])}}
 else if(k==1){const W=Math.min(2.5,d*.45);for(let i=0;i<=N;i++){const u=(d+1.6)*i/N;uv.push([u,sg*W*4*u*(d-u)/(d*d)])}}
 else{const L=d+2.7;let hit=0;for(let i=0;i<=N;i++){const t=i/N*PI*2,u=L/2*(1-Math.cos(t)),v=sg*1.75*Math.sin(t);uv.push([u,v]);if(!hit&&t>PI&&Math.hypot(u,v)<=d){hit=1;f-=Math.atan2(v,u)}}}
 const pt=[],S=[0];for(const[u,v]of uv){let x=ox+u*Math.sin(f)+v*Math.cos(f),z=oz+u*Math.cos(f)-v*Math.sin(f);if(k==2)[x,z]=inRoom(x,z);else if(pt.length>3&&inWall(x,z))break;const n=pt.length;if(n)S.push(S[n-1]+Math.hypot(x-pt[n-1].x,z-pt[n-1].z));pt.push(new T.Vector3(x,1.2+gy(x,z)+.42*Math.sin(S[n]*2.3),z))}
 const len=S[S.length-1],at=s=>{s=clamp(s,0,len);let i=1;while(i<S.length-1&&S[i]<s)i++;const q=(s-S[i-1])/((S[i]-S[i-1])||1);return pt[i-1].clone().lerp(pt[i],clamp(q,0,1))};
 const TS_=120,tg=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:61},(_,i)=>at(len*i/60))),TS_,.035,6),tm=new T.Mesh(tg,fMat(K[1],.95)),rp=[],ri=[];tm.own=tm.ownG=1;
 for(let i=0;i<=TS_;i++){const s=len*i/TS_,a=at(s-.05),b=at(s+.05),h=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/h*.24,nz_=-(b.x-a.x)/h*.24,p=at(s),y=.05+gy(p.x,p.z);rp.push(p.x+nx,y,p.z+nz_,p.x-nx,y,p.z-nz_);if(i<TS_){const j=i*2;ri.push(j,j+1,j+2,j+1,j+3,j+2)}}
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rp,3));rg.setIndex(ri);const rm=new T.Mesh(rg,fMat(K[1],.55));rm.own=rm.ownG=1;rm.renderOrder=3;
 const lb=po_sp(K[0],K[1],.55),lp=at(len*(k==2?.25:.42));lb.position.set(lp.x,1.95+k*.55+gy(lp.x,lp.z),lp.z);
 const ball=()=>{const g=new T.Group(),m=new T.Mesh(sphG,fMat('#ffffff',1)),h=new T.Sprite(fxMat(puffT,K[1])),o=new T.Mesh(sphG,fMat(K[1],.55));m.scale.setScalar(.13);o.scale.setScalar(.21);h.scale.setScalar(1.05);for(const q of[m,h,o]){q.own=1;g.add(q)}return g},bl=ball();bl.position.copy(pt[0]);sfx.chalk(0);
 addHz({life:W0+len/sp,ms:[tm,rm,lb,bl],nofx:1,upd(dt,q){const s1=(q.t-W0)*sp,s0=Math.max(0,s1-sp*dt),n=TS_*Math.min(1,q.t/.45)|0;tg.setDrawRange(0,n*36);rg.setDrawRange(0,n*6);rm.material.opacity=s1<0?.5+.25*Math.sin(q.t*20):Math.max(.12,.5-s1/len*.4);tm.material.opacity=s1<0?.95:Math.max(.2,.8-s1/len*.6);lb.material.opacity=clamp((W0+.7-q.t)*3,0,1);
   if(!(q.c>clock-.7))for(let s=Math.max(0,s1);s<=Math.min(len,s1+sp*CUE);s+=.1){const p=at(s);if(Math.hypot(p.x-P.x,p.z-P.z)<r){const b=at(s-.6),ti=(s-s1)/sp,red=!facing(b.x,b.z);if(!red&&ti>cueT())break;q.c=clock;cue(ti,red);if(red)redSign(ti);break}}
   if(s1<=0){bl.scale.setScalar(.7+.3*Math.sin(q.t*18));return}if(!q.go){q.go=1;bl.scale.setScalar(1);sfx.swing('W',0);tone(500,900,.2,.15)}
   const c=at(s1);bl.position.copy(c);for(let i=rate(dt,45);i--;)piece('gem',c.x+rnd(-.1,.1),c.y+rnd(-.1,.1),c.z+rnd(-.1,.1),rnd(-.6,.6),rnd(-.3,.8),rnd(-.6,.6),rnd(.08,.17),rc(K[2]),.4,1);
   if(clock>(q.sf||0))for(let s=s0;s<=s1+1e-6;s+=.1){const p=at(s);if(Math.hypot(p.x-P.x,p.z-P.z)>r)continue;const b=at(s-.6),e=hurtP(b.x,b.z,12,5,{y:1});if(e=='safe'){q.sf=clock+.35;break}boomP(c.x,c.y,c.z,K[2],{n:12,v:4,s:.17});octo(c.x,c.y,c.z,K[2],1.9,.28,1);if(e=='perfect'){add(30);const g=ball(),o=pj({m:g,show:1,x:c.x,y0:c.y,z:c.z,y:1});o.s='ref'}return false}},
  end(){const c=pt[pt.length-1];boomP(c.x,c.y,c.z,K[2],{n:8,v:3,s:.14})}})}
// 詩句：一個字一個字寫出來
function po_verse(s){const e=$('po_v');e.innerHTML=[...s].map(c=>`<span style="opacity:0;display:inline-block">${c}</span>`).join('')+'<span style="opacity:0;display:inline-block;font-size:.26em;-webkit-text-stroke:0;color:#fff;background:#c8281e;border-radius:4px;padding:.12em .1em;margin-left:.35em;writing-mode:vertical-rl;vertical-align:middle;line-height:1.05">李白</span>';e.style.opacity=1;e.hidden=false;const k=[...e.children];let n=0;
 addHz({life:2,nofx:1,upd(dt,q){k.forEach((c,i)=>{const u=clamp((q.t-i*.07)/.12,0,1);c.style.opacity=u;c.style.transform=`scale(${1.7-.7*u})`});const m=Math.min(s.length,q.t/.07|0);if(m>n){n=m;nz(.07,900+R()*600,300,.35,{att:.02})}e.style.opacity=clamp((2-q.t)/.7,0,1)},end(){e.hidden=true}})}
const po_wT=()=>gm('po_wT',()=>rep(tex(512,256,(x,w,H)=>{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#ffffff');g.addColorStop(.22,'#8fdcff');g.addColorStop(1,'#1c6fc4');x.fillStyle=g;x.fillRect(0,0,w,H);for(let i=0;i<70;i++){x.fillStyle=i%2?'rgba(255,255,255,.6)':'rgba(10,60,140,.3)';x.beginPath();x.ellipse(R()*w,R()*H,rnd(10,50),rnd(2,6),0,0,7);x.fill()}}),1,1));
const po_wG=()=>gm('po_wG',()=>{const g=new T.PlaneGeometry(1,1,24,8),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)+.5,x=p.getX(i);p.setZ(i,.7*y*y-.25+Math.sin(x*14)*.08);p.setY(i,y*(1.25+.16*Math.sin(x*19)))}g.computeVertexNormals();return g});
// 藍色水牆：segs=[[左,右],…]（相對中線），沿 a 前進 dist；側閃可以穿過
function po_wall(o){const sx=Math.sin(o.a),sz=Math.cos(o.a),ms=o.segs.map(([l,r])=>{const m=new T.Mesh(po_wG(),gm('po_wM',()=>Std({map:po_wT(),side:T.DoubleSide,roughness:.25})));m.rotation.y=o.a;m.scale.x=r-l;m.mid=(l+r)/2;return m}),sp=o.sp||6;let s=o.s0||0;const wt=o.wait||0;sfx.splash();nz(o.dist/sp,300,900,.8,{att:.5});
 addHz({life:wt+o.dist/sp,ms,nofx:1,upd(dt,q){if(q.t>wt)s+=sp*dt;const e=Math.min(1,q.t*6,(q.life-q.t)*5+.05);for(const m of ms){m.position.set(o.x+sx*s+sz*m.mid,0,o.z+sz*s-sx*m.mid);m.scale.y=Math.max(.05,e)}for(let i=rate(dt,60);i--;){const[l,r]=o.segs[R()*o.segs.length|0],u=rnd(l,r);piece('gem',o.x+sx*s+sz*u,rnd(.8,1.4),o.z+sz*s-sx*u,sx*rnd(3,7),rnd(1,3.6),sz*rnd(3,7),rnd(.1,.24),rc('water'),.5,11,1)}
  const dx=P.x-o.x,dz=P.z-o.z,al=dx*sx+dz*sz,la=dx*sz-dz*sx,on=o.segs.some(([l,r])=>la>l&&la<r),ti=Math.max(0,wt-q.t)+(al-s-.4)/sp;if(ti>.5)q.c=0;if(!q.c&&on&&ti>0&&ti<.42){q.c=1;cue(ti,1);redSign(ti)}if(!q.h&&q.t>wt&&on&&al-s<.45&&al-s>-.5){q.h=1;hurtP(o.x+sx*(s-.6)+sz*la,o.z+sz*(s-.6)-sx*la,o.dmg,o.push||9)}}})}
const po_moonT=()=>gm('po_mT',()=>tex(512,256,(x,w,h)=>{x.fillStyle='#fff3c4';x.fillRect(0,0,w,h);for(let i=0;i<46;i++){const a=R()*w,b=rnd(.12,.88)*h,r=rnd(5,26);x.fillStyle='rgba(196,164,96,.45)';x.beginPath();x.arc(a,b,r,0,7);x.fill();x.fillStyle='rgba(255,250,226,.7)';x.beginPath();x.arc(a+r*.2,b+r*.2,r*.72,0,7);x.fill()}}));
const po_boatG=()=>gm('po_bG',()=>{const m=new Mix();m.add(new T.SphereGeometry(1,20,10,0,PI*2,PI/2,PI/2),'#7a4a26',[0,.55,0],0,[.42,.5,1.15]).add(rbox(.7,.07,1.9,.02),'#a86f3c',[0,.55,0]).add(cyl(.03,.035,1.7,8),'#5a3418',[0,1.35,.1]);const q=new T.PlaneGeometry(1.15,1.2,8,4),p=q.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.3*Math.cos(p.getX(i)*2.6));m.add(q,'#fff4dc',[0,1.5,.05]).add(rbox(1.2,.05,.05,.01),'#c23b2e',[0,2.1,.1]).add(rbox(1.2,.05,.05,.01),'#c23b2e',[0,.9,.1]);return m.geo()});
// 白髮：很多股波浪狀的髮絲合成一條長帶
const po_hairG=()=>gm('po_hG',()=>{const p=[],c=[],ix=[];for(let s=0;s<13;s++){const o=(s-6)*.075,ph=s*1.3,k=s%4==0?.08:s%3?1:.78,n=36,b=p.length/3;for(let i=0;i<=n;i++){const u=i/n,z=.4+u*9.2,x=o*(1-.55*u)+Math.sin(z*1.5+ph*.22)*.13,y=.16+.12*Math.sin(z*2.1+ph)+(1-u)*(1-u)*.75,w=.08*(1-u*.55);p.push(x-w,y,z,x+w,y+.02,z);c.push(k,k,k*1.03,k,k,k*1.03);if(i<n){const j=b+i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2)}}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);return g});
const po_hold=t=>{if(B.st=='cast'){B.len+=t;B.t+=t}};
const PO_A=[
 // 黃河之水天上來：從天花板灌下來，再變成大浪
 (d,h)=>{const a=face_(),c=[-2.4,0,2.4].map(u=>inRoom(TS.x+Math.cos(a)*u+Math.sin(a)*.8,TS.z-Math.sin(a)*u+Math.cos(a)*.8));for(const[x,z]of c)po_as('wave',()=>pillar(x,z,'river',.8,HH,.7));po_hold(.7);later(.35,()=>po_as('wave',()=>SP.wave.fire(d,h)))},
 // 床前明月光：棋盤月光輪流亮起再爆
 (d,h)=>{const s=1.7,cx=P.x,cz=P.z,n=h<=.5?4:3,o=new T.Object3D();po_hold(n*1.05);for(let k=0;k<n;k++)later(.01+k*1.05,()=>{const L=[];for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const x=cx+i*s,z=cz+j*s;if(((i+j)&1)==(k&1)&&!inWall(x,z)&&(cx>RX||Math.abs(x)<RX))L.push([x,z,i,j])}
   const mk=(g,m,f)=>{const q=new T.InstancedMesh(g,m,L.length);q.own=1;q.frustumCulled=false;L.forEach((c,i)=>{f(c);o.updateMatrix();q.setMatrixAt(i,o.matrix)});return q},tm=(t,c,a)=>new T.MeshBasicMaterial({map:t,color:c,transparent:true,opacity:a,depthWrite:false,toneMapped:false,side:T.DoubleSide}),
   lie=y=>c=>{o.rotation.set(-PI/2,0,0);o.scale.set(s*.95,s*.95,1);o.position.set(c[0],y+gy(c[0],c[1]),c[1])},m=mk(planeG,tm(boxT,'#4f8dff',.9),lie(.05)),w=mk(planeG,tm(solidT,'#f4f8ff',.1),lie(.06));m.renderOrder=3;w.renderOrder=4;chime_(k);
   const on=()=>L.find(c=>Math.abs(P.x-c[0])<s/2&&Math.abs(P.z-c[1])<s/2);addHz({life:1.05,ms:[m,w],nofx:1,upd(dt,q){const u=q.t/1.05,t=on();q.zone=t?{x:t[0],z:t[1]-s/2,a:0,w:s,l:s}:null;w.material.opacity=1.3*u*u;m.material.opacity=.75+.25*Math.sin(q.t*(10+u*26))},end(){const b=mk(gm('po_beam',()=>new T.CylinderGeometry(.72,.72,1,4,1,true,PI/4)),tm(pilT('water'),'#ffffff',.9),c=>{o.rotation.set(0,0,0);o.scale.set(s*.92,1.9,s*.92);o.position.set(c[0],.95,c[1])});addHz({life:.4,ms:[b],nofx:1,upd(dt,q){b.material.opacity=.6*(1-q.t/.4)}});for(const c of L)for(let i=0;i<2;i++)piece('gem',c[0]+rnd(-.7,.7),.1,c[1]+rnd(-.7,.7),0,rnd(4,8),0,rnd(.12,.24),rc('water'),.6,8,1);
    const c=on();if(c)hurtP(c[0]-Math.sin(yaw)*.3,c[1]-Math.cos(yaw)*.3,15,3);else evade();shake=Math.max(shake,.2);nz(.3,3200,900,.9)}})})},
 // 舉頭望明月：巨大的月亮掉下來
 (d,h)=>{const m=new T.Mesh(sphG,new T.MeshBasicMaterial({map:po_moonT(),toneMapped:false,transparent:true})),gl=new T.Sprite(fxMat(puffT,'#ffe9a0')),x=P.x,z=P.z,t=1.9;gl.own=m.own=1;gl.scale.setScalar(6.5);m.scale.setScalar(1.75);po_hold(1.1);tone(700,90,t,.35,'triangle');addHz({life:t+.55,ms:[gl,m],nofx:1,upd(dt,q){const u=Math.min(1,q.t/t),y=1.55+3.9*(1-u*u*u)-.25*Math.min(1,Math.max(0,q.t-t)*5);m.position.set(x,y,z);gl.position.set(x,y,z);m.rotation.y+=dt*.7;if(q.t>t){const k=1-(q.t-t)/.55;m.scale.setScalar(1.75*Math.sqrt(Math.max(.01,k)));gl.material.opacity=.3*k;m.material.opacity=.5*k;m.material.depthWrite=false}else gl.material.opacity=.42}});
  disc({x,z,r:3.5,t,dmg:26,push:12,fly:1,fn:(x,z)=>{boomFx(x,z,1.9,'#ffe27a');for(const s of[5,8,11])ring2(x,z,'yellow',s,.3+s*.05);boomP(x,.8,z,'yellow',{n:34,v:8,up:7,s:.3,sh:'rock'});shake=.8;sfx.boom();sfx.slam()}});if(h<=.5)later(t+.25,()=>{for(let i=0;i<5;i++){const a=i*1.257+R(),[X,Z]=inRoom(i?P.x+Math.sin(a)*2.6:P.x,i?P.z+Math.cos(a)*2.6:P.z);disc({x:X,z:Z,r:1.1,t:1,dmg:14,push:5,fn:(x,z)=>boomFx(x,z,.8,'#ffe27a')})}})},
 // 抽刀斷水水更流：一刀直劈，水往兩側再打一波
 (d,h)=>{const go_=()=>{const a=face_(),X=TS.x,Z=TS.z,l=Math.max(4,ray(X,Z,Math.sin(a),Math.cos(a),10));strip({x:X,z:Z,a,w:1.3,l,t:.85,dmg:18,push:9,fn:()=>{for(let i=1;i<l;i+=1.5)moon(X+Math.sin(a)*i,1,Z+Math.cos(a)*i,a,PI/2,1.5,i%2<1?'ink':'water',.34);po_flash(X,Z,a,1.3,l,'#dff4ff');shake=.4;sfx.swing('W',0);sfx.land();toast('水往兩邊衝過來了！',1);
   later(.3,()=>{for(const s of[-1,1])po_wall({x:X+Math.sin(a)*l/2,z:Z+Math.cos(a)*l/2,a:a+s*PI/2,segs:[[-l/2,l/2]],s0:.1,wait:.5,dist:4.6,sp:5.2,dmg:14})})}})};go_();po_hold(1);if(h<=.5){later(1.9,go_);po_hold(1.6)}},
 // 兩岸猿聲啼不住：左右聲波交替夾擊
 (d,h)=>{const n=h<=.5?6:4;po_hold(n*.72);for(let i=0;i<n;i++)later(.01+i*.74,()=>{const s=i%2?1:-1,b=face_()+s*PI/2,k=Math.max(1.6,ray(P.x,P.z,-Math.sin(b),-Math.cos(b),4.8)),X=P.x-Math.sin(b)*k,Z=P.z-Math.cos(b)*k,l=k+Math.max(1,ray(P.x,P.z,Math.sin(b),Math.cos(b),4.5)),ic=new T.Sprite(new T.SpriteMaterial({map:badgeT('猿','purple'),transparent:true,depthTest:false,toneMapped:false}));ic.own=1;ic.renderOrder=11;ic.position.set(X,1.6+gy(X,Z),Z);
   addHz({life:1.15,ms:[ic],nofx:1,upd(dt,q){ic.scale.setScalar(.9*(1+.12*Math.sin(q.t*30))*Math.min(1,(1.15-q.t)*6))}});tone(s>0?520:640,s>0?980:1180,.3,.25,'sawtooth',0,s*.7);tone(s>0?980:1180,460,.3,.2,'sawtooth',.3,s*.7);
   strip({x:X,z:Z,a:b,w:1.8,l,t:.9,dmg:14,push:6,fn:()=>{for(let j=0;j<5;j++)moon(X+Math.sin(b)*(.2+j*l*.16),1.1,Z+Math.cos(b)*(.2+j*l*.16),b,0,1.25,'purple',.4,0,[Math.sin(b)*9,0,Math.cos(b)*9]);for(let j=1;j<4;j++)octo(X+Math.sin(b)*j*l*.24,1.1,Z+Math.cos(b)*j*l*.24,'purple',2,.35,1);nz(.3,900,2600,1);shake=Math.max(shake,.18)}})})},
 // 輕舟已過萬重山：小船從數條航道高速衝過
 (d,h)=>{const vol=()=>{const a=face_()+(R()<.5?0:R()<.5?PI/2:-PI/2),sx=Math.sin(a),sz=Math.cos(a),n=h<=.5?2:1;for(let i=-n;i<=n;i++){const X0=P.x+sz*i*2.5,Z0=P.z-sx*i*2.5;if(inWall(X0,Z0)||(P.x<RX&&(Math.abs(X0)>RX-.5||Z0<ZF+.5||Z0>ZB-.5)))continue;const k=ray(X0,Z0,-sx,-sz,7),X=X0-sx*k,Z=Z0-sz*k,l=k+ray(X0,Z0,sx,sz,8),t=1+Math.abs(i)*.18;strip({x:X,z:Z,a,w:1.4,l,t:t+k/16+.05});
    later(t,()=>{const m=new T.Mesh(po_boatG(),gm('po_bM',()=>Std({vertexColors:true,side:T.DoubleSide})));m.castShadow=true;m.rotation.y=a;m.position.set(X,0,Z);let s=0;sfx.splash();nz(l/16,500,2400,.8,{att:.1});addHz({life:l/16,ms:[m],nofx:1,upd(dt,q){s+=16*dt;const x=X+sx*s,z=Z+sz*s;m.position.set(x,gy(x,z)+.08*Math.sin(q.t*20),z);m.rotation.x=-.12;for(let j=rate(dt,90);j--;){const g=R()<.5?-1:1;piece('gem',x+sz*g*.4,.2,z-sx*g*.4,sz*g*rnd(1.5,4)-sx*2,rnd(1.5,4),-sx*g*rnd(1.5,4)-sz*2,rnd(.12,.26),rc('water'),.5,9,1)}
      const dx=P.x-x,dz=P.z-z,al=dx*sx+dz*sz,la=Math.abs(dx*sz-dz*sx);if(!q.c&&la<.7&&al>.9&&(al-.9)/16<.42){q.c=1;cue((al-.9)/16,1);redSign((al-.9)/16)}if(!q.h&&la<.7&&al<.9&&al>-1-16*dt){q.h=1;hurtP(x-sx*1.5,z-sz*1.5,17,11,{fly:1})}},end(){puffs(X+sx*l,.6,Z+sz*l,6,.9,'#dff4ff')}})})}};vol();po_hold(1.4);later(1.35,vol)},
 // 長風破浪會有時：強風推人，浪之間有缺口
 (d,h)=>{const n=h<=.5?3:2;po_hold(n*1.7);nz(n*1.8+.6,300,900,1.2,{att:.8});addHz({life:n*1.8+.6,nofx:1,upd(dt,q){const D_=dst(),ux=(P.x-TS.x)/D_,uz=(P.z-TS.z)/D_,k=1.5*Math.min(1,q.t*2,(q.life-q.t)*2);if(!fly&&!lev&&!dash&&!(MP&&MP.down))move(P,ux*k*dt,uz*k*dt);for(let i=rate(dt,46);i--;){const x=P.x+rnd(-4,4)-ux*3,z=P.z+rnd(-4,4)-uz*3;piece('gem',x,rnd(.3,2.6),z,ux*rnd(9,14),0,uz*rnd(9,14),rnd(.08,.2),i%2?'#ffffff':'#bfe9ff',.5,0,1)}}});toast('強風！找浪的缺口鑽過去',1.5);
  let g=(R()<.5?-1:1)*1.9;for(let i=0;i<n;i++)later(.01+i*1.8,()=>{const a=face_(),X=TS.x,Z=TS.z,l=Math.min(12,dst()+4),c=g,sx=Math.sin(a),sz=Math.cos(a),Q=[[-5.5,c-1.15],[c+1.15,5.5]];g=-g;for(const[p,q]of Q){const m=(p+q)/2;strip({x:X+sz*m,z:Z-sx*m,a,w:q-p,l,t:.9+dst()/8})}const ok=flat(boxT,'#3fd86a',2.2,l,X+sz*c+sx*l/2,Z-sx*c+sz*l/2,a,.8);addHz({life:1.7,ms:[ok],nofx:1,upd(dt,q){ok.material.opacity=.55+.25*Math.sin(q.t*12)}});later(.9,()=>po_wall({x:X,z:Z,a,segs:Q,s0:.4,dist:l,sp:8,dmg:15,push:10}))})},
 // 十步殺一人：瞬移到背後一擊
 (d,h)=>{const n=h<=.5?3:2;po_hold(n*1.15);for(let i=0;i<n;i++)later(.01+i*1.15,()=>{puffs(TS.x,1,TS.z,10,1,'#2a2a38');boomP(TS.x,1.2,TS.z,'ink',{n:16,v:4,s:.2});for(const o of[PI,PI-.7,PI+.7,PI/2,-PI/2,0]){const a=yaw+PI+o;if(ray(P.x,P.z,Math.sin(a),Math.cos(a),2.4)>=2.3){TS.x=P.x+Math.sin(a)*2;TS.z=P.z+Math.cos(a)*2;break}}
   B.ang=face_();tlx=TS.x;tlz=TS.z;puffs(TS.x,1,TS.z,8,1,'#2a2a38');nz(.2,3000,600,.8);tone(900,200,.15,.3);const x=P.x,z=P.z,a=B.ang,e=[P.x+Math.sin(a)*1.9,P.z+Math.cos(a)*1.9];pop('背後！','#ff3b30',[x,2.35+gy(x,z),z],.5,[0,.2,0],.6);later(.3,()=>meOut(()=>{if(!MP||Math.hypot(P.x-x,P.z-z)<3){redSign(.4);cue(.38,1)}}));
   disc({x,z,r:1.7,t:.7,dmg:22,push:11,fly:1,fn:(x,z)=>{if(B.st=='cast'&&!inWall(...e))B.path=[e];for(const r of[.5,-.5])moon(x,1.1,z,a,r,1.9,'red',.36);moon(x,1.1,z,a,PI/2,1.7,'ink',.36);sfx.swing('W',0);sfx.slam();shake=Math.max(shake,.35)}})})},
 // 白髮三千丈：長髮以老師為中心橫掃，掃過來時側閃穿過去
 (d,h)=>{const n=h<=.5?4:3,w=(R()<.5?-1:1)*(h<=.5?1.05:.85),W0=1.1,T1=h<=.5?4.2:3.6,g=new T.Group(),a0=face_()-Math.sign(w)*.75,m0=gm('po_hM',()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));po_hold(W0+T1-.7);for(let i=0;i<n;i++){const m=new T.Mesh(po_hairG(),m0);m.rotation.y=i*PI*2/n;g.add(m);strip({x:TS.x,z:TS.z,a:a0+i*PI*2/n,w:1,l:9.4,t:W0})}toast('白髮掃過來時，迎面側閃穿過去！',1.6);let th=a0;
  addHz({life:W0+T1,ms:[g],nofx:1,upd(dt,q){const on=q.t>W0,k=on?Math.min(1,(q.life-q.t)*3):q.t/W0;g.position.set(TS.x,gy(TS.x,TS.z),TS.z);g.scale.set(1,1,Math.max(.03,k*k*(3-2*k)));if(on)th+=w*dt*Math.min(1,(q.t-W0)*3);g.rotation.y=th;if(!on)return;if((q.s=(q.s||0)-dt)<0){q.s=.4;nz(.4,700,1800,.4,{att:.15})}
   for(let i=rate(dt,30);i--;){const a=th+(R()*n|0)*PI*2/n,r=rnd(1,9);piece('gem',TS.x+Math.sin(a)*r,.3,TS.z+Math.cos(a)*r,0,rnd(.5,2),0,rnd(.06,.15),i%3?'#ffffff':'#26307a',.45,3)}
   const D_=dst(),ph=face_(),hw=Math.min(.6,.42/D_);if(D_>9.6*k)return;let mt=9;for(let i=0;i<n;i++){let u=((ph-th-i*PI*2/n)*Math.sign(w))%(PI*2);if(u<0)u+=PI*2;const v=u>PI?u-PI*2:u,ti=(v-hw)/Math.abs(w);if(ti>-.2)mt=Math.min(mt,ti);if(ti>0&&ti<.4&&!q.c){q.c=1;cue(ti,1);redSign(ti)}if(Math.abs(v)<hw&&!(q.h>clock)){q.h=clock+.9;hurtP(P.x-Math.sin(ph+Math.sign(w)*PI/2),P.z-Math.cos(ph+Math.sign(w)*PI/2),14,6)}}if(mt>.45)q.c=0}})},
 // 煙花三月下揚州：煙火開成一朵一朵的花
 (d,h)=>{const n=h<=.5?3:2,C=['#ff6ab4','#ffd21f','#7fe0ff','#ff8a4a','#c99aff'];po_hold(n*1.35);const one=(x,z,r,c,t)=>disc({x,z,r,t,dmg:15,push:5,fn:(x,z)=>{for(let i=0;i<14;i++){const a=i*PI/7,y=rnd(.8,1.6);piece('gem',x,y,z,Math.sin(a)*rnd(3,5),rnd(0,4),Math.cos(a)*rnd(3,5),rnd(.13,.26),i%4?c:'#ffffff',.6,5,1)}for(let i=0;i<4;i++)piece('shard',x+rnd(-1,1),rnd(1.4,3),z+rnd(-1,1),rnd(-.8,.8),0,rnd(-.8,.8),rnd(.08,.14),i%2?'#ffc4dc':'#ff9cc4',2.2,.6);spark([x,1.2,z],c,1.6,.22);octo(x,1.2,z,'pink',r*2,.3,1);wave(x,z,c,r*3,.4);tone(180,50,.25,.35);nz(.2,2600,500,.6)}});
  for(let k=0;k<n;k++)later(.01+k*1.5,()=>{const x=P.x,z=P.z,a=R()*7;one(x,z,1.35,C[k%5],1);for(let i=0;i<6;i++){const[X,Z]=[x+Math.sin(a+i*PI/3)*2.75,z+Math.cos(a+i*PI/3)*2.75];if(!inWall(X,Z)&&(x>RX||Math.abs(X)<RX&&Z>ZF&&Z<ZB))later(.4+i*.05,()=>one(X,Z,1.15,C[(i+k+1)%5],.95))}tone(400,1500,.5,.12,'triangle')})}];
const chime_=k=>{tone(1046+k*130,1040+k*130,.5,.2,'triangle');tone(1568,1560,.6,.1,'sine',.06)};
// 立體墨字：同一張字疊成有厚度的一塊
const po_inkT=c=>gm('po_i'+c,()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.font='214px '+PO_F;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=20;x.strokeStyle='#fff6e0';x.strokeText(c,128,134);x.fillStyle='#0b0d14';x.fillText(c,128,134)}));
const po_inkG=()=>gm('po_iG',()=>{const m=new Mix(),n=9;for(let i=0;i<n;i++)m.add(new T.PlaneGeometry(1,1),i==0||i==n-1?'#ffffff':'#8a7f6e',[0,.5,(i/(n-1)-.5)*.2]);return m.geo()});
const po_blotT=()=>gm('po_bl',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.fillStyle='#0b0d16';x.beginPath();for(let i=0;i<60;i++){const a=i/60*PI*2,r=78+16*Math.sin(i*2.7)+12*Math.sin(i*5.1);x.lineTo(128+Math.cos(a)*r,128+Math.sin(a)*r)}x.fill();for(let i=0;i<34;i++){const a=R()*7,r=rnd(78,120);x.beginPath();x.arc(128+Math.cos(a)*r,128+Math.sin(a)*r,rnd(2,9),0,7);x.fill()}}));
function po_char(c,x,z,r,t,o){const s=r*(o.fly?.95:1.15),m=new T.Mesh(po_inkG(),new T.MeshBasicMaterial({map:po_inkT(c),vertexColors:true,alphaTest:.5,side:T.DoubleSide,toneMapped:false,transparent:true}));m.own=1;m.castShadow=true;const ry=yaw,y0=gy(x,z);
 disc({x,z,r,t,dmg:o.dmg,push:o.push,fly:o.fly,fn:(x,z)=>{const f=flat(po_blotT(),'#ffffff',r*2,r*2,x,z,R()*7,.85);f.renderOrder=2;addHz({life:2.4,ms:[f],nofx:1,upd(dt,q){f.material.opacity=Math.min(.85,(2.4-q.t)*.9)}});puffs(x,.3,z,o.fly?14:5,o.fly?1.5:.8,'#3a3c4c');shake=Math.max(shake,o.fly?.8:.22);sfx.slam();if(o.fly){sfx.boom();boomFx(x,z,1.5,'#ffd21f')}}});
 addHz({life:t+.55,ms:[m],nofx:1,upd(dt,q){const u=q.t/t,v=q.t-t;if(v<0){const k=clamp((u-.45)/.55,0,1);m.visible=u>.45;m.position.set(x,y0+(HH-s*.35)*(1-k*k*k),z);m.scale.setScalar(s*(.6+.4*k));m.rotation.set(-.15,ry,(1-k)*.35)}else{const b=Math.max(0,1-v*7);m.position.set(x,y0,z);m.rotation.set(-.12,ry,0);m.scale.set(s*(1+.3*b),s*(1-.35*b),s);m.material.opacity=clamp((.55-v)*4,0,1)}}})}
Object.assign(SP,{
 pyth:{dur:2,at:.55,cine:'畢氏定理',p:{c:pc('R-2.6,0,.8 L-.8,0,-.6 W2.4,0,-.3 B-.1,.5,0'),s:pc('R-1.8,0,-.6 L-1,0,-.6 W2.8,0,.3 B.1,-.4,0 y-.05'),hold:1,f:pc('')},fire(d,h){const c=h<=.5?4.5:4.2,a=c*.6,b=c*.8,E=[[0,a/2,-1,0,a,'a²','#4ad8ff',16],[b/2,0,0,-1,b,'b²','#ffd21f',16],[b/2,a/2,.6,.8,c,'c²','#ff6ab4',22]],rm=P.x<RX?[-RX+.2,RX-.2,ZF+.2,ZB-.2]:[C0,C1,E0,E1];let W=null,th=0,bs=1e9;
  // 玩家站在其中一個正方形裡（離三角形約 1 公尺）；試多個角度挑最不會跑出教室的
  for(let n=0;n<90;n++){const t=R()*PI*2,q=E[n%3],e=rnd(.8,1.1),u=rnd(-.3,.3),lx=q[0]+q[2]*e-q[3]*u,lz=q[1]+q[3]*e+q[2]*u,co=Math.cos(t),si=Math.sin(t),F=(x,z)=>[P.x+(x-lx)*co+(z-lz)*si,P.z-(x-lx)*si+(z-lz)*co],ov=(x,z)=>{const p=F(x,z);return Math.max(0,rm[0]-p[0],p[0]-rm[1])+Math.max(0,rm[2]-p[1],p[1]-rm[3])};let k=R()*.5+4*(ov(0,0)+ov(b,0)+ov(0,a));for(const g of E)for(const s of[-.5,.5])k+=ov(g[0]+g[2]*g[4]-g[3]*g[4]*s,g[1]+g[3]*g[4]+g[2]*g[4]*s);if(k<bs){bs=k;W=F;th=t}}
  const T0=1.4,dT=h<=.5?.38:.45,g=new T.Group(),tm=(q,co,o,y)=>{const m=new T.Mesh(q,fMat(co,o));m.own=1;m.position.y=y;m.renderOrder=4;g.add(m);return m},t0=tm(gm('po_tri',()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,.6,.8,0,0],3));return g}),'#3fe07a',.75,.05);
  const br=new T.Mesh(gm('po_tb',()=>{const m=new Mix(),B_=(x,z,l,r)=>m.add(new T.BoxGeometry(l,.022,.022),'#ffffff',[x,.02,z],[0,r,0]);B_(.4,0,.82,0);B_(0,.3,.62,PI/2);B_(.4,.3,1.02,Math.asin(.6));B_(.045,.09,.09,0);B_(.09,.045,.09,PI/2);return m.geo()}),pMat);g.add(br);g.scale.setScalar(c);const o=W(0,0);g.position.set(o[0],.02+gy(o[0],o[1]),o[1]);g.rotation.y=th;t0.position.y=.012;
  const ic=W(b/3,a/3),lb=flat(po_tx('安全','#eaffea'),'#ffffff',1.15,.8,ic[0],ic[1],yaw,1);lb.renderOrder=5;addHz({life:T0+dT*2+.35,ms:[g,lb],nofx:1,upd(dt,q){t0.material.opacity=.6+.25*Math.sin(q.t*9);const k=Math.min(1,(q.life-q.t)*5);lb.material.opacity=k;t0.material.opacity*=k}});
  toast('三角形裡面是安全的！',1.4);
  E.forEach((q,i)=>{const p=W(q[0],q[1]),e=W(q[0]+q[2],q[1]+q[3]),an=Math.atan2(e[0]-p[0],e[1]-p[1]),L=q[4],mx=p[0]+Math.sin(an)*L/2,mz=p[1]+Math.cos(an)*L/2,t=T0+i*dT,Z={x:p[0],z:p[1],a:an,w:L,l:L},n=flat(po_tx(q[5],q[6]),'#ffffff',L*.42,L*.42*170/242,mx,mz,yaw,1);n.renderOrder=5;addHz({life:t,ms:[n],nofx:1,upd(){}});
   strip({x:p[0],z:p[1],a:an,w:L,l:L,t,fn:()=>{if(inZ(Z))hurtP(mx-Math.sin(yaw)*.01,mz-Math.cos(yaw)*.01,q[7],8,{fly:i==2});else evade();const m=new T.Mesh(boxG,fMat(q[6],.5));m.own=1;m.rotation.y=an;addHz({life:.45,ms:[m],nofx:1,upd(dt,w){const u=w.t/.45,H=1.5*Math.sin(Math.min(1,u*2.2)*PI/2);m.scale.set(L*.98,H,L*.98);m.position.set(mx,H/2,mz);m.material.opacity=.5*(1-u)}});po_flash(p[0],p[1],an,L,L,'#ffffff');for(let j=0;j<18;j++){const u=rnd(-.5,.5)*L,s=R()*L;piece(j%2?'tri':'gem',p[0]+Math.sin(an)*s+Math.cos(an)*u,.2,p[1]+Math.cos(an)*s-Math.sin(an)*u,rnd(-1,1),rnd(4,8),rnd(-1,1),rnd(.16,.32),q[6],.7,10)}shake=Math.max(shake,.3+i*.08);sfx.boom();tone(330+i*110,660+i*110,.25,.2,'square')}})})}},
 root:{dur:1.75,at:.7,cine:'次方根',p:{c:pc('R-3,0,.2 L-2.8,0,.3 W.9,0,0 B-.35,0,0 y.04 G.3,-.3'),s:pc('R-.8,0,-.1 L-.8,0,.1 W2.6,0,0 B.55,0,0 y-.14 G-.7,.5'),hold:1,f:pc('')},pre(d,h){const S=5.4,go_=()=>{const a=face_(),X=TS.x,Z=TS.z,l=clamp(dst()+2.3,5.8,10.5),i=l-S;strip({x:X,z:Z,a,w:.5,l,t:.69,dmg:7,push:2,fn:()=>{for(let j=1;j<l;j+=1.6)moon(X+Math.sin(a)*j,1,Z+Math.cos(a)*j,a,PI/2,1.2,'yellow',.28);po_flash(X,Z,a,.5,l,'#ffffff');sfx.swing('W',0);sfx.chalk(0);const x=X+Math.sin(a)*i,z=Z+Math.cos(a)*i,s1=po_sp('√x','#ffffff',.8),s2=po_sp('x²','#ffd21f',.8),cx=x+Math.sin(a)*S/2,cz=z+Math.cos(a)*S/2;po_plane({x,z,a,w0:.5,w1:S,l:S,t:.95,dmg:20,push:10,fly:1});
   addHz({life:.95,ms:[s1,s2],nofx:1,upd(dt,q){const u=q.t/.95,A=u<.45;s1.visible=A;s2.visible=!A;for(const m of[s1,s2]){m.position.set(cx,1.9+gy(cx,cz)+u*.3,cz);const k=.8+u*.6;m.scale.set(k*m.material.map.image.width/170,k,1)}}})}})};go_();if(h<=.5){later(1.25,go_)}},
  fire(d,h){if(h<=.5)po_hold(1);if(po_root>0){po_root=10;return}po_root=10;const s=po_sp('√x→x²','#ffd21f',.5),r=flat(ringT,'#ffd21f',2,2,TS.x,TS.z,0,.9);toast('線變面：普攻也會展開！',1.5);addHz({life:1e3,ms:[s,r],nofx:1,upd(dt){if((po_root-=dt)<=0||B.st=='dead'){po_root=0;return false}const y=gy(TS.x,TS.z),k=po_root<2?.55+.45*Math.sin(clock*18):1;s.position.set(TS.x,2.62+y+.05*Math.sin(clock*4),TS.z);s.material.opacity=k;r.position.set(TS.x,.05+y,TS.z);const q=1.9+.25*Math.sin(clock*6);r.scale.set(q,q,1);r.material.opacity=.85*k;for(let i=rate(dt,9);i--;)piece('tri',TS.x+rnd(-.5,.5),rnd(.3,2),TS.z+rnd(-.5,.5),0,rnd(.6,1.6),0,rnd(.08,.15),rc('yellow'),.5,0)}})}},
 curve:{dur:3.2,at:.5,y:1,cine:'線方程式',p:{c:pc('R-1.4,0,1.4 L-1.4,0,-1.4 W2.6,0,-.6 B-.15,0,0 y.03'),s:pc('R-1.5,0,-.6 L-1.5,0,.6 W2.8,0,.5 B.25,0,0 y-.06'),hold:1,f:pc('')},fire(d,h){const o=R()*3|0;for(let i=0;i<3;i++){const k=(o+i)%3;later(.01+i*1.05,()=>po_curve(k));if(h<=.5)later(.01+i*1.05+.36,()=>po_curve((k+1)%3))}}},
 poem:{dur:2.1,at:.85,cine:'詩興大發',p:{c:pc('R-2.9,0,.3 L-1.5,0,-1 W1.4,0,0 B-.25,.4,0 y.03'),s:pc('R-1.2,0,-.5 L-1.4,0,.4 W2.6,0,.3 B.25,-.4,0 y-.08'),hold:1,f:pc('')},pre(){if(!po_bag.length){po_bag=PO_V.map((_,i)=>i).sort(()=>R()-.5);if(po_bag[9]==po_last)po_bag.unshift(po_bag.pop())}po_last=MP?(PO_V.length+MP.po+7*(B.ks|0))%PO_V.length:B.po_n>=0?B.po_n:po_bag.pop();po_verse(PO_V[po_last]);say('poem'+po_last)},fire(d,h){PO_A[Math.max(0,po_last)](d,h)}},
 seven:{dur:6,at:.55,cine:'七步成詩',p:{c:pc('R-1.7,0,1.2 W2.1,0,-.4 L-1,0,.2 B0,.8,0'),s:pc('R-1.4,0,-.9 W2.7,0,.4 L-.8,0,-.3 B.15,-.6,0'),hold:1,f:pc('')},fire(d,h){const G=[0,.75,.7,.65,.6,.55],q=h<=.5?.86:1;let t=.01;const step=()=>{const a=face_()+PI/2*(B.side||1),o={x:TS.x,z:TS.z};addHz({life:.3,nofx:1,upd(dt){if(B.st!='cast'||mpG())return false;move(TS,Math.sin(a)*2.6*dt,Math.cos(a)*2.6*dt)}});sfx.step()};
  for(let i=0;i<6;i++){t+=G[i]*q;later(t,()=>{step();const k=h<=.5&&i%2?.35:0,[x,z]=inRoom(P.x+pvx*k,P.z+pvz*k);po_char(PO_7[i],x,z,1.5,.85,{dmg:12,push:4})})}
  later(t+1.15,()=>{step();toast('第七步！快跑開',1.3);sfx.charge();po_char(PO_7[6],P.x,P.z,3.4,1.35,{dmg:26,push:13,fly:1})})}}
});

/* ---------- E：班導「全班給我站起來」「你是在挑釁我嗎」「我都快忙不過來了」 ---------- */
// bo_s=桌椅復原進行中  bo_pin=被釘住剩餘秒數（不能格擋）  B.bo_h=回血中  B.bo_r=怒氣（傷害 +50%、擊退兩倍）  B.bo_b=六隻手  B.bo_n=三招這一輪還在進行
var bo_s=null,bo_pin=0,bo_px=0,bo_pz=0,bo_dash=0,bo_arm=null,bo_dk=0;
const BO_UP=.8,BO_W=1.1,BO_FALL=.2,BO_PIN=2.5,BO_G1=.7,BO_G3=1.6,bo_qi=new CN.Quaternion(),bo_q1=new CN.Quaternion(),
 // 六隻手的候選清單：BO_X 互斥、BO_ONCE 整場一次、BO_BUSY[名稱]() 回傳「這招還沒結束」、BO_TRI[名稱](相位) 這個階段專用的縮減版（沒有就用 SP[名稱].fire）
 // 沒登記 BO_BUSY 也行：施放期間產生的 hz／pjs 都帶著 sk=招式名，會自動算進「還沒結束」
 BO_POOL=['fly','rain','standup','blink','desks','clean','hush'],BO_X=[['standup','desks']],BO_ONCE=['hush'],BO_BUSY={standup:()=>!!bo_s||bo_pin>0},BO_PH={standup:0,rain:.55,fly:1.1},
 BO_BACK=PI*2/3,BO_BS=1.5,BO_TURN=.95,BO_TURNF=2.4,BO_LOCK=6, // 六隻手：背後打不到的扇形、背後偷襲倍率、近／遠轉身速度（弧度／秒）、三招版桌椅鎖定秒數
 BO_M=['> w w l r X','> l r l r X','> S r l X','> w l w r J','> J l r X'];
function bo_start(gap){if(bo_s)bo_release();const L=[];for(const p of props){const b=p.b,pod=b.mass>20;
  if(pod&&Math.hypot(b.position.x-p.home[0],b.position.y-p.home[1],b.position.z-p.home[2])<.06&&Math.abs(b.quaternion.w)>.998)continue; // 講桌沒被撞歪就不動
  const r=pod?0:Math.max(0,ROW.findIndex(z=>p.home[2]>z-.4&&p.home[2]<z+1.2)),q=new CN.Quaternion();q.setFromEuler(rnd(-.3,.3),rnd(-.35,.35),rnd(-.3,.3));
  L.push({p,r,pod,x:b.position.x,y:b.position.y,z:b.position.z,q0:b.quaternion.clone(),q,d:rnd(0,.18),w:R()*6,dn:0});
  b.type=CN.Body.STATIC;b.velocity.setZero();b.angularVelocity.setZero();p.by=0}
 bo_s={t:0,L,w:0,n:0,g:gap};sfx.reveal();sfx.whoosh();shake=Math.max(shake,.25);toast('桌子要砸回原位了！站到走道上',1.8);
 for(const k of kids)if(!(k.down>0)&&R()<.7)pop('起立！','#ffffff',[k.x,1.95,k.z],.2,[0,.35,0],.9)}
function bo_release(){if(!bo_s)return;for(const o of bo_s.L){o.p.b.type=CN.Body.DYNAMIC;resetProp(o.p);o.p.moved=0}bo_s=null;for(const k of kids)if(k.bo){k.bo=0;k.wait=rnd(.1,.7);if(k.st=='stand')k.st='run'}}
function bo_reset(){bo_release();bo_dk=0;bo_pin=bo_dash=0;B.bo_r=B.bo_b=B.bo_n=0;B.bo_h=null;B.bo_set=[];bo_armsOff()}
// 還沒觸發的門檻招式：半血後挑釁、剩三成血長出六隻手，整場各一次；挑釁優先
function bo_want(){if(D.id!='tut'||!fight||!B.p2||!B.used||B.bo_b||B.bo_h||B.st=='dead')return null;const h=B.hp/HPMAX;return h<=.5&&!B.used.taunt?'taunt':h<=.3?'busy':null}
// 施放前的把關；長手後不再單獨放特技（回傳 null＝這招跳過）
function bo_alt(n){if(D.id!='tut'||n=='boslam'||n=='trio')return n;if(B.bo_b)return null;const w=bo_want();if(w)n=w;
 if(n=='taunt'&&(B.used&&B.used.taunt||!B.p2))n=['standup','rain','fly','blink'][R()*4|0];if(n=='busy')bo_arms();return n}
// 班導自己的補招規則：只有門檻招式和三招齊發，其他特技由招式表自然抽到；undefined＝沿用原本的 dueSp
function bo_due(h){if(D.id!='tut')return;if(B.bo_b)return!B.bo_n&&!B.chain&&clock>=B.bo_rest?'trio':null;return bo_want()}
// 連段途中也要能轉場，不會被無限連打卡住
function bo_go(){if(D.id!='tut'||!fight||B.st=='dead')return false;if(B.chain&&stunT>0)return false;const w=bo_want()||(B.bo_b&&!B.bo_n&&clock>=B.bo_rest?'trio':null);if(w){B.q=[];B.chain=B.keep=B.re=0;castSp(w);return true}
 if(!B.p2&&B.hp<=HPMAX*.5&&B.chain){B.q=[];B.chain=B.keep=B.re=0;go('rec',.2);return true}return false}
// 六隻手：轉身變慢（所有寫入 B.ang 的地方都經過這裡，每格最多轉一點點）
{let v=B.ang||0,b=v,c=-1;Object.defineProperty(B,'ang',{enumerable:true,configurable:true,get:()=>v,set(n){if(!B.bo_b||B.bo_fr||B.st=='cast'&&B.cs=='boslam'){v=n;c=-1;return}if(c!==clock){c=clock;b=v}const l=(dst()<4.6?BO_TURN:BO_TURNF)*pdt;let d=(n-b)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;v=b+clamp(d,-l,l)}})}
function bo_off(){let d=(face_()-B.ang)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;return Math.abs(d)}
function bo_bk(){return !!B.bo_b&&bo_off()>PI-BO_BACK/2}
// 沒對準玩家就不衝，原地揮打邊轉身
function bo_turn(){if(!B.bo_b||bo_off()<.8)return false;windup('w',.5,1);return true}
// 打不斷：完美格擋、破防都不會停下，直接接下一下
function bo_keep(){if(B.chain){B.chain=0;B.q=[]}B.post=0;B.pr=B.kv=0;if(B.st=='wind'&&B.t<=0){pop('還沒停！','#ffd34d',[TS.x,2.15,TS.z],.34,[0,.4,0],.5);nextMove(dst(),B.hp/HPMAX,.1)}}
function bo_sneak(A){if(!bo_bk())return A;pop('背後偷襲！','#ffd34d',[TS.x,2.25+(B.gy||0),TS.z],.36,[0,.6,0],.7);octo(TS.x,1.3+(B.gy||0),TS.z,'gold',2.4,.26,1);return{...A,m:A.m*BO_BS}}
function bo_next(){B.q=[];B.keep=B.re=B.chain=0;if(!sees(TS,P)){if(B.st!='move')go('move',4);return}combo_(dst()<3.4?D.c2:BO_M,dst(),B.hp/HPMAX)}
function bo_warn(r){const S=bo_s,z=ROW[r];tone(300+r*60,200,.16,.25,'square');for(const x of COL)strip({x,z:z-.5,a:0,w:1.5,l:1.65,t:BO_W,dmg:18,push:0,fn:q=>bo_hit(x,z,q)});
 for(const o of S.L)if(o.pod&&!r){const x=o.p.home[0],Z=o.p.home[2];strip({x,z:Z-.55,a:0,w:1.4,l:1.1,t:BO_W,dmg:18,push:0,fn:q=>{if(q=='hit'||q=='break')bo_pinP()}})}}
function bo_hit(x,z,q){ // 桌子落地：把人和同學擠到走道，再判定釘住
 if(Math.abs(P.x-x)<.98&&P.z>z-.72&&P.z<z+1.32&&!fly){const s=P.x<x?-1:1;move(P,x+s*1-P.x,0)}
 for(const k of kids)if(!(k.down>0)&&Math.abs(k.x-x)<.8&&k.z>z-.6&&k.z<z+1.2){const s=k.x<x?-1:1;k.x=x+s*.95;k.bo=0;fell(k,s*PI/2,.5)}
 puffs(x-.5,.15,z+.3,2,.6);puffs(x+.5,.15,z+.3,2,.6);if(q=='hit'||q=='break')bo_pinP()}
function bo_pinP(){if(bo_pin>0||B.st=='dead'||php<=0)return;bo_pin=BO_PIN;bo_dash=0;bo_px=P.x;bo_pz=P.z;KV.x=KV.z=0;dash=null;stopAtk();guard=false;stunT=pinT=BO_PIN;sfx.crush();toast('被釘在原地！不能格擋',1.6);pop('釘住！','#ff5a3a',eye(1,.35),.3,[0,.25,0],1);
 const m=flat(pitT(),'#ffffff',1.5,1.5,P.x,P.z,R()*6,1);addHz({life:BO_PIN+.4,ms:[m],nofx:1,upd(dt,q){m.material.opacity=Math.min(1,(BO_PIN+.4-q.t)*3)}});
 if(!morph()&&!['stagger','hop'].includes(B.st)&&!(B.pr>0)&&!(B.st=='cast'&&(B.cs=='taunt'||B.cs=='busy'))&&sees(TS,P)){B.q=[];B.chain=B.keep=B.re=0;bo_dash=1;castSp('boslam')}}
/* 六隻手：背後多長四隻手臂，網格與材質直接取用老師自己的手臂，手上的粉筆／板擦併進前臂幾何（共 8 個網格） */
function bo_join(a,b){a=a.index?a.toNonIndexed():a.clone();b=b.index?b.toNonIndexed():b;const g=new T.BufferGeometry(),n=a.attributes.position.count,m=b.attributes.position.count;for(const k in a.attributes){const p=a.attributes[k],q=b.attributes[k],s=p.itemSize,r=new Float32Array((n+m)*s);for(let i=0;i<n;i++)for(let c=0;c<s;c++)r[i*s+c]=p.getComponent(i,c);if(q)for(let i=0;i<m;i++)for(let c=0;c<s;c++)r[(n+i)*s+c]=c<q.itemSize?q.getComponent(i,c):1;g.setAttribute(k,new T.BufferAttribute(r,s))}return g}
function bo_arms(){if(bo_arm)return;const g=new T.Group(),A_=[],own=[],F=tea.F,
  chg=()=>{const m=new Mix();m.add(cyl(.017,.015,.3,12),'#ffffff',[0,-.3,.03],[.95,0,0]);m.add(cyl(.0175,.0175,.05,12),'#ff8fb0',[0,-.235,.12],[.95,0,0]);return m.geo()},
  erg=()=>{const m=new Mix();m.add(rbox(.27,.13,.05,.012),'#a8743e',[0,-.33,.01]);m.add(rbox(.26,.12,.045,.008),'#fbfaf5',[0,-.33,-.035]);return m.geo()};
 for(let i=0;i<4;i++){const s=i%2?1:-1,up=i<2,a0=s>0?tea.aR:tea.aL,e0=s>0?tea.eR:tea.eL,a=new T.Group(),e=new T.Group();
  a.position.set(s*(up?.098:.1)*F,up?1.09:.985,up?-.062:-.078);e.position.copy(e0.position);a.add(e);
  for(const q of a0.children)if(q.isMesh){const m=new T.Mesh(q.geometry,q.material);m.castShadow=true;a.add(m)}
  const L=e0.children.filter(q=>q.isMesh&&q!==chalk);L.forEach((q,j)=>{let G=q.geometry;if(!j){G=bo_join(G,up?chg():erg());own.push(G)}const m=new T.Mesh(G,q.material);m.castShadow=true;e.add(m)});
  a.scale.setScalar(.001);g.add(a);A_.push({a,e,s,up,i,c:[up?2.4:.5,0,-.9]})}
 tea.tor.add(g);bo_arm={g,A:A_,own,t:0,tea}}
function bo_armsOff(){if(!bo_arm)return;const A_=bo_arm;bo_arm=null;A_.g.parent&&A_.g.parent.remove(A_.g);for(const g of A_.own)g.dispose();if(fight&&tea===A_.tea)puffs(TS.x,1.3+gy(TS.x,TS.z),TS.z,8,.8)}
// c=[外張角 z, 前後 x, 手肘]；上面一對朝外上方，下面一對朝外下方，繞著身體外側動，不會碰到頭和軀幹
function bo_armPose(){const O=bo_arm;if(!O)return;const dt=pdt||0,s=B.st,S=Math.sin;O.t+=dt;const w=s=='wind',hitT=w&&B.t<.13,cast=s=='cast',tri=cast&&B.cs=='trio',bz=cast&&B.cs=='busy'||cineT>0&&B.cs=='busy';
 for(const k of O.A){const p=clock*2.1+k.i*1.7,g=clamp((O.t-.12-k.i*.13)/.42,0,1),pop_=g<=0?.001:g>=1?1:1+2.2*Math.pow(g-1,3)+1.2*Math.pow(g-1,2);k.a.scale.setScalar(Math.max(.001,pop_));
  let z=k.up?2.12+.12*S(p):.98+.1*S(p),x=(k.up?.12:-.18)+.12*S(p*.8+1),e=-.55+.16*S(p*1.3);
  if(bz){z=k.up?2.35+.1*S(clock*16+k.i):1.25+.1*S(clock*16+k.i);x=0;e=-.35}
  else if(tri){const b=clock*(k.up?7:5)+k.i*PI/2;z=k.up?2.3+.22*S(b):1.15+.25*S(b);x=k.up?.35*Math.cos(b):-.5+.45*Math.cos(b);e=-.6+.3*S(b+1)}
  else if(w){z=k.up?(hitT?1.9:2.4):(hitT?.8:1.3);x=k.up?(hitT?.95:-.25):(hitT?-1.05:.35);e=hitT?-.2:-.9}
  else if(cast){z=k.up?2.4:1.2;x=(k.up?.5:-.6)*(B.fired?1:-.4);e=-.4}
  else if(s=='rush'||s=='move'||s=='runback'){z=k.up?2.0+.15*S(clock*13+k.i):.85+.12*S(clock*13+k.i);x=k.up?-.35:.45;e=-.5}
  else if(s=='stagger'||s=='rec'&&B.pr>0){z=k.up?1.65+.12*S(clock*7+k.i):.7;x=0;e=-.25}
  const q=1-Math.exp(-(hitT?34:11)*dt);k.c[0]+=(z-k.c[0])*q;k.c[1]+=(x-k.c[1])*q;k.c[2]+=(e-k.c[2])*q;k.a.rotation.set(k.c[1],0,k.s*k.c[0]);k.e.rotation.x=k.c[2]}}
/* 三招齊發：從 BO_POOL 隨機挑三招（避開互斥）。每 1.6 秒一輪，桌子／粉筆長條／板擦各佔一個時間點，不會同時砸下 */
const BO_D0=BO_UP+BO_W,BO_TRI={
 standup(){bo_start(BO_G3)},
 rain(){const WN=.8,N=4,n=240,m=new T.InstancedMesh(cylG,gm('chk',()=>Std({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:.5})),n),o=new T.Object3D(),cols=CH.map(c=>new T.Color(c)),tg=[],tl=k=>BO_D0+k*BO_G3+BO_PH.rain;m.frustumCulled=false;for(let i=0;i<n;i++)m.setColorAt(i,cols[i%5]);
  for(let k=0;k<N;k++)later(tl(k)-WN,()=>{if(bo_pin>0)return;const a=face_(),X=TS.x,Z=TS.z;strip({x:X,z:Z,a,w:1.2,l:13,t:WN,fn(){sfx.chalk();sfx.swing('W',0);shake=Math.max(shake,.2);tg[k]=[a,X,Z];if(bo_pin>0)return;if(inZ({x:X,z:Z,a,w:1.2,l:13},.1))hurtP(X,Z,13,6);else if(inZ({x:X,z:Z,a,w:3,l:13}))evade()}})});
  addHz({life:tl(N-1)+.75,ms:[m],upd(dt,q){for(let i=0;i<n;i++){const w=i%N,g=tg[w],k=(i/N|0)/(n/N),v=((i*37)%100)/100-.5;if(g){const s=(q.t-tl(w)+.03)*26-k*3;o.position.set(g[1]+Math.sin(g[0])*s+Math.cos(g[0])*v*1.15,Math.max(.25,2.5+(((i*53)%100)/100)*.8-s*.26),g[2]+Math.cos(g[0])*s-Math.sin(g[0])*v*1.15);o.rotation.order='YXZ';o.rotation.set(PI/2+.25,g[0],0);o.scale.set(.036,s<0||s>13?.001:.34,.036)}
   else{const u=Math.min(1,q.t/.9),r=(3-1.7*u)*(.6+.4*((i*29)%100)/100),an=i*2.4+q.t*6;o.position.set(TS.x+Math.sin(an)*r,2.5+v*.7,TS.z+Math.cos(an)*r);o.rotation.set(1.2,an,0);o.scale.set(.026,.24,.026)}o.updateMatrix();m.setMatrixAt(i,o.matrix)}m.instanceMatrix.needsUpdate=true}})},
 // 出手前先飛到老師身後高處再射出，並依距離調慢，貼身也看得到黃圈、擋得下來
 fly(){for(let i=0;i<4;i++){const e=mkEraser(),a0=i*PI/2;e.scale.setScalar(1.35);pj({m:e,show:1,x:TS.x,y0:1.5,z:TS.z,sp:20,y:1,delay:BO_D0+i*BO_G3+B.bo_fl,dmg:9,spin:14,hov(p,dt){if(bo_pin>0)p.t=Math.max(p.t,.55);const a=a0+clock*4,k=clamp(1-p.t/.5,0,1),b=face_()+PI,q=p.m.position;q.set(TS.x+Math.sin(a)*1.4*(1-k)+Math.sin(b)*1.5*k,(1.35+.25*Math.sin(a*2))*(1-k)+2.6*k,TS.z+Math.cos(a)*1.4*(1-k)+Math.cos(b)*1.5*k);p.sp=clamp((Math.hypot(P.x-q.x,P.z-q.z)-.45)/.42,4.5,20)}})}},
 // 瞬移到身邊拍地（紅圈 .75 秒，背後打不到）；用沒被選到的那個時間點
 blink(ph){for(let k=0;k<4;k++)later(BO_D0+k*BO_G3+ph-.75,()=>{if(bo_pin>0||B.chain&&stunT>0||B.st=='dead'||B.st=='cast'&&B.cs!='trio'||dst()>11)return;B.q=[];B.keep=B.re=0;B.cs='trio';B.fired=1;B.path=null;go('cast',.85);B.bo_fr=1;SP.blink.fire();B.bo_fr=0;disc({x:TS.x,z:TS.z,r:2.3,t:.75,fn(X,Z){const d=Math.hypot(P.x-X,P.z-Z);if(d<2.42){if(!bo_bk())hurtP(X,Z,12,6);else pop('打不到背後！','#ffffff',eye(1,.3),.22,[0,.4,0],.7)}else if(d<3.6)evade();wave(X,Z,'#ffffff',5,.4);puffs(X,.2,Z,5,.7);shake=Math.max(shake,.3);sfx.land()}})})},
 // 以下三招由 F 提供本體；桌椅鎖定縮短、掃具減量，讓一輪不會拖太久
 desks(){bo_dk=1;bq_dStart()},
 clean(){bq_ct=clock;const a=face_(),t=[R()*3|0];t.forEach((k,i)=>{const b=a+(i?1:-1);bq_tool(k,TS.x+Math.sin(b)*2,TS.z+Math.cos(b)*2)});for(const k of mobs)if(k.bq)k.life=Math.min(k.life,7);sfx.crash()}};
function bo_pick(){const L=BO_POOL.filter(n=>SP[n]&&!(BO_ONCE.includes(n)&&B.used[n])),o=[];while(L.length&&o.length<3){const n=L.splice(R()*L.length|0,1)[0];if(!o.includes(n)&&!o.some(q=>BO_X.some(x=>x.includes(n)&&x.includes(q))))o.push(n)}return o}
function bo_trio(){const S=B.bo_set=bo_pick(),free_=Object.keys(BO_PH).filter(n=>!S.includes(n)).map(n=>BO_PH[n]);B.bo_n=1;B.bo_fl=.8;
 // 瞬移不能卡在板擦飛行途中（鏡頭會被帶走，擋不到）：優先用粉筆的時間點，粉筆也在就讓板擦提早
 if(S.includes('blink')&&S.includes('fly')){free_.reverse();if(!free_.includes(BO_PH.rain))B.bo_fl=S.includes('standup')?.8:.35}

 S.forEach((n,i)=>{FXK=n;B.used[n]=1;BO_TRI[n]?BO_TRI[n](BO_PH[n]===undefined?free_.shift()||0:BO_PH[n]):later(.2+i*.5,()=>SP[n].fire(dst(),.6))});FXK='trio';
 pop(S.map(n=>SP[n].cine||'').join('＋'),'#ffffff',[TS.x,2.75,TS.z],.3,[0,.15,0],1.8)}
const bo_on=n=>!!(BO_BUSY[n]&&BO_BUSY[n]())||typeof BO_BUSY_F!='undefined'&&!!(BO_BUSY_F[n]&&BO_BUSY_F[n]())||hz.some(h=>h.sk==n)||pjs.some(p=>p.sk==n);
function bo_tick(dt){
 if(bo_s){const S=bo_s,Q=bo_qi;S.t+=dt;while(S.w<4&&S.t>=BO_UP+S.w*S.g)bo_warn(S.w++);
  for(const o of S.L){const b=o.p.b,h=o.p.home,T_=BO_UP+BO_W+o.r*S.g,u=clamp((S.t-o.d)/(BO_UP-.2),0,1),e=u*u*(3-2*u),up=1-Math.pow(1-u,3),f=clamp((S.t-T_+BO_FALL)/BO_FALL,0,1);o.p.by=0;b.velocity.setZero();b.angularVelocity.setZero();if(o.dn)continue;
   if(S.t>=T_){o.dn=1;b.position.set(...h);b.quaternion.set(0,0,0,1)}
   else{const nr=clamp(1-(T_-S.t)/BO_W,0,1),y=h[1]+2.05+.07*Math.sin(S.t*3+o.w)+nr*.12,j=.02*nr;b.position.set(o.x+(h[0]-o.x)*e+rnd(-j,j),(o.y+(y-o.y)*up)*(1-f*f)+h[1]*f*f,o.z+(h[2]-o.z)*e+rnd(-j,j));o.q0.slerp(o.q,e,Q);if(f>0)Q.slerp(bo_q1,Math.min(1,f*1.3),Q);b.quaternion.copy(Q)}
   b.aabbNeedsUpdate=true;sync(o.p)}
  while(S.n<4&&S.t>=BO_UP+BO_W+S.n*S.g){S.n++;sfx.crash();sfx.slam();shake=Math.max(shake,.32)}
  for(const k of kids){if(k.down>0)continue;if(k.st!='stand'||!k.bo){if(k.sat)sit(k,false);k.st='stand';k.bo=1}k.wait=9;k.vs=0;k.r=turn(k.r,Math.atan2(TS.x-k.x,TS.z-k.z),8*dt)}
  if(S.t>BO_UP+BO_W+3*S.g+.12)bo_release()}
 if(bo_pin>0){bo_pin-=dt;if(bo_pin>0){pinT=Math.max(pinT,bo_pin);stunT=Math.max(stunT,bo_pin);guard=false;guardT=9;dash=null;KV.x=KV.z=0;if(!fly){P.x=bo_px;P.z=bo_pz}}
  if(bo_dash==1&&bo_pin<1.15&&B.st=='cast'&&B.cs=='boslam'){bo_dash=2;const a=Math.atan2(TS.x-P.x,TS.z-P.z);if(dst()>1.8)B.path=[[P.x+Math.sin(a)*1.6,P.z+Math.cos(a)*1.6]];pop('！','#ff3b30',[TS.x,2.2,TS.z],.5,[0,.3,0],.5);sfx.warn();sfx.whoosh()}}
 const H=B.bo_h;if(H){const off=B.st!='cast'||B.cs!='taunt';
  if(B.st=='dead')B.bo_h=null;
  else if(off||B.hp<H.hp-.001){bo_rage();toast('打斷回血！但老師更生氣了',1.5);if(!off){B.q=[];B.path=null;go('rec',1.2);B.pr=1.2;shock=.8;sfx.crush()}}
  else{const a=Math.min(H.left,HPMAX*.2*dt/2);H.left-=a;H.n+=a;B.hp=Math.min(HPMAX,B.hp+a);H.hp=B.hp;H.c-=dt;
   for(let i=rate(dt,22);i--;){const w=R()*7;piece('gem',TS.x+Math.sin(w)*.8,rnd(.1,.6),TS.z+Math.cos(w)*.8,0,rnd(1.4,2.6),0,rnd(.08,.15),rc('green'),.8,0,1)}
   if(H.c<=0||H.left<=1e-6){H.c=.33;pop('+'+Math.round(H.n),'#3ddc5a',[TS.x+rnd(-.45,.45),2.05,TS.z],.4,[0,.75,0],.9);H.n=0}
   if(H.left<=1e-6){bo_rage();toast('老師抓狂了！傷害、擊退都變強',1.8)}}}
 if(bo_dk&&typeof bq_d!='undefined'&&bq_d&&bq_d.lk){bo_dk=0;bq_d.t=Math.max(bq_d.t,BQ_SLIDE+BQ_LOCK-BO_LOCK)}
 // 六隻手：三招全部結束立刻開下一輪；等待期間一直連招，沒有空檔，也打不斷
 if(B.bo_b&&B.st!='dead'){B.post=B.row=0;B.pr=B.kv=0;
  if(B.bo_n&&!B.bo_set.some(bo_on)){B.bo_n=0;B.bo_rest=clock}
  if(!['cast','hop'].includes(B.st)&&!morph()){if(!B.bo_n&&clock>=B.bo_rest&&!(B.chain&&stunT>0)){B.q=[];B.chain=B.keep=B.re=0;castSp('trio')}
   else if(['rec','ready','press'].includes(B.st)||B.st=='move'&&sees(TS,P))bo_next()}}
 if(B.bo_r&&B.st!='dead'){for(let i=rate(dt,30);i--;){const a=R()*7,r=rnd(.3,.62);piece('gem',TS.x+Math.sin(a)*r,rnd(.2,1.9)+(B.gy||0),TS.z+Math.cos(a)*r,Math.sin(a)*.3,rnd(1.3,2.6),Math.cos(a)*.3,rnd(.09,.2),R()<.7?'#ff2a1a':'#ff8a2a',rnd(.35,.65),-1,1)}}}
function bo_rage(){B.bo_h=null;B.bo_r=1;const y=1.3+(B.gy||0);boomP(TS.x,y,TS.z,'red',{n:26,v:7,s:.24,al:1});octo(TS.x,y,TS.z,'red',4.4,.4,1);wave(TS.x,TS.z,'#ff3a26',6,.55);shake=Math.max(shake,.35);sfx.boom()}
window.BO_={POOL:BO_POOL,X:BO_X,ONCE:BO_ONCE,BUSY:BO_BUSY,TRI:BO_TRI,on:bo_on};
Object.assign(SP,{
 standup:{dur:5.5,at:.35,cine:'全班給我站起來',p:{},fire(){bo_start(BO_G1)}},
 taunt:{dur:2.8,at:.05,cine:'你是在挑釁我嗎',p:{},fire(){B.bo_h={hp:B.hp,left:HPMAX*.2,n:0,c:.33};wave(TS.x,TS.z,'#3ddc5a',4,.6);sfx.charge();toast('老師在回血！快打斷他',1.6)}},
 busy:{dur:2.4,at:.05,cine:'我都快忙不過來了',p:{},fire(){B.bo_b=1;B.bo_rest=clock+2.2;bo_arms();boomP(TS.x,1.5,TS.z,'red',{n:30,v:7,s:.24,al:1});wave(TS.x,TS.z,'#ffffff',7,.6);wave(TS.x,TS.z,'#ff3a26',5,.5);puffs(TS.x,1.2,TS.z,8,.8);shake=Math.max(shake,.5);sfx.boom();sfx.reveal();toast('他打不到正後方，繞到背後！',3)}},
 trio:{dur:1.6,at:.45,p:{},fire(){bo_trio()}},
 boslam:{dur:3.6,at:2.46,p:{},fire(){bo_pin=bo_dash=0;pinT=stunT=0;boomFx(P.x,P.z,1.1,'#ff4a1a');sfx.slam();if(dst()<3.2)hurtP(TS.x,TS.z,18,13,{fly:1})}}
});

/* ---------- F：班導「桌椅排好」「去打掃」「我說下課了嗎」「陰晴不定」 ---------- */
// 心情倍率表：a=攻擊 h=血量（受到的傷害 ÷h） s=速度（移動 ×s、預備與收招 ÷s）
const BQ_M=[
  {n:'生氣',g:'攻',c:'red',  col:'#ff5a3a',f:'bqA',tx:'傷害 ×1.5',a:1.5,h:.9, s:.9},
  {n:'得意',g:'血',c:'green',col:'#46cf62',f:'bqH',tx:'更耐打',   a:.9, h:1.5,s:.9},
  {n:'急躁',g:'速',c:'cyan', col:'#3ccbff',f:'bqS',tx:'速度 ×1.5',a:.9, h:.9, s:1.5},
  {n:'壞笑',g:'借',c:'purple',col:'#c08aff',f:'bqM',tx:'借用別科招式',a:.9,h:.9,s:.9}],
 BQ_SEC=10,BQ_AT=.75,BQ_WMIN=.38,          // 每種心情秒數、觸發血量、加速時預備動作下限
 BQ_LOCK=15,BQ_HIT=8,BQ_SLIDE=1.55,        // 桌椅鎖定秒數、滑行撞到的傷害、滑回原位的秒數
 BQ_HUSH=10,BQ_TS=.9,BQ_LAG=.12,           // 還沒下課：秒數、時間倍率、按鍵延遲
 BQ_LIFE=20,BQ_OWN=['fly','rain','blink','desks','clean','standup'];
// 壞笑時可借用的科任老師技能（合併時在這裡加；不要放 armor、giant、pit 這類會改變老師本體狀態的）
var BQ_BORROW=['stamp','vote','spell','quake','rift','acid','mix','army','fire','fall'];
// bq_d=桌椅  bq_h=還沒下課剩餘秒數  bq_hu=用過了  bq_in=延遲中的按鍵  bq_sl=滑行中  B.bqM=心情 {k,t}
var bq_d=null,bq_h=0,bq_hu=0,bq_in=[],bq_rp=0,bq_sl=0,bq_slc=0,bq_ic=null,bq_wf=[],bq_el=null,bq_last='',bq_nx=0,bq_ct=0,bq_tip=0,bq_dw=0; // bq_dw=等「全班給我站起來」結束再排桌椅
const bq_m=()=>fight&&B.bqM&&D.id=='tut'?BQ_M[B.bqM.k]:null,bq_dm=()=>{const m=bq_m();return m?m.a:1},bq_df=()=>{const m=bq_m();return m?1/m.h:1},bq_ms=()=>{const m=bq_m();return m?m.s:1},bq_ts=()=>bq_h>0?BQ_TS:1,bq_tools=()=>mobs.some(k=>k.bq);
// 給六隻手臂用：這一招還在進行嗎
var BO_BUSY_F={desks:()=>!!bq_d||bq_dw>0,clean:()=>bq_tools()&&clock-bq_ct<12,hush:()=>bq_h>0};
// 預備、收招、特技時間；金圈看的是 B.t，所以自動一致。被打出來的破綻（B.pr、長收招）不會縮短
function bq_go(st,t){const s=bq_ms();if(s==1)return t;const f=v=>s>1?Math.min(v,Math.max(BQ_WMIN,v/s)):v/s;
 if(st=='wind')return f(t);if(st=='rec')return s>1&&(B.pr>0||t>=.9)?t:t/s;if(['hop','gap','ready','press'].includes(st))return t/s;
 if(st=='cast'&&B.mv&&SP[B.cs]&&!SP[B.cs].pre&&(B.bqB||BQ_OWN.includes(B.cs))&&B.cs!='standup'){const a=B.mv.at,b=f(a);B.mv.at=b;return b+Math.max(.1,(t-a)/s)}return t}
function bq_borrow(){const L=BQ_BORROW.filter(q=>SP[q]&&q!=bq_last);return bq_last=L[R()*L.length|0]}
// 施放前的把關：整場一次、進行中不重複、壞笑時換成別科的招
function bq_alt(n){B.bqB=0;if(D.id!='tut'||!fight)return n;
 if(n=='hush'&&bq_hu||n=='mood'&&B.bqM||n=='desks'&&(bq_d||bq_dw)||n=='clean'&&bq_tools())n=['fly','rain','blink'][R()*3|0];
 if(B.bqM&&B.bqM.k==3&&!B.bo_b&&BQ_OWN.includes(n)){n=bq_borrow();B.bqB=1;cineAt[n]=clock}return n}

/* 桌椅排好 */
const bq_frT=()=>gm('bqfr',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.fillStyle='rgba(255,255,255,.24)';x.fillRect(8,8,w-16,w-16);x.strokeStyle='rgba(20,30,40,.75)';x.lineWidth=26;x.strokeRect(17,17,w-34,w-34);x.strokeStyle='#ffffff';x.lineWidth=14;x.strokeRect(17,17,w-34,w-34)})),
 bq_chG=()=>gm('bqch',()=>{const m=new Mix(),c=['#c9d2da','#97a3ae'];for(const X of[-.36,.36]){const L=[];for(let i=0;i<7;i++)L.push([.1+i*.125,-.425,0]);for(let i=0;i<7;i++)L.push([.895,-.375+i*.125,1]);for(let i=0;i<7;i++)L.push([.85-i*.125,.425,0]);
   L.forEach(([y,z,h],i)=>m.add(new T.TorusGeometry(.05,.017,4,7),c[i%2],[X,y,z],h?[PI/2,i%2?PI/2:0,0]:[0,i%2?PI/2:0,0],h?[i%2?1:.75,1.45,1]:[.75,1.45,1]))}
  for(const s of[-1,1])m.add(rbox(.2,.17,.07,.02),'#ffc42a',[.36*s,.5,.48*s]).add(new T.TorusGeometry(.06,.018,5,10,PI),'#dfe6ea',[.36*s,.585,.48*s]).add(rbox(.03,.06,.02,.004),'#3a2200',[.36*s,.49,.52*s]);return m.geo()}),
 bq_im=(k,g,m)=>gm(k,()=>{const q=new T.InstancedMesh(g(),m(),24);q.frustumCulled=false;q.count=0;return q}),bqO=new T.Object3D(),
 bq_fm=()=>new T.MeshBasicMaterial({map:bq_frT(),transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4});
function bq_put(q,i,x,y,z,sx,sy,sz,flat_,a){bqO.position.set(x,y,z);bqO.rotation.set(flat_?-PI/2:0,0,flat_?a||0:0);bqO.scale.set(sx,sy,sz);bqO.updateMatrix();q.setMatrixAt(i,bqO.matrix);q.instanceMatrix.needsUpdate=true}
const bq_bo=()=>typeof bo_s!='undefined'&&!!bo_s;
function bq_dStart(){bq_dEnd();if(bq_bo()){bq_dw=1;return}bq_dw=0;const L=[],G=[];for(const p of props){if(Math.abs(p.home[0])>RX)continue;const b=p.b,d=Math.hypot(b.position.x-p.home[0],b.position.y-p.home[1],b.position.z-p.home[2]);
  L.push({p,d,x:b.position.x,y:b.position.y,z:b.position.z,q:b.quaternion.clone(),w:rnd(0,.22)});if(!p.small&&!p.chair)G.push({x:p.home[0],z:p.home[2],pod:b.mass>20,ps:[p],on:1})}
 for(const o of L)if(o.p.small||o.p.chair){const g=G.filter(g=>!g.pod).sort((a,b)=>Math.hypot(a.x-o.p.home[0],a.z-o.p.home[2])-Math.hypot(b.x-o.p.home[0],b.z-o.p.home[2]))[0];g&&g.ps.push(o.p)}
 for(const o of L){const b=o.p.b;b.type=CN.Body.STATIC;b.velocity.setZero();b.angularVelocity.setZero();b.wakeUp();o.p.by=0;o.p.bq=1}
 for(const g of G)g.r=g.pod?[g.x,g.z,.62,.44]:[g.x,g.z+.285,.65,.71]; // 桌子＋椅子合成一塊障礙
 const fr=bq_im('bqfi',()=>planeG,bq_fm),pa=bq_im('bqpi',()=>planeG,bq_fm),ch=bq_im('bqci',bq_chG,()=>PAINT);fr.count=G.length;ch.count=G.length;ch.castShadow=true;fr.renderOrder=pa.renderOrder=3;
 G.forEach((g,i)=>{bq_put(fr,i,g.r[0],.035+gy(g.x,g.z),g.r[1],g.r[2]*2+.12,g.r[3]*2+.12,1,1);bq_put(ch,i,0,-9,0,.001,.001,.001)});
 let n=0;for(const o of L)if(!o.p.small&&!o.p.chair&&o.d>.5&&n<24){const X=o.p.home[0]-o.x,Z=o.p.home[2]-o.z,l=Math.hypot(X,Z);if(l<.4)continue;bq_put(pa,n++,o.x+X/2,.03,o.z+Z/2,1.1,l+.7,1,1,Math.atan2(X,Z))}pa.count=n;
 scene.add(fr,pa,ch);bq_d={t:0,L,G,ms:[fr,pa,ch],hc:0,lk:0};sfx.reveal();sfx.whoosh();shake=Math.max(shake,.25);toast('桌椅要滑回原位了！站到走道上',1.7)}
function bq_free(p){if(!p.bq)return;p.bq=0;p.b.type=CN.Body.DYNAMIC;p.b.velocity.setZero();p.b.angularVelocity.setZero()}
function bq_dEnd(){const S=bq_d;if(!S)return;bq_d=null;for(const o of S.L)if(o.p.bq){bq_free(o.p);if(S.lk){resetProp(o.p);o.p.moved=0}}for(const g of S.G){const i=g.r?dyn.indexOf(g.r):-1;if(i>=0)dyn.splice(i,1)}for(const m of S.ms)scene.remove(m)}
function bq_dTick(dt){if(bq_dw&&!bq_bo())bq_dStart();const S=bq_d;if(!S)return;if(bq_bo()){ // 「全班給我站起來」接手桌子：只收掉鎖定，剛體交給它
  bq_d=null;for(const o of S.L){o.p.bq=0;if(!bo_s.L.some(q=>q.p==o.p))o.p.b.type=CN.Body.DYNAMIC}for(const g of S.G){const i=dyn.indexOf(g.r);if(i>=0)dyn.splice(i,1)}for(const m of S.ms)scene.remove(m);return}
 S.t+=dt;S.hc-=dt;const[fr,pa,ch]=S.ms;
 if(!S.lk){const k=.8+.2*Math.sin(S.t*(10+S.t*8));fr.material.color.set('#ffb01e');fr.material.opacity=k;pa.material.color.set('#ff7a1e');pa.material.opacity=k*.75*clamp((BQ_SLIDE-S.t)*3,0,1);
  for(const o of S.L){const p=o.p,b=p.b,h=p.home,u=clamp((S.t-.4-o.w)/(BQ_SLIDE-.65),0,1),e=u*u*(3-2*u),j=S.t<.4+o.w&&o.d>.05?.025:0,ox=b.position.x,oz=b.position.z;
   b.position.set(o.x+(h[0]-o.x)*e+rnd(-j,j),o.y+(h[1]-o.y)*e+Math.min(.28,o.d*.4)*Math.sin(e*PI),o.z+(h[2]-o.z)*e+rnd(-j,j));o.q.slerp(new CN.Quaternion(),e,b.quaternion);b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;sync(p);
   if(p.small||j||dt<=0)continue;const v=Math.hypot(b.position.x-ox,b.position.z-oz)/dt;if(v>1&&R()<dt*9)puffs(b.position.x,.12,b.position.z,1,.5,'#e6d9bd');
   if(v>.8&&S.hc<=0&&near(p,P.x,P.z)<.36){S.hc=.7;hurtP(b.position.x,b.position.z,BQ_HIT,4,{y:1})}}
  // 落點上的人先慢慢推到走道，再鎖定
  if(S.t>BQ_SLIDE-.45&&!fly)for(const g of S.G){const q=g.r,ax=P.x-q[0],az=P.z-q[1],ex=q[2]+.29-Math.abs(ax),ez=q[3]+.29-Math.abs(az);if(ex>0&&ez>0){const m=5*dt;ex<ez?move(P,Math.sign(ax||1)*Math.min(ex,m),0):move(P,0,Math.sign(az||1)*Math.min(ez,m))}}
  if(S.t>=BQ_SLIDE)bq_lock();return}
 for(const o of S.L)if(o.p.bq){const b=o.p.b;b.velocity.setZero();b.angularVelocity.setZero();if(b.sleepState!=2)b.sleep()}
 const l=BQ_SLIDE+BQ_LOCK-S.t;fr.material.opacity=l<2?.45+.4*Math.sin(l*14):.85;if(l<=0){for(const g of S.G)if(g.on)for(let i=0;i<2;i++)piece('gem',g.x+rnd(-.4,.4),.9,g.z,rnd(-2,2),rnd(1,3),rnd(-2,2),.12,'#c9d2da',.6,9);bq_dEnd();sfx.clang();toast('桌椅鬆開了',1)}}
function bq_lock(){const S=bq_d,[fr,pa,ch]=S.ms;S.lk=1;for(const o of S.L){resetProp(o.p);o.p.moved=0}fr.material.color.set('#ffffff');scene.remove(pa);S.G.forEach((g,i)=>{dyn.push(g.r);if(!g.pod)bq_put(ch,i,g.x,0,g.z,1,1,1);puffs(g.x+rnd(-.5,.5),.15,g.z+.4,1,.7);
  for(const k of kids)if(!(k.down>0)&&Math.abs(k.x-g.r[0])<g.r[2]+.1&&Math.abs(k.z-g.r[1])<g.r[3]+.1){const s=k.x<g.x?-1:1;k.x=g.x+s*(g.r[2]+.25);fell(k,s*PI/2,.5)}});
 if(!fly)move(P,0,0);sfx.slam();sfx.clang();shake=Math.max(shake,.4);toast('桌椅鎖死了！走走道，重打可以撞開',1.9)}
// 玩家出招：重打把正前方最近的一張桌子（含椅子、課本）打飛
function bq_smash(A){const S=bq_d;if(!S||!S.lk)return;const fx=-Math.sin(yaw),fz=-Math.cos(yaw);let b=-1,bs=9;S.G.forEach((g,i)=>{if(!g.on)return;const q=g.r,nx=clamp(P.x,q[0]-q[2],q[0]+q[2])-P.x,nz=clamp(P.z,q[1]-q[3],q[1]+q[3])-P.z,d=Math.hypot(nx,nz)||.01,c=(nx*fx+nz*fz)/d;if(d>1.35||c<(A.fin=='spin'?-1:.25))return;const w=d-c*.8;if(w<bs){bs=w;b=i}});if(b<0)return;const g=S.G[b];
 if(!A.heavy&&!A.fin){sfx.clang();if(clock-bq_tip>2){bq_tip=clock;pop('要用重打','#ffffff',[g.x,1.5,g.z],.3,[0,.4,0],.8)}return}
 g.on=0;const j=dyn.indexOf(g.r);if(j>=0)dyn.splice(j,1);for(const m of[S.ms[0],S.ms[2]])bq_put(m,b,0,-9,0,.001,.001,.001);let dx=fx*.6+(g.x-P.x)*.3,dz=fz*.6+(g.z-P.z)*.3;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
 for(const p of g.ps){bq_free(p);shove(p,dx+rnd(-.12,.12),dz+rnd(-.12,.12),p.small?6:p.chair?7.5:g.pod?5:7.5,p.small?4:3.4,4.5);p.by=1.4}
 for(let i=0;i<16;i++)piece(i%3?'gem':'shard',g.x+rnd(-.5,.5),.8,g.z+rnd(-.4,.4),dx*3+rnd(-3,3),rnd(1,5),dz*3+rnd(-3,3),rnd(.1,.2),i%3?'#c9d2da':'#ffc42a',.7,10);octo(g.x,.9,g.z,'white',2.6,.3,1);sfx.crash();sfx.crush();shake=Math.max(shake,.3);pop('撞開！','#ffd34d',[g.x,1.5,g.z],.4,[0,.6,0],.7)}

/* 去打掃：掃把、拖把、水桶（和兵馬俑同一套 mobs） */
const bq_eyes=(m,y,z,w=.075)=>{for(const s of[-1,1])m.add(new T.SphereGeometry(.052,10,8),'#ffffff',[s*w,y,z]).add(new T.SphereGeometry(.027,8,6),'#17100e',[s*w*.85,y-.005,z+.036]).add(rbox(.11,.026,.03,.006),'#3a1a10',[s*w,y+.066,z+.02],[0,0,s*.45]);return m},
 BQ_G=[()=>gm('bqg0',()=>{const m=new Mix();m.add(loft([[0,.3,.13,0,0,'#d98a1e'],[.06,.31,.14,0,0,'#f0b030'],[.24,.22,.12,0,0,'#f6c24a'],[.4,.11,.08,0,0,'#f0b030'],[.41,.12,.09,0,0,'#c8321e'],[.5,.09,.075,0,0,'#c8321e'],[.52,.03,.03,0,0,'#c8321e']],16));for(let i=-4;i<5;i++)m.add(rbox(.02,.2,.02,.004),'#b86e14',[i*.062,.1,.125],[-.08,0,i*-.06]);m.add(cyl(.028,.028,1.15,10),'#a5683a',[0,1.05,0]).add(new T.SphereGeometry(.045,10,8),'#c8321e',[0,1.63,0]);return bq_eyes(m,.29,.125).geo()}),
  ()=>gm('bqg1',()=>{const m=new Mix();for(let i=0;i<18;i++){const a=i*PI/9,r=i%2?.2:.15;m.add(new T.CapsuleGeometry(.042,.26,3,7),i%3?'#f4f6fa':'#cfdbe8',[Math.sin(a)*r,.17,Math.cos(a)*r],[Math.cos(a)*-.35,0,Math.sin(a)*.35])}m.add(new T.SphereGeometry(.17,14,10),'#e6edf6',[0,.33,0],0,[1,.6,1]).add(cyl(.1,.13,.09,12),'#1f6fd0',[0,.45,0]).add(cyl(.028,.028,1.1,10),'#3a96f0',[0,1.02,0]).add(new T.SphereGeometry(.045,10,8),'#1f6fd0',[0,1.58,0]);return bq_eyes(m,.27,.235).geo()}),
  ()=>gm('bqg2',()=>{const m=new Mix();m.add(cyl(.33,.23,.46,20),'#e8402a',[0,.31,0]).add(new T.TorusGeometry(.33,.032,8,20),'#ffe2d0',[0,.54,0],[PI/2,0,0]).add(cyl(.3,.3,.02,18),'#4ab8ff',[0,.545,0]).add(new T.TorusGeometry(.33,.018,6,16,PI),'#dfe6ea',[0,.55,0],[.35,0,0]).add(cyl(.288,.27,.07,20),'#ffd21f',[0,.24,0]);for(const s of[-1,1])m.add(new T.SphereGeometry(.08,10,8),'#8c1f14',[s*.13,.06,.05],0,[1,.75,1.35]);return bq_eyes(m,.42,.285,.095).geo()})],BQ_HP=[3,3,4],BQ_CN=['gold','white','water'];
function bq_tool(i,x,z){if(mobs.length>=4)return;[x,z]=inRoom(x,z);const g=new T.Group(),m=new T.Mesh(BQ_G[i](),CLOTH);m.castShadow=true;m.scale.setScalar(i==2?1.25:1.12);g.add(m);g.position.set(x,-1.8,z);scene.add(g);mobs.push({mob:1,bq:1,ty:i,g,m,x,z,hp:BQ_HP[i],down:0,t:.9,u:0,life:BQ_LIFE,st:'up',a:face_(),sh:blob(.7,.6)});puffs(x,.2,z,6,.9);boomP(x,.3,z,BQ_CN[i],{n:10,v:3,up:5,s:.18})}
function bq_kh(k){const j=k.hz?hz.indexOf(k.hz):-1;k.hz=null;if(j>=0)killHz(j)}
function bq_die(i,off){const k=mobs[i];mobs.splice(i,1);bq_kh(k);scene.remove(k.g,k.sh);puffs(k.x,.6,k.z,6,.8);if(off)return;boomP(k.x,.7,k.z,BQ_CN[k.ty],{n:16,v:4.5,up:5,s:.2,sh:'shard'});for(let j=0;j<8;j++)piece('rock',k.x,.7,k.z,rnd(-3,3),rnd(1,5),rnd(-3,3),rnd(.08,.15),['#a5683a','#3a96f0','#e8402a'][k.ty],.8,10);if(k.ty==2)sfx.splash();sfx.crush();pop('壞掉！','#ffd34d',[k.x,1.4,k.z],.34,[0,.6,0],.7)}
const bq_wT=()=>gm('bqwt',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);const b=(r,c,k)=>{x.fillStyle=c;x.beginPath();for(let i=0;i<=60;i++){const a=i*PI/30,q=r*(1+.09*Math.sin(a*3+k)+.05*Math.sin(a*7+k));x.lineTo(128+Math.cos(a)*q,128+Math.sin(a)*q)}x.fill()};b(108,'rgba(12,80,170,.8)',0);b(97,'rgba(70,180,250,.8)',.1);b(66,'rgba(170,228,255,.75)',.9);x.strokeStyle='#ffffff';x.lineWidth=9;x.lineCap='round';x.beginPath();x.arc(128,128,76,3.5,4.5);x.stroke();x.beginPath();x.arc(128,128,76,.4,.8);x.stroke()}));
// 水漬：走上去會滑行失控 0.55 秒（側閃可以飛越；站著不動沒事）
function bq_wet(x,z,r=.62){const W_=hz.filter(h=>h.bqw);if(W_.length>=12){W_[0].life=Math.min(W_[0].life,W_[0].t+.3)}const m=flat(bq_wT(),'#ffffff',r*2.2,r*2.2,x,z,R()*6,.9);addHz({life:6,ms:[m],nofx:1,bqw:1,upd(dt,q){m.material.opacity=.9*Math.min(1,q.t*6,(q.life-q.t)*1.5);const v=Math.hypot(pvx,pvz);if(q.t<.25||clock<bq_slc||v<1||dash||fly||lev||pinT>0||cineT>0||Math.hypot(P.x-x,P.z-z)>r)return;
  bq_sl=.55;bq_slc=clock+1.9;KV.x+=pvx/v*6.5;KV.z+=pvz/v*6.5;stopAtk();camK.r+=R()<.5?.1:-.1;sfx.whoosh();tone(900,300,.35,.2,'triangle');pop('滑！','#8fdcff',eye(1,.3),.3,[0,.5,0],.7);toast('踩到水漬，滑出去了！',1);for(let i=0;i<8;i++)piece('gem',P.x,.1,P.z,rnd(-2,2),rnd(1,3),rnd(-2,2),.12,rc('water'),.5,9,1)}})}
function bq_mob(k,i,dt){const dx=P.x-k.x,dz=P.z-k.z,d=Math.hypot(dx,dz)||.01,X=dx/d,Z=dz/d,S=Math.sin,w=clock*10+i*2;k.t-=dt;k.u-=dt;k.life-=dt;let y=0,rx=0,ry=0,rz=0,fz=0,sq=1;const free_=k.st=='go'||k.st=='up';if(free_)k.a=turn(k.a,Math.atan2(dx,dz),7*dt);
 const walk=sp=>{let ax=X,az=Z;for(const o of mobs)if(o!=k){const x=k.x-o.x,z=k.z-o.z,q=x*x+z*z;if(q<1.4){ax+=x*.9;az+=z*.9}}move(k,ax*sp*dt,az*sp*dt,.25)};
 if(k.life<=0&&k.st=='go'){k.st='bye';k.u=.6;sfx.whoosh()}
 if(k.st=='up'){y=-1.8*Math.max(0,k.t/.9);ry=k.t*9;if(k.t<=0){k.st='go';k.t=[.2,.5,.9][k.ty]}}
 else if(k.st=='bye'){sq=Math.max(.01,k.u/.6);ry=(.6-k.u)*22;y=(.6-k.u)*.8;if(k.u<=0){bq_die(i,1);return}}
 else if(k.ty==0){ // 掃把：追上來橫掃（可格擋）
  if(k.st=='go'){if(d>1.55){walk(2.6);y=Math.abs(S(w))*.12;rz=S(w)*.16;rx=.12}else if(k.t<=0){k.st='hit';k.u=.8;k.c=0;pop('！','#ff3b30',[k.x,2,k.z],.34,[0,.3,0],.4)}}
  else if(k.st=='hit'){const q=clamp((.8-k.u)/.3,0,1);if(k.u>.12)k.a=turn(k.a,Math.atan2(dx,dz),5*dt);rx=-1.15*q;fz=.75*q;y=.22*q;ry=k.u>.14?1.35*q:1.35-2.7*(1-Math.max(0,k.u)/.14);if(!k.c&&k.u<cueT()){k.c=1;if(d<2.6)cue(k.u)}
   if(k.u<=0){k.st='go';k.t=rnd(1.4,2.2);k.sw=.2;sfx.swing('w',0);moon(k.x,.55,k.z,k.a,0,1.7,'gold',.3,-8);puffs(k.x+S(k.a)*1.2,.2,k.z+Math.cos(k.a)*1.2,4,.8,'#e6d9bd');if(d<2.15){const r=hurtP(k.x,k.z,9,4.5,{y:1});if(r=='perfect'){add(40);bq_die(i);return}}else if(d<3.2)evade()}}}
 else if(k.ty==1){ // 拖把：瞄準後直線衝，沿路留下水漬
  if(k.st=='go'){if(d>4.5||k.t>0&&d>2.6)walk(2);y=Math.abs(S(w))*.06;rz=S(w)*.22;if(k.t<=0&&d<7){const a=k.a=Math.atan2(dx,dz),l=Math.max(1.2,Math.min(d+2.2,ray(k.x,k.z,S(a),Math.cos(a),9)-.4));k.st='aim';k.u=.8;k.l=l;k.s=0;k.c=k.h=0;k.p=0;k.o=[k.x,k.z];k.hz=strip({x:k.x,z:k.z,a,w:1.1,l:l+.4,t:.8,c:'#2f9bff'});pop('！','#3aa8ff',[k.x,2,k.z],.34,[0,.3,0],.4);sfx.warn()}}
  else if(k.st=='aim'){rx=-.45;rz=S(clock*40)*.06;if(k.u<.35-(CUE-cueT())&&!k.c&&inZ({x:k.o[0],z:k.o[1],a:k.a,w:1.1,l:k.l},.1)&&d<3.2){k.c=1;cue(Math.max(.1,k.u+(d-.7)/8))}if(k.u<=0){k.hz=null;k.st='run';sfx.whoosh()}}
  else if(k.st=='run'){rx=-.75;fz=.35;y=.05;const v=Math.min(8*dt,k.l-k.s);k.s+=v;k.x=k.o[0]+S(k.a)*k.s;k.z=k.o[1]+Math.cos(k.a)*k.s;const al=(P.x-k.o[0])*S(k.a)+(P.z-k.o[1])*Math.cos(k.a)-k.s;if(!k.c&&al>0&&(al-.7)/8<cueT()&&inZ({x:k.o[0],z:k.o[1],a:k.a,w:1.1,l:k.l},.1)){k.c=1;cue(Math.max(.06,(al-.7)/8))}
   if(k.s>=k.p){k.p+=1.05;bq_wet(k.x,k.z)}for(let j=rate(dt,30);j--;)piece('gem',k.x,.1,k.z,rnd(-2,2),rnd(1,3),rnd(-2,2),.12,rc('water'),.4,9,1);if(!k.h&&d<.8){k.h=1;const r=hurtP(k.x-S(k.a),k.z-Math.cos(k.a),7,4,{y:1});if(r=='perfect'){add(40);bq_die(i);return}}if(k.s>=k.l-.01){k.st='go';k.t=rnd(2.2,3)}}}
 else{ // 水桶：影子鎖定後跳起來砸
  if(k.st=='go'){if(d>2.4){walk(1.7);y=Math.abs(S(w*.8))*.22}rz=S(w)*.1;if(k.t<=0&&d<8){k.st='air';k.u=1.2;k.o=[k.x,k.z];k.hz=disc({x:P.x,z:P.z,r:1.15,t:1.2,follow:1,fk:6,lockT:.6,c:'#ff5a2a',dmg:11,push:5,fn:(x,z)=>{column(x,z,.75,.6);sfx.splash();sfx.slam();bq_wet(x,z,.95);shake=Math.max(shake,.25)}});pop('！','#ff3b30',[k.x,1.5,k.z],.34,[0,.3,0],.4);sfx.warn()}}
  else if(k.st=='air'){const u=clamp(1-k.u/1.2,0,1),v=clamp((u-.4)/.6,0,1),q=k.hz?k.hz.zone:k;if(v<=0)sq=1-.3*Math.sin(u/.4*PI/2);else{if(!k.j){k.j=1;sfx.leapUp()}k.x=k.o[0]+(q.x-k.o[0])*v;k.z=k.o[1]+(q.z-k.o[1])*v;y=4*v*(1-v)*2.3;rx=v*PI*2;sq=1.05}k.a=turn(k.a,Math.atan2(q.x-k.o[0],q.z-k.o[1]),8*dt);if(k.u<=0){k.hz=null;k.j=0;k.st='go';k.t=rnd(1.7,2.5)}}}
 if(k.sw>0){k.sw-=dt;rx=-1.15*k.sw/.2;fz=.75*k.sw/.2;ry=-1.35*k.sw/.2}
 const f=k.st=='go'||k.st=='aim'?Math.min(1,dt*16):1,m=k.m,b=k.ty==2?1.25:1.12;m.rotation.x=rx==0&&Math.abs(m.rotation.x)>6?0:m.rotation.x+(rx-m.rotation.x)*f;m.rotation.z+=(rz-m.rotation.z)*f;m.position.z+=(fz-m.position.z)*f;m.scale.set(b*(k.st=='bye'?sq:2-sq>1.4?1.3:1+(1-sq)*.6),b*sq,b*(k.st=='bye'?sq:1+(1-sq)*.6));
 const h=gy(k.x,k.z);k.g.position.set(k.x,y+h,k.z);k.g.rotation.set(0,k.a+ry,0);k.sh.position.set(k.x,.013+h,k.z)}

/* 我說下課了嗎：時間 90%、攻擊／格擋／側閃延遲 0.12 秒 */
function bq_dl(k,a){if(bq_rp||!(bq_h>0)||mode!='play'||cineT>0)return false;bq_in.push({t:BQ_LAG,k,a});return true}
const bq_gw=()=>bq_in.some(q=>q.k==1); // 格擋還在延遲中：先不算舉起來
// 每格最前面：真實秒數倒數按鍵與剩餘時間（暫停時 update 不跑，自然不倒數），回傳放慢後的時間
function bq_pre(real){if(bq_wf.length&&cineT>0&&tea&&D.id=='tut')tea.face(bq_wf.pop());
 if(mode!='play')bq_in.length=0;for(const q of bq_in)q.t-=real;
 while(bq_in.length&&bq_in[0].t<=1e-6){const q=bq_in.shift();bq_rp=1;if(q.k==1){const h=gHold;pressGuard();gHold=h}else if(q.k==2)pressDodge();else pressAtk(q.a);bq_rp=0}
 if(!(bq_h>0))return real;if(mode=='play'&&fight&&cineT<=0&&(bq_h-=real)<=0){bq_hOff();toast('下課鐘響！動作恢復正常',1.2);sfx.bell();return real}bq_hUi();return real*BQ_TS}
function bq_hOff(){bq_h=0;if(bq_el)bq_el.hidden=true}
function bq_hUi(){if(!bq_el){const e=bq_el=document.createElement('div');e.id='bqh';e.setAttribute('role','status');e.innerHTML='<style>#bqh{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 130px 46px #0a1238d9}#bqh[hidden]{display:none}#bqh>div{position:absolute;left:12px;top:max(126px,min(34vh,250px));display:flex;align-items:center;gap:9px;padding:5px 13px 5px 7px;border-radius:14px;background:var(--board);border:3px solid #ffd21f;line-height:1.15}#bqh svg{width:52px;height:52px;display:block}#bqh b{display:block;font-weight:400;font-size:20px;color:#ffd21f}#bqh span{font-size:15px;color:#fff}</style><div><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="#fff8e6" stroke="#b9793f" stroke-width="6"/><path d="M30 8v5M30 47v5M8 30h5M47 30h5" stroke="#2b1205" stroke-width="4"/><path d="M30 30 20 22" stroke="#2b1205" stroke-width="5" stroke-linecap="round"/><path id="bqk" d="M30 33V12" stroke="#d3140a" stroke-width="4" stroke-linecap="round"/></svg><p style="margin:0"><b>還沒下課！</b><span id="bqs"></span></p></div>';$('hud').prepend(e)}
 bq_el.hidden=false;const s=Math.ceil(bq_h);if(bq_el.s!=s){bq_el.s=s;$('bqs').textContent='按鍵變慢　'+s+' 秒';if(fight)tone(s%2?1500:1100,s%2?1500:1100,.05,.16,'square')}$('bqk').setAttribute('transform','rotate('+(BQ_HUSH-bq_h)*36+' 30 30)')}

/* 陰晴不定：每 10 秒換一種心情 */
Object.assign(EX,{bqA:{e:'wide',b:1.35,r:-.09,m:'shout',red:1.05,vein:1},bqH:{e:'happy',b:-.35,r:.14,m:'line',pale:.55,pc:'#ffe884',bq:(x,S)=>{const m=S*.77;for(const s of[-1,1]){x.fillStyle='rgba(255,90,90,.55)';x.beginPath();x.ellipse(S/2+s*S*.27,S*.65,S*.075,S*.05,0,0,7);x.fill()}x.fillStyle='#7a1a20';x.strokeStyle='#5a1a12';x.lineWidth=11;x.beginPath();x.moveTo(S*.31,m-26);x.quadraticCurveTo(S/2,m+6,S*.69,m-26);x.quadraticCurveTo(S/2,m+98,S*.31,m-26);x.fill();x.save();x.clip();x.fillStyle='#fffaf0';x.fillRect(S*.3,m-30,S*.4,34);x.restore();x.stroke()}},
 bqS:{e:'wide',b:-1,r:.24,m:'grit',sw:1,pale:.45,bq:(x,S)=>{for(const s of[-1,1]){const X=S*(.5+s*.175),Y=S*.49;x.fillStyle='#fffdf8';x.strokeStyle='#3a2018';x.lineWidth=11;x.beginPath();x.ellipse(X,Y,62,70,0,0,7);x.fill();x.stroke();x.strokeStyle='#e0402a';x.lineWidth=4;for(let i=0;i<7;i++){const a=i*.9+s;x.beginPath();x.moveTo(X+Math.cos(a)*56,Y+Math.sin(a)*62);x.lineTo(X+Math.cos(a+.18)*36,Y+Math.sin(a+.18)*40);x.stroke()}x.fillStyle='#17100e';x.beginPath();x.arc(X,Y,13,0,7);x.fill()}}},
 bqM:{e:'half',b:1.1,r:-.02,m:'line',pale:.62,pc:'#9a62d8',bq:(x,S)=>{const m=S*.75;for(const s of[-1,1]){const X=S*(.5+s*.165);x.fillStyle='#fff36a';x.beginPath();x.ellipse(X,S*.505,40,20,s*.2,0,7);x.fill();x.fillStyle='#2a0a3a';x.beginPath();x.ellipse(X,S*.505,8,19,0,0,7);x.fill()}x.fillStyle='#fffaf0';x.strokeStyle='#2a0a2a';x.lineWidth=11;x.beginPath();x.moveTo(S*.22,m-62);x.quadraticCurveTo(S/2,m+44,S*.78,m-62);x.quadraticCurveTo(S/2,m+128,S*.22,m-62);x.fill();x.save();x.clip();x.lineWidth=5;for(let i=1;i<12;i++){x.beginPath();x.moveTo(S*(.2+i*.05),m-60);x.lineTo(S*(.2+i*.05),m+90);x.stroke()}x.beginPath();x.moveTo(S*.22,m-62);x.quadraticCurveTo(S/2,m+82,S*.78,m-62);x.stroke();x.restore();x.stroke()}}});
function bq_face(f){const m=bq_m();return!m||['ko','pain','dizzy','shock'].includes(f)?f:m.f}
function bq_mood(k){const M=B.bqM;if(k===undefined){const L=[0,1,2,3].filter(i=>!M||i!=M.k);k=L[R()*L.length|0]}B.bqM={k,t:BQ_SEC,s:-1};bq_nx=clock+.8;const m=BQ_M[k],y=1.4+(B.gy||0);
 if(!bq_ic){bq_ic=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,toneMapped:false}));bq_ic.renderOrder=11;bq_ic.y=2.5}bq_ic.material.map=badgeT(m.g,m.c);bq_ic.material.needsUpdate=true;scene.add(bq_ic);
 toast('心情變成「'+m.n+'」：'+m.tx,1.8);pop(m.n+'！','#ffffff',[TS.x,2.2+(B.gy||0),TS.z],.5,[0,.4,0],1);boomP(TS.x,y,TS.z,m.c,{n:24,v:6,s:.22,al:1});octo(TS.x,y,TS.z,m.c,4.2,.45,1);ring2(TS.x,TS.z,m.c,6,.55);shake=Math.max(shake,.22);const n=[[90,60],[520,1040],[900,1800],[330,220]][k];tone(n[0],n[1],.4,.35,k==3?'sawtooth':'triangle');sfx.reveal()}
function bq_mTick(dt){if(D.id!='tut'||B.st=='dead')return;const M=B.bqM;
 if(!M){if(B.hp<HPMAX*BQ_AT&&!(B.stage>0)&&!(B.pr>0)&&!B.chain&&['move','rec','ready','press'].includes(B.st)){bq_wf=['bqA','bqH','bqS','bqM'];if(B.bo_b){startCine(SP.mood.cine,D.t);bq_mood()}else{B.q=[];B.keep=B.re=0;castSp('mood')}}return}
 if((M.t-=dt)<=0){bq_mood();return}const m=BQ_M[M.k],s=Math.ceil(M.t);if(s!=M.s){M.s=s;$('bname').innerHTML='導師　<span style="background:'+m.col+';color:#17201c;text-shadow:none;border-radius:9px;padding:0 9px">'+m.n+'｜'+m.tx+'</span>　'+s+' 秒'}
 if(M.t<1&&!M.w){M.w=1;tone(700,1100,.12,.2,'square');tone(700,1100,.12,.2,'square',.3);tone(700,1100,.12,.2,'square',.6)}
 for(let i=rate(dt,9);i--;){const a=R()*7;piece('gem',TS.x+Math.sin(a)*.5,rnd(.2,1.9)+(B.gy||0),TS.z+Math.cos(a)*.5,0,rnd(.8,1.8),0,rnd(.08,.16),rc(m.c),.6,-1,1)}
 // 壞笑：這 10 秒主動多放特技
 if(M.k==3&&!B.bo_b&&!B.chain&&clock>bq_nx&&['move','ready','press'].includes(B.st)&&sees(TS,P)){bq_nx=clock+3.4;B.q=[];B.keep=B.re=0;castSp('rain')}}
// 每格外觀（在表情之前）：頭頂圖示；施放徽章出現時往上讓位
function bq_pose(dt){const s=bq_ic;if(!s||!B.bqM)return;const t=B.bqM.t;s.y=damp(s.y,B.st=='cast'?3.5:2.55,10,dt);s.position.set(TS.x,s.y+gy(TS.x,TS.z)+.04*Math.sin(clock*4),TS.z);const q=.56*(t>BQ_SEC-.25?1+(t-BQ_SEC+.25)*3:1);s.scale.set(q,q,1);s.visible=B.st!='dead'&&(t>1||t*8%2<1.2)}

function bq_tick(dt){if(bq_sl>0){bq_sl-=dt;mRz=.45*Math.sin(clock*17)}bq_dTick(dt);bq_mTick(dt)}
// 可重複呼叫。半血變身時只收場上的東西；心情與「還沒下課」要留到戰鬥結束
function bq_reset(){bq_dEnd();bq_dw=0;bq_sl=0;if(fight&&mode=='play'&&B.st!='dead'&&B.hp>0&&php>0)return;bq_in.length=0;bq_wf=[];bq_hOff();bq_hu=0;bq_slc=0;B.bqB=0;if(bq_ic)scene.remove(bq_ic);if(B.bqM){B.bqM=null;$('bname').textContent=D.t+'　'+D.sub}}
Object.assign(SP,{
 desks:{dur:2.6,at:.5,cine:'桌椅排好',p:{},fire(){bq_dStart()}},
 clean:{dur:1.9,at:.6,cine:'去打掃',p:{},fire(d,h){bq_ct=clock;const n=h<=.5?4:3,a=face_();for(let i=0;i<n;i++){const b=a+(i-(n-1)/2)*1;bq_tool([0,1,2,0][i],TS.x+Math.sin(b)*2,TS.z+Math.cos(b)*2)}sfx.crash();toast('掃具來幫忙了！打幾下就會壞',1.6)}},
 hush:{dur:1.6,at:.5,cine:'我說下課了嗎',p:{},fire(){if(bq_hu)return;bq_hu=1;bq_h=BQ_HUSH;sfx.bell();tone(400,90,.9,.5,'triangle');octo(TS.x,1.4,TS.z,'ink',7,.7,1);ring2(TS.x,TS.z,'ink',12,.8);flash=.4;toast('還沒下課！動作變慢，按鍵要提早按',2)}},
 mood:{dur:1.5,at:.4,cine:'陰晴不定',p:{},fire(){bq_mood()}}
});
{const F={"civ":[["*stamp","> p p a","> r l","*vote","*protest"],["*vote *stamp3","*stamp3","*protest > H","*vote > a a","> g"],["*stamp","*vote","*protest"]],"eng":[["> i","*word > l r","*spell","*listen","*word *word"],["*past > a b a","*spell > i","*past > l r","*listen","> i *word a b"],["*spell","*listen","*past"]],"ear":[["*rock *rock *rock","*quake *rock","*plate > a b","> a b","*rock *boulder"],["*cosmos","*plate > a b","*quake *rock *rock","*plate *rock","*rock *rock *boulder","> x a H"],["*quake","*plate","*cosmos"]],"geo":[["*monsoon > a b","*rift","> k a","*rock *rock","*rift > H"],["*world > a b H","*monsoon *rock","*rift *rock","*world > c g","*rock *rock > c"],["*rift","*monsoon","*world"]],"che":[["*tube *tube","*tube","*states","*acid *tube","*mix","*tube *mix"],["*acid *mix","*states","*tube *tube *mix","*acid *tube","*tube *mix"],["*acid","*mix","*states"]],"his":[["*army","*pit > a","> a a","*army > l r","*fire > a"],["*fire *army","*pit > l r H","*army > d a","*fire > l r H","> d g"],["*pit","*army","*fire"]],"mat":[["*curve","> a A","*pyth","*root > s a","*curve > s a"],["*pyth > a A","*root > a A H","*curve > l r","*pyth *curve","> a A A H"],["*pyth","*root","*curve"]],"phy":[["*react","> j k c","*pend > l r","*pend","*equal"],["*giant > r l H","*react > j k g","*equal","*giant > j k c H","*pend *pend","*react > H"],["*giant","*react","*equal"]],"chi":[["*ink","> t","*ink > a b","*poem","*fall","*seven"],["*poem > f a b","*fall","*seven","> t f H","*ink *ink > g","*poem"],["*fall","*poem","*seven"]]},by=k=>BOSS.find(b=>b.id==k);for(const k in F){const b=by(k);[b.f1,b.f2,b.lines.s]=F[k]}by('geo').c2=by('geo').c2.map(q=>q.replace('*mount','*rift'));by('his').c2=by('his').c2.map(q=>q.replace('*arrows','*fire'));by('mat').c2=by('mat').c2.map(q=>q.replace('*iso','*curve'));by('phy').c2=by('phy').c2.map(q=>q.replace('*grav','*react'));by('che').c2=by('che').c2.map(q=>q.replace('*flask','*tube').replace('*pool','*mix'));const t=by('tut');t.f1.push('*desks l r X','*clean > l r X');t.f2.push('*desks w w l r X','*clean *blink l r X','*hush w w l r S X');for(const n of['protest','listen','past','plate','cosmos','monsoon','world','acid','states','pit','pyth','root','curve','giant','react','equal','seven','standup','taunt','busy','desks','clean','hush'])SP[n].v=n;SP.mood&&(SP.mood.v='mood');BQ_BORROW.push('plate','monsoon','pyth','curve','equal','seven')}
for(const k in BOSS)for(const L of[BOSS[k].f1,BOSS[k].f2,BOSS[k].c2])for(const q of L)for(const m of q.split(' '))if(m[0]=='*'&&m.length>1&&!SP[m.slice(1)])console.error('沒有這招 '+m);

/* ================================================================
   四種武器（wp_）：0 單手劍＝原本；1 雙刀；2 重劍；3 小刀
   d 秒數 h 命中時間點(比例) m 每一下倍率 dm 整把武器的傷害倍率（用 DPS 校正） w 佔老師「連砍上限」幾格 ex 命中後老師破綻至少延長幾秒 v 前踏速度
   ================================================================ */
const WPD=[null,
 {ck:'wp1',dm:1.07,rg:2.0,gd:1.4,dv:13,pr:1,bt:.24,seq:['雙','叉'],hit:['唰！','叉！'],tip:'。雙刀：完美格擋後會自動旋轉連斬',
  L:{d:.31,h:[.28,.5],m:.395,w:1,ex:.5,v:.9,hs:.03},H:{d:.58,h:[.42,.56],m:.87,w:1,ex:.62,v:1.3,hs:.07},
  PRE:{LL:{n:'銀閃',post:25},LH:{n:'纏流',heal:10},HL:{n:'雙潮',push:1,m:1.12},HH:{n:'狂瀾',m:1.33}},MID:{L:{n:'疾',m:1,d:.85},H:{n:'絞',m:1.25,d:1}},
  FIN:{LL:{n:'白帶千絲',d:1,h:[.12,.22,.32,.42,.52,.62,.72,.84],m:.47,w:5,post:35,k:'flurry',s:'f0',hs:.03},LH:{n:'雙帶剪浪',d:.8,h:[.56,.66],m:1.5,w:1.4,post:32,k:'leap',s:'f1',hs:.09},HL:{n:'銀環捲流',d:.76,h:[.36,.6],m:1.27,w:1.4,post:30,k:'spin',s:'f2',hs:.08},HH:{n:'白練斬月',d:1.12,h:[.45,.66],m:2.05,w:1.6,post:44,k:'moon',s:'f3',hs:.12}},
  AUTO:{n:'旋刃連斬',d:.72,h:[.2,.36,.52,.68],m:.46,w:1.8,post:20,k:'auto',s:'au',hs:.04,v:2.8,sp:1}},
 {ck:'wp2',dm:1.21,rg:2.65,gd:.6,dv:10.2,pr:1.3,bt:.56,seq:['重','劈'],hit:['轟！','轟！'],tip:'。重劍：按住重打可以蓄力，放開就揮出',
  L:{d:.66,h:[.44],m:1.5,w:1.45,ex:.62,v:.9,hs:.08},H:{d:1.08,h:[.52],m:3.05,w:1.65,ex:.98,v:1.1,hs:.14},CH:[{t:.35,m:1.35,w:1.25},{t:.85,m:1.85,w:1.6}],
  PRE:{LL:{n:'破浪',post:25},LH:{n:'蓄潮',heal:10},HL:{n:'逐鯨',push:1.25,m:1.1},HH:{n:'鎮海',m:1.33}},MID:{L:{n:'沉',m:1,d:.88},H:{n:'崩',m:1.25,d:1}},
  FIN:{LL:{n:'旗魚三連突',d:1.3,h:[.26,.5,.74],m:1.75,w:3,post:36,k:'flurry',s:'f0',hs:.08},LH:{n:'躍海劈山',d:1.15,h:[.6],m:4.3,w:2,post:42,k:'leap',s:'f1'},HL:{n:'怒海橫掃',d:1.08,h:[.5],m:3.65,w:2,post:38,k:'spin',s:'f2'},HH:{n:'一旗當千',d:1.55,h:[.6],m:5.7,w:2.4,post:52,k:'giant',s:'f3'}}},
 {ck:'wp3',dm:1.05,rg:1.8,gd:2.1,dv:14.8,pr:1,bt:.24,seq:['刺','射'],hit:['嗤！','咻！'],tip:'。小刀：重打是射出飛魚；普通防禦很弱，完美格擋會繞背爆擊',
  L:{d:.25,h:[.36],m:.6,w:.75,ex:.5,v:1.3,hs:.035},H:{d:.44,h:[.38],m:1.24,w:.9,ex:.6,v:.4,hs:.07,thr:1},
  PRE:{LL:{n:'掠影',post:25},LH:{n:'滑翔',heal:10},HL:{n:'逆風',push:1,m:1.12},HH:{n:'穿雲',m:1.33}},MID:{L:{n:'輕',m:1,d:.85},H:{n:'狠',m:1.25,d:1}},
  FIN:{LL:{n:'飛魚亂舞',d:.84,h:[.14,.28,.42,.56,.7,.86],m:.53,w:4.5,post:35,k:'flurry',s:'f0',hs:.03},LH:{n:'貼水一閃',d:.66,h:[.55],m:2.45,w:1.1,post:30,k:'dash',s:'f1',v:6.5},HL:{n:'迴游飛鏢',d:.74,h:[.36,.68],m:1.2,w:1.3,post:30,k:'spin',s:'f2',hs:.07,orb:1},HH:{n:'飛魚流星',d:.98,h:[.62],m:3.5,w:1.4,post:42,k:'leap',s:'f3'}},
  AUTO:{n:'繞背爆擊',d:.4,h:[.36],m:2.2,w:2,post:30,k:'crit',s:'au',hs:.16,v:.6,crit:1}},
 // 雙手重劍（草魚）：DPS 約 150（其他人 25～60），但整整慢一拍；gd 8＝普通格擋任何一下都破防。w 管破防、rw 管連砍上限
 {ck:'wp4',dm:2.78,rg:4.1,gd:8,dv:9.8,sp:.78,pr:1.35,seq:['甩','砸'],hit:['啪轟！','轟隆！'],tip:'。雙手重劍：揮得很慢，看準空檔先往後拉再甩；晚一點按格擋也來得及，多用側閃',
  L:{d:1,h:[.6],m:2.3,w:2.5,rw:1,ex:1.05,v:.7,hs:.13},H:{d:1.5,h:[.62],m:4.9,w:3,rw:1.3,ex:1.5,v:.8,hs:.2},
  PRE:{LL:{n:'撥草',post:30},LH:{n:'吞塘',heal:12},HL:{n:'推浪',push:1.5,m:1.1},HH:{n:'壓境',m:1.33}},MID:{L:{n:'厚',m:1,d:.9},H:{n:'蠻',m:1.25,d:1}},
  FIN:{LL:{n:'草魚三連甩',d:2.3,h:[.32,.58,.84],m:3.35,w:4.5,rw:3,post:60,k:'flurry',s:'f0',hs:.13},LH:{n:'翻塘重摔',d:1.75,h:[.64],m:8,w:3,rw:2,post:70,k:'leap',s:'f1',hs:.24},HL:{n:'大草原迴旋',d:1.7,h:[.56],m:7,w:3,rw:2,post:62,k:'spin',s:'f2',hs:.22},HH:{n:'鎮塘巨甩',d:2.15,h:[.66],m:11,w:3.4,rw:2.4,post:85,k:'giant',s:'f3',hs:.28}}},
 // 盾劍（比目魚）：每秒傷害是單手劍的一半（使用者指定）、慢一點，換來不會被破防
 {ck:'wp5',dm:.75,rg:1.95,gd:0,dv:11.5,sp:.88,pr:1.1,bt:.3,seq:['拍','撞'],hit:['啪！','砰！'],tip:'。盾劍：按住格擋不會被破防，紅光也只扣少量體力；傷害很低，擋住之後再打',
  L:{d:.44,h:[.42],m:.58,w:1,ex:.6,v:.9,hs:.04},H:{d:.78,h:[.5],m:1.25,w:1.15,ex:.72,v:1.2,hs:.08},
  PRE:{LL:{n:'伏沙',post:25},LH:{n:'潛底',heal:12},HL:{n:'推潮',push:1.4,m:1.08},HH:{n:'硬殼',m:1.28}},MID:{L:{n:'平',m:1,d:.88},H:{n:'扁',m:1.22,d:1}},
  FIN:{LL:{n:'連環盾拍',d:1.15,h:[.2,.4,.6,.8],m:.5,w:3.4,post:34,k:'flurry',s:'f0',hs:.04},LH:{n:'翻身蓋壓',d:1,h:[.58],m:2.7,w:1.4,post:38,k:'leap',s:'f1',hs:.12},HL:{n:'貼地迴旋',d:.92,h:[.38,.64],m:1.2,w:1.4,post:32,k:'spin',s:'f2',hs:.07},HH:{n:'沙底重撞',d:1.15,h:[.6],m:3.3,w:1.6,post:46,k:'dash',s:'f3',v:4.5,hs:.14}}}];
const wp_big=()=>wp_r()==2||wp_r()==4;let wpLag=0,wpLp=0; // 兩手握的大武器；草魚甩動時的拖尾角度
const WP_TR=[null,[.35,.42,.78,.92,.95,1],[.12,.06,.6,1,.86,.5],[0,.5,.42,.8,1,.9],[.1,.3,.05,.85,1,.45],[.4,.24,.08,1,.86,.5]];
var wpN=null,wpD=null,wpF=null,wpQ=null,wpH={},wpS=[],wpT2=null,wpIK=0,wpOr=null,wpLb=.3;
function wp_r(){return typeof ROLE=='undefined'?0:ROLE|0}
function wp_w(){return WPD[wp_r()]}
function wp_ck(){const w=wp_w();return w?w.ck:'me'}
function wp_rg(){const w=wp_w();return w?w.rg:1.5+held.len*.6}
function wp_gd(){const w=wp_w();return w?w.gd:1}
function wp_dv(){const w=wp_w();return w?w.dv:13}
function wp_rw(A){return A.nr?0:A.rw||1}
function wp_wd(A){return A.fin=='crit'?'爆擊！':wp_w().hit[A.heavy?1:0]}
function wp_sq(c,i){const w=wp_w();return w?wpS[i]?'蓄':w.seq[c=='L'?0:1]:c=='L'?'輕':'重'}
function wp_tip(){const w=wp_w();return w?w.tip:''}
function wp_out(){return !!wpF}
// 蓄力：任何一個按住的來源都算；全部放開才算放開
function wp_hold(on,c){if(!on&&!c){wpH={};return}if(on)wpH[c]=1;else delete wpH[c]}
const wp_held=()=>{for(const k in wpH)return true;return false};
// 換武器時的共用整理（G 的 setRole 最後會呼叫）
function wp_onRole(){wp_reset();wp_hold(0);wpS=[];drawSeq();const t=wp_w();$('hit').setAttribute('aria-label',['輕打','輕打：雙刀連砍','輕打：重劍揮砍','輕打：小刀快刺','輕打：橫甩草魚','輕打：盾牌拍擊'][wp_r()]);$('heavy').setAttribute('aria-label',['重打','重打：交叉斬','重打：按住可蓄力','重打：射出飛魚','重打：掄起草魚重砸','重打：舉盾衝撞'][wp_r()])}
function wp_reset(){wpN=wpD=wpQ=null;if(wpF){wpF=null;showFish()}if(wpT2){wpT2.h.length=0;wpT2.m.visible=false}}
function wp_stop(){wpN=null;if(wpD)wpD.no=1;if(wpF&&wpF.s=='orb')wpF.s='back'}

/* ---------- 出招 ---------- */
// 回傳 true＝這次按鍵由這裡處理掉了
function wp_press(k){const w=wp_w();if(!w)return false;if(wpD){wpQ={k,t:.8};return true}if(wpF&&wpF.s!='orb'){wpQ={k,t:5};return true}if(wp_r()==1)wpN=null;if(atk&&atk.auto)stopAtk();return false}
function wp_mk(C,o){const w=wp_w(),n=C.h.length,q=12/(7+held.pow*5),p=1/(.6+held.pow*.4);
 return{dur:C.d,hits:C.h,h:0,m:C.m*q*w.dm,post:(C.post||0)/n,rw:C.rw||C.w,ex:C.ex,v:C.v,hs:C.hs,pose:HM[0],wp:1,k0:C.s,n,push:.1*p,bt:w.bt,...o,...(o&&o.push?{push:o.push*p}:{})}}
function wp_begin(k){const w=wp_w(),r=wp_r();guard=false;guardT=9;if(wpF){wpQ={k,t:5};buf='';return} // 魚還沒回來：記住這一下，回到手上馬上出招
 if(seq.length>=5||seqT<=0){seq='';wpS=[]}const i=seq.length,pv=seq.slice(-1);seq+=k;buf='';swing=0;
 if(seq.length==5){const p=w.PRE[seq.slice(0,2)],q=w.MID[seq[2]],f=w.FIN[seq.slice(3)],n=f.h.length;
  atk=wp_mk(f,{fin:f.k,dur:f.d*q.d,heavy:f.k!='flurry',push:p.push||.35,ex:.62,heal:(p.heal||0)/n,orb:f.orb});atk.m*=(p.m||1)*q.m;atk.post+=(p.post||0)/n;atk.pf=Math.max(atk.post,40/n);if(f.k=='flurry'){atk.fl=1;atk.rw=(f.rw||f.w)/n;if(r==4)atk.heavy=true}
  toast(p.n+'・'+q.n+'・'+f.n,1.3);wp_sfx('fin',i,f)}
 else if(k=='L'){atk=wp_mk(w.L,{post:6*w.L.w/w.L.h.length,pf:19*w.L.w/w.L.h.length,k0:'L'+(i+(pv=='H'?1:0))%4});wp_sfx('L',i)}
 else{atk=wp_mk(w.H,{post:17*w.H.w/w.H.h.length,pf:26*w.H.w/w.H.h.length,heavy:1,push:.3,k0:'H'+(i+(pv=='H'?1:0))%2,thr:w.H.thr});if(w.CH){atk.ct=0;atk.lv=0}wp_sfx('H',i)}
 drawSeq()}
// 揮動的時間：重劍按住重打時停在高舉的位置蓄力
function wp_sw(dt){const A=atk;A.hold=false;if(A.ct===undefined||A.rel)return dt;const h=A.hits[0]-.17;if(swing<h)return Math.min(dt,(h-swing)*A.dur+1e-4);
 if(wp_held()&&A.ct<2.6&&mode=='play'){A.hold=true;A.ct+=dt;const C=WPD[2].CH,l=A.ct>=C[1].t?2:A.ct>=C[0].t?1:0;
  if(l>A.lv){A.lv=l;wpS[seq.length-1]=1;drawSeq();const p=[P.x-Math.sin(yaw)*.2,TP?1.75:1.5,P.z-Math.cos(yaw)*.2];if(l==1){tone(330,495,.16,.3,'triangle');octo(p[0],p[1],p[2],'wp2',1.7,.28,1);pop('蓄','#cfc8ff',[p[0],p[1]+.5,p[2]],.26,[0,.4,0],.5)}
   else{chime(987.8,.3,1);nz(.2,3000,6000,.5,{att:.05});octo(p[0],p[1],p[2],'gold',3,.4,1);ring2(P.x,P.z,'gold',4.6,.45);boomP(p[0],p[1],p[2],'gold',{n:16,v:4,s:.16,al:1});pop('蓄滿！','#ffd34d',[p[0],p[1]+.55,p[2]],.42,[0,.35,0],.9);flash=Math.max(flash,.35);shake=Math.max(shake,.12);toast('蓄滿了，放開！',.9)}}
  if((A.pt=(A.pt||0)-dt)<=0){A.pt=.05;const a=R()*7,q=1.1;piece('gem',P.x+Math.sin(a)*q,rnd(.2,1.2),P.z+Math.cos(a)*q,-Math.sin(a)*2.4,rnd(1.6,2.8),-Math.cos(a)*2.4,rnd(.06,.12),A.lv>1?rc('gold'):rc('wp2'),.42,0,1)}
  if((A.hz_=(A.hz_||0)-dt)<=0){A.hz_=.18;tone(90+A.lv*50+A.ct*50,110+A.lv*60+A.ct*60,.19,.12,'sawtooth')}
  return 0}
 A.rel=1;if(A.lv){const c=WPD[2].CH[A.lv-1];A.m*=c.m;A.rw*=c.w;A.pf*=c.w;A.post*=c.w;A.push*=1+.35*A.lv;A.hs=.12+.04*A.lv;A.bt=.3;nz(.3,160,900,1.2,{att:.1});tone(70,190,.25,.4,'sawtooth')}return dt}
// 每一下命中的瞬間；回傳 true＝不走近戰判定
function wp_strike(){const A=atk;if(!A||!A.wp)return false;A.nr=A.h>1&&!A.fl;
 if(A.fin=='giant'||A.lv>1){const x=P.x-Math.sin(yaw)*1.6,z=P.z-Math.cos(yaw)*1.6;boomP(x,.2,z,'rock',{n:12,v:4.5,up:6,s:.2,sh:'rock'})}
 if(A.thr){wp_throw(A);return true}if(A.orb&&A.h==1)wp_orbit();return false}
// 重劍：輕打揮到一半，被小招打到只扣血、不會被打斷（每一刀一次；紅光、重擊、連鎖都不算）
function wp_armor(dmg,kind){if(wp_r()!=2||!atk||!atk.wp||atk.heavy||atk.fin||atk.ar||B.chain||dmg>13||(kind!='w'&&kind!='p'))return false;atk.ar=1;hitMe(dmg);inv=Math.max(inv,.12);shake=Math.max(shake,.2);hurt=.25;sfx.hurt(false);const p=eye(.5,-.1);boomP(p[0],p[1],p[2],'wp2',{n:9,v:3.6,s:.15,sh:'shard'});pop('硬扛！','#cfc8ff',[p[0],p[1]+.5,p[2]],.28,[0,.5,0],.7);return true}

/* ---------- 完美格擋之後 ---------- */
function wp_par(t){const w=wp_w();if(!w)return t;if(guardT<.05&&fight){if(w.AUTO){if(dst()<(wp_r()==3?3.4:3.1))wpN={t:wp_r()==3?.05:.1,w:.7};}else if(w.pr>1&&!B.bo_b)pop('震退！','#cfc8ff',[TS.x,2.35,TS.z],.36,[0,.4,0],.8)}return t*w.pr}
const wp_open=()=>fight&&!fly&&!lev&&!dash&&stunT<=0&&cineT<=0&&(B.st=='rec'&&B.pr>0||B.st=='stagger');
function wp_auto(){const w=wp_w();if(wpF){wpF=null;showFish()}guard=false;guardT=9;seq='';seqT=0;buf='';wpS=[];swing=0;atk=wp_mk(w.AUTO,{fin:w.AUTO.k,heavy:wp_r()==3,push:.2,ex:.62,auto:1,sp:w.AUTO.sp,crit:w.AUTO.crit});atk.pf=26*w.AUTO.w/w.AUTO.h.length;drawSeq();toast(w.AUTO.n+'！',.9);wp_sfx('auto',0)}
// 能不能站：不在牆裡、不在固定障礙裡、旁邊沒有桌椅
function wp_free(x,z){if(inWall(x,z))return false;for(const b of [...blocks,...dyn])if(Math.abs(x-b[0])<b[2]+.3&&Math.abs(z-b[1])<b[3]+.3)return false;return true}
function wp_clear(x,z){if(!wp_free(x,z))return false;for(const p of props){if(Math.abs(p.b.position.x-x)>1.6||Math.abs(p.b.position.z-z)>1.6)continue;if(near(p,x,z)<.32)return false}for(const k of kids)if(!(k.down>0)&&Math.hypot(k.x-x,k.z-z)<.5)return false;return true}
// 沿著老師外圈繞：兩個方向都試，挑能繞最遠又有空位的角度；繞不過去就原地刺
function wp_blink(){const a0=Math.atan2(P.x-TS.x,P.z-TS.z),r0=Math.max(1.25,dst()),r1=1.3;let best=0;for(const s of R()<.5?[1,-1]:[-1,1])for(let i=1;i<=20;i++){const u=i/20,a=a0+s*PI*u,r=r0+(r1-r0)*Math.min(1,u*2);const x=TS.x+Math.sin(a)*r,z=TS.z+Math.cos(a)*r;if(!wp_free(x,z))break;if(u>Math.abs(best)&&u>=.55&&wp_clear(TS.x+Math.sin(a)*r1,TS.z+Math.cos(a)*r1))best=s*u}
 if(!best){wp_auto();return}KV.x=KV.z=0;seated=false;wpD={t:0,d:.27+.17*Math.abs(best),a0,da:best*PI,r0,r1};guard=false;guardT=9;stopAtk();wpD.no=0;sfx.dodge();nz(.3,1200,5200,.6,{att:.08});octo(P.x,1.1,P.z,'wp3',2,.3,1);puffs(P.x,.2,P.z,4,.5)}
function wp_blinkT(dt){const D_=wpD;D_.t+=dt;const u=Math.min(1,D_.t/D_.d),e=u*u*(3-2*u),a=D_.a0+D_.da*e,r=D_.r0+(D_.r1-D_.r0)*Math.min(1,e*2),x=TS.x+Math.sin(a)*r,z=TS.z+Math.cos(a)*r;
 if(!wp_free(x,z)){wpD=null;if(!D_.no&&wp_open())wp_auto();return}
 pvx=dt>0?(x-P.x)/dt:0;pvz=dt>0?(z-P.z)/dt:0;P.x=x;P.z=z;KV.x=KV.z=0;inv=Math.max(inv,.12);yaw=turn(yaw,Math.atan2(P.x-TS.x,P.z-TS.z),15*dt);
 for(let i=0;i<2;i++)piece('gem',P.x+rnd(-.2,.2),rnd(.3,1.5),P.z+rnd(-.2,.2),-pvx*.12,rnd(-.3,.6),-pvz*.12,rnd(.07,.16),rc('wp3'),.36,0,1);
 if(u>=1){wpD=null;inv=Math.max(inv,.1);if(!D_.no&&wp_open())wp_auto()}}

/* ---------- 飛魚：射出去、打中或到底就飛回手上 ---------- */
const wpV=new T.Vector3(),wpQn=new T.Quaternion(),wpQ2=new T.Quaternion(),wpX=new T.Vector3(1,0,0);
function wp_aim(rg){let b=99,r=null;for(const k of [tea,...mobs,...kids]){if(k.down>0||k.st=='up'||k==tea&&(after||fight&&B.st=='hop'||TS.s=='stun'&&!fight||B.st=='dead'))continue;const x=k.g.position.x-P.x,z=k.g.position.z-P.z,d=Math.hypot(x,z)||.01,c=(-x*Math.sin(yaw)-z*Math.cos(yaw))/d;if(d>rg||c<.86||ray(P.x,P.z,x/d,z/d,d)<d-.3)continue;const v=d-c*3-(k==tea&&fight?4:k.mob?3.2:fight?-20:0);if(v<b){b=v;r={k,x:x/d,z:z/d,d}}}return r}
function wp_take(s){const m=fishM[cur.id],sc=m.scale.x*(TP?me.g.scale.x:1);m.removeFromParent();scene.add(m);m.scale.setScalar(sc);wpF={s,m,t:0,sc,d:0,hit:null};return wpF}
function wp_throw(A){const t=wp_aim(11.5),f=wp_take('out'),a=yaw+PI;f.dx=t?t.x:Math.sin(a);f.dz=t?t.z:Math.cos(a);f.x=P.x+f.dx*.45;f.z=P.z+f.dz*.45;f.y=1.2+gy(P.x,P.z);f.mx=t?Math.min(12,t.d+1.4):9.5;f.A={...A,nr:0};f.k=t&&t.k;meFx(A);blast(1.1,.6,3,1,2);f.mu=typeof ge_hit=='function'&&ge_hit(A);if(!f.mu&&typeof bq_smash=='function')bq_smash(A);nz(.28,1800,5200,.7,{att:.04});tone(900,1900,.16,.16,'triangle');seqT=.9}
function wp_orbit(){const f=wp_take('orb');f.a=yaw+PI;f.x=P.x;f.z=P.z;f.y=1.05;nz(.6,1200,3600,.6,{att:.2,pan:-.5})}
function wp_fHit(k,d){const f=wpF,A={...f.A};A.m*=d>2.5?clamp(1-(d-2.5)*.1,.4,1):1;A.far=d>3.2;f.s='back';
 if(k==tea&&fight&&B.stage>0&&d>3.2&&(!['aim','rec','stagger'].includes(B.st)||(B.row||0)+.5>=3)){sfx.clang();pop('鏘！','#dfe8ee',[f.x,1.6,f.z],.3,[0,.4,0],.5);boomP(f.x,f.y,f.z,'wp3',{n:6,v:3,s:.12});return}
 hitOne(k,A)}
function wp_fly(dt){const f=wpF,m=f.m;f.t+=dt;if(mode!='play'||!held){wpF=null;showFish();return}if(m.parent!==scene)scene.add(m);m.scale.setScalar(f.sc);const y0=1.15+gy(P.x,P.z);
 if(f.s=='orb'){if(!atk||!atk.orb){f.s='back'}else{const u=clamp((swing-atk.hits[0])/.42,0,1),a=f.a+PI*4*u,r=.7+.9*Math.sin(PI*Math.min(1,u*1.05+.02));f.x=P.x+Math.sin(a)*r;f.z=P.z+Math.cos(a)*r;f.y=y0;f.dx=Math.cos(a);f.dz=-Math.sin(a);if(u>=1)f.s='back'}}
 else if(f.s=='out'){const v=25*dt,n=Math.max(1,Math.ceil(v/.25));for(let i=0;i<n&&f.s=='out';i++){f.x+=f.dx*v/n;f.z+=f.dz*v/n;f.d+=v/n;
   if(!f.mu)for(const k of f.k==tea&&fight?[tea,...mobs]:[tea,...mobs,...kids]){if(k.down>0||k.st=='up'||k==tea&&(after||fight&&B.st=='hop'||B.st=='dead'||TS.s=='stun'&&!fight))continue;const p=k.g.position;if(Math.hypot(p.x-f.x,p.z-f.z)<(k==tea?.6:.42)){wp_fHit(k,Math.hypot(p.x-P.x,p.z-P.z));if(!wpF)return;break}}
   if(f.s=='out'){if(inWall(f.x+f.dx*.25,f.z+f.dz*.25)){f.s='back';sfx.clang();boomP(f.x,f.y,f.z,'wp3',{n:7,v:3,s:.12})}else if(f.d>f.mx)f.s='back'}}}
 // 游回來：先在空中轉身，再左右擺尾、一路冒泡泡游回手上
 if(f.s=='back'){if(!f.b){f.b=.001;f.sw=R()<.5?1:-1;f.sx=f.sy=0;f.ha=Math.atan2(f.dx,f.dz);sfx.bub()}f.b+=dt;const x=P.x-f.x,z=P.z-f.z,d=Math.hypot(x,z)||.01,v=Math.min(7,2.5+f.b*8)*dt;f.y+=(y0-f.y)*Math.min(1,dt*6);
  if(d<v+.45||f.b>4.5){wpF=null;showFish();sfx.bub();nz(.07,1600,700,.4);if(TP)octo(P.x,y0,P.z,'wp3',1.1,.2,1);if(atk&&atk.thr&&swing>.6){atk=null;swing=-1}seqT=Math.max(seqT,.75);return}
  f.ha=turn(f.ha,Math.atan2(x,z),(9+f.b*22)*dt);const w=clamp(f.b*5,0,1),h=f.b<.22?w:1,ux=x/d,uz=z/d;f.dx=Math.sin(f.ha);f.dz=Math.cos(f.ha);f.x+=(ux*h+f.dx*(1-h))*v;f.z+=(uz*h+f.dz*(1-h))*v;
  const near=Math.min(1,d/1.4),a=f.b*11;f.sx=Math.sin(a)*.3*near*f.sw*w;f.sy=Math.sin(a*.5)*.13*near;m.position.set(f.x+uz*f.sx,f.y+f.sy,f.z-ux*f.sx);
  // 頭朝前進方向，身體跟著尾巴左右扭，轉身時側傾
  m.quaternion.setFromAxisAngle(wpV.set(0,1,0),f.ha-PI/2+Math.cos(a)*.5*near*f.sw).multiply(wpQ2.setFromAxisAngle(wpX,Math.sin(a)*.3+(1-w)*1.1)).multiply(wpQ2.setFromAxisAngle(wpV.set(0,0,1),Math.cos(a*.5)*.16));m.tail.rotation.y=Math.sin(clock*38)*.95;
  if((f.bt=(f.bt||0)-dt)<0){f.bt=.055;pop('●',R()<.5?'#d9f6ff':'#8fe6ff',[m.position.x-f.dx*.2,m.position.y+rnd(-.05,.08),m.position.z-f.dz*.2],rnd(.035,.08),[rnd(-.2,.2),rnd(.5,1.1),rnd(-.2,.2)],.7)}
  if((f.rt=(f.rt||.1)-dt)<0){f.rt=.2;octo(m.position.x-f.dx*.25,m.position.y,m.position.z-f.dz*.25,'water',.7,.3,1)}seqT=Math.max(seqT,.75);return}
 seqT=Math.max(seqT,.75);const vy=f.s=='out'?Math.sin(Math.min(1,f.d/Math.max(1,f.mx))*PI)*.22:0;m.position.set(f.x,f.y+vy,f.z);wpV.set(f.dx,0,f.dz).normalize();wpQn.setFromUnitVectors(wpX,wpV);if(f.s=='out')wpQ2.setFromAxisAngle(wpX,f.t*26);else wpQ2.setFromAxisAngle(wpV.set(0,0,1),f.t*24);m.quaternion.copy(wpQn).multiply(wpQ2);
 for(let i=rate(dt,60);i--;)piece('gem',f.x+rnd(-.08,.08),f.y+rnd(-.08,.08),f.z+rnd(-.08,.08),-f.dx*2,rnd(-.3,.5),-f.dz*2,rnd(.05,.11),rc('wp3'),.3,0,1)}

/* ---------- 每格 ---------- */
function wp_tick(dt){if(wpT2)wp_tr2();if(!wp_r()){if(wpF)wp_reset();return}
 if(wpQ&&(wpQ.t-=dt)<=0)wpQ=null;if(mode!='play'||!held){if(wpF||wpD||wpN)wp_reset();return}
 if(wpF)wp_fly(dt);
 if(wpD)wp_blinkT(dt);else if(wpN){if(!wp_open()||php<=0){if(!MP||php<=0||(wpN.w-=dt)<=0)wpN=null}else if((wpN.t-=dt)<=0){wpN=null;if(!atk)wp_r()==3?wp_blink():wp_auto()}}
 if(wpQ&&!wpF&&!wpD&&(!atk||atk.thr&&swing>.6)&&!dash&&stunT<=0&&!guard&&guardT>.2){const k=wpQ.k;wpQ=null;wp_begin(k)}}

/* ---------- 音效 ---------- */
function wp_sfx(t,i,f){const r=wp_r(),p=i%2?.35:-.35;
 if(t=='fin'){sfx.fin(f.k);if(f.k=='moon'){nz(.45,500,3200,.8,{att:.2,pan:-.4});nz(.45,3200,500,.8,{att:.1,at:.28,pan:.4})}if(f.k=='dash'){nz(.4,600,5200,.8,{att:.22});tone(500,1500,.25,.2,'triangle')}}
 if(r==1){if(t=='L'){nz(.12,1500+i*120,3600,.45,{att:.03,pan:p});nz(.12,1900+i*120,4300,.4,{att:.03,at:.07,pan:-p});tone(1900,2500,.07,.05,'triangle',.05)}if(t=='H'){nz(.26,900,3400,.65,{att:.14,pan:-.5});nz(.26,1100,3900,.6,{att:.14,at:.07,pan:.5});tone(420,840,.2,.12,'triangle')}if(t=='auto')for(let q=0;q<4;q++)nz(.14,1300+q*300,4200,.5,{att:.05,at:.08+q*.11,pan:q%2?.6:-.6})}
 if(r==2){if(t=='L'){nz(.42,150,700,1,{att:.2,pan:p});tone(62,120,.32,.3,'triangle')}if(t=='H'){nz(.62,110,560,1.15,{att:.36});tone(48,120,.5,.36,'triangle')}}
 if(r==4)wp_s4(t);
 if(r==5){if(t=='L'){nz(.2,260,1100,.7,{att:.07,pan:p});tone(110,190,.14,.16,'triangle')}if(t=='H'){nz(.36,160,800,.95,{att:.2});tone(70,150,.3,.28,'triangle')}}
 if(r==3){if(t=='L'){nz(.09,2600+i*200,5600,.42,{att:.025,pan:p*.6});tone(1300+i*90,2100,.05,.05,'triangle')}if(t=='H'){nz(.14,900,2600,.4,{att:.09});tone(500,760,.12,.12,'triangle')}if(t=='auto'){nz(.2,1800,6200,.7,{att:.09});chime(1480,.16,.6)}}}
 // 草魚：先低沉的拉風聲，慢一拍才甩出來
function wp_s4(t){const a=atk?atk.dur*(atk.hits[0]-.16):.5,n=atk?atk.hits.length:1;tone(52,38,a*.9,.22,'triangle');for(let i=0;i<n;i++){const q=atk?atk.dur*(atk.hits[i]-.15):a;nz(t=='L'?.42:.6,120,620,1.25,{att:.18,at:q,pan:i%2?-.35:.35});tone(46,130,.4,.4,'triangle',q)}}
function wp_hitS(A){const r=wp_r();if(r==5){tone(150,60,A.heavy?.24:.12,.5);nz(.1,1400,300,.7)}if(r==4){tone(54,20,A.heavy?.7:.42,.9);nz(.28,220,60,1.2,{type:'lowpass'});nz(.12,900,300,.5);sfx.splash()}if(r==1)nz(.07,5200,3000,.45,{pan:A.nr?.3:-.3});if(r==2){tone(66,26,A.heavy?.5:.28,.75);nz(.2,260,80,1,{type:'lowpass'})}if(r==3){nz(.05,6400,4200,.5);tone(1500,700,.06,.1,'triangle')}if(A.crit){chime(1318.5,.3,1);nz(.25,2400,200,1.1)}}

/* ---------- 刀光：各武器不同色與形狀（沿用墨筆漸層） ---------- */
const wpBx=()=>gm('wpstk',()=>{const g=new T.PlaneGeometry(2,.5);g.translate(.6,0,0);return g});
// 直線墨筆（刺擊、射出）
function wp_streak(x,y,z,a,k,l,w,life,v=0){for(const q of[0,PI/2]){const m=new T.Mesh(wpBx(),tMat(brushT(k),1));m.rotation.order='YXZ';m.rotation.set(q,a-PI/2,0);m.position.set(x,TP?y:y+.28,z);m.renderOrder=6;fxAdd(m,life,l*.7,l,1,v?[Math.sin(a)*v,0,Math.cos(a)*v]:undefined);m.scale.y*=w}}
function wp_fx(A){const r=wp_r();if(!r||!A.wp)return false;const w=WPD[r],k=A.crit||A.lv>1?'gold':w.ck,a=yaw+PI,sx=Math.sin(a),sz=Math.cos(a),y=1.05+hop+gy(P.x,P.z),n=A.h-1,f=A.fin,F=(q,h=y)=>[P.x+sx*q,h,P.z+sz*q],j=+(A.k0||'0').slice(-1)||0;
 if(r==1){if(f=='auto'){moon(P.x,y+.1*(n-1.5),P.z,a+n*1.6,(n%2?.16:-.16),1.35,k,.26,(n%2?-1:1)*9);if(!n)ring2(P.x,P.z,k,4,.4);return true}
  if(f=='spin'){for(let i=0;i<4;i++)moon(P.x,y-.18+i*.12,P.z,a+i*1.57+n,0,1.5,k,.34,n?9:-9);ring2(P.x,P.z,k,5,.45);return true}
  if(f=='moon'){const q=F(.35,y+.1);moon(q[0],q[1],q[2],a,n?PI/2+.5:PI/2-.5,2,k,.4,n?5:-5);ring2(P.x+sx*1.3,P.z+sz*1.3,k,n?5:3.4,.45);boomP(P.x+sx*1.3,.6,P.z+sz*1.3,k,{n:12,v:5,s:.2,al:1});return true}
  const ro=f=='flurry'?rnd(-1.3,1.3):A.heavy?(n?-.82:.82):j==2?(n?1.1:-1.1):j==3?(n?.95:-.95)*(-1):(n?-.4:.4)*(j%2?-1:1),s=f=='leap'?1.75:A.heavy?1.5:f?1.15:1.12;moon(P.x+sx*.2,y,P.z+sz*.2,a,ro,s,k,A.heavy?.3:.17,(n?-1:1)*(A.heavy?5:7));if(A.heavy&&n)ring2(P.x+sx,P.z+sz,k,f?4.6:2.6,.35);return true}
 if(r==2){const X=P.x+sx*1.7,Z=P.z+sz*1.7,hv=A.heavy,g=1+.18*(A.lv||0);
  if(f=='flurry'||!f&&!hv&&j==2){const q=F(.5,y+.15);wp_streak(q[0],q[1],q[2],a,k,1.5,.85,.26,5);octo(P.x+sx*2,y+.1,P.z+sz*2,k,1.7,.24,1);for(let i=0;i<7;i++)piece('shard',P.x+sx*.8,y,P.z+sz*.8,sx*rnd(6,12)+rnd(-1,1),rnd(-.5,1),sz*rnd(6,12)+rnd(-1,1),rnd(.12,.22),rc(k),.28,0,1);return true}
  if(f=='spin'){for(let i=0;i<3;i++)moon(P.x,y,P.z,a+i*2.1,0,2.35,k,.42,-7);moon(P.x,y,P.z,a+1,0,1.6,'gold',.32,-9);ring2(P.x,P.z,k,7.4,.6);boomP(P.x,.2,P.z,'rock',{n:14,v:6,up:3,s:.18,sh:'rock'});return true}
  const vert=f||hv&&j%2==0||j==3,q=F(.45,y+(vert?.25:0));moon(q[0],q[1],q[2],a,vert?PI/2-.1:(j%2?.26:-.26),(f?2.5:hv?2.1:1.75)*g,k,f||hv?.42:.32,(j%2?-1:1)*3);if(hv||f)moon(q[0],q[1],q[2],a,vert?PI/2+.12:(j%2?.4:-.4),1.5*g,A.lv>1?'wp2':'gold',.3,(j%2?-1:1)*3);
  if(hv||f){ring2(X,Z,k,(f=='giant'?7.6:f?6:4.2)*g,.5);boomP(X,.2,Z,k,{n:f?24:14,v:5,up:6,s:.24,al:1});boomP(X,.15,Z,'rock',{n:f?10:6,v:4,up:4.5,s:.17,sh:'rock'})}return true}
 // 草魚：又大又厚的弧，跟著水花和碎石
 if(r==4){const X=P.x+sx*2.6,Z=P.z+sz*2.6,hv=A.heavy,d=j%2?-1:1;
  if(f=='spin'){for(let i=0;i<4;i++)moon(P.x,y-.1+i*.1,P.z,a+i*1.57,0,3.3-i*.25,i==3?'water':k,.55,-6);ring2(P.x,P.z,k,10,.7);boomP(P.x,.2,P.z,'rock',{n:18,v:8,up:3,s:.22,sh:'rock'})}
  else{const vert=f=='leap'||f=='giant'||!f&&hv&&j%2==0,q=F(.5,y+(vert?.3:0)),D_=f=='flurry'?(n%2?-1:1):d;for(let i=0;i<3;i++)moon(q[0],q[1]+(vert?0:i*.09-.09),q[2],a,vert?PI/2-.12*i:D_*(.14+.1*i),(f&&f!='flurry'?3.5:hv?3.1:2.7)-i*.4,i==2?'water':k,.44+(hv?.08:0),D_*(4-i));
   if(hv||f){ring2(X,Z,k,f=='giant'?10:7,.6);boomP(X,.15,Z,'rock',{n:f?16:9,v:5.5,up:6,s:.24,sh:'rock'})}boomP(X,.5,Z,'water',{n:hv?18:9,v:5,up:5,s:.18})}
  puffs(X,.2,Z,hv?9:4,1);shake=Math.max(shake,f?.45:hv?.32:.16);return true}
 // 盾劍：扁平的拍擊，圓圓的衝擊波
 if(r==5){const hv=A.heavy,X=P.x+sx*1.3,Z=P.z+sz*1.3,q=F(.4,y+(j==2?.15:0)),d=j%2?-1:1;
  if(f=='spin'){for(let i=0;i<3;i++)moon(P.x,y-.1+i*.1,P.z,a+i*2.1+n,0,1.65,k,.34,n?8:-8);ring2(P.x,P.z,k,4.8,.45);return true}
  if(f=='leap')moon(q[0],q[1]+.2,q[2],a,PI/2,1.9,k,.34,4);else if(!hv||f=='flurry')moon(q[0],q[1],q[2],a,f?rnd(-.7,.7):d*.3,1.2,k,.2,(d)*5);
  if(hv||f){octo(X,y,Z,k,f=='flurry'?1.5:f?3:2.2,.28,1);if(f!='flurry'){ring2(X,Z,k,f?5:3,.4);boomP(X,.2,Z,'sand',{n:f?16:8,v:4.5,up:4,s:.17})}}return true}
 // 小刀
 if(A.thr){const q=F(.4,1.2+gy(P.x,P.z));wp_streak(q[0],q[1],q[2],a,k,.95,.45,.2,9);octo(P.x+sx*.8,q[1],P.z+sz*.8,k,1.1,.2,1);return true}
 if(f=='spin'){moon(P.x,y,P.z,a+n*2,0,1.7,k,.34,-10);moon(P.x,y+.05,P.z,a+n*2+PI,0,1.7,k,.34,-10);ring2(P.x,P.z,k,4.6,.42);return true}
 if(f=='leap'){const q=F(.6,y+.2);for(let i=0;i<3;i++){const b=a+(i-1)*.3;wp_streak(q[0]+Math.sin(b)*.2,1.1-i%2*.2,q[2]+Math.cos(b)*.2,b,k,1.2,.5,.3,5)}moon(q[0],q[1],q[2],a,PI/2,1.7,k,.32,4);ring2(P.x+sx*1.3,P.z+sz*1.3,k,5,.45);boomP(P.x+sx*1.3,.25,P.z+sz*1.3,k,{n:18,v:5,up:6,s:.2,al:1});return true}
 if(f=='dash'||f=='crit'){const q=F(-.4,y+.08);wp_streak(q[0],q[1],q[2],a,k,2,.4,.32,6);moon(P.x+sx*.4,y,P.z+sz*.4,a,f=='crit'?-.9:.2,1.5,k,.28,6);octo(P.x+sx*1.2,y,P.z+sz*1.2,k,2.3,.28,1);return true}
 {const b=a+(f?rnd(-.35,.35):0),q=F(.35,y+(f?rnd(-.25,.3):j==3?.2:.05));if(!f&&j%2)moon(P.x+sx*.25,y,P.z+sz*.25,a,j==1?.5:-.7,.85,k,.14,(j==1?-1:1)*9);else wp_streak(q[0],q[1],q[2],b,k,.72,.42,.15,6);return true}}

/* ---------- 第三人稱姿勢 ----------
   主手 g=[身體轉,前後彎,手抬,橫擺,手肘,手腕]；副手 o=[手抬,橫擺,手肘,手腕]；每招＝[蓄力, 第1下, 第2下…] */
const WPP=[null,
 {idle:{g:[-.12,.07,-.75,-.2,-.8,.15],o:[-.95,.16,-.8,.15]},guard:{g:[.02,-.03,-1.4,.45,-.95,.7],o:[-1.4,-.45,-.95,.7]},
  L0:[{g:[-.6,0,-1.6,-1.25,-.6,1],o:[-1.15,.7,-1.1,.7]},{g:[.4,.1,-1.45,.6,-.1,1.35],o:[-1.6,1.2,-.6,1]},{g:[-.45,.13,-1.1,-.9,-.5,1.2],o:[-1.4,-.55,-.1,1.35]}],
  L1:[{g:[.6,0,-1.15,-.7,-1.1,.7],o:[-1.6,1.25,-.6,1]},{g:[-.4,.1,-1.6,-1.2,-.6,1],o:[-1.45,-.6,-.1,1.35]},{g:[.45,.13,-1.4,.55,-.1,1.35],o:[-1.1,.9,-.5,1.2]}],
  L2:[{g:[-.35,.3,.3,-.45,-.3,1.2],o:[-.5,.3,-1.1,.8]},{g:[.3,-.12,-2.5,.05,-.1,1.2],o:[.3,.45,-.3,1.2]},{g:[-.3,-.14,-2.2,-.7,-.4,1],o:[-2.5,-.05,-.1,1.2]}],
  L3:[{g:[-.3,-.2,-2.8,-.35,-.6,.7],o:[-2.0,.5,-1,.7]},{g:[.35,.3,-.9,.25,0,1.35],o:[-2.8,.35,-.6,.7]},{g:[-.35,.34,-.5,-.6,-.2,1.3],o:[-.9,-.25,0,1.35]}],
  H0:[{g:[0,-.24,-2.75,-.6,-.5,.7],o:[-2.75,.6,-.5,.7]},{g:[.42,.3,-1,.5,0,1.35],o:[-2.6,.8,-.5,.8]},{g:[-.2,.42,-.6,-.75,0,1.35],o:[-.95,-.5,0,1.35]}],
  H1:[{g:[0,.05,-1.55,-1.4,-.4,1.2],o:[-1.55,1.4,-.4,1.2]},{g:[.35,.22,-1.5,.5,-.15,1.35],o:[-1.5,.9,-.4,1.2]},{g:[-.1,.3,-1.05,-1.2,0,1.4],o:[-1.4,-.4,-.15,1.35]}],
  f0:[{g:[-.4,.1,-1.6,-1.1,-.6,1],o:[-1.1,.7,-1.1,.7]}],
  f1:[{g:[0,-.32,-2.95,-.55,-.4,.7],o:[-2.95,.55,-.4,.7]},{g:[.3,.45,-.95,.45,0,1.35],o:[-1.6,.6,-.2,1.2]},{g:[0,.5,-.55,-.9,0,1.35],o:[-.55,.9,0,1.35]}],
  f2:[{g:[-.7,.1,-1.5,-1.2,-.4,1.2],o:[-1.4,.4,-.8,1]},{g:[.2,.1,-1.5,-1.35,0,1.45],o:[-1.5,1.35,0,1.45]},{g:[.4,.16,-1.4,-1.3,0,1.45],o:[-1.4,1.3,0,1.45]}],
  f3:[{g:[-.5,.42,.5,-.5,-.2,1.25],o:[.5,.5,-.2,1.25]},{g:[.4,-.22,-2.7,-.2,-.1,1.25],o:[.1,.6,-.3,1.2]},{g:[-.3,.48,-.7,-.55,0,1.35],o:[-.95,-.3,0,1.35]}],
  au:[{g:[-.5,.1,-1.5,-1.2,-.3,1.3],o:[-1.4,.9,-.5,1.2]},{g:[0,.12,-1.5,-1.35,0,1.45],o:[-1.5,1.35,0,1.45]}]},
 {ik:1,idle:{g:[-.2,.09,-.72,.16,-.6,.3]},guard:{g:[.25,-.04,-1.2,.42,-1.05,-.42]},
  L0:[{g:[-.72,-.08,-2.2,-.45,-.8,.7]},{g:[.6,.28,-1.05,.42,-.1,1.4]}],L1:[{g:[.72,.05,-1.25,.62,-.7,1.05]},{g:[-.6,.2,-1.3,-.6,-.05,1.4]}],
  L2:[{g:[-.55,-.1,-.62,.02,-1.75,1.75]},{g:[.42,.26,-1.82,.2,-.05,1.55]}],L3:[{g:[.35,.42,-.2,.2,-.3,1.2]},{g:[-.25,-.16,-2.45,.1,-.05,1.3]}],
  H0:[{g:[-.1,-.34,-2.6,.16,-.45,.45]},{g:[0,.56,-.75,.18,0,1.4]}],H1:[{g:[-1.05,-.02,-1.6,-.3,-.75,1.05]},{g:[.95,.3,-1.2,.5,-.05,1.45]}],
  f0:[{g:[-.6,-.1,-.62,.02,-1.75,1.75]},{g:[.42,.28,-1.84,.2,-.05,1.55]}],
  f1:[{g:[0,-.38,-2.7,.16,-.45,.4]},{g:[0,.6,-.7,.18,0,1.4]}],f2:[{g:[-1.05,.05,-1.5,-.32,-.7,1.15]},{g:[.55,.24,-1.35,.15,0,1.5]}],f3:[{g:[-.15,-.42,-2.7,.16,-.4,.5]},{g:[0,.66,-.62,.18,0,1.4]}]},
 {idle:{g:[.3,.14,-1.05,.02,-1.15,-1.45],o:[-1.0,.1,-1.25]},guard:{g:[.35,-.02,-1.5,.5,-1.2,-.55],o:[-.6,.35,-1.2]},
  L0:[{g:[-.45,.02,-.7,-.25,-1.75,1.7],o:[-1.35,-.1,-.5]},{g:[.55,.2,-1.75,.18,0,1.5],o:[-.4,.35,-1.6]}],L1:[{g:[.5,.04,-1.3,.6,-1.1,.3],o:[-1,.2,-1.2]},{g:[-.5,.14,-1.45,-.75,-.1,1.35],o:[-1.2,.3,-1]}],
  L2:[{g:[-.4,.18,-.3,-.2,-1.5,1.5],o:[-1.3,0,-.7]},{g:[.5,.02,-2,.16,-.05,1.45],o:[-.4,.4,-1.5]}],L3:[{g:[-.35,-.1,-2.4,-.4,-1.3,-.9],o:[-1.4,0,-.5]},{g:[.4,.32,-1.15,.2,-.2,-1.2],o:[-.5,.4,-1.5]}],
  H0:[{g:[-.75,-.16,-2.5,-.7,-1.25,.6],o:[-1.5,-.05,-.1]},{g:[.65,.26,-1.5,.15,0,1.3],o:[.3,.45,-.7]}],H1:[{g:[.7,.02,-1.4,.65,-1.2,.5],o:[-1,.3,-1.1]},{g:[-.5,.18,-1.55,-.5,0,1.35],o:[-.3,.5,-1]}],
  f0:[{g:[-.4,.05,-.7,-.25,-1.75,1.7],o:[-1.35,-.1,-.6]}],
  f1:[{g:[-.7,.3,-.6,-.6,-1.3,1.2],o:[-1.4,-.1,-.6]},{g:[.6,.36,-1.45,.35,0,1.45],o:[.5,.6,-.5]}],f2:[{g:[-.6,.05,-1.6,-1.2,-.8,.8],o:[-1.3,0,-.7]},{g:[.4,.1,-1.5,-1.2,0,1.3],o:[-1.4,1.2,-.1]}],
  f3:[{g:[-.3,-.35,-2.9,-.35,-.9,-.9],o:[-2.2,.3,-.4]},{g:[.25,.58,-.8,.15,-.05,1.4],o:[.4,.7,-.4]}],
  au:[{g:[-.6,.05,-.9,-.5,-1.6,1.3],o:[-1.3,-.05,-.7]},{g:[.6,.3,-1.5,.2,0,1.5],o:[-.2,.6,-1.2]}]},
 {ik:1,idle:{g:[-.35,.14,-.62,.12,-.5,.95]},guard:{g:[.3,-.02,-1.2,.42,-1.05,-.3]},
  L0:[{g:[-1.5,-.12,-1.35,-.42,-.55,1.25]},{g:[1.3,.34,-1.22,.62,-.05,1.5]}],L1:[{g:[1.45,-.08,-1.3,.72,-.6,1.2]},{g:[-1.25,.32,-1.28,-.62,-.05,1.5]}],
  L2:[{g:[-1.45,-.2,-1.9,-.42,-.6,.95]},{g:[1.2,.46,-.95,.6,-.05,1.5]}],L3:[{g:[1.4,.3,-.6,.62,-.5,1.35]},{g:[-1.1,-.12,-1.95,-.5,-.05,1.4]}],
  H0:[{g:[-.45,-.52,-2.85,.16,-.6,.25]},{g:[.25,.74,-.72,.18,0,1.45]}],H1:[{g:[-1.75,-.22,-1.6,-.42,-.6,1.1]},{g:[1.6,.44,-1.15,.66,0,1.5]}],
  f0:[{g:[-1.5,-.12,-1.4,-.42,-.55,1.25]},{g:[1.35,.32,-1.2,.62,-.05,1.5]},{g:[-1.3,.32,-1.25,-.62,-.05,1.5]},{g:[1.5,.5,-1,.66,0,1.5]}],
  f1:[{g:[-.3,-.6,-2.95,.16,-.55,.2]},{g:[.2,.8,-.62,.18,0,1.45]}],f2:[{g:[-1.6,.02,-1.4,-.4,-.6,1.2]},{g:[.9,.26,-1.3,.2,0,1.5]}],f3:[{g:[-.7,-.62,-2.95,.12,-.55,.25]},{g:[.4,.86,-.55,.2,0,1.45]}]},
 {idle:{g:[.22,.05,-.75,.12,-1.05,.3],o:[-.35,.2,-1.0]},guard:{g:[.28,.06,-1.1,.42,-.75,.25],o:[-1.2,-.3,-.95]},
  L0:[{g:[-.7,0,-1.15,-.75,-1.1,.7],o:[-.6,.3,-1.1]},{g:[.6,.16,-1.4,.5,-.1,.15],o:[-.2,.45,-1.2]}],L1:[{g:[.7,.02,-1.2,.75,-1,.6],o:[-.6,.3,-1.1]},{g:[-.5,.16,-1.4,-.7,-.1,.15],o:[-.8,.4,-.9]}],
  L2:[{g:[-.3,.25,.1,-.2,-.9,.7],o:[-.8,.2,-.9]},{g:[.35,-.1,-2.1,.15,-.1,.4],o:[-.1,.4,-1.2]}],L3:[{g:[-.5,-.05,-.55,.1,-1.9,.95],o:[-.8,.2,-1]},{g:[.5,.22,-1.5,.25,0,-.05],o:[0,.4,-1.2]}],
  H0:[{g:[-.75,-.08,-.5,.1,-2,1],o:[-1,.1,-.8]},{g:[.6,.32,-1.5,.28,0,-.05],o:[.3,.45,-.9]}],H1:[{g:[-.1,-.3,-2.7,.05,-.6,.6],o:[-1.8,.2,-.6]},{g:[.2,.46,-1,.18,0,1],o:[.2,.4,-.8]}],
  f0:[{g:[-.6,0,-.7,.05,-1.7,.85],o:[-.8,.2,-1]},{g:[.5,.2,-1.5,.25,0,-.05],o:[-.1,.4,-1.2]},{g:[-.35,.16,-1.45,-.35,-.1,.1],o:[-.9,.3,-.9]},{g:[.55,.22,-1.5,.35,0,-.05],o:[-.1,.4,-1.2]},{g:[.1,.35,-1.55,.1,0,0],o:[.2,.5,-.8]}],
  f1:[{g:[-.1,-.36,-2.9,.05,-.5,.5],o:[-2.6,.2,-.5]},{g:[.1,.56,-.85,.15,0,1.05],o:[-.2,.4,-.8]}],f2:[{g:[-.9,.05,-1.4,-1,-.4,.3],o:[-1,.6,-.7]},{g:[.4,.14,-1.45,-1.2,0,-.1],o:[-1.3,1.1,-.1]},{g:[.4,.18,-1.4,-1.2,0,-.1],o:[-1.3,1.1,-.1]}],
  f3:[{g:[-1,-.1,-.45,.1,-2,1],o:[-1.2,.1,-.8]},{g:[.7,.42,-1.55,.3,0,0],o:[.6,.5,-.5]}]}];
// 目前該擺第幾格：蓄力(0) → 每一下；全部打完之後回到待機
function wp_fr(A){const H=A.hits,n=H.length;if(swing<H[0]-.14)return 0;for(let i=n;i--;)if(swing>=H[i]-(i?Math.min(.14,(H[i]-H[i-1])*.6):.14))return i==n-1&&swing>H[i]+.32?-1:i+1;return 0}
function wp_pick(S,q,A){if(q<0)return null;if(A.k0=='f0'&&q>0){const b=wpP_();if(wp_r()==1){const U=(q-1)>>1&1?b.L2:b.L0;return U[1+(q-1)%2]}if(wp_r()==3){const U=[b.L0,b.L1,b.L2][(q-1)%3];return U[1]}}return S[Math.min(q,S.length-1)]}
const wpP_=()=>WPP[wp_r()];
function wp_tp(z){const W_=wpP_(),A=atk;let q=null;const s=!fly&&!lev&&!dash&&!seated;wpLb=.3;if(!s){return z}
 if(wpD)return{...z,g:[.5,.32,-.5,-.5,-1.3,-1.2],o:[.7,.4,-.5],k:26,by:-.12,rz:.32*Math.sign(wpD.da),lg:[-.8,.7]};
 if(guard||guardT<.3){q=W_.guard;return{...z,g:q.g,o:q.o?q.o:z.o,k:LATE()?60:32,by:-.06,lg:[-.35,.3],w:q.o&&q.o[3]}}
 if(A&&A.wp){const S=W_[A.k0]||W_.L0,i=wp_fr(A);q=wp_pick(S,i,A);const r=wp_r(),hv=A.heavy;if(!q){q=W_.idle;return{...z,g:q.g,o:q.o||z.o,k:r==4?5.5:r==2?8:12,by:-.04,lg:[-.4,.35],w:q.o&&q.o[3]}}
  let g=q.g;if(A.hold){const u=Math.min(1,A.ct/.85),h=Math.sin(clock*(30+20*u))*.02*(1+A.lv);g=[g[0]-.12*u+h,g[1]-.08*u,g[2]-.05*u,g[3],g[4]-.15*u+h,g[5]-.1*u]}
  // 弓步：出手時重心往前腳；重劍步伐更大
  if(r==4)g=[g[0]*1.25,g[1]*1.15,...g.slice(2)]; // 操雲：出手慢，但整個人跟著大幅甩
  const st=r==4?1.75:r==2?1.25:r==3?.95:1;return{...z,g,o:q.o||z.o,k:i?(r==4?17:r==2?30:r==3?52:44):(r==4?(hv?5.5:7.5):r==2?(hv?10:13):r==3?34:26),by:r==4?(i?-.17:-.09):r==2?(i?-.13:-.05):r==3?-.12:-.08,lg:i?[-.62*st,.55*st]:[-.4*st,.45*st],w:q.o&&q.o[3]}}
 if(stunT>.05)return z;if(wpF&&wpF.s!='orb')return{...z,g:[.15,.06,-1.45,.05,-.25,.3],o:[-.7,.3,-1.1],k:14,by:-.04,lg:[-.3,.3]};
 if(fight&&W_.idle)return{...z,g:W_.idle.g,o:W_.idle.o||z.o,w:W_.idle.o&&W_.idle.o[3],by:-.03,k:z.k};
 if(wp_big())return{...z,g:[-.05,.04,-.55,-.2,-1.9,.42],o:z.o};if(wp_r()==1)return{...z,w:.3};return z}
let wpOw=.2;
// 副手：雙刀的第二條魚轉手腕；重劍用反向動力學讓左手真的握在魚柄上
const wpA=new T.Vector3(),wpB=new T.Vector3(),wpC=new T.Vector3(),wpM=new T.Matrix4(),wpO=new T.Object3D(),wpO2=new T.Object3D();wpO.add(wpO2);
function wp_ik(dt,z){const r=wp_r();if(!r){wpIK=0;return}wpOw=damp(wpOw,z&&z.w!==undefined?z.w:.3,z?z.k:14,dt);if(me.off)me.off.rotation.x=wpOw;
 const on=wp_big()&&!fly&&!lev&&!dash&&stunT<=.05&&(fight||atk||guard)?1:0;wpIK=damp(wpIK,on,16,dt);if(wpIK<.02)return;
 const F=me.F||1;wpO.position.copy(me.aL.position);wpO.rotation.copy(me.aL.rotation);wpO2.position.copy(me.eL.position);wpO2.rotation.copy(me.eL.rotation);wpO.updateMatrixWorld(true);
 // 握把往魚尾方向再退一點，兩手不重疊
 const c=Math.cos(gripT.rotation.x),s=Math.sin(gripT.rotation.x);wpA.set(.035,-.27-(-s)*-.1,.02-c*.1).applyMatrix4(wpO2.matrixWorld);wpB.copy(wpA).sub(me.aR.position);
 const a=.235,b=.265,L=clamp(wpB.length(),.12,a+b-.004),cs=clamp((a*a+b*b-L*L)/(2*a*b),-1,1),ph=PI-Math.acos(cs);
 wpA.set(0,-(a+b*Math.cos(ph)),b*Math.sin(ph)).normalize();wpB.normalize();wpQn.setFromUnitVectors(wpA,wpB);const e=me.aR,x0=me.eR.rotation.x;wpQ2.copy(e.quaternion).slerp(wpQn,wpIK);e.quaternion.copy(wpQ2);me.eR.rotation.x=x0+(-ph-x0)*wpIK}

/* ---------- 第一人稱姿勢：[x,y,z, 魚的三個角度]；雙刀副手另外列 ---------- */
const WPV=[null,
 {idle:[.3,-.25,-.85,-.35,0,1.25],il:[-.3,-.27,-.85,-.35,0,1.9],guard:[.16,-.08,-.72,-.1,.1,2.25],gl:[-.16,-.08,-.74,-.1,-.1,.9],
  L:[[[.4,.02,-.75,-.2,0,.8],[-.42,-.1,-.8,-.3,0,1.9]],[[-.1,-.1,-.85,-.9,0,2.6],[-.44,.03,-.75,-.2,0,2.3]],[[.34,-.2,-.8,-.4,0,1.1],[.12,-.12,-.86,-.9,0,.5]]],
  H:[[[.3,.24,-.65,.5,0,1.2],[-.3,.24,-.65,.5,0,1.95]],[[-.1,-.26,-.9,-1.1,0,2.4],[-.36,.2,-.68,.3,0,2.1]],[[.3,-.3,-.85,-1.1,0,.9],[.1,-.28,-.92,-1.1,0,.7]]]},
 {idle:[.17,-.26,-.82,-.45,0,1.75],guard:[.2,-.1,-.74,-.1,.1,2.75],
  L:[[[[.36,.08,-.7,.1,0,.95]],[[-.16,-.16,-.9,-1.0,0,2.7]]],[[[-.3,0,-.72,-.2,0,2.75]],[[.32,-.12,-.9,-1.0,0,.55]]],[[[.2,-.18,-.45,-1.4,0,1.6]],[[.02,-.06,-1.2,-1.52,0,1.57]]],[[[.1,-.55,-.8,-1.6,0,1.8]],[[.07,-.02,-1.08,-.25,0,1.65]]]],
  H:[[[[.12,.2,-.92,.75,0,1.6]],[[.02,-.32,-1,-1.5,0,1.58]]],[[[.5,.06,-.62,0,-.5,.4]],[[-.36,-.12,-.85,-.8,.4,3]]]]},
 {idle:[.26,-.22,-.72,.35,.2,2.5],guard:[.12,-.1,-.6,.2,0,2.9],
  L:[[[[.3,-.2,-.45,-1.4,0,1.57]],[[.04,-.06,-1.1,-1.52,0,1.57]]],[[[-.16,-.08,-.62,-.3,0,2.7]],[[.32,-.08,-.9,-.9,0,.9]]],[[[.24,-.4,-.55,-1.4,0,1.6]],[[.04,-.05,-1.1,-1.2,0,1.57]]],[[[.2,.16,-.6,.4,0,1.5]],[[.02,-.2,-.98,-1.7,0,1.57]]]],
  H:[[[[.42,.14,-.5,.4,0,1.2]],[[.04,-.02,-1.05,-1.4,0,1.57]]],[[[-.08,-.14,-.82,-.2,0,2.5]],[[.24,-.04,-1.05,-1.3,0,1.3]]]]},
 {idle:[.24,-.36,-.86,-.5,0,1.45],guard:[.2,-.16,-.8,-.1,.1,2.75],
  L:[[[[.52,-.02,-.62,.1,-.3,.35]],[[-.34,-.2,-.98,-1.0,.2,2.95]]],[[[-.44,-.04,-.7,-.2,.2,3.0]],[[.46,-.18,-.98,-1.0,-.2,.35]]],[[[.5,.16,-.62,.3,-.3,.6]],[[-.3,-.34,-1,-1.2,.2,2.8]]],[[[-.42,-.4,-.7,-.8,.2,2.8]],[[.42,.08,-1,-.7,-.2,.6]]]],
  H:[[[[.14,.26,-.95,.95,0,1.6]],[[.02,-.38,-1.08,-1.5,0,1.58]]],[[[.62,.06,-.6,.1,-.5,.2]],[[-.5,-.16,-.95,-.9,.4,3.1]]]]},
 {idle:[.42,-.5,-.95,-.25,.75,1.45],guard:[.06,-.56,-.86,-.12,1.45,1.57],
  L:[[[[.5,-.1,-.75,-.1,.7,1.1]],[[-.06,-.16,-1.02,-.5,1.3,1.9]]],[[[-.34,-.1,-.75,-.1,1.6,2.0]],[[.26,-.16,-1.02,-.5,1.3,1.2]]],[[[.24,-.55,-.75,-.9,1.1,1.57]],[[.06,-.02,-1.02,.2,1.4,1.57]]],[[[.2,-.26,-.55,0,1.3,1.57]],[[.04,-.14,-1.15,-.25,1.5,1.57]]]],
  H:[[[[.24,-.24,-.5,.1,1.2,1.57]],[[.02,-.14,-1.2,-.3,1.5,1.57]]],[[[.14,.22,-.8,.7,1.3,1.57]],[[.04,-.3,-1.05,-1.2,1.4,1.57]]]]}];
let wpL=null;
// 刀光要延伸到魚的最前端（旗魚的長吻）：量一次模型最前面的位置，單位是「魚的縮放」
function wp_tipX(){const m=fishM[cur.id];if(!wp_r())return .85;if(m.wpX)return m.wpX;let x=.48;const b=new T.Box3(),M=new T.Matrix4();m.traverse(o=>{if(!o.isMesh||!o.geometry)return;o.geometry.boundingBox||o.geometry.computeBoundingBox();M.identity();for(let q=o;q&&q!==m;q=q.parent){q.updateMatrix();M.premultiply(q.matrix)}b.copy(o.geometry.boundingBox).applyMatrix4(M);if(isFinite(b.max.x))x=Math.max(x,b.max.x)});return m.wpX=.37+x}
function wp_fp(g,k){const r=wp_r(),V_=WPV[r],A=atk;wpL=null;
 if(guard||guardT<.3){wpL=V_.gl;return[V_.guard,LATE()?55:30]}
 if(A&&A.wp){let i=wp_fr(A);if(i<0){wpL=V_.il;return[V_.idle,r==4?6:r==2?8:12]}const hv=A.heavy,j=+(A.k0||'').slice(1)||0;
  if(r==1){const T_=hv?V_.H:V_.L,q=T_[i?1+(i-1)%2:0];wpL=q[1];let u=q[0];if(j%2&&!A.fin){const m=v=>[-v[0],v[1],v[2],v[3],v[4],PI-v[5]];u=m(q[1]);wpL=m(q[0])}return[u,i?42:24]}
  const T_=hv?V_.H:V_.L,q=T_[A.k0=='f0'?(r==4?(i>0?(i-1)%2:0):r==2?2:[0,1,2][Math.max(0,i-1)%3]):A.fin=='spin'||A.fin=='dash'?1:A.fin?0:j%T_.length];let u=q[i?1:0][0];if(A.hold){const h=Math.sin(clock*45)*.006*(1+A.lv);u=[u[0]+h,u[1]+.03,u[2]+.04+h,...u.slice(3)]}return[u,i?(r==4?20:r==2?30:48):(r==4?(hv?6:8):r==2?(hv?11:14):32)]}
 if(wpF)return[[.12,-.2,-.85,-.2,0,1.5],14];if(stunT>.05)return[g,k];wpL=V_.il;return[V_.idle,k]}
// 第一人稱左手：雙刀＝握第二條魚；重劍＝扶在右手下方
function wp_fl(sx){const r=wp_r();if(!r)return null;if(r==1)return wpL?[wpL[0]*sx,wpL[1],wpL[2]]:null;if(wp_big()&&(fight||atk)&&vp[1]<.06)return[vp[0]*sx-.07,vp[1]-.13,vp[2]+.05];return null}
let wpLr=[-.35,0,1.9];
function wp_flr(dt){if(wp_r()!=1)return;const q=wpL||WPV[1].il;for(let i=0;i<3;i++)wpLr[i]=damp(wpLr[i],q[3+i],30,dt);const g=me.offFP;if(g)g.rotation.set(...wpLr)}

/* ---------- 刀尾的光帶：顏色跟著武器；雙刀左手也有一條 ---------- */
function wp_tr(A){for(const h of A.hits)if(swing>h-.17&&swing<h+.12)return true;return false}
function wp_tr2(){const Q_=wpT2,on=TP&&atk&&atk.wp&&held&&me.g.visible&&me.off&&wp_r()==1&&wp_tr(atk);if(on){me.g.updateMatrixWorld(true);const s=.25+held.len*.29;tA.set(0,0,s*.15).applyMatrix4(me.off.matrixWorld);tB.set(0,0,s*wp_tipX()).applyMatrix4(me.off.matrixWorld);Q_.h.unshift([tA.x,tA.y,tA.z,tB.x,tB.y,tB.z])}else Q_.h.pop();if(Q_.h.length>Q_.n)Q_.h.length=Q_.n;Q_.m.visible=Q_.h.length>1;if(!Q_.m.visible)return;
 const p=Q_.m.geometry.attributes.position,c=Q_.m.geometry.attributes.color,C=WP_TR[1];for(let i=0;i<Q_.n;i++){const h=Q_.h[Math.min(i,Q_.h.length-1)],k=Math.max(0,1-i/Q_.h.length);p.setXYZ(i*2,h[0],h[1],h[2]);p.setXYZ(i*2+1,h[3],h[4],h[5]);c.setXYZW(i*2,C[0],C[1],C[2],k*.35);c.setXYZW(i*2+1,C[3],C[4],C[5],k*.95)}p.needsUpdate=c.needsUpdate=true}
wpT2=mkTrail();wpT2.m.visible=false;
for(const k in SP)SP[k].id=k;
const h_=(a,b)=>B.hp/HPMAX<=.5?b:a,yawL=()=>(P.x*13+P.z*7|0)%2==0;
function redSign(t){$('hud').classList.add('danger');later(Math.max(.1,t),()=>$('hud').classList.remove('danger'))}
const triMesh=c=>{const m=new T.Mesh(gm('tri',()=>{const g=new T.CylinderGeometry(.5,.5,.06,3);g.rotateX(PI/2);g.rotateZ(PI);return g}),gm('trm',()=>Std({color:'#7fd0ff',transparent:true,opacity:.85,roughness:.15,emissive:'#2a8fff',emissiveIntensity:.4})));m.castShadow=true;const g=new T.Group();g.add(m);return g};
const bowlMesh=()=>{const m=new T.Mesh(sphG,gm('bwl',()=>Std({map:tex(256,128,(x,w,h)=>{x.fillStyle='#1c2f6e';x.fillRect(0,0,w,h);for(let i=0;i<60;i++){x.fillStyle=['rgba(80,130,240,.35)','rgba(10,16,50,.4)'][i%2];x.beginPath();x.ellipse(R()*w,R()*h,rnd(6,30),rnd(3,10),R()*3,0,7);x.fill()}x.fillStyle='#fff';x.font='34px '+FNT;x.textAlign='center';x.fillText('牛頓',w/2,h/2+12);x.fillStyle='#05070f';for(const[a,b]of[[60,44],[74,44],[67,58]]){x.beginPath();x.arc(a,b,5,0,7);x.fill()}}),roughness:.08,metalness:.2,envMapIntensity:1.6})));m.scale.setScalar(.42);m.castShadow=true;return m};
function rollBall(m,r,w,t,sp,dmg,off=0){const a=face_()+off,X=TS.x+Math.sin(a)*.7,Z=TS.z+Math.cos(a)*.7,l=Math.max(3,ray(X,Z,Math.sin(a),Math.cos(a),14));m.position.set(X,r,Z);strip({x:X,z:Z,a,w,l,t});let s=0;addHz({life:t+l/sp,ms:[m],upd(dt,q){if(q.t<t){m.position.y=r+gy(X,Z);return}s+=sp*dt;const x=X+Math.sin(a)*s,z=Z+Math.cos(a)*s;m.position.set(x,r+gy(x,z),z);m.rotation.order='YXZ';m.rotation.y=a;m.rotation.x+=sp/r*dt;if(R()<dt*20)puffs(x,.15,z,1,.5);const dx=P.x-x,dz=P.z-z,d=Math.hypot(dx,dz),al=dx*Math.sin(a)+dz*Math.cos(a),la=Math.abs(dx*Math.cos(a)-dz*Math.sin(a));if(!q.c&&la<w/2+.1&&al>0&&al/sp<.42){q.c=1;cue(al/sp,1);redSign(al/sp)}if(!q.h&&d<r+.42){q.h=1;hurtP(x-Math.sin(a),z-Math.cos(a),dmg,13,{fly:1})}for(const p of props)if(!p.hitB&&Math.hypot(p.b.position.x-x,p.b.position.z-z)<r+.6)shove(p,Math.sin(a),Math.cos(a),5,2,3)},end(){puffs(X+Math.sin(a)*l,.4,Z+Math.cos(a)*l,6,.8);sfx.crash();shake=Math.max(shake,.2)}});tone(60,75,t+l/sp,.35,'triangle')}
const riftT=()=>gm('rft',()=>tex(128,1024,(x,w,h)=>{x.clearRect(0,0,w,h);const L=[],Q=[];for(let i=0;i<=26;i++){L.push(w*.5-rnd(.16,.42)*w*(i==26?.1:1));Q.push(w*.5+rnd(.16,.42)*w*(i==26?.1:1))}const path=k=>{x.beginPath();L.forEach((v,i)=>x.lineTo(w/2+(v-w/2)*k,i*h/26));for(let i=26;i>=0;i--)x.lineTo(w/2+(Q[i]-w/2)*k,i*h/26);x.closePath();x.fill()};x.fillStyle='#6a4a32';path(1.12);x.fillStyle='#ff6a1a';path(.86);x.fillStyle='#2a0d06';path(.66)}));
const voteSignT=s=>gm('sg'+s,()=>tex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.font='210px '+FNT;x.textAlign='center';x.textBaseline='middle';x.lineWidth=26;x.strokeStyle='#ffffff';x.strokeText(s,w/2,h/2+8);x.fillStyle=s=='○'?'#1668d0':'#d8500a';x.fillText(s,w/2,h/2+8)}));
const voteT=()=>gm('vt',()=>tex(256,256,(x,w)=>{x.clearRect(0,0,w,w);x.strokeStyle=x.fillStyle='#e01a1a';x.lineWidth=20;x.beginPath();x.arc(128,128,112,0,7);x.stroke();x.lineWidth=26;x.lineCap='round';x.beginPath();x.moveTo(118,52);x.lineTo(118,206);x.moveTo(122,112);x.lineTo(176,152);x.stroke()}));
function stampAt(r,t,dmg){const g=new T.Group();dr(g,m=>{m.add(cyl(1,1,.35,32),'#d6342a',[0,.18,0]);m.add(cyl(.9,.98,.18,32),'#8a4a24',[0,.44,0]);m.add(loft([[.5,.34,.34,0,0,'#a5602f'],[1,.24,.24,0,0,'#a5602f'],[1.5,.3,.3,0,0,'#a5602f'],[1.75,.42,.42,0,0,'#b8703a'],[2,.3,.3,0,0,'#b8703a']],24))},PAINT);g.scale.setScalar(r*(TP?.6:.92));const dd=disc({x:P.x,z:P.z,r,t,follow:1,fk:6,lockT:.5,dmg,push:9,fly:1,fn:(x,z)=>{shake=.6;sfx.boom();sfx.slam();wave(x,z,'#ffffff',r*3.6,.5);puffs(x,.2,z,12,1);const m=flat(voteT(),'#ffffff',r*1.8,r*1.8,x,z,yaw,1);addHz({life:3.2,ms:[m],upd(dt,q){m.material.opacity=Math.min(1,(3.2-q.t)*1.4)}});scene.add(g);addHz({life:.5,ms:[g],upd(dt,q){g.position.set(x,q.t<.2?0:(q.t-.2)*14,z)}})}});addHz({life:t,ms:[g],upd(dt,q){const u=q.t/t,z=dd.zone;g.visible=u>.55;g.position.set(z.x,u<.84?4.6-u*1:Math.max(0,3.8*(1-(u-.84)/.16)),z.z)}});nz(t,300,120,.5,{att:t*.9})}
function poolAt(x,z){const m=flat(fillT,'#5fd01a',2.2,2.2,x,z,0,.95),m2=flat(discT,'#c9ff7a',2.2,2.2,x,z,0,.7);puffs(x,.3,z,5,.8,'#b9ff8a');nz(.3,4200,1500,.8);addHz({life:7,ms:[m,m2],pool:[x,z],zone:{x,z,r:1.05},quiet:1,upd(dt,q){const s=2.2*(1+.05*Math.sin(q.t*4));m2.scale.set(s,s,1);m.material.opacity=Math.min(.95,(7-q.t));m2.material.opacity=Math.min(.7,(7-q.t));if(R()<dt*7)pop('●','#a8ff5a',[x+rnd(-.8,.8),.1,z+rnd(-.8,.8)],rnd(.05,.11),[0,rnd(.4,1),0],.7);if(Math.hypot(P.x-x,P.z-z)<1.05&&!dash&&!fly)pois=Math.max(pois,2.2)}})}
const parriedFar=()=>{if(morph()||['hop','intro','stagger','dead'].includes(B.st))return;addPost(22);if(full())stagger();else parried(.7,1)};

/* ---------- 招式特效核心：低多邊形碎片＋深色外框月牙＋八角環（做法參考 MR Sword 的快速版特效） ---------- */
const CK={wp4:['#123d12','#5fbf2a','#fff6b0'],wp5:['#5a3612','#e0a64a','#fff3cf'],wp1:['#33406e','#b9c8f4','#ffffff'],wp2:['#12095a','#5b4dff','#ffe7a8'],wp3:['#03443c','#1fdcae','#f4fff8'],water:['#0b2f7a','#2f9bff','#e8fbff'],sand:['#6a4310','#e8a83a','#fff2c8'],river:['#6b3d08','#ffae1e','#fff6d8'],ink:['#05060c','#26307a','#9cc0ff'],pink:['#5c0638','#ff3f9e','#fff0f8'],purple:['#2e0a66','#a04cff','#f3e4ff'],cyan:['#06325e','#1fc6ff','#ecfcff'],yellow:['#6b4a00','#ffd21f','#fffbe0'],green:['#0d4420','#46cf62','#eaffd8'],rock:['#3a2a18','#a9825a','#f0dcb8'],lava:['#5a0d00','#ff6a1a','#fff1a0'],red:['#5a0505','#ff3a26','#ffe2c8'],gold:['#6a3a00','#ffb81e','#fff8d0'],acid:['#1d4a05','#7df02a','#f4ffd0'],bolt:['#3b1a8a','#b48cff','#fff6b0'],white:['#b01818','#ffffff','#ffffff'],me:['#063a7a','#2fc4ff','#ffffff']};
const TK={chi:['ink','gem'],eng:['pink','shard'],mat:['yellow','tri'],geo:['green','rock'],civ:['red','shard'],che:['acid','gem'],ear:['lava','rock'],phy:['bolt','bolt'],his:['gold','gem'],tut:['white','shard']};
const shadeG=(g,f)=>{g=g.index?g.toNonIndexed():g;const p=g.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const k=f?f(i,p):.62+.38*(((i/3|0)*7%10)/9);c[i*3]=c[i*3+1]=c[i*3+2]=k}g.setAttribute('color',new T.BufferAttribute(c,3));return g};
const flatG=(pts,z=0)=>new T.ShapeGeometry(new T.Shape(pts.map(p=>new T.Vector2(...p))));
const PG={gem:shadeG(new T.LatheGeometry([[.001,-.62],[.12,-.58],[.22,-.42],[.25,-.26],[.2,-.03],[.1,.28],[.001,.66]].map(p=>new T.Vector2(...p)),9),(i,p)=>.5+.75*(p.getY(i)*.5+.5)),rock:shadeG(new T.DodecahedronGeometry(.8,0)),
 shard:shadeG(flatG([[0,1],[.38,-.5],[-.3,-.75]])),
 bolt:shadeG(flatG([[.15,1],[-.42,.05],[-.05,.1],[-.3,-1],[.42,.18],[.05,.12]]),()=>1),
 tri:shadeG((()=>{const s=new T.Shape([[0,1],[.87,-.5],[-.87,-.5]].map(p=>new T.Vector2(...p)));s.holes.push(new T.Path([[0,.52],[-.45,-.26],[.45,-.26]].map(p=>new T.Vector2(...p))));return new T.ShapeGeometry(s)})(),()=>1),
 pin:shadeG(new T.LatheGeometry([[.001,-1],[.26,-.95],[.36,-.45],[.16,.3],[.13,.5],[.22,.75],[.14,.98],[.001,1]].map(p=>new T.Vector2(...p)),9)),
 arrow:shadeG(flatG([[0,1],[.8,.1],[.36,.1],[.36,-.9],[-.36,-.9],[-.36,.1],[-.8,.1]]),()=>1)};
const PCAP=150,PCS={},pMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),pO=new T.Object3D(),pC=new T.Color(),pcOf=c=>pcOf[c]||(pcOf[c]=new T.Color(c));
for(const k in PG){const m=new T.InstancedMesh(PG[k],pMat,PCAP);m.frustumCulled=false;m.count=0;m.setColorAt(0,pC);scene.add(m);PCS[k]={m,a:[]}}
// 一片碎片：位置、速度、大小、顏色、壽命；gv=重力，al=順著飛行方向
function piece(sh,x,y,z,vx,vy,vz,s,c,life,gv=7,al=0){const L=PCS[sh].a;if(L.length>=PCAP)L.shift();L.push({x,y,z,vx,vy,vz,s,c,life,max:life,gv,al,rx:R()*6,ry:R()*6,rz:R()*6,w:rnd(-9,9)})}
function piecesUpdate(dt){for(const k in PCS){const{m,a}=PCS[k];for(let i=a.length;i--;){const p=a[i];p.life-=dt;if(p.life<=0){a.splice(i,1);continue}p.vy-=p.gv*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.06&&p.vy<0){p.y=.06;p.vy*=-.35;p.vx*=.6;p.vz*=.6}p.rx+=p.w*dt;p.ry+=p.w*.7*dt}
  a.forEach((p,i)=>{const u=p.life/p.max,s=p.s*Math.min(1,u*2.2)*Math.min(1,(1-u)*9+.4);pO.position.set(p.x,p.y,p.z);if(p.al){pO.up.set(0,1,0);pO.lookAt(p.x+p.vx,p.y+p.vy,p.z+p.vz);pO.rotateX(PI/2)}else if(k=='bolt'||k=='tri'||k=='arrow'){pO.quaternion.copy(cam.quaternion);pO.rotateZ(k=='arrow'?0:p.rz+(k=='tri'?p.rx*.3:0))}else pO.rotation.set(p.rx,p.ry,p.rz);pO.scale.setScalar(s);pO.updateMatrix();m.setMatrixAt(i,pO.matrix);m.setColorAt(i,pcOf(p.c))});
  m.count=a.length;if(a.length){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}}
// 爆開：o={sh 形狀,n 數量,s 大小,v 速度,up 往上,gv 重力,life,dx,dz 偏向}
function boomP(x,y,z,k,o={}){const c=CK[k]||CK.gold,n=o.n||12,v=o.v||4,s=o.s||.17,sh=o.sh||'gem';for(let i=0;i<n;i++){const a=i/n*PI*2+R()*.5,q=v*rnd(.45,1.1);piece(sh,x,y,z,Math.sin(a)*q+(o.dx||0),rnd(.1,1)*(o.up??v*.8),Math.cos(a)*q+(o.dz||0),s*rnd(.6,1.35),c[i%4==0?2:i%4==3?0:1],(o.life||.65)*rnd(.7,1.2),o.gv??8,o.al)}}
// 月牙刀光：深色外框、主色、白亮刃，A=朝向 roll=傾斜（0 橫掃、PI/2 直劈）
const moonG=(w0,o=1)=>{const p=[],ix=[];for(let i=0;i<=22;i++){const u=i/22,a=-1.3+2.6*u,w=w0*Math.pow(Math.sin(PI*u),.8);p.push(Math.sin(a)*o,0,Math.cos(a)*o,Math.sin(a)*(o-w),0,Math.cos(a)*(o-w));if(i<22){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);return g},MG=[moonG(.52,1.05),moonG(.4),moonG(.13,1.01)],OG=[new T.RingGeometry(.74,1.05,8),new T.RingGeometry(.8,1,8),new T.RingGeometry(.93,1,8)];
const fMat=(c,o)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:T.DoubleSide,toneMapped:false});
// 漸層墨筆：一張貼圖就有深色筆鋒、主色漸層、亮邊和乾筆飛白（刀光與衝擊環共用）
const hexA=(c,a)=>{const k=new T.Color(c).getHex(T.SRGBColorSpace);return`rgba(${k>>16&255},${k>>8&255},${k&255},${a})`};
const bandG=(x,k,w)=>{const c=CK[k],g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,hexA(c[0],0));g.addColorStop(.16,hexA(c[0],.9));g.addColorStop(.5,hexA(c[1],1));g.addColorStop(.84,hexA(c[2],1));g.addColorStop(1,hexA('#ffffff',1));return g};
function strokes(x,W,H,k){const c=CK[k];x.lineCap='round';
 for(const pass of[0,1])for(let i=0;i<44;i++){const v=(i+.5)/44,e=Math.abs(v-.5)*2,y=H*(.1+.8*v),t=W*(.02+.34*e*e+rnd(0,.24)),n=W*(.985-.13*e*e);x.lineWidth=pass?rnd(2.2,H*.05):H*.075;x.strokeStyle=pass?bandG(x,k,W):hexA(c[0],.92);x.globalAlpha=pass?rnd(.7,1):1;x.beginPath();x.moveTo(pass?t+W*.05:t,y);x.lineTo(pass?n-8:n,y);x.stroke()}
 x.globalCompositeOperation='destination-out';for(let i=0;i<26;i++){const y=H*rnd(.08,.92),a=W*rnd(0,.3),l=W*rnd(.1,.42);x.globalAlpha=rnd(.45,1);x.lineWidth=rnd(1,3.6);x.beginPath();x.moveTo(a,y);x.lineTo(a+l,y+rnd(-2,2));x.stroke()}x.globalCompositeOperation='source-over';
 const g=x.createLinearGradient(W*.25,0,W,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.8,'rgba(255,255,255,.95)');g.addColorStop(1,'#ffffff');x.globalAlpha=1;x.strokeStyle=g;x.lineWidth=H*.07;x.beginPath();x.moveTo(W*.25,H*.2);x.lineTo(W*.93,H*.2);x.stroke()}
const brushT=k=>gm('br'+k,()=>tex(512,128,(x,W,H)=>strokes(x,W,H,k)));
const ensoT=k=>gm('en'+k,()=>tex(512,512,(x,W)=>{const s=document.createElement('canvas');s.width=1024;s.height=128;const q=s.getContext('2d');strokes(q,1024,128,k);x.translate(W/2,W/2);const R1=W*.49,w=W*.15,n=300;for(let i=0;i<n;i++){const u=i/n;x.save();x.rotate(u*PI*2.12);x.drawImage(s,u*1016,0,8,128,-R1*PI/n*1.35,-R1,R1*PI*2/n*1.35,w);x.restore()}}));
const moonB=(s=>{const p=[],uv=[],ix=[],n=30;for(let i=0;i<=n;i++){const u=i/n,a=(-1.5+3*u)*s,w=.62*Math.pow(Math.sin(PI*(.08+.9*u)),.7);p.push(Math.sin(a)*1.08,0,Math.cos(a)*1.08,Math.sin(a)*(1.08-w),0,Math.cos(a)*(1.08-w));uv.push(u,1,u,0);if(i<n){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);return g}),MB=[moonB(1),moonB(-1)],enG=new T.PlaneGeometry(2.1,2.1);
const tMat=(t,o)=>new T.MeshBasicMaterial({map:t,transparent:true,opacity:o,depthWrite:false,side:T.DoubleSide,toneMapped:false});
function moon(x,y,z,A,roll,size,k,life=.3,rs=0,mv){const m=new T.Mesh(MB[rs<0?1:0],tMat(brushT(k),1));m.rotation.order='YXZ';{const t=Math.abs(roll)<.8?(Math.sin(A)*(cam.position.x-x)+Math.cos(A)*(cam.position.z-z)>0?.62:-.62):0;m.rotation.set(t,A,roll)}m.position.set(x,y,z);m.renderOrder=6;fxAdd(m,life*1.15,size*.74,size*1.16,1,mv&&[...mv]);fx[fx.length-1].rs=rs;
 const s=rs<0?-1:1,c=CK[k];for(let i=0;i<4;i++){const a=A+s*rnd(.6,1.5),q=size*rnd(.8,1.1);piece('gem',x+Math.sin(a)*q*Math.cos(roll),y+Math.sin(s*a-s*A)*q*Math.sin(-roll),z+Math.cos(a)*q,Math.cos(a)*s*4,rnd(.5,2.5),-Math.sin(a)*s*4,rnd(.04,.1),c[i%3?1:0],.42,7,1)}}
// 八角擴散環：貼地（v=0）或面向鏡頭（v=1）
function octo(x,y,z,k,size,life=.45,v=0){const m=new T.Mesh(enG,tMat(ensoT(k),1));if(v){m.quaternion.copy(cam.quaternion);m.rotateZ(R()*6)}else{m.rotation.x=-PI/2;m.rotation.z=R()*6}m.position.set(x,y,z);m.renderOrder=5;fxAdd(m,life*1.1,size*.12,size*.5,1)}
const ring2=(x,z,k,s,l)=>octo(x,.06+gy(x,z),z,k,s,l);
const pilT=k=>gm('pl'+k,()=>tex(256,256,(x,W,H)=>{const c=CK[k],g=x.createLinearGradient(0,H,0,0);g.addColorStop(0,hexA(c[2],.95));g.addColorStop(.18,hexA(c[1],.8));g.addColorStop(.6,hexA(c[1],.3));g.addColorStop(1,hexA(c[0],0));x.fillStyle=g;x.fillRect(0,0,W,H);for(let i=0;i<26;i++){const X=R()*W,h=H*rnd(.3,1),q=x.createLinearGradient(0,H,0,H-h);q.addColorStop(0,hexA(i%3?c[2]:c[0],.75));q.addColorStop(1,hexA(i%3?c[1]:c[0],0));x.fillStyle=q;x.fillRect(X,H-h,rnd(3,13),h)}}));
function pillar(x,z,k,r,h,life=.5){const m=new T.Mesh(gm('pil2',()=>new T.CylinderGeometry(1,1,1,28,1,true)),tMat(pilT(k),.6));m.own=1;m.position.set(x,h/2,z);addHz({life,ms:[m],nofx:1,upd(dt,q){const u=q.t/life,w=r*(1-u*u);m.scale.set(w,h,w);m.rotation.y+=dt*4;m.material.opacity=.62*(1-u)}})}
// 招式徽章：頭上與地上的大字，一眼看出是哪一招
const badgeT=(g,k)=>gm('bd'+g+k,()=>tex(256,256,(x,w)=>{const c=CK[k];x.clearRect(0,0,w,w);const oc=r=>{x.beginPath();for(let i=0;i<8;i++){const a=PI/8+i*PI/4;x.lineTo(128+Math.cos(a)*r,128+Math.sin(a)*r)}x.closePath();x.fill()};x.fillStyle=c[0];oc(126);x.fillStyle='#ffffff';oc(112);x.fillStyle=k=='white'?'#d42020':k=='ink'?'#141a44':c[1];oc(100);x.font='bold '+(g.length>1?84:138)+'px '+FNT;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=22;x.strokeStyle=c[0];x.strokeText(g,128,136);x.fillStyle='#ffffff';x.fillText(g,128,136)}));
function badge(id,t){const q=SG[id];if(!q)return;const m=new T.Sprite(new T.SpriteMaterial({map:badgeT(q.g,q.c),transparent:true,depthTest:false,toneMapped:false}));m.own=1;m.renderOrder=11;addHz({life:t,ms:[m],nofx:1,upd(dt,h){const u=h.t,s=.78*(u<.12?u/.12*1.35:1+.35*Math.max(0,1-(u-.12)*8))*(h.life-u<.15?(h.life-u)/.15:1);m.scale.set(s,s,1);m.position.set(TS.x,2.75+gy(TS.x,TS.z),TS.z)}})}
let FXK=null;const rc=(k,i)=>CK[k][i===undefined?(R()*3|0):i];
const rate=(dt,n)=>{let k=n*dt,c=k|0;return c+(R()<k-c?1:0)};
// g=徽章字 c=配色 hit=落點 tick=持續 pj=[形狀,配色] 飛行尾跡
const SG={desks:{g:'排',c:'gold'},clean:{g:'掃',c:'green'},hush:{g:'鐘',c:'ink'},mood:{g:'晴',c:'purple'},standup:{g:'起',c:'red'},taunt:{g:'怒',c:'red'},busy:{g:'忙',c:'red'},trio:{g:'忙',c:'red'},boslam:{g:'罰',c:'red'},
 pyth:{g:'畢',c:'yellow'},root:{g:'根',c:'yellow'},curve:{g:'線',c:'cyan'},
 poem:{g:'詩',c:'ink',hit(x,z,r){boomP(x,.3,z,'ink',{n:10,v:4,up:4,s:.18,al:1})}},
 seven:{g:'七',c:'ink',hit(x,z,r){const b=r>2;boomP(x,.3,z,'ink',{n:b?40:16,v:b?9:5,up:b?8:5,s:b?.34:.22,al:1});ring2(x,z,'ink',r*(b?3:3.4),b?.7:.45);if(b)octo(x,1.4,z,'gold',5,.45,1)}},
 states:{g:'態',c:'cyan'},react:{g:'反',c:'bolt'},equal:{g:'等',c:'purple'},plate:{g:'隆',c:'rock'},cosmos:{g:'宙',c:'bolt'},monsoon:{g:'風',c:'green'},world:{g:'世',c:'water'},
 protest:{g:'民',c:'red'},listen:{g:'聽',c:'pink'},past:{g:'昔',c:'purple'},
 acid:{g:'酸',c:'acid'},lava:{g:'漿',c:'lava'},giant:{g:'巨',c:'bolt'},pit:{g:'坑',c:'lava'},bury:{g:'埋',c:'red'},
 fall:{g:'瀑',c:'water',hit(x,z,r){pillar(x,z,'water',r*1.05,HH,.7);for(let i=0;i<34;i++){const a=R()*7,q=Math.sqrt(R())*r;piece('gem',x+Math.sin(a)*q,rnd(1.5,4),z+Math.cos(a)*q,0,-rnd(7,12),0,rnd(.14,.3),rc('water'),rnd(.4,.8),4,1)}boomP(x,.3,z,'water',{n:22,v:6,up:6,s:.2,al:1});ring2(x,z,'water',r*4.6,.6)},tick(h,dt,x,z){for(let i=rate(dt,26);i--;){const a=R()*7,q=R()*h.zone.r;piece('gem',x+Math.sin(a)*q,HH-.2,z+Math.cos(a)*q,0,-6,0,.12,rc('water'),.6,6,1)}}},
 smoke:{g:'煙',c:'sand',tick(h,dt,x,z){for(let i=rate(dt,60);i--;){const y=rnd(.1,3.6),q=.35+y*.27,a=clock*9+R()*2.2;piece(R()<.6?'shard':'gem',x+Math.sin(a)*q,y,z+Math.cos(a)*q,Math.cos(a)*7,1.6,-Math.sin(a)*7,rnd(.1,.22),rc('sand'),.4,0)}if((h.rk=(h.rk||0)-dt)<0){h.rk=.17;const y=rnd(.4,3);moon(x,y,z,R()*7,rnd(-.15,.15),.5+y*.34,'sand',.32,-11);ring2(x,z,'sand',3.6,.35)}}},
 wave:{g:'河',c:'river',tick(h,dt){const m=h.ms[0].position,a=h.ms[0].rotation.y;for(let i=rate(dt,110);i--;){const u=rnd(-4.6,4.6);piece('gem',m.x+Math.cos(a)*u,rnd(1.2,2),m.z-Math.sin(a)*u,Math.sin(a)*rnd(5,9),rnd(1,4),Math.cos(a)*rnd(5,9),rnd(.12,.3),rc('river'),.55,11,1)}if((h.rk=(h.rk||0)-dt)<0){h.rk=.13;for(const u of[-3,0,3])moon(m.x+Math.cos(a)*(u+rnd(-1,1))-Math.sin(a)*.6,.5,m.z-Math.sin(a)*(u+rnd(-1,1))-Math.cos(a)*.6,a,rnd(-.3,.3),1.7,'river',.28,0,[Math.sin(a)*5,1,Math.cos(a)*5])}}},
 ink:{g:'墨',c:'ink',pj:['gem','ink',.16]},
 word:{g:'字',c:'pink',pj:['shard','pink',.15]},
 spell:{g:'ABC',c:'pink',pj:['bolt','pink',.2]},
 quiz:{g:'？',c:'purple',hit(x,z,r){for(let i=0;i<7;i++)pop('？',i%2?'#ffffff':'#c77dff',[x,.8,z],rnd(.35,.75),[Math.sin(i*.9)*3,rnd(1.5,3.5),Math.cos(i*.9)*3],.9);boomP(x,.8,z,'purple',{n:26,v:6,s:.22,sh:'shard'});ring2(x,z,'purple',r*4.2,.55);octo(x,1.1,z,'purple',3.4,.35,1)}},
 cut:{g:'刀',c:'pink',line(x,z,a,l){for(let i=1;i<=5;i++){const d=l*i/5.5,q=i;later(.01+i*.025,()=>{moon(x+Math.sin(a)*d,.9,z+Math.cos(a)*d,a,PI/2,1.9,'pink',.38);boomP(x+Math.sin(a)*d,.4,z+Math.cos(a)*d,'pink',{n:8,v:4,s:.22,sh:'shard'})})}}},
 iso:{g:'△',c:'yellow',pj:['tri','yellow',.26]},
 right:{g:'◣',c:'yellow',line(x,z,a,l){for(let d=.8;d<l;d+=1.1){moon(x+Math.sin(a)*d,1,z+Math.cos(a)*d,a,d%2>1?.5:-.5,1.35,'yellow',.34);piece('tri',x+Math.sin(a)*d,.8,z+Math.cos(a)*d,0,2.6,0,.42,rc('yellow',1),.6,3)}}},
 circle:{g:'○',c:'yellow',hit(x,z,r){for(let i=0;i<3;i++)wave(x,z,CK.yellow[1],r*(2.2+i*1.1),.4+i*.14);for(let i=0;i<28;i++){const a=i*PI/14;piece('gem',x+Math.sin(a)*r,.1,z+Math.cos(a)*r,0,rnd(3,5),0,.2,rc('yellow'),.7,6,1)}}},
 mount:{g:'山',c:'green',hit(x,z,r){boomP(x,.2,z,'rock',{n:14,v:3.6,up:7,s:.26,sh:'rock'});boomP(x,.3,z,'green',{n:10,v:3,up:6,s:.2,al:1});ring2(x,z,'green',r*4,.45)}},
 rift:{g:'裂',c:'lava',line(x,z,a,l){for(let d=.5;d<l;d+=.7){boomP(x+Math.sin(a)*d,.1,z+Math.cos(a)*d,'lava',{n:5,v:1.4,up:7,s:.22,al:1});boomP(x+Math.sin(a)*d,.1,z+Math.cos(a)*d,'rock',{n:2,v:3,up:5,s:.24,sh:'rock'})}},tick(h,dt){const q=h.zone;if(!q||h.life<3)return;for(let i=rate(dt,16);i--;){const d=R()*q.l;piece('gem',q.x+Math.sin(q.a)*d,.05,q.z+Math.cos(q.a)*d,0,rnd(2,4),0,rnd(.1,.22),rc('lava'),.6,2,1)}}},
 tilt:{g:'傾',c:'green'},
 rock:{g:'石',c:'rock',pj:['rock','rock',.13]},
 stamp:{g:'票',c:'red',hit(x,z,r){for(let i=0;i<26;i++){const a=R()*7;piece('shard',x,.4,z,Math.sin(a)*rnd(2,7),rnd(2,7),Math.cos(a)*rnd(2,7),rnd(.14,.28),i%3?'#ffffff':'#ff3a26',rnd(.7,1.2),6)}ring2(x,z,'red',r*5,.6);ring2(x,z,'gold',r*3.4,.45)}},
 vote:{g:'表決',c:'gold'},
 ticket:{g:'罰',c:'red',pj:['shard','red',.17]},
 tube:{g:'毒',c:'acid',pj:['gem','acid',.13]},
 flask:{g:'毒',c:'acid',hit(x,z,r){boomP(x,.3,z,'acid',{n:26,v:5,up:7,s:.22,al:1});ring2(x,z,'acid',r*4.4,.6);pop('☠','#eaffc0',[x,1,z],1.1,[0,1,0],1)}},
 pool:{g:'蔓',c:'acid',hit(x,z,r){boomP(x,.2,z,'acid',{n:14,v:3.4,up:5,s:.18,al:1});ring2(x,z,'acid',r*3.6,.5)}},
 mix:{g:'爆',c:'lava',hit(x,z,r){for(const[k,s]of[['red',1],['water',.8],['purple',.6]]){boomP(x,.8,z,k,{n:18,v:8*s,up:8*s,s:.32*s+.08});octo(x,1.2,z,k,r*1.9*s,.36,1);ring2(x,z,k,r*3.8*s,.55)}pillar(x,z,'lava',r*.8,3.6,.4)}},
 meteor:{g:'隕',c:'lava',hit(x,z,r){boomP(x,.3,z,'lava',{n:18,v:6,up:6,s:.24,al:1});boomP(x,.3,z,'rock',{n:8,v:5,up:5,s:.24,sh:'rock'});ring2(x,z,'lava',r*4.4,.5)},tick(h,dt){const g=h.ms[0];if(!g.children||!g.children.length||!g.visible)return;const p=g.position;for(let i=rate(dt,40);i--;)piece('gem',p.x+rnd(-.2,.2),p.y+.3,p.z+rnd(-.2,.2),1.8,4,-1.4,rnd(.14,.34),rc('lava'),.4,0,1)}},
 quake:{g:'震',c:'rock',tick(h,dt){if(h.ms.length!=2||h.life<1.8)return;const p=h.ms[0].position,q=h.ms[0].scale.x/2.12;for(let i=rate(dt,120);i--;){const a=R()*7;piece(i%3?'rock':'gem',p.x+Math.sin(a)*q,.1,p.z+Math.cos(a)*q,Math.sin(a)*2,rnd(3,6),Math.cos(a)*2,rnd(.12,.26),rc(i%3?'rock':'lava'),.5,13,i%3?0:1)}}},
 armor:{g:'甲',c:'rock'},
 boulder:{g:'巨石',c:'rock',tick(h,dt){roll_(h,dt,'rock','rock')}},
 bowl:{g:'球',c:'bolt',tick(h,dt){roll_(h,dt,'bolt','bolt')},end(h){const p=h.ms[0].position;for(let i=0;i<10;i++)piece('pin',p.x,.4,p.z,rnd(-4,4),rnd(3,7),rnd(-4,4),.26,i%4?'#ffffff':'#ff3a26',1.2,9);octo(p.x,1,p.z,'bolt',3.4,.4,1)}},
 feather:{g:'羽',c:'bolt'},
 grav:{g:'↑',c:'purple',tick(h,dt,x,z){if(!h.zone)return;for(let i=rate(dt,22);i--;){const a=R()*7,q=R()*h.zone.r;piece(R()<.45?'arrow':'gem',x+Math.sin(a)*q,.05,z+Math.cos(a)*q,0,rnd(2.4,4.5),0,rnd(.12,.24),rc('purple'),.8,-2)}},hit(x,z,r){pillar(x,z,'purple',r,HH,.8);for(let i=0;i<14;i++){const a=R()*7,q=R()*r;piece('arrow',x+Math.sin(a)*q,.2,z+Math.cos(a)*q,0,rnd(4,7),0,.36,rc('purple'),.8,0)}ring2(x,z,'purple',r*4.4,.6)}},
 pend:{g:'擺',c:'yellow'},
 army:{g:'兵',c:'gold'},
 arrows:{g:'箭',c:'gold',hit(x,z,r){boomP(x,.2,z,'gold',{n:7,v:3,up:4,s:.16,al:1});ring2(x,z,'gold',r*2.8,.3)},tick(h,dt){const m=h.ms[0];if(!h.arr||!m.visible)return;const p=m.position;for(let i=rate(dt,40);i--;)piece('gem',p.x+rnd(-.7,.7),p.y+.6,p.z+rnd(-.7,.7),0,-9,0,.16,rc('gold'),.22,0,1)}},
 fire:{g:'烽',c:'lava',line(x,z,a,l){for(let d=.6;d<l;d+=.8)boomP(x+Math.sin(a)*d,.2,z+Math.cos(a)*d,'lava',{n:7,v:1.8,up:7,s:.24,al:1})},tick(h,dt){if(h.ms.length<3)return;for(let i=rate(dt,h.ms.length*1.6);i--;){const p=h.ms[R()*h.ms.length|0].position;piece('gem',p.x,.3,p.z,rnd(-.4,.4),rnd(2.5,4.5),rnd(-.4,.4),rnd(.12,.26),rc('lava'),.55,-1,1)}}},
 fly:{g:'板擦',c:'white',pj:['shard','white',.17]},
 rain:{g:'粉筆',c:'white',line(x,z,a,l){for(let i=1;i<6;i++)moon(x+Math.sin(a)*i*2,.8,z+Math.cos(a)*i*2,a,0,1.3,'white',.26);for(let i=0;i<26;i++){const d=R()*l,u=rnd(-.9,.9);piece('gem',x+Math.sin(a)*d+Math.cos(a)*u,.3,z+Math.cos(a)*d-Math.sin(a)*u,Math.sin(a)*4,rnd(2,5),Math.cos(a)*4,.18,['#ffffff','#ffe15a','#ff9fb4','#9fe0ff'][i%4],.6,9)}}},
 blink:{g:'瞬',c:'white'}};
SG.stamp3=SG.stamp;SG.bowl2=SG.bowl;
function roll_(h,dt,k,sh){const m=h.ms[0];if(!m||m.isMesh&&m.geometry==planeG)return;const p=m.position;for(let i=rate(dt,34);i--;)piece(sh,p.x+rnd(-.3,.3),p.y+rnd(-.2,.3),p.z+rnd(-.3,.3),rnd(-1.4,1.4),rnd(.5,3),rnd(-1.4,1.4),rnd(.14,.28),rc(k),.45,3);if((h.rk=(h.rk||0)-dt)<0){h.rk=.1;ring2(p.x,p.z,k,2,.3)}}
function hzFx(h,dt){const q=SG[h.sk];if(!q||h.nofx||!q.tick)return;const z=h.zone,p=h.ms[0]&&h.ms[0].position;if(q.tick.length>2&&!(z&&z.r!==undefined))return;if(!p&&!z)return;q.tick(h,dt,z?z.x:p.x,z?z.z:p.z)}
// 施放：徽章＋腳下八角陣＋碎片往身上聚集，出手時炸開
function castFx(n){const q=SG[n];if(!q)return;badge(n,Math.max(1.1,(SP[n].at||.4)+.75));ring2(TS.x,TS.z,q.c,4.4,.6)}
function castTick(dt){const q=SG[B.cs];if(!q||B.fired)return;for(let i=rate(dt,46);i--;){const a=R()*7,r=rnd(1.2,2),y=rnd(.2,2.4);piece(TK[D.id][1]=='rock'?'rock':'gem',TS.x+Math.sin(a)*r,y,TS.z+Math.cos(a)*r,-Math.sin(a)*r*2.6,(1.3-y)*2.6,-Math.cos(a)*r*2.6,rnd(.1,.2),rc(q.c),.36,0,1)}}
function castBoom(n){const q=SG[n];if(!q)return;const h=gy(TS.x,TS.z);boomP(TS.x,1.3+h,TS.z,q.c,{n:18,v:5.5,s:.2,al:1});octo(TS.x,1.35+h,TS.z,q.c,3.2,.35,1);ring2(TS.x,TS.z,q.c,5,.5);
 if(n=='tilt')later(.01,()=>addHz({life:4,upd(dt){for(let i=rate(dt,40);i--;){const x=P.x+rnd(-4,4),z=P.z+rnd(-4,4),a=Math.atan2(TS.x-x,TS.z-z);piece(i%2?'rock':'gem',x,.15,z,Math.sin(a)*6,.6,Math.cos(a)*6,rnd(.1,.2),rc(i%2?'rock':'green'),.6,1,i%2?0:1)}}}));
 if(n=='armor')for(let i=0;i<20;i++){const a=i*PI/10;piece('rock',TS.x+Math.sin(a)*2.4,.2,TS.z+Math.cos(a)*2.4,-Math.sin(a)*5,3.4,-Math.cos(a)*5,.3,rc('rock'),.45,2)}
 if(n=='army')pillar(TS.x,TS.z,'gold',1.2,3,.6);
 if(n=='feather')for(let i=0;i<34;i++)piece('gem',TS.x,1.5,TS.z,(P.x-TS.x)*rnd(.5,1.5)+rnd(-2,2),rnd(0,2.5),(P.z-TS.z)*rnd(.5,1.5)+rnd(-2,2),rnd(.14,.26),i%4?'#ffffff':'#cfd8ff',1.1,1.5,1);
 if(n=='blink'){for(let i=0;i<9;i++)piece('bolt',TS.x+rnd(-.5,.5),rnd(.4,2),TS.z+rnd(-.5,.5),0,.5,0,.5,i%2?'#ffffff':'#d42020',.3,0)}}
// 普攻特效：依老師配色與形狀，紅光攻擊一律轉紅
function teaFx(M,K,dir){const a=B.ang,sx=Math.sin(a),sz=Math.cos(a),g=K=='G',q=TK[D.id],k=g?'red':q[0],big=K!='w',y=1.2+gy(TS.x,TS.z),r=(M&&M.r||B.reach||2),f=M&&M.fx,x=TS.x+sx*.35,z=TS.z+sz*.35,s=clamp(r*.68,1.1,1.75)*(big?1.12:.9),sh=q[1];
 if(f=='thrust'){for(let i=0;i<(big?16:9);i++)piece(sh=='rock'?'gem':sh,x+sx*i*.12,y+rnd(-.12,.12),z+sz*i*.12,sx*rnd(6,13),rnd(-.6,.8),sz*rnd(6,13),rnd(.16,.3),rc(k),.26,0,sh!='tri'&&sh!='bolt');for(let i=1;i<4;i++)octo(x+sx*i*.5,y,z+sz*i*.5,k,1.5-i*.25,.2+i*.04,1)}
 else if(f=='slam'||B.leap){moon(x,y+.1,z,a,PI/2,s*1.1,k,.32);const X=TS.x+sx*r*.6,Z=TS.z+sz*r*.6;ring2(X,Z,k,g?7:5,.5);boomP(X,.2,Z,k,{n:18,v:5,up:6,s:.24,sh:sh});boomP(X,.2,Z,'rock',{n:6,v:4,up:5,s:.18,sh:'rock'})}
 else if(f=='burst'){ring2(TS.x,TS.z,k,8,.55);boomP(TS.x,1,TS.z,k,{n:26,v:7,s:.24,al:1})}
 else if(f=='splash')boomP(x,y,z,k,{n:20,v:2,up:2.5,dx:sx*5,dz:sz*5,s:.2,al:1});
 else{const roll=dir?-dir*.12:(B.alt?1:-1)*(big?.95:.6);moon(x,y,z,a,roll,s,k,big?.34:.24,(dir||(B.alt?1:-1))*-3);if(big)moon(x,y,z,a,roll+.25,s*.74,k,.26);if(big)ring2(TS.x+sx*r*.5,TS.z+sz*r*.5,k,3.8,.4);boomP(TS.x+sx*r*.6,y,TS.z+sz*r*.6,k,{n:big?12:6,v:3,s:.17,sh,dx:sx*3,dz:sz*3})}}
// 玩家出招：水藍色月牙，重打與終結技更大
let mRoll=0;function meFx(A){if(wp_fx(A))return;const a=yaw+PI,sx=Math.sin(a),sz=Math.cos(a),y=1.02+hop,f=A.fin,s=(1.15+held.len*.35)*(f&&f!='flurry'?1.55:A.heavy?1.25:1);
 if(f=='spin'){for(let i=0;i<3;i++)moon(P.x,y,P.z,a+i*2.1,0,s*1.05,'me',.36,-9);ring2(P.x,P.z,'me',5.4,.5)}
 else if(f=='giant'||f=='leap'){moon(P.x+sx*.4,y+.2,P.z+sz*.4,a,PI/2,s*1.2,'me',.36);const X=P.x+sx*1.5,Z=P.z+sz*1.5;ring2(X,Z,'me',f=='giant'?6.5:4.6,.5);boomP(X,.2,Z,'me',{n:f=='giant'?26:16,v:5,up:6,s:.24,al:1})}
 else{const L=A.pose==LM[2]?2:A.pose==HM[0]||A.pose==HM[2]||A.pose==LM[3]?1:0,rt=A.pose==LM[1]||A.pose==HM[3]||(f&&(mRoll^=1));if(L==2)for(let i=0;i<9;i++)piece('gem',P.x+sx*.5,y,P.z+sz*.5,sx*rnd(5,10)+rnd(-.6,.6),rnd(-.4,.6),sz*rnd(5,10)+rnd(-.6,.6),rnd(.12,.22),rc('me'),.22,0,1);else moon(P.x+sx*.15,y,P.z+sz*.15,a,L?PI/2-.15:rt?.22:-.22,s,'me',A.heavy?.32:.22,(rt?-1:1)*4);if(A.heavy&&!f)ring2(P.x+sx,P.z+sz,'me',2.8,.35)}}
function meHitFx(x,y,z,A,crit){const k=crit||A.crit?'gold':wp_ck();boomP(x,y,z,k,{n:A.fin?18:A.heavy?13:7,v:A.heavy?5:3.4,s:A.heavy?.2:.14,sh:A.heavy?'shard':'gem'});octo(x,y,z,k,A.fin?2.6:A.heavy?2:1.2,.24,1)}

/* ---------- 第三人稱：鏡頭固定在玩家右後方 ---------- */
// VW＝玩家選的視角；TP＝現在畫面用的視角（坐著一律第一人稱，起立後鏡頭才拉到右後方）
let VW=true,TP=false,tvK=0;try{VW=localStorage.getItem('moyu-view')!='1'}catch(e){}
function viewStep(dt){tvK=clamp(tvK+(VW&&!seated?dt:-dt)/.5,0,1);const v=tvK>.3;if(v!=TP){TP=v;showFish()}}
const gripT=new T.Group(),gripI=new T.Group();gripT.position.set(0,-.27,.02);gripI.rotation.y=-PI/2;gripT.add(gripI);me.eL.add(gripT);
// 每個姿勢：[身體左右轉, 前後彎, 持魚手抬, 持魚手橫擺, 手肘, 手腕]，[0]=蓄力 [1]=揮出
const TPL=[[[-.8,0,-1.5,-1.35,-.6,1],[.8,.12,-1.4,.8,0,1.35]],[[.8,0,-1.5,.95,-.7,1],[-.7,.12,-1.4,-1.15,0,1.35]],[[-.5,-.05,-.9,-.3,-1.6,.9],[.45,.22,-1.55,.1,0,1.5]],[[-.3,.28,.35,-.4,-.3,1.2],[.3,-.16,-2.6,.1,0,1.2]]],TPH=[[[0,-.28,-3,-.1,-.5,.6],[0,.45,-.8,.1,0,1.35]],[[-1.05,0,-1.6,-1.5,-.5,1.1],[1,.28,-1.3,.95,0,1.4]],[[-.3,.38,.55,-.3,-.2,1.2],[.3,-.26,-2.8,.1,0,1.3]],[[1.05,0,-1.6,1.05,-.7,1.1],[-.9,.28,-1.3,-1.3,0,1.4]]];
const mv_=[0,0,-.5,-.15,-.7,.35],mO=[-.3,.1,-.4],mLg=[0,0];let mYaw=PI,mRz=0,mBy=0,tpL=2.9,tpK=0;const trM=mkTrail();
function mePose(dt){const cine=cineT>0;{const on=TP&&cineQ()<.12&&blend<.35&&!noMe;mA=on?Math.min(1,mA+dt*9,ss(.45,.8,Math.hypot(cam.position.x-P.x,cam.position.z-P.z))):0;for(const m of meM)m.opacity=mA;me.g.visible=on&&mA>.02;gripT.visible=mA>.5}me.sh.visible=me.g.visible&&!fly;const y=gy(P.x,P.z);me.g.position.set(P.x,y+hop+flyY+pinY,P.z);me.sh.position.set(P.x,y+.013,P.z);
 const run=!fight&&!atk&&Math.hypot(pvx,pvz)>.4&&!seated,ty=seated?PI:run?Math.atan2(pvx,pvz):yaw+PI;mYaw=turn(mYaw,ty,(fight?30:12)*dt);me.g.rotation.y=mYaw;
 if(seated){sit(me,true);me.body.rotation.set(0,0,0);me.head.rotation.set(petHeld?.35:0,0,0);me.aL.rotation.set(petHeld?-.95:-.8,0,0);me.aR.rotation.set(-.8,0,0);me.eL.rotation.x=me.eR.rotation.x=-.75;return}
 sit(me,false);let g=[0,.05,-.5,-.12,-.75,.35],k=13,o=[-.3,.12,-.45],by=0,rz=0,lg=null;const w=Math.sin(bob*1.25)*.85*Math.min(1,vel);
 if(fly){g=[0,-1.05,-2.2,-.5,-.3,.6];o=[-2.2,.5,-.3];k=22;lg=[-.7,-.4]}else if(lev){g=[Math.sin(clock*3)*.4,-.4,-2.4,-.7+Math.sin(clock*9)*.3,-.4,.6];o=[-2.4,.7,-.4];lg=[-.5+Math.sin(clock*8)*.4,-.2]}
 else if(dash){const r=dash.dx*Math.cos(yaw)-dash.dz*Math.sin(yaw);rz=.62*r;by=-.17;g=[0,.3,-.9,-.5,-1,.4];o=[-.9,.5,-1];k=26;lg=[-.9*Math.sign(r||1),.6*Math.sign(r||1)]}
 else if(guard||guardT<.3){g=[.15,-.05,-1.5,.62,-.85,-.15];o=[-1.35,-.4,-.75];k=34;by=-.06;lg=[-.35,.3]}
 else if(atk){const A=atk;if(A.fin=='flurry'){const n=Math.floor(swing/.16+.5);g=TPL[n%2][1];k=28}else{const h=A.hits[0],i=LM.indexOf(A.pose),j=HM.indexOf(A.pose),S=A.fin=='spin'?TPH[1]:i>=0?TPL[i]:TPH[Math.max(0,j)];g=swing<h-.14?S[0]:swing<h+.32?S[1]:g;k=swing<h-.14?(A.heavy?15:24):swing<h+.32?38:11}o=[-.7,.45,-.9];by=-.07;lg=[-.55,.5]}
 else if(stunT>.05){g=[.2,-.28,-.9,-.9,-.5,.9];o=[-.9,.9,-.5];k=20;by=-.04}
 let wz=null;if(wp_r()){wz=wp_tp({g,o,k,by,rz,lg});g=wz.g;o=wz.o;k=wz.k;by=wz.by;rz=wz.rz;lg=wz.lg}for(let i=0;i<6;i++)mv_[i]=damp(mv_[i],g[i],k,dt);for(let i=0;i<3;i++)mO[i]=damp(mO[i],o[i],k*.8,dt);mRz=damp(mRz,rz,18,dt);mBy=damp(mBy,by,16,dt);
 const b=me.body;b.rotation.set(mv_[1],mv_[0],mRz);if(atk&&(atk.fin=='spin'||atk.sp)){const u=clamp((swing-.2)/.55,0,1);b.rotation.y+=PI*2*u*u*(3-2*u)}b.position.y=mBy+Math.abs(w)*.045;me.head.rotation.set(-mv_[1]*.6,-mv_[0]*.7,0);
 me.aL.rotation.set(mv_[2]+w*.25*(fight?.4:1),0,mv_[3]);me.eL.rotation.x=mv_[4];gripT.rotation.x=mv_[5];{const v=dt>0?clamp((mv_[0]-wpLp)/dt,-16,16):0;wpLp=mv_[0];wpLag=damp(wpLag,wp_r()==4&&!guard&&guardT>.3?-v*.075:0,guard||guardT<.3?30:9,dt);gripT.rotation.y=wpLag}gripT.scale.setScalar(grow);me.aR.rotation.set(mO[0]+w*.6,0,mO[1]);me.eR.rotation.x=mO[2];wp_ik(dt,wz);
 const kk=kickT>0?Math.sin(Math.min(1,(1-kickT/.5)*1.25)*PI):0,L=lg||[-w,w];for(let i=0;i<2;i++)mLg[i]=damp(mLg[i],L[i],24,dt);me.lL.rotation.x=mLg[0];me.lR.rotation.x=mLg[1]-1.5*kk;me.kL.rotation.x=.05+Math.max(0,mLg[0]*.9+.15);me.kR.rotation.x=.05+Math.max(0,mLg[1]*.9+.15)}
let noMe=0,mA=1;const meM=new Set();me.g.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)meM.add(o.material)});for(const m of meM)m.alphaHash=true; // 身體用淡入，不會突然冒出來
/* ---------- 可選學生：切換與主選單選角 ---------- */
const rl_mm=new Map(),rl_offI=new T.Group(),rl_fpL=new T.Group(),RL_AT=[0,-6.1],RL_DUR=1.35;
var rl_f2=null,rl_in=0,rl_a=.5,rl_av=0,rl_sc=1,rl_t=0,rl_from=null,rl_vw=[0,0],rl_first=0,rl_swp=null,rl_snd=0;
const rl_v=new Array(10).fill(0),rl_g=[0,0];
// 左手的第二條魚：第三人稱掛在 me.off，第一人稱掛在 me.offFP
{const o=me.off=new T.Group();o.position.set(0,-.27,.02);rl_offI.rotation.y=-PI/2;o.add(rl_offI);o.visible=false;me.eR.add(o);armL.add(rl_fpL);rl_fpL.rotation.set(-.3,0,1.72);rl_fpL.visible=false;me.offFP=rl_fpL}
me.g.traverse(o=>{if(o.isMesh)for(const b of[PAINT,CLOTH,SKIN,HAIR])if(o.material!==me.fm&&o.material.normalMap===b.normalMap&&o.material.roughness===b.roughness&&o.material.side===b.side&&!rl_mm.has(b))rl_mm.set(b,o.material)});
// 第一人稱手臂：每幀從手腕一路接到畫面右下（左手左下）外面的肩膀，看不到斷面；膚色、袖口、護腕跟著角色
const rl_arms=[[armR,1,1.25],[armL,-1,1.25],[hand,1,.28]].map(([g,s,q])=>{for(const c of[...g.children])if(c!==grip&&c!==rl_fpL){c.traverse(o=>o.isMesh&&o.geometry.dispose());g.remove(c)}const a=new T.Group(),b=new T.Group();g.add(a,b);if(g!==hand){a.scale.setScalar(1.3);b.scale.setScalar(1.3)}return{g,a,b,s,q,x:new T.Vector3(1,0,0)}}),RL_AL=2.3;
const rl_x=new T.Vector3(),rl_y=new T.Vector3(),rl_z=new T.Vector3(),rl_h=new T.Vector3(),rl_S=new T.Vector3(),rl_M=new T.Matrix4(),rl_q=new T.Quaternion();
function rl_skin(){const o=RL_LOOK[ROLE],K=o.skin,w=o.arm||1,sh=o.shirt,d=shadeC(sh,-.06),tr=shadeC(sh,-.045);for(const A of rl_arms){for(const g of[A.a,A.b])for(const c of[...g.children]){c.geometry.dispose();g.remove(c)}
 const h=handGeo(A.s,A.q,K);h.to(A.a,SKIN,false).position.y=A.g===hand?0:.018;const m=new Mix(),c=new Mix(),t=(q,L)=>q.add(loft(L.map(([y,r,k])=>[y,r*w,r*.93*w,0,0,k]),22),0,[0,0,0],[PI/2,0,0]);
 t(m,[[-.034,.012,K],[-.026,.022,K],[-.01,.0275,K],[.03,.0285,K],[.1,.036,K],[.17,.043,K],[.24,.045,K],[.34,.047,K]]);m.to(A.b,SKIN,false);
 t(c,[[.225,.044,d],[.212,.062,tr],[.216,.068,tr],[.25,.069,tr],[.254,.066,sh],[.3,.069,sh],[.42,.073,d],[.6,.076,sh],[1,.08,sh],[1.5,.082,sh],[RL_AL,.082,sh]]);
 const r=A.g===armL;if(o.rl==1)t(c,[[.05,.028,'#ff7a2e'],[.054,.037,'#ff7a2e'],[.096,.04,'#ff7a2e'],[.1,.03,'#ff7a2e']]);if(o.rl==2){if(r)for(let i=0;i<3;i++)t(c,[[.05+i*.014,.028,'#f3e4c4'],[.053+i*.014,.034,'#f3e4c4'],[.062+i*.014,.035,'#f3e4c4'],[.065+i*.014,.029,'#f3e4c4']]);else t(c,[[.05,.028,'#23252b'],[.054,.036,'#23252b'],[.08,.038,'#23252b'],[.084,.03,'#23252b']])}if(o.pin)for(let i=0;i<14;i++){const a=i/14*PI*2;c.add(new T.TubeGeometry(new T.CatmullRomCurve3([[.26,.0665],[.3,.069],[.6,.076],[1,.08],[1.5,.082],[RL_AL,.082]].map(([z,r])=>new T.Vector3(Math.cos(a)*r*w,Math.sin(a)*r*.93*w,z))),14,.0011,4),o.pin)}c.to(A.b,CLOTH,false)}}
// h：手的位置、S：畫面外的肩膀（都在鏡頭座標），ax：握住的東西朝哪邊（沒有就手心朝下）
function rl_aim(A,h,S,ax,flat){const{a,b,s}=A,z=rl_z,x=rl_x,y=rl_y;z.copy(S).sub(h).normalize();if(flat)z.lerp(flat,.55).normalize();if(ax)x.copy(ax).multiplyScalar(-s);else x.set(1,0,0);x.addScaledVector(z,-x.dot(z));if(ax)x.addScaledVector(A.x,.2);x.addScaledVector(z,-x.dot(z)).normalize();A.x.copy(x);y.crossVectors(z,x);a.quaternion.setFromRotationMatrix(rl_M.makeBasis(x,y,z));
 const k=A.g===hand?1.25:1.3;b.position.copy(z).multiplyScalar(.042*k);if(!flat)b.position.addScaledVector(y,.016*k);z.copy(S).sub(h).sub(b.position).normalize();x.addScaledVector(z,-x.dot(z)).normalize();y.crossVectors(z,x);b.quaternion.setFromRotationMatrix(rl_M.makeBasis(x,y,z));if(A.g===hand)b.position.divideScalar(k)}
function rl_reach(){const p=vc.aspect,X=.55+.25*Math.min(p,2.6),dual=ROLE==1&&held,f=(s,h,y)=>{const c=ss(-.12,.45,-h.x*s);return rl_S.set(s*X,y-(p<1?.6:-.08)*c,.1-.45*c)};if(ROLE==1&&!held)armL.visible=false;
 if(armR.visible){rl_aim(rl_arms[0],armR.position,f(1,armR.position,-.42),rl_h.set(1,0,0).applyQuaternion(grip.quaternion));let two=0;if(wp_big()&&held){const p=armR.position,l=armL.position;two=1-ss(.3,.62,Math.hypot(l.x-p.x+.07,l.y-p.y+.13,l.z-p.z-.05));if(two>0)l.lerp(rl_z.copy(p).addScaledVector(rl_h.set(1,0,0).applyQuaternion(grip.quaternion),-.125),two)}rl_aim(rl_arms[1],armL.position,f(-1,armL.position,-.5),dual?rl_h.set(1,0,0).applyQuaternion(rl_fpL.quaternion):two>.4?rl_h.set(1,0,0).applyQuaternion(grip.quaternion):null)}
 if(hand.visible){cam.updateMatrixWorld();rl_q.copy(cam.quaternion).invert();const r=hand.rotation.z;hand.quaternion.copy(cam.quaternion);rl_h.copy(hand.position).applyMatrix4(rl_M.copy(cam.matrixWorld).invert());rl_aim(rl_arms[2],rl_h,rl_S.set(.55+.35*Math.min(cam.aspect,2.6),-.75,-.2),null,rl_fl.set(.12,.3,1).normalize().applyQuaternion(rl_q))}}
const rl_fl=new T.Vector3();
const rl_own=()=>FISH.find(f=>f.id==ROLES[ROLE].fish)||FISH[0];
// 摸魚：約七成摸到自己的魚，其他隨機（只加分、點亮圖鑑）
function rl_next(){if(R()<.7)return rl_own();const L=FISH.filter(f=>f!==rl_own());let t=R()*L.reduce((a,f)=>a+f.w,0);for(const f of L)if((t-=f.w)<0)return f;return L[0]}
function rl_show(){const on=ROLES[ROLE].id=='dual'&&!!(held||mode=='menu');me.off.visible=on;rl_fpL.visible=on;if(held&&!TP&&mode!='menu'&&cur.id=='sail')fishM.sail.rotation.x=1.2;if(on&&!rl_f2)rl_f2=makeFish(rl_own());if(!rl_f2)return;rl_f2.removeFromParent();rl_f2.setDmg(0);if(!on)return;const s=.25+rl_own().len*.29;rl_f2.scale.setScalar(s);rl_f2.position.set(.37*s,0,0);rl_f2.rotation.set(0,0,0);(TP||mode=='menu'?rl_offI:rl_fpL).add(rl_f2)}
// 換模型：me 這個物件不變，只把裡面的骨架換掉；材質重複使用、幾何立刻釋放
function rl_build(i){const o=RL_LOOK[i],n=person(o),fm=me.fm,ofm=n.fm;n.g.traverse(q=>{if(!q.isMesh)return;if(q.material===ofm){q.material=fm;return}let m=rl_mm.get(q.material);if(!m){m=rimOn(q.material.clone(),'#fff4e0',.36);m.alphaHash=true;rl_mm.set(q.material,m);meM.add(m)}q.material=m});ofm.dispose();n.fm=fm;n.rd=1;n.ex='';n.face('calm');
 gripT.removeFromParent();me.off.removeFromParent();me.g.traverse(q=>{if(q.isMesh)q.geometry.dispose()});scene.remove(me.g,me.sh);me.sh.geometry.dispose();
 const off=me.off,fp=me.offFP,v=me.g.visible;Object.assign(me,n);me.off=off;me.offFP=fp;me.eL.add(gripT);me.eR.add(off);me.g.scale.setScalar(o.hgt||1);me.g.visible=v;scene.add(me.g)}
const rl_open=()=>rec.top>=3,rl_lk=i=>!!ROLES[i].need&&!rl_open();
function setRole(i){const N_=ROLES.length;i=((i|0)%N_+N_)%N_;if(i!=ROLE||me.o.rl!=RL_LOOK[i].rl)rl_build(i);ROLE=i;if(!MP&&!rl_lk(i))try{localStorage.setItem('moyu-role',i)}catch(e){}if(mode=='menu'||!held)cur=rl_own();else held=cur=rl_own();showFish();rl_skin();rl_hud();rl_card();typeof wp_onRole=='function'&&wp_onRole()}
// 體力旁的魚圖示換成自己的魚
const RL_SH={tilapia:['M3 5 21 16C34 2 62 0 80 8 90 12 96 17 97 20 96 24 90 29 80 32 62 40 34 38 21 24L3 35C8 25 8 15 3 5Z','M20 20H78M34 11 38 29M43 9 47 31M52 8 56 32M61 9 65 31'],
 ribbon:['M1 25C18 21 34 15 52 12 70 9 86 9 99 17 96 22 92 25 86 26 68 29 46 27 26 26 14 26 8 26 1 25Z','M14 24 88 18M34 18 36 25M46 15 48 26M58 13 60 26M70 12 72 26'],
 sail:['M2 3 15 17C22 14 26 13 30 12 30 4 38 0 58 1L60 11C68 12 74 15 80 18L99 20 80 23C70 29 60 32 46 31 34 30 24 27 15 23L2 37C7 26 7 14 2 3Z','M20 20H78M34 14 37 28M43 12 46 30M52 12 55 30M61 13 64 28'],
 grass:['M2 4 17 15C28 5 44 2 62 4 80 6 92 13 98 20 92 29 78 36 60 37 42 38 28 33 17 25L2 36C8 26 8 14 2 4Z','M20 20H82M30 11 34 30M40 8 44 33M50 7 54 34M60 7 64 34M70 9 74 32'],
 flounder:['M2 8 15 17C26 4 42 1 60 2 82 4 94 14 98 20 94 28 82 37 60 38 42 39 26 36 15 23L2 33C7 25 7 15 2 8Z','M20 20H70M30 10 34 30M42 6 46 34M54 5 58 35M66 7 69 33'],
 flying:['M8 7 23 17C32 12 40 11 47 11L22 1C40 0 58 3 66 11 82 11 92 15 96 20 92 27 78 31 62 31 46 31 34 27 23 23L3 38C10 27 12 16 8 7Z','M24 20H78M36 14 39 27M46 13 49 29M56 13 59 29M66 13 69 29']};
const RL_IC={tilapia:'#b3c0c6',ribbon:'#dcecf8',sail:'#5b93f0',flying:'#74d4ec',grass:'#b7c95c',flounder:'#c79a5e'},rl_ico=(id,c=RL_IC[id])=>`<svg viewBox="0 0 100 40"><path d="${RL_SH[id][0]}" fill="${c}"/><circle cx="${id=='ribbon'?89:id=='sail'?74:86}" cy="${id=='ribbon'?16:18}" r="2.8" fill="#17352b"/></svg>`;
function rl_hud(){const s=RL_SH[ROLES[ROLE].fish];$('fbody').setAttribute('d',s[0]);const b=$('fic').querySelector('svg>path');b&&b.setAttribute('d',s[1])}
function rl_card(){const r=ROLES[ROLE],f=rl_own();$('rl_nm').textContent=r.name;$('rl_wp').textContent=r.weapon;$('rl_fs').innerHTML=rl_ico(f.id)+f.n+(r.id=='dual'?' ×2':'');const lk=rl_lk(ROLE);$('rl_ds').textContent=lk?`尚未解鎖：打到第四位老師（${BOSS[3].t}）就能使用。`:r.desc;$('rl_c').classList.toggle('lk',lk);for(const n of['play','cont','free'])$(n).disabled=lk;$('rl_bs').innerHTML=['攻擊','攻速','防禦','血量'].map((n,i)=>{const v=r.st[i],M=v>5?10:5;return`<div role="img" aria-label="${n} ${v}／10">${n}<span class="${M>5?'x2':''}">${Array.from({length:M},(_,k)=>`<i class="${k<v?'on':''}"></i>`).join('')}</span></div>`}).join('');[...$('rl_dt').children].forEach((e,i)=>{e.className=i==ROLE?'on':'';e.setAttribute('aria-pressed',i==ROLE)})}
// 換人：小爆光、角色彈出來、鏡頭轉到正面
function rl_pick(i,dir){if(mode!='menu')return;i=(i+ROLES.length)%ROLES.length;if(i==ROLE)return;setRole(i);rl_sc=.55;rl_t=0;const x=RL_AT[0],z=RL_AT[1],k=['cyan','green','red','purple','wp4','wp5'][i];puffs(x,.7,z,9,.75);ring2(x,z,k,3.4,.5);boomP(x,.9,z,k,{n:14,v:3.4,s:.13,al:1});let t=.32;const b=(rl_a+PI)%(PI*2),c=(b<0?b+PI*2:b)-PI;rl_a=c;rl_swp={t:0,a:c,b:t+(dir>0&&c>t?PI*2:dir<0&&c<t?-PI*2:0)};rl_av=0;if(ac){sfx.whoosh();chime(554.4*[1,1.189,.749,1.335,.56,.89][i],.18,.8)}}
const RL_IDLE=[ // [身體轉, 彎, 持魚手抬, 橫擺, 手肘, 手腕, 左手抬, 橫擺, 左手肘, 左手腕]
 [.1,.02,-.42,-.16,-.95,.3,.1,.12,-.25,0],[.0,.06,-.5,-.34,-.7,.72,-.5,.34,-.7,.72],[.12,-.03,-.75,-.2,-2.02,.22,.12,.2,-.3,0],[-.28,.08,-.55,.12,-1.3,.55,-.75,.02,-1.45,0],[-.7,0,-.7,-.2,-2.2,.1,.12,.2,-.3,0],[.12,.02,-.1,-.5,-.95,-.35,.1,.14,-.3,0]],
 RL_ACT=[[[0,1],[1,0]],[[0,1],[1,0]],[[0,2]],[[2,0],[0,1]],[[1,1]],[[0,1],[1,0]]];
function rl_pose(dt){rl_t+=dt;const k=me,G=RL_IDLE[ROLE],C=rl_t%6.5,t=C-3.6,sd=Math.floor(rl_t/6.5);k.g.visible=k.sh.visible=true;for(const m of meM)m.opacity=1;gripT.visible=true;gripT.scale.setScalar(1);rl_sc=damp(rl_sc,1,11,dt);const z=RL_LOOK[ROLE].hgt||1;k.g.scale.setScalar(z*(rl_sc+.09*Math.sin((1-rl_sc)*14)));k.g.position.set(RL_AT[0],0,RL_AT[1]);k.g.rotation.y=.12*Math.sin(clock*.4);k.sh.position.set(RL_AT[0],.013,RL_AT[1]);sit(k,false);
 let g=G,q=7,L=null,o=null;const hv=wp_big(),w=hv?.62:.34,s2=hv?.2:.14;if(t>0&&t<2){const S=(sd%2?TPH:TPL)[(hv?[0,1]:ROLE==3?[2,0]:[1,0])[sd%2]],A=t<w?S[0]:t<w+.62?S[1]:null;if(A){g=A;q=t<w?(hv?8:14):hv?24:34;L=t<w?[-.3,.3]:[-.6,.45]}
  if(ROLE==1){const u=t-.2,B_=u<w?S[0]:u<w+.5?S[1]:null;if(B_)o=[B_[2],-B_[3],B_[4],B_[5]]}else if(A)o=[-.7,.5,-.9,0];if(t>w&&t-dt<=w){rl_v.sw=1;slashAt()}}
 else rl_v.sw=0;
 for(let i=0;i<6;i++)rl_v[i]=damp(rl_v[i],g[i],q,dt);const O=o||G.slice(6);for(let i=0;i<4;i++)rl_v[6+i]=damp(rl_v[6+i],O[i],q,dt);for(let i=0;i<2;i++)rl_g[i]=damp(rl_g[i],L?L[i]:[-.03,.05][i],14,dt);
 const br=Math.sin(clock*2.1)*.022,sw=Math.sin(clock*.9)*.035;k.body.rotation.set(rl_v[1]+br*.5,rl_v[0]+sw,0);k.body.position.y=.012+.05*Math.min(1,Math.abs(rl_v[0]+sw))+.06*Math.min(1,Math.abs(rl_v[1]+br*.5)*1.5);k.head.rotation.set(-rl_v[1]*.6-br,-rl_v[0]*.75+.22*Math.sin(clock*.53)*(L?0:1),.04*Math.sin(clock*.7));k.aL.rotation.set(rl_v[2]+br,0,rl_v[3]);k.eL.rotation.x=rl_v[4];gripT.rotation.x=rl_v[5];k.aR.rotation.set(rl_v[6]-br,0,rl_v[7]);k.eR.rotation.x=rl_v[8];k.off.rotation.x=rl_v[9];k.lL.rotation.x=rl_g[0];k.lR.rotation.x=rl_g[1];k.kL.rotation.x=k.kR.rotation.x=.06;
 fishM[cur.id].tail.rotation.y=Math.sin(clock*9)*.35;if(rl_f2)rl_f2.tail.rotation.y=Math.sin(clock*9+1)*.35;settle(k,dt,true,false);TS.x=tlx=4.1;TS.tx=4.1}
function slashAt(){moon(RL_AT[0],[1,1.05,1.05,.95,1.05][ROLE],RL_AT[1]+.05,0,.18,[.62,.66,.85,.46,1.1][ROLE],'me',.3)}
// 鏡頭：繞著角色轉；用畫面偏移把角色放在按鈕與卡片之間的空位
function rl_view(real){if(mode=='menu'){const e=$('rl_st').getBoundingClientRect(),w=innerWidth,h=innerHeight,por=w<h;if(rl_swp){const s=rl_swp;s.t+=real/.85;const u=Math.min(1,s.t),q=1-Math.pow(1-u,3);rl_a=s.a+(s.b-s.a)*q;if(u>=1){rl_swp=null;rl_av=0}}else{rl_av=damp(rl_av,.3,1.2,real);rl_a+=rl_av*real}
  const s=Math.sin(rl_a),c=Math.cos(rl_a),H=ROLE==4?2.2:ROLE==2?1.98:1.8,near=Math.max(1,h/Math.max(120,e.height)),r=por?3.05:2.9,x=RL_AT[0]+s*r,z=RL_AT[1]+c*(c>0?r*.98:2.5),d=Math.hypot(x-RL_AT[0],z-RL_AT[1]);cam.position.set(x,1.42,z);cam.lookAt(RL_AT[0],.86,RL_AT[1]);cam.fov=clamp(2*Math.atan(H*near/2/d)*180/PI,34,95);
  const ox=w/2-(e.left+e.width/2),oy=h/2-(e.top+e.height/2);if(!rl_first){rl_vw=[ox,oy];rl_first=1}const k=1-Math.exp(-9*real);rl_vw[0]+=(ox-rl_vw[0])*k;rl_vw[1]+=(oy-rl_vw[1])*k;cam.setViewOffset(w,h,rl_vw[0],rl_vw[1],w,h);rl_from=null;return}
 if(mode=='end'){for(const m of meM)m.opacity=1;gripT.visible=me.off.visible=false}if(rl_in<=0)return;const f=rl_from;if(mode!='play'||!f){rl_in=0;cam.clearViewOffset();return}if(!f.on){f.on=1;if(!fight&&!after){TS.x=tlx=4.1}}rl_in-=real/RL_DUR;const u=clamp(1-rl_in,0,1),q=u*u*(3-2*u);Q1.copy(cam.position);Q.copy(cam.quaternion);cam.position.copy(f.p).lerp(Q1,q);cam.position.y+=Math.sin(PI*q)*.95;cam.quaternion.copy(f.q).slerp(Q,q);cam.fov=f.f+(cam.fov-f.f)*q;if(rl_in<=0){rl_in=0;cam.clearViewOffset();cam.updateProjectionMatrix()}else cam.setViewOffset(innerWidth,innerHeight,f.v[0]*(1-q),f.v[1]*(1-q),innerWidth,innerHeight)}
function rl_go(){if(mode!='menu')return;rl_in=1;rl_from={p:cam.position.clone(),q:cam.quaternion.clone(),f:cam.fov,v:[...rl_vw]};rl_first=0;me.g.scale.setScalar(RL_LOOK[ROLE].hgt||1);puffs(RL_AT[0],.8,RL_AT[1],12,1);ring2(RL_AT[0],RL_AT[1],'gold',3.6,.45)}
function rl_boot(){let i=0;try{i=clamp(+localStorage.getItem('moyu-role')|0,0,ROLES.length-1)}catch(e){}if(rl_lk(i))i=0;const st=$('menu');$('rl_dt').innerHTML=ROLES.map(r=>`<button aria-label="選擇${r.name}"></button>`).join('');[...$('rl_dt').children].forEach((e,j)=>e.onclick=()=>rl_pick(j,j>ROLE?1:-1));$('rl_p').onclick=()=>rl_pick(ROLE-1,-1);$('rl_n').onclick=()=>rl_pick(ROLE+1,1);$('rl_how').onclick=()=>{const o=st.classList.toggle('how');$('rl_how').textContent=o?'收起玩法':'玩法說明';$('rl_how').setAttribute('aria-expanded',o)};
 addEventListener('keydown',e=>{if(mode!='menu'||!$('bookp').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;const d=e.code=='ArrowLeft'||e.code=='KeyA'?-1:e.code=='ArrowRight'||e.code=='KeyD'?1:0;if(d){e.preventDefault();rl_pick(ROLE+d,d)}});
 let s=null;st.addEventListener('pointerdown',e=>{s=e.target.closest('button')?null:[e.clientX,e.clientY,e.pointerId]});addEventListener('pointerup',e=>{if(!s||e.pointerId!=s[2])return;const x=e.clientX-s[0],y=e.clientY-s[1];s=null;if(Math.abs(x)>44&&Math.abs(x)>Math.abs(y)*1.4)rl_pick(ROLE+(x<0?1:-1),x<0?1:-1)});addEventListener('pointercancel',e=>{if(!s||e.pointerId!=s[2])return;const x=(e.clientX||s[0])-s[0];s=null;if(Math.abs(x)>44)rl_pick(ROLE+(x<0?1:-1),x<0?1:-1)});setRole(i)}
// 特寫鏡頭的比重：淡入 0.28 秒，結束前 0.42 秒就開始平順地回到玩家身後
function cineQ(){if(cineT<=0)return 0;const u=clamp(Math.min((cineLen-cineT)/.28,cineT/.42),0,1);return u*u*(3-2*u)}
function meTrail(){const h0=atk?atk.hits[0]:0,on=TP&&atk&&held&&me.g.visible&&(atk.wp?!wpF&&wp_tr(atk):atk.fin=='flurry'||swing>h0-.17&&swing<h0+.16),Q=trM;if(on){me.g.updateMatrixWorld(true);const s=.25+held.len*.29;tA.set(s*.15,0,0).applyMatrix4(gripI.matrixWorld);tB.set(s*wp_tipX(),0,0).applyMatrix4(gripI.matrixWorld);Q.h.unshift([tA.x,tA.y,tA.z,tB.x,tB.y,tB.z])}else Q.h.pop();if(Q.h.length>Q.n)Q.h.length=Q.n;Q.m.visible=Q.h.length>1;if(!Q.m.visible)return;const p=Q.m.geometry.attributes.position,c=Q.m.geometry.attributes.color;for(let i=0;i<Q.n;i++){const h=Q.h[Math.min(i,Q.h.length-1)],k=Math.max(0,1-i/Q.h.length);p.setXYZ(i*2,h[0],h[1],h[2]);p.setXYZ(i*2+1,h[3],h[4],h[5]);const w_=WP_TR[wp_r()];if(w_){c.setXYZW(i*2,w_[0],w_[1],w_[2],k*.35);c.setXYZW(i*2+1,w_[3],w_[4],w_[5],k*.95)}else{c.setXYZW(i*2,.05,.35,.9,k*.35);c.setXYZW(i*2+1,.75,.97,1,k*.95)}}p.needsUpdate=c.needsUpdate=true}
function tpCam(por,e,ey,real){const s=Math.sin(yaw),c=Math.cos(yaw),back=por?3:2.7,side=por?.72:1.02,ox=s*back+c*side,oz=c*back-s*side,L=Math.hypot(ox,oz),l=Math.max(.45,ray(P.x,P.z,ox/L,oz/L,L+.35)-.35);if(tvK<.06){tpL=l;tpK=fight&&lock?1:0}tpL=l<tpL?damp(tpL,l,30,real):damp(tpL,l,5,real);const k=tpL/L,by=ey-(seated?1.4:1.5)+(hop+flyY)*.6;
 cam.position.set(P.x+ox*k,by+2.02+(1-k)*.45,P.z+oz*k);tpK=damp(tpK,fight&&lock&&B.st!='dead'&&!fly?1:0,9,real);
 W.set(P.x-s*Math.cos(pitch)*5+c*side*.55,by+1.35+Math.sin(pitch)*5,P.z-c*Math.cos(pitch)*5-s*side*.55);A.set(TS.x,1.12+(B.gy||0),TS.z);W.lerp(A,tpK);if(e>0){cam.position.lerp(A.set(DX,1.95*(por?1:.86)+.1,DZ+.45+1.72*(por?1:.86)),e);W.lerp(A.set(DX,.66,DZ+.3),e)}}
function setView(v){VW=v;try{localStorage.setItem('moyu-view',v?'3':'1')}catch(e){}$('pview').textContent=v?'視角：第三人稱':'視角：第一人稱'}

CK.gray=['#2a3040','#ffffff','#ffffff'];const reT=(t,f)=>{const n=tex(256,256,f);t.isDataTexture=false;t.source=n.source;t.format=n.format;t.type=n.type;t.flipY=true;t.colorSpace=n.colorSpace;t.generateMipmaps=true;t.unpackAlignment=4;t.needsUpdate=true};reT(arcT,(x,W,H)=>{x.clearRect(0,0,W,H);const s=document.createElement('canvas');s.width=512;s.height=128;strokes(s.getContext('2d'),512,128,'gray');x.save();x.translate(W/2,H/2);const R1=W*.48,n=110;for(let i=0;i<n;i++){const u=i/n,h=W*.2*Math.pow(Math.sin(PI*(.06+.92*u)),.7);x.save();x.rotate(PI/2-1.15+2.3*u);x.drawImage(s,u*504,0,8,128,-2,-R1,R1*2.3/n*1.5+2,h);x.restore()}x.restore()});reT(ringT,(x,W)=>{x.clearRect(0,0,W,W);x.drawImage(ensoT('gray').image,0,0,W,W)});
/* ---------- 施放 ---------- */
let cineAt={};
// 三個招牌特技每場至少各放一次：依血量或時間補放還沒用過的；沒放完之前老師會撐住最後一點血
function unused(){if(D.ult)return[];return D.lines&&B.used?D.lines.s.map(q=>q.slice(1)).filter(q=>!B.used[q]):[]}
function dueSp(h){const bq=bo_due(h);if(bq!==undefined)return bq;const U=unused();if(!U.length||B.chain||clock<B.dueT)return null;const n=D.lines.s.length-U.length,want=B.p2?9:h<.7||B.ft>22?2:h<.88||B.ft>8?1:0;if(n>=want)return null;const C=U.filter(q=>B.p2||D.f1.some(c=>c.includes('*'+q)));return C.length?C[R()*C.length|0]:null}
function castSp(n){if(noAu())return;n=bq_alt(n);n=bo_alt(n);if(!n){nextMove(dst(),B.hp/HPMAX,.35);return}const S=SP[n],h=B.hp/HPMAX,cw=S.pre?1:LV.c;B.cs=n;B.mv=D.mv?{...S.p,at:S.at*cw,K:'W'}:{at:S.at};B.from=snap();B.fired=0;B.path=null;B.kind=S.y?'w':'W';B.leap=B.spin=B.both=false;B.dir=0;B.ang=face_();go('cast',D.ult?S.dur*.8:S.dur-S.at*(1-cw));if(MP){mpCast(n,S,h);return}FXK=n;S.pre&&later(.001,()=>S.pre(dst(),h));FXK=null;castFx(n);
 if(S.cine&&clock-(cineAt[n]||-99)>11){cineAt[n]=clock;startCine(S.cine,D.t,S.v)}else if(S.cine){say(S.v);pop(S.cine,'#ffffff',[TS.x,2.2,TS.z],.42,[0,.25,0],1)}
 pop('！',S.y?'#ffd21f':'#ff3b30',[TS.x,2.2,TS.z],.45,[0,.3,0],.5);sfx.warn()}
function castUpdate(dt,d,h){if(B.bo_r)h=Math.min(h,.5);const S=SP[B.cs],el=B.len-B.t;if(!B.fired){B.ang=turn(B.ang,face_(),(S.pre?1:6)*dt);castTick(dt);if(el>=B.mv.at){B.fired=1;B.used[B.cs.replace(/\d+$/,'')]=1;FXK=B.cs;castBoom(B.cs);MP?mpX(mpK(B.ks)+'f',B.cs,()=>S.fire(dst(),h)):S.fire(d,h);FXK=null}}
 if(B.path){const p=B.path[0],dx=p[0]-TS.x,dz=p[1]-TS.z,l=Math.hypot(dx,dz),v=30*dt;if(l<=v||l<.2){TS.x=p[0];TS.z=p[1];B.path.shift();if(!B.path.length)B.path=null}else{TS.x+=dx/l*v;TS.z+=dz/l*v;B.ang=Math.atan2(dx,dz);puffs(TS.x,.2,TS.z,1,.5)}}
 if(B.t<=0)nextMove(dst(),h,D.ult?.35:1.15)}
function farSet(d,h){if(B.bo_b){combo_(BO_M,d,h);return}if(B.bo_r)h=Math.min(h,.5);combo_(h<=.5&&B.p2?D.f2:D.f1,d,h)}
function chainStart(){ // 隱藏導師：第一下沒擋到就一路連到底，只有完美格擋能脫身
 if(!B.chain)toast('被連住了！看準完美格擋脫身',1.4);if(!B.chain||B.q.length<4)B.q=Array.from({length:26},(_,i)=>'wlwrwwX'[i%7]);B.chain=1}

/* ---------- 每格更新 ---------- */
let poiC='';
// 燃燒／強酸：每秒 5 點、持續 4 秒；強酸還會腐蝕手上的魚，側閃可以甩掉
function ignite(){if(dash||fly||lev||inv>0&&brn<=0)return;if(brn<=0)toast('燒起來了！快離開',1);brn=4}
function corrode(){if(dash||fly||lev)return;if(acd<=0)toast('強酸腐蝕！側閃甩掉',1.2);acd=4}
function dotUpdate(dt){bq_tick(dt);bo_tick(dt);sc_tick(dt);ge_tick(dt);
 if(acd>0&&dash){acd=0;for(let i=0;i<10;i++)pop('●','#eaff3a',[P.x,.9,P.z],rnd(.06,.12),[rnd(-3,3),rnd(1,3),rnd(-3,3)],.5);toast('甩掉了！',.7)}
 if(acd>0){acd-=dt;gRest=0;gst=Math.max(5,gst-8*dt)}if(brn>0)brn-=dt;
 if((brn>0||acd>0)&&(dotT-=dt)<=0){dotT=.5;const n=(brn>0?1:0)+(acd>0?1:0);hitMe(2.5*n);for(let i=0;i<3;i++)pop('●',brn>0&&i<2?'#ff7a1a':acd>0?'#eaff3a':'#ffd34d',[P.x+rnd(-.3,.3),rnd(.5,1.4),P.z+rnd(-.3,.3)],rnd(.06,.13),[0,rnd(.6,1.4),0],.5)}
 if(pinT>0)pinT-=dt;pinY=damp(pinY,pinT>0?-.55:0,14,dt);
 // 站在巨人的肩膀上：變大期間不會被打斷，破防值累積到結束才倒下
 if(B.st=='dead'||morph())B.big=0;
 if(B.big>0){B.kv=0;if((B.big-=dt)<=0){B.big=0;puffs(TS.x,1,TS.z,10,1);if(B.post>=PM&&B.st!='dead'){stagger();toast('巨人倒下了，快打！',1.3)}else toast('老師變回來了',.9)}else if(R()<dt*14)pop('●','#b48cff',[TS.x+rnd(-.9,.9),rnd(.2,2.8),TS.z+rnd(-.9,.9)],.08,[0,1.6,0],.5)}
 B.bk=damp(B.bk||0,B.big>0?1:0,7,dt);tea.g.scale.setScalar((D.size||1.21)*(1+.45*B.bk))}
function extraUpdate(dt,real){
 if(cineT>0){cineT-=real;inv=Math.max(inv,.2);if(cineT<=0)endCine()}
 const e=Math.exp(-13*real);camK.x*=e;camK.y*=e;camK.r*=e;camK.f*=Math.exp(-9*real);
 flashTea(fight&&B.flash>.07?.95:0);
 if(!fight||cineT>0)return;
 hzUpdate(dt);pjUpdate(dt);if(!fight)return;mobUpdate(dt);dotUpdate(dt);
 if(windF){windF.t-=dt;const d=dst();if(windF.t<=0)windF=null;else if(!fly&&!lev&&d>1.3){const k=windF.v*Math.min(1,windF.t*2);move(P,(TS.x-P.x)/d*k*dt,(TS.z-P.z)/d*k*dt);for(const p of props)if(R()<dt*2){p.b.wakeUp();p.b.velocity.x+=(TS.x-P.x)/d*1.6;p.b.velocity.z+=(TS.z-P.z)/d*1.6}}}
 tiltR=damp(tiltR,windF?.13:0,4,real);
 if(pois>0){pois-=dt;poisT-=dt;if(poisT<=0){poisT=.5;hitMe(1.8*D.dm);pop('●','#8aff4a',eye(.8,-.3),.06,[rnd(-.4,.4),.7,rnd(-.4,.4)],.5)}}
 if(lev){lev.t+=dt;const u=lev.t;flyY=u<.9?1.9*(1-Math.pow(1-u/.9,3)):Math.max(0,1.9*(1-Math.pow((u-.9)/.2,2)));if(u>1.1){lev=null;flyY=0;hitMe(20*D.dm);hurt=.4;shake=.6;meHurt(1);sfx.hurt(1);sfx.land();wave(P.x,P.z,'#c99aff',4,.5);inv=.7;stunT=.25}}
 for(let i=plumes.length;i--;){const m=plumes[i];m.life-=dt;m.position.y-=m.v*dt;m.position.x+=Math.sin(clock*2.2+m.ph)*.12*dt;m.rotation.z=Math.sin(clock*1.7+m.ph)*.9;m.rotation.y=Math.sin(clock*1.3+m.ph)*.5;if(m.position.y<-.42)m.position.y=.44;if(m.life<0){vs.remove(m);plumes.splice(i,1)}}
 if(tea.orb){tea.orb.visible=B.st!='dead';tea.orb.rotation.y=clock*1.1;for(const f of tea.orb.children){const a=f.userData.a;f.position.set(Math.sin(a)*.55,1.15+.08*Math.sin(clock*2+a*2),Math.cos(a)*.55);f.rotation.z=Math.sin(clock*2+a)*.2}}}

/* 開場與連發用的投射物：每科不同 */
const SHOT={tut:{g:()=>cylG,s:[.034,.26,.034]},chi:{g:()=>cylG,s:[.026,.34,.026],c:['#23232b','#3a3a46','#c23b2e']},eng:{g:()=>gm('s_e',()=>new T.TorusGeometry(1,.38,8,18)),s:[.12,.12,.12],c:['#d8456e','#ffd34d','#ffffff']},mat:{g:()=>gm('s_m',()=>new T.TetrahedronGeometry(1)),s:[.15,.19,.15],c:['#7fd0ff','#ffd34d','#ff9fb4']},geo:{g:()=>sphG,s:[.12,.12,.12],c:['#2f82c4','#6fb04a','#4a9ad4']},civ:{g:()=>boxG,s:[.2,.26,.03],c:['#ffd9d2','#ffffff','#ffe9a0']},che:{g:()=>cylG,s:[.045,.26,.045],c:['#6fe04a','#e04ad0','#ffb52a']},ear:{g:()=>gm('s_r',()=>new T.IcosahedronGeometry(1,0)),s:[.14,.15,.14],c:['#a08c74','#8a7a68','#b9a88a']},phy:{g:()=>sphG,s:[.12,.12,.12],c:['#c9d2d8','#8f9aa2','#dfe6ea']},his:{g:()=>gm('s_a',()=>new T.CylinderGeometry(.35,1,1,6)),s:[.035,.42,.035],c:['#7fae8a','#b98a4a','#c23b2e']}};

/* ================================================================
   關卡流程：打贏 → 掉鑰匙＋魚缸存檔 → 走廊開下一間；暫停；存檔
   ================================================================ */
let SV=null,hasKey=0,trans=0,keyO=null,tankO=null,paused=0,tankMsg=0,noTea=0,newKey=0;
try{SV=JSON.parse(localStorage.getItem('moyu-save')||'null')}catch(e){}
const putSave=()=>{try{localStorage.setItem('moyu-save',JSON.stringify(SV))}catch(e){}};
const TANK=[RX-1.05,-5.35];
function hideExtras(){after=0;noTea=0;hasKey=0;tankMsg=0;if(keyO){scene.remove(keyO.g);keyO=null}if(tankO)tankO.g.visible=false;if(tea){tea.g.visible=true}}
function guide(){const n=BOSS[stage+1];$('stat').className='';$('stat').textContent=!newKey?'打贏了！從教室門口走回走廊':hasKey?`去走廊，打開「${n.room}」的門`:`撿起「${n.room}」的鑰匙`}
function won(){say('l');if(prac)return finish(true);{const w=rec.win[D.id]||(rec.win[D.id]={n:0,by:{}}),t=Math.round(clock-B.t0);w.n++;(w.by=w.by||{})[ROLES[ROLE].id]=1;if(t>0&&!(w.t<=t))w.t=t;putRec()}newKey=stage<9&&stage+1>(SV?SV.stage|0:0)?1:0;SV={stage:Math.max(SV?SV.stage|0:0,Math.min(9,stage+1)),open:Math.max(svOpen(),stage),fish:cur.id,done:stage==9||!!(SV&&SV.done),v:2};putSave();if(stage==9)return finish(true,true);enterAfter(false)}
function enterAfter(loaded){tchOff();lazyAll();fight=false;tip(false);clearShots();after=1;noTea=loaded?1:0;endCine();php=PHP;gst=100;pois=brn=acd=pinT=0;fly=null;flyY=0;stunT=0;hurt=0;petHeld=guard=gHold=false;TS.s='ko';TS.t=1e9;for(const k of kids){k.panic=0;if(k.st=='run'){k.st='back';k.tw=8}}
 hasKey=0;if(loaded){ui();return}if(!tankO){tankO=mkTank();scene.add(tankO.g)}tankO.g.position.set(TANK[0],0,TANK[1]);tankO.g.rotation.y=-PI/2;tankO.g.visible=true;dyn.push([TANK[0],TANK[1],.36,.62,1]);
 if(newKey){const n=BOSS[stage+1],o={x:TS.x,z:TS.z};loadVox(n.id);move(o,P.x-TS.x>0?.9:-.9,.3);keyO=mkKey(n.room);keyO.g.position.set(o.x,gy(o.x,o.z),o.z);scene.add(keyO.g)}
 sfx.reveal();puffs(TANK[0],.8,TANK[1],12,1.1,'#cfefff');wave(TANK[0],TANK[1],'#8fdcff',4,.7);toast('魚缸出現了，進度已存檔',2.4);ui();guide()}
function afterUpdate(dt){if(tankO&&tankO.g.visible)tankO.upd(clock);hubShow();if(hubD)hubUpdate(dt);if(after!=1)return;
 if(keyO){keyO.upd(clock);if(Math.hypot(P.x-keyO.g.position.x,P.z-keyO.g.position.z)<1){const n=BOSS[stage+1].room;scene.remove(keyO.g);keyO=null;hasKey=1;sfx.got();chime(1108.7,.3,1.6);toast('拿到「'+n+'」的鑰匙！',2);guide()}}
 const dt_=Math.hypot(P.x-TANK[0],P.z-TANK[1]);if(dt_<1.25&&!tankMsg){tankMsg=1;sfx.splash();sfx.bub();toast('存檔點：進度已經存好了',1.8)}if(dt_>3)tankMsg=0;
 if(P.x>C0+.25&&!trans){if(hasKey||!newKey)hubLeave();else if(toastT<=0)toast('鑰匙還在地上，先去撿',1.2)}}
function resume(){SV?hub(mode=='end'?stage:-1):start(false,0)}
function menuUi(){$('cont').hidden=!SV;$('cont').textContent='從走廊繼續';$('play').hidden=!!SV;$('rs_m').hidden=!(SV&&SV.done)}
/* ---------- 走廊大廳：九間教室的門，只有解鎖過的能進 ---------- */
// 門的 z 座標，照出場順序；隱藏 Boss 是正中間的三年二班（前後門）
const HUB_Z=[16.9,14.1,11.3,-10.7,-13.1,-15.5,-17.9,-20.3,-22.7],HUB_M=DOORS.map(d=>(d[0]+d[1])/2);
let hubD=null,hubT=0,hubW=0;
const svOpen=()=>SV?(SV.open===undefined?(SV.done?9:(SV.stage|0)-1):SV.open):-1; // 已經開打過的最後一間
// 舊存檔第一次開：把已經打倒的補進圖鑑
if(SV){const o=svOpen();if(o>rec.top)rec.top=o;for(let i=0;i<9&&i<(SV.stage|0);i++)rec.win[BOSS[i].id]=rec.win[BOSS[i].id]||{n:1,by:{}};if(SV.done)rec.win.tut=rec.win.tut||{n:1,by:{}};putRec()}
const hubState=i=>!SV||i>(SV.stage|0)?0:i>svOpen()?2:1; // 0 鎖著、1 進過、2 新開的
const hubWon=i=>!!SV&&(i<(SV.stage|0)||i==9&&!!SV.done);
function mkLock(){const g=new T.Group(),m=new Mix();for(const s of[-1,1])for(let i=0;i<9;i++)m.add(new T.TorusGeometry(.05,.016,7,12),'#8d98a3',[.05,1.25+s*(i-4)*.13,(i-4)*.135],[i%2?0:PI/2,PI/2,s*.75]);
 m.add(rbox(.13,.3,.34,.03),'#f0b429',[.12,1.2,0]);m.add(new T.TorusGeometry(.105,.03,10,20,PI),'#c8d0d8',[.12,1.35,0],[0,PI/2,0]);m.add(cyl(.035,.035,.02,14),'#3a2a10',[.19,1.22,0],[0,0,PI/2]);m.add(rbox(.02,.09,.025,.004),'#3a2a10',[.19,1.16,0]);m.to(g,PAINT);return g}
function hubBuild(){hubD=[];const mk=(i,x,z,sy,sz)=>{const d=mkDoor();d.g.position.set(x,0,z);d.g.scale.set(1,sy,sz);scene.add(d.g);const l=mkLock();l.scale.set(1,1/sy,1/sz);d.g.add(l);hubD.push({i,z,d,l,sh:0,hw:.7*sz})};
 HUB_Z.forEach((z,i)=>mk(i,C0+.04,z,1,1));for(const z of HUB_M)mk(9,RX+.13,z,1.02,1.22)}
function hubPaint(){for(const h of hubD){const s=hubState(h.i);h.s=s;h.l.visible=!s;h.d.set(h.i==9&&!s?'？？？':BOSS[h.i].room,s==2,hubWon(h.i))}}
// 平常只有人在走廊時才畫門；教室的前後門只有在大廳才關上
function hubShow(){if(!hubD){if(mode!='play'||P.x<RX)return;hubBuild();hubPaint()}const c=mode=='play'&&(after==2||P.x>RX-.2);for(const h of hubD)h.d.g.visible=h.i==9?after==2:c;for(const m of LEAF)m.visible=after!=2}
function hub(i=-1){if(!SV){start(false,0);return}if(i<0)i=clamp(SV.stage|0,0,9);start(false,9,1);after=2;noTea=1;rl_in=0;rl_from=null;cam.clearViewOffset();if(tankO)tankO.g.visible=false;if(!hubD)hubBuild();hubPaint();hubT=.6;hubW=0;
 for(const z of HUB_M)dyn.push([RX+.1,z,.22,1.02,1]);
 const z=i==9?HUB_M[1]:HUB_Z[i];P.x=C0+1.9;P.z=z+(z>0?-1:1)*2.9;yaw=Math.atan2(P.x-C0,P.z-z);pitch=-.06;KV.x=KV.z=0;ui();hubShow();
 const n=hubD.some(h=>h.s==2);$('stat').className='';$('stat').textContent=n?'走廊：發光的門是新教室':'走廊：選一間教室進去';toast(recNew?'新學生「操雲」「匹木予」解鎖了！回首頁可以換人':n?'新的教室開了！':'想挑戰哪一位老師？',recNew?3.2:2);recNew=0}
function hubUpdate(dt){for(const h of hubD){h.d.upd(clock);if(h.sh>0){h.sh-=dt;h.d.g.rotation.x=.012*Math.sin(h.sh*70)*Math.min(1,h.sh*4)}else h.d.g.rotation.x=0}
 if(after!=2)return;if((hubT-=dt)>0||trans)return;
 let n=null;for(const h of hubD)if(Math.abs(P.z-h.z)<h.hw&&P.x<C0+.72)n=h;
 if(!n){hubW=0;return}if(n.s)hubEnter(n.i);else if(hubW!=n){hubW=n;n.sh=.5;sfx.clang();toast(n.i==9?'鎖著！先打倒九科老師':`鎖著！先打倒${BOSS[SV.stage|0].t}`,1.5)}}
const fadeTo=f=>{trans=1;$('fade').classList.add('on');setTimeout(()=>{trans=0;if(mode=='play')f();$('fade').classList.remove('on')},750)};
// 進過的教室：從後門進去直接開打；第一次進的教室：照常坐下摸魚
function hubEnter(i){const again=hubState(i)==1;sfx.clang();sfx.crash();toast('喀嚓！門打開了',1);fadeTo(()=>{start(false,i);if(!again)return;rl_in=0;held=cur;seated=false;showFish();P.x=RX-1.15;P.z=HUB_M[1];TS.x=0;TS.z=BZ;yaw=Math.atan2(P.x-TS.x,P.z-TS.z);pitch=-.05;flushJobs();startFight()})}
function hubLeave(){fadeTo(()=>hub(stage))}
/* ---------- 暫停 ---------- */
let pcT=0;
function pause(){if(MP){mpIdle();return}if(mode!='play'||paused||trans)return;paused=1;allOff();$('pausep').hidden=false;$('pbox').hidden=false;$('count').hidden=true;try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}if(ac)ac.suspend();for(const e of MUS.el)if(e)e.pause();{const v=VB[D.id];v&&v.pause&&v.pause()}document.getAnimations&&document.getAnimations().forEach(a=>{try{if(a.effect.target.closest('#hud'))a.pause()}catch(e){}})}
function unpause(){if(paused!=1)return;paused=2;$('pbox').hidden=true;$('count').hidden=false;let n=3;const f=()=>{if(paused!=2)return;if(document.hidden){backPause();return}if(!n){paused=0;$('pausep').hidden=true;if(ac)ac.resume();for(const e of MUS.el)if(e&&e.on)e.play().catch(()=>{});document.getAnimations&&document.getAnimations().forEach(a=>{try{if(a.playState=='paused')a.play()}catch(e){}});return}$('count').textContent=n;$('count').classList.remove('p');void $('count').offsetWidth;$('count').classList.add('p');n--;pcT=setTimeout(f,1000)};f()}
function backPause(){clearTimeout(pcT);paused=1;$('pbox').hidden=false;$('count').hidden=true}
function endPause(){clearTimeout(pcT);paused=0;$('pausep').hidden=true;if(ac)ac.resume()}
$('pause').onclick=pause;$('resume').onclick=unpause;$('pmute').onclick=()=>{$('mute').click();$('pmute').textContent=muted?'聲音：關':'聲音：開'};
$('pview').onclick=()=>setView(!VW);$('pview').textContent=VW?'視角：第三人稱':'視角：第一人稱';
$('quit').onclick=()=>{endPause();const s=score;finish(false);$('end').hidden=true;goHome()};
/* ---------- 圖鑑：打倒過的老師 ---------- */
// 依老師的外型資料畫一張小頭像
function bkFace(o,on){if(!on)return'<svg viewBox="0 0 80 80"><path d="M12 80C14 60 26 56 40 56S66 60 68 80Z M40 12C54 12 60 24 59 37 58 50 50 58 40 58S22 50 21 37C20 24 26 12 40 12Z" fill="#0b2d22"/><text x="40" y="46" text-anchor="middle" font-size="28" fill="#4f7d68">？</text></svg>';
 const h=o.hair,w=o.girl,bald=o.style=='comb',wd=o.style=='wild'||o.style=='genius';let g=`<path d="M10 80C12 62 24 58 40 58S68 62 70 80Z" fill="${o.shirt}"/>`;
 if(w)g+=`<path d="M18 34C16 6 64 6 62 34L64 ${o.style=='bun'?46:62}H16Z" fill="${h}"/>`;if(wd)for(let i=0;i<9;i++){const a=PI+i*PI/8;g+=`<path d="M${40+Math.cos(a-.2)*18} ${34+Math.sin(a-.2)*18}L${40+Math.cos(a)*34} ${34+Math.sin(a)*32}L${40+Math.cos(a+.2)*18} ${34+Math.sin(a+.2)*18}Z" fill="${h}"/>`}
 g+=`<ellipse cx="20" cy="38" rx="4" ry="6" fill="${o.skin}"/><ellipse cx="60" cy="38" rx="4" ry="6" fill="${o.skin}"/><path d="M40 14C55 14 60 26 59 38 58 51 50 60 40 60S22 51 21 38C20 26 25 14 40 14Z" fill="${o.skin}"/>`;
 g+=bald?`<path d="M20 38C16 28 20 20 24 18 22 26 23 32 23 38Z M60 38C64 28 60 20 56 18 58 26 57 32 57 38Z M28 17Q40 9 52 17 40 13 28 17Z" fill="${h}"/>`:`<path d="M20 33C18 8 62 8 60 33 54 27 50 22 40 23 30 22 26 27 20 33Z" fill="${h}"/>`;
 for(const s of[-1,1]){const x=40+s*8.5;g+=`<circle cx="${x}" cy="37" r="4.6" fill="#fffdf8"/><circle cx="${x-s*.6}" cy="37.4" r="2.2" fill="#17100e"/><path d="M${x-s*5} ${32.5}L${x+s*6} ${28.5}" stroke="${o.brow||h}" stroke-width="2.6" stroke-linecap="round"/>`;if(o.glasses)g+=`<circle cx="${x}" cy="37" r="6.6" fill="none" stroke="${o.glC||'#26222a'}" stroke-width="2"/>`}
 g+=`<path d="M34 52Q40 48.5 46 52" fill="none" stroke="#7a2c22" stroke-width="2.4" stroke-linecap="round"/>`;if(o.beard)g+=o.beard=='long'?`<path d="M30 47Q40 43 50 47L40 74Z" fill="${h}"/>`:`<path d="M29 50Q34 43 40 46 46 43 51 50 45 48 40 49 35 48 29 50Z" fill="${h}"/>`;
 return`<svg viewBox="0 0 80 80">${g}</svg>`}
function bookPaint(){const W=rec.win,n=BOSS.filter(b=>W[b.id]).length;$('bk_n').textContent=`打倒過 ${n}／${BOSS.length} 位老師。重新開始也會保留。`;
 $('bk_l').innerHTML=BOSS.map((b,i)=>{const w=W[b.id],who=w&&ROLES.filter(r=>w.by&&w.by[r.id]).map(r=>r.name).join('、');return`<div class="${w?'on':''}">${bkFace(b.look,!!w)}<b>${w?b.t:i==9?'隱藏老師':'第 '+(i+1)+' 位'}</b><small>${w?`${b.sub}<br>打倒 ${w.n} 次${w.t?`，最快 ${w.t} 秒`:''}${who?`<br>${who}`:''}`:'還沒打倒'}</small></div>`}).join('');$('bk_f').innerHTML=dexHtml()}
$('book').onclick=()=>{bookPaint();$('bookp').hidden=false;$('bk_x').focus({preventScroll:true});$('bookp').scrollTop=0};$('bk_x').onclick=()=>{$('bookp').hidden=true;$('book').focus()};
addEventListener('keydown',e=>{if(e.code!='Escape')return;if(!$('rsp').hidden)$('rs_x').onclick();else if(!$('offp').hidden)$('of_x').onclick();else if(!$('bookp').hidden)$('bk_x').onclick();else if(!$('prp').hidden)$('pr_x').onclick()});
function goHome(){mode='menu';rl_card();hideExtras();$('end').hidden=true;$('menu').hidden=false;$('hud').hidden=true;held=null;cur=rl_own();showFish();menuUi()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode=='play'){if(paused==2)backPause();else pause()}});

/* ---------- 每格更新 ---------- */
let bubT=0,vel=0,pvx=0,pvz=0,tlx=0,tlz=0;
// 完美格擋、在攻擊落下的瞬間閃開：時間先慢到約六分之一，再順順地回到正常。短時間內連續成功，後面幾次比較短，連招才不會拖太久
let zt=0,zL=1,zAt=-9,rt=0,zNo=-9;
function zoomT(L){if(clock<zNo){slow=Math.max(slow,.14);return}if(rt-zAt<1.3)L*=.45;zAt=rt;zt=zL=L;duck(.4,L)}
function zoomStep(real){zt-=real;const u=clamp(1-zt/zL,0,1),k=clamp((u-.55)/.45,0,1),e=k*k*(3-2*k);camK.f=Math.max(camK.f,5*(1-e));return .16+.84*e}
function update(real){if(MP&&!mpPre(real))return;real=bq_pre(real);
 let dt=real;if(MP){hs=slow=zt=0;if(MP.f.paused)dt=0}if(hs>0){hs-=real;dt=0}else if(slow>0){slow-=real;zt-=real;dt*=.12}else if(zt>0)dt*=zoomStep(real);rt+=real;
 pdt=dt;clock+=dt;const play=mode=='play';
 if(toastT>0&&(toastT-=real)<=0)$('toast').classList.remove('on');
 if(comboT>0)comboT-=dt;guardT+=dt;inv-=dt;lookT-=dt;hurt-=dt;flash=Math.max(0,flash-real*4);
 $('flash').style.opacity=flash*.55;
 for(const f of fans)f.rotation.y+=dt*5;
 // 上課中的老師
 if(!fight&&!after){TS.t-=dt;
  if(TS.s=='write'){TS.x=damp(TS.x,TS.tx,1.4,dt);if(TS.t<=0){if(free||!play)setT('write',5);else if((JOBS.length||LAZY.length)&&(ldW+=.5)<8)TS.t=.5;else setT('warn',1.7)}}
  else if(TS.s=='warn'&&TS.t<=0)setT('look',rnd(1.7,3));
  else if(TS.s=='look'&&TS.t<=0&&!caught)setT('write',rnd(3.6,7)-(90-time)/60);
  else if(TS.s=='stun'&&TS.t<=0)setT('write',5)}
 if(play&&!free&&!fight&&!after&&!caught){const o=Math.ceil(time);time-=dt;const c=Math.max(0,Math.ceil(time));if(c!=o||c==90)$('time').textContent=c;if(time<=0){if(pets||petP>.15){setT('look',3);toast('突擊檢查！魚被發現了',1.4);bust()}else{time=30;toast('還沒摸到魚，延長 30 秒！',1.6)}}}
 // 玩家
 let mx=joy.x+((keys.KeyD||keys.ArrowRight)?1:0)-((keys.KeyA||keys.ArrowLeft)?1:0),my=joy.y+((keys.KeyS||keys.ArrowDown)?1:0)-((keys.KeyW||keys.ArrowUp)?1:0),ml=Math.hypot(mx,my);if(cineT>0||lev||trans||pinT>0||bq_sl>0||MP&&MP.down)mx=my=ml=0;vel=0;pvx=pvz=0;
 guard=gHold&&play&&!bq_gw()&&fight&&!!held&&!fly&&!dash&&!atk&&stunT<=0&&gbT<=0;gRest+=dt;if(fight&&!guard&&gRest>1.5)gst=Math.min(100,gst+15*dt);if(wp_sh())gst=100;lt_step(dt);if(held&&gShown!=gst){gShown=gst;fishM[cur.id].setDmg(1-gst/100);rl_f2&&rl_f2.setDmg(1-gst/100);fishBar()}
 if(fly)flyUpdate(dt);papersUpdate(dt);fxUpdate(dt);
 dashCd-=dt;stunT-=dt;$('dodge').style.opacity=dashCd>0||stunT>0?.45:1;$('hit').style.opacity=$('heavy').style.opacity=stunT>0?.45:1;
 if(play&&!caught&&!fly){
  if(dash){const v=wp_dv()*Math.min(1,.45+dash.t*4);pvx=dash.dx*v;pvz=dash.dz*v;move(P,pvx*dt,pvz*dt);dash.t-=dt;if(dash.t<=0){dash=null;inv=Math.max(inv,.05)}}else
  if(ml>.4&&needFish()){if(toastT<=0)toast('先偷摸魚！被抓到才會開打',1.3)}else if(ml>(held?.18:.4)&&!(petHeld&&seated)){if(!held)doTake();if(intent)intent=null;if(petHeld&&!fight)petHeld=false;if(ml>1){mx/=ml;my/=ml}
   const c=Math.cos(yaw),s=Math.sin(yaw),v=SPD*(fight&&wp_w()&&wp_w().sp||1)*(after?1.45:slowZ?.55:1)*(fight&&B.st=='intro'?.35:stunT>0?.2:guard||guardT<.3?wp_sh()?.7:.45:1);seated=false;pvx=(mx*c+my*s)*v;pvz=(my*c-mx*s)*v;move(P,pvx*dt,pvz*dt);vel=Math.min(1,ml)*v/SPD}
  else if(!seated&&!fight){if(intent){const[tx,tz]=stepHome(),dx=tx-P.x,dz=tz-P.z,d=Math.hypot(dx,dz)||1,s=Math.min(d,5.8*dt);P.x+=dx/d*s;P.z+=dz/d*s;yaw=turn(yaw,Math.hypot(SX-P.x,SZ-P.z)<1.2?0:Math.atan2(-dx,-dz),4*dt);vel=1.2}
   if(Math.hypot(SX-P.x,SZ-P.z)<(intent?.08:.32)&&swing<0){seated=true;P.x=SX;P.z=SZ;}}
  if(seated&&intent&&intent!='pet'){intent=='take'?doTake():doPut();intent=null}
  else if(seated&&intent=='pet'){if(held)doPut();intent=null}
  if(Math.abs(KV.x)+Math.abs(KV.z)>.05){seated=false;pvx+=KV.x;pvz+=KV.z;move(P,KV.x*dt,KV.z*dt);KV.x*=Math.exp(-5*dt);KV.z*=Math.exp(-5*dt)}
 }
 
 P.r=yaw+PI;
 const petting=play&&petHeld&&seated&&!held&&!caught&&!fight;
 if(petting&&open>.7){petP+=dt/2.2;bubT-=dt;const w=pondW();if(bubT<0){bubT=.28;sfx.bub();const h=R()<.5;pop(h?'♥':'●',h?'#ff8fa0':'#b8f0fb',[w.x+rnd(-.1,.1),.85,w.z],.07,[rnd(-.1,.1),.35,0],.8);add(1)}
  if(petP>=1){petP=0;pets++;add(cur.pts);dex[cur.id]=1;save();sfx.got();toast('摸到'+cur.n+'！+'+cur.pts);cur=rl_next();showFish()}}
 $('meter').hidden=!petting;$('meter').firstChild.style.width=petP*100+'%';
 if(play&&!free&&!fight&&!after&&TS.s=='look'&&!caught){if((petting||!seated)&&sees(TS,P))expo+=dt;if(expo>.4)bust()}
 if(caught>0){caught-=dt;shot.t+=dt/.35;const s=Math.min(1,shot.t),f=shot.from,q=eye(.35);shot.position.set(f[0]+(q[0]-f[0])*s,f[1]+(1.4-f[1])*s+Math.sin(s*PI)*.5,f[2]+(q[2]-f[2])*s);shot.rotation.x+=dt*25;if(s==1&&!shot.done){shot.done=1;shake=.4;hurt=.4;sfx.slap()}if(s==1)shot.position.y=-9;
  if(caught<=0){caught=0;shot.position.y=-9;held?startFight():doTake()}}
 seqT-=dt;if(!atk&&seq&&seqT<=0){seq='';drawSeq()}
 if(atk){swing+=(atk.wp?wp_sw(dt):dt)/atk.dur;const A=atk;if(swing<A.hits[0]&&A.fin!='flurry'&&!A.hold){const v=A.v?A.v:A.fin=='leap'?3.2:A.heavy?1.1:.8;move(P,-Math.sin(yaw)*v*dt,-Math.cos(yaw)*v*dt)}
  hop=A.fin=='leap'?Math.sin(Math.min(1,swing/A.hits[0])*PI)*.75:0;grow=damp(grow,A.fin=='giant'&&swing<.8?(A.wp?1.55:2.3):1,9,dt);
  while(atk===A&&A.h<A.hits.length&&swing>=A.hits[A.h]){A.h++;strike()}
  if(atk===A){if(buf&&swing>A.hits[A.hits.length-1]+.2){seqT=1;begin(buf)}else if(swing>=1){swing=-1;atk=null;hop=spin=0;seqT=A.fin?.35:.75}}}else grow=damp(grow,1,9,dt)
 wp_tick(dt);
 extraUpdate(dt,real);afterUpdate(dt);themeUpd(clock);{const q=fight?brn>0?'#ff5a12':acd>0?'#e2f51a':pois>0?'#5fd01a':'':'';if(q&&q!=poiC){poiC=q;$('poi').style.boxShadow='inset 0 0 90px 26px '+q}$('poi').style.opacity=q?.75:0}
 if(fight){MP?mpBoss(dt):bossUpdate(dt);if(fight){if(cineT<=0)shotsUpdate(dt);$('php').style.width=php/PHP*100+'%';if(php<=0&&B.st!='dead'&&!MP)finish(false)}}
 $('edge').className=!play?'':hurt>0?'look':fight?'':TS.s=='warn'?'warn':TS.s=='look'?'look':'';
 me.g.visible=me.sh.visible=mode!='play';if(play){mePose(dt);if(me.g.visible)settle(me,dt,!!(atk||guard||dash||guardT<.3||vel<.15),!!(fly||lev))}else if(mode=='menu')rl_pose(dt);else if(me.g.visible){me.body.rotation.set(0,0,0);me.head.rotation.set(0,0,0);me.aL.rotation.set(0,0,0);me.aR.rotation.set(0,0,0);me.g.position.set(SX,0,SZ);me.g.rotation.y=PI;sit(me,true);me.aL.rotation.x=me.aR.rotation.x=-.8;me.eL.rotation.x=me.eR.rotation.x=-.75;me.sh.position.set(SX,.013,SZ)}
 // 同學
 WND.value=clock;kidsUpdate(dt);for(const k of kids){const y=gy(k.x,k.z);if(y){k.g.position.y+=y;k.sh.position.y=y+.013}k.g.visible=!(TP&&play)||Math.hypot(k.g.position.x-cam.position.x,k.g.position.z-cam.position.z)>.8}
 if(kickT>0){const o=kickT;kickT-=dt;if(o>.3&&kickT<=.3)kickHit()}
 if(play){if(!intent&&!caught)bump(P,.3,pvx,pvz,'me');if(fight&&B.st!='dead'&&B.st!='hop'){const ix=dt>0?(TS.x-tlx)/dt:0,iz=dt>0?(TS.z-tlz)/dt:0;bump(TS,.42,clamp(ix,-7,7),clamp(iz,-7,7),'tea');for(const k of kids)if(!(k.down>0)&&Math.hypot(k.x-TS.x,k.z-TS.z)<.5)fell(k,B.ang,.7)}
  if(!intent&&!seated&&!caught)for(const k of kids){if(k.down>0)continue;const x=k.x-P.x,z=k.z-P.z,d=Math.hypot(x,z)||.01;if(d<.55){if(fly)fell(k,Math.atan2(x,z),1);else if(k.st=='sit')move(P,-x/d*(.55-d),-z/d*(.55-d));else move(k,x/d*(.55-d),z/d*(.55-d),.2)}}}
 tlx=TS.x;tlz=TS.z;physUpdate(dt);
 // 老師姿勢
 const D2=D.mv;eraser.visible=D2?fight||!!after:fight&&(B.p2||!B.rh);eraser2.visible=D2?fight||!!after:fight&&(B.p2||!!B.rh);if(!D2){const t=fight&&B.st=='wind'&&B.dir?B.dir*.65:0;eraser.rotation.y=damp(eraser.rotation.y,PI-(B.both?.65*(B.st=='wind'):t),16,dt);eraser2.rotation.y=damp(eraser2.rotation.y,PI-(B.both?-.65*(B.st=='wind'):t),16,dt)}chalk.visible=!eraser2.visible;{const c=fight&&B.st=='wind'&&B.kind=='G'?clamp((1-B.t/B.len)*1.7,0,1):fight&&B.st=='phase'?.8:0,q=c*(1+.18*Math.sin(clock*38));feltM.emissiveIntensity=q*3.2;glowM.opacity=Math.min(1,q);for(const e of[eraser,eraser2])for(const s of e.children)if(s.name=='glow'){s.visible=c>.01;s.scale.setScalar((.25+q*1.15)*(D2?1.7:1))}}
 if(fight||after)bossPose();else{const back=TS.s=='write'||TS.s=='warn',ty=back?PI:Math.atan2(P.x-TS.x,P.z-TS.z);
 tea.g.position.set(TS.x,0,TS.z);B.ang=tea.g.rotation.y=turn(tea.g.rotation.y,ty,(TS.s=='stun'?0:11)*dt);tea.body.rotation.set(0,0,0);tea.body.position.set(0,0,0);tea.head.rotation.set(0,0,0);tea.aL.rotation.x=0;
 if(TS.s=='write'){tea.aR.rotation.x=-2.3+Math.sin(clock*11)*.16;tea.aR.rotation.z=Math.sin(clock*7)*.12;tea.lL.rotation.x=Math.sin(clock*8)*.25*Math.min(1,Math.abs(TS.tx-TS.x));tea.lR.rotation.x=-tea.lL.rotation.x}
 else{tea.lL.rotation.x=tea.lR.rotation.x=0;tea.aR.rotation.z=0;
  if(TS.s=='warn'){tea.aR.rotation.x=-1.2;tea.head.rotation.y=Math.sin(clock*9)*.5;TS.p=(TS.p||0)-dt;if(TS.p<0){TS.p=.45;pop('！','#ffd34d',[TS.x,2.15,TZ+.2],.6,[0,.4,0],.4)}}
  if(TS.s=='look'){tea.aR.rotation.x=caught?-1.6:-.2;tea.aL.rotation.x=-.2}
  else 
  if(TS.s=='stun'){const a=clamp((2.6-TS.t)/.3,0,1)*clamp(TS.t/.4,0,1);tea.body.rotation.z=1.4*a;tea.body.position.y=.15*a;tea.aR.rotation.x=tea.aL.rotation.x=-2.5+Math.sin(clock*15)*.3}}}
 teaFace(dt);{const s=B.st,lp_=fight&&s=='wind'&&B.leap&&1-B.t/B.len>.4,air=fight&&(s=='hop'||s=='dead'||lp_);settle(tea,dt,fight||after?!air&&!['move','runback','burst'].includes(s)&&!(s=='rush'&&B.rs<=0):TS.s=='write'?Math.abs(TS.tx-TS.x)<.06:TS.s!='stun',air)}if(fight&&B.st=='hop')tea.g.position.y+=Math.sin((1-B.t/B.len)*PI)*.55;if(fight&&B.st=='wind'&&B.leap)tea.g.position.y+=Math.sin(clamp((1-B.t/B.len-.4)/.6,0,1)*PI)*1.15;tea.g.position.y+=B.gy=damp(B.gy===undefined?STH:B.gy,gy(TS.x,TS.z),16,dt);tea.sh.position.y=B.gy+.013;ge_pose();flailUpdate(dt);
 // 抽屜裡的魚
 pulse=Math.max(0,pulse-dt);open=damp(open,petting||pulse>0?1:0,petting?11:9,dt);drawer.position.z=open*.62;
 if(!held&&mode!='menu'){const m=fishM[cur.id],sp=petting?.55:1.1,a=clock*sp;m.position.set(Math.cos(a)*.24,.12+Math.sin(clock*3)*.008,Math.sin(a)*.12);m.rotation.y=Math.atan2(-Math.cos(a)*.12,-Math.sin(a)*.24)+Math.sin(clock*9)*.08;m.tail.rotation.y=Math.sin(clock*(petting?16:9))*.55}
 const wp=water.geometry.attributes.position;if(open>.05){for(let i=0;i<wp.count;i++)wp.setZ(i,Math.sin(wp.getX(i)*14+clock*4)*.006+Math.cos(wp.getY(i)*17+clock*3)*.006);wp.needsUpdate=true}
 const fw=pondW();for(const r of rings){r.t=(r.t+dt*.7)%1;r.position.x=fw.x-DX;r.position.z=fw.z-DZ-drawer.position.z;r.scale.setScalar(.05+r.t*.2);r.material.opacity=petting?(1-r.t)*.55:0}
 blend=damp(blend,petting?1:0,petting?9:8,dt);if(!play)blend=0;
 mine.c.visible=!play||((TP||!seated)&&blend<.35);hand.visible=blend>=.35;
 const st2=Math.sin(clock*7)*.09;hand.position.set(fw.x+st2,.79-.03*Math.cos(clock*14)+(1-open)*.5,fw.z+.03+(1-open)*.5);hand.rotation.z=-st2*1.5;
 viewStep(real);
 // 第一人稱手與魚
 bob+=dt*vel*10;{let g=POSE.idle,k=11;if(guard||guardT<.3){g=POSE.guard;k=30}else if(atk){if(atk.fin=='flurry'){const n=Math.floor(swing/.16+.5);g=LM[n%2][1];k=26}else{const h=atk.hits[0];g=swing<h-.14?atk.pose[0]:swing<h+.3?atk.pose[1]:POSE.idle;k=swing<h-.14?(atk.heavy?14:24):swing<h+.3?36:12}}
  if(wp_r())[g,k]=wp_fp(g,k);for(let i=0;i<6;i++)vp[i]=damp(vp[i],g[i],k,dt);const sx=vc.aspect<1?.76:1.2,by=Math.sin(bob)*.012,bx=Math.cos(bob/2)*.012,kick=guard&&flash>0?flash*.06:0;
  armR.position.set(vp[0]*sx+bx,vp[1]+by+(held?0:-.9)-.8*ss(0,.3,tvK),vp[2]+kick);grip.rotation.set(vp[3],vp[4],vp[5]);grip.scale.setScalar(grow);
  const l=wp_fl(sx)||(guard||guardT<.3?[-.2*sx,-.08,-.7]:ROLE==1&&held?[-.21*sx,-.27,-.86]:[-.35*sx,-.75,-.7]);for(let i=0;i<3;i++)lpos[i]=damp(lpos[i],l[i],guard||wp_r()&&atk?28:12,dt);wp_flr(dt);armL.position.set(lpos[0],lpos[1]-.8*ss(0,.3,tvK),lpos[2]+kick);
  if(held)fishM[cur.id].tail.rotation.y=Math.sin(clock*14)*.45;if(rl_f2)rl_f2.tail.rotation.y=Math.sin(clock*13+1)*.45}
 armR.visible=armL.visible=!TP;leg.visible=kickT>0&&!TP;if(kickT>0){const u=1-kickT/.5,s=Math.sin(Math.min(1,u*1.25)*PI);leg.position.set(-.06,-.75+s*.5,-.55-s*.45);leg.rotation.x=.5-s*.6}
 // 粒子
 for(let i=parts.length;i--;){const m=parts[i];m.life-=dt;if(m.life<=0){scene.remove(m);m.material.dispose();parts.splice(i,1);continue}m.position.x+=m.v[0]*dt;m.position.y+=m.v[1]*dt;m.position.z+=m.v[2]*dt;const u=1-m.life/m.max,s=m.sz*(u<.15?u/.15*1.2:1.2-.2*Math.min(1,u*2));m.scale.set(s*m.ar,s,1);m.material.opacity=Math.min(1,m.life/m.max*3)}
 if(fight&&lock&&B.st!='dead'){ // 鎖定：老師的胸口固定在畫面正中央
  const dx=TS.x-P.x,dz=TS.z-P.z;let d=(Math.atan2(-dx,-dz)-yaw)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;if(Math.abs(d)<.05)B.lk=1;if(Math.abs(d)>1.2)B.lk=0;yaw+=B.lk?d:d*(1-Math.exp(-(cineT>0?6:16)*real));P.r=yaw+PI;pitch=damp(pitch,Math.atan2(1.3+(B.gy||0)-eyeY-flyY,Math.max(.8,Math.hypot(dx,dz))),24,real)}else B.lk=0;
 {const f=fight||after?1:0;GRD.value.x=damp(GRD.value.x,f?.5:.82,3,real);GRD.value.y=damp(GRD.value.y,f?.7:.92,3,real)}
 // 鏡頭
 shake=Math.max(0,shake-real*.9);
 if(!play){const a=Math.sin(clock*.25)*.3;cam.position.set(DX+Math.sin(a)*3,2.15,ZB-.6);cam.lookAt(DX+.7,1.05,DZ-4);lens=1}
 else{const por=cam.aspect<1,e=blend*blend*(3-2*blend),dd=por?1:.86,ey=damp(eyeY,(seated?1.4:1.5)+gy(P.x,P.z),8,dt);eyeY=ey;
  V.set(P.x,ey+hop+flyY+Math.sin(bob)*.03*Math.min(1,vel),P.z);cam.position.copy(V).lerp(A.set(DX,1.95*dd+.1,DZ+.45+1.72*dd),e);
  const vy=yaw;W.set(P.x-Math.sin(vy)*Math.cos(pitch)*3,ey+hop+flyY+Math.sin(pitch-hop*.35)*3,P.z-Math.cos(vy)*Math.cos(pitch)*3).lerp(A.set(DX,.66,DZ+.3),e);if(tvK>0){const q=1-tvK*tvK*(3-2*tvK);Q1.copy(cam.position);W1.copy(W);tpCam(por,e,ey,real);cam.position.lerp(Q1,q);W.lerp(W1,q)}
  cam.position.x+=rnd(-1,1)*shake*.12;cam.position.y+=rnd(-1,1)*shake*.12;cam.lookAt(W);cam.rotateX(camK.x);cam.rotateY(camK.y);cam.rotateZ(camK.r+tiltR);
  if(cineT>0){const q=cineQ(),a_=B.ang+(D.id=='mat'?.3:-.3);tea.head.getWorldPosition(W);W.y+=.1;Q.copy(cam.quaternion);A.copy(cam.position);cam.position.set(W.x+Math.sin(a_)*1.95+rnd(-1,1)*.012,W.y+.04,W.z+Math.cos(a_)*1.95);cam.lookAt(W.x,W.y-.2,W.z);if(q<1){cam.quaternion.slerp(Q,1-q);cam.position.lerp(A,1-q)}}}
 ge_cam();{const b_=cam.aspect<1?66:54,f=b_+((cam.aspect<1?50:40)-b_)*cineQ()-camK.f;if(Math.abs(cam.fov-f)>.02){cam.fov=f;cam.updateProjectionMatrix()}}
 rl_view(real);{const x=clamp(Math.round(P.x/3)*3,-3,9),z=Math.round(P.z/3)*3;sun.position.set(x+SUN[0],SUN[1],z+SUN[2]);sun.target.position.set(x,0,z)}DUST.rotation.y=0;DUST.position.y=Math.sin(clock*.2)*.15;DUST.position.x=Math.sin(clock*.13)*.4;if(MP)mpPost(dt);
}
let eyeY=1.5,lens=1;scene.add(sun.target);
const Q1=new T.Vector3(),W1=new T.Vector3(),V=new T.Vector3(),W=new T.Vector3(),A=new T.Vector3(),Q=new T.Quaternion(),fwv=new T.Vector3();
function pondW(){const p=fishM[cur.id].position;return held?fwv.set(DX,0,DZ+drawer.position.z):fwv.set(DX+p.x,0,DZ+drawer.position.z+p.z)}
function turn(a,b,m){let d=(b-a)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;return a+clamp(d,-m,m)}
function size(){const w=innerWidth,h=innerHeight;rend.setSize(w,h,false);cam.aspect=vc.aspect=w/h;cam.fov=w<h?66:54;vc.fov=w<h?62:50;cam.updateProjectionMatrix();vc.updateProjectionMatrix()}
rend.autoClear=false;
/* ---------- 合併繪製：同材質的零件一次畫完，畫面不變、少很多繪製指令 ----------
   原本的零件留在場景裡照常移動、隱藏、換材質，只是改由合併後的物件代畫；
   零件換了材質、外形或頂點被改動時，那一件會自動改回自己畫。裝置不支援 multi_draw 就完全不合併。 */
const BMS=[],bmDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),bmTrav=f=>T.Object3D.prototype.traverse.call(scene,o=>{o.bmOff||f(o)});
// 合併用的材質：所有屬性都即時沿用原本的材質，但有自己的著色器，才不會每格來回切換
const bmMat=m=>Object.create(m,{uuid:{value:T.MathUtils.generateUUID()},_listeners:{value:{},writable:true}});
function bmBuild(){if(!rend.extensions.has('WEBGL_multi_draw'))return;scene.updateMatrixWorld();const G=new Map(),
  // 上層有不等比縮放（例如頭）時，把縮放先算進頂點，合併後的法線才會正確；有歪斜的就不合併
  span=o=>{const e=o.matrixWorld.elements,L=[0,4,8].map(i=>Math.hypot(e[i],e[i+1],e[i+2])),D=(a,b)=>Math.abs(e[a]*e[b]+e[a+1]*e[b+1]+e[a+2]*e[b+2]);if(Math.max(...L)-Math.min(...L)<1e-4)return[1,1,1];return D(0,4)+D(0,8)+D(4,8)<1e-6?L:null},
  top=o=>{while(o.parent&&o.parent!==scene)o=o.parent;return o},ok=new Set([...kids.map(k=>k.g),...props.map(p=>p.g)]);
 scene.traverse(o=>{const m=o.material,g=o.geometry;if(!o.isMesh||Array.isArray(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||m.transparent||m.alphaHash||!m.depthWrite||o.renderOrder||o.children.length||m.customProgramCacheKey().startsWith('wnd'))return;
  const t=top(o);if(t!==o&&!ok.has(t)||g.groups.length||g.morphAttributes.position||g.drawRange.count!==Infinity||o.matrixWorld.determinant()<=0||!span(o))return;for(const k in g.attributes)if(g.attributes[k].version||g.attributes[k].isInterleavedBufferAttribute)return;
  const k=[m.uuid,o.castShadow,o.receiveShadow,!!g.index,Object.keys(g.attributes).sort()].join();G.has(k)?G.get(k).push(o):G.set(k,[o])});
 for(const L of G.values()){if(L.length<2)continue;const ix=!!L[0].geometry.index;let v=0,n=0;for(const o of L){v+=o.geometry.attributes.position.count;n+=ix?o.geometry.index.count:0}
  // 索引多留一倍空間，之後放遠處與陰影用的精簡版
  const b=new T.BatchedMesh(L.length,v,n*2,bmMat(L[0].material));b.customDepthMaterial=bmDepth;b.castShadow=L[0].castShadow;b.receiveShadow=L[0].receiveShadow;b.frustumCulled=false;b.matrixAutoUpdate=false;
  const I=L.map(o=>{let g=o.geometry;const k=span(o),even=k[0]===1&&k[1]===1&&k[2]===1;if(!even){g=g.clone().scale(...k)}g.boundingSphere||g.computeBoundingSphere();b.addGeometry(g);o.bmOff=1;o.layers.disableAll();
   return{o,g:o.geometry,bg:g,k:even?null:k.map(x=>1/x),at:Object.values(o.geometry.attributes),on:true,e:new Float64Array(16).fill(NaN),w:new T.Sphere(),R:null,z:0,r:null}});
  I.forEach((q,i)=>{const r=b._drawRanges[i];q.v0=b._reservedRanges[i].vertexStart;q.R=[r,r,r,r]});
  const B={b,I,m:L[0].material,A:b._matricesTexture.image.data,c:b.castShadow,r:b.receiveShadow,top:n,ix};
  b.onBeforeRender=(r,s,c,g)=>bmList(B,c,g,false);b.onBeforeShadow=(r,o,c,sc,g)=>bmList(B,sc,g,true);scene.add(b);BMS.push(B)}}
// 決定這一格要畫哪些零件：鏡頭外的不畫，遠的用精簡版，陰影用最精簡的；近的先畫，被擋住的就不必上色
const bmF=new T.Frustum(),bmM=new T.Matrix4(),bmL=[],bmV=new T.Vector3();
function bmList({b,I},c,g,sh){bmF.setFromProjectionMatrix(bmM.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));bmL.length=0;const C=bmV.setFromMatrixPosition(c.matrixWorld);
 for(const q of I){if(!q.on||!bmF.intersectsSphere(q.w))continue;if(sh)q.r=q.R[3];else{q.z=q.w.center.distanceTo(C);q.r=q.R[lodAt(q.z-q.w.radius)]}bmL.push(q)}
 if(!sh)bmL.sort((a,b)=>a.z-b.z);const u=g.index?g.index.array.BYTES_PER_ELEMENT:1;let n=0;for(const q of bmL){if(!q.r.count)continue;b._multiDrawStarts[n]=q.r.start*u;b._multiDrawCounts[n++]=q.r.count}b._multiDrawCount=n}
function bmSync(){scene.updateMatrixWorld();for(const{b,I,m,c,r,A}of BMS){let dirty=false;for(let i=0;i<I.length;i++){const q=I[i],o=q.o,same=o.material===m&&o.geometry===q.g&&o.castShadow===c&&o.receiveShadow===r&&!o.renderOrder&&q.at.every(a=>!a.version);
  if(same!==!!o.bmOff){o.bmOff=same?1:0;same?o.layers.disableAll():o.layers.set(0)}
  let on=same,p=o;for(;on&&p&&p!==scene;p=p.parent)if(!p.visible)on=false;if(!p)on=false;q.on=on;if(!on)continue;
  const a=o.matrixWorld.elements,e=q.e;for(let j=0;j<16;j++)if(e[j]!==a[j]){e.set(a);A.set(a,i*16);if(q.k)for(let c=0;c<3;c++)for(let d=0;d<3;d++)A[i*16+c*4+d]*=q.k[c];q.w.copy(q.bg.boundingSphere).applyMatrix4(bmM.fromArray(A,i*16));dirty=true;break}}if(dirty)b._matricesTexture.needsUpdate=true}}
/* ---------- 精簡模型：離鏡頭遠的零件、還有陰影，用三角形比較少的版本畫 ----------
   頂點共用原本的，只換三角形清單。容許誤差比那個距離的一個像素還小，所以看不出差別；
   陰影貼圖一格約 1.5 公分，誤差 6 公釐也看不出來。瀏覽器不支援就照舊畫完整版。 */
const LOD_D=[2.4,5.5],LOD_E=[.0007,.0018,.004],lodAt=d=>d<LOD_D[0]?0:d<LOD_D[1]?1:2,LESS=new WeakMap();let lodOK=false;if(MSIMP.supported)MSIMP.ready.then(()=>{lodOK=true}).catch(()=>{}); // 不支援 WebAssembly 的裝置就用原本的模型
// 回傳 [近中, 遠, 陰影] 三份三角形清單
function lessTri(g,k=1){if(!lodOK)return[null,null,null];let r=LESS.get(g);if(r)return r;const P=g.attributes.position.array,N=g.attributes.normal,C=g.attributes.color,I=Uint32Array.from(g.index.array),S=MSIMP.getScale(P,3)*k,n=P.length/3,A=new Float32Array(n*6);for(let i=0;i<n;i++)for(let c=0;c<3;c++){A[i*6+c]=N?N.array[i*3+c]:0;A[i*6+3+c]=C?C.array[i*C.itemSize+c]:0}r=LOD_E.map((e,i)=>{const t=e/S,L=i<2?MSIMP.simplifyWithAttributes(I,P,3,A,6,[t*4,t*4,t*4,t*20,t*20,t*20],null,0,t)[0]:MSIMP.simplify(I,P,3,0,t)[0];return L.length<I.length*.85?L:null});r[1]??=r[0];r[2]??=r[1];LESS.set(g,r);return r}
const JOBS=[];
function bmLess(){for(const B of BMS)if(B.ix){const at=new Map();for(const q of B.I)JOBS.push(()=>{const m=q.o.matrixWorld.elements,k=q.k?1:Math.hypot(m[0],m[1],m[2]);if(q.R[0].count<300)return;const X=B.b.geometry.index,L=lessTri(q.bg,k);
  L.forEach((l,i)=>{if(!l)return;if(i&&l===L[i-1]){q.R[i+1]=q.R[i];return}if(B.top+l.length>X.count)return;for(let j=0;j<l.length;j++)X.array[B.top+j]=l[j]+q.v0;q.R[i+1]={start:B.top,count:l.length};B.top+=l.length})});
  JOBS.push(()=>{B.b.geometry.index.needsUpdate=true})}}
// 沒有合併的零件（主角、老師、同學的臉）：畫之前換成精簡的三角形清單，畫完換回來
function soloLess(root){root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isBatchedMesh||o.bmOff||o.lessOn)return;o.lessOn=1;JOBS.push(()=>{const g=o.geometry;if(o.bmOff||!o.parent||!g.index||g.index.count<900||g.groups.length||g.drawRange.count!==Infinity||Array.isArray(o.material))return;
  const e=o.matrixWorld.elements,L=lessTri(g,Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10])));if(!L.some(Boolean))return;
  if(!g.lessX){const at=l=>l&&new T.BufferAttribute(g.index.array.constructor.from(l),1),a=at(L[0]),b=L[1]===L[0]?a:at(L[1]),c=L[2]===L[1]?b:at(L[2]);g.lessX=[a,b,c];
   // 釋放時把另外幾份清單也交給 three 一起清掉
   g.dispose=function(){this.lessX.forEach((x,i)=>{if(x)this.attributes['less'+i]=x});T.BufferGeometry.prototype.dispose.call(this);for(let i=0;i<3;i++)delete this.attributes['less'+i]}}
  let keep=null;const on=x=>{const g=o.geometry;if(x&&g.lessX){keep=g.index;g.index=x}},off=()=>{if(keep){o.geometry.index=keep;keep=null}};
  o.onBeforeShadow=()=>on(o.geometry.lessX&&o.geometry.lessX[2]);o.onAfterShadow=off;
  if(!Object.hasOwn(o,'onBeforeRender')){o.onBeforeRender=(r,s,c)=>{const d=lodAt(bmV.setFromMatrixPosition(o.matrixWorld).distanceTo(cineV.setFromMatrixPosition(c.matrixWorld))-.35);if(d&&c===cam)on(o.geometry.lessX&&o.geometry.lessX[d-1])};o.onAfterRender=off}})})}
const cineV=new T.Vector3();
/* ---------- 提前準備：把開打後才會用到的東西，趁摸魚時一點一點做完，打架時就不會突然停一下 ---------- */
// 用過的顯示程式不要刪，特效消失後再出現才不用重新編譯
const PKEEP=new WeakSet();let pN=0;function keepProgs(){const L=rend.info.programs;if(L.length===pN)return;for(const p of L)if(!PKEEP.has(p)){PKEEP.add(p);p.usedTimes++}pN=L.length}
// 各招特效會用到的材質組合：做一個看不到的小零件先編譯（顯示卡在背景編，不擋畫面）
const WARM=[],wmS=new T.Scene();let wmT=null;
function warmList(){const g0=new T.BoxGeometry(.01,.01,.01),gc=g0.clone(),ga=g0.clone(),n=g0.attributes.position.count;gc.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3));ga.setAttribute('color',new T.BufferAttribute(new Float32Array(n*4).fill(1),4));const gs=g0.clone();gs.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(n*4),4));gs.setAttribute('skinWeight',new T.BufferAttribute(new Float32Array(n*4),4));
 const t=arcT,D=T.DoubleSide,Ms=o=>new T.MeshStandardMaterial(o),Bs=o=>new T.MeshBasicMaterial(o),Dp=o=>new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,...o}),bone=new T.Bone(),
  // [材質, 種類(空=一般 i=大量複製 c=複製加各自顏色 k=骨架), 外形, 陰影用]
  L=[[Dp({side:T.BackSide}),'',g0,1],[Dp({side:T.BackSide}),'i',g0,1],[Dp({side:T.BackSide}),'c',g0,1],[Dp({side:D,map:t,alphaTest:.5}),'',g0,1],
   [Std({vertexColors:true}),'c',gc],[Std({vertexColors:true}),'i',gc],[Std({}),'c',g0],[rimOn(Std({}),'#fff'),'',g0],
   [Ms({map:t,emissiveMap:t,emissive:'#fff'}),'i',g0],[Ms({map:t,emissiveMap:t,emissive:'#fff'}),'',g0],[Ms({}),'i',g0],[Ms({}),'',g0],[Bs({transparent:true,side:T.BackSide}),'',g0],[Bs({transparent:true,side:T.BackSide,toneMapped:false}),'',g0],[Ms({transparent:true}),'',g0],[Ms({transparent:true,vertexColors:true,flatShading:true}),'',gc],
   [rimOn(Std({vertexColors:true,flatShading:true}),'#fff'),'i',gc],[rimOn(Ms({transparent:true}),'#fff'),'k',gs],[Bs({transparent:true}),'k',gs],
   [Bs({map:t,side:T.BackSide,toneMapped:false}),'',g0],[Bs({map:t,transparent:true,vertexColors:true,toneMapped:false}),'',ga],[Bs({transparent:true,toneMapped:false}),'i',g0],[Bs({map:t,transparent:true,side:D,toneMapped:false}),'i',g0],
   [Bs({vertexColors:true,side:D,toneMapped:false}),'',gc],[Bs({transparent:true,side:D,toneMapped:false}),'',g0],[Bs({toneMapped:false}),'',g0],[Bs({map:t,vertexColors:true,alphaTest:.5,transparent:true,side:D,toneMapped:false}),'',gc]];
 for(const[m,k,g,sh]of L)WARM.push(()=>{let o;if(k=='k'){o=new T.SkinnedMesh(g,m);o.bind(new T.Skeleton([bone]),new T.Matrix4())}else if(k){o=new T.InstancedMesh(g,m,1);if(k=='c')o.setColorAt(0,new T.Color('#fff'))}else o=new T.Mesh(g,m);wmS.clear();wmS.add(o);const old=rend.getRenderTarget();try{if(sh){wmT||=new T.WebGLRenderTarget(4,4);rend.setRenderTarget(wmT)}rend.compile(wmS,cam,scene)}finally{rend.setRenderTarget(old)}keepProgs()});
 WARM.push(()=>{const o=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true}));wmS.clear();wmS.add(o);rend.compile(wmS,cam,scene);keepProgs()})}
// 開打時全班會同時換表情：先把臉畫好，不要擠在同一格
// 坐著摸魚時把開打要用的都載好；沒載完老師先不轉身（最多多等 8 秒）
let ldW=0;const flushJobs=()=>{const t=performance.now();while(JOBS.length&&lodOK&&performance.now()-t<1500)try{JOBS.shift()()}catch(e){console.error(e)}};
let prepT=null;function prepare(){ldW=0;if(!prepT){prepT=1;warmList();JOBS.push(...WARM.splice(0));bmLess();for(const k of kids)soloLess(k.g);for(const ex of['worry','panic','scream'])for(const k of kids)JOBS.push(()=>rend.initTexture(faceTex(k.o,ex)))}
 const D0=D,o=tea.o;soloLess(tea.g);soloLess(me.g);for(const ex of['stern','sus','rage','smug','grit','evil','pain','shock','blink','scared','dizzy','ko'])JOBS.push(()=>{if(D===D0&&EX[ex])rend.initTexture(faceTex(o,ex))})}
// 坐著時一格最多花 6 毫秒；打架時還沒做完就隔幾格做一件
let jobN=0;function jobs(){if(!JOBS.length||!lodOK&&jobN++<120)return;if(fight){if(jobN++%8)return;JOBS.shift()();return}const t=performance.now();do{try{JOBS.shift()()}catch(e){console.error(e)}}while(JOBS.length&&performance.now()-t<(seated?6:3))}
scene.matrixWorldAutoUpdate=false; // bmSync 已經更新過，不用再算一次
function draw(){rl_reach();bmSync();rend.clear();rend.render(scene,cam);if(mode=='play'&&rl_in<=0&&cineT<=0&&(plumes.length||!TP&&(held||kickT>0||lpos[1]>-.6))&&blend<.3){rend.clearDepth();rend.render(vs,vc)}keepProgs()}
scene.traverse(o=>{for(const m of[].concat(o.material||[]))if((m.isMeshBasicMaterial||m.isMeshLambertMaterial)&&m.map&&!m.transparent)gradeOn(m)});addEventListener('resize',size);size();equip(0);setTheme(0);rl_boot();showFish();tea.g.rotation.y=PI;setT('write',5);menuUi();
{const q=/[?&]boss=(\d+)/.exec(location.search);if(q){const i=clamp(+q[1]-1,0,9);SV={stage:i,fish:'tilapia',done:!!(SV&&SV.done)};menuUi()}}
let last=0;function loop(t){requestAnimationFrame(loop);if(window.__hold)return;
 // 高更新率的手機、平板只畫一半：每秒 60 張已經很順，少發熱就不會越玩越慢
 if(COARSE&&t-last<10)return;
 if(mpLoop(t))return;
 if(paused){last=t;draw();return}const dt=Math.min(.05,(t-last)/1000||0),raw=t-last;last=t;if(MP)mpSub(raw/1000);else update(dt);draw();if(mode=='play')jobs();if(raw<250)tune(raw)}
const COARSE=matchMedia('(pointer:coarse)').matches;
/* ---------- 自動調畫質：連續兩秒低於約 50 張才降一級，先省看不出來的 ----------
   降到底都沒變快，代表卡的不是畫面（例如手機省電模式鎖 30 張），就恢復原本的畫質。 */
const PR0=PR,QL=[{p:1,s:1},{p:1,s:2},{p:.86,s:2},{p:.74,s:2},{p:.62,s:2,m:1024}];let qi=0,qs=0,qn=0,qbad=0,q0=0,qoff=false,frN=0;
function setQ(i){qi=i;const q=QL[i],p=Math.max(Math.min(.9,PR0),PR0*q.p),m=q.m||2048;if(Math.abs(p-PR)>.01){PR=p;rend.setPixelRatio(PR);size()}rend.shadowMap.autoUpdate=q.s==1;if(sun.shadow.mapSize.x!==m){sun.shadow.mapSize.set(m,m);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}}
function tune(ms){frN++;if(QL[qi].s==2)rend.shadowMap.needsUpdate=!(frN&1);if(qoff||mode!='play'||document.hidden)return;qs+=ms;if(++qn<20||qs<1000)return;const a=qs/qn;qs=qn=0;if(a<20){qbad=0;return}if(++qbad<2)return;qbad=0;if(!qi)q0=a;if(qi<QL.length-1)setQ(qi+1);else{qoff=true;if(a>q0*.92)setQ(0)}}
/* ---------- 載入頁：只等一開始看得到的教室、主角和手上的魚；音樂、語音、開打的材質留到摸魚時再載入 ---------- */
async function boot(){const L=window.__ld,sleep=t=>new Promise(r=>setTimeout(r,t));
 try{const ft=themeFont&&Promise.race([themeFont,sleep(2500)]);bmBuild();await sleep(0);
  // 只準備現在看得到的材質，讓顯示卡同時編譯
  scene.traverse=f=>scene.traverseVisible(o=>{o.bmOff||f(o)});try{rend.compile(scene,cam)}finally{delete scene.traverse}
  for(let i=0;i<150&&rend.info.programs.some(p=>!p.isReady());i++)await sleep(16);await ft;await sleep(0);update(0);draw()}catch(e){console.error(e)}
 requestAnimationFrame(t=>{last=t;loop(t)});L&&L.end()}
// 開始遊戲後才在背景抓：這一關的語音和音樂由 start() 先抓，之後一個一個抓其他老師的，不搶網路
let bgOn=0;async function bgLoad(){if(bgOn)return;bgOn=1;const nap=async t=>{do await new Promise(r=>setTimeout(r,t));while(fight)};await nap(500);while(LAZY.length){LAZY.shift()();await nap(40)}for(const f of FISH)if(!(f.id in fishRaw)){fishM[f.id];await nap(60)}await nap(1000);for(const{id}of BOSS)for(const k of[id,id+'2'])if(VOX[k]&&VB[k]===undefined)await grab('audio/voice/'+k+'.mp3?v=3').catch(()=>{})}
/* ================================================================
   多人合作：把 src/multi 的房間接到這裡。做法見 docs/多人同步設計.md
   房主的裝置跑老師，其他人照事件播同一招；每個人自己判定自己有沒有被打中
   ================================================================ */
var LB=null,QP={},mpNm=null;
const mpG=()=>!!MP&&!MP.s.isHost,noAu=()=>!!MP&&!MP.au,mpK=n=>'c'+n,r3=v=>Math.round(v*1e3)/1e3;
const mpEv=o=>{if(MP&&!mpG())MP.s.cast(o)},mpAct=o=>{MP&&MP.s.act(o)},addPost=x=>{if(MP&&!MP.au)MP.hq.p+=x;else B.post+=x};
const seedR=k=>{let s=2166136261;for(let i=0;i<k.length;i++)s=Math.imul(s^k.charCodeAt(i),16777619);return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
// 特效自己用一般亂數，才不會因為每台裝置畫的東西不同，讓共用的種子亂數錯開
let mpWr=0;function mpWrap(){if(mpWr)return;mpWr=1;const w=f=>function(...a){const r=R;R=R0;try{return f.apply(this,a)}finally{R=r}};pop=w(pop);puffs=w(puffs);boomP=w(boomP);octo=w(octo);piece=w(piece);spark=w(spark);wave=w(wave);slash=w(slash);moon=w(moon);nz=w(nz);tone=w(tone);fell=w(fell);shove=w(shove);castBoom=w(castBoom);castFx=w(castFx);toast=w(toast);say=w(say);for(const k in sfx)if(typeof sfx[k]=='function')sfx[k]=w(sfx[k])}
// 暫時把 P、yaw 換成目標；c 有給就同時換成共用亂數
function asP(q,fn,c){const o=[P,yaw,pvx,pvz,R,CX,SW];if(!SW)SW={yaw,pvx,pvz};const S=SW;P={x:q.x,z:q.z,r:q.yaw+PI};yaw=q.yaw;pvx=q.vx||0;pvz=q.vz||0;if(c){CX=c;R=seedR(c.k)}
 try{return fn()}catch(e){console.error(e)}finally{P=o[0];const n=o[6];yaw=n?o[1]:S.yaw;pvx=n?o[2]:S.pvx;pvz=n?o[3]:S.pvz;R=o[4];CX=o[5];SW=n}}
// 在換掉的狀態下，暫時換回真正的自己（判定自己有沒有被打中、推自己）
function meOut(fn){if(!SW)return fn();const s=SW,o=[P,yaw,pvx,pvz,R,CX,MP&&MP.au];P=ME;yaw=s.yaw;pvx=s.pvx;pvz=s.pvz;R=R0;CX=null;SW=null;if(MP)MP.au=0;try{return fn()}finally{s.yaw=yaw;s.pvx=pvx;s.pvz=pvz;[P,yaw,pvx,pvz,R,CX]=o;SW=s;if(MP)MP.au=o[6]}}
const mpUp=()=>Object.values(QP).filter(q=>q.st===0&&q.on);
function mpT(){return MP&&QP[MP.tg]||{x:ME.x,z:ME.z,yaw:SW?SW.yaw:yaw,vx:0,vz:0,id:MP&&MP.s.me}}
function FP(h){return!MP||!h.k?P:h.tg===MP.s.me?ME:QP[h.tg]||ME}
const mpFace=h=>{const q=FP(h);return Math.atan2(q.x-TS.x,q.z-TS.z)};
function mpMobT(k){let b=null,m=1e9;for(const q of mpUp()){const d=Math.hypot(q.x-k.x,q.z-k.z);if(d<m){m=d;b=q}}return b||ME}
const mpSlot=()=>{const L=Object.values(QP),i=Math.max(0,L.findIndex(q=>q.id===MP.s.me));return i-(L.length-1)/2};
function mpNpc(z,d){const c=MP.s.co;if(!c||mpG())return;npcSweep(c,z.r!==undefined?{x:z.x,z:z.z,r:z.r}:{x:z.x,z:z.z,yaw:z.a,l:z.l,w:z.w},d*D.dm)}
/* ---------- 房主：挑目標、送出老師的動作 ---------- */
function mpPick(){const L=mpUp();if(!L.length)return;const C=L.length>1&&MP.tgN>=2?L.filter(q=>q.id!==MP.tg):L,w=C.map(q=>1/(1.5+Math.hypot(q.x-TS.x,q.z-TS.z)));let t=R0()*w.reduce((a,b)=>a+b,0),q=C[0];for(let i=0;i<C.length;i++)if((t-=w[i])<=0){q=C[i];break}mpAim_(q.id)}
function mpAim_(id){MP.tgN=id===MP.tg?(MP.tgN||0)+1:0;MP.tgT=6;if(id!==MP.tg){MP.tg=id;B.pf=0;mpEv({t:'tg',g:id})}}
function mpSend(){if(B.gn===MP.gn)return;MP.gn=B.gn;const s=B.st,o={t:'st',s,T:r3(B.t),L:r3(B.len),g:MP.tg,a:r3(B.ang),w:MP.bw,ks:B.ks|0,p2:B.p2?1:0};if(B.pr>0)o.pr=r3(B.pr);
 if(s=='wind')Object.assign(o,{m:B.mv?Object.keys(D.mv).find(k=>D.mv[k]===B.mv)||'':'',K:B.kind,d:B.dir,r:r3(B.reach),h:B.hand|0,f:(B.leap?1:0)|(B.spin?2:0)|(B.both?4:0)|(B.alt?8:0)});if(s=='cast')Object.assign(o,{n:B.cs,at:r3(B.mv.at)});mpEv(o)}
function mpX(k,n,fn){mpSend();const q=mpT(),e={t:'x',k,n,g:MP.tg,q:[q.x,q.z,q.yaw,q.vx||0,q.vz||0].map(r3),b:[TS.x,TS.z,B.ang].map(r3)};e.b.push(Math.round(B.hp/HPMAX*1e4)/1e4);if(n=='equal')e.a=mpUp().map(q=>[r3(q.x),r3(q.z)]);mpEv(e);cxRun(e,fn)}
function cxRun(e,fn){const g=mpG(),c0=ge_C,o=[TS.x,TS.z,B.ang,B.hp,FXK,MP.au],q=e.q;TS.x=e.b[0];TS.z=e.b[1];B.ang=e.b[2];B.hp=e.b[3]*HPMAX;FXK=e.n;MP.au=g?0:1;asP({x:q[0],z:q[1],yaw:q[2],vx:q[3],vz:q[4]},fn,{k:e.k,n:0,j:0,b:0,tg:e.g,a:e.a});if(!MP)return;if(g&&!(ge_C&&!c0)){TS.x=o[0];TS.z=o[1];B.ang=o[2]}B.hp=o[3];FXK=o[4];MP.au=o[5]}
// 招式裡「過幾秒再做」的步驟：房主時間到才廣播，其他人收到才做
function mpLater(t,fn){const k=CX.k+'.'+CX.n++,sk=FXK,c=CX;if(!mpG()){CX=null;const h=addHz({life:t,end:()=>mpX(k,sk,fn)});CX=c;return h}
 const g=MP.got[k];if(g){delete MP.got[k];MP.due.push([g.e,fn])}else MP.wait[k]={fn,t:clock};return{}}
function mpEnd(h){const o=[R,CX];R=seedR(h.k+'e');CX={k:h.k+'e',n:0,j:0,b:0,tg:h.tg};try{h.end(h)}finally{[R,CX]=o}}
function mpLock(h,T_,dt){if(h.nlk)return true;if(!mpG()){if(h.t<T_)return false;h.nlk=1;mpEv({t:'lk',k:h.k,x:r3(h.zone.x),z:r3(h.zone.z)});return true}const e=MP.lk[h.k];if(e){delete MP.lk[h.k];mpLk(h,e);return true}return h.t>=T_+.3?(h.nlk=2,true):false}
function mpLk(h,e){const dx=e.x-h.zone.x,dz=e.z-h.zone.z;h.nlk=1;h.zone.x=e.x;h.zone.z=e.z;for(const m of h.ms){m.position.x+=dx;m.position.z+=dz}}
function mpAim(p){if(!mpG()){const q=FP(p);mpEv({t:'pj',k:p.k,x:r3(q.x),z:r3(q.z)});return q}const e=MP.pj[p.k];if(e){delete MP.pj[p.k];return e}return p.t<-.5?FP(p):null}
function mpShots(g,a){const id=mpG()?MP.npid:++MP.pid;if(!mpG())mpEv({t:'pt',i:id,...a});for(let i=MP.sn;i<shots.length;i++){const s=shots[i],j=i-MP.sn;s.pid=id+'/'+j;if(s.grp)s.pk=id+'';else{s.G={};s.pk=id+'.'+j}}}
function mpPl(s){const G=s.grp||s.G;if(!G||G.a!==undefined)return true;const e=MP.pl[s.pk];if(!e)return false;G.a=e.a;G.D=e.D;G.x=e.x;G.z=e.z;return true}
function mpCos(on){const c=MP.s.co;if(!c||mpG())return;Object.values(QP).forEach((q,i,L)=>{const m=c.m(q.id);if(!m||!m.bot)return;if(on){m.cz=[m.x,m.z];m.x=(i-(L.length-1)/2)*2.4;m.z=GE_Z}else if(m.cz){[m.x,m.z]=m.cz;m.cz=null}})}
function castShow(n){const S=SP[n];castFx(n);if(S.cine){say(S.v);pop(S.cine,'#ffffff',[TS.x,2.2,TS.z],.42,[0,.25,0],1)}pop('！',S.y?'#ffd21f':'#ff3b30',[TS.x,2.2,TS.z],.45,[0,.3,0],.5);sfx.warn()}
function mpCast(n,S,h){B.ks=++MP.ks;mpSend();castShow(n);if(S.pre)mpX(mpK(B.ks)+'p',n,()=>S.pre(dst(),h))}
/* ---------- 揮擊：每台裝置用自己的位置判定自己 ---------- */
function mpWind(dt){const g=B.kind=='G',d=dst();if(g&&R()<dt*30)pop('●',R()<.5?'#ff5a3a':'#ff2a1a',[TS.x+rnd(-.7,.7),rnd(1.2,2.6),TS.z+rnd(-.7,.7)],.05,[0,rnd(.4,1.2),0],.4);
 if(!B.tg&&B.t<(g?CUE:cueT())-.02){B.tg=1;if(!MP.down&&d<(B.leap?6:B.reach+1.2)){cue(B.t,g);if(!g)pop('✦','#ffd21f',[TS.x,2.05+(B.gy||0),TS.z],.5,[0,.1,0],.3)}else sfx.ting()}
 if(!B.sn&&B.t<.13){B.sn=1;B.mv?mvSwing(B.mv):sfx.swing(B.kind,-B.dir)}}
function blowMe(){MP.pb=0;MP.bw++;const K=B.kind,g=K=='G',MV=B.mv,d=dst(),face=face_(),fl=MV?MV.fly:1,big=K!='w';let da=(face-B.ang)%(PI*2);if(da>PI)da-=PI*2;if(da<-PI)da+=PI*2;
 const hx=TS.x-B.dir*Math.cos(face)*.8,hz_=TS.z+B.dir*Math.sin(face)*.8,dm=(K=='w'?(MV?8.5:8):g?23:15)*D.dm,ps=K=='w'?3.2:g?8:fl?12:6,fx_=r=>MV?mvFx(MV,r):swingFx(K,r);
 const done=r=>{if(r=='perfect'){fx_(r);add(g?120:50);addPost(big?46:22);shock=g?.9:.35;mpAct({t:'pf',K,T:r3(wp_par(big?1.4:.8)),v:big?4:2.8})}else if(r=='hit'&&big&&fl||r=='break'){shake=.5;launch();smug=2.4}return r};let r='';
 if(!MP.down&&d<B.reach&&Math.abs(da)<(MV&&MV.a||(B.dir?1.3:1))){if(!g&&lt_can(TS.x,TS.z)){r='late';lt_q.push({t:LATE(),f:()=>done(incoming(hx,hz_,dm,ps,big?4:2,K))})}else r=done(incoming(hx,hz_,dm,ps,big?4:2,K))}else if(!MP.down&&d<B.reach+1.9)evade();
 if(g&&evAt==dashAt&&clock-dashAt<.45)addPost(55);if(r!='perfect')fx_(r);if(MV)B.fol=.34;if(B.leap){wave(TS.x,TS.z,'#ffffff',6,.55);puffs(TS.x,.3,TS.z,8,.7);if(d<6)shake=Math.max(shake,.35);sfx.land()}if(B.both)sfx.clap();dust({x:TS.x+Math.sin(B.ang),y:1.3,z:TS.z+Math.cos(B.ang)},big?g?10:5:2,g?'#ff5a3a':'#ffffff')}
function mpBlow(h){const g0=B.gn,K=B.kind,c=MP.s.co;meOut(blowMe);if(c)npcSweep(c,{x:TS.x-Math.sin(B.ang)*.4,z:TS.z-Math.cos(B.ang)*.4,yaw:B.ang,l:B.reach+.4,w:B.reach*1.7},(K=='w'?8.5:K=='G'?23:15)*D.dm);
 if(B.gn!==g0||B.st!='wind')return;if(MP.tgT<=0&&!B.q.length)mpPick();nextMove(dst(),h,K=='G'?1.5:B.mv&&K=='W'?1.15:.95)}
function mpApart(){if(MP.down||fly||B.st=='dead'||ge_C)return;const x=P.x-TS.x,z=P.z-TS.z,d=Math.hypot(x,z)||.01;if(d<1.2)move(P,x/d*(1.2-d),z/d*(1.2-d))}
function mpDmg(d,crit){MP.hq.d+=d;if(crit)MP.hq.f|=2}
function mpDodge(){if(!fight||!LV.dv||B.big>0||B.pr>0||clock<(B.dg||0)||!['rec','ready','press','move'].includes(B.st)||R()>LV.dv)return false;B.dg=clock+3.2;mpAct({t:'dg'});return true}
/* ---------- 房主收到別人（和自己）的動作 ---------- */
const mpN=(v,a,b)=>typeof v=='number'&&isFinite(v)?clamp(v,a,b):0,mpBusy=()=>morph()||['dead','intro','stagger'].includes(B.st);
function onAct(id,o){const M=MP;if(!M||mpG()||!fight||!M.s.co)return;const q=QP[id];if(!q)return;const as=f=>{const a=M.au;M.au=1;try{asP(q,f)}finally{M.au=a}},t=o.t;
 if(t=='h'){if(mpBusy())return;B.hitT=2.6;if(clock>=(B.nb||0)&&o.z){B.iz=Math.min(LV.tz,(B.iz||0)+mpN(o.z,0,LV.tz)*M.k);B.izT=2}if(o.k)B.kv=Math.max(B.kv||0,mpN(o.k,0,14));if(o.e&&B.st=='rec')B.t=Math.max(B.t,mpN(o.e,0,1));if(canBreak())as(()=>{breakAtk();mpEv({t:'bk'})})}
 else if(t=='pr'||t=='pf'){if(mpBusy()||B.st=='hop'||B.big>0)return;if(t=='pf'&&(B.q.length&&o.K=='w')&&(B.pc=(B.pc||0)+1)<LV.pn){mpEv({t:'go'});return}if(B.st=='cast'&&(!SP[B.cs].y||B.cs=='cosmos'))return;as(()=>parried(mpN(o.T,.2,3),mpN(o.v,0,6)))}
 else if(t=='cl'||t=='cn'){if(mpBusy()||!['rec','aim','ready','press','move','gap','perch'].includes(B.st)||B.big>0&&t=='cl'||(M.cn||0)>clock)return;M.cn=clock+.5;mpAim_(id);as(()=>{B.pr=B.kv=0;B.stage=0;B.q=[];B.keep=B.re=0;B.ang=face_();strikeSet(dst(),B.hp/HPMAX)})}
 else if(t=='dg')as(()=>{if(teaDodge())mpEv({t:'dg'})});
 else if(t=='by'){if(mpBusy()||B.st=='cast')return;mpAim_(id);as(()=>{B.q=[];B.keep=B.re=0;castSp('bury')})}
 else if(t=='vo'){if(typeof o.k!='string')return;const v=M.vo[o.k]||(M.vo[o.k]={n:mpUp().filter(q=>!q.bot).length,g:{}});if(o.g===1)v.g[id]=1;if(!v.d&&Object.keys(v.g).length*2>v.n&&!mpBusy()){v.d=1;as(()=>{B.q=[];B.path=null;B.keep=B.re=0;go('rec',1.6);B.pr=1.6;B.post+=20});mpEv({t:'vw'})}}
 else if(t=='pd'&&typeof o.k=='string')mpEv({t:'pd',k:o.k.slice(0,40),id});else if(t=='mb'&&typeof o.i=='string')mpEv({t:'mb',i:o.i.slice(0,40),d:mpN(o.d,0,9),id});else if(t=='sm')mpEv({t:'sm',x:mpN(o.x,-650,650),z:mpN(o.z,-650,650)})}
/* ---------- 收到房主的事件 ---------- */
const mpName=id=>{const m=MP.f&&MP.f.men.find(m=>m.id===id);return m&&m.name||'隊友'};
function onEv(e){const M=MP;if(!M)return;const t=e.t,me_=M.s.me,g=mpG();
 if(t=='down'){if(e.id!==me_){toast(mpName(e.id)+'倒下了！靠過去救人',1.8);sfx.brk()}return}
 if(t=='up'){toast(e.id===me_?mpName(e.by)+'把你救起來了！':mpName(e.id)+'站起來了！',1.5);sfx.reveal();return}
 if(t=='hit'){if(e.id!==me_&&e.d>=.5&&fight&&tea)pop(Math.round(e.d)+'','#bfe3ff',[TS.x+rnd(-.5,.5),1.75,TS.z+rnd(-.2,.2)],.2,[0,.5,0],.6);return}
 if(!fight&&t!='tg')return;
 if(t=='pd'){if(e.id===me_)return;const i=shots.findIndex(s=>s.pid===e.k);if(i>=0){if(shots[i].s!='ref')dropShot(i);return}const j=pjs.findIndex(p=>p.k===e.k&&p.s!='ref');if(j>=0){rmPj(pjs[j]);pjs.splice(j,1)}return}
 if(t=='mb'){if(e.id===me_)return;const i=mobs.findIndex(k=>k.id===e.i);if(i>=0&&(mobs[i].hp-=e.d)<=0)mobDie(i);return}
 if(t=='sm'){if(ge_W&&ge_W.smash){const s=ge_W.s.find(s=>!s.x_&&Math.hypot(s.x-e.x,s.z-e.z)<.4);if(s)ge_W.smash(s,1,1)}return}
 if(t=='vw'){toast('答對的人過半！老師愣住了',1.4);return}if(t=='go'){pop('還沒停！','#ffd34d',[TS.x,2.15,TS.z],.34,[0,.4,0],.5);return}
 if(!g)return;
 if(t=='st')mpSt(e);else if(t=='tg')M.tg=e.g;else if(t=='x')onX(e);else if(t=='pt'){M.npid=e.i;pattern(e.k,e.n,e.te,e.fast)}else if(t=='pl')M.pl[e.g]=e;
 else if(t=='lk'){const h=hz.find(h=>h.k===e.k);h?h.nlk===1||mpLk(h,e):M.lk[e.k]=e}else if(t=='pj')M.pj[e.k]=e;else if(t=='mh'){const k=mobs.find(k=>k.id===e.i);if(k){k.st='hit';k.t=.85;k.c=0;if(e.x!==undefined&&Math.hypot(e.x-k.x,e.z-k.z)<4){k.x=e.x;k.z=e.z}pop('！','#ff3b30',[k.x,2,k.z],.35,[0,.3,0],.4)}}
 else if(t=='ra'){const h=hz.find(h=>h.k===e.k);if(h)h.net=e.a}else if(t=='sc'){if((scS?scS.i:-1)!==e.i)e.i<0?sc_reset():sc_set(e.i)}else if(t=='bk'){breakFx();shock=1;dropWait()}else if(t=='dg')dodgeFx();else if(t=='iz'){B.iz=e.v;B.izT=2}}
function onX(e){const m=/^c(\d+)([pfs])(\d*)$/.exec(e.k),h=e.b[3];if(!m){const w=MP.wait[e.k];if(w){delete MP.wait[e.k];cxRun(e,w.fn)}else MP.got[e.k]={e,t:clock};return}
 const S=SP[e.n];if(!S)return;if(m[2]=='s'){const i=+m[3];if(ge_C){ge_C.i=i+1;ge_C.nx=ge_C.t+ge_C.gap;cxRun(e,()=>ge_smash(i))}return}
 if(m[2]=='p'){cxRun(e,()=>S.pre(dst(),h));return}B.fired=1;B.used[e.n.replace(/\d+$/,'')]=1;castBoom(e.n);cxRun(e,()=>S.fire(dst(),h))}
// 其他人：換成房主說的狀態，並播放那個狀態的聲音和特效
function mpSt(e){if(B.st=='dead')return;if(MP.pb){MP.pb=0;if(e.w>MP.bw)blowMe()}MP.bw=e.w;MP.tg=e.g;const s=e.s,o=B.st,h=B.hp/HPMAX;B.path=null;B.leap=B.spin=B.both=false;B.dir=0;B.ks=e.ks;B.kv=0;B.pr=e.pr||0;
 if(s=='wind'){const M=e.m&&D.mv&&D.mv[e.m];if(M)asP(mpT(),()=>mvWind(M,h));else{B.mv=null;B.from=snap();sfx.warn()}B.kind=e.K;B.dir=e.d;B.reach=e.r;B.hand=e.h;B.rh=M?true:e.h==1;B.leap=!!(e.f&1);B.spin=!!(e.f&2);B.both=!!(e.f&4);B.alt=!!(e.f&8);B.tg=B.sn=0;MP.pb=1}
 else if(s=='cast'){const S=SP[e.n];if(!S)return;B.cs=e.n;B.mv={...S.p,at:e.at,K:'W'};B.from=snap();B.fired=0;B.kind=S.y?'w':'W';B.ang=e.a;castShow(e.n)}
 B.st=s;B.t=e.T;B.len=e.L;if(e.p2&&!B.p2)B.p2=true;
 if(s=='stagger'){staggerFx();B.row=0;MP.rt=0}else if(s=='rec'&&e.pr>0){shock=e.pr;sfx.repel(e.pr>1);puffs(TS.x,.2,TS.z,4,.5);dropWait()}else if(s=='rush'){pop('！','#ff3b30',[TS.x,2.1+(B.gy||0),TS.z],.45,[0,.3,0],.4);sfx.warn();B.rs=.36}else if(s=='hop')sfx.whoosh();else if(s=='burst'){B.bm=0;clearShots();burstFx()}else if(s=='grab')B.bm=0;else if(s=='phase'&&o!='phase'){B.p2=true;sfx.reveal();bgm(2);repulse(16);toast(D.p2t,1.8)}}
function bossGuest(dt){const b=MP.f.boss,h=B.hp/HPMAX;if(cineT>0){B.ang=turn(B.ang,face_(),12*pdt);return}if(!(ge_C&&Math.abs(b.z-GE_Z)>60)){TS.x=b.x;TS.z=b.z}B.t-=dt;B.flash-=dt;B.pr=(B.pr||0)-dt;B.rs=(B.rs||0)-dt;
 if(B.path&&(B.pathT-=dt)<=0)B.path=null;B.ang=turn(B.ang,b.yaw,(B.st=='wind'?16:11)*dt);const s=B.st;
 if(s=='wind'&&MP.pb){mpWind(dt);if(B.t<=0){blowMe();B.st='gap';B.t=B.len=.6}}else if(s=='cast'){if(!B.fired)castTick(dt)}else if(s=='burst'){if(!B.bm&&B.t<.45){B.bm=1;repulse(26)}}else if(s=='grab'){if(!B.bm&&B.t<.5){B.bm=1;B.p2=true;sfx.slam();puffs(TS.x,1.7,ZF+.35,9,.8)}}else if(s=='rush'&&B.rs<=0&&R()<dt*16)puffs(TS.x,.2,TS.z,1,.55);else if(s=='runback'&&R()<dt*6)sfx.step();
 mpApart();bossHud(h)}
function mpBoss(dt){const M=MP;if((M.rt-=dt)<=0)B.row=0;if(M.f.paused||!dt){bossHud(B.hp/HPMAX);return}if(B.st=='dead'){B.t-=dt;bossHud(0);return}
 if(mpG()){bossGuest(dt);return}M.tgT-=dt;const q=QP[M.tg];if(!q||q.st!==0||!q.on||M.tgT<=0&&['move','ready','press','rec'].includes(B.st)&&cineT<=0)mpPick();
 if(B.st=='intro')B.t=M.f.st=='fight'?0:9;M.au=1;try{asP(mpT(),()=>{bossUpdate(dt);if(full()&&!mpBusy())stagger()})}finally{if(MP)M.au=0}if(MP!==M)return;mpSend();M.s.post(clamp(B.post,0,PM));
 if((M.izt-=dt)<=0&&Math.abs((B.iz||0)-(M.iz||0))>.05){M.izt=.3;M.iz=B.iz||0;mpEv({t:'iz',v:r3(M.iz)})}const i=scS?scS.i:-1;if(i!==M.sci){M.sci=i;mpEv({t:'sc',i})}}
const mpJudge=(id,q)=>{if(!fight||mpBusy()&&B.st!='stagger'||sc_is(1))return null;let d=q.d;if(unused().length)d=Math.min(d,Math.max(0,B.hp-HPMAX*.04));return{d,p:q.p,f:q.f}};
/* ---------- 流程 ---------- */
function mpClr(){if(!MP)return;MP.wait={};MP.got={};MP.due=[];MP.lk={};MP.pj={}}
function mpStart(s){mpWrap();setTeachers(BOSS.slice(0,9).map((b,i)=>({id:b.id,hp:b.hp,pm:150*LVT.pm[i]})));const old=MP?MP.role:ROLE;MP={s,role:old,st:-1,au:0,ks:0,bw:0,gn:-1,pid:0,pl:{},vo:{},hq:{d:0,p:0,f:0},rt:0,tgT:0,izt:0,sci:-1,sn:0,k:1,down:0,po:0,f:{paused:false,men:[],boss:{}}};mpClr();QP={};
 {const c=s.room&&s.room.code||'0';let n=0;for(const x of String(c))n=n*31+x.charCodeAt(0)|0;MP.po=Math.abs(n)%7}
 if(!s.mpOn){s.mpOn=1;const on=(t,f)=>s.on(t,(...a)=>{if(MP&&MP.s===s)f(...a)});on('event',onEv);on('act',onAct);on('me',onMe);on('migrate',m=>{if(m.state=='resumed')mpMig()})}
 s.judge=mpJudge;s.npcMove=(m,dx,dz)=>{if(ge_C){m.x+=dx;m.z+=dz;return}const o={x:m.x,z:m.z};move(o,dx,dz);m.x=o.x;m.z=o.z};
 const r=s.room&&s.room.players.find(p=>p.id===s.me);setRole(r?r.role:LB.role);mpIdle();$('hud').classList.add('coop')}
function onMe(m){if(!MP)return;PHP=m.max;php=m.hp;if(m.st===0){const w=MP.down;MP.down=0;stunT=0;if(w){inv=2;me.g.rotation.x=0;gst=100}}else mpFall()}
function mpFall(){if(MP.down)return;MP.down=1;MP.dt=0;stopAtk();fly=dash=lev=null;flyY=0;pinT=brn=acd=pois=0;lt_q.length=0;wpN=null;seated=false;intent=null;mpIdle();sfx.brk()}
function mpStage(f){const M=MP,i=Math.max(0,f.men.findIndex(m=>m.me)),c=M.s.co;M.st=f.stage;M.pl={};M.vo={};M.down=0;M.rt=0;M.pb=0;M.bw=0;M.tg=null;M.tgN=0;M.iz=0;M.sci=-1;me.g.rotation.x=0;QP={};mode=='menu'||(mode='menu');start(false,f.teacher,0,3);rl_in=0;rl_from=null;cam.clearViewOffset();held=cur;seated=false;tvK=VW?1:0;showFish();
 const at=(o,n)=>{o.x=RX-1.15;o.z=HUB_M[1];move(o,-(n%3)*1.05,0);move(o,0,[0,-1.05,1.05][n/3|0]||0)};at(ME,i);if(c)f.men.forEach((m,n)=>{const k=c.m(m.id);if(k&&k.bot)at(k,n)});
 TS.x=0;TS.z=BZ;yaw=Math.atan2(P.x-TS.x,P.z-TS.z);pitch=-.05;P.r=yaw+PI;flushJobs();startFight();B.t=B.len=9;B.show=true;B.gn=(B.gn|0)+1;M.gn=B.gn;B.ks=0;B.pr=0;B.ang=0;HPMAX=f.boss.max;PM=f.boss.pm;M.k=BOSS[f.teacher].hp?150*LVT.pm[f.teacher]/PM:1;php=PHP;toast('',.01);ui();const me_=f.men[i];if(me_&&me_.st)mpFall()}
function mpPre(real){const M=MP,f=M.s.frame();if(MP!==M)return true;if(!f)return false;M.f=f;if(f.st!='win'&&f.st!='lose'&&M.st!==f.stage)mpStage(f);B.hp=f.boss.hp;HPMAX=f.boss.max;PM=f.boss.pm;B.post=f.boss.post;
 const O=QP,N={};for(const m of f.men){const o=O[m.id],q={id:m.id,st:m.st,on:m.on,bot:m.bot,x:m.me?ME.x:m.x,z:m.me?ME.z:m.z,yaw:m.me?yaw:m.yaw-PI,vx:0,vz:0};if(m.me){q.vx=pvx;q.vz=pvz;if(M.down)q.st=1}else if(o&&real>0){const k=1-Math.exp(-10*real),v=(a,b)=>clamp((a-b)/real,-9,9);q.vx=o.vx+(v(q.x,o.x)-o.vx)*k;q.vz=o.vz+(v(q.z,o.z)-o.vz)*k}N[m.id]=q;if(m.me&&m.st&&!M.down)mpFall()}QP=N;
 if((f.st=='clear'||f.st=='win')&&fight&&B.st!='dead')bossDead();if(M.down){stunT=.3;inv=.3;KV.x=KV.z=0;hurt=0}
 for(const L of[M.wait,M.got])for(const k in L)if(clock-L[k].t>10)delete L[k];for(const[e,fn]of M.due.splice(0))cxRun(e,fn);return true}
function mpAnim(){if(MP.down)return'down';if(fly||lev)return'fly';if(dash)return'dash';if(guard||guardT<.3)return'guard';if(atk)return atk.fin?'fin':atk.heavy?atk.hold?'charge':'heavy':'light';if(stunT>.05)return'hurt';for(const m of MP.f.men)if(m.st===1&&!m.me&&m.res>0&&Math.hypot(m.x-P.x,m.z-P.z)<1.7&&vel<.15)return'help';return MP.f.st=='win'||MP.f.st=='clear'?'win':vel>.12?'run':'idle'}
function mpPost(dt){const M=MP,q=M.hq,s=M.s;if(!M.f.men.length)return;if(q.d||q.p)s.hit({d:Math.round(q.d*10)/10,p:Math.round(q.p*10)/10,f:q.f});if(q.z||q.k||q.e)mpAct({t:'h',z:r3(q.z||0),k:r3(q.k||0),e:r3(q.e||0)});M.hq={d:0,p:0,f:0};
 if(php<=0&&!M.down&&M.f.st=='fight')mpFall();const my=M.f.men.find(m=>m.me);if(M.down){M.dt+=dt;if(my&&my.st===0&&php>0)onMe({st:0,max:my.max,hp:php});else if(my&&my.st===0&&M.dt>2)onMe({st:0,max:my.max,hp:Math.max(1,my.hp)})}
 s.pose({x:P.x,y:clamp(gy(P.x,P.z)+hop+flyY,0,6.3),z:P.z,yaw:P.r,anim:mpAnim(),fl:(guard?1:0)|(dash?2:0)|(guardT<win?4:0)|(brn>0?8:0)|(acd>0?16:0)|(pois>0?32:0),hp:php});
 if(!mpG())s.boss({x:TS.x,z:TS.z,yaw:B.ang,act:B.st||'none',fl:B.p2?1:0});
 if(M.down){me.g.rotation.order='YXZ';me.g.rotation.x=damp(me.g.rotation.x,-1.45,9,dt);me.g.position.y=gy(P.x,P.z)+.16*Math.min(1,-me.g.rotation.x)}else if(me.g.rotation.x)me.g.rotation.x=0;
 mpMates(dt)}
// 換房主：進行中的招式全部收掉，老師從喘口氣開始
function mpMig(){if(!fight||B.st=='dead'||B.st=='intro')return;clearShots();mpClr();B.big=0;B.path=null;B.q=[];B.chain=B.keep=B.re=B.stage=B.pend=0;B.leap=B.spin=B.both=false;B.dir=B.kv=B.pr=0;MP.pb=0;MP.tg=null;MP.tgT=0;MP.ks=Math.max(MP.ks,B.ks|0)+50;MP.pid+=1000;MP.bw+=100;MP.pl={};B.st='rec';B.t=B.len=1.2;B.gn=(B.gn|0)+1;if(!mpG())MP.gn=-1}
function mpStop(){const M=MP;if(!M)return;mpClr();endCine();MP=null;QP={};for(const n of mpM.values())mpDrop(n);mpM.clear();mpNm&&(mpNm.textContent='');$('mpd').hidden=true;$('hud').classList.remove('coop','down','help');me.g.rotation.x=0;fight=false;tip(false);clearShots();bgm(0,.8);hurt=0;stopAtk();fly=dash=lev=null;flyY=0;stunT=0;prac=0;mpIdle();resetRoom();setT('write',9);TS.x=-1.5;TS.z=TZ;B.st='';mode='menu';setRole(M.role);goHome();$('menu').hidden=true}
function mpIdle(){allOff()}
function mpSub(real){real=Math.min(real,.25);do{const d=Math.min(.05,real);update(d);real-=d}while(real>.001&&MP)}
/* ---------- 隊友：模型、名字、倒下的救人圈 ---------- */
let mpRG=null;const mpM=new Map(),mpCk=r=>r?'wp'+r:'me',MPA={idle:[[0,.05,-.5,-.12,-.75,.35],[-.3,.12,-.45]],guard:[[.15,-.05,-1.5,.62,-.85,-.15],[-1.35,-.4,-.75]],dash:[[0,.3,-.9,-.5,-1,.4],[-.9,.5,-1]],fly:[[0,-1.05,-2.2,-.5,-.3,.6],[-2.2,.5,-.3]],hurt:[[.2,-.28,-.9,-.9,-.5,.9],[-.9,.9,-.5]],help:[[0,.7,-1.1,.1,-.4,.35],[-1.1,-.1,-.4]],win:[[0,-.08,-2.7,-.3,-.3,.2],[-2.7,.3,-.3]],down:[[0,0,-.3,-.7,-.2,.3],[-.3,.7,-.2]]};
function mpMake(role){const o=RL_LOOK[role],n=person(o),f=FISH.find(f=>f.id==ROLES[role].fish)||FISH[0],grip=(m,L)=>{const g=new T.Group(),i=new T.Group(),k=makeFish(f),s=.25+f.len*.29;g.position.copy(gripT.position);i.rotation.copy(gripI.rotation);g.add(i);k.setDmg(0);k.scale.setScalar(s);k.position.x=(f.id=='flounder'?.2:.37)*s;i.add(k);L.add(g);return g};
 n.g.scale.setScalar(o.hgt||1);n.grip=grip(n,n.eL);if(ROLES[role].id=='dual')grip(n,n.eR);n.rd=1;n.face('calm');sit(n,false);scene.add(n.g);const mk=(c,o)=>{const m=new T.Mesh((mpRG||(mpRG=new T.RingGeometry(1.05,1.25,48,1))).clone(),new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:T.DoubleSide,toneMapped:false}));m.rotation.x=-PI/2;m.visible=false;m.renderOrder=3;scene.add(m);return m};
 const el=document.createElement('div');el.innerHTML='<b></b><i><u></u></i>';mpNm.append(el);soloLess(n.g);return{n,role,ra:mk('#ffb700',.9),rb:mk('#5fe07a',1),el,g:[...MPA.idle[0]],o:[...MPA.idle[1]],w:0,at:0,an:'',c:0,sp:0,x:null}}
function mpDrop(m){scene.remove(m.n.g,m.n.sh,m.ra,m.rb);for(const r of[m.ra,m.rb]){r.geometry.dispose();r.material.dispose()}const keep=new Set([PAINT,CLOTH,SKIN,HAIR]),gk=new Set([boxG,sphG,cylG,FLG,FLL,...HEADC]);m.n.g.traverse(o=>{if(!o.isMesh)return;if(!gk.has(o.geometry))o.geometry.dispose();for(const q of[].concat(o.material))if(!keep.has(q)&&q===m.n.fm)q.dispose()});m.el.remove()}
function mpMates(dt){const M=MP,f=M.f;if(!mpNm)mpNm=$('mpn');const seen=new Set(),W_=innerWidth,H_=innerHeight,L=[];let help=null;
 for(const q of f.men){if(q.me||q.st===2)continue;seen.add(q.id);let m=mpM.get(q.id);if(m&&m.role!==q.role){mpDrop(m);m=null}if(!m)mpM.set(q.id,m=mpMake(q.role));const n=m.n,far=m.x===null||Math.hypot(q.x-m.x,q.z-m.z)>4,v=far||!dt?0:Math.hypot(q.x-m.x,q.z-m.z)/dt;m.x=q.x;m.z=q.z;m.v=damp(m.v||0,v,10,dt);
  if(q.anim!==m.an){m.an=q.anim;m.at=0;m.c++;if(['light','heavy','fin'].includes(q.anim)){const big=q.anim!='light';moon(q.x+Math.sin(q.yaw)*.4,1.1+(q.y||0),q.z+Math.cos(q.yaw)*.4,q.yaw,big?PI/2-.15:m.c%2?.22:-.22,big?1.7:1.3,mpCk(q.role),.26,m.c%2?4:-4)}}else m.at+=dt;
  const down=q.st===1||q.anim=='down',run=m.v>.4&&!down;let A=MPA[down?'down':q.anim]||MPA.idle,k=16;if(['light','heavy','fin','charge'].includes(q.anim)&&!down){const S=q.anim=='light'?TPL[(m.c+(m.at/.42|0))%2]:TPH[q.anim=='fin'?1:0],u=m.at%(q.anim=='light'?.42:.75);A=[S[q.anim=='charge'||u<(q.anim=='light'?.12:.3)?0:1],[-.7,.45,-.9]];k=u<.12?22:36}
  m.w+=dt*m.v*2.6;const w=run?Math.sin(m.w)*Math.min(.85,m.v*.28):0;for(let i=0;i<6;i++)m.g[i]=damp(m.g[i],A[0][i],k,dt);for(let i=0;i<3;i++)m.o[i]=damp(m.o[i],A[1][i],k*.8,dt);const g=m.g,o=m.o,y=q.y||0;m.lx=damp(m.lx||0,down?-1.45:0,9,dt);
  n.g.position.set(q.x,Math.max(y,down?gy(q.x,q.z)+.16:0),q.z);n.g.rotation.order='YXZ';n.g.rotation.set(m.lx,m.yw=far?q.yaw:turn(m.yw||0,q.yaw,30*dt),0);n.body.rotation.set(g[1],g[0]+(q.anim=='fin'&&!down?ss(.2,.75,m.at)*PI*2:0),q.anim=='dash'?.5:0);n.body.position.y=Math.abs(w)*.045-(q.anim=='help'?.12:0);n.head.rotation.set(-g[1]*.6,-g[0]*.7,0);
  n.aL.rotation.set(g[2]+w*.4,0,g[3]);n.eL.rotation.x=g[4];n.grip.rotation.x=g[5];n.aR.rotation.set(o[0]+w*.6,0,o[1]);n.eR.rotation.x=o[2];n.lL.rotation.x=-w;n.lR.rotation.x=w;n.kL.rotation.x=.05+Math.max(0,-w*.9+.15);n.kR.rotation.x=.05+Math.max(0,w*.9+.15);n.face(down?'ko':'calm');if(!down)settle(n,dt,!run,q.anim=='fly');n.sh.position.set(q.x,gy(q.x,q.z)+.013,q.z);
  const near=cam.position.distanceTo(V.set(q.x,cam.position.y,q.z))<.7;n.g.visible=!near;n.sh.visible=!near;m.ra.visible=m.rb.visible=q.st===1;if(q.st===1){for(const r of[m.ra,m.rb])r.position.set(q.x,gy(q.x,q.z)+.05+(r===m.rb?.01:0),q.z);m.rb.geometry.setDrawRange(0,6*Math.round(48*clamp(q.res,0,1)));if(q.res>0&&Math.hypot(q.x-P.x,q.z-P.z)<1.75&&!M.down)help=q}
  // 名字：算出螢幕位置，近的先放，會重疊的往上疊
  const p=V.set(q.x,(q.y||0)+(down?.75:2.05),q.z).project(cam),e=m.el,ok=p.z<1&&Math.abs(p.x)<.97&&Math.abs(p.y)<1&&cineT<=0;e.hidden=!ok;const tx=(q.on?q.name:q.name+'（斷線）')||'隊友';if(e.firstChild.textContent!==tx)e.firstChild.textContent=tx;e.classList.toggle('dn',q.st===1);e.lastChild.firstChild.style.width=(q.st===1?clamp(q.res,0,1):q.hp/q.max)*100+'%';if(ok)L.push({e,x:(p.x+1)/2*W_,y:(1-p.y)/2*H_,z:p.z})}
 for(const[id,m]of mpM)if(!seen.has(id)){mpDrop(m);mpM.delete(id)}
 L.sort((a,b)=>a.z-b.z);const B_=[...mpHud()];for(const l of L){const w=l.e.offsetWidth||60,h=l.e.offsetHeight||28;let x=clamp(l.x-w/2,4,W_-w-4),y=l.y-h,ok=false;for(let i=0;i<8&&!ok;i++){const b=B_.find(b=>x<b[2]&&x+w>b[0]&&y<b[3]&&y+h>b[1]);if(!b)ok=true;else y=b[1]-h-2}ok=ok&&y>2;l.e.style.visibility=ok?'':'hidden';if(ok){l.e.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px)`;B_.push([x,y,x+w,y+h])}}
 const d=$('mpd'),my=f.men.find(m=>m.me),out=my&&my.st===2,on=cineT<=0&&(M.down&&f.st=='fight'||help);d.hidden=!on;$('hud').classList.toggle('down',on&&!!M.down);$('hud').classList.toggle('help',on&&!M.down);if(on){const t=out?'先看隊友打，下一位老師就輪到你':M.down?my&&my.res>0?'隊友正在救你！':'你倒下了，等隊友靠過來救你':`正在救${help.name||'隊友'}，不要走開`,r=out?0:M.down?my?my.res:0:help.res;if(d.firstChild.textContent!==t)d.firstChild.textContent=t;d.lastChild.hidden=!!out;d.lastChild.firstChild.style.width=clamp(r,0,1)*100+'%'}}
// 名字不能壓到的介面範圍，每半秒量一次
let mpHb=[],mpHt=0,mpHk='';function mpHud(){const t=performance.now(),q=$('toast'),k=q.className+q.textContent.length+$('voteq').hidden+$('mpd').hidden;if(t-mpHt>500||k!=mpHk){mpHt=t;mpHk=k;mpHb=['score','boss','hpc','fic','toast','voteq','mpd','mp-bar','stick','hit','heavy','guard','dodge','lock','pet','seq'].map(i=>$(i)).filter(e=>e&&e.offsetWidth&&(e.id!='toast'||e.classList.contains('on'))&&getComputedStyle(e).visibility!='hidden').map(e=>{const r=(e.id=='score'?e.parentNode:e).getBoundingClientRect();return[r.left-3,r.top-3,r.right+3,r.bottom+3]})}return mpHb}
/* ---------- 大廳 ---------- */
let mpDv=null,mpDm=[];
function mpDev(){const g=()=>{const L=[0,1,2].map(i=>{const n=person(RL_LOOK[i]);n.g.position.set(-1+i,0,-1.5);n.rd=1;n.face('calm');scene.add(n.g);return n});mpDm=L;return L};return new Device({gl:rend.getContext(),count:3,draw(on){for(const n of mpDm)n.g.visible=on;draw()},begin(){g()},end(){for(const n of mpDm){scene.remove(n.g,n.sh);n.g.traverse(o=>{if(o.isMesh&&![boxG,sphG,cylG,FLG,FLL,...HEADC].includes(o.geometry))o.geometry.dispose()})}mpDm=[]}},r=>LB&&LB.device(r.n))}
function mpOpen(code=null){if(mode!='menu')return;window.__busy=1;audio();lazyAll();if(!LB){LB=new Lobby({onStart:mpStart,onEnd:mpStop,onHome(){window.__busy=0;$('menu').hidden=false;menuUi();rl_card()},unlocked:i=>!rl_lk(i),desc:i=>ROLES[i].desc,mute(){$('mute').click();return muted},muted:()=>muted,click:()=>sfx.step()});mpDv=mpDev()}$('menu').hidden=true;LB.open(code)}
function mpLoop(t){if(!LB||LB.root.hidden||LB.at=='play')return false;const dt=Math.min(.1,(t-last)/1000||0);last=t;if(LB.s)LB.s.frame();mpDv.step(dt,(LB.at=='home'||LB.at=='lobby')&&!document.hidden);return true}
$('multi').onclick=()=>mpOpen();
boot().then(()=>{const c=codeFromUrl();if(c)mpOpen(c)});
window.__moyu={get renderer(){return rend},get inp(){return{sid,did,x:joy.x,y:joy.y,gHold,guard,wpH:Object.keys(wpH).length,petHeld,yaw}},flood,gx,gz,GW,GH,CS,get MP(){return MP},get LB(){return LB},get QP(){return QP},get ME(){return ME},get geC(){return ge_C},get scSafe(){return scSafe},get scS(){return scS},get mpM(){return mpM},mpAim_:i=>mpAim_(i),asHost(f){const a=MP.au;MP.au=1;try{return asP(mpT(),f)}finally{if(MP)MP.au=a}},get php(){return php},get jobsLeft(){return JOBS.length+LAZY.length},get zt(){return zt},get clock(){return clock},get ROLE(){return ROLE},setRole:i=>setRole(i),ROLES,FISH,fishM,rlPick:(i,d)=>rl_pick(i,d),rlA:v=>{rl_a=v;rl_av=0;rl_swp=null},get rlIn(){return rl_in},get cur(){return cur},goHome:()=>goHome(),get rlArms(){rl_reach();return{A:rl_arms,L:RL_AL,vc}},RL_IDLE,get rlS(){return{held,blend,guard,atk,swing}},setView:v=>setView(v),hurtBoss:d=>hurtBoss(d),scene,cam,rend,tea_:()=>tea,me,kids,person,settle,GRD,T,BOSS,SP,hz,pjs,mobs,VOX,VB,say,start,resume,castSp,equip,setTheme,startFight,won,pause,unpause,cast:castSp,mvw:(k,f)=>{B.q=[];mvWind(D.mv[k],B.hp/HPMAX,f)},get D(){return D},get stage(){return stage},get after(){return after},get hasKey(){return hasKey},hub:i=>hub(i),get hubD(){return hubD},get wep(){return eraser2},get SV(){return SV},get LV(){return LV},get dot(){return{brn,acd,pinT,pinY,gst}},get cine(){return cineT},setCine:v=>cineT=v,get paused(){return paused},get pois(){return pois},get lev(){return lev},get SV(){return SV},get hs(){return hs},get yaw(){return yaw},setYaw:v=>yaw=v,setHeld:()=>{held=cur;showFish()},setInv:v=>inv=v,pressGuard,pressDodge,go,MUS,sfx,audio,bgm,get ac(){return ac},get mbus(){return mbus},get sbus(){return sbus},get gst(){return gst},setGst:v=>gst=v,get guard(){return guard},pattern,wind:k=>{B.q=[];windup(k,B.hp/HPMAX,1)},jobs:()=>JOBS,runJobs:()=>{lodOK=!!MSIMP.supported;while(JOBS.length)JOBS.shift()()},setQ,get Q(){return{qi,PR,qoff}},tune,BMS,info:()=>({c:rend.info.render.calls,t:rend.info.render.triangles,tex:rend.info.memory.textures}),me,get tea(){return tea},cam,kill:0,get fly(){return fly},props,update,draw,P,TS,B,shots,kids,get dbg(){return{stunT,guardT,win,gl:gUntil-clock,wh,cueAgo:clock-cueAt,row,inv}},get s(){return{mode,score,strikes,held:held&&held.n,seated,hits,pets,parries,dodged,php:Math.round(php),boss:Math.round(B.hp),st:B.st,fight}},PCS,fx,SG,setView,get TP(){return TP},needFish,setHs:v=>hs=v,bust,setPet:v=>{petHeld=v;intent=v?'pet':null},setFish:i=>{cur=FISH[i];showFish()},setPhp:v=>php=v,get atk(){return atk},get seq(){return seq},pressAtk};
}
