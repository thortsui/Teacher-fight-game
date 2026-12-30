// 用法：npm install（第一次）→ npm run build
// 平常改 src/index.html 和 src/game.js，這支會產生網站實際使用的 index.html 和 game.js。
import {build} from 'esbuild';
import {minify} from 'html-minifier-terser';
import {readFile,writeFile,readdir} from 'fs/promises';
import {createHash} from 'crypto';
import {fileURLToPath} from 'url';
import path from 'path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),at=(...p)=>path.join(root,...p);
// THREE／T／CN 只留下真的用到的類別，沒用到的不打包
const only=(src,names)=>[...new Set([...src.matchAll(new RegExp(`\\b(?:${names})\\.([A-Z]\\w*)`,'g'))].map(m=>m[1]))].sort();
const src=await readFile(at('src/game.js'),'utf8'),three=await import('three'),cannon=await import('cannon-es');
let js=src;
for(const[name,alias,pkg,mod]of[['THREE','T|THREE','three',three],['CN','CN','cannon-es',cannon]]){
  const line=`import * as ${name} from '${pkg}';`;
  if(!js.includes(line))throw Error('找不到 '+line);
  const u=only(src,alias).filter(k=>k in mod);
  js=js.replace(line,`import {${u.map(k=>`${k} as ${name}_${k}`)}} from '${pkg}';const ${name}={${u.map(k=>`${k}:${name}_${k}`)}};`);
}
// charset 一定要 utf8：遊戲會讀自己的函式原始碼來決定要載入哪些中文字
const out=await build({stdin:{contents:js,resolveDir:root,sourcefile:'game.js',loader:'js'},bundle:true,format:'iife',minify:true,charset:'utf8',target:'es2021',legalComments:'none',write:false});
const code='/*! three.js r160 (MIT) https://threejs.org ・ cannon-es (MIT) */\n'+out.outputFiles[0].text;
const hash=b=>createHash('sha256').update(b).digest('hex').slice(0,8),raw=await readFile(at('src/index.html'),'utf8');
// 字型只留遊戲裡出現過的字。字有增減才重做；原始字型從 Google Fonts 的倉庫下載，不放進專案
const chars=[...new Set(code+raw)].filter(c=>c>='\u00a0').sort().join('')+Array.from({length:95},(_,i)=>String.fromCharCode(32+i)).join('');
const had=await readFile(at('fonts/chars.txt'),'utf8').catch(()=>'');
if(had!==chars){const{default:subset}=await import('subset-font'),r=await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/huninn/Huninn-Regular.ttf');if(!r.ok)throw Error('字型下載失敗 '+r.status);
  await writeFile(at('fonts/huninn.woff2'),await subset(Buffer.from(await r.arrayBuffer()),chars,{targetFormat:'woff2'}));await writeFile(at('fonts/chars.txt'),chars);console.log('字型重做',chars.length,'字')}
const html=raw.replaceAll('__V__',hash(code)).replaceAll('__F__',hash(await readFile(at('fonts/huninn.woff2'))));
await writeFile(at('game.js'),code);
const page=await minify(html,{collapseWhitespace:true,conservativeCollapse:true,removeComments:true,minifyCSS:true,minifyJS:true});
// 離線下載版：要存進手機的檔案或資料夾，之後加新檔案寫在這裡就好（網址有帶 ?v= 的寫在 Q）
const PACK=['game.js','manifest.webmanifest','fonts/huninn.woff2','icons','audio','vendor'];
const Q={'game.js':hash(code),'fonts/huninn.woff2':hash(await readFile(at('fonts/huninn.woff2')))};
const walk=async p=>{const l=await readdir(at(p),{withFileTypes:true}).catch(()=>null);return l?(await Promise.all(l.map(e=>walk(p+'/'+e.name)))).flat():[p]};
const list=[];for(const p of(await Promise.all(PACK.map(walk))).flat().sort()){const b=await readFile(at(p)),x={u:p+(Q[p]?'?v='+Q[p]:''),s:b.length};
  if(/\.(js|json|css|svg|html)$/.test(p)&&b.includes(13))throw Error(p+' 是 CRLF 換行，上傳後內容會變，離線版會核對失敗');
  if(!p.endsWith('.webmanifest'))x.h=createHash('sha256').update(b).digest('hex').slice(0,16);list.push(x)} // manifest 部署時可能被改寫 id，不核對
const sw=await readFile(at('src/sw.js'),'utf8'),ver=hash(page+sw+JSON.stringify(list)+await readFile(at('manifest.webmanifest'),'utf8'));
await writeFile(at('index.html'),page.replaceAll('__VER__',ver));
await writeFile(at('sw.js'),sw.replaceAll('__VER__',ver).replace('__LIST__',()=>JSON.stringify([{u:'./',s:page.length,m:ver},...list])));
console.log('離線版',ver,list.length+1,'個檔案',(list.reduce((a,f)=>a+f.s,page.length)/1048576).toFixed(1),'MB');
console.log('game.js',code.length,'字元');
