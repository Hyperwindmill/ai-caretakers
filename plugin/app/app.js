// The companions app: the person's companions and options, kept in this artifact's database.
// `companions/<id>` holds one companion, drawings included; `settings/main` the options and the
// mark by which the plugin knows this app. The ones the plugin ships come from shipped.json and
// are never written to the database until the person changes one.
const $ = (id) => document.getElementById(id);
const STATES = { idle: 'At rest', working: 'Working', waiting: 'Waiting for you', error: 'Something failed' };
const MARK = { app: 'ai-companions', v: 1 };
const OPTIONS = { seat: 'backdrop', wander: true, favorite: '' };

let db = null;
let ready = false; // the database itself has answered, so what it does not hold is not there
let shipped = {};
let own = {};
let settings = null;
let open = ''; // the open companion's id
let pose = 'idle';
let dirty = false;

const picture = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg || '')}`;
const find = (id) => own[id] || shipped[id];
const ids = () => [...new Set([...Object.keys(shipped), ...Object.keys(own)])];
const node = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

function drawGallery() {
  const cards = $('cards');
  for (const card of [...cards.children]) if (!find(card.dataset.id)) card.remove();
  for (const id of ids()) {
    const c = find(id);
    let card = [...cards.children].find((n) => n.dataset.id === id);
    if (!card) {
      card = node('li', {}, node('button', { type: 'button', onclick: () => { location.hash = id; } },
        node('span', { className: 'pic' }, node('img', { alt: '' })),
        node('span', { className: 'txt' }, node('strong', {}), node('span', { className: 'role' }))));
      card.dataset.id = id;
      cards.append(card);
    }
    const src = picture(c.svgs.idle);
    const img = card.querySelector('img');
    if (img.src !== src) img.src = src;
    card.querySelector('strong').replaceChildren(c.name, ...(own[id] ? [node('span', { className: 'tag', textContent: 'Yours' })] : []));
    card.querySelector('.role').textContent = c.role;
  }
}

function drawPose() {
  const c = find(open);
  if (!c.svgs[pose]) pose = 'idle';
  const src = picture(c.svgs[pose]);
  if ($('avatar').src !== src) $('avatar').src = src;
  $('avatar').alt = `${c.name}, ${pose}`;
  $('when').textContent = STATES[pose] ? `Shown by itself: ${STATES[pose].toLowerCase()}.` : `Shown when ${c.poses[pose] || 'it feels like it'}.`;
  for (const b of $('poses').children) b.setAttribute('aria-pressed', String(b.dataset.pose === pose));
}

function fill() {
  const c = find(open);
  $('fName').value = c.name;
  $('fRole').value = c.role;
  $('fPersona').value = c.persona;
  $('fWorkspace').checked = c.workspace === true;
  $('fWhen').replaceChildren(...Object.entries(c.poses).map(([name, when]) => {
    const input = node('input', { id: `when-${name}`, value: when, maxLength: 300, autocomplete: 'off' });
    input.dataset.pose = name;
    return node('label', { htmlFor: input.id }, name, input);
  }));
  $('fPoses').hidden = !Object.keys(c.poses).length;
  dirty = false;
}

function drawDetail() {
  const c = find(open);
  if (!c) return;
  $('title').textContent = c.name;
  $('poses').replaceChildren(...Object.keys(c.svgs).map((name) => {
    const b = node('button', { type: 'button', textContent: name, onclick: () => { pose = name; drawPose(); } });
    b.dataset.pose = name;
    return b;
  }));
  drawPose();
  const both = own[open] && shipped[open];
  $('origin').textContent = both ? 'Your version of a companion that comes with the plugin.' : own[open] ? 'Yours.' : 'Comes with the plugin. Save a change and it becomes your version; the original stays.';
  $('remove').hidden = !own[open];
  if ($('remove').dataset.sure !== open) $('remove').textContent = both ? 'Restore the original' : 'Delete';
  $('command').textContent = `/companion:companion ${open}`;
  if (!dirty) fill();
}

function drawOptions() {
  const s = { ...OPTIONS, ...settings };
  $('sBackdrop').checked = s.seat !== 'pane';
  $('sPane').checked = s.seat === 'pane';
  $('sWander').checked = s.wander !== false;
  $('sFavorite').replaceChildren(new Option('None, ask me', ''), ...ids().map((id) => new Option(find(id).name, id)));
  $('sFavorite').value = find(s.favorite) ? s.favorite : '';
}

function draw() {
  const name = location.hash.slice(1);
  const known = Object.hasOwn(own, name) || Object.hasOwn(shipped, name);
  if (name !== open) { pose = 'idle'; dirty = false; $('error').textContent = ''; $('remove').dataset.sure = ''; }
  open = known ? name : '';
  const screen = open ? 'detail' : name === 'options' ? 'options' : 'gallery';
  for (const s of ['gallery', 'detail', 'options']) $(s).hidden = s !== screen;
  for (const a of document.querySelectorAll('#nav a')) {
    if ((a.dataset.screen === 'options') === (screen === 'options')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('title').textContent = screen === 'options' ? 'Options' : 'Companions';
  if (screen === 'detail') drawDetail();
  drawGallery();
  drawOptions();
  const locked = !ready;
  for (const id of ['save', 'copy', 'remove', 'sBackdrop', 'sPane', 'sWander', 'sFavorite']) $(id).disabled = locked;
}

function edited() {
  const c = find(open);
  const poses = { ...c.poses };
  for (const input of $('fWhen').querySelectorAll('input')) poses[input.dataset.pose] = input.value.trim();
  return { name: $('fName').value.trim(), role: $('fRole').value.trim(), persona: $('fPersona').value.trim() + '\n', poses, svgs: c.svgs, ...($('fWorkspace').checked ? { workspace: true } : {}), updatedAt: new Date().toISOString() };
}

async function store(work, where) {
  $(where).textContent = 'Saving…';
  try { await work(); $(where).textContent = 'Saved.'; return true; } catch (e) {
    $(where).textContent = `Not saved: ${e.code || e.message}. Try again.`;
    return false;
  }
}

$('form').addEventListener('input', () => { dirty = true; $('error').textContent = ''; });
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = open;
  const doc = edited();
  if (!doc.name || !doc.role || !doc.persona.trim()) { $('error').textContent = 'Name, role and personality are all needed.'; return; }
  if (await store(() => db.doc(`companions/${id}`).set(doc), 'error')) { own[id] = doc; dirty = false; draw(); }
});
$('copy').addEventListener('click', async () => {
  const doc = edited();
  const base = `${open.replace(/-copy(-\d+)?$/, '')}-copy`;
  let id = base;
  for (let n = 2; find(id); n++) id = `${base}-${n}`;
  doc.name = `${doc.name} copy`;
  if (await store(() => db.doc(`companions/${id}`).set(doc), 'error')) { own[id] = doc; dirty = false; location.hash = id; }
});
$('remove').addEventListener('click', async () => {
  const id = open;
  if ($('remove').dataset.sure !== id) { $('remove').dataset.sure = id; $('remove').textContent = 'Sure? Your changes go'; return; }
  $('remove').dataset.sure = '';
  if (await store(() => db.doc(`companions/${id}`).delete(), 'error')) {
    delete own[id];
    dirty = false;
    if (shipped[id]) draw(); else location.hash = 'companions';
  }
});
$('back').addEventListener('click', () => { location.hash = 'companions'; });
$('settings').addEventListener('change', () => {
  settings = { ...settings, ...MARK, seat: $('sPane').checked ? 'pane' : 'backdrop', wander: $('sWander').checked, favorite: $('sFavorite').value, updatedAt: new Date().toISOString() };
  const doc = settings;
  void store(() => db.doc('settings/main').set(doc), 'sNote');
});
addEventListener('hashchange', draw);

async function start(kept) {
  shipped = await fetch('shipped.json').then((r) => r.json()).catch(() => ({}));
  draw();
  if (kept && kept.open === open && kept.values) { // what was being typed when a new version loaded
    for (const [id, value] of Object.entries(kept.values)) if ($(id)) $(id)[$(id).type === 'checkbox' ? 'checked' : 'value'] = value;
    dirty = true;
  }
  const slow = setTimeout(() => { $('net').textContent = 'Your companions cannot be reached yet.'; }, 10000);
  db = window.claude ? await window.claude.use('db') : null;
  if (!db) { clearTimeout(slow); $('net').textContent = 'Changes cannot be saved in this view.'; return; }
  const fail = (e) => { clearTimeout(slow); $('net').textContent = `Your companions are unavailable (${e.code}).`; };
  const seen = { companions: false, settings: false };
  const got = (what, snap) => {
    seen[what] ||= !snap.metadata.fromCache;
    ready = seen.companions && seen.settings;
    if (ready) { clearTimeout(slow); $('net').textContent = ''; }
    draw();
  };
  db.collection('companions').onSnapshot((snap) => {
    own = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]).filter(([, c]) => c && c.svgs && c.svgs.idle).map(([id, c]) => [id, { name: id, role: '', persona: '', ...c, poses: c.poses || {} }]));
    got('companions', snap);
  }, fail);
  db.collection('settings').onSnapshot((snap) => {
    settings = snap.docs.find((d) => d.id === 'main')?.data() || null;
    got('settings', snap);
  }, fail);
}

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ open, values: dirty ? Object.fromEntries([...$('form').querySelectorAll('input, textarea')].map((n) => [n.id, n.type === 'checkbox' ? n.checked : n.value])) : null }));
if (hot?.ready) hot.ready(start); else void start(hot?.data);
