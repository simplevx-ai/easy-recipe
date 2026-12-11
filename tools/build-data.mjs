// 식품안전나라 조리식품 레시피(COOKRCP01) 원본 → 앱용 data.js 로 바꾼다.
// 사용: node tools/build-data.mjs   (data/raw_*.json 을 모두 읽음, 없으면 raw_sample.json)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'data');
let files = fs.readdirSync(dir).filter((f) => /^raw_\d+\.json$/.test(f));
const sample = files.length === 0;
if (sample) files = ['raw_sample.json'];

const rows = [];
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  rows.push(...((j.COOKRCP01 && j.COOKRCP01.row) || []));
}

const https = (u) => (u || '').trim().replace(/^http:\/\//, 'https://');
const num = (v) => { const n = parseFloat(String(v || '').replace(/,/g, '')); return isFinite(n) ? Math.round(n * 10) / 10 : null; };

function parseParts(txt, name) {
  const groups = [];
  let serving = '';
  let cur = { h: '', items: [] };
  const push = () => { if (cur.items.length || cur.h) groups.push(cur); };
  // 줄 맨 앞 '재료 검은콩(30g)', '육수 무(50g)'처럼 묶음 이름이 붙어 오는 경우를 떼어 냄
  const HEAD = /^(재료|주재료|부재료|기본재료|필수 ?재료|추가 ?재료|육수|양념|양념장|소스|드레싱|고명|반죽|밑간|소|장식|토핑|국물|튀김옷|절임물|곁들임|곁들임채소|초고추장)\s+(?=[^\s:：]*[(0-9])/;
  const lines = String(txt || '').replace(/\r/g, '')
    .replace(/(\S)\s*(\[[^\]]{1,12}\])/g, '$1\n$2') // 줄 가운데 [소스소개] 같은 표시는 새 줄로
    .split('\n').map((l) => l.trim()).filter(Boolean)
    .flatMap((l) => { const m = l.match(HEAD); return m ? [m[1], l.slice(m[0].length)] : [l]; });
  lines.forEach((raw, i) => {
    let l = raw.replace(/^[●•·▶■□○◎\-\*]+\s*/, '');
    const sv = l.match(/^\[([^\]]+)\]\s*/);
    if (sv) {
      const t = sv[1].trim();
      if (/인분|분량|^\d/.test(t)) serving = t; // [2인분]은 몇 인분
      else { push(); cur = { h: t.replace(/소개$/, ''), items: [] }; } // [소스소개]는 묶음 이름
      l = l.slice(sv[0].length);
    }
    if (!l) return;
    if (i === 0 && l.replace(/\s/g, '') === String(name).replace(/\s/g, '')) return; // 첫 줄이 요리 이름이면 뺌
    const colon = l.match(/^([^:：0-9,()]{1,14})\s*[:：]\s*(.*)$/);
    let rest = l;
    if (colon) { push(); cur = { h: colon[1].trim(), items: [] }; rest = colon[2]; }
    else if (!/[,0-9]/.test(l) && l.length <= 12 && i < lines.length - 1) { push(); cur = { h: l, items: [] }; return; }
    rest.split(/,(?![^()]*\))/).map((s) => s.trim()).filter(Boolean).forEach((s) => cur.items.push(s));
  });
  push();
  return { serving, groups: groups.filter((g) => g.items.length) };
}

function steps(r) {
  const out = [];
  for (let i = 1; i <= 20; i++) {
    const k = String(i).padStart(2, '0');
    let t = String(r['MANUAL' + k] || '').replace(/\s*\n\s*/g, ' ').trim();
    if (!t) continue;
    t = t.replace(/^\d+\s*[.)]\s*/, '').replace(/([.!?)\]])\s*[a-z]$/, '$1').replace(/\s[a-z]$/, '').trim();
    out.push({ t, img: https(r['MANUAL_IMG' + k]) });
  }
  return out;
}

const recipes = rows.map((r) => {
  const name = String(r.RCP_NM || '').trim();
  const p = parseParts(r.RCP_PARTS_DTLS, name);
  return {
    id: +r.RCP_SEQ || 0,
    n: name,
    c: (r.RCP_PAT2 || '기타').trim(),
    w: (r.RCP_WAY2 || '기타').trim(),
    img: https(r.ATT_FILE_NO_MAIN) || https(r.ATT_FILE_NO_MK),
    kcal: num(r.INFO_ENG), car: num(r.INFO_CAR), pro: num(r.INFO_PRO), fat: num(r.INFO_FAT), na: num(r.INFO_NA),
    tag: (r.HASH_TAG || '').trim(),
    tip: (r.RCP_NA_TIP || '').trim(),
    sv: p.serving,
    parts: p.groups,
    steps: steps(r),
  };
}).filter((r) => r.n && r.steps.length).sort((a, b) => a.n.localeCompare(b.n, 'ko'));

const meta = { count: recipes.length, sample, built: new Date().toISOString().slice(0, 10), source: '식품의약품안전처 식품안전나라 조리식품의 레시피 DB(COOKRCP01)' };
fs.writeFileSync(path.join(root, 'data.js'), '// 자동 생성 — tools/build-data.mjs\nwindow.RECIPE_META=' + JSON.stringify(meta) + ';\nwindow.RECIPES=' + JSON.stringify(recipes) + ';\n');
console.log('recipes', recipes.length, 'sample', sample, 'bytes', fs.statSync(path.join(root, 'data.js')).size);
