const { chromium } = require('@playwright/test'); const { open } = require('./helpers');
let seed=42424;const rnd=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%n};
(async()=>{const b=await chromium.launch();
for(const pg of ['sukromny','elsys','stavba','rozpocet','calendar']){
 for(const mob of [false,true]){
  const errs=[];const {page,context}=await open(b,pg+'.html',mob?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{},errs);page.setDefaultTimeout(1500);
  let acts=0;
  for(let i=0;i<100;i++){
    try{
      const els=await page.$$('button:visible,[role=button]:visible,select:visible,input:visible,textarea:visible');
      if(!els.length)continue;const el=els[rnd(els.length)];const tag=await el.evaluate(e=>e.tagName+':'+(e.type||'')+':'+(e.id||''));
      if(/hub|back|bk|rs|rsf|finp|fadd|sout|sdis|scon|ssync/.test(tag.split(':')[2]||'x_'))continue;
      if(/FILE|file/.test(tag))continue;
      const r=rnd(10);
      if(r<6)await el.click({timeout:1200,force:false}).catch(()=>{});
      else if(r<8){await el.fill(['abc','12,5','2026-12-20','x'.repeat(30)][rnd(4)]).catch(()=>{})}
      else if(r<9)await page.keyboard.press(['Escape','Enter','Tab','n','/','?','ArrowDown'][rnd(7)]);
      else await el.selectOption({index:rnd(3)}).catch(()=>{});
      acts++;
      if(await page.evaluate(()=>location.pathname.split('/').pop()).then(p=>!p.startsWith(pg)))break;
    }catch(e){}
  }
  console.log(pg,mob?'mobil':'desktop','akcie',acts,'chyby:',errs.length?errs.slice(0,3):'ziadne');await context.close()}
}
await b.close()})()


