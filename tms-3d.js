/* 3D v Klima Office: vlastné modely klimatizácií, ukážka v ponuke, obrázok do tlače a scéna na Prehľade.
   Three.js (tms-three.js) sa načíta až pri prvom použití. Celá appka má jedno WebGL plátno, ktoré sa presúva tam, kde ho treba. */
(function () {
'use strict';
const TYPY = { nastenna: 'Nástenná', bezprievanova: 'Bezprievanová', konzola: 'Konzolová (parapetná)', kazeta: 'Kazetová 4-cestná', podstropna: 'Podstropná', vonkajsia: 'Vonkajšia jednotka', multi: 'Multisplit', mobilna: 'Mobilná' };
const bez = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* typ podľa názvu; '' = položka nie je klimatizácia. zariadenie = položka je v skupine alebo kategórii Zariadenie */
function typ(nazov, zariadenie) {
  const s = bez(nazov); if (!s.trim()) return '';
  if (/montaz|servis|cisten|oprav|doprav|reviz|plneni|kabel|potrub|hadic|\blist[ay]|vidlic|istic|cerpad|ovladac|filter|drziak|silentblok|kotv|naradi/.test(s)) return '';
  if (/konzol[ay]\b/.test(s) && !/klimatiz|jednotk|split|kw\b/.test(s) || /konzol\w* (pod|na|pre) /.test(s)) return '';
  if (!zariadenie && !/klimatiz|\bklima\b|jednotk|split|kazet|parapet|podstrop|bezprievan|wind ?free/.test(s)) return '';
  if (/mobiln|prenosn/.test(s)) return 'mobilna';
  if (/kazet|cassette/.test(s)) return 'kazeta';
  if (/podstrop|pripodlah|pridlah/.test(s)) return 'podstropna';
  if (/konzol|parapet|console/.test(s)) return 'konzola';
  if (/bezprievan|wind ?free/.test(s)) return 'bezprievanova';
  if (/vonkajsi/.test(s) && !/nasten|vnutorn|s vonkajs|\+/.test(s)) return 'vonkajsia';
  if (/multi/.test(s) && !/vnutorn/.test(s)) return 'multi';
  return 'nastenna';
}

/* ---------- jedno plátno pre celú appku ---------- */
let T = null, r = null, platno = null, okolie = null, ziva = null, raf = 0, cakanie = null;
let slabe = 0; // 0 = všetko, 1 = menej bodov a tieň stojí, 2 = pokojný obraz; platí, kým sa stránka neobnoví
const nacitaj = () => window.THREE ? Promise.resolve(window.THREE) : cakanie || (cakanie = new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'tms-three.js';
  s.onload = () => ok(window.THREE); s.onerror = () => { cakanie = null; s.remove(); no(new Error('3D sa nepodarilo načítať')); };
  document.head.appendChild(s);
}));
const pokoj = () => navigator.webdriver || document.documentElement.dataset.anim === 'off' || document.documentElement.dataset.fx === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches;
async function priprav() {
  if (r) return true;
  const c = document.createElement('canvas');
  if (!window.WebGL2RenderingContext) return false;
  const gl = c.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info'); // bez grafickej karty kreslí procesor a každý pohyb by brzdil celú stránku
  if (info && /swiftshader|llvmpipe|softpipe|basic render|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) slabe = 2;
  T = await nacitaj();
  if (r) return true; // medzitým to stihlo iné miesto
  r = new T.WebGLRenderer({ canvas: c, context: gl, antialias: true, alpha: true });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  platno = c; platno.className = 'c3d'; svetla();
  c.addEventListener('webglcontextrestored', () => { svetla(); if (ziva) { ziva.scena.environment = okolie; prekresli(); } });
  document.addEventListener('visibilitychange', spusti);
  return true;
}
function svetla() { const g = new T.PMREMGenerator(r); okolie = g.fromScene(new T.RoomEnvironment(), .04).texture; g.dispose(); }

