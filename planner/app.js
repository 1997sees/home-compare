(function () {
'use strict';

/* ---------- helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normRot = r => { r = Math.round((Number(r) || 0) * 10) / 10; r = r % 360; if (r < 0) r += 360; return r; };
const uid = (() => { let n = 0; return () => 'i' + (++n) + Math.random().toString(36).slice(2, 6); })();
/* 도면 위 짧은 이름 (정식 이름은 라이브러리·편집창에 그대로 유지) */
const SHORT_NAMES = { '볼륨 세라믹식탁 2000': '식탁', '세라믹식탁 2000': '식탁', '볼륨 등받이 벤치': '등받이 벤치', '볼륨 등받이 벤치 150': '등받이 벤치 150' };
const dispName = n => SHORT_NAMES[n] || n;

/* ---------- calibrated floor plan (화성 한길타워 C-2 타입 · 1109호) ----------
   scan 3507×2480 → crop [622,221,2902,2184] = 2280×1963 px
   9,000mm 가로: 1211 px (x 1172→2383) · 8,400mm 세로: 1131.5 px (y 642.5→1774)
   → 1 cm = 1.34629 px  →  world 1 px = 1 cm, world = 1693.54 × 1458.08 cm            */
const WORLD = { w: 1693.54, h: 1458.08 };
const FIT_UNIT = { x0: 330, y0: 220, x1: 1342, y1: 1190 };
const ZMIN = 0.12, ZMAX = 2.4;
const LS_KEY = 'hangil1109-planner-v1';

const PALETTE = [
  ['블러쉬', '#F7CDC6'], ['코랄', '#F2A79F'], ['피치', '#FAD7B4'], ['버터', '#F6E6AE'],
  ['세이지', '#C9DFC4'], ['민트', '#B9DDD4'], ['스카이', '#C4DAF0'], ['라벤더', '#D6CFEF'],
  ['모브', '#E7C6DB'], ['우드', '#DFC7A8'], ['그레이', '#DAD3CE'], ['아이보리', '#F3E7DC']
];
const PAL_RGB = PALETTE.map(p => [1, 3, 5].map(i => parseInt(p[1].slice(i, i + 2), 16)));

const CATS = [['all', '전체'], ['home', '🏠 우리 집'], ['bed', '침실'], ['living', '거실'], ['kitchen', '주방'], ['etc', '서재·기타'], ['custom', '＋ 직접 추가']];
const PRESETS = [
  /* 우리 집 가구 — 실제 사용할 식탁 세트 (최상단 추천) */
  { cat: 'home', name: '볼륨 세라믹식탁 2000', w: 200, h: 85, c: 11, e: '🍽️' },
  { cat: 'home', name: '볼륨 등받이 벤치', w: 170, h: 45, c: 2, e: '🪑' },
  { cat: 'home', name: '볼륨 등받이 벤치 150', w: 150, h: 45, c: 2, e: '🪑' },
  { cat: 'home', name: '월넛체어', w: 46, h: 48, c: 9, e: '🪑' },
  { cat: 'home', name: '소파', w: 270, h: 100, c: 10, e: '🛋️' },
  { cat: 'home', name: '소파 (1모듈)', w: 90, h: 100, c: 10, e: '🛋️' },
  { cat: 'bed', name: '퀸 침대', w: 150, h: 200, c: 0, e: '🛏️' },
  { cat: 'bed', name: '킹 침대', w: 160, h: 200, c: 1, e: '🛏️' },
  { cat: 'bed', name: '슈퍼싱글', w: 110, h: 200, c: 2, e: '🛏️' },
  { cat: 'bed', name: '협탁', w: 45, h: 40, c: 9, e: '🕯️' },
  { cat: 'bed', name: '5단 서랍장', w: 80, h: 45, c: 2, e: '🗄️' },
  { cat: 'bed', name: '행거/옷장', w: 120, h: 60, c: 8, e: '👗' },
  { cat: 'living', name: '3인 소파', w: 200, h: 90, c: 4, e: '🛋️' },
  { cat: 'living', name: '4인 소파', w: 250, h: 95, c: 5, e: '🛋️' },
  { cat: 'living', name: '거실 테이블', w: 120, h: 60, c: 9, e: '🪑' },
  { cat: 'living', name: 'TV 거실장', w: 180, h: 40, c: 10, e: '📺' },
  { cat: 'living', name: '책장', w: 80, h: 30, c: 3, e: '📚' },
  { cat: 'kitchen', name: '4인 식탁', w: 140, h: 80, c: 3, e: '🍽️' },
  { cat: 'kitchen', name: '6인 식탁', w: 180, h: 85, c: 2, e: '🍽️' },
  { cat: 'kitchen', name: '냉장고', w: 90, h: 70, c: 6, e: '🧊' },
  { cat: 'kitchen', name: '김치냉장고', w: 70, h: 70, c: 7, e: '🥬' },
  { cat: 'etc', name: '책상', w: 120, h: 60, c: 7, e: '🖥️' },
  { cat: 'etc', name: '책상', w: 140, h: 70, c: 6, e: '🖥️' },
  { cat: 'etc', name: '피아노', lib: '피아노/디지털피아노', w: 135, h: 40, c: 8, e: '🎹' },
  { cat: 'etc', name: '세탁기/건조기', w: 65, h: 70, c: 5, e: '🧺' },
  { cat: 'etc', name: '에어컨/공기청정기', lib: '에어컨/공기청정기', w: 40, h: 40, c: 11, e: '💨' }
];

/* room label centres in world cm (measured from the scan) */
const ROOMS = [
  { t: '침실3', x: 1164.7, y: 453.1 }, { t: '침실2', x: 545.2, y: 832.7 }, { t: '침실1', x: 1175.1, y: 864.6 },
  { t: '거실', x: 867.9, y: 969.3 }, { t: '주방', x: 863.5, y: 523.3 },
  { t: '욕실', x: 525.5, y: 599.4, mw: 64, mh: 42 }, { t: '욕실', x: 1231.5, y: 633.6, mw: 72, mh: 42 },
  { t: '팬트리', x: 1070.5, y: 649.0, mw: 80, mh: 40 }, { t: '현관', x: 624.3, y: 384.4, mw: 70, mh: 46 },
  { t: '발코니', x: 553.0, y: 1090.0, mw: 64, mh: 34 }
];

/* ---------- state ---------- */
let state = { active: 'A', slots: { A: blankSlot('A'), B: blankSlot('B'), C: blankSlot('C') } };
let settings = { snap: 1, labels: true };
let history = [];
let selectedId = null;
let activeTab = 'lib';
let curCat = 'all';
let cColor = 2;
let view = { zoom: 0.4, tx: 0, ty: 0 };
let measureOn = false;
let measure = null;
let gesture = null;
const pointers = new Map();
let editPreSnap = null;
let modalCb = null;
let toastTimer = 0;
let saveTimer = 0;
let exporting = false;
const el = {};

function blankSlot(k) { return { name: '배치안 ' + k, items: [] }; }
function items() { return state.slots[state.active].items; }
function findItem(id) {
  for (const k of ['A', 'B', 'C']) {
    const it = state.slots[k].items.find(x => x.id === id);
    if (it) return it;
  }
  return null;
}
function cur() { return selectedId ? findItem(selectedId) : null; }
function itemEl(id) { return el.items.querySelector('.item[data-id="' + id + '"]'); }

/* ---------- cache DOM ---------- */
function cacheEls() {
  ['stageWrap', 'stage', 'world', 'planSvg', 'roomLabels', 'msvg', 'mLineBg', 'mLine', 'mC1', 'mC2', 'mLabel', 'items',
    'topTools', 'btnMeasure', 'btnSnap', 'btnLabels', 'btnZoomIn', 'btnZoomOut', 'btnFit', 'btnUndo', 'mHint', 'toast',
    'sheet', 'sheetGrip', 'sheetBrowse', 'tabs', 'panelLib', 'panelSlots', 'panelGuide',
    'catChips', 'libList', 'customCard', 'cName', 'cW', 'cH', 'cColors', 'btnAddCustom',
    'slotTabs', 'slotName', 'btnShare', 'shareBox', 'shareUrl', 'btnCopyLink', 'btnPng', 'btnCopy', 'btnReset', 'copyTargets',
    'sheetEdit', 'btnBack', 'btnDeselect', 'fName', 'fColors', 'fW', 'fH', 'fR', 'btnRot90', 'btnRotM15', 'btnRotP15', 'btnDup', 'btnLock', 'btnDel',
    'modal', 'mTitle', 'mMsg', 'mCancel', 'mOk'
  ].forEach(id => { el[id] = document.getElementById(id); });
  el.roomLabelEls = [];
}

/* ---------- static UI ---------- */
function buildRoomLabels() {
  el.roomLabels.innerHTML = ROOMS.map(r => {
    const mm = (r.mw ? 'min-width:' + r.mw + 'px;min-height:' + r.mh + 'px;' : '');
    return `<span class="rlabel" style="left:${r.x}px;top:${r.y}px;${mm}">${esc(r.t)}</span>`;
  }).join('');
  el.roomLabelEls = $$('.rlabel', el.roomLabels);
}
function buildSwatches(container, onPick) {
  container.innerHTML = PALETTE.map((p, i) => `<button type="button" class="sw" data-i="${i}" title="${esc(p[0])}" aria-label="${esc(p[0])}" style="background:${p[1]}"></button>`).join('');
  container.addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; onPick(Number(b.dataset.i)); });
}
function buildCatChips() {
  el.catChips.innerHTML = CATS.map(([k, l]) => `<button type="button" class="chip${k === curCat ? ' on' : ''}" data-cat="${k}">${l}</button>`).join('');
  el.catChips.addEventListener('click', e => {
    const b = e.target.closest('.chip[data-cat]'); if (!b) return;
    curCat = b.dataset.cat; applyCat();
  });
}
function libCardHtml(i) {
  const p = PRESETS[i];
  return `<button type="button" class="libItem" data-idx="${i}" title="${esc((p.lib || p.name))} ${p.w}×${p.h} 추가"><span class="emo">${p.e}</span><span class="tx"><span class="nm">${esc(p.lib || p.name)}</span><span class="sz">${p.w}×${p.h} cm</span></span><i class="dot" style="background:${PALETTE[p.c][1]}"></i></button>`;
}
function buildLibrary() {
  const groups = [['bed', '침실'], ['living', '거실'], ['kitchen', '주방'], ['etc', '서재·기타']];
  const homeRows = PRESETS.map((p, i) => ({ p, i })).filter(o => o.p.cat === 'home').map(o => libCardHtml(o.i)).join('');
  const homeSec = `<div class="libSec homeSec" data-sec="home"><h3>🏠 우리 집 가구 <span class="recTag">추천</span></h3>` +
    `<p class="libNote">실제로 쓸 식탁·벤치·월넛체어와 라운지 스윙 구스 4인 소파예요. 식탁 깊이는 <b>85~90cm 추정</b>이니 추가 후 ‘세로’를 고쳐 주세요. 소파는 3모듈(약 270×100cm)이라 <b>1모듈(90×100)</b>로도 놓아 볼 수 있어요. 벤치는 1700 기준(1500은 ‘벤치 150’).</p>` +
    `<div class="libGrid">${homeRows}</div>` +
    `<button type="button" class="primary wide setBtn" id="btnDiningSet">🍽️ 월넛체어 3개 + 벤치 + 식탁, 세트 한 번에 넣기</button>` +
    `<p class="libNote small">거실 자리에 식탁 앞면에 벤치, 반대쪽에 월넛체어 3개로 놓아요. 넣은 뒤 끌어서 옮기면 돼요.</p></div>`;
  el.libList.innerHTML = homeSec + groups.map(([k, label]) => {
    const rows = PRESETS.map((p, i) => ({ p, i })).filter(o => o.p.cat === k).map(o => libCardHtml(o.i)).join('');
    return `<div class="libSec" data-sec="${k}"><h3>${label}</h3><div class="libGrid">${rows}</div></div>`;
  }).join('');
  el.libList.addEventListener('click', e => {
    if (e.target.closest('#btnDiningSet')) { addDiningSet(); return; }
    const b = e.target.closest('.libItem'); if (!b) return;
    const p = PRESETS[Number(b.dataset.idx)];
    if (p) addItem({ name: p.name, w: p.w, h: p.h, c: p.c });
  });
}
function applyCat() {
  $$('.chip[data-cat]', el.catChips).forEach(b => b.classList.toggle('on', b.dataset.cat === curCat));
  $$('.libSec', el.libList).forEach(sec => { sec.style.display = (curCat === 'all' || curCat === sec.dataset.sec) ? '' : 'none'; });
  el.libList.style.display = curCat === 'custom' ? 'none' : '';
  el.customCard.style.display = (curCat === 'all' || curCat === 'custom') ? '' : 'none';
}
function syncCColor() { $$('.sw', el.cColors).forEach(b => b.classList.toggle('on', Number(b.dataset.i) === cColor)); }

