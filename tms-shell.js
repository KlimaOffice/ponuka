/* Spoločný obal modulov: menu vľavo, vzhľad (svetlý/tmavý, farba), 3D efekty, Ctrl+K hľadanie, záloha. */
(function(g){
'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LS=g.localStorage;
const ACC={1:'sukromny',2:'klima',3:'elsys',4:'stavba',5:'kalendar',6:'rozpocet',7:''};
const MODS={1:{name:'Súkromný čas',a:'#c084fc',page:'sukromny.html',ns:'sukromny'},2:{name:'Klima Office',a:'#22d3ee',page:'klima-office.html',ns:'klimaoffice'},3:{name:'Práca ElsysPro',a:'#fbbf24',page:'elsys.html',ns:'elsys'},4:{name:'Stavba novodomu',a:'#34d399',page:'stavba.html',ns:'stavba'},5:{name:'Kalendár',a:'#fb7185',page:'calendar.html',ns:'tms'},6:{name:'Rozpočet',a:'#a3e635',page:'rozpocet.html',ns:'rozpocet'},7:{name:'Prehľad',a:'#60a5fa',page:'prehlad.html',ns:'prehlad'}};
const I={home:'<path d="M3 11l9-8 9 8v10H3zM9 21v-6h6v6"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',flag:'<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',book:'<path d="M4 4h12a4 4 0 014 4v12H8a4 4 0 01-4-4zM4 16a4 4 0 014-4h12"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 100-6M21 20c0-2-1.5-4-4-4.6"/>',box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',file:'<path d="M6 2h9l5 5v15H6zM14 2v6h6"/>',check:'<path d="M20 6L9 17l-5-5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',heart:'<path d="M20.8 5.6a5 5 0 00-7.1 0L12 7.3l-1.7-1.7a5 5 0 00-7.1 7.1L12 21.5l8.8-8.8a5 5 0 000-7.1z"/>',gift:'<rect x="3" y="8" width="18" height="4"/><path d="M12 8v13M5 12v9h14v-9M8 8a2.5 2.5 0 110-5c2 0 4 2 4 5 0-3 2-5 4-5a2.5 2.5 0 110 5"/>',plane:'<path d="M2 14l20-9-9 20-2-9z"/>',smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14a5 5 0 008 0M9 9h.01M15 9h.01"/>',repeat:'<path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3"/>',kanban:'<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="7" rx="1"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',wallet:'<path d="M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',spark:'<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z"/>',piggy:'<path d="M5 11a7 7 0 0114 0c0 2-1 3-2 4v3h-3v-2H10v2H7v-3c-1-1-2-2-2-4zM19 9h2v3M9 8h.01"/>',gantt:'<path d="M3 6h9M7 12h12M5 18h8"/>',img:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',tool:'<path d="M14.7 6.3a4 4 0 005 5L21 13l-8 8-4-4 8-8zM3 21l4-4"/>',cloud:'<path d="M17 18H7a4 4 0 010-8 5 5 0 0110 1 3.5 3.5 0 010 7z"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.3l2-1.5-2-3.4-2.3.9a7 7 0 00-2.2-1.3L14 3h-4l-.4 2.4a7 7 0 00-2.2 1.3l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .9.1 1.3l-2 1.5 2 3.4 2.3-.9a7 7 0 002.2 1.3L10 21h4l.4-2.4a7 7 0 002.2-1.3l2.3.9 2-3.4-2-1.5c.1-.4.1-.9.1-1.3z"/>',palette:'<path d="M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a4 4 0 004-4c0-5-4.5-10-9-10zM7.5 11h.01M10 7h.01M15 7h.01"/>',arrow:'<path d="M19 12H5M11 6l-6 6 6 6"/>'};
const PAL=[['Farba modulu','',''],['Fialová','#c084fc','#7c3aed'],['Modrá','#38bdf8','#2563eb'],['Zelená','#34d399','#16a34a'],['Žltá','#fbbf24','#f97316'],['Ružová','#fb7185','#e11d48'],['Limetková','#a3e635','#65a30d']];
const Shell={I,MODS,esc};
/* ---------- vzhľad ---------- */
function applyPrefs(){const d=document.documentElement;d.dataset.density=LS.getItem('tms.density')||'normal';d.dataset.scale=LS.getItem('tms.scale')||'m'}
function applyTheme(){applyPrefs();let t=LS.getItem('tms.theme')||'dark';if(t==='auto')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t;const m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='light'?'#f5f6f8':'#0b0c10'}
function applyAccent(){const r=document.documentElement.style,ac=LS.getItem('tms.accent')||'';if(ac&&ac.indexOf('|')>0){const p=ac.split('|');r.setProperty('--a',p[0]);r.setProperty('--b',p[1])}else if(Shell.cur){r.setProperty('--a',Shell.cur.a);r.setProperty('--b',Shell.cur.b)}}
applyTheme();
try{matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if((LS.getItem('tms.theme')||'dark')==='auto')applyTheme()})}catch(e){}
Shell.applyTheme=applyTheme;Shell.applyAccent=applyAccent;
/* ---------- zostavenie stránky ---------- */
Shell.build=function(o){
  Shell.cur=o;document.title=o.name+' – Time Management System';
  try{if(LS.getItem('tms.nav')==='min')document.documentElement.dataset.nav='min'}catch(e){}
  const ic=p=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
  document.body.innerHTML='<a class="skip" href="#view" onclick="document.getElementById(\'view\').focus();return false">Preskočiť na obsah</a><div id="app"><aside id="side" aria-label="Hlavné menu"><button class="brand" id="mswb" aria-haspopup="true" aria-label="Prepnúť modul"><span class="ico"><svg viewBox="0 0 24 24" id="mico">'+(o.ico||'')+'</svg></span><span class="bt"><b id="mtitle">'+esc(o.name)+'</b><small>Time Management System</small></span><svg class="chev" viewBox="0 0 24 24"><path d="M7 15l5 5 5-5M7 9l5-5 5 5"/></svg></button>'
   +'<button class="sbtn" id="back" title="Hlavné menu"><svg viewBox="0 0 24 24">'+I.arrow+'</svg><span>Hlavné menu</span></button>'
   +'<nav id="tabs" aria-label="Záložky modulu"></nav><div class="sidefoot">'+userBlock()+'<div id="sync" title="Synchronizácia" role="button" tabindex="0"><i></i><span id="synct"></span></div><div class="frow"><button class="sbtn" id="bset" title="Nastavenia"><svg viewBox="0 0 24 24">'+I.gear+'</svg><span>Nastavenia</span></button><button class="sbtn" id="bui" title="Vzhľad a záloha"><svg viewBox="0 0 24 24">'+I.palette+'</svg><span>Vzhľad a záloha</span></button><button class="sbtn" id="bcol" title="Zbaliť / rozbaliť menu (Ctrl B)"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg><span>Zbaliť menu</span></button></div></div></aside><div id="scrim"></div>'
   +'<main id="main"><header id="top"><button class="tic" id="tnav" aria-label="Otvoriť menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><div class="crumb"><span id="cmod">'+esc(o.name)+'</span><i>/</i><h1 id="ttl"></h1></div>'
   +'<button class="tsrch" id="tsrch" aria-label="Hľadať a príkazy (Ctrl K)"><svg viewBox="0 0 24 24">'+I.search+'</svg><span>Hľadať alebo spustiť príkaz…</span><kbd>Ctrl K</kbd></button>'
   +'<button class="tic" id="tquick" title="Rýchle pridanie (Ctrl medzerník)" aria-label="Rýchle pridanie: výdavok, udalosť, poznámka, časovač"><svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg></button><button class="tic" id="tsyn" aria-label="Stav synchronizácie"><i></i></button><button class="tic" id="tth" title="Svetlý / tmavý režim (Shift D)" aria-label="Svetlý alebo tmavý režim"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button><button class="tic" id="tkh" title="Klávesové skratky (?)" aria-label="Klávesové skratky"><b>?</b></button><button class="btn" id="tadd" title="Pridať (N)">+ Pridať</button></header>'
   +'<div id="stage"><div id="view" tabindex="-1"><div class="skel"><i class="h"></i><i></i><i></i><i></i></div></div></div></main></div><div id="msw" role="menu"></div><div id="toasts" role="status" aria-live="polite"></div><div id="modal"><div class="dlg" id="dlg" role="dialog" aria-modal="true"></div></div><div id="lb"><img alt=""></div><div id="gs"><div class="box"><input type="text" id="gsin" placeholder="Hľadaj v dátach alebo napíš príkaz…" autocomplete="off" aria-label="Hľadať a príkazy"><div class="res" id="gsres"></div><div class="gf"><span>↑↓ výber</span><span>Enter spustiť</span><span>Esc zavrieť</span></div></div></div>';
  applyAccent();
  $('#bui').onclick=uiModal;$('#tsrch').onclick=openSearch;$('#sync').onclick=syncModal;
  $('#tsyn').onclick=()=>{const b=$('#sync');if(b)b.click()};
  paintSync();if(g.TMSSync)g.TMSSync.on(paintSync);$('#tquick').onclick=()=>g.TMSRychlo.open();$('#tth').onclick=toggleTheme;$('#tkh').onclick=keyHelp;$('#tadd').onclick=()=>{const b=addBtn();if(b)b.click()};
  if($('#blogout'))$('#blogout').onclick=doLogout;
  $('#bcol').onclick=toggleNav;$('#tnav').onclick=()=>document.body.classList.toggle('navopen');$('#scrim').onclick=()=>document.body.classList.remove('navopen');
  $('#tabs').addEventListener('click',()=>document.body.classList.remove('navopen'));$('#side .sidefoot').addEventListener('click',e=>{if(e.target.closest('#bset,#bui'))document.body.classList.remove('navopen')});
  $('#mswb').onclick=e=>{e.stopPropagation();modSwitch()};
  document.addEventListener('click',e=>{const m=$('#msw');if(m&&m.classList.contains('show')&&!e.target.closest('#msw'))m.classList.remove('show')});
  document.addEventListener('keydown',shortcuts);
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'){e.preventDefault();toggleNav()}});
  document.addEventListener('keydown',e=>{if(!e.altKey||e.ctrlKey||e.metaKey||!/^[1-7]$/.test(e.key))return;const m=MODS[+e.key];if(!m||m.page===location.pathname.split('/').pop())return;e.preventDefault();goMod(+e.key)});
  /* prístupnosť: fokus do okna, návrat fokusu, Tab zostane v okne */
  const mo=$('#modal');Shell.dialog(mo);
  mo.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.defaultPrevented&&e.target.id!=='askv'&&((e.ctrlKey||e.metaKey)||(e.target.tagName==='INPUT'&&e.target.type!=='checkbox'&&e.target.type!=='file'))&&e.target.tagName!=='BUTTON'){const p=mo.querySelector('#msave');if(p){e.preventDefault();p.click()}}});
  $('#view').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.getAttribute&&e.target.getAttribute('role')==='button'&&e.target.tagName!=='BUTTON'){e.preventDefault();e.target.click()}});
  setTimeout(()=>{if(g.TMSSync)g.TMSSync.daily().catch(()=>{}).then(backupNudge);else backupNudge()},3000);
  initFx();
};
/* raz za 14 dní pripomenie zálohu dát (len ak nejaké dáta existujú) */
function backupNudge(){try{const last=+LS.getItem('tms.lastBackup')||0,has=['sukromny','elsys','stavba','rozpocet'].some(n=>(LS.getItem(n+'.docs')||'[]').length>20),sn=+LS.getItem('tms.nudged')||0;if(!has||Date.now()-last<14*864e5||Date.now()-sn<3*864e5)return;LS.setItem('tms.nudged',String(Date.now()));Shell.toast(last?'Poslednú zálohu dát si robil pred '+Math.round((Date.now()-last)/864e5)+' dňami.':'Zatiaľ si nerobil zálohu dát.',{ms:9000,action:{label:'Zálohovať',run:Shell.backup}})}catch(e){}}
/* prihlásený používateľ (TMSAuth): e-mail a odhlásenie */
const allowed=()=>Object.keys(MODS).filter(k=>!g.TMSAuth||!g.TMSAuth.canUse||!ACC[k]||g.TMSAuth.canUse(ACC[k]));
function userBlock(){const A=g.TMSAuth,em=A&&A.email?A.email():'';if(!em)return '';return '<div class="usr" id="usr"><span class="av" aria-hidden="true">'+esc(em.charAt(0).toUpperCase())+'</span><span class="un" title="'+esc(em)+'">'+esc(em)+'</span>'+(A.isAdmin&&A.isAdmin()?'<a class="ob" href="sprava.html" title="Správa používateľov" aria-label="Správa používateľov" style="display:inline-flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M17 11a3 3 0 100-6M18.5 14.5a6 6 0 013 5.5"/></svg></a>':'')+'<button class="ob" id="blogout" type="button" title="Odhlásiť sa" aria-label="Odhlásiť sa"><svg viewBox="0 0 24 24"><path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3M16 8l4 4-4 4M20 12H9"/></svg></button></div>'}
function doLogout(){const A=g.TMSAuth;if(!A)return;if(confirm('Odhlásiť sa z '+(A.email()||'účtu')+'? Dáta ostanú uložené v tomto zariadení.'))A.logout()}
Shell.logout=doLogout;
function modUrl(k){const m=MODS[k];return(k===2?(/Electron/i.test(navigator.userAgent)?'klima-office.html':'app.html'):m.page)+'?hub=1'}
function goMod(k){try{sessionStorage.setItem('tms.arrive',String(k))}catch(x){}location.href=modUrl(k)}
function toggleNav(){const d=document.documentElement;if(d.dataset.nav==='min'){delete d.dataset.nav;LS.setItem('tms.nav','full')}else{d.dataset.nav='min';LS.setItem('tms.nav','min')}const s=$('#bcol span');if(s)s.textContent=d.dataset.nav==='min'?'Rozbaliť menu':'Zbaliť menu'}
function modSwitch(){
  const m=$('#msw'),b=$('#mswb').getBoundingClientRect(),here=location.pathname.split('/').pop();
  m.innerHTML=allowed().map(k=>'<button role="menuitem" data-k="'+k+'" class="'+(MODS[k].page===here?'cur':'')+'"><i style="background:'+MODS[k].a+'"></i>'+esc(MODS[k].name)+'<kbd>Alt '+k+'</kbd></button>').join('');
  m.style.left=Math.max(8,Math.min(b.left,innerWidth-268))+'px';m.style.top=(b.bottom+6)+'px';m.classList.toggle('show');
  m.onclick=e=>{const x=e.target.closest('button');if(x)goMod(+x.dataset.k)};
}
Shell.toast=function(msg,o){o=o||{};const c=$('#toasts');if(!c)return;const t=document.createElement('div');t.className='toast'+(o.err?' err':'');t.innerHTML='<span>'+esc(msg)+'</span>'+((o.undo||o.action)?'<button type="button">'+esc(o.action?o.action.label:'Späť')+'</button>':'');
  if(o.undo||o.action)t.querySelector('button').onclick=()=>{(o.action?o.action.run:o.undo)();t.remove()};c.appendChild(t);while(c.children.length>3)c.firstChild.remove();
  setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),200)},o.ms||2600)};
