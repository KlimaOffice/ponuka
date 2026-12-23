// Napodobenina Supabase v pamati (ziadna siet, vymyslene udaje): dva projekty (TMS a Klima Office), viac zariadeni naraz.
// Zariadenie = samostatny kontext prehliadaca. off=true simuluje vypadok siete.
const { url } = require('./helpers');

const TMS = 'https://test-tms.supabase.co', KO = 'https://test-klima.supabase.co', KEY = 'sb_publishable_' + 'x'.repeat(30);

function server(opts = {}) {
  let clock = Date.now(), seq = 0;
  const S = { docs: [], events: [], klima: [], calls: [], hasDocs: true, fail: 0, counter: 0, role: opts.role || 'majitel', files: {}, deny: false };
  const stamp = () => { clock = Math.max(clock + 1, Date.now()); return new Date(clock).toISOString().replace('Z', String(++seq % 1000).padStart(3, '0') + '+00:00'); };
  S.stamp = stamp;
  const uidOf = req => (/acc-([\w-]+)/.exec(req.headers()['authorization'] || '') || [])[1] || '';
  const like = (v, f) => new RegExp('^' + f.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(v);
  const query = (rows, q) => {
    let r = rows.slice();
    for (const [k, v] of q) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'apikey', 'vsn'].includes(k)) continue;
      const i = v.indexOf('.'), op = v.slice(0, i), val = v.slice(i + 1);
      r = r.filter(x => op === 'eq' ? String(x[k]) === val : op === 'gt' ? x[k] > val : op === 'gte' ? x[k] >= val : op === 'like' ? like(x[k], val) : op === 'in' ? val.slice(1, -1).split(',').map(y => y.replace(/^"|"$/g, '')).includes(String(x[k])) : true);
    }
    (q.get('order') || '').split(',').filter(Boolean).reverse().forEach(o => { const k = o.split('.')[0]; r.sort((a, b) => a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0); });
    const off = +(q.get('offset') || 0), lim = +(q.get('limit') || 1000); r = r.slice(off, off + lim);
    const sel = (q.get('select') || '*'); return sel === '*' ? r : r.map(x => Object.fromEntries(sel.split(',').map(k => [k, x[k]])));
  };
  const upsert = (tab, keys, body, extra) => { const t = stamp(); return [].concat(body).map(b => { const row = Object.assign({}, b, extra, { updated_at: t }), old = tab.find(x => keys.every(k => x[k] === row[k])); if (old) return Object.assign(old, row); tab.push(row); return row; }); };

  S.route = async (dev, route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (dev.off || (dev.offKlima && u.origin === KO)) return route.abort('internetdisconnected');
    const json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: o === undefined ? '' : JSON.stringify(o) });
    let body = {}; try { body = req.postData() ? JSON.parse(req.postData()) : {}; } catch (e) {}
    S.calls.push({ m, h: u.hostname, p: u.pathname + u.search, body, dev: dev.name });
    if (S.fail > 0 && /rest/.test(u.pathname) && m === 'POST') { S.fail--; return json(503, { message: 'docasna chyba' }); }
    if (u.origin !== TMS && u.origin !== KO) return json(200, {});
    if (S.badRefresh && /refresh_token/.test(u.search)) return json(400, { error_description: 'Invalid Refresh Token' });
    if (u.pathname === '/auth/v1/token') return json(200, { access_token: 'acc-' + dev.uid, refresh_token: 'ref-' + (++seq), expires_in: 3600, user: { id: dev.uid, email: dev.email } });
    if (u.pathname.startsWith('/auth/')) return json(200, {});
    if (u.pathname.startsWith('/storage/')) { const f = u.pathname.replace(/^.*?\/object\/(authenticated\/)?/, ''); if (m === 'POST' && S.noBucket) return json(400, { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }); if (m === 'POST') { S.files[f] = req.postDataBuffer().length; return json(200, { Key: f }); } if (m === 'DELETE') { delete S.files[f]; return json(200, {}); } return S.files[f] ? route.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.alloc(10) }) : json(404, {}); }
    const tbl = u.pathname.replace('/rest/v1/', ''), uid = uidOf(req);
    if (u.origin === TMS) {
      if (tbl === 'pristup') return json(200, [{ user_id: uid, email: dev.email, schvaleny: true, admin: false, moduly: ['sukromny', 'klima', 'elsys', 'stavba', 'kalendar', 'rozpocet'] }]);
      if (tbl === 'docs' && !S.hasDocs) return json(404, { code: 'PGRST205', message: "Could not find the table 'public.docs' in the schema cache" });
      const tab = tbl === 'docs' ? S.docs : tbl === 'events' ? S.events : null; if (!tab) return json(200, []);
      if (m === 'GET') return json(200, query(tab.filter(x => x.user_id === uid), u.searchParams));
      if (m === 'POST') { upsert(tab, tbl === 'docs' ? ['user_id', 'col', 'id'] : ['id'], body, { user_id: uid }); return json(201); }
      return json(204);
    }
    /* ---- projekt Klima Office ---- */
    if (tbl === 'rpc/my_role') return json(200, S.role);
    if (tbl === 'rpc/list_users') return json(200, []);
    if (tbl === 'rpc/next_counter') { S.counter = Math.max(S.counter, body.p_min || 0) + 1; return json(200, S.counter); }
    if (S.deny && m !== 'GET' && !tbl.startsWith('rpc/my') ) return json(403, { code: '42501', message: 'Nemáš oprávnenie' });
    if (tbl === 'rpc/sklad_doklad') {
      const d = body.p_doc, sk = S.klima.find(x => x.col === 'app' && x.id === 'sklad'), pref = { prijemka: 'PR', vydajka: 'VY', vratenie: 'VR' }[d.type], n = S.klima.filter(x => x.col === 'doklady' && x.id.startsWith(pref)).length + 1;
      const doc = { id: pref + '-2026-' + String(n).padStart(4, '0'), number: pref + '-2026-' + String(n).padStart(4, '0'), type: d.type, at: new Date().toISOString(), loc: d.loc, ref: d.ref, lines: d.lines.map(l => ({ id: l.id, name: l.id, qty: l.qty })) }, items = {};
      d.lines.forEach(l => { const it = sk.data.items.find(x => x.id === l.id); it.stock += (d.type === 'vydajka' ? -1 : 1) * l.qty; items[l.id] = { stock: it.stock }; }); sk.updated_at = stamp();
      upsert(S.klima, ['col', 'id'], { col: 'doklady', id: doc.id, data: doc }); return json(200, { number: doc.number, doc, items });
    }
    if (tbl === 'rpc/save_doc') { const r = upsert(S.klima, ['col', 'id'], { col: body.p_col, id: body.p_id, data: body.p_data }); return json(200, r[0].updated_at); }
    if (tbl === 'rpc/delete_doc') { S.klima = S.klima.filter(x => !(x.col === body.p_col && x.id === body.p_id)); return json(200, null); }
    if (tbl === 'rpc/sklad_adjust') {
      const d = S.klima.find(x => x.col === 'app' && x.id === 'sklad'), out = {};
      if (d) { body.p_changes.forEach(c => { const it = (d.data.items || []).find(x => x.id === c.id); if (it) { it.stock = Math.round(((it.stock || 0) + c.delta) * 1000) / 1000; out[c.id] = it.stock; if (c.log) (d.data.log = d.data.log || []).unshift(c.log); } }); d.updated_at = stamp(); }
      if (S.lostReply === tbl) { S.lostReply = ''; return route.abort('connectionreset'); }   // server zapisal, odpoved sa stratila
      return json(200, out);
    }
    if (tbl.startsWith('rpc/')) return json(200, null);
    if (tbl === 'docs' || tbl === 'docs_pub') {
      if (m === 'GET') return json(200, query(S.klima, u.searchParams));
      if (m === 'PATCH') { const r = query(S.klima, u.searchParams); r.forEach(x => { const o = S.klima.find(y => y.col === x.col && y.id === x.id); Object.assign(o, body, { updated_at: stamp() }); Object.assign(x, o); }); return json(200, r); }
      if (m === 'POST') { const r = upsert(S.klima, ['col', 'id'], body); return json(201, /representation/.test(req.headers()['prefer'] || '') ? r : undefined); }
      if (m === 'DELETE') { const del = query(S.klima, u.searchParams); S.klima = S.klima.filter(x => !del.includes(x)); return json(204); }
    }
    return json(200, []);
  };
  return S;
}

