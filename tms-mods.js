/* Konfigurácia modulov: 1 = Súkromný čas, 3 = Práca ElsysPro. Používa tms-mod.js. */
(function(){
'use strict';
const T=(l,k,t,x)=>Object.assign({k,l,t},x||{});
const PRG=T('Pokrok','progress','pct');
const tasksSec=extra=>({tab:'Úlohy',one:'úloha',sort:(d,H)=>((d.progress||0)>=100?'z':'a')+(d.due||'9'),
  fields:[T('Úloha','title','text',{req:1})].concat(extra||[],[T('Termín','due','date'),PRG,T('Poznámka','note','long')]),
  row:(d,H)=>({t:d.title,s:[d.due&&'do '+H.fdate(d.due),d.project&&H.name('projects',d.project)].filter(Boolean).join(' · '),b:(d.progress||0)>=100?'Hotové':(d.due&&d.due<H.today()?'Po termíne':''),bc:(d.progress||0)>=100?'g':'r',p:d.progress||0})});
const goalsSec={tab:'Ciele',one:'cieľ',sort:(d,H)=>((d.progress||0)>=100?'z':'a')+(d.date||'9'),
  fields:[T('Cieľ / míľnik','title','text',{req:1}),T('Termín','date','date'),PRG,T('Poznámka','note','long')],
  row:(d,H)=>({t:d.title,s:d.date?'do '+H.fdate(d.date):'',b:(d.progress||0)>=100?'Splnené':(d.date&&d.date<H.today()?'Po termíne':''),bc:(d.progress||0)>=100?'g':'r',p:d.progress||0})};
const ring=(p,sub)=>'<div class="ringwrap"><div class="ring" id="ring"><div><div><b>'+p+' %</b><span>'+sub+'</span></div></div></div></div>';
const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+(y.progress||0),0)/a.length):0;
const monthKey=H=>H.today().slice(0,7);
const sumMonth=(H,col,f)=>H.list(col).filter(e=>(e.date||'').slice(0,7)===monthKey(H)).reduce((a,e)=>a+(f?f(e):H.num(e.amount)),0);

