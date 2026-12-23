// 用法：npm install（第一次）→ npm run build
// 平常改 src/index.html 和 src/game.js，這支會產生網站實際使用的 index.html 和 game.js。
import {build} from 'esbuild';
import {minify} from 'html-minifier-terser';
import {readFile,writeFile} from 'fs/promises';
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
await writeFile(at('index.html'),await minify(html,{collapseWhitespace:true,conservativeCollapse:true,removeComments:true,minifyCSS:true,minifyJS:true}));
console.log('game.js',code.length,'字元');