/* ---------- rendering ---------- */
function renderItems() {
  const list = items();
  el.items.innerHTML = list.map(it => {
    const rgb = PAL_RGB[it.color] || PAL_RGB[0];
    return `<div class="item${it.locked ? ' locked' : ''}${it.id === selectedId ? ' sel' : ''}" data-id="${it.id}" ` +
      `style="left:${it.cx - it.w / 2}px;top:${it.cy - it.h / 2}px;width:${it.w}px;height:${it.h}px;` +
      `transform:rotate(${it.rot}deg);--rot:${it.rot}deg;background:rgba(${rgb[0]},${rgb[1]},${rgb[2]},.94)">` +
      `<span class="tag"><b>${esc(dispName(it.name))}</b><i></i></span>${it.locked ? '<span class="lck">🔒</span>' : ''}</div>`;
  }).join('');
  applyZoomUI();
}

function tagMetrics(w, h, z, longName) {
  const a = w * z, b = h * z;
  const long = Math.max(a, b), short = Math.min(a, b);
  if (long < 28) return null;
  let nameFs = Math.min(19, Math.max(9.5, 9.5 + 2.2 * Math.log2(long / 30)));
  let showSize = long >= 48 && short >= 24;
  if (longName) { nameFs *= 0.84; showSize = long >= 104 && short >= 40; }
  return { nameFs, sizeFs: nameFs * 0.8, showSize };
}

