import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { FIGURES } from './figures.js';
import { LOCC_SUB } from './locc.js';
import DATASETS, { OTHER_FILES } from 'virtual:datasets'; // files in public/data/ (see vite.config.js)

const $ = id => document.getElementById(id);
const PAL = ['#e6194b','#3cb44b','#4363d8','#f58231','#911eb4','#46f0f0','#f032e6','#bcf60c','#fabebe','#9a9a9a'];

// ---------------------------------------------------------------- scene
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
R.setPixelRatio(devicePixelRatio);
const S = new THREE.Scene();
const Cam = new THREE.PerspectiveCamera(60, 1, 0.1, 5000);
Cam.position.set(0, 0, 650);

const controls = new OrbitControls(Cam, $('c'));
controls.enableDamping = true;

let dockH = 0; // height of the sentence panel in px (0 = closed); declared before resize() runs
const tabsH = () => $('tabs').offsetHeight; // the tab bar sits above the canvas
function resize() {
  const h = innerHeight - dockH - tabsH();
  R.setSize(innerWidth, h);
  Cam.aspect = innerWidth / h;
  Cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- state
let D, N, E, edges, adj, pos, vel, rad, mesh, lines, fade = new Uint8Array(0);
let hidden = new Set(), sel = -1, selG = -1, match = null, alpha = 1, showE = true, hov = -1;
let cmode = 'group', ymin = 1500, ymax = 1900, spread = 2, sizeK = 1, cmin = 0, cmax = 1;
let GA = [], GN = [], GR = {}, curK = '';
let LOCK = '', bgG = -1; // name of the LoCC grouping; "outside this class" group index while drilled in (-1 = none)
let TW = '';                      // the word being studied (e.g. "light")
let onlySel = false, lastKey = '';
let dkRows = [], dkA = new Set(); // sentence rows currently in the panel, words to highlight
const dummy = new THREE.Object3D(), tmpC = new THREE.Color(), tmpV = new THREE.Vector3();

// ---------------------------------------------------------------- small text helpers
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "Barrie, J. M. (James Matthew), 1860-1937; ..." -> { name: "J. M. Barrie", dates: "1860–1937" }
function fmtAuthor(a) {
  const all = (a || '').split(';').map(s => s.trim()).filter(Boolean);
  if (!all.length) return { name: 'Unknown author', dates: '' };
  const dm = all[0].match(/,\s*([\d?]{3,4}\s*(?:BC)?\s*-\s*(?:[\d?]{3,4})?)\s*$/);
  const rest = (dm ? all[0].slice(0, dm.index) : all[0]).replace(/\s*\([^)]*\)?/g, '').trim();
  const [last, first] = rest.split(/,\s*/);
  let name = first ? first + ' ' + last : last;
  if (all.length > 1) name += ' and ' + (all.length - 1) + ' other' + (all.length > 2 ? 's' : '');
  return { name, dates: dm ? dm[1].replace(/\s*-\s*/, '–') : '' };
}

// consistency as a 0..1 position within this dataset, plus a plain-English label
function consInfo(c) {
  const t = cmax > cmin ? (c - cmin) / (cmax - cmin) : 0.5;
  return { t, label: t < 0.33 ? 'Varied meanings' : t < 0.66 ? 'Fairly consistent' : 'Very consistent' };
}

// escape the sentence, then wrap the target word (yellow) and associated words (blue)
function hlText(s, A) {
  return s.replace(/([A-Za-z]+)|([^A-Za-z]+)/g, (m, w, o) => {
    if (!w) return esc(o);
    const lw = w.toLowerCase();
    return lw === TW ? '<mark class="t">' + w + '</mark>'
      : A.has(lw) ? '<mark class="a">' + w + '</mark>'
      : w;
  });
}

// ---------------------------------------------------------------- load a dataset
function load(d, name) {
  D = d; N = d.nodes.length; edges = d.edges; E = edges.length;
  sel = -1; selG = -1; match = null; hidden = new Set(); alpha = 1; lastKey = ''; onlySel = false;
  hov = -1; $('tip').style.display = 'none'; $('q').value = '';
  fade = new Uint8Array(N);
  if (mesh) { S.remove(mesh); S.remove(lines); mesh.geometry.dispose(); lines.geometry.dispose(); }

  // the target word: exported by the python script, or guessed from the file name ("light_layer12...")
  TW = (d.word || parseName(name).word || '').toLowerCase();
  if (!TW) {
    const g = name.replace(/^.*\//, '').split(/[_.\-\s]/)[0].toLowerCase(), re = new RegExp('\\b' + g + '\\b', 'i');
    if (/^[a-z]+$/.test(g) && d.nodes.filter(n => re.test(n.s)).length > N * 0.5) TW = g;
  }

  pos = new Float32Array(N * 3); vel = new Float32Array(N * 3); rad = new Float32Array(N);
  for (let i = 0; i < N * 3; i++) pos[i] = (Math.random() - 0.5) * 120 * spread;

  const mx = Math.max(...d.nodes.map(n => n.n));
  d.nodes.forEach((n, i) => rad[i] = 1.2 + 3 * Math.sqrt(n.n / mx));

  const cs = d.nodes.map(n => n.c); cmin = Math.min(...cs); cmax = Math.max(...cs);
  const ys = d.nodes.map(n => n.y).filter(v => v != null).sort((a, b) => a - b);
  const hasYear = ys.length > 0;
  if (hasYear) { ymin = ys[Math.floor(0.02 * (ys.length - 1))]; ymax = ys[Math.ceil(0.98 * (ys.length - 1))]; }

  adj = Array.from({ length: N }, () => new Set());
  edges.forEach(([a, b]) => { adj[a].add(b); adj[b].add(a); });

  mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial(), N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  S.add(mesh);

  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(E * 6), 3));
  lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.2 }));
  lines.frustumCulled = false; lines.visible = showE;
  S.add(lines);

  $('ttl').textContent = TW ? 'How books use “' + TW + '”' : 'Book Semantic Graph';
  $('stats').textContent = N.toLocaleString() + ' books · ' + E.toLocaleString() + ' links';
  showInfo(name);
  const all = d.groupings || { Genre: { groups: d.groups, of: d.nodes.map(n => n.g) } };
  GR = {};
  Object.keys(all).filter(k => !/^subject/i.test(k)).forEach(k => GR[k] = all[k]); // "Subject" is not offered
  LOCK = Object.keys(GR).find(k => /locc/i.test(k)) || '';

  // one "Colour by" menu: categories (with a clickable legend) and continuous scales
  const cb = $('cb'), prev = cb.value; cb.innerHTML = '';
  const cat = document.createElement('optgroup'); cat.label = 'Categories';
  Object.keys(GR).forEach(k => cat.append(new Option(k, 'g:' + k)));
  const sc = document.createElement('optgroup'); sc.label = 'Scales';
  sc.append(new Option('Consistency of meaning', 's:cons'));
  const yo = new Option('Author era' + (hasYear ? '' : ' (no data)'), 's:year'); yo.disabled = !hasYear;
  sc.append(yo);
  cb.append(cat, sc);
  // keep the colour choice when switching datasets, if the new one supports it
  const ok = prev && (prev.startsWith('g:') ? prev.slice(2) in GR : prev === 's:cons' || (prev === 's:year' && hasYear));
  setColour(ok ? prev : 'g:' + Object.keys(GR)[0]);
  render();
}

