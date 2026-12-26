// 쉬운 레시피 — 음식 이름(또는 냉장고 재료)만 적으면 재료·만드는 법·따라 하기. 자료: 식품안전나라 레시피 DB
const APP_VERSION = '1.0.4';
const KEY = 'easy-recipe-state';
const R = window.RECIPES || [];
const META = window.RECIPE_META || { count: R.length };
const byId = new Map(R.map((r) => [r.id, r]));
const $ = (s, el = document) => el.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let S = (() => { try { return Object.assign({ fav: [], shop: [], recent: [] }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { fav: [], shop: [], recent: [] }; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 못 하는 브라우저(일부 앱 안 브라우저)에서도 화면은 계속 동작 */ } };
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }

// ── 찾기 ──
const squash = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
const bigrams = (s) => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); if (s.length === 1) out.add(s); return out; };
const partsText = (r) => r.parts.map((g) => g.items.join(' ')).join(' ');

function searchName(q) {
  const qq = squash(q); if (!qq) return [];
  const qb = bigrams(qq);
  return R.map((r) => {
    const n = squash(r.n); let s = 0;
    if (n === qq) s = 100; else if (n.includes(qq)) s = 80; else if (qq.includes(n)) s = 60; else if (squash(r.tag).includes(qq)) s = 50;
    else { const nb = bigrams(n); let hit = 0; qb.forEach((b) => { if (nb.has(b)) hit++; }); s = qb.size ? Math.round((hit / qb.size) * 45) : 0; }
    return { r, s };
  }).filter((x) => x.s >= 30).sort((a, b) => b.s - a.s || a.r.n.length - b.r.n.length).map((x) => x.r);
}
function similar(q) {
  const qb = bigrams(squash(q));
  return R.map((r) => { const nb = bigrams(squash(r.n + r.tag)); let hit = 0; qb.forEach((b) => { if (nb.has(b)) hit++; }); return { r, hit }; })
    .filter((x) => x.hit > 0).sort((a, b) => b.hit - a.hit).slice(0, 6).map((x) => x.r);
}
function searchParts(q) {
  const words = q.split(/[,\s]+/).map((w) => w.trim()).filter((w) => w.length >= 1);
  if (!words.length) return [];
  return R.map((r) => { const t = partsText(r); const hit = words.filter((w) => t.includes(w)); return { r, n: hit.length }; })
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.r.n.localeCompare(b.r.n, 'ko')).map((x) => x.r);
}

let mode = 'name', query = '', cat = '전체';
const CATS = ['전체', ...[...new Set(R.map((r) => r.c))].sort((a, b) => a.localeCompare(b, 'ko'))];
const extLinks = (q) => `<div class="ext"><a class="btn" target="_blank" rel="noopener" href="https://www.10000recipe.com/recipe/list.html?q=${encodeURIComponent(q)}">🍳 만개의레시피에서 찾기</a><a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q + ' 만드는 법')}">▶️ 유튜브 영상으로 보기</a></div>`;

function card(r) {
  return `<button class="rcard" data-id="${r.id}">${r.img ? `<img loading="lazy" src="${esc(r.img)}" alt="">` : '<div class="noimg">🍲</div>'}
    <div class="rinfo"><div class="rname">${esc(r.n)}</div><div class="rmeta"><span class="chip">${esc(r.c)}</span> ${esc(r.w)}${r.kcal ? ` · ${r.kcal}kcal` : ''}</div><div class="rsteps">만드는 순서 ${r.steps.length}단계</div></div></button>`;
}