function kresli() { r.render(ziva.scena, ziva.kamera); if (ziva.poKresleni) ziva.poKresleni(); }
function prekresli() { if (ziva && ziva.host.isConnected) kresli(); }
const zije = () => !!(ziva && ziva.host.isConnected && ziva.vidno && !document.hidden);
function spusti() { if (!raf && zije()) { ziva.cas = 0; raf = requestAnimationFrame(ram); } }
function ram(t) {
  raf = 0; if (!zije()) return;
  const z = ziva, dt = z.cas ? Math.min(.05, (t - z.cas) / 1000) : .016, skutocne = z.cas ? t - z.cas : 0; z.cas = t;
  const dalej = z.krok(dt); kresli();
  if (skutocne && z.hybe) uspora(z, skutocne);
  if (dalej && z.hybe || dalej === 'este') raf = requestAnimationFrame(ram);
}
/* slabšie zariadenie: najprv menej bodov a bez tieňov, potom pokojný obraz */
function uspora(z, ms) {
  z.n = (z.n === undefined ? -4 : z.n) + 1; if (z.n <= 0) return; // prvé snímky brzdí príprava
  z.sum = (z.sum || 0) + Math.min(ms, 250); if (z.n < 45 && (z.n < 5 || z.sum < 1200)) return;
  const priemer = z.sum / z.n; z.n = z.sum = 0;
  if (priemer < 26) return;
  if (!slabe && priemer < 120) { slabe = 1; r.shadowMap.autoUpdate = false; velkost(); } else if (priemer > 45) { slabe = 2; z.hybe = false; velkost(); }
}
function velkost() {
  const z = ziva; if (!z) return; const w = z.host.clientWidth, h = z.host.clientHeight; if (!w || !h) return;
  r.setPixelRatio(slabe ? 1 : Math.min(2, devicePixelRatio || 1)); r.setSize(w, h, false);
  z.kamera.aspect = w / h; z.kamera.updateProjectionMatrix(); if (z.prisposob) z.prisposob(w, h); kresli();
}
function pripoj(host, z) {
  odpoj(); ziva = Object.assign(z, { host, vidno: true, hybe: !pokoj() && slabe < 2 });
  z.scena.environment = okolie; r.shadowMap.autoUpdate = !slabe; r.shadowMap.needsUpdate = true; host.prepend(platno); velkost();
  z.ro = new ResizeObserver(() => ziva === z && velkost()); z.ro.observe(host);
  z.io = new IntersectionObserver(e => { z.vidno = e[e.length - 1].isIntersecting; spusti(); }); z.io.observe(host);
  spusti();
}
function odpoj() {
  const z = ziva; if (!z) return; ziva = null; cancelAnimationFrame(raf); raf = 0;
  z.ro.disconnect(); z.io.disconnect(); if (z.koniec) z.koniec(); uvolni(z.scena); platno.remove();
}
function uvolni(o) { o.traverse(x => { if (x.geometry) x.geometry.dispose(); for (const m of [].concat(x.material || [])) { for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k]) m[k].dispose(); m.dispose(); } if (x.shadow && x.shadow.map) x.shadow.map.dispose(); }); }

