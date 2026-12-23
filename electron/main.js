const { app, BrowserWindow, Menu, ipcMain, safeStorage, dialog, shell, net, session, Tray, Notification, nativeImage, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const nodemailer = require('nodemailer');
const { pathToFileURL } = require('url');

/* ===== Time Management System: hlavné okno, tray, autoštart, ranný plán ===== */
const LOGIN_OPTS = { args: ['--hidden'] };
const APP_TITLE = 'Time Management System';
const HIDDEN_START = process.argv.includes('--hidden');
let win = null, tray = null, quitting = false, lastNotifyAt = 0;
const tmsFile = () => path.join(app.getPath('userData'), 'tms.json');
function tmsRead() { try { return JSON.parse(fs.readFileSync(tmsFile(), 'utf8')); } catch (e) { return {}; } }
function tmsWrite(o) { try { fs.writeFileSync(tmsFile(), JSON.stringify(o)); } catch (e) {} }
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function createWindow() {
  win = new BrowserWindow({ width: 1600, height: 1000, show: false, backgroundColor: '#0b0c10', title: APP_TITLE, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, preload: path.join(__dirname, 'preload.js') } });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'hub.html'));
  win.once('ready-to-show', () => { if (!HIDDEN_START) { win.maximize(); win.show(); } });
  win.on('page-title-updated', e => e.preventDefault());
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
}
function showWin(hash) {
  if (!win || win.isDestroyed()) createWindow();
  const cur = win.webContents.getURL();
  if (hash === 'cal') { if (!/calendar\.html/.test(cur)) win.loadFile(path.join(__dirname, 'calendar.html'), { search: 'hub=1' }); }
  else if (hash && !/hub\.html/.test(cur)) win.loadFile(path.join(__dirname, 'hub.html'), { hash });
  else if (hash === 'dnes') win.webContents.executeJavaScript("location.hash='';location.hash='dnes'").catch(() => {});
  else if (hash) win.webContents.send('tms:openPlan');
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) { win.maximize(); win.show(); }
  win.focus();
}
/* ---- pripomienky udalostí z kalendára ---- */
let reminders = [];
function remCheck() {
  if (!Notification.isSupported() || !reminders.length) return;
  const st = tmsRead(), fired = st.fired || {}; const t = Date.now(); let ch = false;
  for (const r of reminders) {
    if (r.at <= t && t - r.at < 10 * 60000 && !fired[r.id]) {
      fired[r.id] = t; ch = true;
      const n = new Notification({ title: r.title, body: r.body, icon: path.join(__dirname, 'icon.png') });
      n.on('click', () => showWin(/^(pay|late|env|sum):/.test(r.id) ? 'dnes' : 'cal')); n.show();
    }
  }
  if (ch) { for (const k of Object.keys(fired)) if (t - fired[k] > 3 * 86400000) delete fired[k]; st.fired = fired; tmsWrite(st); }
}
ipcMain.handle('tms:setReminders', (e, list) => { reminders = (Array.isArray(list) ? list : []).filter(r => r && r.id && Number.isFinite(r.at)).slice(0, 300); remCheck(); return reminders.length; });
function createTray() {
  let img = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
  if (!img.isEmpty()) img = img.resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip(APP_TITLE);
  const build = () => Menu.buildFromTemplate([
    { label: 'Otvoriť ' + APP_TITLE, click: () => showWin() },
    { label: 'Ranný plán', click: () => showWin('plan') },
    { type: 'separator' },
    { label: 'Spúšťať s Windows', type: 'checkbox', checked: app.getLoginItemSettings(LOGIN_OPTS).openAtLogin, click: m => { setAutostart(m.checked); } },
    { type: 'separator' },
    { label: 'Ukončiť', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(build());
  tray.on('click', () => showWin());
  tray.on('right-click', () => tray.setContextMenu(build()));
}
function setAutostart(on) { try { app.setLoginItemSettings({ openAtLogin: !!on, args: ['--hidden'] }); } catch (e) {} const st = tmsRead(); st.autostartSet = true; tmsWrite(st); }
function ensureStartMenuShortcut() {
  if (process.platform !== 'win32') return;
  try {
    const dir = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    const lnk = path.join(dir, APP_TITLE + '.lnk');
    shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'update' : 'create', { target: process.execPath, cwd: path.dirname(process.execPath), description: APP_TITLE, icon: process.execPath, iconIndex: 0, appUserModelId: 'sk.klima.timemanagement' });
  } catch (e) {}
}
function morningCheck() {
  const st = tmsRead();
  if (st.lastPlanDate === todayStr()) return;
  if (Date.now() - lastNotifyAt < 30 * 60 * 1000) return;
  lastNotifyAt = Date.now();
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: 'Dobré ráno! ' + APP_TITLE, body: 'Čo máš dnes na pláne? Klikni a poďme to naplánovať.', icon: path.join(__dirname, 'icon.png') });
  n.on('click', () => showWin('plan'));
  n.show();
}
ipcMain.handle('tms:state', () => { const st = tmsRead(); return { hasKey: !!st.keyEnc, autostart: app.getLoginItemSettings(LOGIN_OPTS).openAtLogin, lastPlanDate: st.lastPlanDate || '', today: todayStr(), version: app.getVersion() }; });
ipcMain.handle('tms:setAutostart', (e, on) => { setAutostart(on); return app.getLoginItemSettings(LOGIN_OPTS).openAtLogin; });
ipcMain.handle('tms:planDone', (e, d) => { const st = tmsRead(); st.lastPlanDate = d; tmsWrite(st); return true; });
ipcMain.handle('tms:setKey', (e, key) => {
  key = String(key || '').trim(); const st = tmsRead();
  if (!key) { delete st.keyEnc; tmsWrite(st); return { ok: true }; }
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Šifrované úložisko nie je dostupné.' };
  st.keyEnc = safeStorage.encryptString(key).toString('base64'); tmsWrite(st); return { ok: true };
});
ipcMain.handle('tms:ask', async (e, { system, messages }) => {
  const st = tmsRead(); if (!st.keyEnc) return { ok: false, error: 'Chýba API kľúč.' };
  let key; try { key = safeStorage.decryptString(Buffer.from(st.keyEnc, 'base64')); } catch (x) { return { ok: false, error: 'API kľúč sa nepodarilo načítať, zadaj ho znova.' }; }
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 1200, system, messages: (messages || []).slice(-20) }), signal: AbortSignal.timeout(60000) });
    const j = await r.json();
    if (!r.ok) return { ok: false, error: (j.error && j.error.message) || ('HTTP ' + r.status) };
    return { ok: true, text: (j.content || []).map(c => c.text || '').join('') };
  } catch (x) { return { ok: false, error: String(x.message || x) }; }
});

