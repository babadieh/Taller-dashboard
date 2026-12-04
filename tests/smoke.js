// Prueba de humo con nube simulada y datos ficticios. Uso: cd tests && npm i && node smoke.js
const {chromium,devices}=require('playwright');const M=require('./mocksb.js');const path=require('path');
const URL='file://'+path.resolve(__dirname,'../index.html');
// datos ficticios
const cats=[['Ingresos por Ventas','Pintura',1],['Ingresos por Ventas','Desabolladura',1],['Costos de Venta','Pintores',-1],['Gastos Adm. y Ventas','Arriendo',-1],['Otros','Leyes Sociales',-1]];
let n=0;for(const m of ['2026-04','2026-05','2026-06'])for(let d=1;d<=20;d++){const [c,s,sg]=cats[d%5];M.STORE.partidas.set('t'+n,{id:'t'+n,fecha:`${m}-${String(d).padStart(2,'0')}`,npres:null,cli:'Cliente '+(d%7),pat:'',cat:c,sub:s,descr:'',monto:sg*(100000+d*1000),banco:'',src:'app'});n++;}
const hist=[];for(let y=2025;y<=2026;y++)for(let mo=1;mo<=12;mo++){if(y===2026&&mo>3)break;hist.push({'Año':y,Mes_Num:mo,Mes:'',N_Trab:5,Ventas:10e6,Costos_Venta:-4e6,Util_Bruta:6e6,Gastos_Adm:-1e6,EBIT:5e6,Otros_Gastos:-5e5,Util_Neta:4.5e6,Presupuestos:20,Trabajos_Realizados:12});}
M.STORE.config.set('historico',{clave:'historico',valor:{FIN:hist,CAT:hist.map(r=>({...r,Categoria:'Pintura',Venta_Cat:r.Ventas})),DET:hist.flatMap(r=>[['Ingresos por Ventas','Pintura',r.Ventas],['Costos de Venta','Pintores',r.Costos_Venta],['Gastos Adm. y Ventas','Arriendo',r.Gastos_Adm],['Otros','Leyes Sociales',r.Otros_Gastos]].map(([t,s,v])=>({'Año':r['Año'],Mes_Num:r.Mes_Num,Tipo:t,Sub:s,Monto:v})))}});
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