/* ---------- stavebné diely ---------- */
const mat = (farba, drsnost, o) => new T.MeshStandardMaterial(Object.assign({ color: farba, roughness: drsnost === undefined ? .4 : drsnost }, o));
const latky = () => ({ biela: mat(0xf7f9fc, .34), krem: mat(0xe9eef4, .5), siva: mat(0xb9c3cf, .5), kov: mat(0x9aa6b4, .35, { metalness: .6 }), tmava: mat(0x27313e, .55), cierna: mat(0x10161f, .8) });
function diel(g, m, x, y, z, kam) { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; if (kam) kam.add(o); return o; }
const kvader = (w, h, d, rad) => new T.RoundedBoxGeometry(w, h, d, 4, Math.min(rad === undefined ? .04 : rad, w / 2.01, h / 2.01, d / 2.01));
/* telo podľa bočného obrysu: body [z, y, zaoblenie], vytiahnuté do šírky */
function telo(body, sirka, hrana) {
  const s = new T.Shape(), n = body.length, v = i => new T.Vector2(body[(i + n) % n][0], body[(i + n) % n][1]);
  for (let i = 0; i < n; i++) {
    const p = v(i), a = v(i - 1), b = v(i + 1), rad = Math.min(body[i][2] || 0, p.distanceTo(a) / 2, p.distanceTo(b) / 2);
    const od = p.clone().add(a.sub(p).setLength(rad)), po = p.clone().add(b.sub(p).setLength(rad));
    if (i) s.lineTo(od.x, od.y); else s.moveTo(od.x, od.y);
    if (rad) s.quadraticCurveTo(p.x, p.y, po.x, po.y);
  }
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: sirka - 2 * hrana, bevelEnabled: true, bevelSize: hrana, bevelOffset: -hrana, bevelThickness: hrana, bevelSegments: 5, curveSegments: 14 });
  g.translate(0, 0, hrana - sirka / 2); g.rotateY(-Math.PI / 2);
  return T.toCreasedNormals(g, .7);
}
/* rad rovnakých lamiel */
function rad(g, m, n, poloha, kam) { const o = new T.InstancedMesh(g, m, n), x = new T.Object3D(); for (let i = 0; i < n; i++) { x.position.set(0, 0, 0); x.rotation.set(0, 0, 0); poloha(x, i); x.updateMatrix(); o.setMatrixAt(i, x.matrix); } o.castShadow = o.receiveShadow = true; kam.add(o); return o; }
function textura(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function displej(vyska, kam, x, y, z) {
  const map = textura(256, 128, (c, w, h) => { c.fillStyle = '#7dd3fc'; c.font = '600 104px "Segoe UI",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('24°', w / 2 + 8, h / 2 + 6); });
  const o = new T.Mesh(new T.PlaneGeometry(vyska * 2, vyska), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false })); o.position.set(x, y, z); kam.add(o); return o;
}
function vrtula(R, m, kam) {
  const g = new T.Group(), s = new T.Shape(); s.moveTo(.1 * R, -.1 * R); s.bezierCurveTo(.4 * R, -.42 * R, .85 * R, -.42 * R, .96 * R, -.12 * R); s.bezierCurveTo(R, .1 * R, .8 * R, .2 * R, .6 * R, .16 * R); s.bezierCurveTo(.4 * R, .12 * R, .25 * R, .16 * R, .1 * R, .12 * R); s.closePath();
  const list = new T.ExtrudeGeometry(s, { depth: .02 * R, bevelEnabled: false, curveSegments: 10 });
  for (let i = 0; i < 3; i++) { const o = diel(list, m, 0, 0, 0), k = new T.Group(); o.rotation.x = -.35; k.rotation.z = i * Math.PI * 2 / 3; k.add(o); g.add(k); }
  diel(new T.CylinderGeometry(.2 * R, .22 * R, .16 * R, 28).rotateX(Math.PI / 2), m, 0, 0, .04 * R, g); kam.add(g); return g;
}

/* ---------- modely (tvarom pripomínajú bežné typy, nie sú to kópie výrobkov) ---------- */
const STENA = [[0, -.5, .02], [0, .5, .03], [.62, .5, .16], [.74, .12, .2], [.7, -.3, .22], [.42, -.5, .14]];
function nastenna(L, m, perfor) {
  const g = new T.Group(), W = 3.3;
  diel(telo(STENA, W, .05), m.biela, 0, 0, 0, g);
  rad(kvader(W * .9, .012, .035, .005), m.siva, 6, (x, i) => x.position.set(0, .503, .12 + i * .07), g).castShadow = false; // nasávanie hore
  const vyduch = diel(kvader(W * .9, .2, .1, .04), m.cierna, 0, -.36, .57, g); vyduch.rotation.x = .72;
  const lam = new T.Group(); lam.position.set(0, -.27, .685); g.add(lam); diel(kvader(W * .9, .17, .022, .01), m.biela, 0, -.085, 0, lam); lam.rotation.x = perfor ? .5 : -.35;
  if (!perfor) rad(kvader(.012, .13, .1, .004), m.tmava, 15, (x, i) => { x.position.set((i - 7) * W * .06, -.37, .575); x.rotation.x = .72; }, g);
  if (perfor) { // drobné otvory na čelnom paneli
    const map = textura(1024, 256, (c, w, h) => { c.fillStyle = 'rgba(70,86,106,.85)'; for (let y = 8; y < h; y += 13) for (let x = 8 + (y % 26 > 12 ? 6.5 : 0); x < w; x += 13) { c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); } });
    const p = new T.Mesh(new T.PlaneGeometry(W * .9, .5), new T.MeshStandardMaterial({ map, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 })); p.position.set(0, -.045, .742); p.rotation.x = .06; g.add(p);
    diel(kvader(W * .9, .014, .01, .004), m.siva, 0, .235, .714, g);
  } else diel(kvader(W * .965, .008, .01, .003), m.siva, 0, -.215, .716, g);
  displej(.13, g, W * .36, perfor ? .33 : .02, perfor ? .705 : .752).rotation.x = perfor ? -.3 : .02;
  g.userData = { lamela: lam, zaklad: lam.rotation.x, vietor: [0, -.4, .7] };
  return g;
}
function konzola(L, m) {
  const g = new T.Group(), W = 2.35, H = 1.95;
  diel(telo([[0, -H / 2, .03], [0, H / 2, .05], [.52, H / 2, .14], [.66, H / 2 - .3, .16], [.66, -H / 2 + .12, .14], [.55, -H / 2, .08]], W, .06), m.biela, 0, 0, 0, g);
  diel(kvader(W * .82, .025, .2, .01), m.cierna, 0, H / 2 - .008, .3, g);
  const lam = new T.Group(); lam.position.set(0, H / 2 + .005, .2); g.add(lam); diel(kvader(W * .8, .018, .2, .008), m.biela, 0, 0, .1, lam); lam.rotation.x = -.7;
  rad(kvader(.012, .03, .19, .004), m.siva, 11, (x, i) => x.position.set((i - 5) * W * .075, H / 2, .3), g);
  diel(kvader(W * .86, 1.02, .03, .05), m.krem, 0, .06, .66, g); diel(kvader(W * .84, .99, .03, .05), m.biela, 0, .06, .668, g);
  diel(kvader(W * .86, .2, .03, .03), m.cierna, 0, -H / 2 + .29, .652, g); rad(kvader(W * .85, .022, .05, .008), m.biela, 5, (x, i) => { x.position.set(0, -H / 2 + .215 + i * .038, .668); x.rotation.x = .5; }, g);
  displej(.14, g, 0, .4, .686);
  g.userData = { lamela: lam, zaklad: -.7 };
  return g;
}
function kazeta(L, m) {
  const g = new T.Group(), A = 2.7; // čelo smeruje k divákovi, akoby sa pozeral na strop
  diel(kvader(A * .84, A * .84, .62, .04), m.kov, 0, 0, -.36, g);
  diel(kvader(A, A, .1, .05), m.biela, 0, 0, 0, g);
  diel(kvader(A * .5, A * .5, .03, .03), m.tmava, 0, 0, .046, g);
  rad(kvader(A * .49, .03, .035, .008), m.biela, 13, (x, i) => x.position.set(0, (i - 6) * A * .038, .062), g);
  rad(kvader(.03, A * .49, .03, .008), m.biela, 5, (x, i) => x.position.set((i - 2) * A * .115, 0, .064), g);
  const lam = [];
  for (let i = 0; i < 4; i++) {
    const k = new T.Group(); k.rotation.z = i * Math.PI / 2; g.add(k);
    diel(kvader(A * .62, .19, .03, .05), m.cierna, 0, A * .385, .042, k);
    const l = new T.Group(); l.position.set(0, A * .385 - .085, .055); k.add(l); diel(kvader(A * .6, .165, .02, .01), m.biela, 0, .083, 0, l); l.rotation.x = .55; lam.push(l);
  }
  displej(.13, g, A * .4, -A * .4, .056);
  g.rotation.x = .5; const o = new T.Group(); o.add(g); o.userData = { lamely: lam, zaklad: .55, strop: true };
  return o;
}
function podstropna(L, m) {
  const g = new T.Group(), W = 3.6;
  diel(telo([[-.72, .3, .03], [.66, .3, .08], [.78, .12, .1], [.5, -.24, .16], [-.6, -.3, .1], [-.72, -.16, .06]], W, .06), m.biela, 0, 0, 0, g);
  const v = diel(kvader(W * .86, .26, .06, .04), m.cierna, 0, -.055, .63, g); v.rotation.x = .66;
  const lam = new T.Group(); lam.position.set(0, .04, .725); g.add(lam); diel(kvader(W * .85, .15, .02, .01), m.biela, 0, -.075, 0, lam); lam.rotation.x = .05;
  rad(kvader(.014, .2, .08, .004), m.siva, 13, (x, i) => { x.position.set((i - 6) * W * .068, -.055, .64); x.rotation.x = .66; }, g);
  diel(kvader(W * .72, .02, .62, .02), m.tmava, 0, -.272, -.12, g); rad(kvader(W * .71, .03, .02, .006), m.biela, 12, (x, i) => x.position.set(0, -.284, -.4 + i * .052), g);
  for (const s of [-1, 1]) diel(kvader(.05, .52, 1.36, .05), m.krem, s * W / 2, .02, 0, g);
  displej(.12, g, W * .38, .2, .755).rotation.x = -.45;
  g.userData = { lamela: lam, zaklad: .05, strop: true };
  return g;
}
function vonkajsia(L, m) {
  const g = new T.Group(), W = 2.7, H = 1.86, D = .95, R = .72, fx = -.4, z = D / 2;
  const s = new T.Shape(); s.moveTo(-W / 2, -H / 2); s.lineTo(W / 2, -H / 2); s.lineTo(W / 2, H / 2); s.lineTo(-W / 2, H / 2); s.closePath();
  const d = new T.Path(); d.absarc(fx, 0, R, 0, Math.PI * 2, true); s.holes.push(d);
  diel(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 48 }), m.biela, 0, 0, z - .06, g);
  diel(kvader(W - .02, H - .02, D - .3, .03), m.biela, 0, 0, -.13, g); diel(kvader(W + .06, .07, D + .08, .03), m.krem, 0, H / 2 + .02, 0, g);
  for (const x of [-1, 1]) diel(kvader(.05, H - .04, D - .04, .02), m.biela, x * (W / 2 - .03), 0, 0, g);
  diel(new T.CylinderGeometry(R, R, .22, 48, 1, true).rotateX(Math.PI / 2), mat(0x5b6675, .6, { side: T.DoubleSide }), fx, 0, z - .14, g);
  diel(new T.CircleGeometry(R, 48), m.cierna, fx, 0, z - .235, g);
  const v = vrtula(R * .9, mat(0x55616f, .45), g); v.position.set(fx, 0, z - .15);
  for (let i = 0; i < 9; i++) diel(new T.TorusGeometry(R * (.14 + i * .107), .011, 8, 56), m.tmava, fx, 0, z + .03, g);
  for (let i = 0; i < 12; i++) { const o = diel(kvader(R * .86, .016, .016, .004), m.tmava, 0, 0, 0), k = new T.Group(); o.position.x = R * .57; k.add(o); k.rotation.z = i * Math.PI / 6; k.position.set(fx, 0, z + .03); g.add(k); }
  diel(new T.CircleGeometry(R * .15, 32), m.siva, fx, 0, z + .045, g);
  diel(kvader(.012, H - .1, .01, .003), m.siva, W / 2 - .56, 0, z + .008, g);
  rad(kvader(.34, .02, .02, .005), m.siva, 8, (x, i) => x.position.set(W / 2 - .28, .42 + i * .05, z + .01), g);
  const kryt = diel(kvader(.2, .62, .42, .04), m.krem, W / 2 + .07, -.42, .05, g); kryt.castShadow = true;
  for (const [y, k] of [[-.55, .05], [-.35, .035]]) diel(new T.CylinderGeometry(k, k, .16, 16).rotateZ(Math.PI / 2), mat(0xc98a4b, .3, { metalness: .8 }), W / 2 + .2, y, .05, g);
  for (const x of [-1, 1]) diel(kvader(.3, .09, D + .12, .02), m.tmava, x * W * .33, -H / 2 - .05, 0, g);
  g.userData = { vrtule: [v] };
  return g;
}
function mobilna(L, m) {
  const g = new T.Group(), W = 1.3, H = 2.5, D = 1.15;
  diel(kvader(W, H, D, .2), m.biela, 0, 0, 0, g);
  diel(kvader(W * .8, .03, D * .4, .02), m.cierna, 0, H / 2 - .01, .16, g);
  const lam = new T.Group(); lam.position.set(0, H / 2, -.02); g.add(lam); diel(kvader(W * .78, .022, .36, .01), m.biela, 0, 0, .18, lam); lam.rotation.x = -.75;
  diel(kvader(W * .8, .5, .03, .06), m.tmava, 0, H / 2 - .5, D / 2, g); displej(.24, g, 0, H / 2 - .5, D / 2 + .022);
  diel(kvader(W * .78, 1.06, .03, .06), m.krem, 0, -.42, D / 2 - .002, g); rad(kvader(W * .72, .022, .03, .008), m.siva, 17, (x, i) => x.position.set(0, -.88 + i * .058, D / 2 + .012), g);
  for (const x of [-1, 1]) { diel(kvader(.03, .12, .34, .02), m.siva, x * W / 2, .5, 0, g); for (const z of [-1, 1]) diel(new T.CylinderGeometry(.075, .075, .07, 20).rotateZ(Math.PI / 2), m.tmava, x * W * .36, -H / 2 - .05, z * D * .34, g); }
  const kr = new T.CatmullRomCurve3([[.1, .35, -D / 2], [.2, .4, -D / 2 - .35], [.75, .75, -D / 2 - .55], [1.25, 1.35, -D / 2 - .5]].map(p => new T.Vector3(...p)));
  diel(new T.TubeGeometry(kr, 40, .19, 18), m.krem, 0, 0, 0, g);
  for (let i = 0; i < 20; i++) { const o = diel(new T.TorusGeometry(.195, .02, 8, 24), m.biela, 0, 0, 0, g), t = i / 19; o.position.copy(kr.getPointAt(t)); o.lookAt(o.position.clone().add(kr.getTangentAt(t))); }
  g.userData = { lamela: lam, zaklad: -.75 };
  return g;
}
function multi(L, m) {
  const g = new T.Group(), v = vonkajsia(L, m); v.scale.setScalar(.8); v.position.set(-1.05, -.35, .1); g.add(v);
  const a = nastenna(L, m), b = nastenna(L, m, true); a.scale.setScalar(.58); b.scale.setScalar(.58); a.position.set(1.35, .55, 0); b.position.set(1.35, -.3, .1); g.add(a, b);
  g.userData = { vrtule: v.userData.vrtule, lamela: a.userData.lamela, zaklad: a.userData.zaklad };
  return g;
}
const MODEL = { nastenna, bezprievanova: (l, m) => nastenna(l, m, true), konzola, kazeta, podstropna, vonkajsia, multi, mobilna };