function renderFind() {
  const v = $('#view');
  let list = [], head = '';
  const q = query.trim();
  if (q) list = mode === 'name' ? searchName(q) : searchParts(q);
  else list = R;
  // 다른 분류를 고른 채로 찾으면 있는 레시피도 '없어요'로 나오던 문제 → 그 분류에 없으면 전체에서 보여 주기
  if (cat !== '전체') { const inCat = list.filter((r) => r.c === cat); if (q && !inCat.length && list.length) cat = '전체'; else list = inCat; }
  const examples = shuffle(R).slice(0, 6).map((r) => `<button class="chip big" data-ex="${esc(r.n)}">${esc(r.n)}</button>`).join('');
  if (q && !list.length) {
    const sim = mode === 'name' ? similar(q) : [];
    head = `<div class="card empty"><div class="big-emoji">🤔</div><b>‘${esc(q)}’ 레시피가 아직 없어요.</b>
      <div class="muted">아래 버튼으로 다른 곳에서 찾아볼 수 있어요.</div>${extLinks(q)}
      ${sim.length ? `<div class="sub-h">이름이 비슷한 요리</div><div class="list">${sim.map(card).join('')}</div>` : ''}</div>`;
  } else if (q) head = `<div class="count">‘${esc(q)}’ ${mode === 'name' ? '' : '재료가 들어간 '}요리 <b>${list.length}</b>개</div>`;
  else head = `<div class="count">전체 요리 <b>${list.length}</b>개</div>`;
  const shown = list.slice(0, 60);
  v.innerHTML = `
    <div class="card hero">
      <div class="seg"><button class="${mode === 'name' ? 'on' : ''}" data-mode="name">🍲 음식 이름으로</button><button class="${mode === 'parts' ? 'on' : ''}" data-mode="parts">🥬 냉장고 재료로</button></div>
      <form id="f" class="sbox"><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="${mode === 'name' ? '어떤 음식을 만들까요? (예: 계란찜)' : '있는 재료를 적어 주세요 (예: 두부, 양파)'}" value="${esc(query)}"><button class="btn primary">찾기</button></form>
      ${!q ? `<div class="sub-h">이런 요리는 어때요?</div><div class="chips">${examples}</div>` : ''}
      <div class="cats">${CATS.map((c) => `<button class="${c === cat ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    </div>
    ${META.sample ? `<div class="card warn">🧪 시험판이라 레시피가 ${R.length}개만 들어 있어요. 인증키를 넣으면 약 1,100개로 늘어납니다.</div>` : ''}
    ${head}
    <div class="list">${list.length ? shown.map(card).join('') : ''}</div>
    ${list.length > shown.length ? `<div class="muted center">위 ${shown.length}개만 보여요. 더 좁혀서 찾아 주세요.</div>` : ''}
    ${q && list.length ? `<div class="card"><div class="sub-h">원하는 요리가 없나요?</div>${extLinks(q)}</div>` : ''}
    <div class="src">자료: ${esc(META.source || '식품안전나라')}</div>`;
  $('#f').onsubmit = (e) => { e.preventDefault(); query = $('#q').value; renderFind(); };
  v.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; query = ''; renderFind(); $('#q').focus(); }));
  v.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { cat = b.dataset.cat; renderFind(); }));
  v.querySelectorAll('[data-ex]').forEach((b) => (b.onclick = () => { mode = 'name'; cat = '전체'; query = b.dataset.ex; renderFind(); }));
  bindCards(v);
}
function bindCards(el) { el.querySelectorAll('.rcard').forEach((b) => (b.onclick = () => { location.hash = '#r/' + b.dataset.id; })); }

// ── 레시피 보기 ──
function renderRecipe(id) {
  const r = byId.get(id);
  if (!r) { location.hash = ''; return; }
  S.recent = [id, ...S.recent.filter((x) => x !== id)].slice(0, 20); save();
  const fav = S.fav.includes(id);
  const nut = [['열량', r.kcal, 'kcal'], ['탄수화물', r.car, 'g'], ['단백질', r.pro, 'g'], ['지방', r.fat, 'g'], ['나트륨', r.na, 'mg']].filter((x) => x[1] != null);
  const d = $('#detail');
  d.innerHTML = `
    <div class="dtop"><button class="back" data-back>← 뒤로</button><span>${esc(r.c)}</span></div>
    ${r.img ? `<img class="hero-img" src="${esc(r.img)}" alt="">` : ''}
    <div class="dbody">
      <h1>${esc(r.n)}</h1>
      <div class="rmeta"><span class="chip">${esc(r.c)}</span> <span class="chip">${esc(r.w)}</span>${r.sv ? ` <span class="chip">${esc(r.sv)}</span>` : ''}${r.tag ? ` <span class="muted">#${esc(r.tag)}</span>` : ''}</div>
      <div class="actions"><button class="btn primary big" data-cook>▶ 따라 하기</button><button class="btn" data-fav>${fav ? '⭐ 저장됨' : '☆ 저장'}</button><button class="btn" data-share>📤 보내기</button></div>
      ${nut.length ? `<div class="nut">${nut.map(([k, v, u]) => `<div><b>${v}</b><span>${k} ${u}</span></div>`).join('')}</div>` : ''}
      <h2>🧺 재료</h2>
      ${r.parts.length ? '' : '<div class="muted">이 요리는 재료 목록이 자료에 없어요. 만드는 순서를 보고 준비해 주세요.</div>'}
      ${r.parts.map((g) => `${g.h && !(r.parts.length === 1 && g.h === '재료') ? `<div class="gh">${esc(g.h)}</div>` : ''}<ul class="ing">${g.items.map((it) => `<li><label><input type="checkbox"> <span>${esc(it)}</span></label></li>`).join('')}</ul>`).join('')}
      <button class="btn block" data-shop>🛒 재료를 장보기 목록에 담기</button>
      <h2>👩‍🍳 만드는 법</h2>
      <ol class="steps">${r.steps.map((s, i) => `<li><div class="sn">${i + 1}</div><div class="st"><p>${esc(s.t)}</p>${s.img ? `<img loading="lazy" src="${esc(s.img)}" alt="${i + 1}단계 사진">` : ''}</div></li>`).join('')}</ol>
      ${r.tip ? `<div class="tip"><b>💡 맛있고 건강하게</b><p>${esc(r.tip)}</p></div>` : ''}
      <div class="sub-h">다른 방법도 보고 싶다면</div>${extLinks(r.n)}
      <div class="src">자료: 식품안전나라 레시피 DB · 사진 © 식품의약품안전처</div>
    </div>`;
  d.hidden = false; d.scrollTop = 0; document.body.classList.add('noscroll');
  d.querySelector('[data-back]').onclick = () => history.back();
  d.querySelector('[data-cook]').onclick = () => cook(r, 0);
  d.querySelector('[data-fav]').onclick = (e) => { const on = S.fav.includes(id); S.fav = on ? S.fav.filter((x) => x !== id) : [id, ...S.fav]; save(); e.target.textContent = on ? '☆ 저장' : '⭐ 저장됨'; toast(on ? '저장을 뺐어요' : '즐겨찾기에 저장했어요'); };
  d.querySelector('[data-shop]').onclick = () => {
    let n = 0; r.parts.forEach((g) => g.items.forEach((it) => { if (!S.shop.some((x) => x.t === it)) { S.shop.push({ t: it, from: r.n, done: false }); n++; } }));
    save(); toast(n ? `장보기 목록에 ${n}개 담았어요` : '이미 다 담겨 있어요');
  };
  d.querySelector('[data-share]').onclick = () => share(r);
}
function recipeText(r) {
  return `[${r.n}]\n\n재료\n` + r.parts.map((g) => (g.h ? `- ${g.h}: ` : '- ') + g.items.join(', ')).join('\n') + `\n\n만드는 법\n` + r.steps.map((s, i) => `${i + 1}. ${s.t}`).join('\n') + `\n\n(쉬운 레시피 · 자료 식품안전나라)`;
}
async function share(r) {
  const text = recipeText(r);
  try { if (navigator.share) { await navigator.share({ title: r.n, text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('레시피를 복사했어요. 카톡에 붙여 넣으세요'); } catch (e) { toast('복사하지 못했어요'); }
}

// ── 따라 하기(요리 모드) ──
let wake = null, timer = null;
async function keepAwake(on) { try { if (on && 'wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { await wake.release(); wake = null; } } catch (e) { } }
function beep() {
  try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35, 0.7].forEach((t) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.value = 0.25; o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.22); }); } catch (e) { }
  if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
}
function cook(r, i) {
  const c = $('#cook');
  const s = r.steps[i];
  const m = s.t.match(/(\d+)\s*(?:~\s*\d+\s*)?분/);
  const sec = s.t.match(/(\d+)\s*초/);
  const tsec = m ? +m[1] * 60 : sec ? +sec[1] : 0;
  clearInterval(timer); timer = null;
  c.innerHTML = `
    <div class="ctop"><button data-x>✕ 닫기</button><b>${esc(r.n)}</b><span>${i + 1} / ${r.steps.length}</span></div>
    <div class="cbar"><div style="width:${((i + 1) / r.steps.length) * 100}%"></div></div>
    <div class="cbody">
      ${s.img ? `<img src="${esc(s.img)}" alt="">` : ''}
      <div class="cstep">${i + 1}</div>
      <p class="ctext">${esc(s.t)}</p>
      ${tsec ? `<button class="btn orange big block" data-timer>⏱ ${m ? m[1] + '분' : sec[1] + '초'} 타이머 시작</button><div class="tleft" id="tleft"></div>` : ''}
    </div>
    <div class="cnav"><button class="btn big" data-prev ${i === 0 ? 'disabled' : ''}>◀ 이전</button>
      ${i < r.steps.length - 1 ? `<button class="btn primary big" data-next>다음 ▶</button>` : `<button class="btn orange big" data-end>🎉 다 만들었어요</button>`}</div>`;
  c.hidden = false; keepAwake(true);
  const close = () => { clearInterval(timer); c.hidden = true; keepAwake(false); };
  c.querySelector('[data-x]').onclick = close;
  const p = c.querySelector('[data-prev]'); if (p) p.onclick = () => cook(r, i - 1);
  const n = c.querySelector('[data-next]'); if (n) n.onclick = () => cook(r, i + 1);
  const e = c.querySelector('[data-end]'); if (e) e.onclick = () => { close(); toast('맛있게 드세요! 🍽'); };
  const t = c.querySelector('[data-timer]');
  if (t) t.onclick = () => {
    let left = tsec; const out = $('#tleft');
    const show = () => { out.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };
    clearInterval(timer); show(); t.textContent = '⏱ 다시 시작';
    timer = setInterval(() => { left--; show(); if (left <= 0) { clearInterval(timer); out.textContent = '⏰ 시간 됐어요!'; beep(); } }, 1000);
  };
}

// ── 장보기 ──
function renderShop() {
  const v = $('#view');
  const left = S.shop.filter((x) => !x.done).length;
  v.innerHTML = `<div class="card"><h2>🛒 장보기 목록</h2>
    ${S.shop.length ? `<div class="muted">살 것 ${left}개 · 산 것은 눌러서 지우세요</div>
      <ul class="shop">${S.shop.map((x, i) => `<li class="${x.done ? 'done' : ''}" data-i="${i}"><span class="ck">${x.done ? '✔' : ''}</span><span class="grow">${esc(x.t)}<small>${esc(x.from || '')}</small></span></li>`).join('')}</ul>
      <div class="row"><button class="btn" data-copy>📋 목록 복사</button><button class="btn" data-cleardone>산 것 지우기</button><button class="btn danger" data-clear>모두 지우기</button></div>`
      : '<div class="muted">비어 있어요. 레시피에서 “재료를 장보기 목록에 담기”를 누르세요.</div>'}
    <form id="addf" class="sbox" style="margin-top:12px"><input id="addi" placeholder="직접 넣기 (예: 우유)"><button class="btn">넣기</button></form></div>`;
  v.querySelectorAll('.shop li').forEach((li) => (li.onclick = () => { const x = S.shop[+li.dataset.i]; x.done = !x.done; save(); renderShop(); }));
  const q = (s) => v.querySelector(s);
  if (q('[data-copy]')) q('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(S.shop.filter((x) => !x.done).map((x) => '- ' + x.t).join('\n')); toast('복사했어요'); } catch (e) { toast('복사하지 못했어요'); } };
  if (q('[data-cleardone]')) q('[data-cleardone]').onclick = () => { S.shop = S.shop.filter((x) => !x.done); save(); renderShop(); };
  if (q('[data-clear]')) q('[data-clear]').onclick = () => { if (confirm('장보기 목록을 모두 지울까요?')) { S.shop = []; save(); renderShop(); } };
  q('#addf').onsubmit = (e) => { e.preventDefault(); const t = q('#addi').value.trim(); if (t) { S.shop.push({ t, from: '직접', done: false }); save(); renderShop(); } };
}

// ── 저장한 요리 ──
function renderFav() {
  const v = $('#view');
  const fav = S.fav.map((id) => byId.get(id)).filter(Boolean);
  const rec = S.recent.map((id) => byId.get(id)).filter(Boolean).slice(0, 10);
  v.innerHTML = `<div class="card"><h2>⭐ 저장한 요리</h2>${fav.length ? '' : '<div class="muted">레시피에서 ☆ 저장을 누르면 여기에 모여요.</div>'}</div>
    <div class="list">${fav.map(card).join('')}</div>
    ${rec.length ? `<div class="card"><h2>🕘 최근에 본 요리</h2></div><div class="list">${rec.map(card).join('')}</div>` : ''}`;
  bindCards(v);
}

// ── 정보 ──
function renderInfo() {
  $('#view').innerHTML = `<div class="card"><h2>쉬운 레시피</h2>
    <p>음식 이름만 적으면 재료와 만드는 법을 알려 주고, <b>따라 하기</b>로 한 단계씩 큰 글씨와 타이머로 도와줍니다.</p>
    <div class="kv"><span>레시피 수</span><b>${R.length}개</b></div>
    <div class="kv"><span>자료 만든 날</span><b>${esc(META.built || '-')}</b></div>
    <div class="kv"><span>자료 출처</span><b>식품안전나라</b></div>
    <p class="muted small">레시피와 사진: 식품의약품안전처 식품안전나라 ‘조리식품의 레시피 DB’. 없는 요리는 만개의레시피·유튜브 검색으로 연결합니다. 장보기·즐겨찾기는 이 폰에만 저장됩니다.</p></div>
    <div class="card"><h2>앱 정보</h2><div class="muted">쉬운 레시피 v${APP_VERSION}<br>폰 홈 화면에 추가: 크롬 ⋮ → '홈 화면에 추가'</div>${window.updButton ? updButton(APP_VERSION) : ''}</div>`;
}

// ── 화면 전환 ──
let tab = 'find';
function render() {
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  ({ find: renderFind, shop: renderShop, fav: renderFav, info: renderInfo })[tab]();
}
function route() {
  const m = location.hash.match(/^#r\/(\d+)/);
  if (m) renderRecipe(+m[1]);
  else { $('#detail').hidden = true; document.body.classList.remove('noscroll'); if (!$('#cook').hidden) { $('#cook').hidden = true; keepAwake(false); } }
}
document.querySelectorAll('.tabbar button').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; if (location.hash) history.replaceState(null, '', location.pathname); route(); render(); window.scrollTo(0, 0); }));
window.addEventListener('hashchange', route);
// 사진 서버가 느리거나 끊겨 사진이 안 오면 깨진 그림 대신: 목록은 🍲, 나머지는 사진 칸을 뺌
document.addEventListener('error', (e) => {
  const im = e.target; if (im.tagName !== 'IMG' || !im.closest('#view, #detail, #cook')) return;
  if (im.closest('.rcard')) { const d = document.createElement('div'); d.className = 'noimg'; d.textContent = '🍲'; im.replaceWith(d); } else im.remove();
}, true);
render(); route();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
