// Pristupnost: kazdy ovladaci prvok ma nazov a text je citatelny (kontrast aspon 4,5 : 1, velky text 3 : 1) v tmavom aj svetlom rezime.
const { test, expect, chromium } = require('@playwright/test');
const { server, device } = require('./server');
test.describe.configure({ mode: 'parallel', timeout: 60000 });
let browser;
test.beforeAll(async () => { browser = await chromium.launch(); });
test.afterAll(async () => { await browser.close(); });

/* bezi v stranke; vrati zoznam nedostatkov */
const audit=()=>{const r=[];const vis=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return b.width>1&&b.height>1&&s.visibility!=='hidden'&&+s.opacity>.3&&e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})};
const id=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'');
document.querySelectorAll('button,a[href],[role=button],input:not([type=hidden]),select,textarea').forEach(e=>{if(!vis(e))return;let n=(e.getAttribute('aria-label')||e.title||'').trim();if(!n&&e.getAttribute('aria-labelledby'))n='x';if(!n&&/INPUT|SELECT|TEXTAREA/.test(e.tagName))n=(e.labels&&e.labels[0]&&e.labels[0].textContent.trim())||e.placeholder||(/button|submit/.test(e.type)?e.value:'');else if(!n){n=e.textContent.trim();if(!n){const im=e.querySelector('img[alt],svg[aria-label],svg title');n=im?'x':''}}if(!n)r.push('BEZ NAZVU '+id(e)+' v '+(e.parentElement?id(e.parentElement):''))});
const P=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;let v=m.map(Number);if(/^color\(srgb/.test(c))v=[v[0]*255,v[1]*255,v[2]*255,v[3]===undefined?1:v[3]];if(/^ok/.test(c))return null;return[v[0],v[1],v[2],v[3]===undefined?1:v[3]]};
const L=c=>{const f=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};const mix=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const seen=new Set;while(n=w.nextNode()){const t=n.textContent.trim();if(t.length<2)continue;const e=n.parentElement;if(!e||seen.has(e)||!vis(e)||/SCRIPT|STYLE|OPTION/.test(e.tagName))continue;seen.add(e);if(e.closest('[disabled],[aria-hidden=true]'))continue;const s=getComputedStyle(e);if(s.webkitTextFillColor==='rgba(0, 0, 0, 0)')continue;let c=P(s.color);if(!c)continue;const st=[];let p=e,bad=false,op=1;while(p){const q=getComputedStyle(p);op*=+q.opacity;if(q.backgroundImage!=='none'&&!/^url/.test(q.backgroundImage)&&p!==document.body&&p!==document.documentElement){bad=true;break}const b=P(q.backgroundColor);if(b&&b[3]>0){st.push(b);if(b[3]>=.99)break}p=p.parentElement}if(bad)continue;let bg=P(getComputedStyle(document.body).backgroundColor)||[0,0,0,1];if(bg[3]<1)bg=document.documentElement.dataset.theme==='light'?[244,246,250,1]:[9,12,20,1];st.reverse().forEach(b=>{bg=mix(b,bg)});c=[c[0],c[1],c[2],c[3]*op];const f=mix(c,bg),a=L(f),b=L(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),fs=parseFloat(s.fontSize),big=fs>=24||(fs>=18.6&&+s.fontWeight>=700);if(k<(big?3:4.5)-.05)r.push('KONTRAST '+k.toFixed(2)+' '+id(e)+' "'+t.slice(0,24)+'" '+Math.round(fs)+'px')}return[...new Set(r)]};

const ZAL = `[...document.querySelectorAll('#tabs button, #tabs a, #nav button, #nav a')]`;
for (const tema of ['dark', 'light']) for (const p of ['login.html', 'hub.html', 'hub.html#dnes', 'elsys.html', 'rozpocet.html', 'sukromny.html', 'stavba.html', 'calendar.html', 'prehlad.html', 'klima-office.html']) {
  test(p + ' ' + tema, async () => {
    const d = await device(browser, server(), 'a', { ls: { 'tms.theme': tema, 'klima.theme': tema } }), [f, h] = p.split('#');
    if (f === 'login.html') await d.context.addInitScript(() => localStorage.removeItem('tms.auth.sess'));
    await d.page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{transition:none!important;animation:none!important}'; document.head.append(s); }));
    await d.open(f); if (h) await d.page.evaluate(x => { location.hash = x; }, h); await d.page.waitForTimeout(500);
    const zle = (await d.page.evaluate(audit)).map(x => 'uvod: ' + x), n = await d.page.evaluate(z => (0, eval)(z).length, ZAL);
    if (f !== 'login.html' && f !== 'hub.html') expect(n).toBeGreaterThan(1);
    for (let i = 0; i < n; i++) { const t = await d.page.evaluate(([z, i]) => { const b = (0, eval)(z)[i]; if (!b) return ''; b.click(); return b.textContent.trim(); }, [ZAL, i]); await d.page.waitForTimeout(60); zle.push(...(await d.page.evaluate(audit)).map(x => t + ': ' + x)); }
    expect([...new Set(zle)]).toEqual([]); expect(d.errors).toEqual([]); await d.close();
  });
}