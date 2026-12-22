import fs from 'fs'; import {sharp} from './common.mjs'; const D='../src/assets/';
const q=async(img,n,cols)=>{ const b=await img.png({palette:true,colours:cols,dither:.35,effort:10}).toBuffer(); await sharp(b).removeAlpha().webp({lossless:true,effort:6}).toFile(D+n+'.webp'); const m=await sharp(b).metadata(); console.log(n,m.width,m.height,(fs.statSync(D+n+'.webp').size/1024|0)+'KB'); await sharp(b).png().toFile('../art/prev/'+n+'.png'); };
await q(sharp('../art/title_src.png').removeAlpha().resize(640,360,{kernel:'lanczos3'}).sharpen({sigma:.7}),'title',160);
await q(sharp('../art/intro_src.png').removeAlpha().resize(640,360,{kernel:'lanczos3',fit:'cover'}).sharpen({sigma:.7}),'intro',160);
await q(sharp('../art/title_src.png').removeAlpha().extract({left:0,top:0,width:640,height:416}).resize(480,312,{kernel:'lanczos3'}).sharpen({sigma:.7}),'sky',72);
const cells=[[24,4],[36,4],[34,4],[8,4],[30,4],[40,4]]; const comps=[]; for(let i=0;i<6;i++){ const c=i%3,r=(i/3)|0; const x=c*427+(c?3:4)+cells[i][0],y=r*361+4; const buf=await sharp('../art/portraits_src.png').removeAlpha().extract({left:x,top:y,width:352,height:352}).resize(128,128,{kernel:'lanczos3'}).sharpen({sigma:.7}).png().toBuffer(); comps.push({input:buf,left:c*128,top:r*128}); }
await q(sharp(await sharp({create:{width:384,height:256,channels:3,background:'#000'}}).composite(comps).png().toBuffer()),'portraits',160);
