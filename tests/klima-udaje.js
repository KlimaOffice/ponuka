// Klima Office: vymyslené údaje a zoznam obrazoviek pre testy (klima-mobil.spec.js). Funkcia seed beží v stránke.
const seed=async()=>{const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.toLocaleDateString('sv-SE')};const LONG='Veľmi dlhé meno zákazníka a partneri stavebná spoločnosť s.r.o.',ADR='Dlhá ulica generála Milana Rastislava Štefánika 1234/56, Bratislava-Petržalka';
 S.settings.company='Klima Test s.r.o.';
 S.settings.phone='0900 123 456';
 S.settings.email='firma@example.com';
 S.settings.address=ADR;
 S.settings.staff=['Ján Testovací','Peter Dlhomenný-Skúšobný'];
 S.sklad.items=[];skSeed();S.sklad.items.forEach((x,i)=>{x.stock=i%4===0?0:i*3.5;x.min=i%3?2:10;x.code='KOD-'+(1000+i)});S.sklad.items.push({id:'s-long',name:'Klimatizácia nástenná jednotka s vonkajšou jednotkou Daikin Perfera FTXM35R/RXM35R 3,5 kW biela matná',unit:'ks',cat:'Zariadenie',buy:1234.56,sell:12345.67,stock:3,min:1,spec:'3,5 kW, R32, 0,95 kg',slot:'i-klima',code:'FTXM35R'});
 S.sklad.log=[{ts:Date.now(),name:LONG,text:'Príjem 3 ks',qty:3,id:'s-long'}];
 S.sklad.suppliers=[{id:'sup1',name:'Veľkoobchod s klimatizáciami a tepelnými čerpadlami a.s.',email:'objednavky@velkoobchod-klimatizacie.example.com'}];
 S.sklad.locs=[{id:'auto1',name:'Dodávka Ján Testovací'}];
 Q=newQuote();Q.customer={name:LONG,phone:'+421 900 123 456',email:'velmi.dlhy.email.zakaznika@stavebna-firma-bratislava.example.com',address:ADR};S.catalog.rows.filter(r=>r.kind==='item').slice(0,14).forEach((r,i)=>{Q.lines[r.id]={qty:i%3+1.5}});Q.lines['i-klima']={qty:2,pick:'s-long'};await saveQuote(true);const q1=S.quotes[0];
 const mk=(o)=>Object.assign(clone(q1),{id:'q'+Math.random().toString(36).slice(2)},o);S.quotes.push(mk({number:'2026-002',status:'schvalena',approvedAt:d(-3),customer:{name:'Novák',phone:'0901',email:'n@example.com',address:'Hlavná 1, Trnava'}}),mk({number:'2026-003',status:'zamietnuta',rejectedAt:d(-3),date:d(-40)}),mk({number:'2026-004',status:'odoslana',date:d(-20),validUntil:d(-2),sentAt:d(-20)}));
 const mo=(q,o)=>{const m=Object.assign(moFromQuote(q),{id:'m'+Math.random().toString(36).slice(2)},o);S.montaze.push(m);return m};mo(q1,{status:'planovana',startDate:d(0),startTime:'08:00',assignee:'Peter Dlhomenný-Skúšobný'});mo(S.quotes[1],{status:'hotova',startDate:d(-380),completedAt:d(-380)+'T10:00:00Z',addKg:'0,3'});mo(S.quotes[1],{status:'hotova',startDate:d(-5),completedAt:d(-5)+'T10:00:00Z'});mo(q1,{status:'hotova',startDate:d(-2),completedAt:d(-2)+'T10:00:00Z',customer:clone(q1.customer)});
 S.tools.items=[{id:'t1',name:'Digitálna manometrická súprava s bezdrôtovými sondami Testo 550s',model:'Testo 550s Smart Set',serial:'SN-123456789012345',status:Object.keys(TL_ST)[0],location:'Sklad',holder:'Peter Dlhomenný-Skúšobný',price:1234.5,interval:12,lastService:d(-400),warrantyUntil:d(20)},{id:'t2',name:'Vákuová pumpa',model:'',serial:'',status:Object.keys(TL_ST)[1],location:'',holder:'',price:300,interval:0}];
 S.tools.log=[{ts:Date.now(),tid:'t1',name:'Testo',text:'Stav zmenený'}];
 S.customers=[{id:'cu1',key:custKey(LONG),name:LONG,phone:'+421 900 123 456',email:'velmi.dlhy.email.zakaznika@stavebna-firma-bratislava.example.com',address:ADR,note:LONG+' '+ADR}];
 S.events=[{id:'e1',date:d(0),time:'10:00',title:'Obhliadka '+LONG,customer:LONG,address:ADR,kind:'obhliadka',type:'obhliadka'},{id:'e2',date:d(0),time:'14:00',title:'Servis',customer:'Novák',type:'servis'},{id:'e3',date:d(2),time:'08:00',title:'Montáž',customer:'Novák',type:'montaz'}];
 S.expenses=[{id:'x1',date:d(-1),category:'Palivo',desc:'Tankovanie nafty na čerpacej stanici pri diaľnici D1 smer Trnava',amount:12345.67},{id:'x2',date:d(-30),category:'Náradie',desc:'',amount:50}];
 S.cases=[{id:'c1',type:'zasah',date:d(-1),customer:LONG,moId:S.montaze[3].id,problem:'Jednotka nechladí a hlási chybu U4 po výpadku elektriny',work:'',price:1234.5,cost:10,status:'otvorena',createdAt:new Date().toISOString()},{id:'c2',type:'rekl',date:d(-1),customer:LONG,moId:S.montaze[3].id,problem:'Kvapká voda z vnútornej jednotky na podlahu',work:'',price:0,cost:0,status:'otvorena',createdAt:new Date().toISOString()}];
 S.ulohy=[{id:'u1',text:'Objednať '+LONG,due:d(-1),done:false,createdAt:new Date().toISOString()},{id:'u2',text:'Zavolať Novákovi',due:'',done:true,createdAt:new Date().toISOString()}];
 try{const l=S.sklad.items.slice(0,3).map(x=>({id:x.id,qty:5,price:12.5}));await dokCreate({type:'prijemka',loc:'main',supplierId:'sup1',supplierName:S.sklad.suppliers[0].name,invoice:'FV-2026-000123456',note:'',lines:l});}catch(e){console.log('dok',e.message)}
 S.evForm=null;renderAll()};
