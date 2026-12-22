import {loadRGB,key,components} from './common.mjs';
for (const f of process.argv.slice(2)) { const k=key(await loadRGB(f)); const c=components(k,4,300); console.log(f,k.w+'x'+k.h); for(const b of c) console.log('  ',b.slice(0,4).join(','),' size',(b[2]-b[0])+'x'+(b[3]-b[1]),'area',b[4]); }