// v is 'g:<grouping>' (colour by category) or 's:cons' / 's:year' (colour by scale)
function setColour(v) {
  $('cb').value = v;
  if (v.startsWith('g:')) {
    cmode = 'group';
    setGrouping(v.slice(2));
  } else {
    cmode = v.slice(2);
    if (selG >= 0) selG = -1; // the legend is hidden, so drop a group selection
    paint();
  }
  const isGroup = cmode === 'group', cl = $('cl');
  $('leg').hidden = $('lh').hidden = !isGroup;
  $('lgh').hidden = !isGroup || bgG < 0;
  cl.hidden = isGroup;
  updHidden();
  const bar = g => '<div class="bar" style="background:linear-gradient(90deg,' + g + ')"></div>';
  const ends = (a, b) => '<div class="s ends"><span>' + a + '</span><span>' + b + '</span></div>';
  if (cmode === 'cons') cl.innerHTML =
    bar('hsl(0,85%,55%),hsl(111,85%,55%),hsl(223,85%,55%)') + ends('Varied meanings', 'Consistent') +
    '<div class="s">How similar the word’s meaning is across a book’s usages.</div>';
  else if (cmode === 'year') cl.innerHTML =
    bar('hsl(238,80%,55%),hsl(133,80%,55%),hsl(29,80%,55%)') + ends(ymin, ymax) +
    '<div class="s">Grey = no author dates. Approximate author era, not publication year.</div>';
}

// ---------------------------------------------------------------- LoCC subclasses (drill-down)
// A LoCC class (e.g. "P") can be broken down by its subclass letters (PR, PS, PZ, ...).
// This is worked out here from each book's full LoCC codes (node.l = "PR; PZ"), so the
// notebook doesn't need to export it. A book with several codes uses its first code in that class.
const classLetter = i => (GR[LOCK].groups[i].match(/^([A-Z])\s+—/) || [])[1] || '';
function subOf(n, L) {
  const c = (n.l || '').split(';').map(s => s.trim().toUpperCase()).find(x => x[0] === L) || L;
  return (c.match(/^[A-Z]+/) || [L])[0];
}
const subName = s => s + ' — ' + (LOCC_SUB[s] || LOCC_SUB[s.slice(0, 2)] || 'subclass ' + s);

// returns null when the class has fewer than two subclasses in this dataset (e.g. E and F)
function buildDrill(gi) {
  const L = classLetter(gi), of0 = GR[LOCK].of;
  if (!L) return null;
  const subs = D.nodes.map((n, i) => of0[i] === gi ? subOf(n, L) : null);
  const cnt = {};
  subs.forEach(s => { if (s) cnt[s] = (cnt[s] || 0) + 1; });
  const order = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b));
  if (order.length < 2) return null;
  // more than 10 subclasses can't be told apart by colour: keep the 9 biggest, merge the rest
  const keep = order.length > 10 ? order.slice(0, 9) : order, rest = order.slice(keep.length);
  const groups = keep.map(subName);
  if (rest.length) groups.push('Other ' + L + ' subclasses (' + rest.slice(0, 6).join(', ') + (rest.length > 6 ? ', …' : '') + ')');
  const bg = groups.length;
  groups.push('Not in class ' + L);
  const idx = s => { const k = keep.indexOf(s); return k >= 0 ? k : bg - 1; };
  return {
    groups, bg, letter: L, label: 'LoCC subclass',
    title: GR[LOCK].groups[gi].replace(/\s*\(\d+\)$/, ''),
    of: subs.map(s => s ? idx(s) : bg),
  };
}

function drillInto(gi) {
  const g = buildDrill(gi); if (!g) return;
  const k = LOCK + ' › ' + g.letter;
  GR[k] = g;
  setGrouping(k);
}

// ---------------------------------------------------------------- grouping, legend, colours
const kLabel = () => GR[curK].label || curK; // the grouping's name as shown to the user

function setGrouping(k) {
  curK = k; GA = GR[k].of; GN = GR[k].groups; bgG = GR[k].bg ?? -1;
  hidden = new Set(); sel = -1; selG = -1; match = null; $('q').value = '';

  // header above the legend: a way back out of a LoCC subclass breakdown
  const H = $('lgh'), drilled = bgG >= 0;
  H.hidden = !drilled;
  if (drilled) {
    H.innerHTML = '<button id="lgb" title="Back to all LoCC classes">← All classes</button><b></b>';
    H.querySelector('b').textContent = GR[k].title;
    $('lgb').onclick = () => setGrouping(LOCK);
  }
  const canDrill = k === LOCK;
  $('lh').textContent = canDrill ? 'Click to highlight · › to break a class into subclasses · Shift-click to hide'
    : 'Click a group to highlight it · Shift-click to hide it';

  const L = $('leg'); L.innerHTML = ''; L.scrollTop = 0;
  const counts = new Array(GN.length).fill(0); GA.forEach(g => counts[g]++);
  GN.forEach((g, i) => {
    if (i === bgG) return;                    // books outside the class aren't a legend entry
    const el = document.createElement('div');
    el.dataset.g = i;
    el.title = 'Click: highlight · Shift-click: hide';
    el.innerHTML = '<i style="background:' + gc(i) + '"></i><span class="gn"></span><span class="gc">' + counts[i] + '</span>';
    el.children[1].textContent = g.replace(/\s*\(\d+\)$/, ''); // the count is shown on the right instead
    if (canDrill) {
      const b = document.createElement('button');
      b.className = 'dr'; b.textContent = '›';
      const sub = buildDrill(i);
      if (sub) {
        b.title = 'Break ' + classLetter(i) + ' down into ' + (sub.groups.length - 1) + ' subclasses';
        b.onclick = e => { e.stopPropagation(); drillInto(i); };
      } else { b.disabled = true; b.title = 'No subclasses in this dataset'; }
      el.appendChild(b);
    }
    el.onclick = e => {
      if (e.shiftKey) {                       // shift-click: hide / show this group
        hidden.has(i) ? hidden.delete(i) : hidden.add(i);
        if (selG === i) selG = -1;
      } else {                                // click: select the whole group
        selG = selG === i ? -1 : i;
        sel = -1; match = null; $('q').value = '';
      }
      paint();
    };
    L.appendChild(el);
  });
  paint();
}

// legend state: bold = selected group, faded = hidden group
function markLeg() {
  [...$('leg').children].forEach(el => {
    const k = +el.dataset.g;
    el.classList.toggle('on', k === selG);
    el.classList.toggle('off', hidden.has(k));
  });
  updHidden();
}

function updHidden() {
  const b = $('sa'), n = cmode === 'group' ? hidden.size : 0;
  b.hidden = !n;
  b.textContent = 'Show all groups (' + n + ' hidden)';
}