/* ---- odosielanie mailov ---- */
const cfgFile = () => path.join(app.getPath('userData'), 'mail.json');
function readCfg() { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch (e) { return {}; } }
const publicCfg = c => ({ user: c.user || '', hasPass: !!c.enc });

ipcMain.handle('mail:getConfig', () => publicCfg(readCfg()));

ipcMain.handle('mail:setConfig', async (e, { user, pass }) => {
  const c = readCfg();
  c.user = user;
  if (pass) {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) return { ok: false, error: 'Na tomto počítači sa heslo nedá bezpečne uložiť.' };
    c.enc = (await safeStorage.encryptStringAsync(pass)).toString('base64');
  }
  fs.writeFileSync(cfgFile(), JSON.stringify(c));
  return { ok: true, cfg: publicCfg(c) };
});

/* ponuka (HTML) -> PDF v skrytom okne */
async function offerPdf(html) {
  const tmp = path.join(os.tmpdir(), 'klima-ponuka-' + Date.now() + '.html');
  fs.writeFileSync(tmp, html, 'utf8');
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false } });
  try {
    await w.loadFile(tmp);
    return await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true });
  } finally {
    w.destroy();
    fs.rmSync(tmp, { force: true });
  }
}

/* zhrnutie a výkaz hodín -> PDF, miesto vyberie používateľ */
ipcMain.handle('tms:savePdf', async (e, { name, html }) => {
  try {
    const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Uložiť PDF', defaultPath: path.join(app.getPath('documents'), path.basename(String(name || 'tms.pdf'))), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(r.filePath, await offerPdf(String(html))); shell.openPath(r.filePath);
    return { ok: true, file: r.filePath };
  } catch (err) { return { ok: false, error: err.message }; }
});