function applyZoomUI() {
  const z = view.zoom;
  const ws = el.world.style;
  ws.setProperty('--bw', (1.3 / z).toFixed(2) + 'px');
  ws.setProperty('--obw', (2.4 / z).toFixed(2) + 'px');
  ws.setProperty('--ik', String(1 / z));

  const rfs = clamp(10.5, 10.5 + 3.0 * Math.log2(z / 0.35), 22);
  for (const l of el.roomLabelEls) l.style.fontSize = (rfs / z).toFixed(2) + 'px';

  for (const node of el.items.children) {
    const it = findItem(node.dataset.id);
    if (!it) continue;
    const tag = node.firstElementChild;
    const dname = dispName(it.name);
    const wrap = dname.length >= 8;
    const m = tagMetrics(it.w, it.h, z, wrap);
    if (!m) { tag.style.display = 'none'; continue; }
    tag.style.display = 'block';
    tag.style.fontSize = (m.nameFs / z).toFixed(2) + 'px';
    const rad = it.rot * Math.PI / 180;
    const portrait = Math.abs(Math.sin(rad)) > Math.abs(Math.cos(rad));
    tag.style.transform = portrait
      ? `translate(-50%,-50%) rotate(${(-90 - it.rot)}deg)`
      : `translate(-50%,-50%) rotate(${-it.rot}deg)`;
    if (wrap) {
      tag.style.whiteSpace = 'normal';
      tag.style.wordBreak = 'keep-all';
      tag.style.maxWidth = (Math.max(it.w, it.h) * 0.96 / z).toFixed(1) + 'px';
    } else {
      tag.style.whiteSpace = '';
      tag.style.wordBreak = '';
      tag.style.maxWidth = '';
    }
    const b = tag.firstElementChild, i = b.nextElementSibling;
    if (b.textContent !== dname) b.textContent = dname;
    if (m.showSize) { i.style.display = 'block'; i.textContent = it.w + '×' + it.h; }
    else { i.style.display = 'none'; i.textContent = ''; }
  }

  awaitMeasureUI();
  function awaitMeasureUI() {
    const lw = 2.4 / z;
    el.mLine.style.strokeWidth = lw.toFixed(2) + 'px';
    el.mLine.style.strokeDasharray = (8 / z).toFixed(2) + ' ' + (5.5 / z).toFixed(2);
    el.mLineBg.style.strokeWidth = (lw + 2.6 / z).toFixed(2) + 'px';
    for (const c of [el.mC1, el.mC2]) { c.setAttribute('r', (5 / z).toFixed(2)); c.setAttribute('stroke-width', (2.2 / z).toFixed(2)); }
    el.mLabel.style.fontSize = (13 / z).toFixed(2) + 'px';
  }
}

function applyView() {
  el.world.style.transform = `translate3d(${view.tx}px, ${view.ty}px, 0) scale(${view.zoom})`;
  applyZoomUI();
}

function isMobile() { return window.matchMedia('(max-width: 880px)').matches; }
function syncSheetVars() {
  const h = isMobile() ? Math.round(el.sheet.getBoundingClientRect().height) : 0;
  el.stageWrap.style.setProperty('--sheetH', h + 'px');
}
function visibleRect() {
  const sw = el.stageWrap.clientWidth, sh = el.stageWrap.clientHeight;
  const top = isMobile() ? 52 : 58;
  const bottom = isMobile() ? (el.sheet.getBoundingClientRect().height + 14) : 16;
  return { x: 8, y: top, w: Math.max(80, sw - 16), h: Math.max(80, sh - top - bottom) };
}
function fitRect(r) {
  const v = visibleRect();
  const z = clamp(Math.min(v.w / (r.x1 - r.x0), v.h / (r.y1 - r.y0)), ZMIN, ZMAX);
  view.zoom = z;
  view.tx = v.x + v.w / 2 - (r.x0 + r.x1) / 2 * z;
  view.ty = v.y + v.h / 2 - (r.y0 + r.y1) / 2 * z;
  applyView();
}

function syncToggles() {
  el.btnMeasure.classList.toggle('on', measureOn);
  el.btnMeasure.setAttribute('aria-pressed', measureOn ? 'true' : 'false');
  el.btnSnap.textContent = settings.snap === 1 ? '스냅 1cm' : settings.snap ===5 ? '스냅 5cm' : '스냅 끔';
  el.btnSnap.classList.toggle('on', settings.snap > 0);
  el.btnLabels.classList.toggle('on', settings.labels);
  el.roomLabels.classList.toggle('hide', !settings.labels);
  const dims = document.getElementById('planDims');
  if (dims) dims.style.display = settings.labels ? '' : 'none';
  el.mHint.hidden = !measureOn;
  el.stage.classList.toggle('measuring', measureOn);
}

function updateUndoUI() { el.btnUndo.disabled = history.length === 0; }

function renderSlotTabs() {
  el.slotTabs.innerHTML = ['A', 'B', 'C'].map(k => {
    const s = state.slots[k], n = s.items.length;
    return `<button type="button" class="slot${k === state.active ? ' on' : ''}" data-slot="${k}"><b>${esc(s.name)}</b><span>${n ? n + '개 가구' : '비어 있음'}</span></button>`;
  }).join('');
}
function syncSlots() {
  renderSlotTabs();
  if (document.activeElement !== el.slotName) el.slotName.value = state.slots[state.active].name;
}

function refreshSheet() {
  const it = cur();
  if (selectedId && !it) selectedId = null;
  if (it) {
    el.sheet.classList.add('editing');
    el.sheet.classList.remove('collapsed');
    el.sheetBrowse.hidden = true;
    el.sheetEdit.hidden = false;
    fillEdit(it);
  } else {
    el.sheet.classList.remove('editing');
    el.sheetBrowse.hidden = false;
    el.sheetEdit.hidden = true;
  }
  $$('#tabs button', el.tabs).forEach(b => b.classList.toggle('on', b.dataset.tab === activeTab));
  $$('.panel', el.sheet).forEach(p => p.classList.toggle('on', p.id === 'panel' + activeTab.charAt(0).toUpperCase() + activeTab.slice(1)));
  syncSheetVars();
}

function fillEdit(it) {
  el.fName.value = it.name;
  el.fW.value = it.w; el.fH.value = it.h; el.fR.value = it.rot;
  $$('.sw', el.fColors).forEach(b => b.classList.toggle('on', Number(b.dataset.i) === it.color));
  el.btnLock.textContent = it.locked ? '🔓 잠금 풀기' : '🔒 잠금';
  el.btnLock.classList.toggle('on', it.locked);
  editPreSnap = snapshot();
}

function renderAll() {
  renderItems();
  syncSlots();
  refreshSheet();
  applyView();
  syncToggles();
  updateUndoUI();
}

/* ---------- history ---------- */
function snapshot() { return JSON.stringify({ active: state.active, slots: state.slots }); }
function storeHistory(snap) {
  history.push(snap);
  if (history.length > 60) history.shift();
  updateUndoUI();
}
function pushHistory(snap) { storeHistory(snap || snapshot()); }
function undo() {
  if (!history.length) { toast('되돌릴 게 없어요'); return; }
  const snap = history.pop();
  try {
    const o = JSON.parse(snap);
    state.active = ['A', 'B', 'C'].includes(o.active) ? o.active : 'A';
    state.slots = o.slots;
  } catch (_) { return; }
  if (selectedId && !findItem(selectedId)) selectedId = null;
  renderItems(); syncSlots(); refreshSheet(); saveSoon(); updateUndoUI();
  toast('한 단계 되돌렸어요');
}
function commitEdit() {
  if (editPreSnap && editPreSnap !== snapshot()) storeHistory(editPreSnap);
  editPreSnap = snapshot();
  saveSoon();
}