// hiding only applies while the legend is visible; books outside a drilled-into class count as hidden
const isHid = i => cmode === 'group' && (hidden.has(GA[i]) || GA[i] === bgG);

function hl() { // set of highlighted nodes, or null
  if (sel >= 0) { const s = new Set(onlySel ? [] : adj[sel]); s.add(sel); return s; }
  if (selG >= 0) { const s = new Set(); GA.forEach((g, i) => { if (g === selG) s.add(i); }); return s; }
  return match;
}

// all HSL colours are given in sRGB so they look the same as the CDN version
const gc = i => GN.length - (bgG >= 0 ? 1 : 0) > 10
  ? 'hsl(' + ((i * 137.5) % 360).toFixed(0) + ',' + (60 + (i % 3) * 12) + '%,' + (48 + (i % 2) * 10) + '%)'
  : PAL[i % PAL.length];
function yearCol(y) {
  if (y == null) return tmpC.set('#888888');
  const t = Math.max(0, Math.min(1, ymax > ymin ? (y - ymin) / (ymax - ymin) : 0.5));
  return tmpC.setHSL(0.66 - 0.58 * t, 0.8, 0.55, THREE.SRGBColorSpace);
}
function consCol(c) {
  const t = cmax > cmin ? (c - cmin) / (cmax - cmin) : 0.5;
  return tmpC.setHSL(0.62 * t, 0.85, 0.55, THREE.SRGBColorSpace);
}
// CSS colour of a node in the current colour mode (for dots in the panels)
function nodeCss(i) {
  if (cmode === 'group') return GA[i] === bgG ? cssVar('--node-dim') : gc(GA[i]);
  (cmode === 'cons' ? consCol(D.nodes[i].c) : yearCol(D.nodes[i].y));
  return '#' + tmpC.getHexString(THREE.SRGBColorSpace);
}

// greys for nodes pushed into the background; read from CSS so they follow light / dark mode
const cssVar = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const DIM_SCALE = 0.55, HID_SCALE = 0.35;  // size of unselected / hidden nodes relative to normal

function paint() {
  const h = hl(), dimC = cssVar('--node-dim') || '#cfd2d6', hidC = cssVar('--node-hid') || '#e4e5e7';
  for (let i = 0; i < N; i++) {
    // fade: 0 = normal, 1 = not part of the current selection, 2 = in a hidden group
    fade[i] = isHid(i) ? 2 : h && !h.has(i) ? 1 : 0;
    if (fade[i] === 2) tmpC.set(hidC);
    else if (fade[i] === 1) tmpC.set(dimC);
    else if (cmode === 'cons') consCol(D.nodes[i].c);
    else if (cmode === 'year') yearCol(D.nodes[i].y);
    else tmpC.set(gc(GA[i]));
    mesh.setColorAt(i, tmpC);
  }
  mesh.instanceColor.needsUpdate = true;
  lines.material.opacity = h ? 0.05 : 0.2;
  markLeg();
  updDock(h);
  if (hov >= 0) buildTip(hov); // keep the hover card's "click to…" hint in sync
}

// ---------------------------------------------------------------- hover card
function buildTip(i) {
  const n = D.nodes[i], t = $('tip'), au = fmtAuthor(n.a), ci = consInfo(n.c);
  const raw = n.r && n.r[curK], gl = GN[GA[i]].replace(/\s*\(\d+\)$/, '');
  let grp = gl === 'other' && raw ? 'Other (' + raw + ')' : gl;
  const g = GR[curK];
  if (g.letter && GA[i] !== bgG) grp = subName(subOf(n, g.letter)); // exact subclass, even inside "Other"
  const isLocc = curK === LOCK || g.letter;
  const codes = isLocc && n.l ? '<div class="tcodes">LoCC codes: ' + esc(n.l.split(';').map(s => s.trim()).join(', ')) + '</div>' : '';
  const near = (n.w || []).slice(0, 6).map(x => x[0]);
  const era = n.y != null ? ' · c. ' + n.y : '';
  t.innerHTML =
    '<div class="tg"><i style="background:' + nodeCss(i) + '"></i>' + esc(kLabel()) + ': ' + esc(grp) + '</div>' + codes +
    '<div class="tt">' + esc(n.t) + '</div>' +
    '<div class="ta">' + esc(au.name) + (au.dates ? ' <span>(' + esc(au.dates) + ')</span>' : era) + '</div>' +
    '<div class="tm">' +
      '<div><span class="k">Usages</span><b>' + n.n + '</b></div>' +
      '<div><span class="k">Meaning</span><b>' + ci.label + '</b>' +
        '<span class="meter"><span style="left:' + (ci.t * 100).toFixed(0) + '%"></span></span></div>' +
    '</div>' +
    '<div class="k">Typical sentence</div>' +
    '<blockquote>' + hlText(n.s, new Set(near)) + '</blockquote>' +
    (near.length ? '<div class="k">Words that appear nearby</div><div class="tags">'
      + near.map(w => '<span class="tag">' + esc(w) + '</span>').join('') + '</div>' : '') +
    '<div class="hint">' + (i === sel ? 'Click to deselect' : 'Click to see this book and its closest neighbours') + '</div>';
}

function placeTip(x, y) {
  const t = $('tip'), w = t.offsetWidth, h = t.offsetHeight, pad = 16;
  let L = x + pad, T = y + pad;
  if (L + w > innerWidth - 8) L = x - pad - w;          // flip to the left of the cursor
  if (T + h > innerHeight - dockH - 8) T = y - pad - h; // flip above the cursor
  t.style.left = Math.max(8, L) + 'px';
  t.style.top = Math.max(tabsH() + 8, T) + 'px';
}

// ---------------------------------------------------------------- selection panel (bottom dock)

// top-n words of a field ('w' = nearby words, 'm' = substitutes), summed over the given books
function topW(ids, k, n) {
  const m = {};
  ids.forEach(i => (D.nodes[i][k] || []).forEach(([w, s]) => m[w] = (m[w] || 0) + s));
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}

// open / close the dock; the 3D canvas shrinks to make room
function setDock(open) {
  const h = open ? Math.round(Math.min(innerHeight * 0.42, 400)) : 0;
  if (h === dockH) return;
  dockH = h;
  $('dock').style.display = open ? 'flex' : 'none';
  document.documentElement.style.setProperty('--dock', h + 'px');
  resize();
}

// the word just before and just after the target in a sentence
function neighbours(s) {
  if (!TW) return null;
  const ws = s.split(/[^A-Za-z]+/).filter(Boolean).map(w => w.toLowerCase());
  const k = ws.indexOf(TW);
  return k < 0 ? null : { a: ws[k - 1], b: ws[k + 1] };
}

