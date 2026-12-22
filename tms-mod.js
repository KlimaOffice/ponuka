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
const FLT={}; /* zvolené filtre, platia do zatvorenia modulu */
let sending=false; /* práve sa ukladá rýchle zadanie: formulár sa má vyprázdniť */
/* ---------- pomocníci pre konfiguráciu ---------- */
const H={esc,eur,pad,today,fdate,num,addDays,mondayOf,diffDays,ds,
  name:(col,id,k)=>{const r=D.get(col,id);return r?r[k||'name']||r.title||'':''},
  cfg:()=>Object.assign({},M.defaults||{},D.get('settings','main')||{}),
  list:c=>D.list(c),
  streak(log){const set=new Set(log||[]);let d=today();if(!set.has(d))d=addDays(d,-1);let n=0;while(set.has(d)){n++;d=addDays(d,-1)}return n},
  nextYearly(date){if(!date)return'';const t=today(),y=+t.slice(0,4),md=date.slice(5);let c=y+'-'+md;if(c<t)c=(y+1)+'-'+md;return c},
  bars(rows,fmt){const mx=Math.max(1,...rows.map(r=>r[1]));return '<div class="bars">'+rows.map(r=>'<div class="br"><span>'+esc(r[0])+'</span><div class="pb" style="margin:0"><i style="width:'+(r[1]/mx*100)+'%"></i></div><span>'+(fmt?fmt(r[1]):r[1])+'</span></div>').join('')+'</div>'},
  hero:(small,h1,p)=>'<div class="hero"><small>'+small+'</small><h1>'+h1+'</h1><p>'+(p||'')+'</p></div>',
  greet(){const h=new Date().getHours(),m=window.TMSAuth?TMSAuth.meno():'';return(h<10?'Dobré ráno':h<18?'Dobrý deň':'Dobrý večer')+(m?', '+esc(m):'')},
  dnow(){const d=new Date(),dn=['nedeľa','pondelok','utorok','streda','štvrtok','piatok','sobota'],mn=['januára','februára','marca','apríla','mája','júna','júla','augusta','septembra','októbra','novembra','decembra'];return dn[d.getDay()]+' '+d.getDate()+'. '+mn[d.getMonth()]+' '+d.getFullYear()},
  line(vals,labels,o){o=o||{};const W=600,Hh=o.h||170,m={l:8,r:8,t:26,b:26},pts=vals.map((v,i)=>v==null?null:[i,v]).filter(Boolean);if(pts.length<2)return'<div class="small">Zatiaľ málo údajov na graf.</div>';
    const lo=o.min!=null?o.min:Math.min(...pts.map(p=>p[1])),hi=o.max!=null?o.max:Math.max(...pts.map(p=>p[1])),sp=(hi-lo)||1,x=i=>m.l+(W-m.l-m.r)*i/Math.max(1,vals.length-1),y=v=>m.t+(Hh-m.t-m.b)*(1-(v-lo)/sp);
    const d=pts.map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(1)+','+y(p[1]).toFixed(1)).join(''),area=d+'L'+x(pts[pts.length-1][0])+','+(Hh-m.b)+'L'+x(pts[0][0])+','+(Hh-m.b)+'Z';
    return '<svg class="chart" viewBox="0 0 '+W+' '+Hh+'"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a)" stop-opacity=".45"/><stop offset="1" stop-color="var(--a)" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#lg)"/><path d="'+d+'" fill="none" stroke="var(--a)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'+pts.map(p=>'<circle cx="'+x(p[0]).toFixed(1)+'" cy="'+y(p[1]).toFixed(1)+'" r="3.5" fill="var(--a)"><title>'+(labels?labels[p[0]]+': ':'')+p[1]+(o.unit||'')+'</title></circle>').join('')+(labels?labels.map((l,i)=>(i%Math.ceil(labels.length/8)===0)?'<text x="'+x(i).toFixed(1)+'" y="'+(Hh-6)+'" text-anchor="'+(i===0?'start':i===labels.length-1?'end':'middle')+'">'+l+'</text>':'').join(''):'')+'<text x="'+m.l+'" y="17">'+(o.fmt?o.fmt(hi):hi)+'</text></svg>'},
  cols(rows,o){o=o||{};const W=600,Hh=o.h||190,m={l:8,r:8,t:12,b:22},n=rows.length,mx=Math.max(1,...rows.map(r=>Math.max(r.a||0,r.b||0))),gw=(W-m.l-m.r)/n,bw=Math.min(22,gw*.34),y=v=>m.t+(Hh-m.t-m.b)*(1-v/mx);
    return '<svg class="chart" viewBox="0 0 '+W+' '+Hh+'">'+rows.map((r,i)=>{const cx=m.l+gw*i+gw/2;return '<rect x="'+(cx-bw-1)+'" y="'+y(r.a||0)+'" width="'+bw+'" height="'+Math.max(0,Hh-m.b-y(r.a||0))+'" rx="4" fill="var(--a)"><title>'+r.l+' · '+(o.la||'')+' '+(o.fmt?o.fmt(r.a||0):r.a)+'</title></rect><rect x="'+(cx+1)+'" y="'+y(r.b||0)+'" width="'+bw+'" height="'+Math.max(0,Hh-m.b-y(r.b||0))+'" rx="4" fill="'+(o.cb||'var(--red)')+'" opacity=".85"><title>'+r.l+' · '+(o.lb||'')+' '+(o.fmt?o.fmt(r.b||0):r.b)+'</title></rect><text x="'+cx+'" y="'+(Hh-6)+'" text-anchor="middle">'+r.l+'</text>'}).join('')+'</svg>'},
  card:(t,h)=>'<div class="card"><h3>'+t+'</h3>'+h+'</div>',
  /* rýchle zadanie: odoslanie formulára obslúži M.quick[id](hodnoty, H, D) */
  quick:(id,inner,btn,extra)=>'<form class="quick" data-q="'+id+'" autocomplete="off">'+(extra||'')+inner+(btn?'<button class="btn sm">'+btn+'</button>':'')+'</form>',
  table:(head,rows)=>'<div class="tw"><table class="tbl"><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table></div>',
  r2:n=>Math.round(n*100)/100,
  /* karty KPI: [[popis, hodnota, podpis, trieda(up|down|warn)]] */
  kpis:a=>'<div class="kpis">'+a.map(k=>'<div class="kpi '+(k[3]||'')+'"><small>'+k[0]+'</small><b>'+k[1]+'</b><span>'+(k[2]||'&nbsp;')+'</span></div>').join('')+'</div>',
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
function itemHtml(col,d){const r=M.sec[col].row(d,H);return '<div class="item" data-id="'+esc(d.id)+'" data-col="'+col+'"><div style="flex:1;min-width:0"><div class="t">'+esc(r.t)+'</div>'+(r.s?'<div class="s">'+esc(r.s)+'</div>':'')+(r.html||'')+(r.p!=null?'<div class="pb"><i style="width:'+Math.min(100,r.p)+'%"></i></div>':'')+thumbs(r.files)+'</div>'+(r.amt?'<span class="amt">'+r.amt+'</span>':'')+(r.b?'<span class="badge '+(r.bc||'')+'">'+esc(r.b)+'</span>':'')+(r.p!=null?'<span class="amt">'+Math.round(r.p)+' %</span>':'')+(r.act?'<button class="btn sm '+(r.actOn?'':'ghost')+'" data-act="1">'+esc(r.act)+'</button>':'')+'</div>'}
function tableHtml(col,all){
  const S=M.sec[col],rs=all.map(d=>({d,r:S.row(d,H)})),amt=rs.some(x=>x.r.amt),st=rs.some(x=>x.r.b),pr=rs.some(x=>x.r.p!=null);
  return '<div class="tw"><table class="dt"><thead><tr><th>Názov</th><th>Detail</th>'+(pr?'<th class="num">Pokrok</th>':'')+(amt?'<th class="num">Suma</th>':'')+(st?'<th>Stav</th>':'')+'</tr></thead><tbody>'+rs.map(x=>'<tr data-id="'+esc(x.d.id)+'" data-col="'+col+'"><td><b>'+esc(x.r.t)+'</b></td><td>'+esc(x.r.s||'')+'</td>'+(pr?'<td class="num">'+(x.r.p!=null?Math.round(x.r.p)+' %':'')+'</td>':'')+(amt?'<td class="num" data-v="'+esc(String(x.r.amt).replace(/[^\d,.\-]/g,''))+'">'+x.r.amt+'</td>':'')+(st?'<td>'+(x.r.b?'<span class="badge '+(x.r.bc||'')+'">'+esc(x.r.b)+'</span>':'')+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
}
function boardView(col,S,all){
  const B=S.board;let h='<div class="board">';
  B.cols.forEach(c=>{const items=all.filter(d=>(B.get?B.get(d):(d[B.field]||B.cols[0]))===c);h+='<div class="kcol" data-col="'+esc(c)+'"><h4><span>'+esc(c)+'</span><span>'+items.length+'</span></h4>'+items.map(d=>{const r=S.row(d,H);return '<div class="kc" draggable="true" data-id="'+esc(d.id)+'" data-kc="'+col+'"><b>'+esc(d.name||d.title||r.t)+'</b>'+(r.s?'<div class="s">'+esc(r.s)+'</div>':'')+(r.p!=null?'<div class="pb"><i style="width:'+Math.min(100,r.p)+'%"></i></div>':'')+'</div>'}).join('')+'</div>'});
  return h+'</div>';
}
function listView(col){
  if(M.views&&M.views[col])return M.views[col].render(H);
  const S=M.sec[col],every=D.list(col).sort((a,b)=>{const x=S.sort(a,H),y=S.sort(b,H);return S.rev?(x<y?1:-1):(x<y?-1:1)});
  const bm=S.board&&(localStorage.getItem(M.ns+'.mode.'+col)||S.board.def||'board')!=='list',tm=!S.board&&localStorage.getItem(M.ns+'.tmode.'+col)==='table';
  /* filtre: S.filters=[{k, l, opts(všetky,H) -> [[hodnota,popis]], test(d,hodnota,H)}] */
  let all=every,sel='',active=false;
  (S.filters||[]).forEach(f=>{const key=col+'.'+f.k,opts=f.opts(every,H);let v=FLT[key]||'';if(v&&!opts.some(o=>o[0]===v))v=FLT[key]='';
    if(v){all=all.filter(d=>f.test(d,v,H));active=true}
    if(opts.length)sel+='<select class="flt" data-flt="'+key+'" aria-label="'+f.l+'"><option value="">'+f.l+'</option>'+opts.map(o=>'<option value="'+esc(o[0])+'" '+(o[0]===v?'selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select>'});
  let h='<div class="toolbar"><button class="btn" id="addb">+ Pridať '+S.one+'</button>'+(S.board?'<button class="btn ghost" data-do="mode" data-col="'+col+'">'+(bm?'Zobraziť ako zoznam':'Zobraziť ako tabuľu')+'</button>':'<button class="btn ghost" data-do="tmode" data-col="'+col+'">'+(tm?'Zoznam':'Tabuľka')+'</button>')+(every.length?sel+TMSShell.find(M.ns+'.'+col):'')+'</div>';
  if(S.top)h+=S.top(H);
  if(S.sum&&all.length)h+='<div class="sumline">'+(active?'Vybrané':'Spolu')+': '+all.length+' · '+S.sum(all,H)+'</div>';
  if(bm)return h+boardView(col,S,all)+'<div class="tnone">Hľadaniu nič nezodpovedá.</div>';
  if(tm&&all.length)return h+tableHtml(col,all)+'<div class="tnone">Hľadaniu nič nezodpovedá.</div>';
  h+=all.length?'<div class="list">'+all.map(d=>itemHtml(col,d)).join('')+'</div><div class="tnone">Hľadaniu nič nezodpovedá.</div>':'<div class="empty"><span class="ei">'+(every.length?'🔍':'✨')+'</span>'+(every.length?'Vybranému filtru nič nezodpovedá.':'Zatiaľ tu nič nie je.<br>Použi tlačidlo Pridať hore.'+(S.hint?'<br><small>'+S.hint+'</small>':''))+'</div>';
  return h;
}
/* prázdny modul: karta „Začíname“ s tromi krokmi (M.onboard=[[text,záložka],…]) */
function onboard(){
  if(!M.onboard||M.tabs.some(c=>D.list(c).length))return '';
  return '<div class="card onb" style="margin-bottom:14px"><h3>Začíname</h3><div class="small" style="margin-bottom:10px">Modul je zatiaľ prázdny. Tri kroky na rozbeh:</div><ol class="steps">'+M.onboard.map((s,i)=>'<li><span>'+(i+1)+'</span><b>'+esc(s[0])+'</b><button class="btn sm ghost" data-go="'+s[1]+'">Otvoriť</button></li>').join('')+'</ol></div>';
}
/* posledné aktivity: 5 naposledy zmenených záznamov (podľa updated_at v lokálnej cache) */
function recent(){
  let rows=[];try{rows=JSON.parse(localStorage.getItem(M.ns+'.docs')||'[]')}catch(e){}
  const it=rows.filter(r=>!r.deleted&&r.data&&M.sec[r.col]&&r.col!=='settings').sort((a,b)=>String(b.updated_at||'')<String(a.updated_at||'')?-1:1).slice(0,5);
  if(!it.length)return '';
  return '<div class="sec-h"><h2>Posledné aktivity</h2></div><div class="list">'+it.map(r=>{const d=D.get(r.col,r.id);return d?itemHtml(r.col,d).replace('<div class="t">','<div class="t"><span class="badge" style="margin-right:8px">'+esc(M.sec[r.col].tab)+'</span>'):''}).join('')+'</div>';
}
function render(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  const v=$('#view'),keep=v.dataset.tab===tab?v.scrollTop:0;v.dataset.tab=tab;let p=null;
  if(tab==='home'){const r=M.home(H);v.innerHTML=onboard()+r.h+recent();p=r.p}else v.innerHTML=listView(tab);
  if(M.after)M.after(tab,H,D);
  if(M.counts){const c=M.counts(H);document.querySelectorAll('#tabs button').forEach(b=>{const n=c[b.dataset.t];let e=b.querySelector('.cnt');if(n){if(!e){e=document.createElement('em');e.className='cnt';b.appendChild(e)}e.textContent=n}else if(e)e.remove()})}
  TMSShell.applyFind();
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
      case'mood':return '<div class="f">'+L+'<div class="mood" id="'+id+'" data-v="'+(v||3)+'">'+['😞','😕','😐','🙂','😄'].map((e,i)=>'<button type="button" data-m="'+(i+1)+'" class="'+((v||3)==i+1?'on':'')+'">'+e+'</button>').join('')+'</div></div>';
      case'lines':return '<div class="f">'+L+'<textarea id="'+id+'" placeholder="Každá položka na nový riadok">'+esc((Array.isArray(d[f.k])?d[f.k]:[]).map(x=>x.t).join('\n'))+'</textarea></div>';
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
  document.querySelectorAll('.mood').forEach(el=>el.onclick=e=>{const b=e.target.closest('button');if(!b)return;el.dataset.v=b.dataset.m;el.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
  S.fields.filter(f=>f.t==='pct').forEach(f=>{const el=$('#f_'+f.k);el.oninput=()=>$('#pv_'+f.k).textContent=el.value+' %'});
  $('#mx').onclick=closeM;
  $('#msave').onclick=()=>{
    const o=Object.assign({},d);
    for(const f of S.fields){
      if(f.t==='files'){o.files=files;continue}
      const el=$('#f_'+f.k);if(!el)continue;
      if(f.t==='mood'){o[f.k]=+el.dataset.v;continue}
      if(f.t==='lines'){const old=d[f.k]||[];o[f.k]=el.value.split('\n').map(x=>x.trim()).filter(Boolean).map(t=>({t,done:!!(old.find(y=>y.t===t)||{}).done}));continue}
      let v=f.t==='bool'?el.checked:el.value;
      if(f.t==='num')v=v===''?'':num(v);else if(f.t==='pct'||f.t==='stars')v=+v;
      if(f.req&&(v===''||v==null)){el.focus();return}o[f.k]=v;
    }
    if(S.before)S.before(o);
    removed.forEach(f=>f.path&&D.removeFile(f.path));D.put(col,o);closeM();TMSShell.toast(isNew?'Pridané':'Uložené');
  };
  if(!isNew)$('#mdel').onclick=()=>{if(!confirm('Naozaj zmazať?'))return;{const fl=(d.files||[]).slice(),dd=Object.assign({},d);D.del(col,d.id);let undone=false;setTimeout(()=>{if(!undone)fl.forEach(f=>f.path&&D.removeFile(f.path))},8000);window.__undo=()=>{undone=true;D.put(col,dd)};TMSShell.toast('Zmazané',{ms:7000,undo:window.__undo})}closeM()};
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
function nav(){
  const groups=M.nav.map(gr=>({g:gr.g,items:gr.items.map(k=>{const src=(M.views&&M.views[k])||M.sec[k]||{};return{k,l:k==='home'?'Prehľad':src.tab,i:(M.icons||{})[k]||'list'}})}));
  TMSShell.nav(groups);
}
function start(){
  M=window.TMS_MODS[MODN](H);D=TMSDocs.create({ns:M.ns,bucket:M.ns+'-files'});window.__mod={D,render,calSync,H,M};
  TMSShell.build({name:M.name,a:M.a,b:M.b,ico:M.ico});
  const tabs=M.nav.reduce((a,g)=>a.concat(g.items),[]);M.tabs=tabs.filter(k=>M.sec[k]);
  tab=localStorage.getItem(M.ns+'.tab');if(tabs.indexOf(tab)<0)tab='home';
  nav();
  $('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.t;localStorage.setItem(M.ns+'.tab',tab);render()};
  D.beforeSync=async()=>{for(const col of M.tabs){if(!M.sec[col].fields.some(f=>f.t==='files'))continue;
    for(const d of D.list(col)){if(!d.files||!d.files.some(f=>f.data&&!f.path))continue;let ch=false;
      for(const f of d.files){if(f.data&&!f.path){const b=await (await fetch(f.data)).blob(),p=f.id+(/jpeg/.test(f.type)?'.jpg':'-'+String(f.name).replace(/[^\w.\-]+/g,'_'));await D.upload(p,b);f.path=p;delete f.data;ch=true}}
      if(ch)D.put(col,d)}}};
  D.on(t=>{if(t==='status'){const s=D.status,el=$('#sync');el.className=s.state;$('#synct').textContent=s.text}else{if(window.__bulk)return;if(!$('#modal').classList.contains('show')&&!$('#gs').classList.contains('show')){if(sending)render();else TMSShell.keepTyping(render)}calLater()}});
  $('#view').addEventListener('change',e=>{const s=e.target.closest('[data-flt]');if(s){FLT[s.dataset.flt]=s.value;render()}});
  $('#view').addEventListener('submit',e=>{
    e.preventDefault();const f=e.target,id=f.dataset.q,v=Object.fromEntries(new FormData(f,e.submitter));
    sending=true;let ok=false;try{ok=!!(M.quick&&M.quick[id])&&M.quick[id](v,H,D)!==false}finally{sending=false}
    if(!ok){const i=f.querySelector('input:not([type=hidden])');if(i)i.focus();return}
    /* po uložení sa zobrazenie prekreslilo: vráť kurzor do toho istého formulára */
    const n=document.querySelector('#view form[data-q="'+id+'"]'+(v.id?' input[value="'+CSS.escape(v.id)+'"]':''));if(n){const i=(n.form||n).querySelector('input:not([type=hidden])');if(i)i.focus({preventScroll:true})}
  });
  $('#view').addEventListener('click',e=>{
    if(e.target.closest('form'))return;
    const th=e.target.closest('[data-f]');if(th){const it=th.closest('.item'),d=D.get(it.dataset.col,it.dataset.id);if(d&&d.files)openFile(d.files[+th.dataset.f]);return}
    const chk=e.target.closest('[data-chk]');if(chk){const it=chk.closest('.item'),col=it.dataset.col,d=D.get(col,it.dataset.id);if(d){const a=(d[M.sec[col].lines]||[]).map(x=>Object.assign({},x));a[+chk.dataset.chk].done=!a[+chk.dataset.chk].done;D.put(col,Object.assign({},d,{[M.sec[col].lines]:a}))}return}
    const act=e.target.closest('[data-act]');if(act){const it=act.closest('.item'),col=it.dataset.col,d=D.get(col,it.dataset.id);if(d&&M.sec[col].onAct)M.sec[col].onAct(d,H,D);return}
    if(e.target.id==='addb')return edit(tab);
    const tmo=e.target.closest('[data-do="tmode"]');if(tmo){const k=M.ns+'.tmode.'+tmo.dataset.col;localStorage.setItem(k,localStorage.getItem(k)==='table'?'list':'table');render();return}
    const tr=e.target.closest('tr[data-id]');if(tr&&tr.dataset.col)return edit(tr.dataset.col,D.get(tr.dataset.col,tr.dataset.id));
    const mo=e.target.closest('[data-do="mode"]');if(mo){const k=M.ns+'.mode.'+mo.dataset.col;localStorage.setItem(k,(localStorage.getItem(k)||M.sec[mo.dataset.col].board.def||'board')==='list'?'board':'list');render();return}
    const cb=e.target.closest('[data-do]');if(cb){M.doAction&&M.doAction(cb.dataset.do,cb.dataset,H,D,{edit,render});return}
    const kc=e.target.closest('.kc');if(kc){edit(kc.dataset.kc,D.get(kc.dataset.kc,kc.dataset.id));return}
    const go=e.target.closest('[data-go]');if(go){tab=go.dataset.go;localStorage.setItem(M.ns+'.tab',tab);render();return}
    const it=e.target.closest('.item');if(it&&it.dataset.col)edit(it.dataset.col,D.get(it.dataset.col,it.dataset.id));
  });
  /* kanban: ťahaj kartu do iného stĺpca */
  let dragEl=null;const V=$('#view');
  V.addEventListener('dragstart',e=>{const k=e.target.closest('.kc');if(!k)return;dragEl=k;k.classList.add('drag');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',k.dataset.id)}catch(x){}});
  V.addEventListener('dragend',()=>{if(dragEl)dragEl.classList.remove('drag');dragEl=null;V.querySelectorAll('.kcol.over').forEach(c=>c.classList.remove('over'))});
  V.addEventListener('dragover',e=>{const c=e.target.closest('.kcol');if(c&&dragEl){e.preventDefault();V.querySelectorAll('.kcol.over').forEach(x=>{if(x!==c)x.classList.remove('over')});c.classList.add('over')}});
  V.addEventListener('drop',e=>{const c=e.target.closest('.kcol');if(!c||!dragEl)return;e.preventDefault();const col=dragEl.dataset.kc,d=D.get(col,dragEl.dataset.id);if(d){const B=M.sec[col].board,o=Object.assign({},d,{[B.field]:c.dataset.col});if(B.onMove)B.onMove(o,c.dataset.col);D.put(col,o)}});
  $('#modal').addEventListener('mousedown',e=>{if(e.target.id==='modal')closeM()});
  $('#lb').onclick=()=>$('#lb').classList.remove('show');
  $('#bset').onclick=settings;$('#sync').onclick=settings;
  $('#back').onclick=()=>{try{sessionStorage.setItem('tms.arrive',String(M.n))}catch(e){}location.href='hub.html'};
  addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#gs').classList.contains('show'))return;if($('#lb').classList.contains('show'))$('#lb').classList.remove('show');else if($('#modal').classList.contains('show'))closeM();else $('#back').click()}});
  TMSShell.cmds=Object.keys(M.sec).map(col=>({label:'Pridať: '+M.sec[col].one,sub:M.sec[col].tab,run:()=>edit(col)}));
  TMSShell.onOpen=spec=>{const p=String(spec||'').split('/');if(M.sec[p[0]]){tab=p[0];render();const d=D.get(p[0],p[1]);if(d)edit(p[0],d)}};
  render();{const s=D.status;$('#sync').className=s.state;$('#synct').textContent=s.text}calLater();setInterval(calLater,1800000);
  const op=new URLSearchParams(location.search).get('open');if(op)setTimeout(()=>TMSShell.onOpen(op),200);
}
start();
})();
