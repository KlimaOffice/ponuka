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

/* ---------- AUX: modely podľa rozmerov a farieb z aux-models.json (jednotka scény = 250 mm) ---------- */
const mmU = x => x / 250;
/* zaoblená doska s textúrou cez celé čelo; rohy [hore, dole] */
function doska(w, h, hr, rh, rd) {
  const s = new T.Shape(), a = w / 2, b = h / 2; rh = Math.min(rh, b * .98, a); rd = Math.min(rd, b * .98, a);
  s.moveTo(-a + rd, -b); s.lineTo(a - rd, -b); if (rd) s.quadraticCurveTo(a, -b, a, -b + rd); s.lineTo(a, b - rh); if (rh) s.quadraticCurveTo(a, b, a - rh, b); s.lineTo(-a + rh, b); if (rh) s.quadraticCurveTo(-a, b, -a, b - rh); s.lineTo(-a, -b + rd); if (rd) s.quadraticCurveTo(-a, -b, -a + rd, -b);
  const e = Math.min(.018, hr / 3), g = new T.ExtrudeGeometry(s, { depth: hr - 2 * e, bevelEnabled: true, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 3, curveSegments: 12 }), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  return g; // čelo je na z = hr - e
}
const nahoda = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; }; // rovnaký vzor pri každom vykreslení
const POVRCH = {
  'brúsený kov': f => ({ map: textura(1024, 256, (c, w, h) => { const r = nahoda(7); c.fillStyle = f; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = r() > .5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.07)'; c.fillRect(r() * w - 200, r() * h, 150 + r() * 500, 1); } }), roughness: .42, metalness: .1 }),
  'jemne brúsený': f => ({ map: textura(1024, 256, (c, w, h) => { const r = nahoda(11); c.fillStyle = f; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = 'rgba(90,100,115,.06)'; c.fillRect(r() * w - 150, r() * h, 100 + r() * 400, 1); } }), roughness: .45 }),
  'zvislé kryštálové ryhy': f => ({ map: textura(1024, 256, (c, w, h) => { const r = nahoda(5); c.fillStyle = f; c.fillRect(0, 0, w, h); for (let x = 3; x < w; x += 5) { const y = r() * h * .45; c.fillStyle = 'rgba(105,118,135,.38)'; c.fillRect(x, y, 1.6, h * (.25 + r() * .6)); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(x + 1.6, y, 1.4, h * .5); } }), roughness: .22 }),
  'brúsený kov s bodkami': f => ({ map: textura(1024, 320, (c, w, h) => { const r = nahoda(3); c.fillStyle = f; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = r() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)'; c.fillRect(r() * w - 200, r() * h, 150 + r() * 500, 1); } c.fillStyle = 'rgba(38,40,50,.85)'; for (let y = h * .38; y < h; y += 7) for (let x = 4; x < w; x += 7) if (r() < Math.pow((y - h * .36) / (h * .5), 1.5)) { c.beginPath(); c.arc(x, y, 2.1, 0, 7); c.fill(); } }), roughness: .4, metalness: .35 }),
  'brúsený grafit': f => ({ map: textura(1024, 256, (c, w, h) => { const r = nahoda(9); c.fillStyle = f; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { c.fillStyle = r() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; c.fillRect(r() * w - 200, r() * h, 150 + r() * 500, 1); } }), roughness: .42, metalness: .08 }),
  'matný s jemným vzorom po stranách': f => ({ map: textura(1024, 256, (c, w, h) => { c.fillStyle = f; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 14) for (let x = 0; x < w * .12; x += 14) { c.fillStyle = 'rgba(110,125,145,' + (.2 * (1 - x / (w * .12))) + ')'; for (const X of [x, w - x]) { c.beginPath(); c.moveTo(X, y); c.lineTo(X + 6, y + 6); c.lineTo(X, y + 12); c.lineTo(X - 6, y + 6); c.fill(); } } }), roughness: .5 }),
};
const latkaPanela = s => { const p = s.tvar.povrch, f = s.farby.panel; return p === 'čierne sklo' ? new T.MeshPhysicalMaterial({ color: f, roughness: .09, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 3 }) : POVRCH[p] ? new T.MeshStandardMaterial(POVRCH[p](f)) : mat(f, .5); };
const dierky = (farba, rx, ry, krok) => textura(rx, ry, (c, w, h) => { c.fillStyle = farba; for (let y = krok; y < h - 2; y += krok) for (let x = krok + (Math.round(y / krok) % 2 ? krok / 2 : 0); x < w - 2; x += krok) { c.beginPath(); c.arc(x, y, krok * .24, 0, 7); c.fill(); } });
const perfor = (w, h, tmava) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: dierky(tmava ? 'rgba(0,0,0,.75)' : 'rgba(75,88,105,.8)', 1024, Math.max(32, Math.round(1024 * h / w)), 11), transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
const miera = o => { o.userData.miera = true; return o; }; // z týchto dielov sa merajú rozmery

const AUXM = {
  nastenna(x) {
    const g = new T.Group(), { s, m } = x, [W, H, D] = m.rozmery.map(mmU), st = s.model3d.slice(9), tm = s.farba !== 'biela', panel = latkaPanela(s), telom = mat(s.farby.telo, .45), spod = mat(s.farby.spodok, .5), chrom = mat(0xd5dae0, .18, { metalness: .9 }), tien = mat(tm ? 0x08090b : 0x59636f, .8);
    const lam = new T.Group(); let py, ph; // stred a výška panela
    if (st === 'c') {
      miera(diel(telo([[0, -H / 2, .02], [0, H / 2, .03], [D * .97, H / 2, D * .2], [D * .97, -H * .27, .01], [D * .9, -H * .285, .01], [D * .9, -H * .42, .04], [D * .45, -H / 2, .05]], W, .025), telom, 0, 0, 0, g));
      const linka = !!s.tvar.linka, hore = linka ? .36 : .4; ph = H * (hore + .265); py = H * (hore - .265) / 2;
      miera(diel(doska(W - .004, ph, .05, .02, .05), panel, 0, py, D - .042, g));
      if (linka) diel(kvader(W * .995, .022, .03, .006), s.farba === 'čierna' ? chrom : tien, 0, H * hore + .016, D - .018, g);
      diel(kvader(W * .87, H * .18, .03, .01), tien, 0, -H * .375, D * .885, g);
      lam.position.set(0, -H * .288, D * .915); g.add(lam); diel(kvader(W * .855, H * .165, .022, .01), spod, 0, -H * .0825, 0, lam); const p = perfor(W * .84, H * .15, tm); p.position.set(0, -H * .0825, .013); lam.add(p);
    } else if (st === 'q') {
      miera(diel(telo([[0, -H / 2, .03], [0, H / 2, .04], [D * .93, H / 2, D * .3], [D * .96, 0, .3], [D * .93, -H * .34, .06], [D * .82, -H * .46, .1], [D * .5, -H / 2, .06]], W, .1), telom, 0, 0, 0, g));
      ph = H * .72; py = H * .035; miera(diel(doska(W * .992, ph, .06, .16, .03), panel, 0, py, D - .052, g));
      if (s.tvar.linka) diel(kvader(W * .985, .018, .03, .006), chrom, 0, -H * .335, D - .02, g);
      const f = diel(kvader(W * .865, H * .135, .04, .02), tien, 0, -H * .415, D * .88, g); f.rotation.x = .3;
      lam.position.set(0, -H * .347, D * .955); g.add(lam); diel(kvader(W * .855, H * .13, .025, .012), spod, 0, -H * .065, 0, lam); lam.rotation.x = .32;
    } else if (st === 'j') {
      const uz = s.farba === 'čierna' ? .93 : .965;
      miera(diel(telo([[0, -H * .3, .02], [0, H / 2, .04], [D * .9, H / 2, D * .22], [D * .95, H * .1, .3], [D * .92, -H * .32, .03]], W * .985, .06), telom, 0, 0, 0, g));
      miera(diel(telo([[0, -H / 2, .03], [0, -H * .3, 0], [D * .92, -H * .3, 0], [D * .86, -H * .4, .12], [D * .6, -H / 2, .12]], W * uz, .08), spod, 0, 0, 0, g));
      ph = H * .83; py = H * .083; miera(diel(doska(W, ph, .07, s.farba === 'čierna' ? .05 : .11, s.farba === 'čierna' ? .05 : .12), panel, 0, py, D - .064, g));
      const f = diel(kvader(W * .84, H * .13, .03, .02), tien, 0, -H * .405, D * .8, g); f.rotation.x = .62;
      lam.position.set(0, -H * .345, D * .925); g.add(lam); diel(kvader(W * .83, H * .125, .022, .01), spod, 0, -H * .062, 0, lam); lam.rotation.x = .6;
    } else { // C-Pro: dve perforované lamely medzi zaoblenými bočnicami
      miera(diel(telo([[0, -H * .46, .02], [0, H / 2, .03], [D * .92, H / 2, D * .18], [D * .95, -H * .24, .02], [D * .55, -H * .3, .05], [D * .5, -H * .46, .05]], W, .04), telom, 0, 0, 0, g));
      ph = H * .74; py = H * .13; miera(diel(doska(W * .998, ph, .05, .13, .02), panel, 0, py, D - .042, g));
      for (const q of [-1, 1]) for (const [y, z] of [[-.31, .8], [-.415, .62]]) miera(diel(new T.CylinderGeometry(H * .085, H * .085, W * .045, 32).rotateZ(Math.PI / 2), telom, q * W * .477, H * y, D * z, g));
      for (const [y, z] of [[-.31, .8], [-.415, .62]]) { diel(new T.CylinderGeometry(H * .075, H * .075, W * .905, 28).rotateZ(Math.PI / 2), spod, 0, H * y, D * z, g); const p = perfor(W * .9, H * .1, true); p.position.set(0, H * y, D * z + H * .0765); g.add(p); }
    }
    rad(kvader(W * .82, .012, .03, .005), tien, 5, (o, i) => o.position.set(0, H / 2 + .001, D * (.14 + i * .11)), g).castShadow = false;
    const z = D + .004; displej(H * .13, g, W * .37, py + ph * .02, z);
    const dioda = new T.Mesh(new T.CircleGeometry(.014, 16), new T.MeshBasicMaterial({ color: 0x4ade80, toneMapped: false })); dioda.position.set(W * .37 + H * .19, py + ph * .02, z); g.add(dioda);
    g.userData = { lamela: st === 'cpro' ? null : lam, zaklad: lam.rotation.x, stena: true };
    return g;
  },
  konzola(x) {
    const g = new T.Group(), [W, H, D] = x.m.rozmery.map(mmU), b = mat(x.s.farby.telo, .45), p = mat(x.s.farby.panel, .4), tien = mat(0x59636f, .8);
    miera(diel(telo([[0, -H / 2, .03], [0, H / 2, .04], [D * .8, H / 2, .14], [D * .95, H * .36, .1], [D * .95, -H * .46, .08], [D * .85, -H / 2, .05]], W, .045), b, 0, 0, 0, g));
    miera(diel(doska(W * .93, H * .6, .05, .06, .03), p, 0, H * .07, D - .042, g));
    const d = perfor(W * .88, H * .53, false); d.position.set(0, H * .06, D + .003); g.add(d);
    diel(kvader(W * .8, .02, D * .34, .01), tien, 0, H / 2 - .006, D * .42, g);
    const lam = new T.Group(); lam.position.set(0, H / 2 + .002, D * .25); g.add(lam); diel(kvader(W * .79, .018, D * .33, .008), b, 0, 0, D * .165, lam); lam.rotation.x = -.45;
    diel(kvader(W * .93, H * .012, .02, .004), tien, 0, -H * .255, D * .95, g);
    diel(kvader(W * .9, H * .1, .02, .02), tien, 0, -H * .37, D * .948, g); rad(kvader(W * .89, .012, .03, .004), p, 5, (o, i) => o.position.set(0, -H * .41 + i * H * .02, D * .955), g);
    displej(H * .06, g, W * .34, H * .415, D * .915).rotation.x = -.5;
    g.userData = { lamela: lam, zaklad: -.45 }; return g;
  },
  podstropna(x) {
    const g = new T.Group(), [W, H, D] = x.m.rozmery.map(mmU), b = mat(x.s.farby.telo, .45), p = mat(x.s.farby.panel, .4), tien = mat(0x4a525d, .8), sv = mat(0xd9dde1, .5);
    miera(diel(telo([[0, -H / 2, .03], [0, H / 2, .04], [D * .62, H / 2, .2], [D * .98, H * .3, .3], [D * .98, -H * .47, .06], [D * .9, -H / 2, .04]], W, .05), b, 0, 0, 0, g));
    miera(diel(doska(W * .955, H * .46, .04, .03, .02), p, 0, H * .06, D - .034, g));
    diel(kvader(W * .88, H * .055, .08, .02), tien, 0, H * .425, D * .8, g).rotation.x = -.75;
    const lam = new T.Group(); lam.position.set(0, H * .45, D * .77); g.add(lam); diel(kvader(W * .87, .016, .2, .008), p, 0, 0, .1, lam); lam.rotation.x = .45;
    diel(kvader(W * .92, H * .33, .02, .02), tien, 0, -H * .315, D * .985, g);
    const n = 15; rad(kvader(W * .915, .015, .03, .004), sv, n, (o, i) => o.position.set(0, -H * .47 + i * H * .31 / (n - 1), D * .995), g);
    rad(kvader(.03, H * .325, .035, .005), sv, Math.round(W * 2), (o, i, k = Math.round(W * 2) - 1) => o.position.set(-W * .455 + i * W * .91 / k, -H * .315, D * .997), g);
    diel(kvader(.13, .13, .02, .015), mat(0x101216, .3), W * .38, H * .2, D + .004, g); displej(.055, g, W * .38, H * .2, D + .018);
    g.userData = { lamela: lam, zaklad: .45 }; return g;
  },
  kazeta(x) {
    const g = new T.Group(), [B, V] = x.m.rozmery.map(mmU), [A, , P] = x.m.panel.map(mmU), kov = mat(x.s.farby.telo, .4, { metalness: .5 }), b = mat(x.s.farby.panel, .4), tien = mat(0x2c333c, .8), lam = [];
    diel(kvader(B, B, V, .05), kov, 0, 0, -V / 2, g); for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) diel(kvader(.12, .12, .03, .01), kov, a * B / 2, c * B / 2, -V * .35, g);
    miera(diel(doska(A, A, P, .05, .05), b, 0, 0, 0, g)); const c = P;
    diel(doska(A * .84, A * .84, .02, A * .2, A * .2), mat(0xe6e9ec, .5), 0, 0, c - .008, g); // zaoblený prstenec s výduchmi
    diel(doska(A * .56, A * .56, .05, A * .07, A * .07), b, 0, 0, c, g);
    diel(kvader(A * .46, A * .46, .012, .02), tien, 0, 0, c + .05, g); rad(kvader(A * .455, .022, .03, .006), b, 17, (o, i) => o.position.set(0, (i - 8) * A * .0268, c + .056), g); rad(kvader(.022, A * .455, .026, .006), b, 3, (o, i) => o.position.set((i - 1) * A * .15, 0, c + .058), g);
    for (let i = 0; i < 4; i++) {
      const k = new T.Group(); k.rotation.z = i * Math.PI / 2; g.add(k); diel(kvader(A * .5, A * .085, .02, .03), tien, 0, A * .355, c + .012, k);
      const l = new T.Group(); l.position.set(0, A * .318, c + .025); k.add(l); diel(kvader(A * .49, A * .075, .016, .008), b, 0, A * .0375, 0, l); l.rotation.x = .5; lam.push(l);
    }
    g.position.z = V; const o = new T.Group(); o.add(g); o.userData = { lamely: lam, zaklad: .5, strop: true }; return o;
  },
  kanalova(x) {
    const g = new T.Group(), [W, H, D] = x.m.rozmery.map(mmU), kov = mat(x.s.farby.telo, .35, { metalness: .55 }), iz = mat(x.s.farby.panel, .95), modra = mat(x.s.farby.spodok, .4, { metalness: .3 }), med = mat(0xc98a4b, .3, { metalness: .8 }), b = mat(0xe9ecee, .5);
    miera(diel(kvader(W, H, D * .62, .02), kov, 0, 0, D * .31, g)); const s = new T.Shape(); s.moveTo(-W / 2, -H / 2); s.lineTo(W / 2, -H / 2); s.lineTo(W / 2, H / 2); s.lineTo(-W / 2, H / 2); s.closePath();
    const d = new T.Path(), ow = W * .38, oh = H * .3; d.moveTo(-ow, -oh); d.lineTo(-ow, oh); d.lineTo(ow, oh); d.lineTo(ow, -oh); d.closePath(); s.holes.push(d);
    miera(diel(new T.ExtrudeGeometry(s, { depth: D * .38, bevelEnabled: false }), iz, 0, 0, D * .62, g));
    diel(kvader(ow * 2, oh * 1.9, .02, .005), modra, 0, 0, D * .68, g).rotation.x = -.35; rad(kvader(.008, oh * 1.9, .03, .002), mat(0x87b4dd, .4), 46, (o, i) => { o.position.set(-ow + .04 + i * (ow * 2 - .08) / 45, 0, D * .69); o.rotation.x = -.35; }, g);
    for (const [w, h, X, Y] of [[ow * 2 + .1, .04, 0, oh + .02], [ow * 2 + .1, .04, 0, -oh - .02], [.04, oh * 2 + .08, ow + .02, 0], [.04, oh * 2 + .08, -ow - .02, 0]]) diel(kvader(w, h, .05, .008), kov, X, Y, D + .012, g);
    diel(kvader(.3, H * .86, D * .42, .02), b, W / 2 + .15, 0, D * .32, g); for (const [z, y, k] of [[.68, .12, .05], [.76, -.02, .035]]) diel(new T.CylinderGeometry(k, k, .24, 16).rotateZ(Math.PI / 2), med, W / 2 + .12, y, D * z, g); diel(new T.CylinderGeometry(.05, .05, .2, 16).rotateZ(Math.PI / 2), b, W / 2 + .1, -H * .34, D * .86, g);
    for (const a of [-1, 1]) for (const z of [.1, .9]) diel(kvader(.16, .02, .14, .01), kov, a * (W / 2 + .06), H / 2 - .03, D * z, g);
    g.userData = { zhora: true }; return g;
  },
  vonkajsia(v) {
    const g = new T.Group(), [W, H, D] = v.rozmery.map(mmU), b = mat(v.farba, .4), sv = mat(0xe2e5e8, .5), tm = mat(0x39424e, .55), z = D - .03, dva = v.styl === 'dva ventilátory', mriez = dva || v.styl === 'mriežka', bok = W * (mriez ? .28 : .27), R = Math.min(H * (dva ? .205 : .42), (W - bok) * .46), fx = -W / 2 + (W - bok) / 2 + .02, stredy = dva ? [H * .235, -H * .235] : [0], vr = [];
    const s = new T.Shape(); s.moveTo(-W / 2, -H / 2); s.lineTo(W / 2, -H / 2); s.lineTo(W / 2, H / 2); s.lineTo(-W / 2, H / 2); s.closePath();
    for (const y of stredy) { const d = new T.Path(); d.absarc(fx, y, R, 0, Math.PI * 2, true); s.holes.push(d); }
    miera(diel(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelOffset: -.012, bevelThickness: .01, bevelSegments: 2, curveSegments: 48 }), b, 0, 0, z - .05, g));
    miera(diel(kvader(W, H, D * .6, .02), b, 0, 0, D * .3, g)); diel(kvader(W + .03, .05, D, .02), sv, 0, H / 2, D / 2, g);
    for (const a of [-1, 1]) diel(kvader(.04, H - .02, D - .08, .015), b, a * (W / 2 - .02), 0, D / 2 - .02, g);
    for (const y of stredy) {
      diel(new T.CylinderGeometry(R, R, D * .3, 48, 1, true).rotateX(Math.PI / 2), mat(0x68737f, .6, { side: T.DoubleSide }), fx, y, z - D * .15, g); diel(new T.CircleGeometry(R, 48), mat(0x171c23, .8), fx, y, D * .605, g);
      const l = vrtula(R * .9, mat(mriez ? 0x3c4654 : 0x48639a, .45), g); l.position.set(fx, y, z - D * .16); vr.push(l);
      if (mriez) { const q = R * 1.06, n = 23; for (const a of [0, 1]) rad(kvader(a ? .01 : q * 2, a ? q * 2 : .01, .014, .003), tm, a ? 13 : n, (o, i) => { const p = -q + i * 2 * q / ((a ? 13 : n) - 1); o.position.set(fx + (a ? p : 0), y + (a ? 0 : p), z + .035 + a * .008); }, g); }
      else { // špirálová mriežka
        for (let i = 1; i <= 7; i++) diel(new T.TorusGeometry(R * (.14 + i * .123), .008, 6, 56), sv, fx, y, z + .03, g);
        const kr = new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(R * .14, 0, 0), new T.Vector3(R * .62, R * .06, 0), new T.Vector3(R * .8, R * .6, 0)), 10, .008, 5); rad(kr, sv, 30, (o, i) => { o.position.set(fx, y, z + .034); o.rotation.z = i * Math.PI / 15; }, g);
        diel(new T.CylinderGeometry(R * .15, R * .15, .03, 32).rotateX(Math.PI / 2), b, fx, y, z + .035, g);
      }
    }
    const px = W / 2 - bok / 2;
    if (v.styl === 'šípka') for (const a of [-1, 1]) { const o = diel(kvader(.014, H * .5, .012, .003), tm, W / 2 - bok + .02, a * H * .235, z + .012, g); o.rotation.z = a * .13; }
    else { diel(doska(bok * .8, H * (dva ? .8 : .9), .03, .05, .05), sv, px, dva ? H * .04 : 0, z + .002, g); diel(doska(bok * .74, H * (dva ? .785 : .875), .036, .045, .045), b, px, dva ? H * .04 : 0, z + .004, g); if (mriez) diel(kvader(.2, .08, .03, .015), tm, px, dva ? 0 : H * .2, z + .04, g); }
    diel(kvader(.12, H * .4, D * .45, .03), sv, W / 2 + .05, -H * .22, D * .5, g); for (const [y, k] of [[-.3, .045], [-.2, .03]]) diel(new T.CylinderGeometry(k, k, .1, 14).rotateZ(Math.PI / 2), mat(0xc98a4b, .3, { metalness: .8 }), W / 2 + .14, H * y, D * .5, g);
    for (const a of [-1, 1]) diel(kvader(.2, .06, D + .06, .015), tm, a * W * .3, -H / 2 - .03, D / 2, g);
    g.userData = { vrtule: vr }; return g;
  }
};
/* vnútorné jednotky pod sebou, vonkajšia vedľa nich; všetko v skutočnom pomere veľkostí */
function auxModel(t) {
  const k = TMSAux.rozober(t), g = new T.Group(), u = { vrtule: [], lamely: [], casti: [] }, kusy = k.vnut.map(x => ({ x, o: (AUXM[x.s.typ])(x), r: x.m.panel ? [x.m.panel[0], x.m.panel[1]] : x.m.rozmery }));
  const V = kusy.reduce((a, p) => a + mmU(p.r[1]), 0) + .3 * (kusy.length - 1), S = kusy.length ? Math.max(...kusy.map(p => mmU(p.r[0]))) : 0, hv = k.von ? mmU(k.von.rozmery[1]) : 0; let y = k.von && kusy.length === 1 ? Math.max(hv, V) / 2 : V / 2; // jedna jednotka je zarovnaná hornou hranou s vonkajšou
  for (const p of kusy) { const h = mmU(p.r[1]); p.o.position.y = y - h / 2; y -= h + .3; p.o.userData.id = p.x.id; g.add(p.o); u.casti.push(p.o); const q = p.o.userData; if (q.lamela) u.lamely.push([q.lamela, q.zaklad]); for (const l of q.lamely || []) u.lamely.push([l, q.zaklad]); }
  if (k.von) { const o = AUXM.vonkajsia(k.von); o.userData.id = '*' + k.von.id; if (kusy.length) o.position.set(S / 2 + .5 + mmU(k.von.rozmery[0]) / 2, 0, 0); g.add(o); u.casti.push(o); u.vrtule = o.userData.vrtule; }
  const t0 = k.vnut[0] ? k.vnut[0].s.typ : 'vonkajsia'; u.stena = t0 === 'nastenna'; u.strop = t0 === 'kazeta' && !k.von; u.smer = t0 === 'kazeta' ? [-.3, -.22, 1] : t0 === 'kanalova' ? [.5, .55, 1] : k.von && !k.vnut.length ? [.42, .3, 1] : [k.von ? -.42 : -.5, .22, 1];
  g.userData = u; return g;
}
/* skutočné rozmery nakresleného modelu v mm, na kontrolu */
function zmeraj(model) {
  model.updateWorldMatrix(true, true);
  return (model.userData.casti || []).map(o => {
    const b = new T.Box3(), inv = o.matrixWorld.clone().invert();
    o.traverse(x => { if (x.userData.miera) { x.geometry.computeBoundingBox(); b.union(x.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(x.matrixWorld))); } });
    return { id: o.userData.id, mm: b.getSize(new T.Vector3()).toArray().map(v => Math.round(v * 250)) };
  });
}