function renderRows() {
  const f = $('df').value.trim().toLowerCase();
  const rows = f ? dkRows.filter(r => r[1].toLowerCase().includes(f)) : dkRows;
  const shown = rows.slice(0, 300);

  $('dc').innerHTML = (rows.length > 300 ? 'Showing 300 of ' + rows.length : rows.length) + ' sentence' + (rows.length === 1 ? '' : 's')
    + (f ? ' containing “' + esc(f) + '” <button class="lnk" id="dfx">clear filter</button>' : '')
    + '<span class="key">' + (TW ? '<mark class="t">' + esc(TW) + '</mark> the word' : '')
    + '<mark class="a">word</mark> often found nearby</span>';
  if (f) $('dfx').onclick = () => { $('df').value = ''; renderRows(); };

  let html = '';
  shown.forEach(([i, s]) => {
    const n = D.nodes[i], au = fmtAuthor(n.a);
    html += '<div class="r' + (i === sel ? ' me' : '') + '"><div class="st">' + hlText(s, dkA) + '</div>'
      + '<div class="meta"><i style="background:' + nodeCss(i) + '"></i>'
      + (i === sel ? '<b>' + esc(n.t) + '</b><span class="badge">selected</span>'
        : '<button class="lnk" data-i="' + i + '" title="Select this book">' + esc(n.t) + '</button>')
      + ' <span>· ' + esc(au.name) + '</span></div></div>';
  });
  $('dl').innerHTML = html || '<div class="empty">No sentences match this filter.</div>';

  // chips light up when they are the active filter
  $('dw').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.f === f));
}

function updDock(h) {
  if (!h || !h.size) { setDock(false); lastKey = ''; return; }
  $('ol').hidden = sel < 0;
  if (sel < 0) onlySel = false;
  $('os0').setAttribute('aria-pressed', !onlySel);
  $('os1').setAttribute('aria-pressed', onlySel);

  // only rebuild the list when the selection really changed (keeps filter text and scroll)
  const key = (selG >= 0 ? 'g' + selG : sel >= 0 ? 'n' + sel : 'm' + h.size + ':' + [...h].slice(0, 20).join(','))
    + '|' + curK + '|' + onlySel + '|' + cmode;
  setDock(true);
  if (key === lastKey) return;
  lastKey = key;

  let ids = [...h];
  if (sel >= 0) ids.sort((a, b) => (b === sel) - (a === sel)); // the selected book first

  dkRows = [];
  ids.forEach(i => (D.nodes[i].ss || [D.nodes[i].s]).forEach(s => dkRows.push([i, s])));

  const nw = topW(ids, 'w', 12), ms = topW(ids, 'm', 10);
  dkA = new Set(nw);

  // most common "word + target" and "target + word" pairs in the selection
  const bg = {};
  dkRows.forEach(([, s]) => {
    const p = neighbours(s); if (!p) return;
    if (p.a) bg[p.a + ' ' + TW] = (bg[p.a + ' ' + TW] || 0) + 1;
    if (p.b) bg[TW + ' ' + p.b] = (bg[TW + ' ' + p.b] || 0) + 1;
  });
  const ph = Object.entries(bg).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);

  // header: what kind of selection this is, its name and a one-line summary
  const nb = sel >= 0 ? adj[sel].size : 0;
  let kind, title, sub;
  if (sel >= 0) {
    const n = D.nodes[sel], au = fmtAuthor(n.a);
    kind = 'Book'; title = n.t;
    sub = au.name + (au.dates ? ' (' + au.dates + ')' : '') + ' · ' + n.n + ' usages · ' + consInfo(n.c).label.toLowerCase();
  } else if (selG >= 0) {
    kind = 'Group'; title = GN[selG].replace(/\s*\(\d+\)$/, '');
    sub = kLabel() + ' · ' + ids.length + ' books';
  } else {
    kind = 'Search'; title = '“' + $('q').value.trim() + '”';
    sub = ids.length + ' matching book' + (ids.length === 1 ? '' : 's');
  }
  $('dk').textContent = kind;
  $('dk').style.background = sel >= 0 ? nodeCss(sel) : selG >= 0 ? gc(selG) : '';
  $('dt').textContent = title;
  $('ds').textContent = sub;
  $('os0').textContent = 'With ' + nb + ' neighbour' + (nb === 1 ? '' : 's');

  // sidebar: word lists
  const w = $('dw'); w.innerHTML = '';
  const add = (label, help, items, click) => {
    if (!items.length) return;
    const g = document.createElement('div'); g.className = 'grp';
    g.innerHTML = '<div class="lbl"></div><div class="s"></div><div class="tags"></div>';
    g.children[0].textContent = label;
    g.children[1].textContent = help;
    items.forEach(([t, c]) => {
      const e = document.createElement(click ? 'button' : 'span');
      e.className = click ? 'tag chip' : 'tag';
      e.textContent = t;
      if (c) { const k = document.createElement('small'); k.textContent = c; e.append(' ', k); }
      if (click) {
        e.dataset.f = t;
        e.title = 'Show only sentences containing “' + t + '”';
        e.onclick = () => { $('df').value = $('df').value === t ? '' : t; renderRows(); };
      }
      g.children[2].appendChild(e);
    });
    w.appendChild(g);
  };
  add('Words nearby', 'Click one to filter the sentences', nw.map(x => [x, '']), true);
  add('Common phrases', 'How often each pairing appears', ph, true);
  add('Similar meanings', 'Words the language model could swap in' + (TW ? ' for “' + TW + '”' : ''), ms.map(x => [x, '']), false);

  $('df').value = '';
  $('dl').scrollTop = 0;
  renderRows();
}

function clearSel() { sel = -1; selG = -1; match = null; onlySel = false; $('q').value = ''; paint(); }