/* nove zariadenie: prihlaseny pouzivatel, volitelne aj pripojenie do databazy Klima Office a lokalne udaje */
async function device(browser, S, name, o = {}) {
  const dev = { name, uid: o.uid || 'user-a', email: o.email || 'test@example.com', off: !!o.off, errors: [] };
  dev.context = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 850 }, locale: 'sk-SK' }, o.view || {}));
  await dev.context.route(/^https?:/, r => S.route(dev, r));
  await dev.context.addInitScript(([d, TMS, KO, KEY, klima, ls]) => {
    if (localStorage.getItem('test.seeded')) return;
    localStorage.setItem('test.seeded', '1'); localStorage.setItem('tms.fx', 'off'); localStorage.setItem('tms.lastBackup', String(Date.now()));
    localStorage.setItem('tms.auth.cfg', JSON.stringify({ url: TMS, key: KEY }));
    localStorage.setItem('tms.auth.sess', JSON.stringify({ access: 'acc-' + d.uid, refresh: 'ref-0', exp: Date.now() + 36e5, email: d.email, uid: d.uid, meno: 'Ján', remember: true }));
    localStorage.setItem('tms.auth.owner', d.uid);
    localStorage.setItem('tms.auth.access.' + d.uid, JSON.stringify({ schvaleny: true, admin: false, moduly: ['sukromny', 'klima', 'elsys', 'stavba', 'kalendar', 'rozpocet'] }));
    if (klima) localStorage.setItem('klimaoffice-cloud', JSON.stringify({ url: KO, key: KEY, email: d.email, role: klima === true ? 'majitel' : klima, ses: { access: 'acc-' + d.uid, refresh: 'ref-0', exp: Date.now() + 36e5 } }));
    for (const k in ls) localStorage.setItem(k, typeof ls[k] === 'string' ? ls[k] : JSON.stringify(ls[k]));
    const n = new Date(); sessionStorage.setItem('tms.dismiss', n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'));
  }, [{ uid: dev.uid, email: dev.email }, TMS, KO, KEY, o.klima || false, o.ls || {}]);
  dev.page = await dev.context.newPage(); dev.page.setDefaultTimeout(15000);
  dev.page.on('pageerror', e => dev.errors.push('pageerror: ' + e.message));
  dev.page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET|WebSocket/.test(m.text())) dev.errors.push('console: ' + m.text()); });
  dev.page.on('dialog', d => d.accept());
  dev.open = async p => { const [f, q] = p.split('?'); await dev.page.goto(url(f) + (q ? '?' + q : '')); };
  dev.net = async on => { dev.off = !on; await dev.context.setOffline(!on); };
  dev.close = () => dev.context.close();
  return dev;
}

module.exports = { server, device, TMS, KO, KEY };