/* scéna s jedným modelom: vystredený, rovnako veľký, so svetlom a tieňom */
function vystava(t) {
  const scena = new T.Scene(), aux = /^aux:/.test(t), model = aux ? auxModel(t) : (MODEL[t] || nastenna)(null, latky()), box = new T.Box3().setFromObject(model), s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), k = 2 / Math.max(s.x * .62, s.y, s.z);
  const drziak = new T.Group(); model.position.sub(c); drziak.add(model); drziak.scale.setScalar(k); scena.add(drziak);
  scena.environment = okolie; scena.environmentIntensity = .5;
  const sl = new T.DirectionalLight(0xffffff, 1.75), strop = model.userData.strop, stena = aux ? model.userData.stena : t === 'nastenna' || t === 'bezprievanova'; sl.position.set(-2, strop ? 1.2 : 5, 3.1); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.radius = 5; sl.shadow.normalBias = .02;
  Object.assign(sl.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 12 }); scena.add(sl);
  if (!strop) { const p = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ color: 0x0b1f3a, opacity: .2 })); if (stena) p.position.z = -s.z * k / 2 - .01; else { p.rotation.x = -Math.PI / 2; p.position.y = -s.y * k / 2 - .01; } p.receiveShadow = true; scena.add(p); }
  const kamera = new T.PerspectiveCamera(28, 1.5, .1, 60), polomer = Math.hypot(s.x, s.y, s.z) * k / 2;
  const smer = new T.Vector3(...(aux ? model.userData.smer : t === 'kazeta' ? [-.22, -.12, 1] : [t === 'vonkajsia' || t === 'multi' ? .42 : -.5, strop ? -.3 : .3, 1])).normalize(), okraj = s.y > s.x ? 1 : .88;
  if (aux) { // presné orezanie: dlhá jednotka vyplní celú šírku
    const px = new T.Vector3(smer.z, 0, -smer.x).normalize(), hx = (Math.abs(px.x) * s.x + Math.abs(px.z) * s.z) * k / 2, hy = s.y * k / 2 * .97 + s.z * k * .2, hz = (Math.abs(smer.x) * s.x + smer.z * s.z) * k / 2, tg = Math.tan(T.MathUtils.degToRad(14));
    return { scena, kamera, model, polomer, smer, vzdialenost: pomer => Math.max(hy / tg, hx / (tg * pomer)) * 1.06 + hz * .8 };
  }
  return { scena, kamera, model, polomer, smer, vzdialenost: pomer => polomer / Math.sin(T.MathUtils.degToRad(14)) * (pomer < 1.3 ? 1.3 / Math.max(.5, pomer) : 1) * okraj };
}
function pohyb(model, cas, dt) {
  const u = model.userData; for (const v of u.vrtule || []) v.rotation.z -= dt * 7;
  const k = Math.sin(cas * .9) * .22; if (u.lamela) u.lamela.rotation.x = u.zaklad + k; for (const l of u.lamely || []) if (l.isObject3D) l.rotation.x = u.zaklad + k; else l[0].rotation.x = l[1] + k * .8;
}