function render() {
  for (let i = 0; i < N; i++) {
    dummy.position.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const k = i === sel ? 1.8 : fade[i] === 2 ? HID_SCALE : fade[i] === 1 ? DIM_SCALE : 1;
    dummy.scale.setScalar(rad[i] * sizeK * k * (i === hov ? 1.4 : 1));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  const a = lines.geometry.attributes.position.array;
  for (let e = 0; e < E; e++) {
    const i = edges[e][0] * 3, j = edges[e][1] * 3;
    for (let k = 0; k < 3; k++) { a[e * 6 + k] = pos[i + k]; a[e * 6 + 3 + k] = pos[j + k]; }
  }
  lines.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- force simulation
function tick() {
  const full = N <= 1500, Sn = full ? N : 40, k = full ? 1 : N / 40, RP = 60 * spread ** 3;
  for (let i = 0; i < N; i++) {
    const ix = i * 3;
    let fx = -pos[ix] * 0.01, fy = -pos[ix + 1] * 0.01, fz = -pos[ix + 2] * 0.01; // gravity
    for (let s = 0; s < Sn; s++) {                                                  // repulsion
      const j = full ? s : (Math.random() * N) | 0;
      if (j === i) continue;
      const dx = pos[ix] - pos[j * 3], dy = pos[ix + 1] - pos[j * 3 + 1], dz = pos[ix + 2] - pos[j * 3 + 2];
      const r2 = dx * dx + dy * dy + dz * dz + 4, f = k * RP / (r2 * Math.sqrt(r2));
      fx += dx * f; fy += dy * f; fz += dz * f;
    }
    vel[ix] += fx * alpha; vel[ix + 1] += fy * alpha; vel[ix + 2] += fz * alpha;
  }
  for (let e = 0; e < E; e++) {                                                     // springs
    const i = edges[e][0] * 3, j = edges[e][1] * 3, sim = edges[e][2];
    const dx = pos[j] - pos[i], dy = pos[j + 1] - pos[i + 1], dz = pos[j + 2] - pos[i + 2];
    const r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-3;
    const f = 0.04 * (r - (12 + 60 * (1 - sim)) * spread) / r * alpha;
    vel[i] += dx * f; vel[i + 1] += dy * f; vel[i + 2] += dz * f;
    vel[j] -= dx * f; vel[j + 1] -= dy * f; vel[j + 2] -= dz * f;
  }
  for (let q = 0; q < N * 3; q++) { vel[q] *= 0.8; pos[q] += Math.max(-10, Math.min(10, vel[q])); }
  alpha *= 0.993;
}

// ---------------------------------------------------------------- interaction
function pick(x, y) {
  if (!D) return -1;
  const rc = $('c').getBoundingClientRect(); // canvas sits below the tabs and above the dock
  x -= rc.left; y -= rc.top;
  const W = rc.width, H = rc.height;
  let best = -1, bd = 1e9;
  for (let i = 0; i < N; i++) {
    tmpV.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).project(Cam);
    if (tmpV.z > 1) continue;
    const dx = (tmpV.x + 1) / 2 * W - x, dy = (1 - tmpV.y) / 2 * H - y, d = dx * dx + dy * dy;
    if (d < bd && d < Math.max(100, (rad[i] * 3) ** 2) && !isHid(i)) { bd = d; best = i; }
  }
  return best;
}

let down = null;
$('c').addEventListener('pointermove', ev => {
  const i = pick(ev.clientX, ev.clientY), t = $('tip');
  $('c').style.cursor = i >= 0 ? 'pointer' : '';
  if (i < 0) { hov = -1; t.style.display = 'none'; return; }
  if (i !== hov) { hov = i; buildTip(i); t.style.display = 'block'; }
  placeTip(ev.clientX, ev.clientY);
});
$('c').addEventListener('pointerleave', () => { hov = -1; $('tip').style.display = 'none'; });
$('c').addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
$('c').addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
  const i = pick(e.clientX, e.clientY);
  sel = (i === sel) ? -1 : i;
  selG = -1; onlySel = false;
  paint();
});

$('q').oninput = e => {
  const v = e.target.value.trim().toLowerCase();
  sel = -1; selG = -1;
  match = v ? new Set(D.nodes.map((n, i) => (n.t + ' ' + n.a).toLowerCase().includes(v) ? i : -1).filter(i => i >= 0)) : null;
  paint();
};
$('re').onclick = () => { alpha = 1; };
$('cb').onchange = e => setColour(e.target.value);
$('sa').onclick = () => { hidden.clear(); paint(); };
$('sp').oninput = e => { spread = +e.target.value; alpha = Math.max(alpha, 0.6); };
$('sz').oninput = e => { sizeK = +e.target.value; };
$('ed').onclick = () => {
  showE = !showE; lines.visible = showE;
  $('ed').textContent = 'Edges: ' + (showE ? 'on' : 'off');
  $('ed').setAttribute('aria-pressed', showE);
};

// selection panel controls
$('dx').onclick = clearSel;
$('os0').onclick = () => { onlySel = false; paint(); };
$('os1').onclick = () => { onlySel = true; paint(); };
$('df').oninput = renderRows;
$('dl').onclick = e => {                  // click a book title in the list to select that book
  const b = e.target.closest('[data-i]');
  if (!b) return;
  sel = +b.dataset.i; selG = -1; match = null; onlySel = false; $('q').value = '';
  paint();
};
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('lb').hidden) { $('lb').hidden = true; return; }
  if (tab === 'graph' && document.activeElement.tagName !== 'INPUT') clearSel();
});

// ---------------------------------------------------------------- tabs
let tab = 'graph';
function setTab(t) {
  tab = t;
  document.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  $('v-graph').hidden = t !== 'graph';
  $('v-emb').hidden = t !== 'emb';
  $('tip').style.display = 'none'; hov = -1;
  if (t === 'graph') resize();
  if (t === 'emb') buildFigures();
  history.replaceState(null, '', t === 'graph' ? location.pathname + location.search
    : '#emb' + (curWord ? '/' + encodeURIComponent(curWord) : ''));
}
document.querySelectorAll('[role=tab]').forEach(b => b.onclick = () => setTab(b.dataset.tab));

