/* Konfigurácia modulov: 1 Súkromný čas, 3 Práca ElsysPro, 6 Rozpočet. Používa tms-mod.js. */
(function(){
'use strict';
const T=(l,k,t,x)=>Object.assign({k,l,t},x||{});
const PRG=T('Pokrok','progress','pct');
const LS=window.localStorage,V=window.TMSPrehlad,addM=V.u.addM;
const ring=(p,sub)=>'<div class="ringwrap"><div class="ring" id="ring"><div><div><b>'+p+' %</b><span>'+sub+'</span></div></div></div></div>';
const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+(y.progress||0),0)/a.length):0;
/* filtre zoznamov */
const uniq=a=>Array.from(new Set(a.filter(Boolean)));
const actsOf=d=>String(d.acts||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
const selF=(k,l)=>({k,l,opts:all=>uniq(all.map(d=>d[k])).sort().map(v=>[v,v]),test:(d,v)=>d[k]===v});
const refF=(k,l,col)=>({k,l,opts:(all,H)=>uniq(all.map(d=>d[k])).map(id=>[id,H.name(col,id)]).filter(o=>o[1]),test:(d,v)=>d[k]===v});
const monthF={k:'month',l:'Všetky mesiace',opts:all=>uniq(all.map(d=>(d.date||'').slice(0,7))).sort().reverse().map(m=>[m,monthLabel(m)]),test:(d,v)=>(d.date||'').slice(0,7)===v};
const stateF={k:'state',l:'Všetky stavy',opts:all=>all.length?[['open','Otvorené'],['late','Po termíne'],['done','Hotové']]:[],test:(d,v,H)=>{const done=(d.progress||0)>=100;return v==='done'?done:v==='late'?!done&&!!d.due&&d.due<H.today():!done}};
/* rýchle zadanie */
const taskQuick=(H,extra)=>H.quick('task','<input type="text" name="title" class="grow" placeholder="Nová úloha… (Enter)" aria-label="Nová úloha">'+(extra||'')+'<input type="date" name="due" aria-label="Termín" data-ph="Termín" oninput="this.toggleAttribute(\'data-v\',!!this.value)">','Pridať');
const quickTask=(v,H,D)=>{const t=String(v.title||'').trim();if(!t)return false;D.put('tasks',Object.assign({title:t,due:v.due||'',progress:0,note:''},v.project?{project:v.project}:{}))};
const tasksSec=(extra,projects)=>({one:'úlohu',tab:'Úlohy',board:{def:'list',field:'progress',cols:['Čaká','Rozpracované','Hotové'],get:d=>(d.progress||0)>=100?'Hotové':(d.progress||0)>0?'Rozpracované':'Čaká',onMove:(o,c)=>{o.progress=c==='Hotové'?100:c==='Rozpracované'?50:0}},sort:(d,H)=>((d.progress||0)>=100?'z':'a')+(d.due||'9'),
  hint:'Úlohu pridáš aj rýchlo: napíš ju hore a stlač Enter.',
  filters:projects?[stateF,refF('project','Všetky projekty','projects')]:[stateF],
  top:H=>'<div class="qbar">'+taskQuick(H,projects?projects(H):'')+'</div>',
  fields:[T('Úloha','title','text',{req:1})].concat(extra||[],[T('Termín','due','date'),T('Opakovanie','rep','sel',{o:V.REP}),PRG,T('Poznámka','note','long')]),onAct:(d,H,D)=>V.taskToggle(D,d),
  row:(d,H)=>({chk:(d.progress||0)>=100,t:d.title,s:[d.due&&'do '+H.fdate(d.due),V.taskInfo(d),d.project&&H.name('projects',d.project)].filter(Boolean).join(' · '),b:(d.progress||0)>=100?'Hotové':(d.due&&d.due<H.today()?'Po termíne':''),bc:(d.progress||0)>=100?'g':'r',p:d.progress||0})});
const goalsSec={tab:'Ciele a míľniky',one:'cieľ',sort:(d,H)=>((d.progress||0)>=100?'z':'a')+(d.date||'9'),
  fields:[T('Cieľ / míľnik','title','text',{req:1}),T('Termín','date','date'),PRG,T('Poznámka','note','long')],
  row:(d,H)=>({t:d.title,s:d.date?'do '+H.fdate(d.date):'',b:(d.progress||0)>=100?'Splnené':(d.date&&d.date<H.today()?'Po termíne':''),bc:(d.progress||0)>=100?'g':'r',p:d.progress||0})};
const ym=H=>H.today().slice(0,7);
const MN=['január','február','marec','apríl','máj','jún','júl','august','september','október','november','december'];
const monthLabel=k=>MN[+k.slice(5,7)-1]+' '+k.slice(0,4);
/* ---- modul 1: nálada v pixeloch (vzor Daylio), časová os dňa (vzor Notion Calendar) ---- */
const MOODC=['#ef4444','#f97316','#9ca3af','#84cc16','#22c55e'],MOODE=['😞','😕','😐','🙂','😄'];
const pixels=H=>{const dm={};H.list('daily').forEach(d=>{if(d.mood)dm[d.date]=d.mood});const y=+H.today().slice(0,4);let h='<div class="pix">';
  for(let m=0;m<12;m++){const n=new Date(y,m+1,0).getDate();h+='<div class="pr"><span>'+MN[m].slice(0,3)+'</span>';for(let d=1;d<=31;d++){const k=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'),v=d>n?0:dm[k];h+='<i '+(d>n?'class="x"':'')+(v?' style="background:'+MOODC[v-1]+'" title="'+H.fdate(k)+' '+MOODE[v-1]+'"':'')+'></i>'}h+='</div>'}
  return h+'</div>'};
const dayTimeline=H=>{const td=H.today(),a=td+'T00:00:00',b=td+'T23:59:59',it=[];
  try{if(window.TMS){TMS.events.list(a,b).concat(TMS.expand?TMS.expand(new Date(a),new Date(b)):[]).forEach(e=>{if(e.source==='sukromny')return;const s=new Date(e.starts_at);it.push({t:e.all_day?'':String(s.getHours()).padStart(2,'0')+':'+String(s.getMinutes()).padStart(2,'0'),l:e.title,c:(window.TMSShell.MODS[e.module]||{}).a||'var(--a)',done:e.done})})}}catch(x){}
  H.list('habits').forEach(h=>{if(h.remind)it.push({t:h.remind,l:'Návyk: '+h.name,c:'#c084fc',done:(h.log||[]).indexOf(td)>=0})});
  H.list('tasks').forEach(t=>{if(t.due===td)it.push({t:'',l:'Úloha: '+t.title,c:'#fbbf24',done:(t.progress||0)>=100})});
  it.sort((x,y)=>(x.t||'')<(y.t||'')?-1:(x.t||'')>(y.t||'')?1:0);
  return it.length?'<div class="tlv">'+it.map(x=>'<div class="tle'+(x.done?' done':'')+'"><b>'+(x.t||'celý deň')+'</b><i style="background:'+x.c+'"></i><span>'+H.esc(x.l)+'</span></div>').join('')+'</div>':'<div class="small">Na dnes nič naplánované.</div>'};

const statsView=H=>{
  const td=H.today(),from=H.addDays(td,-29),daily=H.list('daily').filter(x=>x.date>=from&&x.date<=td),habits=H.list('habits'),health=H.list('health');
  const avg=(a,k)=>{const v=a.filter(x=>x[k]);return v.length?v.reduce((s,x)=>s+H.num(x[k]),0)/v.length:0};
  const hr=habits.map(h=>V.habit(h).range(from,td)),done30=hr.reduce((s,r)=>s+r.done,0),poss=hr.reduce((s,r)=>s+r.of,0),tr=health.filter(x=>x.kind==='Tréning'&&x.date>=from&&x.date<=td);
  let h=H.kpis([['Nálada (30 dní)',avg(daily,'mood')?MOODE[Math.round(avg(daily,'mood'))-1]+' '+avg(daily,'mood').toFixed(1):'–',V.u.pl(daily.filter(x=>x.mood).length,'záznam','záznamy','záznamov')],['Spánok (30 dní)',avg(daily,'sleep')?avg(daily,'sleep').toFixed(1)+' h':'–','priemer za noc'],['Návyky (30 dní)',poss?Math.round(done30/poss*100)+' %':'–',done30+' splnení z '+poss],['Tréningy (30 dní)',tr.length+'×',tr.reduce((s,x)=>s+H.num(x.mins),0)+' min'],['Záznamy dní',H.list('daily').length,'v denníku celkom']]);
  /* nálada podľa dňa v týždni */
  const wd=['Po','Ut','St','Št','Pi','So','Ne'],byW=wd.map(()=>[]);H.list('daily').forEach(x=>{if(x.mood)byW[(new Date(x.date+'T12:00').getDay()+6)%7].push(x.mood)});
  const wrows=wd.map((l,i)=>[l,byW[i].length?Math.round(byW[i].reduce((a,b)=>a+b,0)/byW[i].length*10)/10:0]);
  /* návyky: splnenie za 30 dní */
  const hrows=habits.map(x=>[x.name,V.habit(x).rate]).sort((a,b)=>b[1]-a[1]),hser=habits.map(x=>({n:x.name,h:V.habit(x)})).sort((a,b)=>b.h.streak-a.h.streak);
  /* heatmapa 13 týždňov */
  const st=H.addDays(H.mondayOf(td),-84);let heat='<div class="heat">';for(let i=0;i<91;i++){const d=H.addDays(st,i);if(d>td){heat+='<i style="opacity:0"></i>';continue}const n=habits.filter(x=>(x.log||[]).indexOf(d)>=0).length,p=habits.length?n/habits.length:0;heat+='<i title="'+H.fdate(d)+': '+n+' z '+habits.length+'" style="'+(p?'background:color-mix(in srgb,var(--a) '+Math.round(25+p*75)+'%,transparent)':'')+'"></i>'}heat+='</div>';
  /* tréningy po mesiacoch */
  const mo=[];for(let i=5;i>=0;i--){const k=addM(td.slice(0,7),-i);mo.push({l:k.slice(5),a:health.filter(x=>x.kind==='Tréning'&&(x.date||'').slice(0,7)===k).length,b:0})}
  const sl=H.list('daily').filter(x=>x.sleep).sort((a,b)=>a.date<b.date?-1:1).slice(-21);
  h+='<div class="grid">'
   +H.card('Nálada podľa dňa v týždni',wrows.some(r=>r[1])?H.bars(wrows,v=>v?v.toFixed(1)+' / 5':'–'):'<div class="small">Zapíš pár dní a uvidíš, kedy sa máš najlepšie.</div>')
   +H.card('Čo ti mení náladu (aktivity)',(function(){const m={};H.list('daily').forEach(d=>{if(!d.mood)return;actsOf(d).forEach(a=>{(m[a]=m[a]||[]).push(d.mood)})});const rows=Object.keys(m).filter(a=>m[a].length>=2).map(a=>[a+' ('+m[a].length+'×)',Math.round(m[a].reduce((x,y)=>x+y,0)/m[a].length*10)/10]).sort((x,y)=>y[1]-x[1]);return rows.length?H.bars(rows,v=>v.toFixed(1)+' / 5')+'<div class="small" style="margin-top:8px">Priemerná nálada v dňoch s danou aktivitou.</div>':'<div class="small">V Denný režim zapisuj aktivity (šport, rodina, práca…) a po pár dňoch uvidíš, čo ti zlepšuje náladu.</div>'})())
   +H.card('Návyky: splnenie za 30 dní',hrows.length?H.bars(hrows,v=>v+' %'):'<div class="small">Zatiaľ žiadne návyky.</div>')
   +(hser.length?H.card('Série návykov',H.table(['Návyk','Teraz','Najlepšia','Spolu'],hser.map(x=>[H.esc(x.n),x.h.streak+' '+x.h.unit,x.h.best,x.h.total+'×']))):'')
   +'<div class="card wide"><h3>Aktivita návykov (13 týždňov)</h3>'+(habits.length?heat:'<div class="small">Pridaj návyky.</div>')+'</div>'
   +H.card('Spánok (posledné záznamy)',sl.length>1?H.line(sl.map(x=>H.num(x.sleep)),sl.map(x=>x.date.slice(8)+'.'),{unit:' h',h:130}):'<div class="small">Málo údajov.</div>')
   +H.card('Tréningy po mesiacoch',H.cols(mo,{la:'tréningy',fmt:v=>v+'×',h:140}))
   +'</div>';
  return h};
window.TMS_MODS={
/* ================= 1 · SÚKROMNÝ ČAS ================= */
1:H=>({n:1,ns:'sukromny',name:'Súkromný čas',sql:'sukromny-supabase.sql',a:'#c084fc',b:'#7c3aed',
 ico:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 defaults:{},settings:[],onboard:[['Zapíš dnešnú náladu alebo deň','daily'],['Pridaj prvý návyk (napr. čítanie)','habits'],['Nastav si cieľ alebo úlohu','goals']],
 counts:H=>({tasks:H.list('tasks').filter(x=>(x.progress||0)<100).length,habits:H.list('habits').filter(x=>V.habit(x).need).length}),tagged:['tasks','trips','notes','family'],
 views:{stats:{tab:'Štatistiky',render:statsView}},
 nav:[{g:'',items:['home','stats']},{g:'Dnes',items:['daily','habits','tasks']},{g:'Telo',items:['health']},{g:'Plány',items:['goals','trips','family','lists']},{g:'Archív',items:['notes']}],
 icons:{home:'home',stats:'chart',daily:'smile',habits:'repeat',tasks:'check',health:'heart',goals:'target',trips:'plane',family:'gift',lists:'list',notes:'book'},
 sec:{
  daily:{tab:'Denný režim',one:'záznam dňa',sort:d=>d.date||'0',rev:1,filters:[monthF],hint:'Stačí jeden klik na náladu na Prehľade, zvyšok môžeš doplniť neskôr.',
   fields:[T('Dátum','date','date',{def:H.today,req:1}),T('Nálada','mood','mood',{def:()=>4}),T('Energia (1–5)','energy','stars'),T('Spánok (hodiny)','sleep','num'),T('Aktivity (oddelené čiarkou, napr. šport, rodina, práca)','acts','text'),T('Čo sa dnes podarilo / poznámka','note','long')],
   row:(d,H)=>({t:['😞','😕','😐','🙂','😄'][(d.mood||3)-1]+' '+H.fdate(d.date),s:[d.energy&&'energia '+'★'.repeat(d.energy),d.sleep&&'spánok '+d.sleep+' h',actsOf(d).length&&actsOf(d).map(x=>'#'+x).join(' '),(d.note||'').slice(0,100)].filter(Boolean).join(' · ')}),
   top:H=>{const all=H.list('daily').sort((a,b)=>a.date<b.date?-1:1).slice(-21),m=all.filter(x=>x.mood);const dayFill=(k)=>all.map(x=>x[k]||null);
     const cnt=[1,2,3,4,5].map(v=>[MOODE[v-1]+' '+['zlá','horšia','ucházajúca','dobrá','skvelá'][v-1],H.list('daily').filter(x=>x.mood===v).length]);
     return '<div class="card" style="margin-bottom:14px"><h3>Rok v pixeloch ('+H.today().slice(0,4)+')</h3>'+pixels(H)+'<div class="pixleg">'+MOODE.map((e,i)=>'<span><i style="background:'+MOODC[i]+'"></i>'+e+'</span>').join('')+'</div></div><div class="grid" style="margin-bottom:14px">'+H.card('Rozdelenie nálad',H.bars(cnt,v=>v+'×'))+H.card('Nálada za posledné dni',m.length>1?H.line(all.map(x=>x.mood||null),all.map(x=>x.date.slice(8)+'.'+x.date.slice(5,7)+'.'),{min:1,max:5}):'<div class="small">Zapisuj náladu a uvidíš graf.</div>')+H.card('Priemery (14 dní)',(function(){const r=all.slice(-14),a=k=>{const v=r.filter(x=>x[k]);return v.length?(v.reduce((s,x)=>s+(+x[k]),0)/v.length).toFixed(1):'–'};return '<div class="big">'+a('mood')+' / 5</div><div class="small">nálada · energia '+a('energy')+' · spánok '+a('sleep')+' h</div>'})())+'</div>'}},
  habits:{tab:'Návyky',one:'návyk',sort:d=>d.name,
   top:H=>{const hs=H.list('habits').sort((a,b)=>a.name<b.name?-1:1);if(!hs.length)return '';const td=H.today(),days=[];for(let i=6;i>=0;i--)days.push(H.addDays(td,-i));const dn=['ne','po','ut','st','št','pi','so'];
    return '<div class="tw" style="margin-bottom:14px"><table class="dt hgrid" data-sorted="1"><thead><tr><th style="cursor:default">Týždeň</th>'+days.map(d=>'<th class="num" style="cursor:default'+(d===td?';color:var(--a-ink)':'')+'">'+dn[new Date(d+'T12:00').getDay()]+'<br>'+d.slice(8)+'</th>').join('')+'<th class="num" style="cursor:default">Séria</th></tr></thead><tbody>'
     +hs.map(x=>'<tr style="cursor:default"><td><b>'+H.esc(x.name)+'</b></td>'+days.map(d=>'<td class="num"><button class="hchk'+((x.log||[]).indexOf(d)>=0?' on':'')+'" data-do="htoggle" data-id="'+H.esc(x.id)+'" data-d="'+d+'" aria-label="'+H.esc(x.name)+' '+H.fdate(d)+'" aria-pressed="'+((x.log||[]).indexOf(d)>=0)+'"></button></td>').join('')+'<td class="num"><b>'+V.habit(x).streak+'</b></td></tr>').join('')+'</tbody></table></div>'},hint:'Začni jedným malým návykom, napr. 10 minút čítania.',
   fields:[T('Návyk (napr. beh, čítanie)','name','text',{req:1}),T('Ako často','freq','sel',{o:V.HFREQ}),T('Pripomenúť o (ak ešte nesplnený)','remind','time'),T('Poznámka','note','long')],
   row:(d,H)=>{const h=V.habit(d),done=h.done,last=[];for(let i=13;i>=0;i--)last.push((d.log||[]).indexOf(H.addDays(H.today(),-i))>=0);
     return{t:d.name,s:(d.freq&&d.freq!==V.HFREQ[0]?d.freq.toLowerCase()+' · ':'')+'séria '+h.streak+' '+h.unit+(h.best>h.streak?' (najlepšia '+h.best+')':'')+' · spolu '+h.total+'× · 30 dní: '+h.rate+' %'+(d.remind?' · pripomienka '+d.remind:''),html:'<div style="display:flex;gap:3px;margin-top:7px">'+last.map(x=>'<i style="width:14px;height:14px;border-radius:5px;background:'+(x?'var(--a)':'rgba(var(--w),.12)')+'"></i>').join('')+'</div>',act:done?'✓ Dnes splnené':'Splnil som dnes',actOn:!done}},
   onAct:(d,H,D)=>{const t=H.today(),l=(d.log||[]).slice(),i=l.indexOf(t);if(i>=0)l.splice(i,1);else l.push(t);D.put('habits',Object.assign({},d,{log:l}))}},
  tasks:tasksSec(),
  health:{tab:'Zdravie a šport',one:'záznam',sort:d=>d.date||'0',rev:1,filters:[selF('kind','Všetky druhy'),monthF],
   fields:[T('Dátum','date','date',{def:H.today,req:1}),T('Druh','kind','sel',{o:['Tréning','Váha','Lekár','Kontrola','Iné']}),T('Váha (kg)','weight','num'),T('Trvanie tréningu (min)','mins','num'),T('Čo (napr. beh 5 km, posilka)','value','text'),T('Ďalší termín (lekár, kontrola)','next','date'),T('Poznámka','note','long')],
   row:(d,H)=>({t:H.fdate(d.date)+' · '+d.kind+(d.weight?' · '+d.weight+' kg':'')+(d.value?' · '+d.value:''),s:[d.mins&&d.mins+' min',d.next&&'ďalší termín '+H.fdate(d.next),d.note].filter(Boolean).join(' · ')}),
   top:H=>{const all=H.list('health'),w=all.filter(x=>x.weight).sort((a,b)=>a.date<b.date?-1:1).slice(-24),mo=ym(H),tr=all.filter(x=>x.kind==='Tréning'&&(x.date||'').slice(0,7)===mo),mins=tr.reduce((a,x)=>a+H.num(x.mins),0);
     const dw=w.length>1?(w[w.length-1].weight-w[0].weight):0;
     return '<div class="row qbar" style="flex-wrap:wrap">'+H.quick('weight','<input type="number" step="any" inputmode="decimal" name="weight" class="n" placeholder="Váha kg" aria-label="Váha dnes">','Zapísať váhu')+H.quick('train','<input type="number" inputmode="numeric" name="mins" class="n" placeholder="Minúty" aria-label="Trvanie tréningu"><input type="text" name="value" class="grow" placeholder="Čo (beh, posilka…)" aria-label="Aký tréning">','Zapísať tréning')+'</div><div class="grid" style="margin-bottom:14px">'+H.card('Váha',w.length>1?H.line(w.map(x=>+x.weight),w.map(x=>x.date.slice(8)+'.'+x.date.slice(5,7)+'.'),{unit:' kg',fmt:v=>v+' kg'})+'<div class="small">zmena '+(dw>0?'+':'')+dw.toFixed(1)+' kg od prvého záznamu</div>':'<div class="small">Zapíš váhu (druh Váha) a uvidíš graf.</div>')+H.card('Tréningy tento mesiac','<div class="big">'+tr.length+'×</div><div class="small">spolu '+mins+' min'+(tr.length?' · priemer '+Math.round(mins/tr.length)+' min':'')+'</div>')+'</div>'}},
  goals:goalsSec,
  trips:{tab:'Výlety',one:'výlet',sort:d=>d.from||'9',
   fields:[T('Kam','name','text',{req:1}),T('Od','from','date'),T('Do','to','date'),T('Rozpočet (€)','budget','num'),T('Zoznam vecí, plán, poznámky','note','long'),T('Fotky a dokumenty','files','files')],
   row:(d,H)=>({t:d.name,s:[d.from&&H.fdate(d.from)+(d.to?' – '+H.fdate(d.to):''),d.budget&&'rozpočet '+H.eur(d.budget)].filter(Boolean).join(' · '),files:d.files,b:d.from&&d.from>=H.today()?(d.from===H.today()?'Dnes':'o '+H.diffDays(d.from,H.today())+' d'):'',bc:d.from&&H.diffDays(d.from,H.today())<=14&&d.from>=H.today()?'o':'b'})},
  family:{tab:'Dôležité dátumy',one:'dátum',sort:(d,H)=>d.yearly?H.nextYearly(d.date):(d.date||'9'),
   fields:[T('Čo (narodeniny, výročie…)','title','text',{req:1}),T('Dátum','date','date',{req:1}),T('Opakuje sa každý rok','yearly','bool',{def:()=>true}),T('Poznámka (darček, nápady)','note','long')],
   row:(d,H)=>{const nx=d.yearly?H.nextYearly(d.date):d.date,days=nx?H.diffDays(nx,H.today()):null;return{t:d.title,s:[nx&&H.fdate(nx),d.note&&d.note.slice(0,80)].filter(Boolean).join(' · '),b:days==null?'':days<0?'Už bolo':days===0?'Dnes':'o '+days+' d',bc:days!=null&&days<=7&&days>=0?'o':''}}},
  lists:{tab:'Zoznamy',one:'zoznam',sort:d=>d.name,lines:'items',filters:[selF('kind','Všetky druhy')],hint:'Nákup, balenie na dovolenku, veci na vyskúšanie.',
   fields:[T('Názov (nákup, balíček na dovolenku…)','name','text',{req:1}),T('Druh','kind','sel',{o:['Nákup','Balíček','Chcem vyskúšať','Iné']}),T('Položky','items','lines')],
   row:(d,H)=>{const it=d.items||[],dn=it.filter(x=>x.done).length;return{t:d.name,s:d.kind+' · '+dn+'/'+it.length,p:it.length?dn/it.length*100:0,html:'<div>'+it.map((x,i)=>'<div class="chkl '+(x.done?'done':'')+'" data-chk="'+i+'"><div class="cb"></div><span>'+H.esc(x.t)+'</span></div>').join('')+'</div><div style="margin-top:8px">'+H.quick('litem','<input type="text" name="t" class="grow" placeholder="Pridať položku… (Enter)" aria-label="Nová položka">','+','<input type="hidden" name="id" value="'+H.esc(d.id)+'">')+'</div>'}}},
  notes:{tab:'Poznámky',one:'poznámku',sort:d=>(d.pinned?'9':'0')+(d.date||'0'),rev:1,hint:'Poznámky môžeš pripnúť a označiť štítkami.',
   fields:[T('Názov','title','text',{req:1}),T('Dátum','date','date',{def:H.today}),T('Štítky (oddelené čiarkou)','tags','text'),T('Pripnúť navrch','pinned','bool'),T('Text','note','long'),T('Súbory','files','files')],
   row:(d,H)=>({t:(d.pinned?'📌 ':'')+d.title,s:(d.note||'').slice(0,120),files:d.files})}
 },
 home:H=>{
  const g=H.list('goals'),t=H.list('tasks'),p=g.length?avg(g):avg(t),habits=H.list('habits').sort((a,b)=>a.name<b.name?-1:1),fam=H.list('family').map(d=>({d,n:d.yearly?H.nextYearly(d.date):d.date})).filter(x=>x.n&&x.n>=H.today()).sort((a,b)=>a.n<b.n?-1:1).slice(0,4);
  const over=t.filter(x=>x.due&&x.due<H.today()&&(x.progress||0)<100).length,doneH=habits.filter(d=>(d.log||[]).indexOf(H.today())>=0).length,days=H.list('daily').sort((a,b)=>a.date<b.date?-1:1).slice(-14),todayD=H.list('daily').find(x=>x.date===H.today()),open=H.list('lists').reduce((a,l)=>a+(l.items||[]).filter(x=>!x.done).length,0);
  /* týždeň a mesiac v číslach */
  const td=H.today(),wk=H.mondayOf(td),health=H.list('health'),daily=H.list('daily');
  const per=[[wk,td],[H.addDays(wk,-7),H.addDays(wk,-1)],[td.slice(0,8)+'01',td]].map(([a,b])=>{const n=H.diffDays(b,a)+1,inR=x=>x>=a&&x<=b,
    hab=habits.reduce((s,h)=>s+(h.log||[]).filter(inR).length,0),tr=health.filter(x=>x.kind==='Tréning'&&inR(x.date||'')),dd=daily.filter(x=>inR(x.date||'')),
    av=k=>{const v=dd.filter(x=>x[k]);return v.length?(v.reduce((s,x)=>s+(+x[k]),0)/v.length).toFixed(1):'–'};
    return[habits.length?Math.round(hab/(habits.length*n)*100)+' %':'–',tr.length+'× / '+tr.reduce((s,x)=>s+H.num(x.mins),0)+' min',av('mood'),av('sleep')]});
  const stats=H.table(['','Týždeň','Minulý','Mesiac'],['Návyky','Tréningy','Nálada','Spánok (h)'].map((l,i)=>[l].concat(per.map(p=>p[i]))));
  return{p,h:H.hero(H.dnow(),H.greet(),'Dnes máš splnených '+doneH+' z '+habits.length+' návykov'+(over?' · '+V.u.pl(over,'úloha','úlohy','úloh')+' po termíne':'')+'.')
   +(function(){const top=habits.map(x=>({n:x.name,h:V.habit(x)})).sort((a,b)=>b.h.streak-a.h.streak)[0],d7=H.list('daily').filter(x=>x.date>=H.addDays(td,-6)&&x.mood),mv=d7.length?d7.reduce((s,x)=>s+x.mood,0)/d7.length:0,
      sl=H.list('daily').filter(x=>x.date>=H.addDays(td,-6)&&x.sleep),sv=sl.length?sl.reduce((s,x)=>s+H.num(x.sleep),0)/sl.length:0,trm=health.filter(x=>x.kind==='Tréning'&&(x.date||'').slice(0,7)===td.slice(0,7));
      return H.kpis([['Návyky dnes',doneH+' / '+habits.length,habits.length?Math.round(doneH/habits.length*100)+' % splnených':'pridaj prvý návyk',habits.length&&doneH===habits.length?'up':''],['Najdlhšia séria',top?top.h.streak+' '+top.h.unit:'–',top&&top.h.streak?H.esc(top.n):'zatiaľ žiadna'],['Nálada (7 dní)',mv?MOODE[Math.round(mv)-1]+' '+mv.toFixed(1):'–',V.u.pl(d7.length,'záznam','záznamy','záznamov')],['Spánok (7 dní)',sv?sv.toFixed(1)+' h':'–',sl.length?'priemer':'zapíš spánok'],['Tréningy (mesiac)',trm.length+'×',trm.reduce((s,x)=>s+H.num(x.mins),0)+' min'],['Úlohy po termíne',over,over?'treba riešiť':'všetko v poriadku',over?'down':'up']])})()
   +'<div class="qbar">'+taskQuick(H)+'</div>'
   +'<div class="grid">'
   +H.card('Dnešný plán',dayTimeline(H))
   +H.card('Denník: dnešný zápis',H.quick('journal','<textarea name="note" rows="3" style="flex:1 1 100%" placeholder="Čo sa dnes stalo? Za čo som vďačný?" aria-label="Denník">'+H.esc((todayD&&todayD.note)||'')+'</textarea>','Uložiť zápis')+'<div class="small" style="margin-top:8px">'+(todayD&&todayD.note?'Dnešný zápis je uložený. Môžeš ho upraviť.':'Pár viet stačí. Zápisy nájdeš v Denný režim.')+'</div>')
   +H.card('Pokrok cieľov',ring(p,g.length?'z cieľov':t.length?'z úloh':'zatiaľ bez cieľov'))
   +H.card('Návyky dnes',habits.length?habits.map(d=>{const done=(d.log||[]).indexOf(H.today())>=0;return '<div class="item" style="margin-bottom:6px;cursor:default" data-col="habits" data-id="'+H.esc(d.id)+'"><div style="flex:1"><div class="t">'+H.esc(d.name)+'</div><div class="s">séria '+V.habit(d).streak+' '+V.habit(d).unit+'</div></div><button class="btn sm '+(done?'ghost':'')+'" data-act="1">'+(done?'✓':'Splnené')+'</button></div>'}).join(''):'<div class="small">Pridaj návyky v záložke Návyky.</div>')
   +H.card('Ako sa dnes máš',H.quick('mood','<div class="mood">'+['😞','😕','😐','🙂','😄'].map((e,i)=>'<button name="mood" value="'+(i+1)+'" aria-label="Nálada '+(i+1)+'" class="'+(todayD&&todayD.mood===i+1?'on':'')+'">'+e+'</button>').join('')+'</div>')+'<div class="small" style="margin:10px 0">'+(todayD?'Dnešný záznam je uložený.':'Jedným klikom zapíšeš dnešnú náladu.')+'</div><button class="btn sm ghost" data-go="daily">Denný režim</button>')
   +'<div class="card wide"><h3>Týždeň a mesiac</h3>'+stats+'</div>'
   +H.card('Nálada (14 dní)',days.length>1?H.line(days.map(x=>x.mood||null),days.map(x=>x.date.slice(8)+'.'),{min:1,max:5,h:120}):'<div class="small">Zatiaľ málo záznamov.</div>')
   +H.card('Blížiace sa dátumy',fam.length?fam.map(x=>'<div class="row" style="margin-bottom:6px"><div class="small" style="flex:1;color:var(--ink)">'+H.esc(x.d.title)+'<br>'+H.fdate(x.n)+'</div><span class="badge '+(x.n===H.today()?'o':'')+'">'+(x.n===H.today()?'Dnes':'o '+H.diffDays(x.n,H.today())+' d')+'</span></div>').join(''):'<div class="small">Žiadne v zozname.</div>')
   +H.card('Zoznamy','<div class="big">'+open+'</div><div class="small">nesplnených položiek vo všetkých zoznamoch</div><div style="margin-top:8px"><button class="btn sm ghost" data-go="lists">Otvoriť zoznamy</button></div>')
   +'</div>'}},
 doAction:(a,ds,H,D)=>{if(a!=='htoggle')return;const h=D.get('habits',ds.id);if(!h)return;const l=(h.log||[]).slice(),i=l.indexOf(ds.d);if(i>=0)l.splice(i,1);else l.push(ds.d);D.put('habits',Object.assign({},h,{log:l}))},
 quick:{task:quickTask,
  journal:(v,H,D)=>{const t=H.today(),ex=H.list('daily').find(x=>x.date===t);D.put('daily',Object.assign({date:t},ex,{note:String(v.note||'').trim()}));TMSShell.toast('Zápis uložený')},
  mood:(v,H,D)=>{const t=H.today(),ex=H.list('daily').find(x=>x.date===t);D.put('daily',Object.assign({date:t,note:''},ex,{mood:+v.mood}))},
  weight:(v,H,D)=>{const w=H.num(v.weight);if(!w)return false;D.put('health',{date:H.today(),kind:'Váha',weight:w})},
  train:(v,H,D)=>{const m=H.num(v.mins),x=String(v.value||'').trim();if(!m&&!x)return false;D.put('health',{date:H.today(),kind:'Tréning',mins:m||'',value:x})},
  litem:(v,H,D)=>{const t=String(v.t||'').trim(),l=D.get('lists',v.id);if(!t||!l)return false;D.put('lists',Object.assign({},l,{items:(l.items||[]).concat({t,done:false})}))}},
 cal:{prefix:'Súkromné – ',build:(add,H)=>{
  H.list('tasks').forEach(t=>{if(t.due&&(t.progress||0)<100)add('t:'+t.id,'úloha: '+t.title,t.due)});
  H.list('goals').forEach(g=>{if(g.date&&(g.progress||0)<100)add('g:'+g.id,'cieľ: '+g.title,g.date)});
  H.list('health').forEach(h=>{if(h.next&&h.next>=H.today())add('h:'+h.id,(h.kind||'Zdravie')+(h.note?': '+h.note.slice(0,40):''),h.next)});
  H.list('family').forEach(f=>{const n=f.yearly?H.nextYearly(f.date):f.date;if(n&&n>=H.today())add('f:'+f.id,f.title,n)});
  H.list('trips').forEach(t=>{if(t.from&&(t.to||t.from)>=H.today())add('v:'+t.id,'výlet: '+t.name,t.from,{end:t.to||t.from})});
  H.list('habits').forEach(h=>{if(h.remind&&V.habit(h).need){const now=new Date(),hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');if(h.remind>=hm)add('hb:'+h.id+':'+H.today(),'návyk: '+h.name,H.today(),{time:h.remind,remind_min:0})}})}}
}),
/* ================= 3 · PRÁCA ELSYSPRO ================= */
3:H=>{
 const projSel=H=>{const last=LS.getItem('elsys.lastProject');return '<select name="project" aria-label="Projekt"><option value="">Projekt…</option>'+H.list('projects').filter(p=>p.status!=='Hotový').sort((a,b)=>a.name<b.name?-1:1).map(p=>'<option value="'+H.esc(p.id)+'" '+(p.id===last?'selected':'')+'>'+H.esc(p.name)+'</option>').join('')+'</select>'};
 const timeQuick=H=>H.quick('time','<input type="text" inputmode="decimal" name="hours" class="n" placeholder="Hodiny" aria-label="Hodiny">'+projSel(H)+'<input type="text" name="note" class="grow" placeholder="Čo som robil" aria-label="Čo som robil"><input type="date" name="date" value="'+H.today()+'" aria-label="Dátum">','Zapísať čas');
 const sumH=(l,H)=>H.r2(l.reduce((a,x)=>a+H.num(x.hours),0));
 /* ---- časovač, týždenný výkaz a reporty (vzor Toggl Track / Clockify / Harvest) ---- */
 const hm=h=>{const m=Math.round(H.num(h)*60);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')};
 const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/3600)+':'+String(Math.floor(s%3600/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
 const tmeta=()=>TMS.timer.get()||{};
 const pRate=(H,pid)=>{const p=pid&&H.list('projects').find(x=>x.id===pid);return H.num(p&&p.rate)||H.num(H.cfg().rate)};
 const pDot=pid=>{if(!pid)return '<i class="pdot" style="background:var(--muted)"></i>';let h=0;String(pid).split('').forEach(c=>{h=(h*31+c.charCodeAt(0))%360});return '<i class="pdot" style="background:hsl('+h+' 70% 58%)"></i>'};
 const pName=(H,pid)=>pid?H.name('projects',pid)||'(zmazaný projekt)':'Bez projektu';
 const cName=(H,pid)=>{const p=pid&&H.list('projects').find(x=>x.id===pid);return p&&p.client?H.name('contacts',p.client)||'Bez klienta':'Bez klienta'};
 const val=(H,x)=>x.billable===false?0:H.num(x.hours)*pRate(H,x.project);
 const dlabel=(H,s)=>{const d=new Date(s+'T12:00'),n=['ne','po','ut','st','št','pi','so'][d.getDay()];return n+' '+d.getDate()+'. '+(d.getMonth()+1)+'.'};
 const kpis=H.kpis;
 const RANGES={week:'Tento týždeň',pweek:'Minulý týždeň',month:'Tento mesiac',pmonth:'Minulý mesiac',year:'Tento rok'};
 const rangeOf=(k,t)=>{const wk=(()=>{const d=new Date(t+'T12:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return d})(),f=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),add=(d,n)=>{const e=new Date(d);e.setDate(e.getDate()+n);return e};
  if(k==='week')return[f(wk),f(add(wk,6))];if(k==='pweek')return[f(add(wk,-7)),f(add(wk,-1))];
  const y=+t.slice(0,4),m=+t.slice(5,7)-1;if(k==='month')return[f(new Date(y,m,1,12)),f(new Date(y,m+1,0,12))];if(k==='pmonth')return[f(new Date(y,m-1,1,12)),f(new Date(y,m,0,12))];return[y+'-01-01',y+'-12-31']};
 const entryRow=(H,x)=>'<div class="item" data-id="'+H.esc(x.id)+'" data-col="time"><div style="flex:1;min-width:0"><div class="t">'+H.esc(x.note||'(bez popisu)')+'</div><div class="s">'+pDot(x.project)+H.esc(pName(H,x.project))+(x.billable===false?' · nefakturovateľné':'')+'</div></div><span class="amt">'+hm(x.hours)+'</span><button class="btn sm ghost" data-do="tcont" data-id="'+H.esc(x.id)+'" title="Spustiť časovač s týmto popisom">▶</button></div>';
 const timerView=H=>{
  const st=tmeta().at||0,me=tmeta(),t=H.today(),all=H.list('time'),wk=H.mondayOf(t),
   day=sumH(all.filter(x=>x.date===t),H),week=sumH(all.filter(x=>x.date>=wk&&x.date<=H.addDays(wk,6)),H),tg=H.num(H.cfg().weekTarget)||40;
  let h=kpis([['Dnes',hm(day)+' h','spolu '+H.r2(day)+' h'],['Tento týždeň',hm(week)+' h','cieľ '+tg+' h · '+Math.round(week/tg*100)+' %',week>=tg?'up':''],['Aktívne projekty',H.list('projects').filter(p=>p.status!=='Hotový').length,'z '+V.u.pl(H.list('projects').length,'projektu','projektov','projektov')]]);
  h+='<div class="card" style="margin-bottom:14px"><div class="quick" style="gap:10px">'
   +(st?'<div class="grow"><div class="big" id="tm-el" data-st="'+st+'">'+hms(Date.now()-st)+'</div><div class="small">'+H.esc(me.note||'(bez popisu)')+' · '+H.esc(pName(H,me.project))+'</div></div><button type="button" class="btn danger" data-do="tstop">⏹ Zastaviť</button><button type="button" class="btn ghost" data-do="tdrop">Zahodiť</button>'
    :'<input type="text" id="tm-note" class="grow" placeholder="Na čom pracuješ?" aria-label="Popis práce">'+projSel(H).replace('name="project"','id="tm-proj"')+'<div class="big" id="tm-el" style="font-size:22px;min-width:84px">0:00:00</div><button type="button" class="btn" data-do="tstart">▶ Štart</button>')
   +'</div></div><div class="qbar">'+timeQuick(H)+'</div>';
  const days=[];for(let i=0;i<14;i++)days.push(H.addDays(t,-i));
  const rows=days.map(d=>({d,l:all.filter(x=>x.date===d)})).filter(r=>r.l.length);
  h+=rows.length?rows.map(r=>'<div class="sec-h"><h2>'+(r.d===t?'Dnes':dlabel(H,r.d))+'</h2><div class="sp"></div><b>'+hm(sumH(r.l,H))+' h</b></div><div class="list">'+r.l.map(x=>entryRow(H,x)).join('')+'</div>').join(''):'<div class="empty"><span class="ei">⏱</span>Za posledných 14 dní nie sú žiadne záznamy.<br>Spusti časovač alebo zapíš hodiny hore.</div>';
  return h};
 const weekView=H=>{
  const off=+LS.getItem('elsys.wkoff')||0,wk=H.addDays(H.mondayOf(H.today()),7*off),dd=[];for(let i=0;i<7;i++)dd.push(H.addDays(wk,i));
  const all=H.list('time').filter(x=>x.date>=wk&&x.date<=dd[6]),pids=[];all.forEach(x=>{const k=x.project||'';if(pids.indexOf(k)<0)pids.push(k)});H.list('projects').filter(p=>p.status!=='Hotový').forEach(p=>{if(pids.indexOf(p.id)<0)pids.push(p.id)});pids.sort((a,b)=>pName(H,a)<pName(H,b)?-1:1);
  const tot=sumH(all,H),tg=H.num(H.cfg().weekTarget)||40,val0=all.reduce((a,x)=>a+val(H,x),0),dt=dd.map(d=>sumH(all.filter(x=>x.date===d),H));
  let h='<div class="toolbar"><button class="btn ghost sm" data-do="wk" data-d="-1">‹</button><button class="btn ghost sm" data-do="wk" data-d="0">Tento týždeň</button><button class="btn ghost sm" data-do="wk" data-d="1">›</button><b style="margin-left:6px">'+H.fdate(wk)+' – '+H.fdate(dd[6])+'</b></div>';
  h+=kpis([['Odpracované',hm(tot)+' h',Math.round(tot/tg*100)+' % z cieľa '+tg+' h',tot>=tg?'up':''],['Hodnota',H.num(H.cfg().rate)||H.list('projects').some(p=>p.rate)?H.eur(val0):'–','fakturovateľné hodiny'],['Priemer na deň',hm(tot/5)+' h','pracovný deň (5 dní)'],['Chýba do cieľa',hm(Math.max(0,tg-tot))+' h',tot>=tg?'cieľ splnený':'do '+tg+' h',tot>=tg?'up':'warn']])+H.pb(Math.min(100,tot/tg*100));
  h+='<div class="sec-h"><h2>Výkaz hodín</h2></div>'+(pids.length?'<div class="tw"><table class="dt" id="wkt"><thead><tr><th>Projekt</th>'+dd.map(d=>'<th class="num">'+dlabel(H,d)+'</th>').join('')+'<th class="num">Spolu</th></tr></thead><tbody>'+pids.map(p=>{const r=all.filter(x=>(x.project||'')===p);return '<tr style="cursor:default"><td>'+pDot(p)+'<b>'+H.esc(pName(H,p))+'</b></td>'+dd.map(d=>{const v=sumH(r.filter(x=>x.date===d),H);return '<td class="num" data-v="'+v+'"><button class="cellb'+(v?'':' e')+'" data-do="wcell" data-p="'+H.esc(p)+'" data-d="'+d+'" aria-label="Upraviť hodiny: '+H.esc(pName(H,p))+', '+H.fdate(d)+'">'+(v?hm(v):'+')+'</button></td>'}).join('')+'<td class="num" data-v="'+sumH(r,H)+'"><b>'+hm(sumH(r,H))+'</b></td></tr>'}).join('')+'</tbody><tfoot><tr><td><b>Spolu</b></td>'+dt.map(v=>'<td class="num"><b>'+(v?hm(v):'')+'</b></td>').join('')+'<td class="num"><b>'+hm(tot)+'</b></td></tr></tfoot></table></div>':'<div class="empty"><span class="ei">🗓</span>Tento týždeň nie sú zapísané hodiny.</div>');
  h+='<div class="card" style="margin-top:14px"><h3>Hodiny po dňoch</h3>'+H.cols(dd.map((d,i)=>({l:dlabel(H,d).split(' ')[0],a:dt[i],b:0})),{la:'hodiny',fmt:v=>H.r2(v)+' h',h:150})+'</div>';
  return h};
 const reportData=H=>{const rg=LS.getItem('elsys.rrange')||'month',gb=LS.getItem('elsys.rgroup')||'project',r=rangeOf(rg,H.today()),l=H.list('time').filter(x=>x.date>=r[0]&&x.date<=r[1]),ex=H.list('expenses').filter(x=>x.date>=r[0]&&x.date<=r[1]);return{rg,gb,r,l,ex}};
 const reportsView=H=>{
  const{rg,gb,r,l,ex}=reportData(H),tot=sumH(l,H),value=l.reduce((a,x)=>a+val(H,x),0),exs=ex.reduce((a,x)=>a+H.num(x.amount),0),days=new Set(l.map(x=>x.date)).size,g={};
  l.forEach(x=>{const k=gb==='client'?cName(H,x.project):gb==='day'?x.date:pName(H,x.project);(g[k]=g[k]||{h:0,v:0,n:0});g[k].h+=H.num(x.hours);g[k].v+=val(H,x);g[k].n++});
  const keys=Object.keys(g).sort((a,b)=>gb==='day'?(a<b?-1:1):g[b].h-g[a].h);
  let h='<div class="toolbar"><div class="seg2" id="rrg" style="flex:none">'+Object.keys(RANGES).map(k=>'<button data-do="rrange" data-v="'+k+'" class="'+(k===rg?'on':'')+'">'+RANGES[k]+'</button>').join('')+'</div><div class="seg2" style="flex:none">'+[['project','Projekty'],['client','Klienti'],['day','Dni']].map(x=>'<button data-do="rgroup" data-v="'+x[0]+'" class="'+(gb===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><button class="btn ghost" data-do="rpdf">📄 Výkaz hodín (PDF)</button><button class="btn ghost" data-do="rexport">⬇ Export CSV</button><button class="btn ghost" data-do="rinvoice">🧾 Podklad na faktúru</button></div>';
  h+='<div class="small" style="margin:-4px 0 12px">'+H.fdate(r[0])+' – '+H.fdate(r[1])+'</div>';
  h+=kpis([['Hodiny',hm(tot)+' h',V.u.pl(l.length,'záznam','záznamy','záznamov')],['Fakturovateľné',H.eur(value),'podľa sadzieb projektov'],['Pracovné dni',days,days?'priemer '+hm(tot/days)+' h/deň':'—'],['Výdavky',H.eur(exs),V.u.pl(ex.length,'doklad','doklady','dokladov'),'warn']].concat((rg==='month'||rg==='pmonth'||rg==='year'||rg==='week'||rg==='pweek')?[(function(){const to=r[1]<H.today()?r[1]:H.today();let wd=0;for(let d=r[0];d<=to;d=H.addDays(d,1)){const g=new Date(d+'T12:00').getDay();if(g>0&&g<6)wd++}const fond=wd*8,diff=tot-fond;return['Voči fondu ('+wd+' prac. dní)',hm(tot)+' / '+fond+' h',diff>=0?'nadčas '+hm(diff)+' h':'chýba '+hm(-diff)+' h',diff>=0?'up':'warn']})()]:[]));
  if(!l.length)return h+'<div class="empty"><span class="ei">📊</span>V tomto období nie sú žiadne záznamy času.</div>';
  h+='<div class="grid" style="margin-bottom:14px"><div class="card wide"><h3>'+(gb==='client'?'Klienti':gb==='day'?'Dni':'Projekty')+'</h3><div class="tw"><table class="dt"><thead><tr><th>'+(gb==='client'?'Klient':gb==='day'?'Deň':'Projekt')+'</th><th class="num">Hodiny</th><th class="num">Podiel</th><th class="num">Hodnota</th></tr></thead><tbody>'+keys.map(k=>'<tr style="cursor:default"><td>'+H.esc(gb==='day'?H.fdate(k):k)+'</td><td class="num" data-v="'+H.r2(g[k].h)+'">'+hm(g[k].h)+'</td><td class="num" data-v="'+(g[k].h/(tot||1)*100)+'">'+Math.round(g[k].h/(tot||1)*100)+' %</td><td class="num" data-v="'+H.r2(g[k].v)+'">'+H.eur(g[k].v)+'</td></tr>').join('')+'</tbody></table></div></div>'
   +H.card('Rozdelenie hodín',H.bars(keys.slice(0,8).map(k=>[gb==='day'?H.fdate(k):k,H.r2(g[k].h)]),v=>hm(v)+' h'))+'</div>';
  return h};
 const exportCsv=H=>{const{l,r}=reportData(H),q=s=>'"'+String(s==null?'':s).replace(/"/g,'""')+'"',rows=[['Dátum','Projekt','Klient','Popis','Hodiny','Fakturovateľné','Sadzba','Hodnota']].concat(l.slice().sort((a,b)=>a.date<b.date?-1:1).map(x=>[x.date,pName(H,x.project),cName(H,x.project),x.note||'',String(H.num(x.hours)).replace('.',','),x.billable===false?'nie':'áno',String(pRate(H,x.project)).replace('.',','),String(H.r2(val(H,x))).replace('.',',')]));
  const b=new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='elsys-cas-'+r[0]+'_'+r[1]+'.csv';a.click()};
 /* výkaz hodín na podpis: dni pod sebou so súčtom dňa, súčty projektov a celkom */
 const exportPdf=H=>{const{l,r}=reportData(H),A=window.TMSAuth,me=A&&A.ok()?[A.meno(),A.priezvisko()].filter(Boolean).join(' ')||A.email():'',days=uniq(l.map(x=>x.date)).sort(),by=V.hours(r[0],r[1]).by,rows=[];
  days.forEach(d=>{const x=l.filter(y=>y.date===d);x.forEach((y,i)=>rows.push([i?'':dlabel(H,d)+' '+d.slice(0,4),pName(H,y.project),y.note||'',hm(y.hours),i===x.length-1?hm(sumH(x,H)):'']))});
  return V.pdf('vykaz-hodin-'+r[0]+'_'+r[1]+'.pdf','Výkaz hodín',(me?me+' · ':'')+'ElsysPro · '+H.fdate(r[0])+' – '+H.fdate(r[1]),
   (rows.length?V.table(['Deň','Projekt','Popis práce','>Hodiny','>Spolu za deň'],rows,['Spolu',V.u.pl(days.length,'pracovný deň','pracovné dni','pracovných dní'),'','',hm(sumH(l,H))])+'<h2>Podľa projektu</h2>'+V.table(['Projekt','>Hodiny'],by.map(x=>[x[0],hm(x[1])])):'<p>V tomto období nie sú zapísané hodiny.</p>')
   +'<div class="sig"><div>Vypracoval</div><div>Schválil</div></div>').then(o=>{if(o&&o.path)TMSShell.toast('Výkaz je uložený')}).catch(e=>TMSShell.toast('Výkaz sa nepodarilo vytvoriť: '+e.message,{err:1}))};
 const clientsView=H=>{
  const cs=H.list('contacts'),pr=H.list('projects'),tm=H.list('time'),ex=H.list('expenses'),rows=cs.map(c=>{const ps=pr.filter(p=>p.client===c.id),ids=ps.map(p=>p.id),t=tm.filter(x=>ids.indexOf(x.project)>=0),e=ex.filter(x=>ids.indexOf(x.project)>=0);
    return{c,n:ps.length,act:ps.filter(p=>p.status!=='Hotový').length,h:sumH(t,H),v:t.reduce((a,x)=>a+val(H,x),0),e:e.reduce((a,x)=>a+H.num(x.amount),0),w:ps.reduce((a,p)=>a+H.num(p.value),0)}}).filter(r=>r.n||true);
  const free=pr.filter(p=>!p.client||!cs.some(c=>c.id===p.client));
  let h=H.kpis([['Klienti',cs.length,rows.filter(r=>r.act).length+' s aktívnym projektom'],['Fakturovateľné',H.eur(rows.reduce((a,r)=>a+r.v,0)),'podľa odpracovaných hodín'],['Hodnota zákaziek',H.eur(rows.reduce((a,r)=>a+r.w,0)),V.u.pl(pr.length,'projekt','projekty','projektov')],['Projekty bez klienta',free.length,free.length?'priraď klienta v projekte':'všetko priradené',free.length?'warn':'up']]);
  if(!cs.length)return h+'<div class="empty"><span class="ei">👥</span>Zatiaľ nemáš žiadnych klientov.<br>Pridaj kontakt v záložke Kontakty a v projekte ho vyber ako klienta.</div>';
  h+='<div class="tw"><table class="dt"><thead><tr><th>Klient</th><th class="num">Projekty</th><th class="num">Aktívne</th><th class="num">Hodiny</th><th class="num">Fakturovateľné</th><th class="num">Hodnota zákaziek</th><th class="num">Výdavky</th></tr></thead><tbody>'
   +rows.map(r=>'<tr data-id="'+H.esc(r.c.id)+'" data-col="contacts"><td><b>'+H.esc(r.c.name)+'</b>'+(r.c.company?'<div class="small">'+H.esc(r.c.company)+'</div>':'')+'</td><td class="num">'+r.n+'</td><td class="num">'+r.act+'</td><td class="num" data-v="'+H.r2(r.h)+'">'+hm(r.h)+'</td><td class="num" data-v="'+H.r2(r.v)+'">'+H.eur(r.v)+'</td><td class="num" data-v="'+r.w+'">'+H.eur(r.w)+'</td><td class="num" data-v="'+r.e+'">'+H.eur(r.e)+'</td></tr>').join('')+'</tbody></table></div>';
  return h};
 /* podklad na faktúru: samostatný HTML súbor (otvor a vytlač ako PDF), zoskupený podľa klienta a projektu */
 const exportInvoice=H=>{const{l,r}=reportData(H),by={};l.filter(x=>x.billable!==false).forEach(x=>{const c=cName(H,x.project),p=pName(H,x.project);((by[c]=by[c]||{})[p]=by[c][p]||[]).push(x)});
  const e=H.esc,rows=Object.keys(by).sort().map(c=>{let ct=0,cv=0;const body=Object.keys(by[c]).sort().map(p=>{const es=by[c][p].sort((a,b)=>a.date<b.date?-1:1),rate=pRate(H,es[0].project),h=es.reduce((a,x)=>a+H.num(x.hours),0);ct+=h;cv+=h*rate;
     return '<tr class="p"><td colspan="3"><b>'+e(p)+'</b></td><td class="n">'+H.r2(h)+' h</td><td class="n">'+H.eur(rate)+'</td><td class="n">'+H.eur(h*rate)+'</td></tr>'+es.map(x=>'<tr><td>'+H.fdate(x.date)+'</td><td colspan="2">'+e(x.note||'')+'</td><td class="n">'+H.r2(H.num(x.hours))+' h</td><td></td><td></td></tr>').join('')}).join('');
    return '<h2>'+e(c)+'</h2><table><tr><th>Dátum</th><th colspan="2">Popis</th><th class="n">Hodiny</th><th class="n">Sadzba</th><th class="n">Suma</th></tr>'+body+'<tr class="t"><td colspan="3">Spolu '+e(c)+'</td><td class="n">'+H.r2(ct)+' h</td><td></td><td class="n">'+H.eur(cv)+'</td></tr></table>'}).join('');
  const html='<!DOCTYPE html><html lang="sk"><head><meta charset="utf-8"><title>Podklad na faktúru '+r[0]+' – '+r[1]+'</title><style>body{font:14px/1.5 "Segoe UI",system-ui,sans-serif;color:#111;max-width:900px;margin:30px auto;padding:0 20px}h1{font-size:22px;margin-bottom:2px}h2{font-size:16px;margin:26px 0 8px}table{width:100%;border-collapse:collapse}th,td{padding:5px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}.n{text-align:right;white-space:nowrap}tr.p td{background:#f3f4f6}tr.t td{font-weight:700;border-top:2px solid #111}.s{color:#555}@media print{body{margin:0}}</style></head><body><h1>Podklad na faktúru</h1><div class="s">Obdobie '+H.fdate(r[0])+' – '+H.fdate(r[1])+' · vygenerované '+H.fdate(H.today())+'</div>'+(rows||'<p>V tomto období nie sú žiadne fakturovateľné hodiny.</p>')+'</body></html>';
  const b=new Blob([html],{type:'text/html;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='podklad-faktura-'+r[0]+'_'+r[1]+'.html';a.click()};
  const taskName=m=>'Zo schôdzky: '+m.title;
 return{n:3,ns:'elsys',name:'Práca ElsysPro',sql:'elsys-supabase.sql',a:'#fbbf24',b:'#f97316',
 ico:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
 onboard:[['Pridaj klienta alebo kontakt','contacts'],['Vytvor prvý projekt','projects'],['Spusti časovač alebo zapíš hodiny','timer']],
 tagged:['projects','tasks','expenses','docs','meetings','contacts'],defaults:{rate:0,weekTarget:40},settings:[{k:'rate',l:'Hodinová sadzba (€/h), nepovinné',t:'num'},{k:'weekTarget',l:'Týždenný cieľ hodín',t:'num'}],
 nav:[{g:'',items:['home']},{g:'Čas',items:['timer','week','time','reports']},{g:'Práca',items:['projects','tasks','meetings']},{g:'Plán',items:['goals']},{g:'Ľudia',items:['clients','contacts']},{g:'Doklady',items:['expenses','docs']}],
 icons:{home:'home',timer:'clock',week:'cal',reports:'chart',clients:'users',projects:'kanban',tasks:'check',time:'list',meetings:'users',goals:'target',contacts:'users',expenses:'cash',docs:'file'},
 counts:H=>({tasks:H.list('tasks').filter(x=>(x.progress||0)<100).length,projects:H.list('projects').filter(x=>x.status!=='Hotový').length,meetings:H.list('meetings').filter(x=>x.date>=H.today()).length}),
 views:{clients:{tab:'Klienti – prehľad',render:clientsView},timer:{tab:'Časovač',render:timerView},week:{tab:'Týždenný výkaz',render:weekView},reports:{tab:'Reporty a export',render:reportsView}},
 after:tab=>{clearInterval(window.__tmTick);
  const st=tmeta().at||0,top=document.getElementById('top');let chip=document.getElementById('tmchip');
  if(!st){if(chip)chip.remove()}
  else if(top){if(!chip){chip=document.createElement('button');chip.id='tmchip';chip.className='tchip';chip.title='Bežiaci časovač – klikni pre otvorenie';chip.onclick=()=>{const b=document.querySelector('#tabs [data-t=timer]');if(b)b.click()};top.insertBefore(chip,document.getElementById('tsrch'))}chip.innerHTML='<i></i><span></span>';chip.dataset.st=st}
  const tick=()=>{const c=document.getElementById('tmchip');if(c){const sp=c.querySelector('span');if(sp)sp.textContent=hms(Date.now()-(+c.dataset.st))}const e=document.getElementById('tm-el');if(e&&e.dataset.st)e.textContent=hms(Date.now()-(+e.dataset.st))};
  if(st){tick();window.__tmTick=setInterval(tick,1000)}},
 sec:{
  projects:{tab:'Projekty',one:'projekt',sort:d=>(d.status==='Hotový'?'z':'a')+(d.deadline||'9'),
   board:{field:'status',cols:['Nový','Rozpracovaný','Čaká','Hotový'],onMove:(o,c)=>{if(c==='Hotový')o.progress=100}},
   fields:[T('Projekt / zákazka','name','text',{req:1}),T('Klient','client','ref',{c:'contacts',n:'name'}),T('Stav','status','sel',{o:['Nový','Rozpracovaný','Čaká','Hotový']}),PRG,T('Termín','deadline','date'),T('Hodnota zákazky (€)','value','num'),T('Sadzba projektu (€/h), nepovinné','rate','num'),T('Poznámky','note','long')],
   row:(d,H)=>({t:d.name,s:[d.client&&H.name('contacts',d.client),d.deadline&&'termín '+H.fdate(d.deadline),d.value&&H.eur(d.value),(function(){const l=H.list('time').filter(x=>x.project===d.id),h=H.r2(l.reduce((a,x)=>a+H.num(x.hours),0)),v=l.reduce((a,x)=>a+val(H,x),0);return h?h+' h odpracovaných'+(v?' ('+H.eur(v)+(H.num(d.value)?' z '+H.eur(d.value):'')+')':''):''})()].filter(Boolean).join(' · '),b:d.status,bc:d.status==='Hotový'?'g':d.status==='Čaká'?'o':'b',p:d.progress||0})},
  tasks:tasksSec([T('Projekt','project','ref',{c:'projects',n:'name'})],projSel),
  goals:goalsSec,
  time:{tab:'Záznamy času',one:'záznam času',sort:d=>d.date||'0',rev:1,hint:'Hodiny zapíšeš hore za pár sekúnd, alebo spusti stopky.',
   filters:[monthF,refF('project','Všetky projekty','projects')],sum:(l,H)=>'<b>'+sumH(l,H)+' h</b>'+(H.num(H.cfg().rate)?' · '+H.eur(sumH(l,H)*H.num(H.cfg().rate)):''),
   fields:[T('Dátum','date','date',{def:H.today,req:1}),T('Hodiny','hours','num',{req:1}),T('Projekt','project','ref',{c:'projects',n:'name'}),T('Fakturovateľné','billable','bool',{def:()=>true}),T('Čo som robil','note','long')],
   row:(d,H)=>({t:H.fdate(d.date)+' · '+H.num(d.hours)+' h'+(d.project?' · '+H.name('projects',d.project):''),s:(d.note||'').slice(0,120)}),
   top:H=>{const t=H.today(),wk=H.mondayOf(t),all=H.list('time'),w=all.filter(x=>x.date>=wk&&x.date<=H.addDays(wk,6)).reduce((a,x)=>a+H.num(x.hours),0),m=all.filter(x=>(x.date||'').slice(0,7)===t.slice(0,7)),mh=m.reduce((a,x)=>a+H.num(x.hours),0),rate=H.num(H.cfg().rate),by={};m.forEach(x=>{const k=x.project?H.name('projects',x.project):'Bez projektu';by[k]=(by[k]||0)+H.num(x.hours)});
    const tm=tmeta().at,el=tm?Math.floor((Date.now()-tm)/60000):0;
    return '<div class="toolbar" style="margin-bottom:10px">'+(tm?'<button class="btn" data-do="timer">⏹ Zastaviť stopky ('+Math.floor(el/60)+' h '+el%60+' min)</button>':'<button class="btn" data-do="timer">⏱ Spustiť stopky</button>')+'</div><div class="qbar">'+timeQuick(H)+'</div><div class="grid" style="margin-bottom:14px">'+H.card('Tento týždeň','<div class="big">'+H.r2(w)+' h</div>')+H.card('Tento mesiac','<div class="big">'+H.r2(mh)+' h</div>'+(rate?'<div class="small">hodnota '+H.eur(mh*rate)+'</div>':''))+H.card('Podľa projektu (mesiac)',Object.keys(by).length?H.bars(Object.keys(by).map(k=>[k,H.r2(by[k])]).sort((a,b)=>b[1]-a[1]),v=>v+' h'):'<div class="small">Zatiaľ nič.</div>')+'</div>'}},
  contacts:{tab:'Kontakty a klienti',one:'kontakt',sort:d=>d.name,
   fields:[T('Meno','name','text',{req:1}),T('Firma','company','text'),T('Funkcia','role','text'),T('Telefón','phone','text'),T('E-mail','email','email'),T('Poznámky a história komunikácie','note','long')],
   row:d=>({t:d.name+(d.company?' · '+d.company:''),s:[d.role,d.phone,d.email].filter(Boolean).join(' · ')})},
  meetings:{tab:'Schôdzky a porady',one:'schôdzku',sort:d=>(d.date||'0')+(d.time||''),rev:1,
   fields:[T('Názov','title','text',{req:1}),T('Dátum','date','date',{def:H.today,req:1}),T('Čas','time','time'),T('S kým','with','text'),T('Zápis zo schôdzky','note','long'),T('Prílohy','files','files')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date)+(d.time?' '+d.time:''),d.with,(d.note||'').slice(0,80)].filter(Boolean).join(' · '),files:d.files,act:H.list('tasks').some(t=>t.title===taskName(d))?'✓ v úlohách':'→ úloha'}),
   onAct:(d,H,D)=>{if(!H.list('tasks').some(t=>t.title===taskName(d)))D.put('tasks',{title:taskName(d),progress:0,due:'',note:(d.note||'').slice(0,500)})}},
  expenses:{tab:'Pracovné výdavky',one:'výdavok',sort:d=>d.date||'0',rev:1,filters:[monthF,selF('category','Všetky kategórie'),refF('project','Všetky projekty','projects')],sum:(l,H)=>'<b>'+H.eur(l.reduce((a,x)=>a+H.num(x.amount),0))+'</b>',
   fields:[T('Za čo','title','text',{req:1}),T('Suma (€)','amount','num',{req:1}),T('Dátum','date','date',{def:H.today}),T('Projekt','project','ref',{c:'projects',n:'name'}),T('Kategória','category','sel',{o:['Materiál','Cestovné','Služby','Nástroje','Iné']}),T('Doklad','files','files'),T('Poznámka','note','long')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date),d.category,d.project&&H.name('projects',d.project)].filter(Boolean).join(' · '),amt:H.eur(d.amount),files:d.files}),
   top:H=>{const m=H.list('expenses').filter(e=>(e.date||'').slice(0,7)===ym(H)),s=m.reduce((a,e)=>a+H.num(e.amount),0),cat={};m.forEach(e=>{cat[e.category||'Iné']=(cat[e.category||'Iné']||0)+H.num(e.amount)});
    return '<div class="grid" style="margin-bottom:14px">'+H.card('Tento mesiac','<div class="big">'+H.eur(s)+'</div>')+H.card('Podľa kategórie',Object.keys(cat).length?H.bars(Object.keys(cat).map(k=>[k,cat[k]]),H.eur):'<div class="small">Zatiaľ nič.</div>')+'</div>'}},
  docs:{tab:'Dokumenty',one:'dokument',sort:d=>d.date||'0',rev:1,filters:[refF('project','Všetky projekty','projects')],
   fields:[T('Názov','title','text',{req:1}),T('Projekt','project','ref',{c:'projects',n:'name'}),T('Dátum','date','date',{def:H.today}),T('Súbory','files','files'),T('Poznámka','note','long')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date),d.project&&H.name('projects',d.project)].filter(Boolean).join(' · '),files:d.files})}
 },
 home:H=>{
  const pr=H.list('projects'),act=pr.filter(p=>p.status!=='Hotový'),t=H.today(),wk=H.mondayOf(t),all=H.list('time'),w=all.filter(x=>x.date>=wk&&x.date<=H.addDays(wk,6)).reduce((a,x)=>a+H.num(x.hours),0),mh=all.filter(x=>(x.date||'').slice(0,7)===t.slice(0,7)).reduce((a,x)=>a+H.num(x.hours),0);
  const tasks=H.list('tasks'),over=tasks.filter(x=>x.due&&x.due<t&&(x.progress||0)<100).length,p=act.length?avg(act):(pr.length?100:0);
  const dl=act.filter(x=>x.deadline).map(x=>({t:x.name,d:x.deadline})).concat(tasks.filter(x=>x.due&&(x.progress||0)<100).map(x=>({t:x.title,d:x.due}))).sort((a,b)=>a.d<b.d?-1:1).slice(0,5);
  const weeks=[];for(let i=7;i>=0;i--){const s=H.addDays(wk,-7*i),e=H.addDays(s,6);weeks.push({l:s.slice(8)+'.'+s.slice(5,7),a:all.filter(x=>x.date>=s&&x.date<=e).reduce((a,x)=>a+H.num(x.hours),0),b:0})}
  const cnt=s=>pr.filter(x=>x.status===s).length;
  /* porovnanie období */
  const exp=H.list('expenses'),meet=H.list('meetings'),rate=H.num(H.cfg().rate),m0=t.slice(0,7),m1=addM(m0,-1);
  const ranges=[x=>x>=wk&&x<=H.addDays(wk,6),x=>x>=H.addDays(wk,-7)&&x<wk,x=>x.slice(0,7)===m0,x=>x.slice(0,7)===m1];
  const hrs=ranges.map(f=>sumH(all.filter(x=>f(x.date||'')),H));
  const stats=H.table(['','Týždeň','Minulý','Mesiac','Minulý'],[['Hodiny'].concat(hrs)].concat(rate?[['Hodnota'].concat(hrs.map(v=>H.eur(v*rate)))]:[],[['Výdavky'].concat(ranges.map(f=>H.eur(exp.filter(x=>f(x.date||'')).reduce((a,x)=>a+H.num(x.amount),0)))),['Schôdzky'].concat(ranges.map(f=>meet.filter(x=>f(x.date||'')).length))]));
  return{p,h:H.hero(H.dnow(),H.greet(),V.u.pl(act.length,'aktívny projekt','aktívne projekty','aktívnych projektov')+' · tento týždeň '+H.r2(w)+' h'+(over?' · '+V.u.pl(over,'úloha','úlohy','úloh')+' po termíne':'')+'.')
   +H.kpis([['Tento týždeň',hm(w)+' h','cieľ '+(H.num(H.cfg().weekTarget)||40)+' h · '+Math.round(w/(H.num(H.cfg().weekTarget)||40)*100)+' %'],['Tento mesiac',hm(mh)+' h',H.r2(hrs[3])?'minulý '+hm(hrs[3])+' h':'minulý mesiac bez záznamov'],['Hodnota mesiaca',all.some(x=>(x.date||'').slice(0,7)===m0)?H.eur(all.filter(x=>(x.date||'').slice(0,7)===m0).reduce((a,x)=>a+val(H,x),0)):'–','fakturovateľné hodiny'],['Aktívne projekty',act.length,pr.length+' spolu'],['Po termíne',over,over?'úloh':'všetko stíhaš',over?'down':'up']])
   +'<div class="qbar">'+timeQuick(H)+'</div><div class="qbar">'+taskQuick(H,projSel(H))+'</div>'
   +'<div class="grid">'
   +H.card('Pokrok aktívnych projektov',ring(p,act.length?act.length+' aktívnych':'bez projektov'))
   +H.card('Odpracované hodiny','<div class="big">'+H.r2(w)+' h</div><div class="small">tento týždeň · mesiac '+H.r2(mh)+' h</div>')
   +'<div class="card wide"><h3>Týždne a mesiace</h3>'+stats+'</div>'
   +H.card('Projekty podľa stavu','<div class="small">Nový: <b>'+cnt('Nový')+'</b> · Rozpracovaný: <b>'+cnt('Rozpracovaný')+'</b> · Čaká: <b>'+cnt('Čaká')+'</b> · Hotový: <b>'+cnt('Hotový')+'</b></div><div style="margin-top:10px"><button class="btn sm ghost" data-go="projects">Otvoriť tabuľu</button></div>')
   +H.card('Najbližšie termíny',dl.length?dl.map(x=>'<div class="row" style="margin-bottom:6px"><div class="small" style="flex:1;color:var(--ink)">'+H.esc(x.t)+'</div><span class="badge '+(x.d<t?'r':'')+'">'+H.fdate(x.d)+'</span></div>').join(''):'<div class="small">Žiadne termíny.</div>')
   +H.card('Hodiny po týždňoch',H.cols(weeks,{la:'hodiny',fmt:v=>H.r2(v)+' h',h:140}))
   +H.card('Prehľad','<div class="small">Úlohy po termíne: <b class="'+(over?'r':'g')+'">'+over+'</b></div><div class="small">Kontakty: '+H.list('contacts').length+'</div><div class="small">Schôdzky vpredu: '+H.list('meetings').filter(m=>m.date>=t).length+'</div>')
   +'</div>'}},
 doAction:(a,ds,H,D,ctx)=>{
  const $i=id=>document.getElementById(id);
  if(a==='timer'){if(tmeta().at)TMS.timer.stop();else TMS.timer.start();ctx.render()}
  else if(a==='tstart'){TMS.timer.start(($i('tm-note')||{}).value,($i('tm-proj')||{}).value);ctx.render()}
  else if(a==='tstop'){TMS.timer.stop();ctx.render()}
  else if(a==='tdrop'){if(confirm('Zahodiť bežiaci časovač bez uloženia?')){TMS.timer.drop();ctx.render()}}
  else if(a==='tcont'){const x=D.get('time',ds.id);if(!x)return;TMS.timer.start(x.note,x.project);ctx.render()}
  else if(a==='wcell'){const es=H.list('time').filter(x=>(x.project||'')===ds.p&&x.date===ds.d);if(es.length>1){TMSShell.toast('V bunke je viac záznamov, uprav ich v Záznamoch času.',{err:1});return}
   TMSShell.ask({title:'Hodiny: '+pName(H,ds.p),sub:H.fdate(ds.d),label:'Hodiny (napr. 1,5; 0 = zmazať)',type:'text',value:es[0]?String(H.num(es[0].hours)).replace('.',','):'',ok:'Uložiť'},v=>{const x=H.num(v);if(!(x>=0))return;
    if(es[0]){if(x===0)D.del('time',es[0].id);else D.put('time',Object.assign({},es[0],{hours:x}))}else if(x>0)D.put('time',{date:ds.d,hours:x,project:ds.p,note:''});TMSShell.toast('Výkaz uložený')})}
  else if(a==='rpdf')exportPdf(H);
  else if(a==='wk'){LS.setItem('elsys.wkoff',ds.d==='0'?'0':String((+LS.getItem('elsys.wkoff')||0)+(+ds.d)));ctx.render()}
  else if(a==='rrange'){LS.setItem('elsys.rrange',ds.v);ctx.render()}
  else if(a==='rgroup'){LS.setItem('elsys.rgroup',ds.v);ctx.render()}
  else if(a==='rexport')exportCsv(H)
  else if(a==='rinvoice')exportInvoice(H)},
 cal:{prefix:'ElsysPro – ',build:(add,H)=>{
  H.list('projects').forEach(p=>{if(p.deadline&&p.status!=='Hotový')add('p:'+p.id,'termín projektu: '+p.name,p.deadline)});
  H.list('tasks').forEach(t=>{if(t.due&&(t.progress||0)<100)add('t:'+t.id,'úloha: '+t.title,t.due)});
  H.list('goals').forEach(g=>{if(g.date&&(g.progress||0)<100)add('g:'+g.id,'cieľ: '+g.title,g.date)});
  H.list('meetings').forEach(m=>{if(m.date&&m.date>=H.today())add('m:'+m.id,'schôdzka: '+m.title,m.date,m.time?{time:m.time,remind_min:30}:{})});}},
 quick:{task:quickTask,
  time:(v,H,D)=>{const h=H.num(v.hours);if(!(h>0))return false;LS.setItem('elsys.lastProject',v.project||'');D.put('time',{date:v.date||H.today(),hours:h,project:v.project||'',note:String(v.note||'').trim()})}}
}},
/* ================= 6 · ROZPOČET ================= */
6:H=>{
 const F=V.fin,CATS=F.CATS,S=F.S,recFor=F.recFor,recDate=F.recDate,month=F.month,klima=k=>F.klima(k+'-01',k+'-31');
 const NEEDS=['Bývanie','Jedlo','Doprava','Zdravie','Poistenie','Úvery'],WANTS=['Zábava','Cestovanie','Predplatné','Iné'];
 let vm=null;const VM=()=>vm||(vm=ym(H));
 const last=n=>{const r=[];for(let i=n-1;i>=0;i--)r.push(month(addM(ym(H),-i)));return r};
 const envSpent=(c,m)=>m.cat[c]||0;
 const mfmt=H.eur;
 const txQuick=()=>{const last=LS.getItem('rozpocet.lastCat')||'Jedlo';return H.quick('tx','<input type="text" inputmode="decimal" name="amount" class="n" placeholder="Suma €" aria-label="Suma"><input type="text" name="title" class="grow" placeholder="Za čo / od koho" aria-label="Za čo"><select name="category" aria-label="Kategória">'+CATS.map(c=>'<option '+(c===last?'selected':'')+'>'+c+'</option>').join('')+'</select><select name="type" aria-label="Typ"><option>Výdavok</option><option>Príjem</option></select><input type="date" name="date" value="'+H.today()+'" aria-label="Dátum">','Pridať')};
 /* upozornenie na obálky v tomto mesiaci */
 const envWarn=()=>{const m=month(ym(H)),st=H.list('envelopes').map(e=>({c:e.category,l:H.num(e.limit),s:envSpent(e.category,m)})).filter(e=>e.l>0),over=st.filter(e=>e.s>e.l),near=st.filter(e=>e.s<=e.l&&e.s>=e.l*.8);
  return (over.length?'<div class="tip r qbar"><b>⚠ Prekročené obálky:</b> '+over.map(e=>H.esc(e.c)+' o '+mfmt(e.s-e.l)).join(', ')+'</div>':'')+(near.length?'<div class="tip w qbar"><b>Obálky tesne pred limitom:</b> '+near.map(e=>H.esc(e.c)+' (zostáva '+mfmt(e.l-e.s)+')').join(', ')+'</div>':'')};
 /* aktívne (neukončené) pravidelné platby */
 const activeRec=()=>H.list('recurring').filter(r=>r.type!=='Príjem'&&(!r.end||r.end.slice(0,7)>=ym(H)));
 const COLORS=['#a3e635','#38bdf8','#fbbf24','#fb7185','#c084fc','#34d399','#f97316','#22d3ee','#f472b6','#94a3b8','#818cf8'];
 const donut=cat=>{const rows=Object.keys(cat).map(k=>[k,cat[k]]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),sum=rows.reduce((a,x)=>a+x[1],0);if(!sum)return '<div class="small">V tomto mesiaci zatiaľ žiadne výdavky.</div>';
  let at=0;const stops=rows.map((x,i)=>{const from=at;at+=x[1]/sum*100;return COLORS[i%COLORS.length]+' '+from.toFixed(2)+'% '+at.toFixed(2)+'%'}).join(',');
  return '<div class="row" style="flex-wrap:wrap;gap:18px"><div role="img" aria-label="Podiel kategórií na výdavkoch" style="width:150px;height:150px;border-radius:50%;flex:none;background:conic-gradient('+stops+');mask:radial-gradient(circle,transparent 46px,#000 47px);-webkit-mask:radial-gradient(circle,transparent 46px,#000 47px)"></div><div style="flex:1;min-width:160px">'+rows.map((x,i)=>'<div class="row small" style="gap:8px;margin-bottom:4px"><i style="width:10px;height:10px;border-radius:3px;background:'+COLORS[i%COLORS.length]+'"></i><span style="flex:1;color:var(--ink)">'+H.esc(x[0])+'</span><span>'+mfmt(x[1])+' · '+Math.round(x[1]/sum*100)+' %</span></div>').join('')+'</div></div>'};
 const diff=(a,b)=>{const d=a-b;return Math.abs(d)<.005?'–':'<b class="'+(d>0?'r':'g')+'">'+(d>0?'+':'−')+mfmt(Math.abs(d))+'</b>'};
 const mnav=()=>'<div class="toolbar" style="margin-bottom:10px"><button class="btn ghost sm" data-do="mprev">‹</button><b style="min-width:150px;text-align:center;text-transform:capitalize">'+monthLabel(VM())+'</b><button class="btn ghost sm" data-do="mnext">›</button><button class="btn ghost sm" data-do="mnow">Dnes</button></div>';
 const advisor=()=>{
  const s=S(),cur=month(ym(H)),h3=[1,2,3].map(i=>month(addM(ym(H),-i))),kl3=h3.reduce((a,m)=>a+m.klima,0)/3,sal=H.num(s.salary),exInc=sal+Math.max(0,kl3)+cur.txi*0+cur.recInc;
  const avgCat={};h3.forEach(m=>Object.keys(m.cat).forEach(c=>avgCat[c]=(avgCat[c]||0)+m.cat[c]/3));
  const fixed=cur.fixed,var3=Object.keys(avgCat).reduce((a,c)=>a+avgCat[c],0)-h3.reduce((a,m)=>a+m.fixed,0)/3;
  const tips=[],need=Object.keys(cur.cat).filter(c=>NEEDS.indexOf(c)>=0).reduce((a,c)=>a+cur.cat[c],0),want=Object.keys(cur.cat).filter(c=>NEEDS.indexOf(c)<0&&c!=='Stavba').reduce((a,c)=>a+cur.cat[c],0),inc=cur.income||exInc||1,sv=cur.bal;
  if(cur.income<=0)tips.push({c:'w',t:'Chýba príjem',x:'Tento mesiac nemáš zadaný žiadny príjem. Nastav mzdu v ⚙ Nastaveniach alebo pridaj príjem v Transakciách, potom sa dajú vyrátať odporúčania.'});else   tips.push({c:'',t:'Pravidlo 50/30/20',x:'Potreby '+Math.round(need/inc*100)+' % (cieľ 50 %), priania '+Math.round(want/inc*100)+' % (cieľ 30 %), úspora '+Math.round(sv/inc*100)+' % (cieľ 20 %). '+(sv/inc<.2?'Do cieľa 20 % ti chýba asi '+mfmt(Math.max(0,inc*.2-sv))+' mesačne.':'Úsporu máš nad cieľom, dobre.')});
  Object.keys(cur.cat).forEach(c=>{const e=H.list('envelopes').find(x=>x.category===c),lim=e?H.num(e.limit):0,a=avgCat[c]||0;
    if(lim&&cur.cat[c]>lim)tips.push({c:'r',t:c+': prekročená obálka',x:'Minuté '+mfmt(cur.cat[c])+' z limitu '+mfmt(lim)+'. Zníž o '+mfmt(cur.cat[c]-lim)+' alebo uprav obálku.'});
    else if(a>30&&cur.cat[c]>a*1.25&&c!=='Stavba')tips.push({c:'w',t:c+': výrazne nad priemerom',x:'Tento mesiac '+mfmt(cur.cat[c])+' vs. priemer 3 mesiacov '+mfmt(a)+'. Skús ušetriť okolo '+mfmt(cur.cat[c]-a)+'.'})});
  const subs=activeRec().filter(r=>r.category==='Predplatné');if(subs.length){const sum=subs.reduce((a,r)=>a+H.num(r.amount)/(r.freq==='Ročne'?12:1),0),n=subs.length;tips.push({c:'',t:'Predplatné',x:'Mesačne platíš '+mfmt(sum)+' za '+n+' '+(n===1?'službu':n<5?'služby':'služieb')+' ('+mfmt(sum*12)+' ročne). Zruš to, čo nepoužívaš.'})}
  H.list('savings').forEach(g=>{const left=Math.max(0,H.num(g.target)-H.num(g.saved));if(!left)return;let need2='';if(g.deadline){const mo=Math.max(1,Math.round(H.diffDays(g.deadline,H.today())/30.4));need2=' Do '+H.fdate(g.deadline)+' treba odkladať '+mfmt(left/mo)+' mesačne.'}tips.push({c:need2&&sv<left/Math.max(1,Math.round(H.diffDays(g.deadline,H.today())/30.4))?'w':'',t:'Cieľ: '+g.name,x:'Zostáva nasporiť '+mfmt(left)+'.'+need2})});
  const kShare=exInc?Math.max(0,kl3)/exInc:0,monthlyCost=Math.max(1,var3+fixed);
  if(s.klimaOn)tips.push({c:kShare>.4?'w':'',t:'Kolísavý príjem z Klima Office',x:'Klima tvorí asi '+Math.round(kShare*100)+' % tvojho príjmu. Odporúčaná rezerva (3 mesiace nákladov) je '+mfmt(monthlyCost*3)+'.'});
  const soon=[];recFor(ym(H)).forEach(r=>{const d=recDate(r,ym(H));if(d>=H.today()&&H.diffDays(d,H.today())<=14&&r.type!=='Príjem')soon.push(r)});
  if(soon.length)tips.push({c:'',t:'Najbližších 14 dní',x:'Splatné: '+soon.map(r=>r.name+' '+mfmt(r.amount)).join(', ')+'. Spolu '+mfmt(soon.reduce((a,r)=>a+H.num(r.amount),0))+'.'});
  if(cur.stv>0&&cur.income)tips.push({c:cur.stv/cur.income>.4?'w':'',t:'Stavba',x:'Tvoj podiel na výdavkoch stavby je tento mesiac '+mfmt(cur.stv)+' ('+Math.round(cur.stv/cur.income*100)+' % príjmu).'});
  /* návrh rozpočtu na mesiac */
  const income=exInc||inc,save=Math.max(income*.2,0),free=Math.max(0,income-fixed-save),wts={};let wsum=0;Object.keys(avgCat).forEach(c=>{if(c==='Stavba')return;const v=Math.max(0,avgCat[c]-(h3.reduce((a,m)=>a+m.rec.filter(r=>r.category===c&&r.type!=='Príjem').reduce((x,r)=>x+H.num(r.amount),0),0)/3));if(v>0){wts[c]=v;wsum+=v}});
  const plan=Object.keys(wts).map(c=>[c,wsum?free*wts[c]/wsum:0]).sort((a,b)=>b[1]-a[1]);
  return{tips,plan,income,save,fixed,free};
 };
 return{counts:H=>{const m=month(ym(H));return{envelopes:H.list('envelopes').filter(e=>H.num(e.limit)&&envSpent(e.category,m)>H.num(e.limit)).length}},onboard:[['Nastav mzdu a deň výplaty (Nastavenia)','tx'],['Zapíš prvú transakciu','tx'],['Vytvor obálku na jedlo alebo dopravu','envelopes']],n:6,ns:'rozpocet',name:'Rozpočet',sql:'rozpocet-supabase.sql',a:'#a3e635',b:'#65a30d',
 ico:'<path d="M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',
 tagged:['tx'],defaults:{salary:0,payDay:10,klimaOn:1,klimaShare:100,stavbaOn:1,salaryFrom:'2026-01'},
 settings:[{k:'salary',l:'Mzda z ElsysPro (TPP), čistá mesačne (€)',t:'num'},{k:'salaryFrom',l:'Mzda sa počíta od mesiaca (RRRR-MM)',t:'text'},{k:'payDay',l:'Deň výplaty',t:'num'},{k:'klimaOn',l:'Zisk z Klima Office automaticky (1 = áno, 0 = nie)',t:'num'},{k:'klimaShare',l:'Koľko % zisku z Klima Office berieš ako príjem',t:'num'},{k:'stavbaOn',l:'Započítať výdavky zo Stavby (1 = áno)',t:'num'}],
 nav:[{g:'',items:['home']},{g:'Peniaze',items:['tx','income','recurring']},{g:'Plánovanie',items:['compare','envelopes','savings','advisor']}],
 icons:{home:'home',tx:'cash',income:'wallet',recurring:'repeat',compare:'chart',envelopes:'box',savings:'piggy',advisor:'spark'},
 views:{
  compare:{tab:'Porovnanie',render:H=>{const k=VM(),m=month(k),p=month(addM(k,-1)),h3=[1,2,3].map(i=>month(addM(k,-i))),av=c=>h3.reduce((a,x)=>a+(x.cat[c]||0),0)/3,six=[5,4,3,2,1,0].map(i=>month(addM(k,-i)));
   const cats=Array.from(new Set(six.concat(h3).reduce((a,x)=>a.concat(Object.keys(x.cat)),[]))).sort((a,b)=>(m.cat[b]||0)-(m.cat[a]||0));
   return mnav()+'<div class="grid">'+H.card('Výdavky podľa kategórií',donut(m.cat))
    +H.card('Oproti minulému mesiacu','<div class="big">'+mfmt(m.exp)+'</div><div class="small">'+monthLabel(p.k)+': '+mfmt(p.exp)+' · rozdiel '+diff(m.exp,p.exp)+'</div><div class="small">príjem '+mfmt(m.income)+' · rozdiel '+mfmt(m.income-p.income)+'</div>')+'</div>'
    +(cats.length?'<div class="card" style="margin-top:14px"><h3>Kategórie</h3>'+H.table(['Kategória','Tento mesiac','Minulý','Rozdiel','Priemer 3 mes.'],cats.map(c=>[H.esc(c),mfmt(m.cat[c]||0),mfmt(p.cat[c]||0),diff(m.cat[c]||0,p.cat[c]||0),mfmt(av(c))]))+'</div>'
     +'<div class="card" style="margin-top:14px"><h3>Posledných 6 mesiacov</h3>'+H.table(['Kategória'].concat(six.map(x=>x.k.slice(5)+'/'+x.k.slice(2,4))),cats.map(c=>[H.esc(c)].concat(six.map(x=>x.cat[c]?Math.round(x.cat[c]).toLocaleString('sk-SK'):'–'))).concat([['<b>Spolu</b>'].concat(six.map(x=>'<b>'+Math.round(x.exp).toLocaleString('sk-SK')+'</b>'))]))+'<div class="note">Sumy v eurách, zaokrúhlené.</div></div>':'')}},
  income:{tab:'Príjmy',render:H=>{const m=month(VM()),s=S(),kr=m.klimaRaw;
   return mnav()+'<div class="grid">'
   +H.card('Mzda z ElsysPro (TPP)','<div class="big">'+mfmt(m.salary)+'</div><div class="small">'+(m.salaryAuto?'automaticky z nastavení (⚙) · výplata '+s.payDay+'. v mesiaci':'upravené ručne')+'</div><div class="mrow"><button class="btn sm ghost" data-do="ovr" data-src="mzda">Zmeniť sumu</button>'+(m.salaryAuto?'':'<button class="btn sm ghost" data-do="ovrx" data-src="mzda">Vrátiť automat</button>')+'</div>')
   +H.card('Zisk z Klima Office','<div class="big">'+mfmt(m.klima)+'</div><div class="small">'+(m.klimaAuto?'automaticky: zisk z '+V.u.pl(kr.n,'montáže','montáží','montáží')+' '+mfmt(kr.profit)+' − výdavky '+mfmt(kr.exp)+(H.num(s.klimaShare)!==100?' · berieš '+s.klimaShare+' %':''):'upravené ručne (automat by dal '+mfmt(kr.net*(H.num(s.klimaShare)/100))+')')+'</div>'+(s.klimaOn?'':'<div class="note">Automatický zisk je vypnutý v ⚙.</div>')+'<div class="mrow"><button class="btn sm ghost" data-do="ovr" data-src="klima">Zmeniť sumu</button>'+(m.klimaAuto?'':'<button class="btn sm ghost" data-do="ovrx" data-src="klima">Vrátiť automat</button>')+'</div>')
   +H.card('Ďalšie príjmy','<div class="big">'+mfmt(m.txi+m.recInc)+'</div><div class="small">z transakcií a pravidelných príjmov</div><div class="mrow"><button class="btn sm ghost" data-go="tx">Pridať príjem</button></div>')
   +H.card('Spolu príjem','<div class="big">'+mfmt(m.income)+'</div><div class="small">výdavky '+mfmt(m.exp)+' · bilancia <b class="'+(m.bal<0?'r':'g')+'">'+mfmt(m.bal)+'</b></div>')
   +'</div>'}},
  advisor:{tab:'Optimalizácia',render:H=>{const a=advisor();
   return H.hero('Odporúčania na mesiac '+monthLabel(ym(H)),'Ako najlepšie naložiť s rozpočtom','Počíta sa z tvojich údajov: mzda, zisk z Klima Office (priemer 3 mesiacov), pravidelné platby, obálky a ciele.')
   +'<div class="grid"><div class="card"><h3>Návrh rozpočtu na mesiac</h3><div class="small">Očakávaný príjem <b>'+mfmt(a.income)+'</b> · pevné platby <b>'+mfmt(a.fixed)+'</b> · odporúčaná úspora (20 %) <b>'+mfmt(a.save)+'</b> · na bežné výdavky <b>'+mfmt(a.free)+'</b></div>'+(a.plan.length?'<div style="margin-top:10px">'+H.bars(a.plan.map(x=>[x[0],Math.round(x[1])]),mfmt)+'</div><div class="mrow"><button class="btn sm" data-do="applyenv">Použiť ako obálky</button></div>':'<div class="note">Návrh sa vytvorí, keď budeš mať aspoň pár výdavkov z minulých mesiacov.</div>')+'</div>'
   +'<div class="card"><h3>Čo môžeš zlepšiť</h3>'+a.tips.map(t=>'<div class="tip '+t.c+'"><b>'+H.esc(t.t)+'</b><br>'+H.esc(t.x)+'</div>').join('')+'</div></div>'}}
 },
 doAction:(a,ds,H,D,ctx)=>{
  if(a==='mprev'){vm=addM(VM(),-1);ctx.render()}else if(a==='mnext'){vm=addM(VM(),1);ctx.render()}else if(a==='mnow'){vm=ym(H);ctx.render()}
  else if(a==='ovr'){const m=month(VM()),cur=ds.src==='mzda'?m.salary:m.klima,v=prompt('Suma pre '+(ds.src==='mzda'?'mzdu':'zisk z Klima Office')+' v mesiaci '+monthLabel(VM())+' (€):',String(Math.round(cur*100)/100));if(v===null)return;const ex=H.list('ovr').find(x=>x.src===ds.src&&x.month===VM());D.put('ovr',{id:ex?ex.id:undefined,src:ds.src,month:VM(),amount:H.num(v)})}
  else if(a==='ovrx'){const ex=H.list('ovr').find(x=>x.src===ds.src&&x.month===VM());if(ex)D.del('ovr',ex.id)}
  else if(a==='csv'){const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"',rows=[['Dátum','Typ','Názov','Kategória','Suma']].concat(H.list('tx').sort((x,y)=>x.date<y.date?-1:1).map(t=>[t.date,t.type,t.title,t.category,H.num(t.amount)])),blob=new Blob(['\ufeff'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv'}),el=document.createElement('a');el.href=URL.createObjectURL(blob);el.download='rozpocet-transakcie.csv';el.click()}
  else if(a==='envmove'){const es=H.list('envelopes');if(es.length<2){TMSShell.toast('Na presun treba aspoň dve obálky.',{err:1});return}
   const opt=(sel)=>es.map(e=>'<option value="'+H.esc(e.id)+'" '+(e.id===sel?'selected':'')+'>'+H.esc(e.category)+' ('+H.eur(e.limit)+')</option>').join(''),m=document.getElementById('modal'),d=document.getElementById('dlg');
   d.innerHTML='<h3>Presun medzi obálkami</h3><div class="sub">Presunieš časť mesačného limitu z jednej obálky do druhej.</div><div class="f"><label for="mvf">Z obálky</label><select id="mvf">'+opt(es[0].id)+'</select></div><div class="f"><label for="mvt">Do obálky</label><select id="mvt">'+opt(es[1].id)+'</select></div><div class="f"><label for="mva">Suma (€)</label><input type="number" step="any" id="mva" inputmode="decimal"></div><div class="mrow"><button class="btn" id="mvok">Presunúť</button><button class="btn ghost" id="mx">Zrušiť</button></div>';
   m.classList.add('show');document.getElementById('mx').onclick=()=>m.classList.remove('show');
   document.getElementById('mvok').onclick=()=>{const f=D.get('envelopes',document.getElementById('mvf').value),t=D.get('envelopes',document.getElementById('mvt').value),v=H.num(document.getElementById('mva').value);
    if(!f||!t||f.id===t.id||!(v>0)){document.getElementById('mva').focus();return}if(v>H.num(f.limit)){TMSShell.toast('Obálka '+f.category+' má len '+H.eur(f.limit)+'.',{err:1});return}
    D.put('envelopes',Object.assign({},f,{limit:H.r2(H.num(f.limit)-v)}));D.put('envelopes',Object.assign({},t,{limit:H.r2(H.num(t.limit)+v)}));m.classList.remove('show');TMSShell.toast('Presunuté '+H.eur(v)+': '+f.category+' → '+t.category);ctx.render()}}
  else if(a==='csvimp'){const old=document.getElementById('csvin');if(old)old.remove();const inp=document.createElement('input');inp.type='file';inp.id='csvin';inp.accept='.csv,text/csv,text/plain';inp.style.display='none';document.body.appendChild(inp);
   inp.onchange=async()=>{const f=inp.files[0];inp.remove();if(!f)return;let txt=await f.text();txt=txt.replace(/^\ufeff/,'');const lines=txt.split(/\r?\n/).filter(x=>x.trim());if(lines.length<2){TMSShell.toast('Súbor je prázdny.',{err:1});return}
    const sep=(lines[0].match(/;/g)||[]).length>=(lines[0].match(/,/g)||[]).length?';':',',split=l=>{const o=[];let c='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(ch==='"'){if(q&&l[i+1]==='"'){c+='"';i++}else q=!q}else if(ch===sep&&!q){o.push(c);c=''}else c+=ch}o.push(c);return o.map(x=>x.trim())};
    const hd=split(lines[0]).map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')),ix=re=>hd.findIndex(x=>re.test(x)),id=ix(/datum|date|booking/),ia=ix(/suma|amount|objem|castka/),it=ix(/popis|sprava|description|nazov|partner|protistrana|detail|poznamka/),ic=ix(/kategor|category/);
    if(id<0||ia<0){TMSShell.toast('V hlavičke chýba stĺpec Dátum alebo Suma.',{err:1});return}
    const pd=s=>{s=String(s||'').trim();let m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);if(m)return m[1]+'-'+m[2]+'-'+m[3];m=/^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/.exec(s);if(m)return m[3]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);return m?m[3]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0'):''};
    const have=new Set(H.list('tx').map(x=>[x.date,x.title,Math.round(H.num(x.amount)*100)].join('|'))),rows=[];
    lines.slice(1).forEach(l=>{const c=split(l),date=pd(c[id]),raw=((s)=>{s=String(s||'').replace(/\s/g,'').replace(/[^\d,.\-+]/g,'');const lc=s.lastIndexOf(','),ld=s.lastIndexOf('.');if(lc>=0&&ld>=0)s=lc>ld?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(lc>=0)s=s.replace(',','.');return parseFloat(s)||0})(c[ia]),title=(it>=0?c[it]:'')||'Import';if(!date||!raw)return;
     const guess=s=>{s=s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');const R=[[/lidl|tesco|billa|kaufland|coop|jednota|potravin|fresh|terno|albert/,'Jedlo'],[/slovnaft|shell|omv|benzin|parkovan|mhd|dpb|zssk|uber|bolt|dialnic/,'Doprava'],[/netflix|spotify|youtube|orange|telekom|o2|yettel|disney|hbo|apple\.com|google/,'Predplatné'],[/lekaren|dr\.? ?max|benu|doktor|poliklinik|zubar/,'Zdravie'],[/najom|nájom|energie|zse|vse|ssd|voda|plyn|spp/,'Bývanie'],[/poistov|allianz|kooperativa|generali|uniqa/,'Poistenie'],[/uver|splatka|hypoteka/,'Úvery'],[/kino|restaur|bar |pizza|cafe|kaviaren|steam|playstation/,'Zábava']];const x=R.find(r=>r[0].test(s));return x?x[1]:'Iné'},cat=ic>=0&&CATS.indexOf(c[ic])>=0?c[ic]:guess(title),amount=Math.abs(raw),key=[date,title,Math.round(amount*100)].join('|');if(have.has(key))return;have.add(key);rows.push({title,amount,date,type:raw<0?'Výdavok':'Príjem',category:cat})});
    if(!rows.length){TMSShell.toast('Nenašiel som žiadne nové transakcie.',{err:1});return}
    if(!confirm('Importovať '+rows.length+' nových transakcií ('+H.eur(rows.filter(x=>x.type==='Výdavok').reduce((s,x)=>s+x.amount,0))+' výdavky, '+H.eur(rows.filter(x=>x.type==='Príjem').reduce((s,x)=>s+x.amount,0))+' príjmy)?'))return;
    window.__bulk=true;try{rows.forEach(r=>D.put('tx',r))}finally{window.__bulk=false}ctx.render();TMSShell.toast('Importovaných transakcií: '+rows.length)};inp.click()}
  else if(a==='applyenv'){advisor().plan.forEach(p=>{const ex=H.list('envelopes').find(e=>e.category===p[0]);D.put('envelopes',{id:ex?ex.id:undefined,category:p[0],limit:Math.round(p[1])})});}
 },
 quick:{tx:(v,H,D)=>{const a=H.num(v.amount),t=String(v.title||'').trim();if(!(a>0))return false;LS.setItem('rozpocet.lastCat',v.category);D.put('tx',{title:t||v.category,amount:a,date:v.date||H.today(),type:v.type,category:v.category,note:''})}},
 sec:{
  tx:{tab:'Transakcie',one:'transakciu',sort:d=>d.date||'0',rev:1,hint:'Výdavok zapíšeš hore: suma, za čo, Enter.',
   filters:[monthF,selF('type','Príjmy aj výdavky'),selF('category','Všetky kategórie')],
   sum:(l,H)=>{const s=t=>l.filter(x=>(x.type==='Príjem')===t).reduce((a,x)=>a+H.num(x.amount),0);return 'výdavky <b>'+H.eur(s(false))+'</b> · príjmy <b>'+H.eur(s(true))+'</b>'},
   fields:[T('Za čo / od koho','title','text',{req:1}),T('Suma (€)','amount','num',{req:1}),T('Dátum','date','date',{def:H.today}),T('Typ','type','sel',{o:['Výdavok','Príjem']}),T('Kategória','category','sel',{o:CATS}),T('Doklad (fotka, faktúra)','files','files'),T('Poznámka','note','long')],
   row:(d,H)=>({t:d.title,s:[H.fdate(d.date),d.category].filter(Boolean).join(' · '),files:d.files,amt:(d.type==='Príjem'?'+':'−')+H.eur(d.amount),b:d.type==='Príjem'?'Príjem':'',bc:'g'}),
   top:H=>{const m=month(ym(H));return '<div class="qbar">'+txQuick()+'</div>'+envWarn()+'<div class="toolbar" style="margin-bottom:10px"><button class="btn ghost sm" data-do="csv">Exportovať do CSV</button><button class="btn ghost sm" data-do="csvimp">Importovať z CSV (banka)</button></div>'+'<div class="grid" style="margin-bottom:14px">'+H.card('Tento mesiac','<div class="big">'+mfmt(m.bal)+'</div><div class="small">príjem '+mfmt(m.income)+' · výdavky '+mfmt(m.exp)+'</div>')+H.card('Výdavky podľa kategórie',Object.keys(m.cat).length?H.bars(Object.keys(m.cat).map(k=>[k,m.cat[k]]).sort((a,b)=>b[1]-a[1]),mfmt):'<div class="small">Zatiaľ nič.</div>')+'</div>'}},
  recurring:{tab:'Pravidelné platby',one:'pravidelnú platbu',sort:d=>d.name,
   fields:[T('Názov (nájom, poistka, úver…)','name','text',{req:1}),T('Suma (€)','amount','num',{req:1}),T('Typ','type','sel',{o:['Výdavok','Príjem']}),T('Kategória','category','sel',{o:CATS}),T('Frekvencia','freq','sel',{o:['Mesačne','Ročne']}),T('Deň v mesiaci','day','num',{def:()=>1}),T('Od (dátum prvej platby)','start','date',{def:H.today}),T('Do (nepovinné)','end','date')],
   row:(d,H)=>({t:d.name,s:[d.freq+' · '+d.day+'. v mesiaci',d.category].filter(Boolean).join(' · '),amt:(d.type==='Príjem'?'+':'−')+H.eur(d.amount),b:d.type==='Príjem'?'Príjem':'',bc:'g'}),
   top:H=>{const m=month(ym(H));return '<div class="grid" style="margin-bottom:14px">'+H.card('Pevné platby tento mesiac','<div class="big">'+mfmt(m.recSum)+'</div><div class="small">'+V.u.pl(m.rec.filter(r=>r.type!=='Príjem').length,'platba','platby','platieb')+'</div>')+'</div>'}},
  envelopes:{tab:'Obálky',one:'obálku',sort:d=>d.category,
   top:H=>{const m=month(ym(H)),es=H.list('envelopes'),al=es.reduce((s,e)=>s+H.num(e.limit),0),sp=es.reduce((s,e)=>s+envSpent(e.category,m),0);return '<div class="toolbar"><button class="btn ghost" data-do="envmove">⇄ Presunúť medzi obálkami</button></div>'+H.kpis([['Pridelené obálkam',mfmt(al),es.length+' obálok'],['Minuté z obálok',mfmt(sp),al?Math.round(sp/al*100)+' % z pridelených':'—',al&&sp>al?'down':''],['Nepridelený príjem',mfmt(m.income-al),'príjem mesiaca − obálky',m.income-al<0?'down':'up']])},
   fields:[T('Kategória','category','sel',{o:CATS,req:1}),T('Mesačný limit (€)','limit','num',{req:1}),T('Poznámka','note','long')],
   row:(d,H)=>{const m=month(ym(H)),sp=envSpent(d.category,m),lim=H.num(d.limit),p=lim?sp/lim*100:0;return{t:d.category,s:'minuté '+H.eur(sp)+' z '+H.eur(lim)+' · zostáva '+H.eur(lim-sp),p:Math.min(100,p),b:p>=100?'Prekročené':p>=80?'Pozor':'V poriadku',bc:p>=100?'r':p>=80?'o':'g'}}},
  savings:{tab:'Ciele sporenia',one:'cieľ sporenia',sort:d=>d.deadline||'9',
   fields:[T('Na čo (rezerva, dovolenka, stavba…)','name','text',{req:1}),T('Cieľová suma (€)','target','num',{req:1}),T('Už nasporené (€)','saved','num'),T('Termín','deadline','date'),T('Poznámka','note','long')],
   row:(d,H)=>{const t=H.num(d.target),sv=H.num(d.saved),p=t?sv/t*100:0,mo=d.deadline?Math.max(1,Math.round(H.diffDays(d.deadline,H.today())/30.4)):0;return{t:d.name,s:H.eur(sv)+' z '+H.eur(t)+(d.deadline?' · do '+H.fdate(d.deadline)+' (treba '+H.eur(Math.max(0,t-sv)/mo)+' mesačne)':''),p:Math.min(100,p),b:p>=100?'Splnené':'',bc:'g',act:p>=100?'':'+ Prispieť',actOn:1}},
   onAct:(d,H,D)=>TMSShell.ask({title:'Prispieť na cieľ: '+d.name,sub:'Už nasporené: '+H.eur(d.saved)+' z '+H.eur(d.target),label:'Suma (€)',type:'number',ok:'Pridať'},v=>{const x=H.num(v);if(!(x>0))return;D.put('savings',Object.assign({},d,{saved:H.r2(H.num(d.saved)+x)}));TMSShell.toast('Pridané '+H.eur(x)+' na cieľ '+d.name)})}
 },
 home:H=>{
  const cur=month(ym(H)),ms=last(12),rows=ms.map(m=>({l:m.k.slice(5),a:m.income,b:m.exp})),today=H.today(),dim=new Date(+today.slice(0,4),+today.slice(5,7),0).getDate(),dd=+today.slice(8);
  /* bilancia už obsahuje všetky pravidelné platby mesiaca, predpoveď preto odpočíta len zvyšok bežných výdavkov */
  const upc=recFor(ym(H)).filter(r=>r.type!=='Príjem'&&recDate(r,ym(H))>today).reduce((a,r)=>a+H.num(r.amount),0),avgVar=[1,2,3].map(i=>month(addM(ym(H),-i))).reduce((a,m)=>a+(m.exp-m.fixed-m.stv),0)/3,rest=Math.max(0,avgVar-(cur.exp-cur.fixed-cur.stv)),fcast=cur.bal-rest,envs=H.list('envelopes'),a=advisor();
  const goals=H.list('savings').sort((x,y)=>(x.deadline||'9')<(y.deadline||'9')?-1:1).slice(0,3);
  return{p:null,h:H.hero(H.dnow(),'Rozpočet · '+monthLabel(ym(H)),'Bilancia mesiaca '+mfmt(cur.bal)+' · príjem '+mfmt(cur.income)+' · výdavky '+mfmt(cur.exp))
   +(function(){const alloc=envs.reduce((s,e)=>s+H.num(e.limit),0),rate=cur.income>0?Math.round((cur.income-cur.exp)/cur.income*100):null,left=envs.reduce((s,e)=>s+Math.max(0,H.num(e.limit)-envSpent(e.category,cur)),0);
     return H.kpis([['Bilancia mesiaca',mfmt(cur.bal),'príjem − výdavky',cur.bal<0?'down':'up'],['Príjem',mfmt(cur.income),'mzda + Klima + ostatné'],['Výdavky',mfmt(cur.exp),Math.round(dd/dim*100)+' % mesiaca za nami','warn'],['Miera sporenia',rate==null?'–':rate+' %',rate==null?'zatiaľ bez príjmu':rate>=20?'výborne':rate>=10?'v poriadku':'málo',rate!=null&&rate<0?'down':''],['Zostáva v obálkach',envs.length?mfmt(left):'–',envs.length?'pridelené '+mfmt(alloc):'nastav obálky'],['Predpoveď konca mesiaca',mfmt(fcast),'podľa priemeru 3 mesiacov',fcast<0?'down':''] ])})()
   +'<div class="qbar">'+txQuick()+'</div>'+envWarn()
   +'<div class="grid">'
   +H.card('Trend bilancie (12 mesiacov)',H.line(ms.map(m=>Math.round(m.bal)),ms.map(m=>m.k.slice(5)),{h:150,fmt:v=>mfmt(v),unit:' €'}))
   +H.card('Bilancia mesiaca','<div class="big '+(cur.bal<0?'r':'g')+'">'+mfmt(cur.bal)+'</div><div class="small">príjem '+mfmt(cur.income)+' (mzda '+mfmt(cur.salary)+', Klima '+mfmt(cur.klima)+')</div><div class="small">výdavky '+mfmt(cur.exp)+' (z toho stavba '+mfmt(cur.stv)+')</div>')
   +H.card('Predpoveď na koniec mesiaca','<div class="big '+(fcast<0?'r':'')+'">'+mfmt(fcast)+'</div><div class="small">po odpočítaní očakávaných bežných výdavkov do konca mesiaca ('+mfmt(rest)+', podľa priemeru 3 mesiacov). Pravidelné platby sú už v bilancii, z toho ešte len príde '+mfmt(upc)+'. Mesiac je z '+Math.round(dd/dim*100)+' % za nami.</div>')
   +H.card('Porovnanie s minulým mesiacom',(function(){const p=month(addM(ym(H),-1));return '<div class="small">výdavky teraz <b>'+mfmt(cur.exp)+'</b> · '+monthLabel(p.k)+' <b>'+mfmt(p.exp)+'</b></div><div class="big">'+diff(cur.exp,p.exp)+'</div><div style="margin-top:8px"><button class="btn sm ghost" data-go="compare">Grafy a porovnanie</button></div>'})())
   +H.card('Príjmy vs. výdavky (12 mesiacov)',H.cols(rows,{la:'príjem',lb:'výdavky',fmt:mfmt}))
   +H.card('Obálky',envs.length?envs.map(e=>{const sp=envSpent(e.category,cur),lim=H.num(e.limit),p=lim?sp/lim*100:0;return '<div style="margin-bottom:9px"><div class="row"><span class="small" style="flex:1;color:var(--ink)">'+H.esc(e.category)+'</span><span class="small">'+mfmt(sp)+' / '+mfmt(lim)+'</span></div>'+H.pb(p,p>=100?'red':p>=80?'amb':'')+'</div>'}).join(''):'<div class="small">Obálky nastav v záložke Obálky alebo ich vytvor z Optimalizácie.</div>')
   +H.card('Najbližšie platby (30 dní)',(function(){const lim=H.addDays(today,30),k0=ym(H),out=[];[k0,addM(k0,1)].forEach(k=>recFor(k).forEach(r=>{if(r.type==='Príjem')return;const d=recDate(r,k);if(d>=today&&d<=lim)out.push({r,d})}));out.sort((x,y)=>x.d<y.d?-1:1);const tot=out.reduce((s,x)=>s+H.num(x.r.amount),0);return out.length?out.slice(0,5).map(x=>'<div class="row" style="margin-bottom:7px"><div class="small" style="flex:1;color:var(--ink)">'+H.esc(x.r.name)+'<br>'+H.fdate(x.d)+'</div><span class="badge '+(H.diffDays(x.d,today)<=3?'o':'')+'">'+(H.diffDays(x.d,today)===0?'Dnes':'o '+H.diffDays(x.d,today)+' d')+'</span><span class="amt">'+mfmt(x.r.amount)+'</span></div>').join('')+'<div class="small">Spolu '+mfmt(tot)+' · '+V.u.pl(out.length,'platba','platby','platieb')+'</div>':'<div class="small">Žiadne pravidelné platby v najbližších 30 dňoch.</div>'})())
   +H.card('Kam idú peniaze (tento mesiac)',Object.keys(cur.cat).length?H.bars(Object.keys(cur.cat).map(k=>[k,Math.round(cur.cat[k])]).sort((x,y)=>y[1]-x[1]),mfmt):'<div class="small">Zatiaľ žiadne výdavky.</div>')
   +H.card('Predpoveď bilancie (3 mesiace)',(function(){const h3=[1,2,3].map(i=>month(addM(ym(H),-i))),kl=Math.max(0,h3.reduce((x,m)=>x+m.klima,0)/3),vr=h3.reduce((x,m)=>x+(m.exp-m.fixed-m.stv),0)/3,sv=S(),rows=[1,2,3].map(i=>{const k=addM(ym(H),i),m=month(k);return{l:k.slice(5),a:Math.round(m.income-m.klima+(sv.klimaOn?kl:0)),b:Math.round(m.fixed+Math.max(0,vr))}});if(!rows.some(r=>r.a||r.b))return '<div class="small">Zatiaľ nie je z čoho počítať. Nastav mzdu v ⚙.</div>';return H.cols(rows,{la:'príjem',lb:'výdavky',fmt:mfmt})+'<div class="small" style="margin-top:6px">Mzda a pravidelné platby presne, Klima a ostatné výdavky podľa priemeru 3 mesiacov.</div>'})())
   +H.card('Ciele sporenia',goals.length?goals.map(g=>{const p=H.num(g.target)?H.num(g.saved)/H.num(g.target)*100:0;return '<div style="margin-bottom:9px"><div class="row"><span class="small" style="flex:1;color:var(--ink)">'+H.esc(g.name)+'</span><span class="small">'+Math.round(p)+' %</span></div>'+H.pb(p)+'</div>'}).join(''):'<div class="small">Zatiaľ žiadne ciele sporenia.</div>')
   +H.card('Rada na tento mesiac',a.tips.slice(0,3).map(t=>'<div class="tip '+t.c+'"><b>'+H.esc(t.t)+'</b><br>'+H.esc(t.x)+'</div>').join('')+'<div style="margin-top:10px"><button class="btn sm ghost" data-go="advisor">Všetky odporúčania</button></div>')
   +'</div>'}},
 cal:{prefix:'Rozpočet – ',build:(add,H)=>{
  const k0=ym(H),ks=[k0,addM(k0,1)];ks.forEach(k=>H.list('recurring').forEach(r=>{if(r.type==='Príjem')return;if(recFor(k).indexOf(r)<0)return;const d=recDate(r,k);if(d>=H.today())add('r:'+r.id+':'+d,'platba: '+r.name+' ('+mfmt(r.amount)+')',d,{time:'09:00',remind_min:1440})}));
  const s=S();if(H.num(s.salary)>0){ks.forEach(k=>{const d=k+'-'+String(Math.min(28,Math.max(1,+s.payDay||1))).padStart(2,'0');if(d>=H.today()&&k>=(s.salaryFrom||'0000-00'))add('sal:'+d,'výplata '+mfmt(s.salary),d)})}
  H.list('savings').forEach(g=>{if(g.deadline&&H.num(g.saved)<H.num(g.target))add('s:'+g.id,'termín sporenia: '+g.name,g.deadline)})}}
 };},
/* ================= 7 · PREHĽAD (zhrnutia a ciele naprieč modulmi) ================= */
7:H=>{
 const Z={kind:LS.getItem('tms.sper')||'week',off:0},{hm,fdate,eur,pl}=V.u;
 const per=()=>V.period(Z.kind,Z.off),hod=v=>hm(v)+' h';
 const zmena=(a,b,f)=>{const d=a-b;return Math.abs(d)<.005?'rovnako ako predtým':(d>0?'+':'−')+f(Math.abs(d))+' oproti predošlému'};
 const sumView=()=>{
  const p=per(),S=V.summary(p),B=V.summary(V.period(Z.kind,Z.off-1)),wk=Z.kind==='week';
  let h='<div class="toolbar"><div class="seg2" style="flex:none">'+[['week','Týždeň'],['month','Mesiac']].map(x=>'<button data-do="sper" data-v="'+x[0]+'" class="'+(Z.kind===x[0]?'on':'')+'" aria-pressed="'+(Z.kind===x[0])+'">'+x[1]+'</button>').join('')+'</div><div style="display:flex;align-items:center;gap:8px"><button class="btn ghost" data-do="sprev" aria-label="Predošlé obdobie">‹</button><b class="obd">'+H.esc(p.label)+'</b><button class="btn ghost" data-do="snext" aria-label="Ďalšie obdobie"'+(Z.off>=0?' disabled':'')+'>›</button></div><div class="sp" style="flex:1"></div><div class="row" style="gap:8px"><button class="btn ghost" data-do="spdf">📄 PDF</button><button class="btn ghost" data-do="scsv">⬇ CSV</button></div></div>';
  const k=[];
  if(S.hours)k.push(['Odpracované',hod(S.hours.total),zmena(S.hours.total,B.hours.total,hod)]);
  if(S.money){k.push(['Výdavky',eur(S.money.exp),zmena(S.money.exp,B.money.exp,eur)]);k.push(['Bilancia',eur(S.money.bal),'príjmy '+eur(S.money.income),S.money.bal<0?'down':'up'])}
  const hot=S.tasks.length+S.goals.length;k.push(['Splnené',hot,pl(S.tasks.length,'úloha','úlohy','úloh')+' · '+pl(S.goals.length,'cieľ','ciele','cieľov')]);
  if(S.habits.length){const d=S.habits.reduce((a,x)=>a+x.done,0),o=S.habits.reduce((a,x)=>a+x.of,0);k.push(['Návyky',Math.round(d/o*100)+' %',d+' z '+o+' splnení'])}
  if(S.klima&&S.klima.n)k.push(['Klima Office',eur(S.klima.net),pl(S.klima.n,'montáž','montáže','montáží')]);
  h+=H.kpis(k.map(x=>[x[0],x[1],H.esc(x[2]),x[3]]));
  const karty=[];
  if(S.hours)karty.push(H.card('Hodiny podľa projektu',S.hours.by.length?H.bars(S.hours.by.slice(0,8),hod):'<div class="small">V tomto období nie sú zapísané hodiny.</div>'));
  if(S.money){const c=Object.keys(S.money.cat).sort((a,b)=>S.money.cat[b]-S.money.cat[a]);karty.push(H.card('Výdavky podľa kategórie',c.length?H.bars(c.slice(0,9).map(x=>[x,H.r2(S.money.cat[x])]),eur)+(S.stavba?'<div class="small" style="margin-top:8px">Na stavbe zaplatené spolu '+eur(S.stavba)+', v rozpočte je tvoj podiel.</div>':''):'<div class="small">V tomto období nie sú žiadne výdavky.</div>'))}
  karty.push(H.card('Splnené úlohy a ciele',hot?'<ul class="zoz">'+S.goals.map(x=>'<li><b>🎯 '+H.esc(x.title)+'</b><span>'+H.esc(x.kind)+' · '+fdate(x.doneAt)+'</span></li>').join('')+S.tasks.slice(0,14).map(x=>'<li><b>'+H.esc(x.title)+'</b><span>'+V.modName(x.n)+' · '+fdate(x.date)+'</span></li>').join('')+'</ul>'+(S.tasks.length>14?'<div class="small">a ďalších '+(S.tasks.length-14)+' (všetky sú v exporte)</div>':''):'<div class="small">Zatiaľ nič. Úlohu označíš za hotovú krúžkom v zozname.</div>'));
  if(S.habits.length)karty.push(H.card('Návyky',H.bars(S.habits.map(x=>[x.name,Math.round(x.done/x.of*100)]),v=>v+' %')));
  if(S.plan.of)karty.push(H.card('Denný plán','<div class="big">'+S.plan.done+' z '+S.plan.of+'</div><div class="small">splnených položiek denného plánu</div>'+H.pb(S.plan.done/S.plan.of*100)));
  if(S.klima&&S.klima.n)karty.push(H.card('Ukončené montáže','<ul class="zoz">'+S.klima.list.map(x=>'<li><b>'+H.esc(x.name||'bez mena')+'</b><span>'+fdate(x.date)+' · zisk '+eur(x.profit)+'</span></li>').join('')+'</ul>'));
  return h+'<div class="grid">'+karty.join('')+'</div>'+(wk&&S.money?'<div class="small" style="margin-top:12px">Mzda a pravidelné platby sa počítajú v týždni, v ktorom majú termín.</div>':'')};
 const cudzie=()=>V.goals().filter(x=>!x.own),riadok=x=>'<a class="item" href="'+H.esc(x.url)+'"><div style="flex:1;min-width:0"><div class="t">'+H.esc(x.title)+'</div><div class="s">'+H.esc([x.kind,x.s,x.tip].filter(Boolean).join(' · '))+'</div>'+H.pb(x.p,x.late?'red':x.risk?'amb':'')+'</div>'+(x.done?'<span class="badge g">Splnené</span>':x.late?'<span class="badge r">Po termíne</span>':x.risk?'<span class="badge o">Zaostáva</span>':'')+'<span class="amt">'+Math.round(x.p)+' %</span></a>';
 return{n:7,ns:'tms',name:'Prehľad',sql:'tms-projekt-supabase.sql',a:'#60a5fa',b:'#2563eb',ico:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  settings:[],nav:[{g:'',items:['sum','goals']}],icons:{sum:'chart',goals:'target'},views:{sum:{tab:'Zhrnutie',render:sumView}},
  sec:{goals:{tab:'Ciele',one:'cieľ',sort:d=>d.due||'9',hint:'Napríklad 160 hodín mesačne alebo 300 hodín na projekt do termínu.',
   top:H=>{const l=cudzie(),d=l.filter(x=>x.done).length;return (l.length?H.kpis([['Otvorené ciele',l.length-d,d?'splnených '+d:'zo všetkých modulov'],['Po termíne',l.filter(x=>x.late).length,'treba posunúť alebo dokončiť',l.some(x=>x.late)?'down':'up'],['Zaostáva',l.filter(x=>x.risk&&!x.done).length,'oproti plánu',l.some(x=>x.risk&&!x.done)?'warn':'']])+'<div class="sec-h"><h2>Úspory, práca, stavba a osobné ciele</h2></div><div class="list">'+l.map(riadok).join('')+'</div>':'<div class="empty"><span class="ei">🎯</span>Zatiaľ nemáš žiadne ciele.<br>Úsporu pridáš v Rozpočte, termíny v Stavbe, ostatné v module Súkromný čas alebo ElsysPro.</div>')+'<div class="sec-h" style="margin-top:18px"><h2>Vlastné ciele v hodinách</h2></div>'},
   fields:[T('Názov cieľa','title','text',{req:1}),T('Koľko hodín','target','num',{req:1}),T('Za obdobie','per','sel',{o:V.PERIODS}),T('Projekt (nepovinné)','project','proj'),T('Od (pri cieli do termínu)','from','date',{def:H.today}),T('Termín','due','date')],
   row:d=>{const x=V.goals().find(g=>g.own&&g.id===d.id)||{};return{t:d.title,s:[x.s,x.tip].filter(Boolean).join(' · '),p:x.p||0,b:x.done?'Splnené':x.late?'Po termíne':x.risk?'Zaostáva':'',bc:x.done?'g':x.late?'r':'o'}}}},
  doAction:(a,ds,H,D,ctx)=>{const id=()=>'zhrnutie-'+per().id;
   if(a==='sper'){Z.kind=ds.v;Z.off=0;LS.setItem('tms.sper',ds.v)}else if(a==='sprev')Z.off--;else if(a==='snext')Z.off=Math.min(0,Z.off+1);
   else if(a==='scsv')return V.csv(id()+'.csv',V.summaryRows(V.summary(per())));
   else if(a==='spdf')return V.summaryPdf(V.summary(per()));
   ctx.render()},
  open:p=>{const m=/^(week|month)(-\d+)?$/.exec(p||'');if(m){Z.kind=m[1];Z.off=+m[2]||0}},
  cal:null}}
};
})();