window.TMS_MODS={
/* ================= 1 · SÚKROMNÝ ČAS ================= */
1:H=>({n:1,ns:'sukromny',name:'Súkromný čas',sql:'sukromny-supabase.sql',a:'#c084fc',b:'#7c3aed',
 ico:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 defaults:{budget:0},settings:[{k:'budget',l:'Mesačný rozpočet (€)',t:'num'}],
 tabs:['tasks','goals','habits','health','family','trips','expenses','notes'],
 sec:{
  tasks:tasksSec(),
  goals:goalsSec,
  habits:{tab:'Návyky',one:'návyk',sort:d=>d.name,
   fields:[T('Návyk (napr. beh, čítanie)','name','text',{req:1}),T('Poznámka','note','long')],
   row:(d,H)=>{const done=(d.log||[]).indexOf(H.today())>=0,st=H.streak(d.log);return{t:d.name,s:'séria '+st+(st===1?' deň':st>=2&&st<=4?' dni':' dní')+' · spolu '+(d.log||[]).length+'×',act:done?'✓ Dnes splnené':'Splnil som dnes',actOn:!done}},
   onAct:(d,H,D)=>{const t=H.today(),l=(d.log||[]).slice(),i=l.indexOf(t);if(i>=0)l.splice(i,1);else l.push(t);D.put('habits',Object.assign({},d,{log:l}))}},
  health:{tab:'Zdravie a šport',one:'záznam',sort:d=>d.date||'0',rev:1,
   fields:[T('Dátum','date','date',{def:H.today,req:1}),T('Druh','kind','sel',{o:['Tréning','Váha','Lekár','Kontrola','Iné']}),T('Hodnota (napr. 5 km, 82 kg)','value','text'),T('Ďalší termín (lekár, kontrola)','next','date'),T('Poznámka','note','long')],
   row:(d,H)=>({t:H.fdate(d.date)+' · '+d.kind+(d.value?' · '+d.value:''),s:[d.next&&'ďalší termín '+H.fdate(d.next),d.note].filter(Boolean).join(' · ')})},
  family:{tab:'Rodina',one:'dátum',sort:(d,H)=>d.yearly?H.nextYearly(d.date):(d.date||'9'),
   fields:[T('Čo (narodeniny, výročie…)','title','text',{req:1}),T('Dátum','date','date',{req:1}),T('Opakuje sa každý rok','yearly','bool',{def:()=>true}),T('Poznámka (darček, nápady)','note','long')],
   row:(d,H)=>{const nx=d.yearly?H.nextYearly(d.date):d.date,days=nx?H.diffDays(nx,H.today()):null;return{t:d.title,s:[nx&&H.fdate(nx),d.note&&d.note.slice(0,80)].filter(Boolean).join(' · '),b:days==null?'':days<0?'Už bolo':days===0?'Dnes':'o '+days+' d',bc:days!=null&&days<=7&&days>=0?'o':''}}},
  trips:{tab:'Výlety',one:'výlet',sort:d=>d.from||'9',
   fields:[T('Kam','name','text',{req:1}),T('Od','from','date'),T('Do','to','date'),T('Rozpočet (€)','budget','num'),T('Zoznam vecí, plán, poznámky','note','long'),T('Fotky a dokumenty','files','files')],
   row:(d,H)=>({t:d.name,s:[d.from&&H.fdate(d.from)+(d.to?' – '+H.fdate(d.to):''),d.budget&&'rozpočet '+H.eur(d.budget)].filter(Boolean).join(' · '),files:d.files})},
  expenses:{tab:'Rozpočet',one:'položka',sort:d=>d.date||'0',rev:1,
   fields:[T('Za čo / od koho','title','text',{req:1}),T('Suma (€)','amount','num',{req:1}),T('Dátum','date','date',{def:H.today}),T('Typ','type','sel',{o:['Výdavok','Príjem']}),T('Kategória','category','sel',{o:['Jedlo','Bývanie','Doprava','Zábava','Zdravie','Cestovanie','Iné']}),T('Poznámka','note','long')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date),d.category].filter(Boolean).join(' · '),amt:(d.type==='Príjem'?'+':'−')+H.eur(d.amount),b:d.type==='Príjem'?'Príjem':'',bc:'g'}),
   top:H=>{const c=H.cfg(),m=H.list('expenses').filter(e=>(e.date||'').slice(0,7)===monthKey(H)),out=m.filter(e=>e.type!=='Príjem').reduce((a,e)=>a+H.num(e.amount),0),inc=m.filter(e=>e.type==='Príjem').reduce((a,e)=>a+H.num(e.amount),0),pc=c.budget?out/c.budget*100:0,cat={};m.filter(e=>e.type!=='Príjem').forEach(e=>{cat[e.category||'Iné']=(cat[e.category||'Iné']||0)+H.num(e.amount)});
    return '<div class="grid" style="margin-bottom:14px">'+H.card('Tento mesiac','<div class="big">'+H.eur(out)+'</div><div class="small">príjmy '+H.eur(inc)+' · bilancia '+H.eur(inc-out)+'</div>'+(c.budget?H.pb(pc,pc>=100?'red':pc>=80?'amb':'')+'<div class="small" style="margin-top:6px">z rozpočtu '+H.eur(c.budget)+' · zostáva '+H.eur(c.budget-out)+'</div>':'<div class="note">Mesačný rozpočet nastavíš v ⚙.</div>'))+H.card('Podľa kategórie',Object.keys(cat).length?H.bars(Object.keys(cat).map(k=>[k,cat[k]]),H.eur):'<div class="small">Zatiaľ nič.</div>')+'</div>'}},
  notes:{tab:'Poznámky',one:'poznámka',sort:d=>d.date||'0',rev:1,
   fields:[T('Názov','title','text',{req:1}),T('Dátum','date','date',{def:H.today}),T('Text','note','long'),T('Súbory','files','files')],
   row:(d,H)=>({t:d.title,s:(d.note||'').slice(0,120),files:d.files})}
 },
 home:H=>{
  const g=H.list('goals'),t=H.list('tasks'),p=g.length?avg(g):avg(t),habits=H.list('habits').sort((a,b)=>a.name<b.name?-1:1),fam=H.list('family').map(d=>({d,n:d.yearly?H.nextYearly(d.date):d.date})).filter(x=>x.n&&x.n>=H.today()).sort((a,b)=>a.n<b.n?-1:1).slice(0,4),c=H.cfg();
  const out=H.list('expenses').filter(e=>(e.date||'').slice(0,7)===monthKey(H)&&e.type!=='Príjem').reduce((a,e)=>a+H.num(e.amount),0),pc=c.budget?out/c.budget*100:0,over=t.filter(x=>x.due&&x.due<H.today()&&(x.progress||0)<100).length;
  return{p,h:'<div class="grid">'
   +H.card('Pokrok cieľov',ring(p,g.length?'z cieľov':t.length?'z úloh':'zatiaľ bez cieľov'))
   +H.card('Návyky dnes',habits.length?habits.map(d=>{const done=(d.log||[]).indexOf(H.today())>=0;return '<div class="item" style="margin-bottom:6px" data-col="habits" data-id="'+H.esc(d.id)+'"><div style="flex:1"><div class="t">'+H.esc(d.name)+'</div><div class="s">séria '+H.streak(d.log)+' dní</div></div><button class="btn sm '+(done?'ghost':'')+'" data-act="1">'+(done?'✓':'Splnené')+'</button></div>'}).join(''):'<div class="small">Pridaj návyky v záložke Návyky.</div>')
   +H.card('Blížiace sa dátumy',fam.length?fam.map(x=>'<div class="row" style="margin-bottom:6px"><div class="small" style="flex:1;color:var(--ink)">'+H.esc(x.d.title)+'<br>'+H.fdate(x.n)+'</div><span class="badge">o '+H.diffDays(x.n,H.today())+' d</span></div>').join(''):'<div class="small">Žiadne v zozname.</div>')
   +H.card('Rozpočet tento mesiac','<div class="big">'+H.eur(out)+'</div>'+(c.budget?'<div class="small">z '+H.eur(c.budget)+'</div>'+H.pb(pc,pc>=100?'red':pc>=80?'amb':''):'<div class="small">Nastav mesačný rozpočet v ⚙.</div>')+'<div class="small" style="margin-top:8px">Úlohy po termíne: <b class="'+(over?'r':'g')+'">'+over+'</b></div>')
   +'</div>'}},
 cal:{prefix:'Súkromné – ',build:(add,H)=>{
  H.list('tasks').forEach(t=>{if(t.due&&(t.progress||0)<100)add('t:'+t.id,'úloha: '+t.title,t.due)});
  H.list('goals').forEach(g=>{if(g.date&&(g.progress||0)<100)add('g:'+g.id,'cieľ: '+g.title,g.date)});
  H.list('health').forEach(h=>{if(h.next&&h.next>=H.today())add('h:'+h.id,(h.kind||'Zdravie')+(h.note?': '+h.note.slice(0,40):''),h.next)});
  H.list('family').forEach(f=>{const n=f.yearly?H.nextYearly(f.date):f.date;if(n&&n>=H.today())add('f:'+f.id,f.title,n)});
  H.list('trips').forEach(t=>{if(t.from&&(t.to||t.from)>=H.today())add('v:'+t.id,'výlet: '+t.name,t.from,{end:t.to||t.from})});}}
}),
/* ================= 3 · PRÁCA ELSYSPRO ================= */
3:H=>({n:3,ns:'elsys',name:'Práca ElsysPro',sql:'elsys-supabase.sql',a:'#fbbf24',b:'#f97316',
 ico:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
 defaults:{rate:0},settings:[{k:'rate',l:'Hodinová sadzba (€/h), nepovinné',t:'num'}],
 tabs:['projects','tasks','goals','time','contacts','meetings','expenses','docs'],
 sec:{
  projects:{tab:'Projekty',one:'projekt',sort:d=>(d.status==='Hotový'?'z':'a')+(d.deadline||'9'),
   fields:[T('Projekt / zákazka','name','text',{req:1}),T('Klient','client','ref',{c:'contacts',n:'name'}),T('Stav','status','sel',{o:['Nový','Rozpracovaný','Čaká','Hotový']}),PRG,T('Termín','deadline','date'),T('Hodnota zákazky (€)','value','num'),T('Poznámky','note','long')],
   row:(d,H)=>({t:d.name,s:[d.client&&H.name('contacts',d.client),d.deadline&&'termín '+H.fdate(d.deadline),d.value&&H.eur(d.value),(function(){const h=H.list('time').filter(x=>x.project===d.id).reduce((a,x)=>a+H.num(x.hours),0);return h?h+' h odpracovaných':''})()].filter(Boolean).join(' · '),b:d.status,bc:d.status==='Hotový'?'g':d.status==='Čaká'?'o':'b',p:d.progress||0})},
  tasks:tasksSec([T('Projekt','project','ref',{c:'projects',n:'name'})]),
  goals:goalsSec,
  time:{tab:'Čas',one:'záznam času',sort:d=>d.date||'0',rev:1,
   fields:[T('Dátum','date','date',{def:H.today,req:1}),T('Hodiny','hours','num',{req:1}),T('Projekt','project','ref',{c:'projects',n:'name'}),T('Čo som robil','note','long')],
   row:(d,H)=>({t:H.fdate(d.date)+' · '+H.num(d.hours)+' h'+(d.project?' · '+H.name('projects',d.project):''),s:(d.note||'').slice(0,120)}),
   top:H=>{const t=H.today(),wk=H.mondayOf(t),all=H.list('time'),w=all.filter(x=>x.date>=wk&&x.date<=H.addDays(wk,6)).reduce((a,x)=>a+H.num(x.hours),0),m=all.filter(x=>(x.date||'').slice(0,7)===t.slice(0,7)),mh=m.reduce((a,x)=>a+H.num(x.hours),0),rate=H.num(H.cfg().rate),by={};m.forEach(x=>{const k=x.project?H.name('projects',x.project):'Bez projektu';by[k]=(by[k]||0)+H.num(x.hours)});
    return '<div class="grid" style="margin-bottom:14px">'+H.card('Tento týždeň','<div class="big">'+w+' h</div>')+H.card('Tento mesiac','<div class="big">'+mh+' h</div>'+(rate?'<div class="small">hodnota '+H.eur(mh*rate)+'</div>':''))+H.card('Podľa projektu (mesiac)',Object.keys(by).length?H.bars(Object.keys(by).map(k=>[k,by[k]]),v=>v+' h'):'<div class="small">Zatiaľ nič.</div>')+'</div>'}},
  contacts:{tab:'Kontakty',one:'kontakt',sort:d=>d.name,
   fields:[T('Meno','name','text',{req:1}),T('Firma','company','text'),T('Funkcia','role','text'),T('Telefón','phone','text'),T('E-mail','email','email'),T('Poznámky a história komunikácie','note','long')],
   row:d=>({t:d.name+(d.company?' · '+d.company:''),s:[d.role,d.phone,d.email].filter(Boolean).join(' · ')})},
  meetings:{tab:'Schôdzky',one:'schôdzka',sort:d=>(d.date||'0')+(d.time||''),rev:1,
   fields:[T('Názov','title','text',{req:1}),T('Dátum','date','date',{def:H.today,req:1}),T('Čas','time','time'),T('S kým','with','text'),T('Zápis zo schôdzky','note','long'),T('Prílohy','files','files')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date)+(d.time?' '+d.time:''),d.with,(d.note||'').slice(0,80)].filter(Boolean).join(' · '),files:d.files,act:'→ úloha'}),
   onAct:(d,H,D)=>D.put('tasks',{title:'Zo schôdzky: '+d.title,progress:0,due:'',note:(d.note||'').slice(0,500)})},
  expenses:{tab:'Rozpočet',one:'výdavok',sort:d=>d.date||'0',rev:1,
   fields:[T('Za čo','title','text',{req:1}),T('Suma (€)','amount','num',{req:1}),T('Dátum','date','date',{def:H.today}),T('Projekt','project','ref',{c:'projects',n:'name'}),T('Kategória','category','sel',{o:['Materiál','Cestovné','Služby','Nástroje','Iné']}),T('Doklad','files','files'),T('Poznámka','note','long')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date),d.category,d.project&&H.name('projects',d.project)].filter(Boolean).join(' · '),amt:H.eur(d.amount),files:d.files}),
   top:H=>{const m=H.list('expenses').filter(e=>(e.date||'').slice(0,7)===monthKey(H)),s=m.reduce((a,e)=>a+H.num(e.amount),0),cat={};m.forEach(e=>{cat[e.category||'Iné']=(cat[e.category||'Iné']||0)+H.num(e.amount)});
    return '<div class="grid" style="margin-bottom:14px">'+H.card('Tento mesiac','<div class="big">'+H.eur(s)+'</div>')+H.card('Podľa kategórie',Object.keys(cat).length?H.bars(Object.keys(cat).map(k=>[k,cat[k]]),H.eur):'<div class="small">Zatiaľ nič.</div>')+'</div>'}},
  docs:{tab:'Dokumenty',one:'dokument',sort:d=>d.date||'0',rev:1,
   fields:[T('Názov','title','text',{req:1}),T('Projekt','project','ref',{c:'projects',n:'name'}),T('Dátum','date','date',{def:H.today}),T('Súbory','files','files'),T('Poznámka','note','long')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date),d.project&&H.name('projects',d.project)].filter(Boolean).join(' · '),files:d.files})}
 },
 home:H=>{
  const pr=H.list('projects'),act=pr.filter(p=>p.status!=='Hotový'),t=H.today(),wk=H.mondayOf(t),all=H.list('time'),w=all.filter(x=>x.date>=wk&&x.date<=H.addDays(wk,6)).reduce((a,x)=>a+H.num(x.hours),0),mh=all.filter(x=>(x.date||'').slice(0,7)===t.slice(0,7)).reduce((a,x)=>a+H.num(x.hours),0);
  const tasks=H.list('tasks'),over=tasks.filter(x=>x.due&&x.due<t&&(x.progress||0)<100).length,p=act.length?avg(act):(pr.length?100:0);
  const dl=act.filter(x=>x.deadline).map(x=>({t:x.name,d:x.deadline})).concat(tasks.filter(x=>x.due&&(x.progress||0)<100).map(x=>({t:x.title,d:x.due}))).sort((a,b)=>a.d<b.d?-1:1).slice(0,5);
  return{p,h:'<div class="grid">'
   +H.card('Pokrok aktívnych projektov',ring(p,act.length?act.length+' aktívnych':'bez projektov'))
   +H.card('Odpracované hodiny','<div class="big">'+w+' h</div><div class="small">tento týždeň · mesiac '+mh+' h</div>')
   +H.card('Najbližšie termíny',dl.length?dl.map(x=>'<div class="row" style="margin-bottom:6px"><div class="small" style="flex:1;color:var(--ink)">'+H.esc(x.t)+'</div><span class="badge '+(x.d<t?'r':'')+'">'+H.fdate(x.d)+'</span></div>').join(''):'<div class="small">Žiadne termíny.</div>')
   +H.card('Prehľad','<div class="small">Úlohy po termíne: <b class="'+(over?'r':'g')+'">'+over+'</b></div><div class="small">Výdavky tento mesiac: '+H.eur(sumMonth(H,'expenses'))+'</div><div class="small">Kontakty: '+H.list('contacts').length+'</div>')
   +'</div>'}},
 cal:{prefix:'ElsysPro – ',build:(add,H)=>{
  H.list('projects').forEach(p=>{if(p.deadline&&p.status!=='Hotový')add('p:'+p.id,'termín projektu: '+p.name,p.deadline)});
  H.list('tasks').forEach(t=>{if(t.due&&(t.progress||0)<100)add('t:'+t.id,'úloha: '+t.title,t.due)});
  H.list('goals').forEach(g=>{if(g.date&&(g.progress||0)<100)add('g:'+g.id,'cieľ: '+g.title,g.date)});
  H.list('meetings').forEach(m=>{if(m.date&&m.date>=H.today())add('m:'+m.id,'schôdzka: '+m.title,m.date,m.time?{time:m.time,remind_min:30}:{})});}}
})
};
})();
