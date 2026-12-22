import fs from 'fs'; import {sharp} from './common.mjs';
const O='/tmp/bk/out/',D='../src/assets/'; let tot=0;
const ppm=f=>{ const b=fs.readFileSync(f); let i=3; const num=()=>{let s='';while(b[i]<48)i++;while(b[i]>=48)s+=String.fromCharCode(b[i++]);return +s;}; const w=num(),h=num();num();i++; return {w,h,d:b.subarray(i)}; };
for(const a of process.argv.slice(2)){ for(const k of ['alb','nrm','aux','col']){ const m=ppm(O+a+'_'+k+'.ppm'); await sharp(m.d,{raw:{width:m.w,height:m.h,channels:3}}).webp({lossless:true,effort:6}).toFile(D+a+'_'+k+'.webp'); const s=fs.statSync(D+a+'_'+k+'.webp').size; tot+=s; console.log(a,k,m.w,m.h,(s/1024|0)+'KB'); } }
for(const q of ['cloud']){ const m=ppm(O+'q_'+q+'.ppm'); await sharp(m.d,{raw:{width:m.w,height:m.h,channels:3}}).png({palette:true,colours:q=='sky'?64:48,dither:0}).toBuffer().then(b=>sharp(b).removeAlpha().webp({lossless:true,effort:6}).toFile(D+q+'.webp')); console.log(q,m.w,fs.statSync(D+q+'.webp').size/1024|0); }
console.log('total',tot/1024|0,'KB');
