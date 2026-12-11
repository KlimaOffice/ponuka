/* Spoločný základ modulov 1 (Súkromný čas) a 3 (Práca ElsysPro). Každý modul má vlastnú Supabase databázu (ns) a vlastnú konfiguráciu v tms-mods.js. */
(function(){
'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MODN=window.MODN,eur=n=>(Number(n)||0).toLocaleString('sk-SK',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0'),ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>ds(new Date());
const fdate=s=>{if(!s)return'';const d=new Date(s+'T12:00');return d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear()};
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(n)?n:0};
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return ds(d)};
const mondayOf=s=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return ds(d)};
const diffDays=(a,b)=>Math.round((new Date(a+'T12:00')-new Date(b+'T12:00'))/86400000);
let D=null,M=null,tab=null;
/* ---------- pomocníci pre konfiguráciu ---------- */
const H={esc,eur,pad,today,fdate,num,addDays,mondayOf,diffDays,ds,
  name:(col,id,k)=>{const r=D.get(col,id);return r?r[k||'name']||r.title||'':''},
  cfg:()=>Object.assign({},M.defaults||{},D.get('settings','main')||{}),
  list:c=>D.list(c),
  streak(log){const set=new Set(log||[]);let d=today();if(!set.has(d))d=addDays(d,-1);let n=0;while(set.has(d)){n++;d=addDays(d,-1)}return n},
  nextYearly(date){if(!date)return'';const t=today(),y=+t.slice(0,4),md=date.slice(5);let c=y+'-'+md;if(c<t)c=(y+1)+'-'+md;return c},
  bars(rows,fmt){const mx=Math.max(1,...rows.map(r=>r[1]));return '<div class="bars">'+rows.map(r=>'<div class="br"><span>'+esc(r[0])+'</span><div class="pb" style="margin:0"><i style="width:'+(r[1]/mx*100)+'%"></i></div><span>'+(fmt?fmt(r[1]):r[1])+'</span></div>').join('')+'</div>'},
  card:(t,h)=>'<div class="card"><h3>'+t+'</h3>'+h+'</div>',
  pb:(p,cls)=>'<div class="pb '+(cls||'')+'"><i style="width:'+Math.max(0,Math.min(100,p))+'%"></i></div>'
};
/* ---------- súbory ---------- */
const readURL=f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});
const loadImg=u=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=u});
function scale(img,max,q){const r=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return new Promise(res=>c.toBlob(b=>res({blob:b,url:c.toDataURL('image/jpeg',q)}),'image/jpeg',q))}
async function makeEntry(file){
  const id=D.uuid(),e={id,name:file.name,type:file.type};
  if(/^image\//.test(file.type)){const img=await loadImg(await readURL(file)),full=await scale(img,1600,.78),th=await scale(img,320,.6);e.thumb=th.url;e.type='image/jpeg';e.name=file.name.replace(/\.\w+$/,'')+'.jpg';
    if(D.canUpload()){try{await D.upload(id+'.jpg',full.blob);e.path=id+'.jpg';return e}catch(x){}}e.data=full.url;return e}
  if(D.canUpload()){try{const p=id+'-'+file.name.replace(/[^\w.\-]+/g,'_');await D.upload(p,file);e.path=p;return e}catch(x){}}
  if(file.size>1000000)throw new Error('Súbor je väčší ako 1 MB. Pripoj Supabase (⚙), aby sa dokumenty ukladali na server.');
  e.data=await readURL(file);return e;
}
async function openFile(f){try{const u=f.data||await D.fileUrl(f.path);if(/^image\//.test(f.type)){$('#lb img').src=u;$('#lb').classList.add('show')}else{const a=document.createElement('a');a.href=u;a.download=f.name;a.target='_blank';a.click()}}catch(e){alert(e.message)}}
/* ---------- zobrazenie ---------- */
function thumbs(files){return files&&files.length?'<div class="thumbs">'+files.map((f,i)=>f.thumb?'<img src="'+f.thumb+'" data-f="'+i+'" alt="">':'<div class="fi" data-f="'+i+'">📄 '+esc(f.name).slice(0,22)+'</div>').join('')+'</div>':''}
function itemHtml(col,d){const r=M.sec[col].row(d,H);return '<div class="item" data-id="'+esc(d.id)+'" data-col="'+col+'"><div style="flex:1;min-width:0"><div class="t">'+esc(r.t)+'</div>'+(r.s?'<div class="s">'+esc(r.s)+'</div>':'')+(r.p!=null?'<div class="pb"><i style="width:'+Math.min(100,r.p)+'%"></i></div>':'')+thumbs(r.files)+'</div>'+(r.amt?'<span class="amt">'+r.amt+'</span>':'')+(r.b?'<span class="badge '+(r.bc||'')+'">'+esc(r.b)+'</span>':'')+(r.p!=null?'<span class="amt">'+Math.round(r.p)+' %</span>':'')+(r.act?'<button class="btn sm '+(r.actOn?'':'ghost')+'" data-act="1">'+esc(r.act)+'</button>':'')+'</div>'}
function listView(col){
  const S=M.sec[col],all=D.list(col).sort((a,b)=>{const x=S.sort(a,H),y=S.sort(b,H);return S.rev?(x<y?1:-1):(x<y?-1:1)});
  let h='<div class="toolbar"><button class="btn" id="addb">+ Pridať '+S.one+'</button></div>';
  if(S.top)h+=S.top(H);
  h+=all.length?'<div class="list">'+all.map(d=>itemHtml(col,d)).join('')+'</div>':'<div class="empty">Zatiaľ tu nič nie je.<br>Pridaj '+S.one+' tlačidlom hore.</div>';
  return h;
}
function render(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  const v=$('#view'),keep=v.scrollTop;let p=null;
  if(tab==='home'){const r=M.home(H);v.innerHTML=r.h;p=r.p}else v.innerHTML=listView(tab);
  v.scrollTop=keep;if(p!=null){const r=$('#ring');if(r)requestAnimationFrame(()=>requestAnimationFrame(()=>r.style.setProperty('--p',p)))}
}
/* ---------- formulár ---------- */
function modal(h){$('#dlg').innerHTML=h;$('#modal').classList.add('show')}
function closeM(){$('#modal').classList.remove('show');render()}
function edit(col,d){
  const S=M.sec[col],isNew=!d,c=H.cfg();d=Object.assign({},d||{});let files=(d.files||[]).slice();const removed=[];
  const val=f=>d[f.k]!==undefined?d[f.k]:(f.def?f.def():(f.t==='pct'?0:''));
  const inp=f=>{const v=val(f),id='f_'+f.k,L='<label for="'+id+'">'+f.l+'</label>';
    switch(f.t){
      case'long':return '<div class="f">'+L+'<textarea id="'+id+'">'+esc(v)+'</textarea></div>';
      case'num':return '<div class="f">'+L+'<input type="number" step="any" inputmode="decimal" id="'+id+'" value="'+esc(v)+'"></div>';
      case'date':return '<div class="f">'+L+'<input type="date" id="'+id+'" value="'+esc(v)+'"></div>';
      case'time':return '<div class="f">'+L+'<input type="time" id="'+id+'" value="'+esc(v)+'"></div>';
      case'email':return '<div class="f">'+L+'<input type="email" id="'+id+'" value="'+esc(v)+'"></div>';
      case'sel':return '<div class="f">'+L+'<select id="'+id+'">'+f.o.map(o=>'<option '+(o===v||(!v&&o===f.o[0])?'selected':'')+'>'+o+'</option>').join('')+'</select></div>';
      case'ref':return '<div class="f">'+L+'<select id="'+id+'"><option value="">—</option>'+D.list(f.c).sort((a,b)=>String(a[f.n]||a.title||'')<String(b[f.n]||b.title||'')?-1:1).map(s=>'<option value="'+esc(s.id)+'" '+(s.id===v?'selected':'')+'>'+esc(s[f.n]||s.title||'')+'</option>').join('')+'</select></div>';
      case'pct':return '<div class="f">'+L.replace('</label>',' <b id="pv_'+f.k+'">'+v+' %</b></label>')+'<input type="range" min="0" max="100" step="5" id="'+id+'" value="'+v+'"></div>';
      case'bool':return '<label class="chk"><input type="checkbox" id="'+id+'" '+(v?'checked':'')+'> '+f.l+'</label>';
      case'stars':return '<div class="f">'+L+'<select id="'+id+'"><option value="0">—</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(+v===n?'selected':'')+'>'+'★'.repeat(n)+'</option>').join('')+'</select></div>';
      case'files':return '<div class="f"><label>'+f.l+'</label><div id="fl"></div><div><button type="button" class="btn sm ghost" id="fadd">+ Pridať '+(f.img?'fotky':'súbor')+'</button><input type="file" id="finp" hidden multiple accept="'+(f.img?'image/*':'image/*,application/pdf,.doc,.docx,.xls,.xlsx')+'"></div><div class="note" id="fn"></div></div>';
      default:return '<div class="f">'+L+'<input type="text" id="'+id+'" value="'+esc(v)+'"></div>';
    }};
  let h='<h3>'+(isNew?'Nové':'Upraviť')+': '+S.one+'</h3>';S.fields.forEach(a=>{h+=inp(a)});
  h+='<div class="mrow"><button class="btn" id="msave">Uložiť</button><button class="btn ghost" id="mx">Zrušiť</button>'+(isNew?'':'<button class="btn danger" id="mdel">Zmazať</button>')+'</div>';
  modal(h);
  const drawFiles=()=>{const el=$('#fl');if(!el)return;el.innerHTML=files.length?'<div class="thumbs">'+files.map((f,i)=>f.thumb?'<img src="'+f.thumb+'" data-o="'+i+'" alt="">':'<div class="fi" data-o="'+i+'">📄 '+esc(f.name).slice(0,22)+'</div>').join('')+'</div><div class="note">Klik = otvoriť · pravý klik / dlhé podržanie = odstrániť</div>':''};
  drawFiles();
  if($('#fl')){$('#fl').onclick=e=>{const t=e.target.closest('[data-o]');if(t)openFile(files[+t.dataset.o])};$('#fl').oncontextmenu=e=>{const t=e.target.closest('[data-o]');if(!t)return;e.preventDefault();if(confirm('Odstrániť tento súbor?')){removed.push(files.splice(+t.dataset.o,1)[0]);drawFiles()}};
    $('#fadd').onclick=()=>$('#finp').click();
    $('#finp').onchange=async e=>{const n=$('#fn');for(const f of e.target.files){n.textContent='Spracúvam '+f.name+'…';try{files.push(await makeEntry(f));drawFiles()}catch(x){n.textContent=x.message;return}}n.textContent=D.canUpload()?'':'Súbory sú zatiaľ len v tomto zariadení, na server sa nahrajú po pripojení Supabase.';e.target.value=''}}
  S.fields.filter(f=>f.t==='pct').forEach(f=>{const el=$('#f_'+f.k);el.oninput=()=>$('#pv_'+f.k).textContent=el.value+' %'});
  $('#mx').onclick=closeM;
  $('#msave').onclick=()=>{
    const o=Object.assign({},d);
    for(const f of S.fields){
      if(f.t==='files'){o.files=files;continue}
      const el=$('#f_'+f.k);if(!el)continue;let v=f.t==='bool'?el.checked:el.value;
      if(f.t==='num')v=v===''?'':num(v);else if(f.t==='pct'||f.t==='stars')v=+v;
      if(f.req&&(v===''||v==null)){el.focus();return}o[f.k]=v;
    }
    if(S.before)S.before(o);
    removed.forEach(f=>f.path&&D.removeFile(f.path));D.put(col,o);closeM();
  };
  if(!isNew)$('#mdel').onclick=()=>{if(!confirm('Naozaj zmazať?'))return;(d.files||[]).forEach(f=>f.path&&D.removeFile(f.path));D.del(col,d.id);closeM()};
}
/* ---------- nastavenia ---------- */
function settings(){
  const c=D.cfg(),ss=D.session(),s=H.cfg(),st=D.status;
  modal('<h3>Nastavenia – '+esc(M.name)+'</h3><div class="sub">Stav: <b>'+esc(st.text)+'</b></div>'
   +'<div class="f"><label>Adresa Supabase projektu tohto modulu</label><input type="text" id="su" value="'+esc(c?c.url:'')+'" placeholder="https://xxxx.supabase.co"></div>'
   +'<div class="f"><label>Anon (publishable) kľúč</label><input type="text" id="sk" value="'+esc(c?c.key:'')+'"></div>'
   +(c&&!ss?'<div class="fr"><div class="f"><label>E-mail</label><input type="email" id="se"></div><div class="f"><label>Heslo</label><input type="password" id="sp"></div></div>':'')
   +(ss?'<div class="note">Prihlásený ako <b>'+esc(ss.email)+'</b>.</div>':'')
   +'<div class="mrow" style="margin-top:6px"><button class="btn" id="scon">'+(c?(ss?'Uložiť':'Uložiť a prihlásiť'):'Pripojiť')+'</button>'+(ss?'<button class="btn ghost" id="ssync">Synchronizovať</button><button class="btn ghost" id="sout">Odhlásiť</button>':'')+(c?'<button class="btn ghost" id="sdis">Odpojiť</button>':'')+'</div>'
   +'<div class="note">Bez pripojenia sa všetko ukladá len v tomto zariadení. Súbor '+M.sql+' patrí do NOVÉHO Supabase projektu tohto modulu. Nikdy sem nevkladaj kľúč service_role.</div>'
   +((M.settings||[]).length?'<div class="hr"></div>'+M.settings.map(f=>'<div class="f"><label>'+f.l+'</label><input type="'+(f.t==='num'?'number':'text')+'" step="any" id="cs_'+f.k+'" value="'+esc(s[f.k])+'"></div>').join(''):'')
   +'<div class="mrow"><button class="btn" id="mok">Uložiť nastavenia</button><button class="btn ghost" id="mx">Zavrieť</button></div>');
  $('#mx').onclick=closeM;
  $('#mok').onclick=()=>{const o=Object.assign({},s,{id:'main'});(M.settings||[]).forEach(f=>{const v=$('#cs_'+f.k).value;o[f.k]=f.t==='num'?num(v):v});D.put('settings',o);closeM()};
  $('#scon').onclick=async()=>{try{D.setCfg({url:$('#su').value,key:$('#sk').value});if($('#se')&&$('#se').value){$('#scon').textContent='Prihlasujem…';await D.signIn($('#se').value.trim(),$('#sp').value)}settings()}catch(e){alert(e.message||e)}};
  if($('#ssync'))$('#ssync').onclick=async()=>{await D.sync();settings()};
  if($('#sout'))$('#sout').onclick=()=>{D.signOut();settings()};
  if($('#sdis'))$('#sdis').onclick=()=>{if(confirm('Odpojiť Supabase? Lokálne údaje ostanú v zariadení.')){D.setCfg(null);settings()}};
}
/* ---------- kalendár (modul 5) ---------- */
function calSync(){
  if(!window.TMS)return;const want=new Map();
  const iso=(d,t)=>new Date(d+'T'+(t||'00:00')+':00').toISOString();
  const add=(sid,title,date,o)=>{if(!date)return;o=o||{};const st=iso(date,o.time),all=!o.time;let en=all?(o.end?iso(o.end,'23:59'):st):(o.endTime?iso(date,o.endTime):new Date(+new Date(st)+3600000).toISOString());if(+new Date(en)<+new Date(st))en=st;want.set(sid,{title:M.cal.prefix+title,starts_at:st,ends_at:en,all_day:all,remind_min:o.remind_min==null?null:o.remind_min})};
  M.cal.build(add,H);
  const ex=new Map(TMS.events.bySource(M.ns).map(r=>[r.source_id,r]));
  want.forEach((o,sid)=>{const r=ex.get(sid);
    if(!r)TMS.events.add(Object.assign({module:M.n,source:M.ns,source_id:sid},o));
    else if(r.title!==o.title||r.starts_at!==o.starts_at||r.ends_at!==o.ends_at||r.all_day!==o.all_day)TMS.events.update(r.id,{title:o.title,starts_at:o.starts_at,ends_at:o.ends_at,all_day:o.all_day})});
  ex.forEach((r,sid)=>{if(!want.has(sid))TMS.events.remove(r.id)});
}
let ct=null;const calLater=()=>{clearTimeout(ct);ct=setTimeout(()=>{try{calSync()}catch(e){console.error(e)}},400)};
/* ---------- štart ---------- */
function start(){
  M=window.TMS_MODS[MODN](H);D=TMSDocs.create({ns:M.ns,bucket:M.ns+'-files'});window.__mod={D,render,calSync,H,M};
  document.documentElement.style.setProperty('--a',M.a);document.documentElement.style.setProperty('--b',M.b);
  document.title=M.name+' – Time Management System';$('#mtitle').textContent=M.name;$('#mico').innerHTML=M.ico;
  const tabs=['home'].concat(M.tabs);tab=localStorage.getItem(M.ns+'.tab');if(tabs.indexOf(tab)<0)tab='home';
  $('#tabs').innerHTML=tabs.map(k=>'<button data-t="'+k+'">'+(k==='home'?'Prehľad':M.sec[k].tab)+'</button>').join('');
  $('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.t;localStorage.setItem(M.ns+'.tab',tab);render()};
  D.beforeSync=async()=>{for(const col of M.tabs){if(!M.sec[col].fields.some(f=>f.t==='files'))continue;
    for(const d of D.list(col)){if(!d.files||!d.files.some(f=>f.data&&!f.path))continue;let ch=false;
      for(const f of d.files){if(f.data&&!f.path){const b=await (await fetch(f.data)).blob(),p=f.id+(/jpeg/.test(f.type)?'.jpg':'-'+String(f.name).replace(/[^\w.\-]+/g,'_'));await D.upload(p,b);f.path=p;delete f.data;ch=true}}
      if(ch)D.put(col,d)}}};
  D.on(t=>{if(t==='status'){const s=D.status,el=$('#sync');el.className=s.state;$('#synct').textContent=s.text}else{if(!$('#modal').classList.contains('show'))render();calLater()}});
  $('#view').addEventListener('click',e=>{
    const th=e.target.closest('[data-f]');if(th){const it=th.closest('.item'),d=D.get(it.dataset.col,it.dataset.id);if(d&&d.files)openFile(d.files[+th.dataset.f]);return}
    const act=e.target.closest('[data-act]');if(act){const it=act.closest('.item'),col=it.dataset.col,d=D.get(col,it.dataset.id);if(d&&M.sec[col].onAct)M.sec[col].onAct(d,H,D);return}
    if(e.target.id==='addb')return edit(tab);
    const cb=e.target.closest('[data-do]');if(cb){M.doAction(cb.dataset.do,cb.dataset,H,D);return}
    const it=e.target.closest('.item');if(it)edit(it.dataset.col,D.get(it.dataset.col,it.dataset.id));
  });
  $('#modal').addEventListener('mousedown',e=>{if(e.target.id==='modal')closeM()});
  $('#lb').onclick=()=>$('#lb').classList.remove('show');
  $('#bset').onclick=settings;$('#sync').onclick=settings;
  $('#back').onclick=()=>{try{sessionStorage.setItem('tms.arrive',String(M.n))}catch(e){}location.href='hub.html'};
  addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#lb').classList.contains('show'))$('#lb').classList.remove('show');else if($('#modal').classList.contains('show'))closeM();else $('#back').click()}});
  render();{const s=D.status;$('#sync').className=s.state;$('#synct').textContent=s.text}calLater();
}
start();
})();