/* scéna s jedným modelom: vystredený, rovnako veľký, so svetlom a tieňom */
function vystava(t) {
  const scena = new T.Scene(), model = (MODEL[t] || nastenna)(null, latky()), box = new T.Box3().setFromObject(model), s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), k = 2 / Math.max(s.x * .62, s.y, s.z);
  const drziak = new T.Group(); model.position.sub(c); drziak.add(model); drziak.scale.setScalar(k); scena.add(drziak);
  scena.environment = okolie; scena.environmentIntensity = .5;
  const sl = new T.DirectionalLight(0xffffff, 1.75), strop = model.userData.strop, stena = t === 'nastenna' || t === 'bezprievanova'; sl.position.set(-2, strop ? 1.2 : 5, 3.1); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.radius = 5; sl.shadow.normalBias = .02;
  Object.assign(sl.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 12 }); scena.add(sl);
  if (!strop) { const p = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ color: 0x0b1f3a, opacity: .2 })); if (stena) p.position.z = -s.z * k / 2 - .01; else { p.rotation.x = -Math.PI / 2; p.position.y = -s.y * k / 2 - .01; } p.receiveShadow = true; scena.add(p); }
  const kamera = new T.PerspectiveCamera(28, 1.5, .1, 60), polomer = Math.hypot(s.x, s.y, s.z) * k / 2;
  const smer = new T.Vector3(...(t === 'kazeta' ? [-.22, -.12, 1] : [t === 'vonkajsia' || t === 'multi' ? .42 : -.5, strop ? -.3 : .3, 1])).normalize(), okraj = s.y > s.x ? 1 : .88;
  return { scena, kamera, model, polomer, smer, vzdialenost: pomer => polomer / Math.sin(T.MathUtils.degToRad(14)) * (pomer < 1.3 ? 1.3 / Math.max(.5, pomer) : 1) * okraj };
}
function pohyb(model, cas, dt) {
  const u = model.userData; for (const v of u.vrtule || []) v.rotation.z -= dt * 7;
  const k = Math.sin(cas * .9) * .22; if (u.lamela) u.lamela.rotation.x = u.zaklad + k; for (const l of u.lamely || []) l.rotation.x = u.zaklad + k;
}