/* ---------- interaktívna ukážka ---------- */
async function ukazka(host, t) {
  if (!await priprav() || !host.isConnected) return false;
  const v = vystava(t), { scena, kamera, model, smer } = v;
  kamera.position.copy(smer);
  const o = new T.OrbitControls(kamera, platno); o.enablePan = false; o.enableDamping = true; o.dampingFactor = .09; o.enableZoom = false; o.autoRotateSpeed = 1.1; o.minPolarAngle = .35; o.maxPolarAngle = model.userData.strop ? 2.6 : 1.62;
  let cas = 0, dotyk = false, zakl = 0;
  const z = { scena, kamera, t, model,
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
  pripoj(host, z); // až po odpojení predošlého modelu, ten plátnu ovládanie zruší
  platno.style.touchAction = 'pan-y'; // zvislý ťah prstom ďalej posúva stránku
  platno.tabIndex = 0; platno.setAttribute('role', 'img'); platno.setAttribute('aria-label', '3D model: ' + nazov(t) + '. Šípkami sa otáča.');
  return true;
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

const nazov = t => TYPY[t] || (window.TMSAux ? TMSAux.nazov(t) : '');
window.TMS3D = { TYPY, typ, nazov, ukazka, scena, snimka, prekresli, odpoj,
  otoc: a => ziva && ziva.otoc && ziva.otoc(a), zoom: f => ziva && ziva.zoom && ziva.zoom(f), vychodzi: () => ziva && ziva.vychodzi && ziva.vychodzi(),
  stav: () => { const z = zije() ? ziva : null, p = ziva && ziva.kamera.position; return { bezi: !!(z && raf && z.hybe), typ: ziva ? ziva.t : '', uhol: p ? Math.atan2(p.x, p.z) : 0, vzdialenost: p ? p.length() : 0, setri: slabe > 0, casti: ziva && ziva.model ? zmeraj(ziva.model) : [] }; } };
})();
