import { createRequire } from 'module';
const require = createRequire('/tmp/hb/');
export const sharp = require('sharp');
export async function loadRGB(p){ const {data,info}=await sharp(p).removeAlpha().raw().toBuffer({resolveWithObject:true}); return {w:info.width,h:info.height,d:data}; }
// chroma key -> float RGBA (despilled)
export function key(img){ const n=img.w*img.h; const o=new Float32Array(n*4); const d=img.d;
  for(let i=0;i<n;i++){ let r=d[i*3],g=d[i*3+1],b=d[i*3+2]; const ex=g-Math.max(r,b); let a=1-Math.min(1,Math.max(0,(ex-14)/190)); if(ex>150) a=0;
    if(a<1&&a>0.02){ r=(r-(1-a)*14)/a; g=(g-(1-a)*238)/a; b=(b-(1-a)*14)/a; } if(g>Math.max(r,b)*1.02+3) g=Math.max(r,b)*1.0; // despill
    o[i*4]=Math.max(0,Math.min(255,r));o[i*4+1]=Math.max(0,Math.min(255,g));o[i*4+2]=Math.max(0,Math.min(255,b));o[i*4+3]=a; }
  return {w:img.w,h:img.h,d:o}; }
export function components(k,gap=3,minArea=60){ const {w,h,d}=k; const g=Math.max(1,gap); const gw=Math.ceil(w/g),gh=Math.ceil(h/g); const m=new Uint8Array(gw*gh);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) if(d[(y*w+x)*4+3]>0.5) m[((y/g)|0)*gw+((x/g)|0)]=1;
  const lab=new Int32Array(gw*gh); const res=[]; let id=0; for(let i=0;i<gw*gh;i++){ if(!m[i]||lab[i])continue; id++; const st=[i]; lab[i]=id; let x0=1e9,y0=1e9,x1=-1,y1=-1,ar=0; while(st.length){ const c=st.pop(); const cx=c%gw,cy=(c/gw)|0; ar++; x0=Math.min(x0,cx);x1=Math.max(x1,cx);y0=Math.min(y0,cy);y1=Math.max(y1,cy); for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){ const nx=cx+dx,ny=cy+dy; if(nx<0||ny<0||nx>=gw||ny>=gh)continue; const j=ny*gw+nx; if(m[j]&&!lab[j]){lab[j]=id;st.push(j);} } } if(ar*g*g>=minArea) res.push([x0*g,y0*g,Math.min(w,(x1+1)*g),Math.min(h,(y1+1)*g),ar*g*g]); }
  return res; }