// go: prepne modul a nastaví stav; vracia kód pre page.evaluate
const go = (m, o) => `Cloud.on=false;Cloud.cfg=null;S.moId=null;S.cuOpen=null;S.svOpen=null;S.csOpen=null;S.tlOpen=null;S.dokForm=null;S.dokOpen=null;S.cuForm=false;S.evForm=null;Q.variants=[];document.body.classList.remove('navopen');S.module='${m}';${o || ''};renderAll();scrollTo(0,0)`;
const tabs = (m, k, list) => list.map(t => [m + '-' + t, go(m, "S." + k + "='" + t + "'")]);
const SCREENS = [
  ['prehlad', go('prehlad')], ...tabs('nova', 'tab', ['ponuka']), ['nova-varianty', go('nova', "S.tab='ponuka';varAdd();varAdd()")], ...tabs('nova', 'tab', ['cennik', 'udaje']),
  ...tabs('cp', 'cpTab', ['cp', 'mont']), ['protokol', go('cp', "S.cpTab='mont';S.moId=S.montaze[0].id")], ['protokol-hotova', go('cp', "S.cpTab='mont';S.moId=S.montaze[3].id")],
  ['kal', go('kal')], ['kal-form', go('kal', "S.evForm=Object.assign(blankEv(S.calSel),S.events[0])")], ['mapa', go('mapa')],
  ['zak', go('zak')], ['zak-detail', go('zak', 'S.cuOpen=custKey(S.customers[0].name)')], ['zak-form', go('zak', 'S.cuForm=true')],
  ...tabs('servis', 'svTab', ['prehliadky', 'zasahy', 'reklamacie', 'chladivo']), ['servis-detail', go('servis', "S.svTab='prehliadky';S.svOpen=S.montaze[1].id")],
  ['servis-zasah-detail', go('servis', "S.svTab='zasahy';S.csOpen='c1'")], ['servis-rekl-detail', go('servis', "S.svTab='reklamacie';S.csOpen='c2'")],
  ...tabs('sklad', 'skTab', ['zoznam', 'objednavky', 'doklady', 'inventura', 'objednavka', 'ceny', 'nastavenie']),
  ['sklad-doklad-novy', go('sklad', "S.skTab='doklady';dkNew('prijemka')")], ['sklad-doklad-detail', go('sklad', "S.skTab='doklady';S.dokOpen=S.doklady[0].id")],
  ['naradie', go('naradie')], ['naradie-detail', go('naradie', "S.tlOpen='t1'")], ...tabs('obrat', 'obTab', ['prehlad', 'vydavky', 'uspech', 'ludia']),
  ['zaloha', go('zaloha')], ['monter', go('moje', "Cloud.cfg={ses:{},role:'monter',email:'peter@example.com'}")],
];
module.exports = { seed, go, SCREENS };
