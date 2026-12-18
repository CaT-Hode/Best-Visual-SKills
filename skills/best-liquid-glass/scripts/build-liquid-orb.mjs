import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const assets=fileURLToPath(new URL('../assets/liquid-orb/',import.meta.url));
const preview=path.join(assets,'preview.html');
const args=process.argv.slice(2);
const check=args.length===1&&args[0]==='--check';
if(!check&&(![0,1,3].includes(args.length)||args.some(arg=>arg.startsWith('--')))){
  throw Error('Usage: node build-liquid-orb.mjs [output.html [video-a.webm video-b.webm]] | --check');
}

const output=check||!args.length?preview:path.resolve(args[0]);
let media;
if(!check&&args.length===3){
  media=args.slice(1).map(file=>{
    const bytes=fs.readFileSync(file);
    if(bytes.subarray(0,4).toString('hex')!=='1a45dfa3')throw Error(`Not a WebM/EBML file: ${file}`);
    return `data:video/webm;base64,${bytes.toString('base64')}`;
  });
}else{
  const packaged=fs.readFileSync(preview,'utf8');
  media=[...packaged.matchAll(/<video\b[^>]*\bsrc="(data:video\/webm;base64,[^"]+)"/g)].map(match=>match[1]);
  if(media.length!==2)throw Error('Packaged preview must contain two embedded WebMs, or provide two media paths.');
}

let html=fs.readFileSync(path.join(assets,'template.html'),'utf8');
for(let i=0;i<2;i++)html=html.replace(`__VIDEO_${i}__`,()=>media[i]);
// A replacement callback preserves literal $ characters in source and templates.
html=html.replace('__SCRIPT__',()=>fs.readFileSync(path.join(assets,'demo.js'),'utf8'));
if(/__VIDEO_[01]__|__SCRIPT__/.test(html))throw Error('Unresolved template asset');
if(check){
  if(html!==fs.readFileSync(preview,'utf8'))throw Error('Preview differs from demo.js/template.html; rebuild after reviewing the source change.');
  console.log('Liquid-orb preview matches its source, template and embedded media.');
}else{
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,html);
  console.log(`Built ${output} (${(Buffer.byteLength(html)/1024/1024).toFixed(2)} MiB)`);
}