/* ---------- persistence ---------- */
function pack() {
  const s = {};
  for (const k of ['A', 'B', 'C']) {
    s[k] = {
      n: state.slots[k].name,
      i: state.slots[k].items.map(it => [it.name, Math.round(it.cx), Math.round(it.cy), Math.round(it.w), Math.round(it.h), Math.round(it.rot), it.color, it.locked ? 1 : 0])
    };
  }
  return { v: 1, a: state.active, s };
}
function applyPayload(p) {
  const s = { A: blankSlot('A'), B: blankSlot('B'), C: blankSlot('C') };
  for (const k of ['A', 'B', 'C']) {
    const sl = p && p.s && p.s[k];
    if (!sl) continue;
    if (typeof sl.n === 'string' && sl.n.trim()) s[k].name = sl.n.trim().slice(0, 16);
    if (Array.isArray(sl.i)) {
      for (const row of sl.i) {
        if (!Array.isArray(row) || row.length < 7) continue;
        const it = {
          id: uid(),
          name: String(row[0] || '가구').slice(0, 20),
          cx: clamp(Math.round(Number(row[1]) || 0), -100, WORLD.w + 100),
          cy: clamp(Math.round(Number(row[2]) || 0), -100, WORLD.h + 100),
          w: clamp(Math.round(Number(row[3]) || 50), 5, 600),
          h: clamp(Math.round(Number(row[4]) || 50), 5, 600),
          rot: normRot(Number(row[5]) || 0),
          color: clamp(Math.round(Number(row[6]) || 0), 0, PALETTE.length - 1),
          locked: !!row[7]
        };
        s[k].items.push(it);
      }
    }
  }
  state.slots = s;
  state.active = ['A', 'B', 'C'].includes(p && p.a) ? p.a : 'A';
}
function saveNow() {
  try {
    const p = pack();
    p.set = { snap: settings.snap, labels: settings.labels };
    localStorage.setItem(LS_KEY, JSON.stringify(p));
  } catch (_) {}
}
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 120); }
function loadLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || o.v !== 1) return null;
    return { payload: o, settings: o.set || null };
  } catch (_) { return null; }
}