/* ---------- interaktívna ukážka ---------- */
async function ukazka(host, t) {
  if (!await priprav() || !host.isConnected) return false;
  const v = vystava(t), { scena, kamera, model, smer } = v;
  kamera.position.copy(smer);
  const o = new T.OrbitControls(kamera, platno); o.enablePan = false; o.enableDamping = true; o.dampingFactor = .09; o.enableZoom = false; o.autoRotateSpeed = 1.1; o.minPolarAngle = .35; o.maxPolarAngle = model.userData.strop ? 2.6 : 1.62;
  platno.style.touchAction = 'pan-y'; // zvislý ťah prstom ďalej posúva stránku
  platno.tabIndex = 0; platno.setAttribute('role', 'img'); platno.setAttribute('aria-label', '3D model: ' + TYPY[t] + '. Šípkami sa otáča.');
  let cas = 0, dotyk = false, zakl = 0;
  const z = { scena, kamera, t,
    krok(dt) { cas += dt; if (z.hybe) pohyb(model, cas, dt); o.autoRotate = z.hybe && !dotyk; o.enableDamping = z.hybe; const zmena = o.update(dt); return z.hybe ? true : zmena ? 'este' : false; },
    prisposob(w, h) { const n = v.vzdialenost(w / h), p = zakl ? kamera.position.length() / zakl : 1; zakl = n; o.minDistance = n * .45; o.maxDistance = n * 1.5; kamera.position.setLength(n * p); o.update(); },
    otoc(a) { dotyk = true; kamera.position.applyAxisAngle(new T.Vector3(0, 1, 0), a); o.update(); prekresli(); },
    zoom(f) { dotyk = true; kamera.position.setLength(Math.min(o.maxDistance, Math.max(o.minDistance, kamera.position.length() * f))); o.update(); prekresli(); },
    vychodzi() { dotyk = false; kamera.position.copy(smer).setLength(zakl); o.update(); prekresli(); spusti(); },
    koniec() { o.dispose(); for (const [n, f] of pocuvaj) platno.removeEventListener(n, f); platno.removeAttribute('tabindex'); platno.removeAttribute('role'); platno.removeAttribute('aria-label'); platno.style.touchAction = ''; } };
  const pocuvaj = [
    ['pointerdown', () => { dotyk = true; o.enableZoom = true; }], ['pointerleave', e => { if (e.pointerType === 'mouse') o.enableZoom = false; }], // koliesko približuje až po kliknutí, inak posúva stránku
    ['keydown', e => { const a = { ArrowLeft: -.25, ArrowRight: .25 }[e.key], f = { ArrowUp: .88, ArrowDown: 1.14 }[e.key]; if (a) z.otoc(a); else if (f) z.zoom(f); else return; e.preventDefault(); }]];
  for (const [n, f] of pocuvaj) platno.addEventListener(n, f);
  o.addEventListener('change', () => { if (!raf) { if (zije()) raf = requestAnimationFrame(ram); } });
  pripoj(host, z); return true;
}