ipcMain.handle('mail:send', async (e, m) => {
  const c = readCfg();
  if (!c.user || !c.enc) return { ok: false, error: 'Najprv ulož heslo aplikácie pre Gmail.' };
  try {
    const attachments = (m.files || []).map(f => ({ filename: f.filename, content: f.content }));
    if (m.html) attachments.unshift({ filename: m.filename, content: await offerPdf(m.html), contentType: 'application/pdf' });
    const transport = nodemailer.createTransport({
      host: c.host || 'smtp.gmail.com', port: c.port || 465, secure: c.secure !== false,
      auth: { user: c.user, pass: (await safeStorage.decryptStringAsync(Buffer.from(c.enc, 'base64'))).result }
    });
    await transport.sendMail({
      from: m.fromName ? { name: m.fromName, address: c.user } : c.user,
      to: m.to, cc: m.cc, bcc: m.bcc, subject: m.subject, text: m.text,
      attachments
    });
    return { ok: true };
  } catch (err) {
    if (err.code === 'EAUTH') return { ok: false, error: 'Gmail odmietol prihlásenie. Skontroluj adresu a heslo aplikácie (nie bežné heslo k účtu).' };
    if (['ECONNECTION', 'ETIMEDOUT', 'EDNS', 'ESOCKET', 'ENOTFOUND'].includes(err.code)) return { ok: false, error: 'Nepodarilo sa pripojiť k poštovému serveru. Skontroluj internetové pripojenie.' };
    return { ok: false, error: 'Mail sa nepodarilo odoslať: ' + (err.message || err) };
  }
});

/* ---- priečinky pre zálohy a fotky (nastavenie v backup.json) ---- */
const dirsFile = () => path.join(app.getPath('userData'), 'backup.json');
function readDirs() { try { return JSON.parse(fs.readFileSync(dirsFile(), 'utf8')); } catch (e) { return {}; } }
function saveDirs(patch) { fs.writeFileSync(dirsFile(), JSON.stringify(Object.assign(readDirs(), patch))); }
async function pickDir(e, title, current) {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title, defaultPath: current, properties: ['openDirectory', 'createDirectory'] });
  return !r.canceled && r.filePaths[0] ? r.filePaths[0] : null;
}