/* okno drží fokus (Tab, Shift+Tab) a po zatvorení ho vráti tam, kde bol. Prvok sa medzitým mohol prekresliť, vtedy sa nájde podľa id */
Shell.dialog=function(mo){
  let von=null,show=false;const on=()=>mo.classList.contains('show'),polia=()=>Array.from(mo.querySelectorAll('input:not([type=hidden]):not([disabled]),select,textarea,button:not([disabled]),a[href]')).filter(x=>x.offsetParent);
  document.addEventListener('focusin',e=>{if(!mo.contains(e.target)&&!on())von=e.target});
  new MutationObserver(()=>{if(on()===show)return;show=on();const a=document.activeElement;
    if(show){if(!mo.contains(a)){const f=polia()[0];if(f)f.focus({preventScroll:true})}}
    else if(von&&(!a||a===document.body||mo.contains(a))){const t=von.isConnected?von:von.id&&document.getElementById(von.id);if(t)t.focus({preventScroll:true})}
  }).observe(mo,{attributes:true,attributeFilter:['class']});
  document.addEventListener('keydown',e=>{if(e.key!=='Tab'||!on())return;const f=polia(),a=document.activeElement;if(!f.length)return;const i=mo.contains(a),k=e.shiftKey?f[f.length-1]:f[0];if(!i||a===(e.shiftKey?f[0]:f[f.length-1])){e.preventDefault();k.focus()}});
};
/* malý dialóg s jedným poľom (náhrada za prompt): Shell.ask({title,label,value,type,ok},hodnota=>…) */
Shell.ask=function(o,cb){
  const m=$('#modal'),d=$('#dlg');if(!m||!d)return;
  d.innerHTML='<h3>'+esc(o.title)+'</h3>'+(o.sub?'<div class="sub">'+esc(o.sub)+'</div>':'')+'<div class="f"><label for="askv">'+esc(o.label||'')+'</label><input type="'+(o.type||'text')+'" step="any" inputmode="'+(o.type==='number'?'decimal':'text')+'" id="askv" value="'+esc(o.value==null?'':o.value)+'"></div><div class="mrow"><button class="btn" id="askok">'+esc(o.ok||'Uložiť')+'</button><button class="btn ghost" id="askx">Zrušiť</button></div>';
  m.classList.add('show');const i=$('#askv');i.focus();i.select();
  const close=()=>m.classList.remove('show'),go=()=>{const v=i.value;if(v===''&&!o.empty){i.focus();return}close();cb(v)};
  $('#askok').onclick=go;$('#askx').onclick=close;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
};
/* menu: groups=[{g:'Názov skupiny',items:[{k,l,i:'ikonka'}]}] */
Shell.nav=function(groups){
  $('#tabs').innerHTML=groups.map(gr=>(gr.g?'<div class="grp">'+esc(gr.g)+'</div>':'')+gr.items.map(it=>'<button data-t="'+it.k+'" title="'+esc(it.l)+'"><svg viewBox="0 0 24 24">'+(I[it.i]||it.i||I.list)+'</svg><span>'+esc(it.l)+'</span>'+(it.cnt?'<em class="cnt">'+it.cnt+'</em>':'')+'</button>').join('')).join('');
};
/* ---------- horná lišta, klávesové skratky ---------- */
function addBtn(){return document.querySelector('#view #addb,#view #add')}
function toggleTheme(){const cur=document.documentElement.dataset.theme;LS.setItem('tms.theme',cur==='light'?'dark':'light');applyTheme()}
function keyHelp(){
  let k=$('#kh');if(!k){k=document.createElement('div');k.id='kh';document.body.appendChild(k);k.onclick=e=>{if(e.target===k||e.target.id==='khx')k.classList.remove('show')}}
  const rows=[['Ctrl K  alebo  /','Hľadať a príkazy (> = len príkazy)'],['Ctrl B','Zbaliť / rozbaliť menu'],['N','Pridať novú položku'],['Shift D','Svetlý / tmavý režim'],['1 – 9','Prepnúť záložku modulu'],['Alt 1 – 7','Prepnúť modul'],['Enter / Ctrl+Enter','Uložiť formulár (Ctrl+Enter aj z poznámky)'],['Tab, Enter','Prechádzať a otvoriť položku klávesnicou'],['Esc','Zavrieť okno / späť'],['?','Táto nápoveda']];
  k.innerHTML='<div class="dlg"><h3>Klávesové skratky</h3><table>'+rows.map(r=>'<tr><td><span class="kbd" style="margin:0">'+r[0]+'</span></td><td>'+r[1]+'</td></tr>').join('')+'</table><div class="mrow"><button class="btn ghost" id="khx">Zavrieť</button></div></div>';
  k.classList.add('show');
}
function shortcuts(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target,k=$('#kh');
  if(e.key==='Escape'&&k&&k.classList.contains('show')){k.classList.remove('show');e.stopPropagation();return}
  if(e.key==='Escape'&&document.body.classList.contains('navopen')){document.body.classList.remove('navopen');e.stopPropagation();return}
  if(e.key==='Escape'){const m=$('#msw');if(m&&m.classList.contains('show')){m.classList.remove('show');e.stopPropagation();return}}
  if(t.closest&&t.closest('input,textarea,select,[contenteditable]'))return;
  if($('#modal').classList.contains('show')||$('#gs').classList.contains('show'))return;
  if(e.key==='/'){e.preventDefault();openSearch()}
  else if(e.key==='?'){e.preventDefault();keyHelp()}
  else if(e.key==='D'){toggleTheme()}
  else if(e.key==='n'&&!$('#view #add')){const b=addBtn();if(b){e.preventDefault();b.click()}}
  else if(/^[1-9]$/.test(e.key)&&!$('#view #add')){const b=document.querySelectorAll('#tabs button')[+e.key-1];if(b)b.click()}
}
/* tabuľky s triedením: <table class="dt"> s <th data-s="text|num"> ; klik na hlavičku zoradí riadky v tele */
Shell.sortTable=function(tb){
  tb.querySelectorAll('th').forEach((th,ci)=>{th.onclick=()=>{const asc=th.dataset.dir!=='▲';tb.querySelectorAll('th').forEach(x=>x.removeAttribute('data-dir'));th.dataset.dir=asc?'▲':'▼';
    const body=tb.tBodies[0],rows=Array.from(body.rows),isn=th.classList.contains('num'),val=r=>{const c=r.cells[ci],v=c.dataset.v!=null?c.dataset.v:c.textContent;return isn?parseFloat(String(v).replace(/\s/g,'').replace(',','.'))||0:norm(v)};
    rows.sort((a,b)=>{const x=val(a),y=val(b);return(x<y?-1:x>y?1:0)*(asc?1:-1)}).forEach(r=>body.appendChild(r))}})
};
/* ---------- 3D efekty ---------- */
function initFx(){
  const v=$('#view');


  new MutationObserver(()=>{if(Shell._busy)return;Shell._busy=true;requestAnimationFrame(()=>{Shell._busy=false;decorate()})}).observe(v,{childList:true});
}
function parseNum(t){const m=t.match(/-?\d[\d\s ]*(?:,\d+)?/);if(!m)return null;const s=m[0],v=parseFloat(s.replace(/[\s ]/g,'').replace(',','.'));if(!isFinite(v))return null;return{s,v,dec:(s.split(',')[1]||'').length,i:m.index}}
function decorate(){
  const v=$('#view');if(!v)return;let k=0;
  {const b=document.querySelector('#tabs button.on');if(b){if(b.scrollIntoView)try{b.scrollIntoView({inline:'center',block:'nearest'})}catch(e){}const sp=b.querySelector('span'),h=$('#ttl');if(h&&sp){const ch=h.textContent!==sp.textContent;h.textContent=sp.textContent;v.classList.toggle('anim',ch)}const ad=$('#tadd');if(ad)ad.style.display=addBtn()&&!$('#view #add')?'':'none'}}
  v.querySelectorAll('.item:not([tabindex]),.kc:not([tabindex]),.dt tbody tr[data-id]:not([tabindex]),.ar:not([tabindex]),.ev:not([tabindex]),.eb:not([tabindex]),.card.click:not([tabindex])').forEach(el=>{el.tabIndex=0;el.setAttribute('role','button')});
  paintSync();
  document.querySelectorAll('#tabs button').forEach(b=>{if(b.classList.contains('on'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  v.querySelectorAll('table.dt:not([data-sorted])').forEach(t=>{t.dataset.sorted=1;Shell.sortTable(t)});
  v.querySelectorAll('.grid>.card,.list>.item').forEach(el=>{el.style.setProperty('--k',Math.min(k++,14))});
  if(LS.getItem('tms.fx')==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  v.querySelectorAll('.big').forEach(el=>{if(el.dataset.cu||el.children.length)return;el.dataset.cu=1;const p=parseNum(el.textContent);if(!p||Math.abs(p.v)<1)return;const txt=el.textContent,t0=performance.now(),D=400;
    const f=n=>n.toLocaleString('sk-SK',{minimumFractionDigits:p.dec,maximumFractionDigits:p.dec});
    (function step(t){const q=Math.min(1,(t-t0)/D),e=1-Math.pow(1-q,3);el.textContent=q>=1?txt:txt.slice(0,p.i)+f(p.v*e)+txt.slice(p.i+p.s.length);if(q<1)requestAnimationFrame(step)})(t0)});
}
/* ---------- vzhľad a záloha ---------- */
function uiModal(){
  const th=LS.getItem('tms.theme')||'dark',ac=LS.getItem('tms.accent')||'',fx=LS.getItem('tms.fx')!=='off';
  const m=$('#modal'),d=$('#dlg');
  d.innerHTML='<h3>Vzhľad a záloha</h3><div class="f"><label>Režim</label><div class="seg2" id="thm">'+[['dark','Tmavý'],['light','Svetlý'],['auto','Podľa systému']].map(x=>'<button data-v="'+x[0]+'" class="'+(th===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div></div>'
   +'<div class="f"><label>Zvýraznenie farby</label><div class="swatches" id="swt">'+PAL.map(p=>'<div class="sw '+((p[1]?p[1]+'|'+p[2]:'')===ac?'on':'')+'" data-v="'+(p[1]?p[1]+'|'+p[2]:'')+'" title="'+p[0]+'" style="background:'+(p[1]?'linear-gradient(135deg,'+p[1]+','+p[2]+')':'conic-gradient(#c084fc,#38bdf8,#34d399,#fbbf24,#fb7185,#c084fc)')+'"></div>').join('')+'</div></div>'
   +'<div class="fr"><div class="f"><label>Hustota zobrazenia</label><div class="seg2" id="dns">'+[['normal','Pohodlná'],['compact','Kompaktná']].map(x=>'<button data-v="'+x[0]+'" class="'+((LS.getItem('tms.density')||'normal')===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div></div><div class="f"><label>Veľkosť písma</label><div class="seg2" id="scl">'+[['s','Menšie'],['m','Bežné'],['l','Väčšie']].map(x=>'<button data-v="'+x[0]+'" class="'+((LS.getItem('tms.scale')||'m')===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div></div></div>'
   +'<label class="chk"><input type="checkbox" id="fxc" '+(fx?'checked':'')+'> Animácie (počítadlá čísel)</label><div class="hr"></div>'
   +'<div class="f"><label>Záloha všetkých údajov (všetky moduly do jedného súboru)</label><div class="mrow" style="margin-top:0"><button class="btn" id="bk">Stiahnuť zálohu</button><button class="btn ghost" id="rs">Obnoviť zo zálohy</button><input type="file" id="rsf" accept=".json" hidden></div><div class="note">Do zálohy idú údaje a malé fotky uložené v zariadení. Každý deň sa záloha uloží aj sama, nájdeš ju v okne Synchronizácia.</div></div>'
   +'<div class="mrow"><button class="btn ghost" id="mx">Zavrieť</button></div>';
  m.classList.add('show');
  $('#mx').onclick=()=>m.classList.remove('show');
  $('#thm').onclick=e=>{const b=e.target.closest('button');if(!b)return;LS.setItem('tms.theme',b.dataset.v);applyTheme();uiModal()};
  $('#swt').onclick=e=>{const b=e.target.closest('.sw');if(!b)return;LS.setItem('tms.accent',b.dataset.v);applyAccent();uiModal()};
  $('#dns').onclick=e=>{const b=e.target.closest('button');if(!b)return;LS.setItem('tms.density',b.dataset.v);applyPrefs();uiModal()};
  $('#scl').onclick=e=>{const b=e.target.closest('button');if(!b)return;LS.setItem('tms.scale',b.dataset.v);applyPrefs();uiModal()};
  $('#fxc').onchange=e=>{LS.setItem('tms.fx',e.target.checked?'on':'off')};
  $('#bk').onclick=Shell.backup;$('#rs').onclick=()=>$('#rsf').click();$('#rsf').onchange=e=>Shell.restore(e.target.files[0]);
}
function download(json,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download=name;a.click()}
Shell.backup=async function(){try{LS.setItem('tms.lastBackup',String(Date.now()))}catch(e){}download(JSON.stringify(await g.TMSSync.dumpAll()),'tms-zaloha-'+new Date().toISOString().slice(0,10)+'.json')};
Shell.restore=async function(f){if(!f)return;let o;try{o=JSON.parse(await f.text())}catch(e){}restoreObj(o)};
async function restoreObj(o){if(!o||o.app!=='tms'||!o.data)return alert('Súbor nie je platná záloha.');
  if(!confirm('Obnoviť údaje zo zálohy'+(o.at?' z '+when(o.at):'')+'? Položky zo zálohy nahradia súčasné verzie. Čo v zálohe nie je, ostane. Súčasný stav sa pred obnovou odloží.'))return;
  try{const n=await g.TMSSync.restoreDump(o);await Promise.race([g.TMSSync.syncAll(),new Promise(r=>setTimeout(r,6000))]);alert('Obnovené položky: '+n+'. Stránka sa načíta znova.');location.reload()}catch(e){alert(e.message||'Obnova zlyhala.')}}
/* ---------- synchronizácia: indikátor, okno stavu, konflikty a zálohy v zariadení ---------- */
const when=s=>new Date(s).toLocaleString('sk-SK',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
const SNAME={kalendar:'Kalendár',tms:'Denný plán a nastavenia',klimaoffice:'Klima Office','tms.events':'Kalendár'};
const sname=ns=>SNAME[ns]||(Object.values(MODS).find(m=>m.ns===ns)||{}).name||ns;
const badge=()=>{const y=g.TMSSync,s=y?y.status():{state:'local',text:''},k=y?y.conflicts().length:0;return{state:s.state,text:s.text+(k?' · '+k+' na kontrolu':'')}};
Shell.syncBadge=badge;
function paintSync(){const s=badge(),el=$('#sync'),ts=$('#tsyn');if(el&&(el.className!==s.state||$('#synct').textContent!==s.text)){el.className=s.state;$('#synct').textContent=s.text}if(ts){ts.className='tic '+s.state;ts.title=s.text;ts.setAttribute('aria-label','Synchronizácia: '+s.text)}}
async function syncModal(){
  const y=g.TMSSync,m=$('#modal'),d=$('#dlg');if(!y)return;const s=y.status(),cf=y.conflicts(),bk=(await y.backups()).slice(0,8),W={denna:'denná','pred-synchronizaciou':'pred prvou synchronizáciou','pred-obnovou':'pred obnovou'};
  d.innerHTML='<h3>Synchronizácia</h3><div class="sub">Stav: <b id="sysst">'+esc(s.text)+'</b></div>'
   +'<div class="syl">'+y.stores.map(x=>{const st=x.status(),l=x.last&&x.last();return '<div class="syr '+st.state+'"><i></i><b>'+esc(sname(x.ns))+'</b><span>'+esc(st.text)+(l?' · '+new Date(l).toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'}):'')+'</span></div>'}).join('')+'</div>'
   +'<div class="mrow"><button class="btn" id="syall">Synchronizovať teraz</button><button class="btn ghost" id="mx">Zavrieť</button></div>'
   +(cf.length?'<div class="hr"></div><div class="f"><label>Odložené verzie</label><div class="note" style="margin-top:0">Tá istá vec sa zmenila na dvoch zariadeniach naraz. Platí novšia úprava, staršia je tu. Ak bola správna ona, vráť ju.</div>'+cf.map(c=>'<div class="syr cf" data-k="'+esc(c.k)+'"><b>'+esc(c.title||'(bez názvu)')+'</b><span>'+esc(sname(c.ns))+' · '+when(c.at)+'</span><button class="btn sm" data-sy="use">Vrátiť</button><button class="btn sm ghost" data-sy="drop">Zahodiť</button></div>').join('')+'</div>':'')
   +(bk.length?'<div class="hr"></div><div class="f"><label>Zálohy v tomto zariadení</label>'+(g.klimaTMS&&g.klimaTMS.openBackups?'<div class="note" style="margin:0 0 6px">Denná záloha sa ukladá aj do priečinka Dokumenty / TMS zálohy.</div><button class="btn sm ghost" id="bkdir" style="align-self:flex-start;margin-bottom:6px">Otvoriť priečinok</button>':'')+bk.map(b=>'<div class="syr bk" data-at="'+esc(b.at)+'"><b>'+when(b.at)+'</b><span>'+(W[b.why]||esc(b.why))+' · '+Math.max(1,Math.round(b.json.length/1024))+' kB</span><button class="btn sm ghost" data-sy="save">Stiahnuť</button><button class="btn sm ghost" data-sy="back">Obnoviť</button></div>').join('')+'</div>':'');
  m.classList.add('show');
  $('#mx').onclick=()=>m.classList.remove('show');
  if($('#bkdir'))$('#bkdir').onclick=()=>g.klimaTMS.openBackups();
  $('#syall').onclick=async e=>{e.target.disabled=true;e.target.textContent='Synchronizuje sa…';await y.syncAll();if($('#syall'))syncModal()};
  d.querySelectorAll('[data-sy]').forEach(b=>b.onclick=()=>{const r=b.closest('.syr'),a=b.dataset.sy,z=bk.find(x=>x.at===r.dataset.at);
    if(a==='use'){if(y.restore(r.dataset.k))Shell.toast('Verzia je vrátená');syncModal()}
    else if(a==='drop'){y.dropConflict(r.dataset.k);syncModal()}
    else if(a==='save')download(z.json,'tms-zaloha-'+z.at.slice(0,10)+'.json');
    else restoreObj(JSON.parse(z.json))});
}
Shell.syncModal=syncModal;
/* fotka sa otvorí na celú obrazovku, iný súbor sa stiahne */
Shell.openFile=async function(D,f){try{const u=await D.fileSrc(f);if(/^image\/(jpeg|png|webp|gif)/.test(f.type)){$('#lb img').src=u;$('#lb').classList.add('show')}else{const a=document.createElement('a');a.href=u;a.download=f.name;a.click()}}catch(e){Shell.toast(e.message,{err:1,ms:6000})}};
/* štítky: pole tags („auto, faktúra“) v sekciách modulu, filter, riadok zoznamu a hľadanie #štítok */
const tagsOf=d=>Array.from(new Set(String((d&&d.tags)||'').split(/[,;#]/).map(x=>x.trim().toLowerCase()).filter(Boolean)));
Shell.tagsOf=tagsOf;
Shell.withTags=(sec,cols)=>cols.forEach(c=>{const S=sec[c];if(!S.fields.some(f=>f.k==='tags')){let i=S.fields.findIndex(f=>f.t==='files'||f.t==='long');if(i<1)i=S.fields.length;S.fields.splice(i,0,{k:'tags',l:'Štítky (oddelené čiarkou)',t:'text'})}
  S.filters=(S.filters||[]).concat({k:'tag',l:'Všetky štítky',opts:all=>Array.from(new Set([].concat(...all.map(tagsOf)))).sort().map(v=>[v,'#'+v]),test:(d,v)=>tagsOf(d).indexOf(v)>=0})});
Shell.rowTags=(r,d)=>{const t=tagsOf(d);if(t.length)r.s=[r.s,t.map(x=>'#'+x).join(' ')].filter(Boolean).join(' · ');return r};
/* okrúhle tlačidlo „hotové“ na začiatku riadka (r.chk = true / false) */
Shell.chk=(r,d)=>r.chk==null?'':'<button type="button" class="hchk'+(r.chk?' on':'')+'" data-act="1" aria-pressed="'+!!r.chk+'" aria-label="'+(r.chk?'Znova otvoriť: ':'Hotovo: ')+esc(d.title||'')+'"></button>';
Shell.thumbs=(files,at)=>files&&files.length?'<div class="thumbs">'+files.map((f,i)=>f.thumb?'<img src="'+f.thumb+'" data-'+at+'="'+i+'" alt="'+esc(f.name)+'">':'<div class="fi" data-'+at+'="'+i+'">📄 '+esc(String(f.name).slice(0,22))+'</div>').join('')+'</div>':'';
/* časť nastavení modulu: automatické pripojenie cez účet, vlastný projekt len ako pokročilá voľba (D = TMSDocs úložisko alebo TMS kalendár) */
Shell.syncPanel=function(D,sql){const c=D.own(),ss=D.session(),st=D.status;
  return '<div class="sub">Stav: <b>'+esc(st.text)+'</b></div>'+(!c&&ss?'<div class="note" style="margin:0 0 10px">Údaje sa synchronizujú cez tvoj účet <b>'+esc(ss.email)+'</b>, nič netreba nastavovať.</div>':'')
   +(ss?'<div class="mrow" style="margin:0 0 10px"><button class="btn ghost" id="ssync">Synchronizovať teraz</button></div>':'')
   +'<details class="adv"'+(c||!ss?' open':'')+'><summary>Vlastný Supabase projekt (pokročilé)</summary>'
   +'<div class="f"><label for="su">Adresa Supabase projektu</label><input type="text" id="su" value="'+esc(c?c.url:'')+'" placeholder="https://xxxx.supabase.co"></div><div class="f"><label for="sk">Anon (publishable) kľúč</label><input type="text" id="sk" value="'+esc(c?c.key:'')+'"></div>'
   +(c&&!ss?'<div class="fr"><div class="f"><label for="se">E-mail</label><input type="email" id="se"></div><div class="f"><label for="sp">Heslo</label><input type="password" id="sp"></div></div>':'')
   +(c&&ss?'<div class="note">Prihlásený ako <b>'+esc(ss.email)+'</b>.</div>':'')
   +'<div class="mrow" style="margin-top:6px"><button class="btn" id="scon">'+(c?(ss?'Uložiť':'Uložiť a prihlásiť'):'Pripojiť')+'</button>'+(c&&ss&&!ss.shared?'<button class="btn ghost" id="sout">Odhlásiť</button>':'')+(c?'<button class="btn ghost" id="sdis">Odpojiť</button>':'')+'</div>'
   +'<div class="note">Potrebné len vtedy, ak má tento modul bežať v inom projekte. Súbor '+sql+' patrí do nového projektu. Nikdy sem nevkladaj kľúč service_role.</div></details>'};
Shell.bindSyncPanel=function(D,again){
  $('#scon').onclick=async()=>{try{D.setCfg({url:$('#su').value,key:$('#sk').value});if($('#se')&&$('#se').value){$('#scon').textContent='Prihlasujem…';await D.signIn($('#se').value.trim(),$('#sp').value)}again()}catch(e){alert(e.message||e)}};
  if($('#ssync'))$('#ssync').onclick=async()=>{await D.sync();again()};
  if($('#sout'))$('#sout').onclick=()=>{D.signOut();again()};
  if($('#sdis'))$('#sdis').onclick=()=>{if(confirm('Odpojiť vlastný projekt? Údaje ostanú v zariadení a budú sa synchronizovať cez tvoj účet.')){D.setCfg(null);again()}}};
/* ---------- globálne hľadanie ---------- */
function indexAll(){
  const out=[];
  ['stavba','sukromny','elsys','rozpocet'].filter(ns=>!g.TMSAuth||!g.TMSAuth.canUse||g.TMSAuth.canUse(ns)).forEach(ns=>{let rows=[];try{rows=JSON.parse(LS.getItem(ns+'.docs')||'[]')}catch(e){}
    const mn=Object.keys(MODS).find(k=>MODS[k].ns===ns),M=MODS[mn];
    rows.forEach(r=>{if(r.deleted||r.col==='settings'||r.col==='timer'||!r.data)return;const d=r.data,label=d.title||d.name||d.topic||d.item||(d.text||d.note||'').slice(0,60)||d.date||'';if(!label)return;
      const hay=Object.keys(d).filter(k=>k!=='files'&&k!=='id'&&k!=='whours'&&k!=='log').map(k=>typeof d[k]==='string'||typeof d[k]==='number'?d[k]:'').join(' ').toLowerCase();
      out.push({label,sub:r.col,mod:M.name,color:M.a,url:M.page+'?hub=1&open='+encodeURIComponent(r.col+'/'+r.id),hay:(label+' '+hay+tagsOf(d).map(x=>' #'+x).join('')+(d.files||[]).map(f=>' '+f.name).join('')).toLowerCase()})})});
  try{JSON.parse(LS.getItem('tms.events')||'[]').forEach(e=>{if(e.deleted||e.source!=='manual')return;out.push({label:e.title,sub:(e.starts_at||'').slice(0,10),mod:'Kalendár',color:MODS[5].a,url:'calendar.html?hub=1&date='+(e.starts_at||'').slice(0,10),hay:(e.title+' '+(e.notes||'')+' '+(e.place||'')).toLowerCase()})})}catch(e){}
  for(let i=0;i<LS.length;i++){const k=LS.key(i);if(!/^klimaoffice:(montaze|customers|quotes)\//.test(k))continue;try{const d=JSON.parse(LS.getItem(k)),nm=(d.customer&&d.customer.name)||d.name||'';if(!nm)continue;out.push({label:nm+(d.number?' · '+d.number:''),sub:k.split(':')[1].split('/')[0],mod:'Klima Office',color:MODS[2].a,url:(/Electron/i.test(navigator.userAgent)?'klima-office.html':'app.html')+'?hub=1&open='+({montaze:'mo',quotes:'cp',customers:'zak'})[k.split(':')[1].split('/')[0]]+'/'+encodeURIComponent(d.id||''),hay:(nm+' '+(d.number||'')+' '+((d.customer&&d.customer.address)||'')).toLowerCase()})}catch(e){}}
  return out;
}
let gsIdx=[],gsSel=0,gsList=[],gsCmd=[];
/* príkazy palety: záložky modulu, rýchle akcie, prepnutie modulu, vzhľad */
function commands(){
  const c=[],cur=Shell.cur||{},here=location.pathname.split('/').pop();
  const add=(label,sub,run,color,hay)=>c.push({g:'Príkazy',label,sub,color:color||'var(--a)',run,hay:norm(label+' '+(hay||'')+' '+sub)});
  const ab=addBtn();if(ab)add('Pridať novú položku','N',()=>ab.click(),null,'nový pridat vytvorit');
  document.querySelectorAll('#tabs button').forEach(b=>{const sp=b.querySelector('span');if(sp)add('Prejsť na: '+sp.textContent,cur.name||'','click' in b?()=>b.click():null,cur.a,'zalozka otvorit')});
  allowed().forEach(k=>{if(MODS[k].page!==here)add('Otvoriť modul: '+MODS[k].name,'Alt '+k,()=>goMod(+k),MODS[k].a,'modul prepnut')});
  (Shell.cmds||[]).forEach(x=>add(x.label,x.sub||'',x.run,Shell.cur&&Shell.cur.a,'pridat novy vytvorit'));
  add('Prepnúť svetlý / tmavý režim','Shift D',toggleTheme,null,'tema vzhlad dark light');
  if(g.TMSAuth&&g.TMSAuth.isAdmin&&g.TMSAuth.isAdmin()&&here!=='sprava.html')add('Správa používateľov','',()=>{g.location.href='sprava.html'},null,'pouzivatelia pristup schvalit registracia admin');
  if(g.TMSAuth&&g.TMSAuth.ok&&g.TMSAuth.ok())add('Odhlásiť sa ('+g.TMSAuth.email()+')','',doLogout,null,'odhlasit logout ucet');
  if($('#bcol'))add('Zbaliť / rozbaliť menu','Ctrl B',toggleNav,null,'sidebar panel');
  if($('#bui'))add('Vzhľad, farba a záloha dát','',uiModal,null,'zaloha backup akcent');
  if($('#bset'))add('Nastavenia modulu','',()=>$('#bset').click(),null,'supabase synchronizacia');
  add('Klávesové skratky','?',keyHelp,null,'napoveda');
  if(g.TMSRychlo)add('Rýchle pridanie: výdavok, udalosť, poznámka, časovač','Ctrl medzerník',()=>g.TMSRychlo.open(),null,'novy pridat quick');
  if($('#back'))add('Hlavné menu (prehľad modulov)','',()=>$('#back').click(),null,'hub domov');
  return c;
}
function openSearch(){gsIdx=indexAll();gsCmd=commands();$('#gs').classList.add('show');const i=$('#gsin');i.value='';i.focus();gsRender('')}
function gsRender(q){
  const t=norm(q).split(/\s+/).filter(Boolean),onlyCmd=q.trim().charAt(0)==='>';if(onlyCmd)t[0]=t[0].slice(1),t.length&&!t[0]&&t.shift();
  const cm=(t.length?gsCmd.filter(x=>t.every(w=>x.hay.indexOf(w)>=0)):gsCmd.slice(0,t.length?0:7)).slice(0,12);
  const da=onlyCmd?[]:(t.length?gsIdx.filter(x=>t.every(w=>norm(x.hay).indexOf(w)>=0)):[]).slice(0,30).map(x=>Object.assign({g:'Záznamy'},x));
  gsList=cm.concat(da);gsSel=0;let last='';
  $('#gsres').innerHTML=gsList.length?gsList.map((x,i)=>{const h=x.g!==last?'<div class="gh">'+x.g+'</div>':'';last=x.g;return h+'<div class="r '+(i===0?'on':'')+'" data-i="'+i+'"><i style="background:'+(x.color||'var(--a)')+'"></i><b>'+esc(x.label)+'</b><small>'+esc(x.run?x.sub:(x.mod+' · '+x.sub))+'</small></div>'}).join(''):'<div class="none">'+(q?'Nič sa nenašlo.':'Začni písať.')+'</div>';
}
function gsGo(i){const x=gsList[i];if(!x)return;$('#gs').classList.remove('show');if(x.run){x.run();return}if(typeof Shell.onOpen==='function'&&x.url.indexOf(location.pathname.split('/').pop())===0){Shell.onOpen(new URL(x.url,location.href).searchParams.get('open'));return}location.href=x.url}
document.addEventListener('input',e=>{if(e.target.id==='gsin')gsRender(e.target.value)});
document.addEventListener('keydown',e=>{const gs=$('#gs');if(!gs||!gs.classList.contains('show'))return;if(e.key==='Escape'){gs.classList.remove('show');e.stopPropagation()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();gsSel=Math.max(0,Math.min(gsList.length-1,gsSel+(e.key==='ArrowDown'?1:-1)));document.querySelectorAll('#gsres .r').forEach((r,i)=>r.classList.toggle('on',i===gsSel));const r=document.querySelector('#gsres .r.on');if(r)r.scrollIntoView({block:'nearest'})}else if(e.key==='Enter'){e.preventDefault();gsGo(gsSel)}},true);
document.addEventListener('click',e=>{const r=e.target.closest('#gsres .r');if(r)gsGo(+r.dataset.i);else if(e.target.id==='gs')$('#gs').classList.remove('show')});
Shell.openSearch=openSearch;Shell.uiModal=uiModal;Shell.indexAll=indexAll;
/* ---------- hľadanie v zozname: skrýva už vykreslené riadky, bez prekreslenia ---------- */
const Q={},norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
Shell.find=key=>'<input type="text" class="tfind" data-k="'+esc(key)+'" value="'+esc(Q[key]||'')+'" placeholder="Hľadať v zozname…" aria-label="Hľadať v zozname">';
Shell.applyFind=function(){
  const i=$('#view .tfind');if(!i)return;const w=norm(i.value).split(/\s+/).filter(Boolean),els=document.querySelectorAll('#view .list>.item,#view .kc,#view .ar,#view .dt tbody tr');let n=0;
  els.forEach(el=>{const t=norm(el.textContent),ok=w.every(x=>t.indexOf(x)>=0);el.style.display=ok?'':'none';if(ok)n++});
  document.querySelectorAll('#view .ag-day').forEach(d=>{d.style.display=w.length&&![].some.call(d.querySelectorAll('.ar'),a=>a.style.display!=='none')?'none':''});
  const none=$('#view .tnone');if(none)none.style.display=w.length&&els.length&&!n?'block':'none';
};
document.addEventListener('input',e=>{if(e.target.classList&&e.target.classList.contains('tfind')){Q[e.target.dataset.k]=e.target.value;Shell.applyFind()}});
/* prekreslenie zvonka (synchronizácia) nesmie zmazať rozpísané rýchle zadanie ani zobrať kurzor */
Shell.keepTyping=function(draw){
  const els=()=>Array.from(document.querySelectorAll('#view .quick input:not([type=hidden]),#view .quick select,#view .quick textarea,#view .tfind,#view .cadd'));
  const key=el=>{const f=el.closest('form'),c=el.closest('[data-cl]');return[f&&f.dataset.q,f&&f.elements.id&&f.elements.id.value,c&&c.dataset.cl,el.name||el.id||el.className].join('|')};
  const saved=els().map(el=>({k:key(el),v:el.value,changed:el.tagName==='SELECT'?!(el.options[el.selectedIndex]||{}).defaultSelected:el.value!==el.defaultValue,focus:el===document.activeElement}));
  const fa=document.activeElement,fk=fa&&fa.getAttribute&&fa.getAttribute('role')==='button'&&fa.dataset&&fa.dataset.id&&fa.closest('#view')?{c:(fa.className||'').split(' ')[0],id:fa.dataset.id,col:fa.dataset.col||fa.dataset.kc||''}:null;
  draw();
  if(fk){const n=Array.from(document.querySelectorAll('#view .'+fk.c+'[data-id]')).find(x=>x.dataset.id===fk.id&&(x.dataset.col||x.dataset.kc||'')===fk.col);if(n){n.tabIndex=0;n.focus({preventScroll:true})}}
  els().forEach(el=>{const x=saved.find(s=>s.k===key(el));if(!x)return;if(x.changed)el.value=x.v;if(x.focus)el.focus({preventScroll:true})});
};
/* Escape v hľadaní a rýchlom zadaní nesmie zavrieť modul */
document.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Escape'||!t.closest||!t.closest('.tfind,.quick,.cadd'))return;e.stopPropagation();if(t.classList.contains('tfind')&&t.value){t.value='';Q[t.dataset.k]='';Shell.applyFind()}else t.blur()},true);
g.TMSShell=Shell;
})(window);