/* ---------- obrázok do tlače ---------- */
const snimky = {};
async function snimka(t) {
  if (snimky[t]) return snimky[t];
  if (!await priprav()) return '';
  const v = vystava(t), W = 640, H = 420, pr = r.getPixelRatio(), sz = r.getSize(new T.Vector2());
  v.kamera.aspect = W / H; v.kamera.position.copy(v.smer).setLength(v.vzdialenost(W / H)); v.kamera.lookAt(0, 0, 0); v.kamera.updateProjectionMatrix(); v.scena.background = new T.Color(0xeef3f9);
  const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = true; r.setPixelRatio(1); r.setSize(W, H, false); r.render(v.scena, v.kamera);
  const url = platno.toDataURL('image/jpeg', .86);
  r.shadowMap.autoUpdate = auto; r.setPixelRatio(pr); r.setSize(sz.x, sz.y, false); uvolni(v.scena); prekresli();
  return url.length > 2000 ? snimky[t] = url : '';
}

/* ---------- Prehľad: dom s klimatizáciou ---------- */
async function scena(host, body) {
  if (!await priprav() || !host.isConnected) return false;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), ac = css('--ac').split(',').map(Number), znacka = ac.length === 3 && ac.every(isFinite) ? new T.Color().setRGB(ac[0] / 255, ac[1] / 255, ac[2] / 255, T.SRGBColorSpace) : new T.Color(0x0284c7);
  const s = new T.Scene(), dom = new T.Group(), m = latky(), modra = mat(znacka, .4), svetlo = mat(0xdbe9f8, .6), drevo = mat(0xc9a77f, .6), zelen = mat(0x4fae7b, .7);
  s.add(dom); s.environmentIntensity = .55;
  diel(kvader(6.6, .28, 5.2, .12), m.biela, .5, -.14, 0, dom); diel(kvader(7.1, .16, 5.7, .08), modra, .5, -.34, 0, dom);
  diel(kvader(4.3, .05, 4.3, .02), drevo, -.35, .02, -.2, dom);
  // steny s oknom, predná a pravá strana sú otvorené
  const zad = new T.Shape(); zad.moveTo(-2.6, 0); zad.lineTo(1.9, 0); zad.lineTo(1.9, 2.5); zad.lineTo(-2.6, 2.5); zad.closePath();
  diel(new T.ExtrudeGeometry(zad, { depth: .16, bevelEnabled: false }), svetlo, 0, 0, -2.5, dom);
  const bok = new T.Shape(); bok.moveTo(-2.34, 0); bok.lineTo(2, 0); bok.lineTo(2, 2.5); bok.lineTo(-2.34, 2.5); bok.closePath(); const okno = new T.Path(); okno.moveTo(-1, .9); okno.lineTo(-1, 2); okno.lineTo(.9, 2); okno.lineTo(.9, .9); okno.closePath(); bok.holes.push(okno);
  diel(new T.ExtrudeGeometry(bok, { depth: .16, bevelEnabled: false }).rotateY(-Math.PI / 2), m.biela, -2.44, 0, 0, dom);
  diel(kvader(.03, 1.1, 1.9, .01), new T.MeshStandardMaterial({ color: 0x9fd4ff, roughness: .1, transparent: true, opacity: .45, emissive: 0x4aa8ff, emissiveIntensity: .35 }), -2.52, 1.45, -.05, dom); diel(kvader(.08, 1.1, .05, .01), m.biela, -2.5, 1.45, -.05, dom);
  // strecha nad zadnou časťou
  const st = diel(kvader(5.1, .14, 1.9, .05), modra, -.35, 2.93, -1.95, dom); st.rotation.x = -.5; diel(kvader(.32, .8, .32, .03), m.krem, 1, 3.35, -2.05, dom);
  // zariadenie izby
  diel(kvader(1.9, .34, .85, .12), modra, -.6, .32, -.35, dom); diel(kvader(1.9, .62, .24, .1), modra, -.6, .6, .06, dom); for (const x of [-1.6, .4]) diel(kvader(.24, .5, .85, .1), modra, x, .42, -.35, dom); for (const x of [-1.05, -.15]) diel(kvader(.78, .16, .62, .07), m.biela, x, .53, -.44, dom);
  diel(new T.CylinderGeometry(1.15, 1.15, .03, 48), m.krem, -.5, .06, -1.1, dom); diel(new T.CylinderGeometry(.34, .34, .05, 32), m.biela, -.5, .4, -1.35, dom); diel(new T.CylinderGeometry(.04, .14, .34, 16), m.siva, -.5, .22, -1.35, dom);
  diel(new T.CylinderGeometry(.2, .15, .34, 24), m.biela, 1.35, .2, -1.95, dom); for (let i = 0; i < 6; i++) { const l = diel(new T.SphereGeometry(.2, 14, 10), zelen, 1.35 + Math.cos(i * 1.05) * .15, .62 + (i % 3) * .17, -1.95 + Math.sin(i * 1.05) * .15, dom); l.scale.set(.75, 1.25, .75); }
  // klimatizácia: vnútorná jednotka, vonkajšia jednotka a potrubie
  const vn = nastenna(null, m); vn.scale.setScalar(.56); vn.position.set(-.5, 1.98, -2.33); dom.add(vn);
  const von = vonkajsia(null, m); von.scale.setScalar(.56); von.position.set(2.75, .6, -1.1); von.rotation.y = .5; dom.add(von);
  const rur = new T.CatmullRomCurve3([[.4, 1.85, -2.28], [1.4, 1.85, -2.28], [1.98, 1.8, -2.25], [2.12, 1.3, -2.05], [2.2, .5, -1.8], [2.6, .36, -1.5]].map(p => new T.Vector3(...p)), false, 'catmullrom', .2); diel(new T.TubeGeometry(rur, 60, .055, 12), m.biela, 0, 0, 0, dom);
  // prúdenie chladného vzduchu
  const prud = textura(256, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.35, 'rgba(190,232,255,.95)'); g.addColorStop(.6, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); prud.wrapS = T.RepeatWrapping;
  const vetry = []; for (let i = 0; i < 6; i++) { const x = -1.2 + i * .28, map = prud.clone(); map.offset.x = -i * .37; const k = new T.CatmullRomCurve3([[x, 1.78, -1.95], [x - .02, 1.5, -1.55], [x - .05, 1.12, -1], [x - .1, .95, -.3], [x - .16, .98, .5]].map(p => new T.Vector3(...p))); const o = new T.Mesh(new T.TubeGeometry(k, 40, .022, 6), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); dom.add(o); vetry.push(map); }
  prud.dispose();
  const sl = new T.DirectionalLight(0xffffff, 2.2); sl.position.set(5, 8, 6); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.radius = 4; sl.shadow.normalBias = .03; Object.assign(sl.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 }); s.add(sl);
  const kamera = new T.PerspectiveCamera(24, 1.4, .1, 80); let cas = 0, mx = 0, cielX = 0;
  const OS = new T.Vector3(0, 1, 0), KRAJE = [[-3.05, -.42, -2.85], [4.05, -.42, -2.85], [-3.05, -.42, 2.85], [4.05, -.42, 2.85], [-2.9, 2.5, -1.1], [2.2, 2.5, -1.1], [1, 3.75, -2.05]];
  const z = { scena: s, kamera, t: 'dom',
    krok(dt) { cas += dt; mx += (cielX - mx) * Math.min(1, dt * 4); dom.rotation.y = Math.sin(cas * .32) * .3 + mx * .35; pohyb(von, cas, dt); pohyb(vn, cas, dt); vetry.forEach(v => { v.offset.x -= dt * .55; }); return true; },
    prisposob() { // najbližšia vzdialenosť, z ktorej sa dom zmestí pri každom natočení
      const zmesti = () => [-.65, -.3, 0, .3, .65].every(u => KRAJE.every(p => { const q = new T.Vector3(...p).applyAxisAngle(OS, u).project(kamera); return Math.abs(q.x) < .97 && Math.abs(q.y) < .97; }));
      for (let d = 13; d < 45; d += .5) { kamera.position.set(.62, .56, 1).setLength(d); kamera.position.y += 1; kamera.lookAt(.35, 1, -.2); kamera.updateMatrixWorld(); if (zmesti()) break; }
    },
    poKresleni() { for (const b of body || []) { const p = dom.localToWorld(new T.Vector3(...b.bod)).project(kamera); b.el.style.transform = `translate(${((p.x + 1) / 2 * z.host.clientWidth).toFixed(1)}px,${((1 - p.y) / 2 * z.host.clientHeight).toFixed(1)}px)`; } },
    koniec() { plocha.removeEventListener('pointermove', hyb); } };
  const plocha = host.closest('.db-hero') || host, hyb = e => { const b = plocha.getBoundingClientRect(); cielX = (e.clientX - b.left) / b.width * 2 - 1; }; plocha.addEventListener('pointermove', hyb, { passive: true });
  pripoj(host, z); return true;
}

window.TMS3D = { TYPY, typ, ukazka, scena, snimka, prekresli, odpoj,
  otoc: a => ziva && ziva.otoc && ziva.otoc(a), zoom: f => ziva && ziva.zoom && ziva.zoom(f), vychodzi: () => ziva && ziva.vychodzi && ziva.vychodzi(),
  stav: () => { const z = zije() ? ziva : null, p = ziva && ziva.kamera.position; return { bezi: !!(z && raf && z.hybe), typ: ziva ? ziva.t : '', uhol: p ? Math.atan2(p.x, p.z) : 0, vzdialenost: p ? p.length() : 0, setri: slabe > 0 }; } };
})();
