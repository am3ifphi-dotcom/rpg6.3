// ゲーム内で使う文字だけを DotGothic16 から抜き出して woff2 にする
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire('/tmp/tools/');
const subsetFont = require('subset-font');

const dir = 'src/game';
let text = '';
for (const f of fs.readdirSync(dir)) text += fs.readFileSync(path.join(dir, f), 'utf8');
text += fs.readFileSync('src/App.tsx', 'utf8');
for (let c = 0x20; c < 0x7f; c++) text += String.fromCharCode(c);
for (let c = 0x3040; c < 0x3100; c++) text += String.fromCharCode(c);
text += '　、。！？「」『』《》【】（）…─―・：×＋◀▶▲▼←→↑↓０１２３４５６７８９';
const chars = [...new Set(text)].join('');
const buf = await subsetFont(fs.readFileSync('scripts/DotGothic16.ttf'), chars, { targetFormat: 'woff2' });
fs.mkdirSync('src/assets', { recursive: true });
fs.writeFileSync('src/assets/dotgothic.woff2', buf);
console.log('glyphs:', chars.length, 'bytes:', buf.length);