// ---------------------------------------------------------------- 2nd tab: projections by word
// Figures are found by file name in public/data/target_words_dim_reduction/ (or a folder whose name
// starts with that, e.g. target_words_dim_reduction_sample/):
//   preview_<word>_L12_umap.html, preview_<word>_L6_umap.html, preview_<word>_Lbow_umap.html,
//   projections_3d_<word>.html
// projection_quality.csv (same folder) gives each word's category and the projection-quality table.
const WFIG_DIR = (OTHER_FILES.map(f => f.match(/^target_words_dim_reduction[^/]*\//)).find(Boolean) || ['target_words_dim_reduction/'])[0];
const CATS = {
  homonym:  { title: 'Homonyms', help: 'unrelated meanings that share a spelling, e.g. river bank / bank account' },
  polysemy: { title: 'Polysemous words', help: 'several related meanings, e.g. light from the sun / light as in not heavy' },
  control:  { title: 'Controls', help: 'one main meaning, for comparison' },
  other:    { title: 'Other words', help: '' },
};
const FIG_KINDS = [                        // display order; group 1 of `re` is the word
  { re: /^preview_(.+)_L12_umap\.html$/i, title: 'UMAP · last layer (12)',
    caption: w => `One point per book: its average use of “${w}” in the model’s final layer, coloured by LoCC class.` },
  { re: /^preview_(.+)_L6_umap\.html$/i, title: 'UMAP · DistilBERT, last layer (6)',
    caption: () => 'The same books in DistilBERT, a smaller 6-layer version of BERT, at its final layer. Compare with the 12-layer model to see whether a smaller model groups the books the same way.' },
  { re: /^preview_(.+)_Lbow_umap\.html$/i, title: 'UMAP · bag-of-words baseline',
    caption: w => `No neural network: built only from the words that appear near “${w}”. Any structure here comes from vocabulary alone.` },
  { re: /^projections_3d_(.+)\.html$/i, title: 'PCA, UMAP and t-SNE in 3D', detectModel: true,
    caption: () => 'Switch method with the menu at the top left of the plot. PCA keeps large distances; UMAP and t-SNE keep local neighbourhoods only.' },
];

const WORD_FIGS = {};                      // word -> [{ file, kind }]
OTHER_FILES.filter(f => f.startsWith(WFIG_DIR)).forEach(f => {
  const name = f.slice(WFIG_DIR.length);
  FIG_KINDS.forEach((k, ki) => {
    const m = name.match(k.re);
    if (m) (WORD_FIGS[m[1].toLowerCase()] ||= []).push({ file: 'data/' + f, kind: ki });
  });
});
const QUALITY_FILE = OTHER_FILES.find(f => /projection_quality\.csv$/i.test(f));

function parseCSV(text) {                  // simple CSV: no quoted commas in these files
  const [head, ...rows] = text.trim().split(/\r?\n/);
  const keys = head.split(',');
  return rows.map(r => { const v = r.split(','); return Object.fromEntries(keys.map((k, i) => [k, v[i] ?? ''])); });
}

let curWord = '', lastGraphWord = '', QUALITY = null, CAT_OF = {}, figsBuilt = false;

async function buildFigures() {
  if (!figsBuilt) {
    figsBuilt = true;
    if (QUALITY_FILE) {
      try {
        const r = await fetch(import.meta.env.BASE_URL + 'data/' + QUALITY_FILE);
        if (r.ok) QUALITY = parseCSV(await r.text());
      } catch { /* the table is optional */ }
      (QUALITY || []).forEach(q => { if (q.word && q.category) CAT_OF[q.word.toLowerCase()] = q.category; });
    }
    buildWordPicker();
    buildExtraFigures();
  }
  const words = Object.keys(WORD_FIGS);
  if (!words.length) {
    $('wsel').innerHTML = '<p class="intro">No figures found. Put them in <code>public/data/' + WFIG_DIR + '</code>.</p>';
    return;
  }
  // first visit: the word from the link, else the graph's word; afterwards follow the graph when its word changes
  const fromHash = decodeURIComponent((location.hash.match(/^#emb\/(.+)$/) || [])[1] || '').toLowerCase();
  const graphWord = (TW || '').toLowerCase();
  let w = curWord;
  if (!w) w = WORD_FIGS[fromHash] ? fromHash : WORD_FIGS[graphWord] ? graphWord : words.sort()[0];
  else if (graphWord !== lastGraphWord && WORD_FIGS[graphWord]) w = graphWord;
  lastGraphWord = graphWord;
  if (w !== curWord) selectWord(w);
}

function buildWordPicker() {
  const box = $('wgroups'); box.innerHTML = '';
  const byCat = {};
  Object.keys(WORD_FIGS).sort().forEach(w => (byCat[CAT_OF[w] in CATS ? CAT_OF[w] : 'other'] ||= []).push(w));
  Object.keys(CATS).filter(c => byCat[c]).forEach(c => {
    const g = document.createElement('div');
    g.className = 'wgroup';
    g.innerHTML = '<div class="wgh"><b></b> <span class="s"></span></div><div class="wchips"></div>';
    g.querySelector('b').textContent = CATS[c].title;
    g.querySelector('.s').textContent = CATS[c].help;
    byCat[c].forEach(w => {
      const b = document.createElement('button');
      b.className = 'wchip'; b.dataset.w = w; b.textContent = w;
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => selectWord(w);
      g.querySelector('.wchips').appendChild(b);
    });
    box.appendChild(g);
  });
  const q = $('wq');
  q.oninput = () => {                      // hide words (and empty groups) that don't match
    const v = q.value.trim().toLowerCase();
    box.querySelectorAll('.wgroup').forEach(g => {
      let any = false;
      g.querySelectorAll('.wchip').forEach(b => { const ok = b.dataset.w.includes(v); b.hidden = !ok; any ||= ok; });
      g.hidden = !any;
    });
  };
  q.onkeydown = e => {
    if (e.key === 'Enter') { const b = box.querySelector('.wchip:not([hidden])'); if (b) { b.click(); q.value = ''; q.oninput(); } }
    if (e.key === 'Escape') { q.value = ''; q.oninput(); }
  };
}

function selectWord(w) {
  curWord = w;
  document.querySelectorAll('.wchip').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === w));
  const cat = CAT_OF[w] in CATS ? CAT_OF[w] : 'other';
  const inGraph = [...facetEl.word.options].some(o => o.value === w);
  $('wsel').innerHTML = '<h2></h2>' + (cat !== 'other' ? '<span class="wcat"></span>' : '')
    + (inGraph ? '<button id="wgo">Explore “' + esc(w) + '” in the 3D graph →</button>' : '');
  $('wsel').querySelector('h2').textContent = '“' + w + '”';
  if (cat !== 'other') $('wsel').querySelector('.wcat').textContent = CATS[cat].title.replace(/s$/, '') + ': ' + CATS[cat].help;
  if (inGraph) $('wgo').onclick = () => {   // open this word's dataset (same model / layer if possible)
    const fw = facetEl.word;
    if (fw.value !== w) { fw.value = w; fw.onchange({ target: fw }); }
    setTab('graph');
  };

  const grid = $('figs'); grid.innerHTML = '';
  WORD_FIGS[w].slice().sort((a, b) => a.kind - b.kind).forEach(({ file, kind }) => {
    const k = FIG_KINDS[kind];
    const card = figCard({ title: k.title, caption: k.caption(w), file, known: true, wide: false });
    if (k.detectModel) {                   // these files hold one model each: read which from the plot's menu
      fetch(import.meta.env.BASE_URL + file).then(r => r.text()).then(t => {
        const m = t.match(/"label":"([^"\\]+)(?:\\u002f|\/)/);
        if (m && curWord === w) card.querySelector('b').textContent = k.title + ' · ' + modelLabel(m[1].trim());
      }).catch(() => {});
    }
    grid.appendChild(card);
  });
  renderQuality(w);
  if (tab === 'emb') history.replaceState(null, '', '#emb/' + encodeURIComponent(w));
}

// how faithfully each projection keeps the structure of the full space, for this word
function renderQuality(w) {
  const box = $('wqual');
  const rows = (QUALITY || []).filter(q => q.word.toLowerCase() === w);
  box.hidden = !rows.length;
  if (!rows.length) return;
  const METHOD = { pca: 'PCA', tsne: 't-SNE', umap: 'UMAP' };
  rows.sort((a, b) => modelRank(a.model) - modelRank(b.model) || layerNum(+a.layer || 'bow') - layerNum(+b.layer || 'bow')
    || a.method.localeCompare(b.method) || a.ndim - b.ndim);
  const cell = v => {
    const x = parseFloat(v);
    return isNaN(x) ? '<td>–</td>' : '<td style="background:rgba(74,144,226,' + (Math.max(0, x) * 0.35).toFixed(2) + ')">' + x.toFixed(2) + '</td>';
  };
  box.querySelector('.qt').innerHTML = '<table><thead><tr><th>Model</th><th>Layer</th><th>Method</th>'
    + '<th title="Points that look close in the plot really are close (1 = always)">Trust&shy;worthiness</th>'
    + '<th title="Points that are close in the full space stay close in the plot">Continuity</th>'
    + '<th title="Share of each point\'s 10 true nearest neighbours that are also its 10 nearest in the plot">10-NN kept</th>'
    + '<th title="Correlation between distances in the plot and in the full space">Distance corr.</th></tr></thead><tbody>'
    + rows.map(q => '<tr><td>' + esc(modelLabel(q.model)) + '</td><td>' + esc(q.layer === 'bow' ? '–' : q.layer) + '</td><td>'
      + (METHOD[q.method] || esc(q.method)) + ' ' + esc(q.ndim) + 'D</td>'
      + cell(q.trust_k10) + cell(q.cont_k10) + cell(q.knn_overlap_k10) + cell(q.dist_corr) + '</tr>').join('')
    + '</tbody></table>';
}

// anything listed in figures.js, shown below the word figures
function buildExtraFigures() {
  const root = $('extra'); root.innerHTML = '';
  [...new Set(FIGURES.map(f => f.section || 'Other figures'))].forEach(name => {
    const sec = document.createElement('section');
    const h = document.createElement('h2'); h.textContent = name; sec.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'grid';
    FIGURES.filter(f => (f.section || 'Other figures') === name).forEach(f => grid.appendChild(figCard(f)));
    sec.appendChild(grid);
    root.appendChild(sec);
  });
}

function figCard(f) {
  const fig = document.createElement('figure');
  fig.innerHTML = '<div class="media"></div><figcaption><b></b><span></span></figcaption>';
  fig.querySelector('b').textContent = f.title;
  fig.querySelector('figcaption span').textContent = f.caption || '';
  const media = fig.querySelector('.media'), url = import.meta.env.BASE_URL + f.file;
  const missing = () => {
    media.className = 'media missing';
    media.innerHTML = '<div><b>Not added yet</b><span>Save the figure as</span><code></code></div>';
    media.querySelector('code').textContent = 'public/' + f.file;
  };

  if (/\.html?$/i.test(f.file)) {
    if (f.wide !== false) fig.classList.add('wide');   // interactive plots get the full row unless told otherwise
    const embed = () => {
      const fr = document.createElement('iframe');
      fr.src = url; fr.loading = 'lazy'; fr.title = f.title;
      media.appendChild(fr);
    };
    if (f.known) embed();                  // listed from disk, so it exists
    else {
      // the dev server answers unknown paths with this app's own index.html, so check before embedding
      fetch(url).then(r => r.ok ? r.text() : '').then(txt => {
        if (!txt || txt.includes('id="v-graph"')) return missing();
        embed();
      }).catch(missing);
    }
  } else {
    const img = new Image();
    img.alt = f.title; img.loading = 'lazy'; img.src = url;
    img.onerror = missing;
    img.onclick = () => {                     // click to enlarge
      const lb = $('lb');
      lb.querySelector('img').src = url;
      lb.querySelector('.cap').textContent = f.title + (f.caption ? ' — ' + f.caption : '');
      lb.hidden = false;
    };
    media.appendChild(img);
  }
  return fig;
}
$('lb').onclick = () => { $('lb').hidden = true; };

// deferred until the whole module (including the dataset code below) has been set up
if (/^#emb(\/|$)/.test(location.hash)) queueMicrotask(() => setTab('emb'));

// ---------------------------------------------------------------- datasets
// Every .json under public/data/ (subfolders too). A file name is split on "_" and its parts are
// recognised in any order, so both export formats work:
//   <word>_<model>_layer<N>_<N>nodes.json   e.g. bank_roberta-base_layer6_1842nodes.json
//   <word>_layer<N>_<N>nodes_<model>.json   e.g. light_layer12_20000nodes_bert.json
// "layerbow" marks the bag-of-words baseline, which has no layers.
const MODEL_INFO = {                       // display name and number of layers, in menu order
  'bert-base-uncased':        { label: 'BERT base', layers: 12 },
  'roberta-base':             { label: 'RoBERTa base', layers: 12 },
  'distilbert-base-uncased':  { label: 'DistilBERT', layers: 6 },
  'gpt2':                     { label: 'GPT-2', layers: 12 },
  'bert-base-uncased-RANDOM': { label: 'BERT random (baseline)', layers: 12 },
  'bow-tfidf':                { label: 'Bag of words (baseline)', layers: 0 },
};
const MODEL_ORDER = Object.keys(MODEL_INFO);
const modelLabel = m => MODEL_INFO[m]?.label || m || 'unknown model';
const modelRank = m => { const k = MODEL_ORDER.indexOf(m); return k < 0 ? 99 : k; };
const layerLabel = l => l === 'bow' ? 'no layers' : l == null ? 'layer ?' : 'layer ' + l;
const layerNum = l => l === 'bow' ? 99 : l ?? -1;

const parsed = new Map();
function parseName(file) {
  if (parsed.has(file)) return parsed.get(file);
  const parts = file.replace(/^.*\//, '').replace(/\.json$/i, '').split('_');
  const p = { file, word: parts[0] || '', model: '', layer: null, nodes: null };
  const rest = [];
  parts.slice(1).forEach(t => {
    let m;
    if ((m = t.match(/^layer(\d+|bow)$/i))) p.layer = /\d/.test(m[1]) ? +m[1] : 'bow';
    else if ((m = t.match(/^(\d+)nodes$/i))) p.nodes = +m[1];
    else rest.push(t);
  });
  p.model = rest.join('_');
  p.ok = p.layer != null && p.nodes != null;
  // what the search box matches against
  p.search = [p.word, p.model, modelLabel(p.model), p.layer === 'bow' ? 'bow' : 'layer' + p.layer + ' l' + p.layer,
              p.nodes + 'nodes', p.nodes].join(' ').toLowerCase();
  parsed.set(file, p);
  return p;
}

// word, then model (in MODEL_INFO order), then layer, then node count
const ORDER = (a, b) => {
  const p = parseName(a), q = parseName(b);
  return p.word.localeCompare(q.word) || modelRank(p.model) - modelRank(q.model) || p.model.localeCompare(q.model)
    || layerNum(p.layer) - layerNum(q.layer) || (p.nodes ?? 0) - (q.nodes ?? 0) || a.localeCompare(b);
};

let FILES = [], current = '';

// ---- the four linked dropdowns: each lists only what exists given the ones before it
const FACETS = ['word', 'model', 'layer', 'nodes'];
const facetEl = { word: $('fw'), model: $('fm'), layer: $('fl'), nodes: $('fn') };
const key = v => String(v);
const FACET_SORT = {
  word: (a, b) => a.localeCompare(b),
  model: (a, b) => modelRank(a) - modelRank(b) || a.localeCompare(b),
  layer: (a, b) => layerNum(a) - layerNum(b),
  nodes: (a, b) => a - b,
};

function buildFacets() {
  const p = parseName(current);
  let pool = FILES.map(parseName).filter(q => q.ok);
  FACETS.forEach(k => {
    const s = facetEl[k], vals = [...new Set(pool.map(q => q[k]))].sort(FACET_SORT[k]);
    const n = MODEL_INFO[p.model]?.layers;
    s.innerHTML = '';
    vals.forEach(v => s.add(new Option(
      k === 'model' ? modelLabel(v)
        : k === 'layer' ? (v === 'bow' ? 'none' : n ? v + ' of ' + n : String(v))
        : k === 'nodes' ? v.toLocaleString() : v,
      key(v))));
    s.value = key(p[k]);
    s.disabled = vals.length < 2;
    pool = pool.filter(q => key(q[k]) === key(p[k]));
  });
}

// Changing one dropdown opens the dataset with that value that keeps as much of the
// current choice as possible (word matters most, then model, then layer, then nodes).
// Switching model keeps the same relative depth, e.g. BERT layer 12 -> DistilBERT layer 6.
const depth = q => typeof q.layer === 'number' ? q.layer / (MODEL_INFO[q.model]?.layers || 12) : null;
FACETS.forEach(k => facetEl[k].onchange = e => {
  const p = parseName(current), want = e.target.value;
  let best = null, bestScore = -Infinity;
  FILES.forEach(f => {
    const q = parseName(f);
    if (!q.ok || key(q[k]) !== want) return;
    let s = 0;
    FACETS.forEach((o, oi) => { if (o !== k && key(q[o]) === key(p[o])) s += 8 >> oi; });
    if (depth(q) != null && depth(p) != null) s -= Math.abs(depth(q) - depth(p)) * 0.5;
    if (p.nodes) s -= Math.abs(q.nodes - p.nodes) / Math.max(q.nodes, p.nodes) * 0.1;
    if (s > bestScore) { bestScore = s; best = f; }
  });
  if (best) openDataset(best);
});

// ---- the search box: every typed term must appear in the dataset's word / model / layer / nodes
const dsq = $('dsq'), dsl = $('dsl'), MAX_HITS = 80;
let hits = [], hitIdx = 0;

function runSearch() {
  const terms = dsq.value.toLowerCase().split(/\s+/).filter(Boolean);
  hits = FILES.filter(f => terms.every(t => parseName(f).search.includes(t)));
  hitIdx = Math.max(0, hits.indexOf(current));
  if (hitIdx >= MAX_HITS) hitIdx = 0;
  dsl.innerHTML = hits.slice(0, MAX_HITS).map((f, i) => {
    const p = parseName(f);
    const sub = p.ok ? modelLabel(p.model) + ' · ' + layerLabel(p.layer) + ' · ' + p.nodes.toLocaleString() + ' nodes' : f;
    return '<div class="opt' + (i === hitIdx ? ' hi' : '') + (f === current ? ' cur' : '') + '" role="option" data-f="'
      + esc(f) + '"><b>' + esc(p.word || f) + '</b><span>' + esc(sub) + '</span></div>';
  }).join('')
    + (hits.length > MAX_HITS ? '<div class="more">' + (hits.length - MAX_HITS) + ' more: keep typing to narrow it down</div>' : '')
    + (!hits.length ? '<div class="more">No dataset matches “' + esc(dsq.value.trim()) + '”</div>' : '');
  dsl.hidden = false;
  dsq.setAttribute('aria-expanded', 'true');
  dsl.querySelector('.hi')?.scrollIntoView({ block: 'nearest' });
}
function closeSearch() { dsl.hidden = true; dsq.setAttribute('aria-expanded', 'false'); }
function pickHit(f) { dsq.value = ''; closeSearch(); dsq.blur(); openDataset(f); }
function moveHit(d) {
  const opts = dsl.querySelectorAll('.opt');
  if (!opts.length) return;
  opts[hitIdx]?.classList.remove('hi');
  hitIdx = (hitIdx + d + opts.length) % opts.length;
  opts[hitIdx].classList.add('hi');
  opts[hitIdx].scrollIntoView({ block: 'nearest' });
}
dsq.oninput = runSearch;
dsq.onfocus = runSearch;
dsq.onblur = () => setTimeout(closeSearch, 150);
dsq.onkeydown = e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); moveHit(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveHit(-1); }
  else if (e.key === 'Enter') { e.preventDefault(); if (hits[hitIdx]) pickHit(hits[hitIdx]); }
  else if (e.key === 'Escape') { dsq.value = ''; closeSearch(); dsq.blur(); }
};
dsl.onmousedown = e => {                   // mousedown fires before the input loses focus
  const o = e.target.closest('[data-f]');
  if (o) { e.preventDefault(); pickHit(o.dataset.f); }
};

// called by load(): sync the dropdowns and say what the layer means
function showInfo(file) {
  current = file;
  buildFacets();
  const p = parseName(file), n = MODEL_INFO[p.model]?.layers;
  $('dinfo').textContent = !p.ok ? file
    : p.layer === 'bow' ? 'Baseline: counts the words near “' + p.word + '”, no neural network.'
    : (p.model.endsWith('RANDOM') ? 'Baseline: BERT with untrained weights. ' : '')
      + (n ? 'Layer ' + p.layer + ' of ' + n + ' (' + Math.round(p.layer / n * 100) + '% of the way through the model)' : '');
}

// keep the last few datasets in memory, so switching back is instant (the files are large)
const cache = new Map(), CACHE_MAX = 6;
let loadTicket = 0;
async function openDataset(file) {
  const ticket = ++loadTicket;
  $('dsec').classList.add('loading');
  $('stats').textContent = 'Loading ' + file.replace(/^.*\//, '') + '…';
  try {
    let d = cache.get(file);
    if (d) cache.delete(file);             // re-insert below = most recently used
    else {
      const res = await fetch(import.meta.env.BASE_URL + 'data/' + file);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      d = await res.json();
    }
    cache.set(file, d);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    if (ticket !== loadTicket) return false; // a newer choice was made while this one loaded
    load(d, file);
    const u = new URL(location.href); u.searchParams.set('data', file);
    history.replaceState(null, '', u);
    return true;
  } catch (err) {
    if (ticket === loadTicket)
      $('stats').textContent = 'Could not load ' + file + ' (' + err.message + '). Is it in public/data/?';
    return false;
  } finally {
    if (ticket === loadTicket) $('dsec').classList.remove('loading');
  }
}

// ---------------------------------------------------------------- start
async function boot() {
  FILES = [...DATASETS].sort(ORDER);
  // ?data=<path>.json opens a specific file (kept up to date when you switch, so links can be shared)
  const asked = (new URLSearchParams(location.search).get('data') || '').replace(/^data\//, '');
  if (asked && !FILES.includes(asked)) FILES.push(asked);
  $('dcount').textContent = FILES.length.toLocaleString() + ' dataset' + (FILES.length === 1 ? '' : 's');
  // default: "light" (or "bank" in the sample data), BERT base, last layer, if it exists
  const bert12 = w => FILES.find(f => { const p = parseName(f); return p.word === w && p.model === 'bert-base-uncased' && p.layer === 12; });
  const first = asked || bert12('light') || bert12('bank') || FILES[0];
  if (!first) { $('stats').textContent = 'No datasets found. Put .json files in public/data/.'; return; }
  current = first;
  buildFacets();
  if (!await openDataset(first)) return;

  // the theme can change while the page is open; the grey of faded nodes comes from CSS
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => D && paint());

  (function loop() {
    requestAnimationFrame(loop);
    if (tab !== 'graph') return;      // nothing to draw while another tab is open
    if (alpha > 0.02) tick();
    render();
    controls.update();
    R.render(S, Cam);
  })();
}
boot();