/* ---------- share link ---------- */
function b64u(u8) {
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64uDec(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const bin = atob(str); const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
async function makeShareUrl() {
  const bytes = new TextEncoder().encode(JSON.stringify(pack()));
  let body;
  try {
    if (typeof CompressionStream === 'function') {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = await new Response(stream).arrayBuffer();
      body = 'z' + b64u(new Uint8Array(buf));
    } else body = 'j' + b64u(bytes);
  } catch (_) { body = 'j' + b64u(bytes); }
  return location.origin + location.pathname + '#p=' + body;
}
async function loadFromHash() {
  const m = location.hash.match(/^#p=([zj])([A-Za-z0-9_-]+)$/);
  if (!m) return false;
  try {
    let bytes = b64uDec(m[2]);
    if (m[1] === 'z') {
      if (typeof DecompressionStream !== 'function') throw new Error('no DecompressionStream');
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    if (!payload || payload.v !== 1) throw new Error('bad payload');
    applyPayload(payload);
    history = [];
    selectedId = null; measure = null;
    try { window.history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    saveNow();
    renderAll();
    requestAnimationFrame(() => { syncSheetVars(); fitRect(FIT_UNIT); });
    toast('공유한 배치안을 열었어요');
    return true;
  } catch (err) {
    console.warn('share link decode failed', err);
    try { window.history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
    toast('공유 링크를 읽을 수 없어요');
    return false;
  }
}

/* ---------- item actions ---------- */
function aabb(it) {
  const r = it.rot * Math.PI / 180;
  return { w: Math.abs(it.w * Math.cos(r)) + Math.abs(it.h * Math.sin(r)), h: Math.abs(it.w * Math.sin(r)) + Math.abs(it.h * Math.cos(r)) };
}
function overlaps(a, b, pad) {
  return Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 + pad && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2 + pad;
}
function findSpot(w0, h0, cx0, cy0) {
  const list = items().map(it => { const b = aabb(it); return { cx: it.cx, cy: it.cy, w: b.w, h: b.h }; });
  const ok = (cx, cy) => {
    if (cx - w0 / 2 < 6 || cy - h0 / 2 < 6 || cx + w0 / 2 > WORLD.w - 6 || cy + h0 / 2 > WORLD.h - 6) return false;
    return !list.some(it => overlaps(it, { cx, cy, w: w0, h: h0 }, 6));
  };
  if (ok(cx0, cy0)) return [cx0, cy0];
  const step = 40;
  for (let r = 1; r <= 14; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cx = cx0 + dx * step, cy = cy0 + dy * step;
        if (ok(cx, cy)) return [cx, cy];
      }
    }
  }
  return [cx0, cy0];
}
function addItem(p) {
  const v = visibleRect(), z = view.zoom;
  const w0 = clamp(Math.round(p.w), 5, 600), h0 = clamp(Math.round(p.h), 5, 600);
  let cx = Math.round((v.x + v.w / 2 - view.tx) / z);
  let cy = Math.round((v.y + v.h / 2 - view.ty) / z);
  const s = settings.snap > 0 ? settings.snap : 1;
  cx = Math.round(cx / s) * s; cy = Math.round(cy / s) * s;
  const spot = findSpot(w0, h0, cx, cy);
  cx = clamp(spot[0], 10, Math.round(WORLD.w - 10));
  cy = clamp(spot[1], 10, Math.round(WORLD.h - 10));
  const list = items();
  pushHistory();
  const it = { id: uid(), name: String(p.name || '가구').slice(0, 20), cx, cy, w: w0, h: h0, rot: 0, color: clamp(p.c | 0, 0, PALETTE.length - 1), locked: false };
  list.push(it);
  selectedId = it.id;
  renderItems(); syncSlots(); refreshSheet(); saveSoon();
  toast(it.name + ' 추가 · 끌어서 옮겨 보세요');
  return it;
}
const HOME_SET = { x: 852, y: 935 };   /* 거실 가운데 — 우리 집 식탁 세트가 들어갈 자리 */
function addDiningSet() {
  const v = visibleRect(), z = view.zoom;
  const visL = (v.x - view.tx) / z, visT = (v.y - view.ty) / z, visR = (v.x + v.w - view.tx) / z, visB = (v.y + v.h - view.ty) / z;
  const livingVisible = HOME_SET.x > visL && HOME_SET.x < visR && HOME_SET.y > visT && HOME_SET.y < visB;
  let sx = Math.round((v.x + v.w / 2 - view.tx) / z), sy = Math.round((v.y + v.h / 2 - view.ty) / z);
  if (livingVisible) { sx = HOME_SET.x; sy = HOME_SET.y; }
  const CW = 200, CH = 85 + 6 + 45 + 6 + 48;     // 세트 전체 덩어리 (가로 200 · 세로 190)
  const spot = findSpot(CW, CH, sx, sy);
  const tx = clamp(spot[0], 110, Math.round(WORLD.w - 110));
  const ty = clamp(spot[1], 104, Math.round(WORLD.h - 104));
  pushHistory();
  const arr = items();
  const mk = (name, x, y, w, h, c) => ({ id: uid(), name, cx: x, cy: y, w, h, rot: 0, color: c, locked: false });
  const table = mk('볼륨 세라믹식탁 2000', tx, ty, 200, 85, 11);
  const bench = mk('볼륨 등받이 벤치', tx, ty + 42.5 + 6 + 22.5, 170, 45, 2);
  const chairs = [-60, 0, 60].map(dx => mk('월넛체어', tx + dx, ty - 42.5 - 6 - 24, 46, 48, 9));
  arr.push(table, bench, chairs[0], chairs[1], chairs[2]);
  selectedId = null;
  renderItems(); syncSlots(); refreshSheet(); saveSoon();
  toast('식탁 세트 5개를 한 번에 넣었어요 · 끌어서 옮겨 보세요', 2800);
}
function selectItem(id) {
  if (selectedId === id) return;
  selectedId = id;
  $$('.item', el.items).forEach(e => e.classList.toggle('sel', e.dataset.id === selectedId));
  refreshSheet();
}
function deselect() {
  if (!selectedId) return;
  selectedId = null;
  $$('.item', el.items).forEach(e => e.classList.toggle('sel', false));
  refreshSheet();
}
function paintItemEl(it) {
  const e = itemEl(it.id); if (!e) return;
  e.style.transform = `rotate(${it.rot}deg)`;
  e.style.setProperty('--rot', it.rot + 'deg');
  applyZoomUI();
}
function applySize(it, key, val) {
  if (!isFinite(val)) return;
  const v = clamp(Math.round(val), 5, 600);
  if (v === it[key]) return;
  it[key] = v;
  const e = itemEl(it.id);
  if (e) {
    e.style.width = it.w + 'px'; e.style.height = it.h + 'px';
    e.style.left = (it.cx - it.w / 2) + 'px'; e.style.top = (it.cy - it.h / 2) + 'px';
  }
  applyZoomUI(); saveSoon();
}
function rotateSel(d) {
  const it = cur(); if (!it) return;
  pushHistory();
  it.rot = normRot(it.rot + d);
  paintItemEl(it); el.fR.value = it.rot; editPreSnap = snapshot(); saveSoon();
}
function setColor(i) {
  const it = cur(); if (!it) return;
  pushHistory();
  it.color = i;
  renderItems(); refreshSheet(); saveSoon();
}
function duplicateSel() {
  const it = cur(); if (!it) return;
  pushHistory();
  const n = { id: uid(), name: it.name, cx: clamp(it.cx + 25, 0, Math.round(WORLD.w)), cy: clamp(it.cy + 25, 0, Math.round(WORLD.h)), w: it.w, h: it.h, rot: it.rot, color: it.color, locked: false };
  items().push(n);
  selectedId = n.id;
  renderItems(); syncSlots(); refreshSheet(); saveSoon();
  toast('한 개 더 복제했어요');
}
function deleteSel() {
  const it = cur(); if (!it) return;
  pushHistory();
  const arr = items(); const i = arr.indexOf(it); if (i >= 0) arr.splice(i, 1);
  selectedId = null;
  renderItems(); syncSlots(); refreshSheet(); saveSoon();
  toast('가구를 삭제했어요 · ↩로 되돌리기');
}
function toggleLock() {
  const it = cur(); if (!it) return;
  pushHistory();
  it.locked = !it.locked;
  renderItems(); fillEdit(it); saveSoon();
}
function copySlot(src, dst) {
  pushHistory();
  const s = state.slots[src], d = state.slots[dst];
  d.items = s.items.map(it => Object.assign({}, it, { id: uid() }));
  d.name = (s.name.replace(/\s*복사$/, '') + ' 복사').slice(0, 14);
  state.active = dst; selectedId = null;
  renderItems(); syncSlots(); refreshSheet(); saveSoon();
  toast('배치안 ' + dst + '에 복사했어요');
}

/* ---------- modal & toast ---------- */
function openConfirm(title, msgHtml, okLabel, cb, danger) {
  el.mTitle.textContent = title;
  el.mMsg.innerHTML = msgHtml;
  el.mOk.textContent = okLabel || '확인';
  el.mOk.classList.toggle('danger', danger !== false);
  modalCb = cb;
  el.modal.hidden = false;
}
function closeModal() { el.modal.hidden = true; modalCb = null; }
function toast(msg, ms) {
  el.toast.textContent = msg;
  el.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('on'), ms || 2300);
}

/* ---------- measure ---------- */
function snapPt(p) {
  const s = settings.snap;
  return s > 0 ? { x: Math.round(p.x / s) * s, y: Math.round(p.y / s) * s } : { x: Math.round(p.x), y: Math.round(p.y) };
}
function drawMeasure() {
  if (!measure) {
    el.msvg.style.display = 'none';
    el.mLabel.style.display = 'none';
    return;
  }
  const m = measure;
  el.msvg.style.display = 'block';
  el.mLabel.style.display = 'block';
  el.mC1.setAttribute('cx', m.x1); el.mC1.setAttribute('cy', m.y1);
  el.mC2.setAttribute('cx', m.x2); el.mC2.setAttribute('cy', m.y2);
  for (const l of [el.mLine, el.mLineBg]) { l.setAttribute('x1', m.x1); l.setAttribute('y1', m.y1); l.setAttribute('x2', m.x2); l.setAttribute('y2', m.y2); }
  const dx = Math.abs(m.x2 - m.x1), dy = Math.abs(m.y2 - m.y1);
  const d = Math.hypot(dx, dy);
  el.mLabel.style.left = ((m.x1 + m.x2) / 2) + 'px';
  el.mLabel.style.top = ((m.y1 + m.y2) / 2) + 'px';
  el.mLabel.innerHTML = '<b>' + Math.round(d) + ' cm</b>' + ((dx >= 5 && dy >= 5) ? '<i>가로 ' + Math.round(dx) + ' · 세로 ' + Math.round(dy) + '</i>' : '');
  applyZoomUI();
}

/* ---------- pointer interaction ---------- */
function toWorld(clientX, clientY) {
  const r = el.stage.getBoundingClientRect();
  return { x: (clientX - r.left - view.tx) / view.zoom, y: (clientY - r.top - view.ty) / view.zoom };
}
function zoomAround(clientX, clientY, z) {
  z = clamp(z, ZMIN, ZMAX);
  const r = el.stage.getBoundingClientRect();
  const px = clientX - r.left, py = clientY - r.top;
  const wx = (px - view.tx) / view.zoom, wy = (py - view.ty) / view.zoom;
  view.zoom = z;
  view.tx = px - wx * z;
  view.ty = py - wy * z;
  applyView();
}
function zoomBy(f) {
  const r = el.stage.getBoundingClientRect(), v = visibleRect();
  zoomAround(r.left + v.x + v.w / 2, r.top + v.y + v.h / 2, view.zoom * f);
}

function onDown(e) {
  if (!el.modal.hidden) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { el.stage.setPointerCapture(e.pointerId); } catch (_) {}
  if (pointers.size === 2) { startPinch(); return; }
  if (pointers.size !== 1) return;

  if (measureOn) {
    const p = snapPt(toWorld(e.clientX, e.clientY));
    gesture = { type: 'measure' };
    measure = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    drawMeasure();
    return;
  }
  const itemNode = e.target.closest ? e.target.closest('.item') : null;
  if (itemNode) {
    const it = findItem(itemNode.dataset.id);
    if (!it) { gesture = { type: 'none' }; return; }
    selectItem(it.id);
    if (it.locked) { gesture = { type: 'none' }; return; }
    gesture = { type: 'drag', id: it.id, itemEl: itemNode, p0: toWorld(e.clientX, e.clientY), cx0: it.cx, cy0: it.cy, moved: false, snap: snapshot() };
    return;
  }
  gesture = { type: 'pan', sx: e.clientX, sy: e.clientY, tx0: view.tx, ty0: view.ty, moved: false };
  el.stage.classList.add('panning');
}
function startPinch() {
  if (gesture && gesture.type === 'drag' && gesture.moved) {
    const it = findItem(gesture.id);
    if (it) {
      it.cx = gesture.cx0; it.cy = gesture.cy0;
      gesture.itemEl.style.left = (it.cx - it.w / 2) + 'px';
      gesture.itemEl.style.top = (it.cy - it.h / 2) + 'px';
    }
  }
  const pts = Array.from(pointers.values());
  const r = el.stage.getBoundingClientRect();
  const d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
  const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  gesture = { type: 'pinch', d0, z0: view.zoom, wx: (mid.x - r.left - view.tx) / view.zoom, wy: (mid.y - r.top - view.ty) / view.zoom };
  el.stage.classList.remove('panning');
}
function updatePinch() {
  const pts = Array.from(pointers.values());
  if (pts.length < 2) return;
  const r = el.stage.getBoundingClientRect();
  const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
  const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  const z = clamp(gesture.z0 * d / gesture.d0, ZMIN, ZMAX);
  view.zoom = z;
  view.tx = (mid.x - r.left) - gesture.wx * z;
  view.ty = (mid.y - r.top) - gesture.wy * z;
  applyView();
}
function onMove(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gesture && gesture.type === 'pinch') { updatePinch(); return; }
  if (!gesture) return;
  if (gesture.type === 'drag') {
    const p = toWorld(e.clientX, e.clientY);
    const dx = p.x - gesture.p0.x, dy = p.y - gesture.p0.y;
    if (!gesture.moved) {
      if (Math.hypot(dx * view.zoom, dy * view.zoom) < 4) return;
      gesture.moved = true;
    }
    const it = findItem(gesture.id); if (!it) return;
    let cx = gesture.cx0 + dx, cy = gesture.cy0 + dy;
    const s = settings.snap;
    if (s > 0) { cx = Math.round(cx / s) * s; cy = Math.round(cy / s) * s; }
    it.cx = clamp(Math.round(cx), 0, Math.round(WORLD.w));
    it.cy = clamp(Math.round(cy), 0, Math.round(WORLD.h));
    gesture.itemEl.style.left = (it.cx - it.w / 2) + 'px';
    gesture.itemEl.style.top = (it.cy - it.h / 2) + 'px';
  } else if (gesture.type === 'pan') {
    const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
    if (!gesture.moved) { if (Math.hypot(dx, dy) < 6) return; gesture.moved = true; }
    view.tx = gesture.tx0 + dx; view.ty = gesture.ty0 + dy; applyView();
  } else if (gesture.type === 'measure') {
    if (!measure) return;
    const p = snapPt(toWorld(e.clientX, e.clientY));
    measure.x2 = p.x; measure.y2 = p.y; drawMeasure();
  }
}
function onUp(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  try { el.stage.releasePointerCapture(e.pointerId); } catch (_) {}
  if (gesture && gesture.type === 'pinch') { gesture = pointers.size ? { type: 'none' } : null; return; }
  if (pointers.size > 0) return;
  el.stage.classList.remove('panning');
  const g = gesture; gesture = null;
  if (!g) return;
  if (g.type === 'drag') {
    if (g.moved) { pushHistory(g.snap); saveSoon(); }
  } else if (g.type === 'pan') {
    if (!g.moved) deselect();
  } else if (g.type === 'measure') {
    if (!measure) return;
    if (Math.hypot(measure.x2 - measure.x1, measure.y2 - measure.y1) < 5) measure = null;
    drawMeasure();
  }
}
function onCancel(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  el.stage.classList.remove('panning');
  if (gesture && gesture.type === 'drag' && gesture.moved) {
    const it = findItem(gesture.id);
    if (it) {
      it.cx = gesture.cx0; it.cy = gesture.cy0;
      gesture.itemEl.style.left = (it.cx - it.w / 2) + 'px';
      gesture.itemEl.style.top = (it.cy - it.h / 2) + 'px';
    }
  }
  if (gesture && gesture.type === 'pinch') { gesture = pointers.size ? { type: 'none' } : null; return; }
  if (pointers.size === 0) gesture = null;
}
function onWheel(e) {
  e.preventDefault();
  const k = e.ctrlKey ? 0.012 : 0.0016;
  zoomAround(e.clientX, e.clientY, view.zoom * Math.exp(-e.deltaY * k));
}

/* ---------- PNG export ---------- */
function splitNameLines(name, maxW, ctx) {
  if (ctx.measureText(name).width <= maxW) return [name];
  let best = -1, bestD = 1e9;
  for (let i = 0; i < name.length; i++) {
    if (name[i] !== ' ') continue;
    const d = Math.abs(i - name.length / 2);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best > 0) return [name.slice(0, best).trim(), name.slice(best + 1).trim()];
  const mid = Math.ceil(name.length / 2);
  return [name.slice(0, mid), name.slice(mid)];
}
const FONT_STACK = '"Apple SD Gothic Neo","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
let exportPlanImg = null;
/* 인라인 벡터 도면(#planSvg)을 그대로 SVG 이미지로 직렬화해 고해상도 캔버스에 그린다 */
function loadExportPlan() {
  if (exportPlanImg) return Promise.resolve(exportPlanImg);
  return new Promise((resolve, reject) => {
    const svg = document.getElementById('planSvg');
    if (!svg) { reject(new Error('no plan svg')); return; }
    const clone = svg.cloneNode(true);
    const dims = clone.querySelector('#planDims');
    if (dims) dims.style.display = settings.labels ? '' : 'none';
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', WORLD.w);
    clone.setAttribute('height', WORLD.h);
    const str = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.onload = () => { exportPlanImg = img; resolve(img); };
    img.onerror = () => reject(new Error('plan svg load failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  });
}
async function exportPng() {
  if (exporting) return;
  exporting = true;
  try {
    const pImg = await loadExportPlan();
    try { await pImg.decode(); } catch (_) {}
    const ppc = 2;
    const Wp = Math.round(WORLD.w * ppc), Hp = Math.round(WORLD.h * ppc);
    const cv = document.createElement('canvas');
    cv.width = Wp; cv.height = Hp;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FDF8F6'; ctx.fillRect(0, 0, Wp, Hp);
    ctx.drawImage(pImg, 0, 0, Wp, Hp);

    if (settings.labels) {
      for (const r of ROOMS) {
        const fs = 21 * ppc;
        ctx.font = '800 ' + fs + 'px ' + FONT_STACK;
        const tw = ctx.measureText(r.t).width;
        const padX = fs * 0.62;
        const w = Math.max(tw + padX * 2, (r.mw || 0) * ppc);
        const h = Math.max(fs * 1.12 + fs * 0.56, (r.mh || 0) * ppc);
        const x = r.x * ppc - w / 2, y = r.y * ppc - h / 2;
        ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
        ctx.fillStyle = 'rgba(255,252,250,0.94)'; ctx.fill();
        ctx.lineWidth = 0.07 * fs; ctx.strokeStyle = 'rgba(234,130,126,0.5)'; ctx.stroke();
        ctx.fillStyle = '#5E504D'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(r.t, r.x * ppc, r.y * ppc + fs * 0.04);
      }
    }

    for (const it of items()) {
      const x = it.cx * ppc, y = it.cy * ppc, w = it.w * ppc, h = it.h * ppc;
      const rgb = PAL_RGB[it.color] || PAL_RGB[0];
      ctx.save();
      ctx.translate(x, y); ctx.rotate(it.rot * Math.PI / 180);
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(7 * ppc, w / 2, h / 2));
      ctx.fillStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.94)'; ctx.fill();
      ctx.lineWidth = Math.max(2, 1.2 * ppc);
      ctx.strokeStyle = it.locked ? 'rgba(92,70,64,0.55)' : 'rgba(92,70,64,0.42)';
      if (it.locked) ctx.setLineDash([5 * ppc, 3.5 * ppc]);
      ctx.stroke();
      ctx.restore();

      const longPx = Math.max(it.w, it.h) * ppc, shortPx = Math.min(it.w, it.h) * ppc;
      if (longPx >= 52) {
        let nfs = clamp(longPx * 0.105, 16, 42);
        const showSize = longPx >= 150 && shortPx >= 44;
        const rrad = it.rot * Math.PI / 180;
        const portrait = Math.abs(Math.sin(rrad)) > Math.abs(Math.cos(rrad));
        ctx.save();
        ctx.translate(x, y);
        if (portrait) ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 ' + nfs + 'px ' + FONT_STACK;
        let lines = splitNameLines(dispName(it.name), longPx * 0.94, ctx);
        if (lines.length > 1) { nfs = nfs * 0.82; ctx.font = '800 ' + nfs + 'px ' + FONT_STACK; lines = splitNameLines(dispName(it.name), longPx * 0.94, ctx); }
        const sfs = nfs * 0.8;
        const lh = nfs * 1.08, sH = showSize ? sfs * 1.1 : 0;
        const top = -(lines.length * lh + sH) / 2;
        ctx.fillStyle = '#33292A';
        lines.forEach((ln, li) => ctx.fillText(ln, 0, top + li * lh + lh / 2));
        if (showSize) {
          ctx.fillStyle = 'rgba(51,41,42,0.72)'; ctx.font = '600 ' + sfs + 'px ' + FONT_STACK;
          ctx.fillText(it.w + '×' + it.h, 0, top + lines.length * lh + sH / 2);
        }
        ctx.restore();
      }
    }

    /* title + notes in the empty margins of the crop */
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#2F2727'; ctx.font = '800 ' + (18 * ppc) + 'px ' + FONT_STACK;
    ctx.fillText('1109호 가구 배치도', 26 * ppc, 24 * ppc);
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const dateStr = d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
    ctx.fillStyle = '#92817D'; ctx.font = '700 ' + (8.2 * ppc) + 'px ' + FONT_STACK;
    ctx.fillText(state.slots[state.active].name + ' · ' + dateStr, 27 * ppc, 50 * ppc);
    ctx.fillStyle = '#7C6C69'; ctx.font = '600 ' + (7.6 * ppc) + 'px ' + FONT_STACK;
    ctx.fillText('도면 중심선 기준 (9,000 × 8,400mm)', 27 * ppc, 1265 * ppc);
    ctx.fillText('실제 내경은 10~20cm 여유 보세요', 27 * ppc, 1278 * ppc);
    ctx.fillStyle = '#A2938F'; ctx.font = '600 ' + (7.0 * ppc) + 'px ' + FONT_STACK;
    ctx.fillText('같은 타입(1508호) 실측 · 침실1 유효 280×300cm', 27 * ppc, 1293 * ppc);

    await new Promise((resolve, reject) => {
      cv.toBlob(blob => {
        if (!blob) { reject(new Error('toBlob failed')); return; }
        const a = document.createElement('a');
        const url = URL.createObjectURL(blob);
        a.href = url; a.download = '1109호-가구배치도-' + state.active + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 6000);
        resolve();
      }, 'image/png');
    });
    toast('PNG 파일로 저장했어요 (' + Wp + '×' + Hp + ')');
  } catch (err) {
    console.warn('png export failed', err);
    toast('이미지를 저장하지 못했어요');
  } finally { exporting = false; }
}

/* ---------- bind UI ---------- */
function bindUI() {
  /* stage */
  el.stage.addEventListener('pointerdown', onDown);
  el.stage.addEventListener('pointermove', onMove);
  el.stage.addEventListener('pointerup', onUp);
  el.stage.addEventListener('pointercancel', onCancel);
  el.stage.addEventListener('wheel', onWheel, { passive: false });
  el.stage.addEventListener('contextmenu', e => e.preventDefault());
  el.stage.addEventListener('dragstart', e => e.preventDefault());

  /* floating tools */
  el.btnMeasure.addEventListener('click', () => {
    measureOn = !measureOn;
    if (!measureOn) measure = null;
    if (measureOn) deselect();
    syncToggles(); drawMeasure();
  });
  el.btnSnap.addEventListener('click', () => {
    settings.snap = settings.snap === 1 ? 5 : settings.snap === 5 ? 0 : 1;
    syncToggles(); saveSoon();
    toast(settings.snap ? '스냅 ' + settings.snap + 'cm 간격' : '스냅 꺼짐 · 자유롭게 이동');
  });
  el.btnLabels.addEventListener('click', () => { settings.labels = !settings.labels; syncToggles(); saveSoon(); });
  el.btnZoomIn.addEventListener('click', () => zoomBy(1.3));
  el.btnZoomOut.addEventListener('click', () => zoomBy(1 / 1.3));
  el.btnFit.addEventListener('click', () => fitRect({ x0: 0, y0: 0, x1: WORLD.w, y1: WORLD.h }));
  el.btnUndo.addEventListener('click', undo);

  /* tabs */
  el.tabs.addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]'); if (!b) return;
    activeTab = b.dataset.tab;
    el.sheet.classList.remove('collapsed');
    refreshSheet();
    if (activeTab === 'slots') syncSlots();
    if (activeTab === 'slots') el.shareBox.hidden = el.shareUrl.value ? false : true;
  });
  el.sheetGrip.addEventListener('click', () => {
    el.sheet.classList.toggle('collapsed');
    syncSheetVars();
  });

  /* library */
  el.btnAddCustom.addEventListener('click', () => {
    const nm = (el.cName.value || '').trim().slice(0, 12) || '가구';
    const w = clamp(Math.round(Number(el.cW.value) || 100), 10, 600);
    const h = clamp(Math.round(Number(el.cH.value) || 50), 10, 600);
    el.cName.value = '';
    addItem({ name: nm, w, h, c: cColor });
  });
  ['cW', 'cH', 'cName'].forEach(id => {
    el[id].addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.btnAddCustom.click(); } });
  });

  /* slots panel */
  el.slotTabs.addEventListener('click', e => {
    const b = e.target.closest('.slot'); if (!b) return;
    const k = b.dataset.slot;
    if (k === state.active) return;
    pushHistory();
    state.active = k; selectedId = null;
    renderItems(); syncSlots(); refreshSheet(); saveSoon();
    toast('배치안 ' + k + ' 열었어요');
  });
  el.slotName.addEventListener('focus', () => { editPreSnap = snapshot(); });
  el.slotName.addEventListener('input', () => {
    const v = el.slotName.value.slice(0, 14);
    state.slots[state.active].name = v.trim() ? v : '배치안 ' + state.active;
    renderSlotTabs(); saveSoon();
  });
  el.slotName.addEventListener('change', () => {
    if (!el.slotName.value.trim()) {
      state.slots[state.active].name = '배치안 ' + state.active;
      el.slotName.value = state.slots[state.active].name;
      renderSlotTabs();
    }
    if (editPreSnap && editPreSnap !== snapshot()) storeHistory(editPreSnap);
    editPreSnap = snapshot(); saveSoon();
  });
  el.btnShare.addEventListener('click', async () => {
    try {
      const url = await makeShareUrl();
      el.shareUrl.value = url;
      el.shareBox.hidden = false;
      let copied = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); copied = true; } } catch (_) {}
      if (copied) toast('공유 링크를 복사했어요 · 카톡으로 보내면 열려요', 2800);
      else { try { el.shareUrl.focus(); el.shareUrl.select(); } catch (_) {} toast('공유 링크 완성 · 칸을 눌러 복사해요', 2800); }
    } catch (err) { console.warn(err); toast('공유 링크를 만들지 못했어요'); }
  });
  el.btnCopyLink.addEventListener('click', async () => {
    try { el.shareUrl.select(); await navigator.clipboard.writeText(el.shareUrl.value); toast('링크를 복사했어요'); }
    catch (_) { try { el.shareUrl.select(); document.execCommand('copy'); toast('링크를 복사했어요'); } catch (__) { toast('길게 눌러 복사해 주세요'); } }
  });
  el.btnPng.addEventListener('click', exportPng);
  el.btnCopy.addEventListener('click', () => {
    if (!el.copyTargets.hidden) { el.copyTargets.hidden = true; return; }
    el.copyTargets.innerHTML = ['A', 'B', 'C'].filter(k => k !== state.active).map(k => {
      const t = state.slots[k];
      return '<button type="button" data-k="' + k + '">배치안 ' + k + (t.items.length ? ' 덮어쓰기' : '에 복사') + '</button>';
    }).join('');
    el.copyTargets.hidden = false;
  });
  el.copyTargets.addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const src = state.active, dst = b.dataset.k;
    el.copyTargets.hidden = true;
    const t = state.slots[dst], s = state.slots[src];
    if (t.items.length) {
      openConfirm('배치안 ' + dst + '에 덮어쓸까요?',
        '지금 배치안 ' + dst + '에 가구 ' + t.items.length + '개가 있어요.<br>\'' + esc(s.name) + '\'의 가구 ' + s.items.length + '개로 바꿔요.',
        '덮어쓰기', () => copySlot(src, dst));
    } else copySlot(src, dst);
  });
  el.btnReset.addEventListener('click', () => {
    const arr = items();
    if (!arr.length) { toast('이 배치안은 이미 비어 있어요'); return; }
    openConfirm('전체 초기화',
      '배치안 ' + state.active + '에 놓은 가구 ' + arr.length + '개를 모두 지울까요?<br>다른 배치안은 그대로 남아요.',
      '지우기', () => {
        pushHistory();
        arr.length = 0; selectedId = null;
        renderItems(); syncSlots(); refreshSheet(); saveSoon();
        toast('배치안을 비웠어요 · ↩로 되돌리기');
      });
  });

  /* edit sheet */
  el.btnBack.addEventListener('click', () => { activeTab = 'lib'; deselect(); });
  el.btnDeselect.addEventListener('click', deselect);
  el.fName.addEventListener('focus', () => { editPreSnap = snapshot(); });
  el.fName.addEventListener('input', () => {
    const it = cur(); if (!it) return;
    it.name = (el.fName.value.trim() || '가구').slice(0, 20);
    const e = itemEl(it.id);
    if (e) { const b = e.querySelector('.tag b'); if (b) b.textContent = dispName(it.name); }
    saveSoon();
  });
  el.fName.addEventListener('change', () => {
    const it = cur();
    if (it && !el.fName.value.trim()) el.fName.value = it.name;
    commitEdit();
  });

  el.fW.addEventListener('focus', () => { editPreSnap = snapshot(); });
  el.fW.addEventListener('input', () => { const it = cur(); if (!it || el.fW.value === '') return; applySize(it, 'w', Number(el.fW.value)); });
  el.fW.addEventListener('change', () => {
    const it = cur(); if (!it) return;
    if (el.fW.value === '' || !isFinite(Number(el.fW.value))) el.fW.value = it.w;
    else { applySize(it, 'w', Number(el.fW.value)); el.fW.value = it.w; }
    commitEdit();
  });
  el.fH.addEventListener('focus', () => { editPreSnap = snapshot(); });
  el.fH.addEventListener('input', () => { const it = cur(); if (!it || el.fH.value === '') return; applySize(it, 'h', Number(el.fH.value)); });
  el.fH.addEventListener('change', () => {
    const it = cur(); if (!it) return;
    if (el.fH.value === '' || !isFinite(Number(el.fH.value))) el.fH.value = it.h;
    else { applySize(it, 'h', Number(el.fH.value)); el.fH.value = it.h; }
    commitEdit();
  });
  el.fR.addEventListener('focus', () => { editPreSnap = snapshot(); });
  el.fR.addEventListener('input', () => {
    const it = cur(); if (!it || el.fR.value === '') return;
    it.rot = normRot(Number(el.fR.value));
    paintItemEl(it); saveSoon();
  });
  el.fR.addEventListener('change', () => {
    const it = cur(); if (!it) return;
    it.rot = normRot(el.fR.value === '' ? it.rot : Number(el.fR.value));
    el.fR.value = it.rot; paintItemEl(it); commitEdit();
  });
  el.btnRot90.addEventListener('click', () => rotateSel(90));
  el.btnRotM15.addEventListener('click', () => rotateSel(-15));
  el.btnRotP15.addEventListener('click', () => rotateSel(15));
  el.btnDup.addEventListener('click', duplicateSel);
  el.btnLock.addEventListener('click', toggleLock);
  el.btnDel.addEventListener('click', deleteSel);

  /* modal */
  el.mCancel.addEventListener('click', closeModal);
  el.mOk.addEventListener('click', () => { const cb = modalCb; closeModal(); if (cb) cb(); });
  el.modal.addEventListener('click', e => { if (e.target === el.modal) closeModal(); });

  /* keyboard */
  window.addEventListener('keydown', e => {
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    if (e.key === 'Escape') { if (!el.modal.hidden) closeModal(); else deselect(); return; }
    if (typing) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) { e.preventDefault(); deleteSel(); }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });

  /* responsive */
  window.addEventListener('resize', () => { syncSheetVars(); });
  if (window.ResizeObserver) new ResizeObserver(() => syncSheetVars()).observe(el.sheet);
  const mq = window.matchMedia('(max-width: 880px)');
  if (mq.addEventListener) mq.addEventListener('change', syncSheetVars);
}

/* ---------- init ---------- */
function init() {
  cacheEls();
  buildRoomLabels();
  buildCatChips();
  buildLibrary();
  applyCat();
  buildSwatches(el.cColors, i => { cColor = i; syncCColor(); });
  buildSwatches(el.fColors, i => setColor(i));
  syncCColor();

  el.world.style.width = WORLD.w + 'px';
  el.world.style.height = WORLD.h + 'px';

  const stored = loadLocal();
  if (stored) {
    applyPayload(stored.payload);
    if (stored.settings) {
      if ([0, 1, 5].includes(stored.settings.snap)) settings.snap = stored.settings.snap;
      if (typeof stored.settings.labels === 'boolean') settings.labels = stored.settings.labels;
    }
  }
  bindUI();
  renderAll();
  requestAnimationFrame(() => {
    syncSheetVars();
    fitRect(FIT_UNIT);
    loadFromHash();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