/* ---- automatická záloha do priečinka ---- */
const bkCfg = () => ({ dir: readDirs().dir || path.join(app.getPath('documents'), 'Klima Office zálohy') });
ipcMain.handle('backup:getConfig', () => bkCfg());
ipcMain.handle('backup:save', (e, { filename, data }) => {
  const cfg = bkCfg();
  try {
    fs.mkdirSync(cfg.dir, { recursive: true });
    fs.writeFileSync(path.join(cfg.dir, path.basename(filename)), data, 'utf8');
    const old = fs.readdirSync(cfg.dir).filter(f => /^klima-office-zaloha-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().slice(30);
    for (const f of old) fs.rmSync(path.join(cfg.dir, f), { force: true });
    return { ok: true, cfg };
  } catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('backup:chooseDir', async e => {
  const d = await pickDir(e, 'Priečinok pre zálohy', bkCfg().dir);
  if (d) saveDirs({ dir: d });
  return bkCfg();
});
ipcMain.handle('backup:openDir', () => { const d = bkCfg().dir; fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); });

/* ---- zálohy všetkých modulov: Dokumenty/TMS zálohy (denné 30, ostatné 10) ---- */
const tmsBkDir = () => readDirs().tmsDir || path.join(app.getPath('documents'), 'TMS zálohy');
ipcMain.handle('tms:saveBackup', (e, { name, json }) => {
  try {
    const dir = tmsBkDir(), f = path.basename(String(name || ''));
    if (!/^tms-[\w-]+\.json$/.test(f)) return { ok: false, error: 'Neplatný názov zálohy.' };
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, f + '.tmp'); fs.writeFileSync(tmp, String(json), 'utf8'); fs.renameSync(tmp, path.join(dir, f));
    const all = fs.readdirSync(dir).filter(x => /^tms-[\w-]+\.json$/.test(x)), when = x => fs.statSync(path.join(dir, x)).mtimeMs;
    const den = all.filter(x => x.startsWith('tms-denna-')).sort().reverse().slice(30), ine = all.filter(x => !x.startsWith('tms-denna-')).sort((a, b) => when(b) - when(a)).slice(10);
    for (const x of [...den, ...ine]) fs.rmSync(path.join(dir, x), { force: true });
    return { ok: true, file: path.join(dir, f) };
  } catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('tms:openBackups', () => { const d = tmsBkDir(); fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); });

/* ---- fotky z montáží: <priečinok fotiek>/<zákazka>/<id>.jpg ---- */
function phCfg() {
  const dir = readDirs().photoDir || path.join(app.getPath('documents'), 'Klima Office fotky');
  return { dir, baseUrl: pathToFileURL(dir).href };
}
/* cesta vnútri priečinka fotiek; null, ak by smerovala mimo neho */
function phPath(rel) {
  const dir = phCfg().dir, full = path.resolve(dir, rel);
  return full.startsWith(path.resolve(dir) + path.sep) ? full : null;
}
ipcMain.handle('photos:getConfig', () => phCfg());
ipcMain.handle('photos:save', (e, { folder, name, base64 }) => {
  try {
    const rel = path.basename(folder) + '/' + path.basename(name), full = phPath(rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, Buffer.from(base64, 'base64'));
    return { ok: true, file: rel };
  } catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('photos:read', (e, { file }) => {
  try { const full = phPath(file); if (!full) throw new Error('cesta'); return { ok: true, base64: fs.readFileSync(full).toString('base64') }; }
  catch (err) { return { ok: false, error: err.message }; }
});
ipcMain.handle('photos:remove', (e, { file }) => { const full = phPath(file); if (full) fs.rmSync(full, { force: true }); return { ok: true }; });
ipcMain.handle('photos:chooseDir', async e => {
  const old = phCfg().dir, d = await pickDir(e, 'Priečinok pre fotky', old);
  if (d && path.resolve(d) !== path.resolve(old)) {
    /* doterajšie fotky sa skopírujú, aby sa v montážach zobrazovali ďalej; pôvodné ostávajú na mieste */
    try { if (fs.existsSync(old)) fs.cpSync(old, d, { recursive: true, force: false }); } catch (err) {}
    saveDirs({ photoDir: d });
  }
  return phCfg();
});
ipcMain.handle('photos:openDir', (e, { folder }) => {
  const dir = phCfg().dir, sub = folder && phPath(path.basename(folder));
  fs.mkdirSync(dir, { recursive: true });
  return shell.openPath(sub && fs.existsSync(sub) ? sub : dir);
});

/* ---- Google kalendár: volanie skriptu (Apps Script) v účte používateľa ---- */
ipcMain.handle('gcal:call', async (e, { url, body }) => {
  let text;
  try {
    const r = await net.fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    text = await r.text();
  } catch (err) { return { ok: false, error: 'Nepodarilo sa pripojiť ku Google. Skontroluj internetové pripojenie.' }; }
  try { return JSON.parse(text); }
  catch (err) { return { ok: false, error: 'Skript neodpovedal správne. Skontroluj adresu a či je nasadený s prístupom „Každý“.' }; }
});

/* ---- mapa: poloha adresy (OpenStreetMap Nominatim, najviac 1 dopyt za sekundu) a otvorenie trasy v Google Mapách ---- */
const UA = 'KlimaOffice/' + app.getVersion() + ' (desktop app)';
let geoLast = 0;
ipcMain.handle('map:geocode', async (e, { address }) => {
  const wait = geoLast + 1100 - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  geoLast = Date.now();
  try {
    const r = await net.fetch((process.env.KLIMA_GEO_URL || 'https://nominatim.openstreetmap.org/search') + '?format=jsonv2&limit=1&accept-language=sk&q=' + encodeURIComponent(address), { headers: { 'User-Agent': UA } });
    if (!r.ok) return { ok: false };
    const j = await r.json();
    return { ok: true, pos: j[0] ? [+j[0].lat, +j[0].lon] : null };
  } catch (err) { return { ok: false }; }
});
ipcMain.handle('map:openRoute', (e, { url }) => { if (/^https:\/\/www\.google\.com\/maps\//.test(url)) shell.openExternal(url); });


/* ---- cenník dodávateľa z e-shopu (Klíma pre Teba): prihlásenie robí používateľ sám v okne obchodu, heslo sa neukladá ---- */
const SHOP = (process.env.KLIMA_SHOP_URL || 'https://www.klimapreteba.sk').replace(/\/$/, '');
const SHOP_PART = 'persist:klimapreteba';
let shopBusy = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shopPath = w => { try { return new URL(w.webContents.getURL()).pathname; } catch (e) { return ''; } };
function shopLoad(w, url) {
  return new Promise(res => { w.webContents.once('did-finish-load', () => res(true)); w.webContents.once('did-fail-load', () => res(false)); w.loadURL(url).catch(() => res(false)); });
}
async function shopLogin(parent) {
  const w = new BrowserWindow({ width: 560, height: 780, parent, title: 'Prihlásenie – Klíma pre Teba (po prihlásení sa okno zavrie samo)', webPreferences: { partition: SHOP_PART, contextIsolation: true, nodeIntegration: false } });
  w.setMenu(null);
  return new Promise(resolve => {
    let done = false;
    const fin = v => { if (done) return; done = true; clearTimeout(t); try { if (!w.isDestroyed()) w.destroy(); } catch (e) {} resolve(v); };
    const t = setTimeout(() => fin(false), 10 * 60 * 1000);
    const chk = () => { if (!w.isDestroyed() && shopPath(w).startsWith('/klient')) fin(true); };
    w.webContents.on('did-navigate', chk); w.webContents.on('did-navigate-in-page', chk); w.webContents.on('did-finish-load', chk);
    w.on('closed', () => fin(false));
    w.loadURL(SHOP + '/login/').catch(() => fin(false));
  });
}
const SHOP_PAGE_JS = url => `(async()=>{
  const r=await fetch(${JSON.stringify(url)},{credentials:'include'}); if(!r.ok) return {status:r.status,rows:[],last:1,subs:[]};
  const d=new DOMParser().parseFromString(await r.text(),'text/html');
  const num=s=>parseFloat(String(s).replace(/\\s/g,'').replace(',','.'));
  const last=Math.max(1,...[...d.querySelectorAll('.pagination a')].map(a=>+((a.getAttribute('href')||'').match(/strana-(\\d+)/)||[])[1]||0));
  const rows=[];
  for(const p of d.querySelectorAll('.product')){
    const id=p.querySelector('[data-micro-product-id]')?.getAttribute('data-micro-product-id'); if(!id) continue;
    const b=(p.querySelector('.p-bottom')?.innerText||'').replace(/\\s+/g,' ').trim();
    let bez=null,dph=null,mj='ks',m=b.match(/([\\d\\s.,]+)\\s*€\\s*\\(([\\d\\s.,]+)\\s*€\\s*bez DPH\\)/);
    if(m){dph=num(m[1]);bez=num(m[2]);}else{m=b.match(/^([\\d\\s.,]+)\\s*€\\s*bez DPH\\s+([\\d\\s.,]+)\\s*€\\s*\\/\\s*(\\S+)/);if(m){bez=num(m[1]);dph=num(m[2]);mj=m[3];}}
    rows.push({id,sku:(p.querySelector('[data-micro=sku]')?.textContent||'').trim(),name:(p.querySelector('[data-micro=name]')?.textContent||'').replace(/\\s+/g,' ').trim(),
      url:p.querySelector('[data-micro=url]')?.getAttribute('href')||'',bez,dph,mj,avail:(p.querySelector('.availability')?.innerText||'').replace(/\\s+/g,' ').trim()});
  }
  const subs=[...d.querySelectorAll('.categories a, .subcategories a')].map(a=>a.getAttribute('href')||'').filter(h=>/^\\/[a-z0-9-]+\\/$/i.test(h));
  return {status:200,rows,last,subs};
})()`;
const SHOP_BAD = /^\/(login|klient|kosik|registracia|znacka|akademia-kpt|dokumenty-na-stiahnutie|vyhladavanie|action|blog|kontakt|novinky-clanky)\//i;
ipcMain.handle('shop:update', async (e, opts) => {
  if (shopBusy) return { ok: false, error: 'Aktualizácia už beží.' };
  shopBusy = true;
  const parent = BrowserWindow.fromWebContents(e.sender);
  const send = text => { try { e.sender.send('shop:progress', text); } catch (x) {} };
  const w = new BrowserWindow({ show: false, webPreferences: { partition: SHOP_PART, contextIsolation: true, nodeIntegration: false } });
  try {
    send('Kontrolujem prihlásenie…');
    if (!(await shopLoad(w, SHOP + '/klient/'))) return { ok: false, error: 'Nepodarilo sa pripojiť k e-shopu. Skontroluj internetové pripojenie.' };
    if (!shopPath(w).startsWith('/klient')) {
      if (opts && opts.silent) return { ok: false, needLogin: true };
      send('Prihlás sa v okne e-shopu…');
      if (!(await shopLogin(parent))) return { ok: false, error: 'Prihlásenie sa nedokončilo.' };
      if (!(await shopLoad(w, SHOP + '/klient/')) || !shopPath(w).startsWith('/klient')) return { ok: false, error: 'Prihlásenie sa nepodarilo overiť.' };
    }
    const queue = ['/klimatizacie/', '/tepelne-cerpadla/', '/naradie-pre-chladiarov/', '/montazny-material/', '/rekuperacia-a-vetranie/', '/akciova-ponuka/', '/novinky/', '/izolacie/', '/profylakticky-servis/', '/led-crystal-swarovski/'];
    const seen = new Set(queue), rows = new Map(); let nreq = 0;
    for (let qi = 0; qi < queue.length && queue.length < 120; qi++) {
      const cat = queue[qi];
      for (let page = 1, last = 1; page <= last && page <= 60; page++) {
        const r = await w.webContents.executeJavaScript(SHOP_PAGE_JS(SHOP + (page === 1 ? cat : cat + 'strana-' + page + '/')));
        nreq++; if (r.status !== 200) break;
        last = Math.max(last, r.last);
        for (const x of r.rows) if (x.sku && !rows.has(x.id)) rows.set(x.id, Object.assign(x, { kat: cat.replace(/\//g, '') }));
        if (page === 1) for (const h of r.subs) if (!seen.has(h) && !SHOP_BAD.test(h)) { seen.add(h); queue.push(h); }
        send(`Čítam cenník: ${rows.size} položiek (kategória ${qi + 1}/${queue.length})`);
        await sleep(120);
      }
    }
    return { ok: true, rows: [...rows.values()], requests: nreq };
  } catch (err) {
    return { ok: false, error: 'Aktualizácia zlyhala: ' + (err.message || err) };
  } finally {
    shopBusy = false;
    try { w.destroy(); } catch (x) {}
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); }
else {
  app.on('second-instance', () => showWin());
  app.on('before-quit', () => { quitting = true; });
}
app.whenReady().then(() => {
  if (!gotLock) return;
  app.setAppUserModelId('sk.klima.timemanagement');
  /* mapové dlaždice OpenStreetMap vyžadujú, aby sa aplikácia predstavila */
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://tile.openstreetmap.org/*'] }, (d, cb) => { d.requestHeaders['User-Agent'] = UA; cb({ requestHeaders: d.requestHeaders }); });
  createWindow();
  try { createTray(); } catch (e) {}
  ensureStartMenuShortcut();
  const st = tmsRead();
  if (!st.autostartSet && app.isPackaged) setAutostart(true);
  setTimeout(morningCheck, 4000);
  setInterval(remCheck, 20000);
  try { powerMonitor.on('resume', () => setTimeout(morningCheck, 5000)); powerMonitor.on('unlock-screen', () => setTimeout(morningCheck, 2000)); } catch (e) {}
});
app.on('window-all-closed', () => { /* beží v tray */ });
