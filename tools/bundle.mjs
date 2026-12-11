// 시험판용: css·js·자료·아이콘을 index.html 한 파일에 넣는다. 사용: node tools/bundle.mjs 출력경로
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let h = rd('index.html');
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'icons/icon-192.png')).toString('base64');
h = h.replace('<link rel="manifest" href="manifest.webmanifest">', '').replace(/icons\/icon-192\.png/g, icon);
h = h.replace('<link rel="stylesheet" href="style.css">', () => '<style>' + rd('style.css') + '</style>');
for (const f of ['updater.js', 'data.js', 'app.js']) h = h.replace(`<script src="${f}"></script>`, () => '<script>' + rd(f).replace(/<\/script/gi, '<\/script') + '</script>');
h = h.replace("'serviceWorker' in navigator", 'false /* 한 파일판은 sw 없음 */');
fs.writeFileSync(process.argv[2], h);
console.log('bundle', process.argv[2], h.length);
