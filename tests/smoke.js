// Prueba de humo con nube simulada y datos ficticios. Uso: cd tests && npm i && node smoke.js
const {chromium,devices}=require('playwright');const M=require('./mocksb.js');const path=require('path');
const URL='file://'+path.resolve(__dirname,'../index.html');
require('./smoke_data.js');
(async()=>{const b=await chromium.launch();const R=[];const t=(x,ok,v)=>R.push((ok?'PASS ':'FAIL ')+x+(v!==undefined?' → '+v:''));const errs=[];
 for(const [name,opts] of [['escritorio',{viewport:{width:1280,height:620}}],['iPhone',devices['iPhone 13']]]){
  const c=await b.newContext(opts);await M.setup(c);const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('dialog',d=>d.accept());
  await p.goto(URL);await p.waitForTimeout(400);t(name+': login visible',await p.isVisible('#login'));
  await p.fill('#lgEmail','benja@test.cl');await p.fill('#lgPass','clave123');await p.click('#lgBtn');await p.waitForTimeout(700);
  t(name+': entra y carga',await p.evaluate(()=>KEYS.length>0&&!!finBy('2026-06')));
  for(const v of ['resumen','ventas','resultados','pres','partidas']){await p.evaluate(x=>go(x),v);await p.waitForTimeout(150);}
  t(name+': sin desborde horizontal',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.screenshot({path:path.join(__dirname,`shot_${name}.png`)});
  await c.close();}
 console.log(R.join('\n'));console.log(errs.length?'ERRORES:\n'+errs.join('\n'):'Sin errores de consola');await b.close();process.exit(R.some(r=>r.startsWith('FAIL'))||errs.length?1:0);
})();
