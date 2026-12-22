// crop AI texture sheet cells -> raw tiles for the baker
import fs from 'fs'; import {sharp} from './common.mjs';
const G='../art/ground_src.png',T='../art/title_src.png';
const cut=async(n,src,x,y,w,h,s,mod)=>{ let p=sharp(src).removeAlpha().extract({left:x,top:y,width:w,height:h}).resize(Math.round(w*s),Math.round(h*s),{kernel:'cubic'}); if(mod)p=mod(p); const {data,info}=await p.sharpen({sigma:.6}).raw().toBuffer({resolveWithObject:true}); const hd=Buffer.alloc(8); hd.writeInt32LE(info.width,0); hd.writeInt32LE(info.height,4); fs.writeFileSync('/tmp/bk/'+n+'.raw',Buffer.concat([hd,data])); console.log(n,info.width,info.height); };
await cut('grass',G,8,8,412,346,.5); await cut('dirt',G,434,8,412,346,.5); await cut('flag',G,862,8,412,346,.46); await cut('cliff',G,8,368,412,346,.5); await cut('ivory',G,434,368,412,346,.46); await cut('sand',G,862,368,412,346,.5);
await cut('sky',T,0,0,640,420,.6); await cut('cloud',T,0,500,640,220,.72);
