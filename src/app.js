const VERSION='1.3', BUILD='2026-12-01';
const SEED={"FIN":[],"CAT":[],"DET":[],"BAN":[],"CXC":[],"P":[],"Q":[],"LISTS":{"subs":{"Ingresos por Ventas":["Pintura","Desabolladura","Plásticos","Armado","Varios","Mecánica","Repuestos Mecánica","Accesorios","Repuestos Desabolladura","Fuera Taller","Lubricantes"],"Costos de Venta":["Pintores","Desabolladores","Materiales Pintura","Repuestos Desabolladura","Materiales Desabolladura","Lubricantes","Accesorios","Fuera Taller","Mecánicos","Materiales Mecánica","Repuestos Mecánica","C. Energía"],"Gastos Adm. y Ventas":["Arriendo","Sueldos","Colación","Contador","Herramientas","Locomoción","Mantención","Oficina","Servicios Básicos","Varios","Gastos Generales - Otros"],"Otros":["Gastos Financieros","Leyes Sociales","Compras","Otros Ingresos","Impuestos"]},"cuentas":["Banco Santander Ghigliotto","Banco Santander Rodrigo","Banco Estado","Scotiabank","Efectivo"]},"ADJ":{},"CUT":"2026-04","FOLIO":300,"SEED_ID":"cloud","SOURCE":"Supabase"};
const MES3=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const MNOM=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const CUT=SEED.CUT||'2026-04';
const ESTADOS=['Pendiente','En Proceso','Realizado','Rechazado'];
const SUBS=SEED.LISTS.subs, CATS=Object.keys(SUBS);

/* ================= Utilidades ================= */
const CLP=new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0});
const fmt=n=>CLP.format(Math.round(n||0));
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function sid(){return 's'+Math.random().toString(36).slice(2,8);}
function uid(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('on'),2300);}
function pad4(n){return String(n).padStart(4,'0');}
function yy(){return String(new Date().getFullYear()).slice(-2);}
const f$=v=>{if(v==null||isNaN(v))return'—';const a=Math.abs(Math.round(v));return(v<0?'-$':'$')+a.toLocaleString('es-CL');};
const fM=v=>{const a=Math.abs(v),s=v<0?'-':'';return a>=1e6?`${s}$${(a/1e6).toFixed(1).replace('.',',')}M`:a>=1e3?`${s}$${Math.round(a/1e3)}K`:`${s}$${Math.round(a)}`;};
const p$=(v,d=1)=>(v==null||!isFinite(v))?'—':`${(v*100).toFixed(d).replace('.',',')}%`;
const _strip=s=>(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const ymOf=d=>String(d||'').slice(0,7);
const num=v=>{const m=String(v==null?'':v).match(/\d+/);return m?parseInt(m[0],10):null;};
const fdate=d=>{if(!d)return'';const [y,m,dd]=String(d).slice(0,10).split('-');return dd?`${dd}/${m}/${y}`:d;};
const kLabel=k=>`${MES3[+k.slice(5)-1]} ${k.slice(2,4)}`;
const kLong=k=>`${MES3[+k.slice(5)-1]} ${k.slice(0,4)}`;
const kIdx=k=>(+k.slice(0,4))*12+(+k.slice(5))-1;
const kFrom=i=>`${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`;
const prevK=k=>`${+k.slice(0,4)-1}-${k.slice(5)}`;
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const daysAgo=d=>Math.floor((Date.now()-new Date(d+'T12:00:00').getTime())/864e5);

/* ================= Almacenamiento ================= */
let LS=null;try{const t='__p';localStorage.setItem(t,'1');localStorage.removeItem(t);LS=localStorage;}catch(e){LS=null;}
const mem={};
const lsGet=(k,d)=>{try{const v=LS?LS.getItem('ghg:'+k):mem[k];return v==null?d:JSON.parse(v);}catch(e){return d;}};
const lsSetLocal=(k,v)=>{try{const s=JSON.stringify(v);if(LS)LS.setItem('ghg:'+k,s);else mem[k]=s;return true;}catch(e){toast('No se pudo guardar: almacenamiento lleno');return false;}};

const CLOUD_KEYS=new Set(['partidas','pres','banco','cxc','shop','folioSeq']);
function lsSet(k,v){if(CLOUD_KEYS.has(k)){if(sb&&ME)queueSync(k);return true;}return lsSetLocal(k,v);}
/* ================= Estado ================= */
const S={partidas:[],pres:[],banco:[],cxc:[],shop:{},folioSeq:300};
let shop={}, folioSeq=300, sections=[], currentUid=null;
function saveAll(){['partidas','pres','banco','cxc','shop'].forEach(k=>lsSet(k,S[k]));}
const isSeedId=()=>false;
function importOldSystem(silent){if(!silent)toast('En la versión en línea, usa ⚙ Ajustes → Importar respaldo con el archivo .json de tu sistema anterior');return 0;}
/* ================= NUBE (Supabase) ================= */
const SB_URL='https://ctefiibvhqojhgttfnkp.supabase.co', SB_KEY='sb_publishable_D-MbtUfgj293cgiIOm22CA_SDzRLNer';
let sb=null, ME=null, lastLoad=0;
const isDate=d=>/^\d{4}-\d\d-\d\d$/.test(String(d||''));
const MAP={
  partidas:{t:'partidas',k:'id',
    to:p=>({id:String(p.id),fecha:isDate(p.fecha)?p.fecha:new Date().toISOString().slice(0,10),npres:p.npres==null||p.npres===''?null:(parseInt(p.npres,10)||null),cli:p.cli||'',pat:p.pat||'',cat:p.cat,sub:p.sub||'',descr:p.desc||'',monto:Math.round(+p.monto||0),banco:p.banco||'',src:p.src||'app'}),
    from:r=>({id:r.id,fecha:r.fecha,npres:r.npres,cli:r.cli||'',pat:r.pat||'',cat:r.cat,sub:r.sub||'',desc:r.descr||'',monto:+r.monto||0,banco:r.banco||'',src:r.src||'app',por:r.creado_por||''})},
  pres:{t:'presupuestos',k:'uid',
    to:q=>{const d={...q};delete d.por;return{uid:String(q.uid),folio:q.folio||'',fecha:isDate(q.fecha)?q.fecha:null,cliente:q.cliente||'',patente:q.patente||'',estado:q.estado||'Pendiente',monto:Math.round(+q.monto||0),datos:d};},
    from:r=>({...(r.datos||{}),uid:r.uid,folio:r.folio||'',fecha:r.fecha||'',cliente:r.cliente||'',patente:r.patente||'',estado:r.estado||'Pendiente',monto:+r.monto||0,por:r.creado_por||''})}
};
const snap={partidas:new Map(),pres:new Map(),saldos:new Map(),config:new Map()};
const pend=new Set(); let syncT=null, syncing=false, failN=0;
function cloudStatus(t,cls){const e=$('cloudSt');if(e){e.textContent=t;e.className='cloudst '+(cls||'');}}
async function fetchAll(table,order){
  let out=[],from=0;
  for(;;){const {data,error}=await sb.from(table).select('*').order(order).range(from,from+999);if(error)throw error;out=out.concat(data||[]);if(!data||data.length<1000)break;from+=1000;}
  return out;
}
function saldosRows(){
  const r=[];S.banco.forEach(b=>{if(!b.id)b.id=uid('sb');r.push({id:b.id,tipo:'banco',nombre:b.Cuenta||'',saldo:Math.round(+b.Saldo||0)});});
  S.cxc.forEach(c=>{if(!c.id)c.id=uid('sc');r.push({id:c.id,tipo:'cxc',nombre:c.Cliente||'',saldo:Math.round(+c.Saldo||0)});});return r;
}
async function loadCloud(){
  cloudStatus('Cargando…','busy');
  const [pa,pr,sa,cf]=await Promise.all([fetchAll('partidas','id'),fetchAll('presupuestos','uid'),fetchAll('saldos','id'),fetchAll('config','clave')]);
  S.partidas=pa.map(MAP.partidas.from); S.pres=pr.map(MAP.pres.from);
  S.banco=sa.filter(r=>r.tipo==='banco').map(r=>({id:r.id,Cuenta:r.nombre,Saldo:+r.saldo||0}));
  S.cxc=sa.filter(r=>r.tipo==='cxc').map(r=>({id:r.id,Cliente:r.nombre,Saldo:+r.saldo||0}));
  const C={};cf.forEach(r=>C[r.clave]=r.valor);
  const H=C.historico||{};SEED.FIN=H.FIN||[];SEED.CAT=H.CAT||[];SEED.DET=H.DET||[];
  S.shop=C.shop||{name:'Ghigliotto Hnos. Ltda.',addr:'Bellavista 0410, Providencia.',phone1:'+569 97129121',phone2:'+569 96110148'};
  S.folioSeq=Math.max(+C.folioSeq||0,...S.pres.map(q=>num(q.folio)||0),0);
  shop=S.shop;folioSeq=S.folioSeq;
  snap.partidas=new Map(pa.map(r=>[r.id,JSON.stringify(MAP.partidas.to(MAP.partidas.from(r)))]));
  snap.pres=new Map(S.pres.map(q=>[q.uid,JSON.stringify(MAP.pres.to(q))]));
  snap.saldos=new Map(saldosRows().map(r=>[r.id,JSON.stringify(r)]));
  snap.config=new Map([['shop',JSON.stringify({clave:'shop',valor:S.shop})],['folioSeq',JSON.stringify({clave:'folioSeq',valor:+C.folioSeq||0})]]);
  lastLoad=Date.now(); cloudStatus('En línea ✓','ok');
  return {partidas:pa.length,pres:pr.length,hist:SEED.FIN.length};
}
function queueSync(k){pend.add(k);cloudStatus('Guardando…','busy');clearTimeout(syncT);syncT=setTimeout(runSync,350);}
async function syncTable(key,rows,idk,table){
  const cur=new Map(rows.map(r=>[String(r[idk]),r]));const s=snap[key];
  const up=[],del=[];cur.forEach((r,id)=>{const j=JSON.stringify(r);if(s.get(id)!==j)up.push(r);});s.forEach((_,id)=>{if(!cur.has(id))del.push(id);});
  for(let i=0;i<up.length;i+=400){const b=up.slice(i,i+400).map(r=>({...r,actualizado:new Date().toISOString()}));const {error}=await sb.from(table).upsert(b,{onConflict:idk});if(error)throw error;up.slice(i,i+400).forEach(r=>s.set(String(r[idk]),JSON.stringify(r)));}
  for(let i=0;i<del.length;i+=200){const b=del.slice(i,i+200);const {error}=await sb.from(table).delete().in(idk,b);if(error)throw error;b.forEach(id=>s.delete(id));}
  return up.length+del.length;
}
async function runSync(){
  if(syncing){clearTimeout(syncT);syncT=setTimeout(runSync,300);return;}
  syncing=true;const keys=[...pend];pend.clear();
  try{
    for(const k of keys){
      if(k==='partidas')await syncTable('partidas',S.partidas.map(MAP.partidas.to),'id','partidas');
      else if(k==='pres')await syncTable('pres',S.pres.map(MAP.pres.to),'uid','presupuestos');
      else if(k==='banco'||k==='cxc')await syncTable('saldos',saldosRows(),'id','saldos');
      else if(k==='shop'||k==='folioSeq')await syncTable('config',[{clave:'shop',valor:S.shop},{clave:'folioSeq',valor:S.folioSeq}],'clave','config').catch(e=>{throw e;});
    }
    failN=0;cloudStatus('Guardado ✓','ok');setTimeout(()=>{if(!pend.size&&!syncing)cloudStatus('En línea ✓','ok');},2500);
  }catch(e){
    keys.forEach(k=>pend.add(k));failN++;console.error(e);
    const auth=/JWT|auth|401|permission/i.test(String(e.message||e.code||''));
    cloudStatus(auth?'Sesión vencida: vuelve a entrar':'Sin conexión · reintentando','err');
    if(failN===1)toast(auth?'Tu sesión venció: cierra sesión y vuelve a entrar.':'No se pudo guardar en la nube. Se reintentará solo.');
    clearTimeout(syncT);syncT=setTimeout(runSync,Math.min(30000,3000*failN));
  }finally{syncing=false;}
}
/* config no tiene "snap" basado en arrays: se compara igual con syncTable */
window.addEventListener('beforeunload',e=>{if(pend.size||syncing){e.preventDefault();e.returnValue='Hay cambios guardándose en la nube.';}});
window.addEventListener('online',()=>{if(pend.size)runSync();});
document.addEventListener('visibilitychange',async()=>{
  if(document.visibilityState!=='visible'||!ME||pend.size||syncing||Date.now()-lastLoad<60000)return;
  if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#partTable,#presEditor'))return;
  try{await loadCloud();buildModel();refresh();}catch(e){}
});
/* ===== Login ===== */
function showLogin(msg){$('login').classList.add('on');$('lgErr').textContent=msg||'';setTimeout(()=>$('lgEmail').focus(),50);}
async function doLogin(e){
  e&&e.preventDefault();const em=$('lgEmail').value.trim(),pw=$('lgPass').value;
  if(!em||!pw){$('lgErr').textContent='Ingresa tu correo y contraseña.';return;}
  $('lgBtn').disabled=true;$('lgBtn').textContent='Entrando…';
  const {data,error}=await sb.auth.signInWithPassword({email:em,password:pw});
  $('lgBtn').disabled=false;$('lgBtn').textContent='Entrar';
  if(error){$('lgErr').textContent=/invalid/i.test(error.message)?'Correo o contraseña incorrectos.':'No se pudo entrar: '+error.message;return;}
  ME=data.user;$('login').classList.remove('on');$('lgPass').value='';await startData();
}
async function logout(){if(pend.size||syncing){toast('Espera a que termine de guardar');return;}await sb.auth.signOut();location.reload();}

function touch(){lsSet('userData',true);lsSet('lastChange',Date.now());}

/* ================= Reglas contables ================= */
function signedAmt(cat,sub,v){v=+v||0;if(cat==='Ingresos por Ventas')return v;if(cat==='Otros'&&sub==='Otros Ingresos')return v;return -Math.abs(v);}
function calcMonto(q){
  if(!q.sections||!q.sections.length) return q.monto||0;
  const sub=q.sections.reduce((a,s)=>a+(s.global||0)+(s.items||[]).reduce((b,i)=>b+(+i.monto||0),0),0);
  const base=sub-(q.descOn?(+q.desc||0):0); return Math.round(base+(q.iva?base*0.19:0));
}

/* ================= Modelo financiero ================= */
let FIN=[],CAT=[],DET=[],KEYS=[];
function keyOf(r){return r['Año']+'-'+String(r.Mes_Num).padStart(2,'0');}
function buildModel(){
  FIN=SEED.FIN.filter(r=>keyOf(r)<CUT).map(r=>({...r,key:keyOf(r)}));
  CAT=SEED.CAT.filter(r=>keyOf(r)<CUT).map(r=>({...r,key:keyOf(r)}));
  DET=SEED.DET.filter(r=>keyOf(r)<CUT).map(r=>({...r,key:keyOf(r)}));
  const lastTrab=(SEED.FIN.filter(r=>keyOf(r)<CUT).slice(-1)[0]||{}).N_Trab||5;
  const M={}, get=k=>M[k]||(M[k]={V:0,C:0,G:0,O:0,P:0,T:0,det:{}});
  S.partidas.forEach(p=>{const k=ymOf(p.fecha);if(!k||k<CUT)return;const m=get(k),v=+p.monto||0;
    if(p.cat==='Ingresos por Ventas')m.V+=v;else if(p.cat==='Costos de Venta')m.C+=v;else if(p.cat==='Gastos Adm. y Ventas')m.G+=v;else m.O+=v;
    const dk=p.cat+'|'+p.sub;m.det[dk]=(m.det[dk]||0)+v;});
  S.pres.forEach(q=>{const k=ymOf(q.fecha);if(!k||k<CUT)return;const m=get(k);m.P++;if(q.estado==='Realizado')m.T++;});
  Object.entries(SEED.ADJ||{}).forEach(([k,a])=>{const m=get(k);m.P+=a.p;m.T+=a.t;});
  Object.keys(M).sort().forEach(k=>{const m=M[k],[y,mo]=k.split('-').map(Number),ub=m.V+m.C,eb=ub+m.G,un=eb+m.O;
    if(!m.V&&!m.C&&!m.G&&!m.O)return; // meses sin movimientos en Partidas no se muestran
    FIN.push({'Año':y,Mes_Num:mo,key:k,N_Trab:lastTrab,Ventas:m.V,Costos_Venta:m.C,Util_Bruta:ub,Gastos_Adm:m.G,EBIT:eb,Otros_Gastos:m.O,Util_Neta:un,Presupuestos:m.P,Trabajos_Realizados:m.T});
    Object.entries(m.det).forEach(([dk,v])=>{const [t,s]=dk.split('|');DET.push({'Año':y,Mes_Num:mo,key:k,Tipo:t,Sub:s,Monto:v});if(t==='Ingresos por Ventas')CAT.push({'Año':y,Mes_Num:mo,key:k,Categoria:s,Venta_Cat:v});});});
  FIN.sort((a,b)=>a.key.localeCompare(b.key)); KEYS=FIN.map(r=>r.key);
}
const finBy=k=>FIN.find(r=>r.key===k);
const sumK=(rows,k)=>rows.reduce((s,r)=>s+(r[k]||0),0);

/* ================= Período ================= */
let selKeys=new Set(), preset='last', pickY=new Set(), pickM=new Set(), perMulti=false;
const inSel=r=>selKeys.size===0||selKeys.has(r.key);
const inSelDate=d=>!!d&&(selKeys.size===0||selKeys.has(ymOf(d)));
const gFin=()=>FIN.filter(inSel), gCat=()=>CAT.filter(inSel), gDet=()=>DET.filter(inSel);
const selList=()=>selKeys.size?[...selKeys].filter(k=>KEYS.includes(k)).sort():KEYS.slice();
const endKey=()=>{const l=selList();return l[l.length-1]||KEYS[KEYS.length-1];};
const prevRows=rows=>{const s=new Set(rows.map(r=>prevK(r.key)));return FIN.filter(r=>s.has(r.key));};
function trailing(n,end){end=end||endKey();const e=kIdx(end);const out=[];for(let i=e-n+1;i<=e;i++){const k=kFrom(i);if(KEYS.includes(k))out.push(k);}return out;}
const PRESETS=[['last','Último mes'],['q3','Últimos 3 meses'],['ytd','Año en curso'],['m12','Últimos 12 meses'],['py','Año anterior'],['all','Todo el historial']];
function applyPreset(p){
  preset=p; if(!KEYS.length){selKeys=new Set();pickY=new Set();pickM=new Set();return;} const last=KEYS[KEYS.length-1], ly=last.slice(0,4);
  if(p==='last')selKeys=new Set([last]);
  else if(p==='q3')selKeys=new Set(trailing(3,last));
  else if(p==='m12')selKeys=new Set(trailing(12,last));
  else if(p==='ytd')selKeys=new Set(KEYS.filter(k=>k.startsWith(ly)));
  else if(p==='py')selKeys=new Set(KEYS.filter(k=>k.startsWith(String(+ly-1))));
  else selKeys=new Set();
  pickY=new Set([...selKeys].map(k=>+k.slice(0,4)));
  const ms=new Set([...selKeys].map(k=>+k.slice(5)));
  pickM=(p==='ytd'||p==='py'||p==='all'||p==='m12')?new Set():ms;
  if(p==='all')pickY=new Set();
}
function applyPick(){
  preset='custom';
  if(!pickY.size&&!pickM.size){selKeys=new Set();return;}
  selKeys=new Set(KEYS.filter(k=>(!pickY.size||pickY.has(+k.slice(0,4)))&&(!pickM.size||pickM.has(+k.slice(5)))));
}
function perLabel(){
  const l=selList(); if(!selKeys.size)return'Todo el historial'; if(!l.length)return'Sin datos';
  if(l.length===1)return kLong(l[0]);
  const contig=l.every((k,i)=>i===0||kIdx(k)===kIdx(l[i-1])+1);
  const yrAll=[...new Set(l.map(k=>k.slice(0,4)))];
  if(yrAll.length===1&&l.length===KEYS.filter(k=>k.startsWith(yrAll[0])).length)return'Año '+yrAll[0];
  if(contig)return l[0].slice(0,4)===l[l.length-1].slice(0,4)?`${MES3[+l[0].slice(5)-1]} – ${kLong(l[l.length-1])}`:`${kLong(l[0])} – ${kLong(l[l.length-1])}`;
  return `${l.length} meses seleccionados`;
}
function buildPicker(){
  $('perLbl').textContent=perLabel();
  const pv=prevRows(gFin()); $('perCmp').textContent=pv.length&&selKeys.size?'vs mismo período año ant.':'';
  $('perPre').innerHTML=PRESETS.map(([k,t])=>`<button data-p="${k}" class="${preset===k?'on':''}">${t}</button>`).join('');
  $('perPre').querySelectorAll('button').forEach(b=>b.onclick=()=>{applyPreset(b.dataset.p);buildPicker();refresh();$('perPop').classList.remove('on');});
  const yrs=[...new Set(KEYS.map(k=>+k.slice(0,4)))];
  $('perY').innerHTML=`<button class="chip-b ${pickY.size?'':'on'}" data-y="0">Todos</button>`+yrs.map(y=>`<button class="chip-b ${pickY.has(y)?'on':''}" data-y="${y}">${y}</button>`).join('');
  const avail=new Set(KEYS.filter(k=>!pickY.size||pickY.has(+k.slice(0,4))).map(k=>+k.slice(5)));
  $('perM').innerHTML=`<button class="chip-b ${pickM.size?'':'on'}" data-m="0" style="grid-column:1/-1">Todos los meses</button>`+MES3.map((m,i)=>`<button class="chip-b ${pickM.has(i+1)?'on':''} ${avail.has(i+1)?'':'off'}" data-m="${i+1}">${m}</button>`).join('');
  $('perMulti').checked=perMulti; $('perMulti').onchange=()=>{perMulti=$('perMulti').checked;};
  const pick=(set,v)=>{if(!v){set.clear();return;}if(perMulti){set.has(v)?set.delete(v):set.add(v);}else{set.clear();set.add(v);}};
  $('perY').querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>{pick(pickY,+b.dataset.y);applyPick();buildPicker();refresh();});
  $('perM').querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{pick(pickM,+b.dataset.m);applyPick();buildPicker();refresh();});
}

/* ================= Gráficos ================= */
const CH={};
function mkChart(id,type,data,extra){
  if(CH[id]){CH[id].destroy();delete CH[id];} const el=$(id); if(!el||typeof Chart==='undefined')return;
  Chart.defaults.font.family=css('--font'); Chart.defaults.font.size=11; Chart.defaults.color=css('--ink-faint');
  const base={responsive:true,maintainAspectRatio:false,animation:{duration:250},interaction:{mode:'index',intersect:false},
    plugins:{legend:{display:false,labels:{color:css('--ink-dim'),boxWidth:8,boxHeight:8,usePointStyle:true,pointStyle:'rectRounded',padding:14}},
      tooltip:{backgroundColor:'#0b111c',borderColor:'#2d3b54',borderWidth:1,titleColor:'#e6ebf3',bodyColor:'#c8d1e0',padding:10,boxPadding:4,callbacks:{label:c=>` ${c.dataset.label||c.label}: ${f$(c.raw)}`}}},
    scales:{x:{grid:{display:false},border:{color:css('--line')},ticks:{color:css('--ink-faint')}},y:{grid:{color:css('--line')},border:{display:false},ticks:{color:css('--ink-faint'),maxTicksLimit:6,callback:v=>fM(v)}}}};
  const mg=(a,b)=>{for(const k in b){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&!(b[k] instanceof Function)){a[k]=a[k]||{};mg(a[k],b[k]);}else a[k]=b[k];}return a;};
  CH[id]=new Chart(el,{type,data,options:mg(base,extra||{})});
}
const LEG={plugins:{legend:{display:true,position:'top',align:'end'}}};
const PCT={scales:{y:{ticks:{callback:v=>v+'%'}}},plugins:{tooltip:{callbacks:{label:c=>` ${c.dataset.label}: ${c.raw==null?'—':String(c.raw).replace('.',',')+'%'}`}}}};
const palette=()=>['--c1','--c2','--c3','--c4','--c5','--c6','--c7'].map(css);
const alpha=(hex,a)=>{const h=hex.replace('#','');const n=parseInt(h.length===3?h.split('').map(x=>x+x).join(''):h,16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;};
function spark(vals,color){
  const v=vals.filter(x=>x!=null&&isFinite(x)); if(v.length<2)return'';
  const mn=Math.min(...v),mx=Math.max(...v),r=mx-mn||1,w=64,h=22;
  const pts=vals.map((x,i)=>x==null?null:[i/(vals.length-1)*w,h-2-(x-mn)/r*(h-4)]).filter(Boolean);
  const last=pts[pts.length-1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" points="${pts.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')}"/><circle cx="${last[0]}" cy="${last[1]}" r="2" fill="${color}"/></svg>`;
}
function delta(cur,prev,mode){
  if(prev==null||!isFinite(prev)||(mode!=='pp'&&!prev))return'<span class="flat">sin comparación</span>';
  if(mode==='pp'){const d=(cur-prev)*100;const c=d>0.05?'up':d<-0.05?'down':'flat';return`<span class="${c}">${d>0?'▲':d<0?'▼':'■'} ${Math.abs(d).toFixed(1).replace('.',',')} pp</span><span>vs año ant.</span>`;}
  const d=(cur-prev)/Math.abs(prev),c=d>0.0005?'up':d<-0.0005?'down':'flat';
  return`<span class="${c}">${d>0?'▲':d<0?'▼':'■'} ${p$(Math.abs(d))}</span><span>vs año ant.</span>`;
}
function kpi(label,value,d,sub,go,cls){return`<div class="kpi ${go?'click':''}" ${go?`data-go="${go}"`:''}><div class="kl">${label}</div><div class="kv ${cls||''}">${value}</div>${sub?`<div class="ks">${sub}</div>`:''}<div class="kd">${d||''}</div></div>`;}
const totals=rows=>({V:sumK(rows,'Ventas'),C:sumK(rows,'Costos_Venta'),UB:sumK(rows,'Util_Bruta'),G:sumK(rows,'Gastos_Adm'),EB:sumK(rows,'EBIT'),O:sumK(rows,'Otros_Gastos'),UN:sumK(rows,'Util_Neta'),P:sumK(rows,'Presupuestos'),T:sumK(rows,'Trabajos_Realizados'),NT:sumK(rows,'N_Trab'),n:rows.length});
const ratio=(a,b)=>b?a/b:null;

/* ================= Navegación ================= */
const VIEWS={
  resumen:{t:'Resumen',ic:'<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',f:1},
  ventas:{t:'Ventas',ic:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',f:1},
  resultados:{t:'Estado de resultados',ic:'<path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-7"/>',f:0},
  pres:{t:'Presupuestos',ic:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',f:0},
  partidas:{t:'Partidas',ic:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',f:1}
};
const GROUPS=[['ANÁLISIS',['resumen','ventas','resultados']],['OPERACIÓN',['pres','partidas']]];
let curView='resumen', presTab='ed';
function buildNav(){
  $('nav').innerHTML=GROUPS.map(([g,vs])=>`<div class="grp">${g}</div>`+vs.map(v=>`<a data-v="${v}" id="nav-${v}"><svg viewBox="0 0 24 24">${VIEWS[v].ic}</svg>${VIEWS[v].t}</a>`).join('')).join('');
  $('nav').querySelectorAll('a').forEach(a=>a.onclick=()=>{go(a.dataset.v);closeSide();});
}
function closeSide(){$('side').classList.remove('open');$('scrim').classList.remove('on');}
function go(v,tab){
  curView=v; if(v==='pres'&&tab)presTab=tab;
  document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
  $('pageTitle').textContent=VIEWS[v].t; $('perPop').classList.remove('on');
  refresh(); window.scrollTo(0,0);
}
function refresh(){
  const showPer=VIEWS[curView].f||(curView==='pres'&&presTab==='reg');
  $('per').style.visibility=showPer?'visible':'hidden';
  $('pageCrumb').textContent='';
  refreshBadge(); buildPicker();
  ({resumen:renderResumen,ventas:renderVentas,resultados:renderResultados,pres:renderPres,partidas:renderPartidas})[curView]();
  checkBackupWarn();
}
function refreshBadge(){const n=S.pres.filter(q=>q.estado==='Pendiente'||q.estado==='En Proceso').length;const b=$('bPend');if(b){b.textContent=n;b.style.display=n?'':'none';}}
function recalc(){buildModel();if(selKeys.size&&![...selKeys].some(k=>KEYS.includes(k)))applyPreset('last');refresh();}

/* ================= RESUMEN ================= */
function renderResumen(){
  const rows=gFin(), t=totals(rows), pvR=prevRows(rows), pv=totals(pvR), hasPv=pvR.length>0&&selKeys.size>0;
  const tr=trailing(12), trR=tr.map(finBy), c1=css('--c1'), c2=css('--c2');
  if(!rows.length){$('rKpis').innerHTML='<div class="card empty" style="grid-column:1/-1">Sin datos para el período seleccionado.</div>';$('rPnl').innerHTML='';return;}
  const mn=ratio(t.UN,t.V), mb=ratio(t.UB,t.V);
  const cv=ratio(t.T,t.P), cvP=ratio(pv.T,pv.P);
  $('rKpis').innerHTML=[
    kpi('Ventas',f$(t.V),hasPv?delta(t.V,pv.V):'',`${t.n} ${t.n===1?'mes':'meses'} · ${perLabel()}`,'ventas'),
    kpi('Utilidad neta',f$(t.UN),hasPv?delta(t.UN,pv.UN):'',`${p$(mn)} de las ventas`,'resultados',t.UN<0?'neg':''),
    kpi('Margen bruto',p$(mb),hasPv?delta(mb,ratio(pv.UB,pv.V),'pp'):'',`utilidad bruta ${f$(t.UB)}`,'resultados'),
    kpi('Conversión',p$(cv,0),hasPv&&cvP!=null?delta(cv,cvP,'pp'):'',`${t.T} de ${t.P} presupuestos realizados`,'pres')
  ].join('');
  $('rTrendSub').textContent=`últimos 12 meses a ${kLong(endKey())} · en color el período seleccionado`;
  mkChart('cTrend','bar',{labels:tr.map(kLabel),datasets:[
    {label:'Ventas',data:trR.map(r=>r.Ventas),backgroundColor:tr.map(k=>inSel({key:k})?c1:alpha(c1,.25)),borderRadius:4,maxBarThickness:40,order:2},
    {type:'line',label:'Utilidad neta',data:trR.map(r=>r.Util_Neta),borderColor:c2,backgroundColor:c2,borderWidth:2,pointRadius:3,tension:.3,order:1}]},LEG);
  $('rPnlSub').textContent=perLabel()+(hasPv?' · comparado con el mismo período del año anterior':'');
  const line=(lbl,cur,prv,cls,cost)=>{const vr=hasPv&&prv?(cost?(Math.abs(cur)-Math.abs(prv))/Math.abs(prv):(cur-prv)/Math.abs(prv)):null;const good=vr==null?null:(cost?vr<=0:vr>=0);
    return`<tr class="${cls||'it'}"><td>${lbl}</td><td>${f$(cur)}</td><td class="pc">${p$(ratio(cur,t.V))}</td>${hasPv?`<td class="pc">${f$(prv)}</td><td class="${vr==null?'pc':good?'up':'down'}">${vr==null?'—':(vr>=0?'+':'−')+p$(Math.abs(vr))}</td>`:''}</tr>`;};
  $('rPnl').innerHTML=`<thead><tr><th>Concepto</th><th>Período</th><th>% ventas</th>${hasPv?'<th>Año anterior</th><th>Variación</th>':''}</tr></thead><tbody>
    ${line('Ventas',t.V,pv.V,'st')}${line('Costos de venta',t.C,pv.C,'',1)}${line('Utilidad bruta',t.UB,pv.UB,'st')}${line('Gastos de administración y ventas',t.G,pv.G,'',1)}${line('Resultado operacional (EBIT)',t.EB,pv.EB,'st')}${line('Otros (leyes sociales, impuestos, financieros)',t.O,pv.O,'',1)}${line('Utilidad neta',t.UN,pv.UN,'fin')}</tbody>`;
}
function porCobrarList(){
  const cob=cobradoMap();
  return S.pres.filter(q=>q.estado==='Realizado').map(q=>{const n=num(q.folio),c=n!=null?(cob[n]||0):0;return{q,c,saldo:(+q.monto||0)-c};}).filter(x=>x.saldo>1000).sort((a,b)=>b.saldo-a.saldo);
}

/* ================= VENTAS ================= */
let cliLimit=15;
function renderVentas(){
  const rows=gFin(), t=totals(rows), pvR=prevRows(rows), pv=totals(pvR), hasPv=pvR.length>0, pal=palette(), c1=css('--c1');
  if(!rows.length){$('vKpis').innerHTML='<div class="card empty" style="grid-column:1/-1">Sin datos para el período seleccionado.</div>';return;}
  const tick=ratio(t.V,t.T), tickP=ratio(pv.V,pv.T), vpt=ratio(t.V,t.NT), vptP=ratio(pv.V,pv.NT);
  $('vKpis').innerHTML=[kpi('Ventas',f$(t.V),hasPv?delta(t.V,pv.V):'',`${t.n} ${t.n===1?'mes':'meses'}`),kpi('Trabajos',t.T,hasPv?delta(t.T,pv.T):'','autos entregados'),kpi('Ticket promedio',f$(tick),hasPv&&tickP?delta(tick,tickP):'','ventas / trabajos'),kpi('Venta x trabajador',f$(vpt),hasPv&&vptP?delta(vpt,vptP):'','promedio mensual'),kpi('Promedio mensual',f$(t.V/t.n),'',`${t.n} ${t.n===1?'mes':'meses'}`)].join('');
  // comparativo
  const ks=selList().length>=3?selList():trailing(12);
  $('vCmpSub').textContent=selList().length>=3?perLabel():`últimos 12 meses a ${kLong(endKey())}`;
  mkChart('cVcmp','bar',{labels:ks.map(kLabel),datasets:[{label:'Año anterior',data:ks.map(k=>(finBy(prevK(k))||{}).Ventas??null),backgroundColor:alpha(css('--c7'),.4),borderRadius:4,maxBarThickness:30},{label:'Período',data:ks.map(k=>finBy(k).Ventas),backgroundColor:c1,borderRadius:4,maxBarThickness:30}]},LEG);
  // categorías (barras horizontales)
  const cm={};gCat().forEach(r=>cm[r.Categoria]=(cm[r.Categoria]||0)+r.Venta_Cat);
  const cs=Object.entries(cm).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]), tot=cs.reduce((a,x)=>a+x[1],0);
  $('vCatSub').textContent=perLabel();
  const catPal=[css('--c1'),css('--c2'),css('--c5'),css('--c3'),css('--c4'),css('--c6'),'#c2a3e0','#7fc8a9','#e0a3a3',css('--c7')];
  $('catBox').style.height=Math.max(160,cs.length*30+40)+'px';
  mkChart('cCatBar','bar',{labels:cs.map(x=>x[0]),datasets:[{label:'Ventas',data:cs.map(x=>x[1]),backgroundColor:cs.map((_,i)=>catPal[i%catPal.length]),borderRadius:5,barPercentage:.75,categoryPercentage:.85}]},
    {indexAxis:'y',interaction:{mode:'nearest',axis:'y',intersect:false},plugins:{tooltip:{callbacks:{label:c=>` ${f$(c.raw)} · ${p$(c.raw/tot)}`}}},scales:{x:{grid:{color:css('--line')},ticks:{maxTicksLimit:5,callback:v=>fM(v)}},y:{grid:{display:false},ticks:{autoSkip:false,color:css('--ink-dim'),font:{size:12},callback:function(v){return this.getLabelForValue(v);}}}}});
  // clientes
  const q=_strip($('vCliSearch').value), cl={};
  S.partidas.filter(p=>p.cat==='Ingresos por Ventas'&&p.src!=='resumen'&&(p.cli||'').trim()&&inSelDate(p.fecha)).forEach(p=>{const nm=p.cli.trim();const k=_strip(nm);cl[k]=cl[k]||{n:nm,v:0,c:0,u:'',pres:new Set()};cl[k].v+=p.monto;cl[k].c++;if(p.fecha>cl[k].u)cl[k].u=p.fecha;if(p.npres!=null)cl[k].pres.add(p.npres);});
  const all=Object.values(cl).sort((a,b)=>b.v-a.v), totC=all.reduce((s,c)=>s+c.v,0), list=all.filter(c=>!q||_strip(c.n).includes(q)), mx=all.length?all[0].v:1;
  $('vCliSub').textContent=all.length?`${all.length} clientes · ${perLabel()}`:'';
  $('vCliTable').innerHTML=all.length?`<thead><tr><th class="rank">#</th><th>Cliente</th><th class="r">Trabajos</th><th class="r">Cobros</th><th class="r">Ventas</th><th class="r">% del total</th><th style="width:22%"></th><th>Último cobro</th></tr></thead><tbody>${list.slice(0,cliLimit).map(c=>`<tr><td class="rank">${all.indexOf(c)+1}</td><td><div class="namecell" style="padding:0"><span class="av">${esc(initials(c.n))}</span>${esc(c.n)}</div></td><td class="r">${c.pres.size||'—'}</td><td class="r mut">${c.c}</td><td class="r b">${f$(c.v)}</td><td class="r mut">${p$(c.v/totC)}</td><td><div class="bar"><i style="width:${Math.max(c.v,0)/mx*100}%"></i></div></td><td class="mut">${fdate(c.u)}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">El detalle de ventas por cliente existe desde abril 2026 (se arma con las Partidas). Elige un período desde abril 2026.</td></tr></tbody>';
  $('vCliMoreBox').style.display=list.length>cliLimit?'':'none';$('vCliMore').textContent=`Ver más (${list.length-cliLimit})`;
}

/* ================= RESULTADOS ================= */
let plYear=null;
const TIPOS=['Ingresos por Ventas','Costos de Venta','Gastos Adm. y Ventas','Otros'];
const TIPO_LBL={'Ingresos por Ventas':'Ingresos por ventas','Costos de Venta':'Costos de venta','Gastos Adm. y Ventas':'Gastos de administración y ventas','Otros':'Otros (leyes sociales, impuestos, financieros)'};
function renderResultados(){
  const years=[...new Set(KEYS.map(k=>+k.slice(0,4)))].sort();
  if(!plYear||!years.includes(plYear))plYear=years[years.length-1];
  $('plYears').innerHTML=years.map(y=>`<button data-y="${y}" class="${y===plYear?'on':''}">${y}</button>`).join('');
  $('plYears').querySelectorAll('button').forEach(b=>b.onclick=()=>{plYear=+b.dataset.y;renderResultados();});
  const det=DET.filter(r=>r['Año']===plYear&&r.Monto!==0), keys=[...new Set(det.map(r=>r.key))].sort();
  if(!det.length){$('plBody').innerHTML='<div class="empty">Sin datos para '+plYear+'.</div>';return;}
  const cols=keys.map(k=>({label:MES3[+k.slice(5)-1],rows:det.filter(r=>r.key===k)})).concat([{label:'Total '+plYear,rows:det,tot:true}]);
  const sT=(c,t,s)=>c.rows.filter(r=>r.Tipo===t&&(s==null||r.Sub===s)).reduce((a,r)=>a+r.Monto,0);
  const cell=(v,c)=>`<td class="${c.tot?'tot':''} ${v<0?'neg':''}">${v?f$(v):'<span class="hint">—</span>'}</td>`;
  const T=cols.map(c=>({I:sT(c,TIPOS[0]),C:sT(c,TIPOS[1]),G:sT(c,TIPOS[2]),O:sT(c,TIPOS[3])}));
  let h=`<table class="pl"><thead><tr><th>Concepto</th>${cols.map(c=>`<th class="${c.tot?'tot':''}">${c.label}</th>`).join('')}</tr></thead><tbody>`;
  const st=(l,arr)=>`<tr class="st"><td>${l}</td>${cols.map((c,i)=>cell(arr[i],c)).join('')}</tr><tr class="pct"><td>Margen sobre ventas</td>${cols.map((c,i)=>`<td class="${c.tot?'tot':''}">${p$(ratio(arr[i],T[i].I))}</td>`).join('')}</tr>`;
  TIPOS.forEach((t,ti)=>{
    const tots=cols.map(c=>sT(c,t)); if(!tots.some(v=>v))return;
    h+=`<tr class="sec" data-g="g${ti}"><td>${TIPO_LBL[t]}</td>${cols.map((c,i)=>cell(tots[i],c)).join('')}</tr>`;
    [...new Set(det.filter(r=>r.Tipo===t).map(r=>r.Sub))].map(s=>({s,v:cols.map(c=>sT(c,t,s))})).filter(x=>x.v.some(v=>v)).sort((a,b)=>Math.abs(b.v[b.v.length-1])-Math.abs(a.v[a.v.length-1]))
      .forEach(x=>{h+=`<tr class="sub g${ti}"><td>${esc(x.s)}</td>${cols.map((c,i)=>cell(x.v[i],c)).join('')}</tr>`;});
    if(ti===1)h+=st('Utilidad bruta',T.map(x=>x.I+x.C));
    if(ti===2)h+=st('Resultado operacional (EBIT)',T.map(x=>x.I+x.C+x.G));
    if(ti===3)h+=st('Utilidad neta',T.map(x=>x.I+x.C+x.G+x.O));
  });
  $('plBody').innerHTML=h+'</tbody></table>';
  $('plBody').querySelectorAll('tr.sec').forEach(tr=>tr.onclick=()=>{tr.classList.toggle('open');$('plBody').querySelectorAll('tr.sub.'+tr.dataset.g).forEach(s=>s.classList.toggle('open'));});
  renderCost();
}

/* ===== Selectores propios: mes o año ===== */
let costPer=null, donPer=null, costMode='sub', costOpen=new Set();
function perOptions(sel){
  const yrs=[...new Set(KEYS.map(k=>k.slice(0,4)))].sort().reverse();
  return yrs.map(y=>`<optgroup label="${y}"><option value="${y}"${sel===y?' selected':''}>Año ${y} completo</option>${KEYS.filter(k=>k.startsWith(y)).reverse().map(k=>`<option value="${k}"${sel===k?' selected':''}>${MNOM[+k.slice(5)-1]} ${y}</option>`).join('')}</optgroup>`).join('');
}
const perMatch=(per,key)=>per.length===4?key.startsWith(per):key===per;
const perName=per=>per.length===4?'Año '+per:MNOM[+per.slice(5)-1]+' '+per.slice(0,4);
const perPrev=per=>per.length===4?String(+per-1):prevK(per);
function renderCost(){
  if(!costPer||!KEYS.some(k=>perMatch(costPer,k)))costPer=KEYS[KEYS.length-1];
  $('costPer').innerHTML=perOptions(costPer);$('costPer').onchange=()=>{costPer=$('costPer').value;costOpen.clear();renderCost();};
  $('costMode').querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.m===costMode);b.onclick=()=>{costMode=b.dataset.m;costOpen.clear();renderCost();};});
  const det=DET.filter(r=>perMatch(costPer,r.key)), V=det.filter(r=>r.Tipo===TIPOS[0]).reduce((a,r)=>a+r.Monto,0);
  const egr=det.filter(r=>r.Tipo!==TIPOS[0]&&r.Monto<0), tot=egr.reduce((a,r)=>a-r.Monto,0);
  const pv=DET.filter(r=>perMatch(perPrev(costPer),r.key)&&r.Tipo!==TIPOS[0]&&r.Monto<0), totP=pv.reduce((a,r)=>a-r.Monto,0);
  const parts=S.partidas.filter(p=>p.monto<0&&p.src!=='resumen'&&perMatch(costPer,ymOf(p.fecha)));
  const hasProv=parts.length>0;
  const sumT=t=>egr.filter(r=>r.Tipo===t).reduce((a,r)=>a-r.Monto,0);
  $('costSub').textContent=perName(costPer);
  const vr=totP?(tot-totP)/totP:null;
  $('costKpis').innerHTML=[['Total costos y gastos',f$(tot),''],['% sobre ventas',p$(ratio(tot,V)),''],['vs mismo período año ant.',vr==null?'—':`<span class="${vr<=0?'up':'down'}">${vr>=0?'▲ +':'▼ −'}${p$(Math.abs(vr))}</span>`,totP?`<span>antes ${f$(totP)}</span>`:'']]
    .map(([l,v,d])=>`<div><div class="l">${l}</div><div class="v">${v}</div>${d?`<div class="kd">${d}</div>`:''}</div>`).join('');
  const tl=t=>t==='Costos de Venta'?'costo':t==='Otros'?'otros':'gasto';
  const bar=(v,mx)=>`<div class="bar"><i style="width:${v/mx*100}%;background:${css('--c5')}"></i></div>`;
  let rows=[];
  if(costMode==='sub'){
    const cm={};egr.forEach(r=>{const k=r.Sub+'|'+r.Tipo;cm[k]=(cm[k]||0)-r.Monto;});
    const pm={};pv.forEach(r=>{const k=r.Sub+'|'+r.Tipo;pm[k]=(pm[k]||0)-r.Monto;});
    const cs=Object.entries(cm).sort((a,b)=>b[1]-a[1]), mx=cs.length?cs[0][1]:1;
    rows=cs.map(([k,v])=>{const [s,tp]=k.split('|');const open=costOpen.has(k);const pr=pm[k];const vr=pr?(v-pr)/pr:null;
      let h=`<tr class="${hasProv?'exp':''} ${open?'open':''}" data-k="${esc(k)}"><td>${hasProv?'<span class="car">▸</span>':''}${esc(s)} <span class="hint">· ${tl(tp)}</span></td><td class="r b">${f$(v)}</td><td class="r mut">${p$(ratio(v,tot))}</td><td class="r mut">${p$(ratio(v,V))}</td><td class="r ${vr==null?'mut':vr<=0?'up':'down'}">${vr==null?'—':(vr>=0?'+':'−')+p$(Math.abs(vr))}</td><td style="width:22%">${bar(v,mx)}</td></tr>`;
      if(open){const pp={};parts.filter(p=>p.sub===s&&p.cat===tp).forEach(p=>{const n=(p.cli||'').trim()||'(sin proveedor)';pp[n]=pp[n]||{v:0,c:0};pp[n].v-=p.monto;pp[n].c++;});
        Object.entries(pp).sort((a,b)=>b[1].v-a[1].v).forEach(([n,o])=>{h+=`<tr class="prov"><td>${esc(n)} <span class="hint">· ${o.c} mov.</span></td><td class="r">${f$(o.v)}</td><td class="r mut">${p$(o.v/v)} de la partida</td><td></td><td></td><td></td></tr>`;});}
      return h;});
    $('costTable').innerHTML=`<table class="t"><thead><tr><th>Partida</th><th class="r">Monto</th><th class="r">% del total</th><th class="r">% ventas</th><th class="r">vs año ant.</th><th></th></tr></thead><tbody>${rows.join('')||'<tr><td class="empty" colspan="6">Sin costos en el período.</td></tr>'}</tbody></table>`+(hasProv?'':`<div class="hint" style="padding:10px 16px">El detalle por proveedor existe desde abril 2026 (se arma con las Partidas).</div>`);
    $('costTable').querySelectorAll('tr.exp').forEach(tr=>tr.onclick=()=>{const k=tr.dataset.k;costOpen.has(k)?costOpen.delete(k):costOpen.add(k);renderCost();});
  }else{
    if(!hasProv){$('costTable').innerHTML='<div class="empty">El detalle por proveedor existe desde abril 2026 (se arma con las Partidas). Elige un mes o año desde abril 2026.</div>';return;}
    const pp={};parts.forEach(p=>{const n=(p.cli||'').trim()||'(sin proveedor)';const k=_strip(n);pp[k]=pp[k]||{n,v:0,c:0,subs:{}};pp[k].v-=p.monto;pp[k].c++;pp[k].subs[p.sub]=(pp[k].subs[p.sub]||0)-p.monto;});
    const ls=Object.values(pp).sort((a,b)=>b.v-a.v), mx=ls.length?ls[0].v:1, tP=ls.reduce((a,x)=>a+x.v,0);
    $('costTable').innerHTML=`<table class="t"><thead><tr><th>Proveedor / persona</th><th>Partidas</th><th class="r">Mov.</th><th class="r">Monto</th><th class="r">% del total</th><th></th></tr></thead><tbody>${ls.map(x=>`<tr><td class="b">${esc(x.n)}</td><td class="mut">${Object.entries(x.subs).sort((a,b)=>b[1]-a[1]).map(e=>esc(e[0])).join(', ')}</td><td class="r mut">${x.c}</td><td class="r b">${f$(x.v)}</td><td class="r mut">${p$(x.v/tP)}</td><td style="width:20%">${bar(x.v,mx)}</td></tr>`).join('')}</tbody></table>`;
  }
}
function renderDon(){
  if(!donPer||!KEYS.some(k=>perMatch(donPer,k)))donPer=KEYS[KEYS.length-1];
  $('donPer').innerHTML=perOptions(donPer);$('donPer').onchange=()=>{donPer=$('donPer').value;renderDon();};
  const rs=FIN.filter(r=>perMatch(donPer,r.key)), P=sumK(rs,'Presupuestos'), R=sumK(rs,'Trabajos_Realizados'), cv=ratio(R,P);
  const ks=new Set(rs.map(r=>prevK(r.key))), pr=FIN.filter(r=>ks.has(r.key)), cvP=ratio(sumK(pr,'Trabajos_Realizados'),sumK(pr,'Presupuestos'));
  $('donPct').textContent=p$(cv,0);$('donR').textContent=R.toLocaleString('es-CL');$('donP').textContent=P.toLocaleString('es-CL');$('donN').textContent=Math.max(P-R,0).toLocaleString('es-CL');
  $('donCmp').innerHTML=cvP!=null?delta(cv,cvP,'pp'):'';
  mkChart('cDon','doughnut',{labels:['Realizados','No realizados'],datasets:[{data:[R,Math.max(P-R,0)],backgroundColor:[css('--c1'),css('--line-2')],borderWidth:0,cutout:'76%'}]},{scales:{x:{display:false},y:{display:false}},interaction:{mode:'nearest'},plugins:{tooltip:{callbacks:{label:c=>` ${c.label}: ${c.raw}`}}}});
}

/* ================= Cobros ================= */
function cobradoMap(){const m={};S.partidas.forEach(p=>{if(p.cat==='Ingresos por Ventas'&&p.npres!=null&&p.npres!==''){const n=num(p.npres);if(n!=null)m[n]=(m[n]||0)+(+p.monto||0);}});return m;}

/* ================= PRESUPUESTOS ================= */
let presSt='';
const initials=s=>(s||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const waLink=f=>{let d=String(f||'').replace(/\D/g,'');if(!d)return'';if(d.length===9)d='56'+d;else if(d.length===8)d='569'+d;return'https://wa.me/'+d;};
function renderPres(){
  $('presTabs').querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.t===presTab);b.onclick=()=>{presTab=b.dataset.t;refresh();};});
  $('presEditor').style.display=presTab==='ed'?'':'none'; $('presList').style.display=presTab==='reg'?'':'none'; $('edTop').style.display=presTab==='ed'?'flex':'none';
  if(presTab==='ed'){updateBanner();return;}
  $('edBanner').textContent='';
  const txt=_strip($('presSearch').value);
  const base=S.pres.filter(q=>inSelDate(q.fecha)&&(!txt||_strip([q.cliente,q.fono,q.patente,q.folio,q.marca,q.modelo].join(' ')).includes(txt)));
  const tabs=[['','Todos'],['Pendiente','Pendientes'],['En Proceso','En proceso'],['Realizado','Realizados'],['Rechazado','Rechazados']];
  $('presStTabs').innerHTML=tabs.map(([k,l])=>`<button data-s="${k}" class="${presSt===k?'on':''}">${l}<span class="n">${k?base.filter(q=>q.estado===k).length:base.length}</span></button>`).join('');
  $('presStTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{presSt=b.dataset.s;renderPres();});
  const cob=cobradoMap();
  const rows=base.filter(q=>!presSt||q.estado===presSt).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(num(b.folio)||0)-(num(a.folio)||0));
  $('presCount').textContent=`${rows.length} presupuestos`;
  $('presTable').innerHTML=`<thead><tr><th>${IC.user}Cliente</th><th>${IC.hash}N°</th><th>${IC.cal}Fecha</th><th>${IC.phone}Teléfono</th><th>${IC.car}Vehículo</th><th>${IC.tag}Patente</th><th class="r">${IC.money}Monto</th><th>${IC.circle}Estado</th><th class="r">${IC.money}Cobrado</th><th></th></tr></thead><tbody>${rows.map(q=>{
    const n=num(q.folio),c=n!=null?(cob[n]||0):0,wa=waLink(q.fono);
    return`<tr><td><div class="namecell"><span class="av">${esc(initials(q.cliente))}</span>${esc(q.cliente||'Sin nombre')}</div></td><td class="tx">${esc(q.folio)}</td><td class="tx">${fdate(q.fecha)}</td><td class="tx">${esc(q.fono||'—')}</td><td class="tx" style="color:var(--ink-dim)">${esc([q.marca,q.modelo,q.anio].filter(Boolean).join(' ')||'—')}</td><td class="tx">${esc(q.patente||'')}</td><td class="r tx" style="font-weight:600">${f$(q.monto)}</td>
      <td><select class="cell st ${q.estado.replace(' ','-')}" data-uid="${q.uid}">${ESTADOS.map(s=>`<option${s===q.estado?' selected':''}>${s}</option>`).join('')}</select></td>
      <td class="r tx">${c?f$(c):'<span style="color:var(--ink-faint)">—</span>'}</td>
      <td><div class="acts"><button class="btn-primary" data-open="${q.uid}">Abrir</button>${wa?`<a class="btn" href="${wa}" target="_blank" rel="noopener" style="text-decoration:none;padding:6px 12px;font-size:12.5px;border-radius:8px">WhatsApp</a>`:''}<button class="del" data-del="${q.uid}" title="Eliminar">🗑</button></div></td></tr>`;}).join('')||'<tr><td colspan="10" class="empty">Sin presupuestos para el período y filtro elegidos.</td></tr>'}</tbody>`;
  $('presTable').querySelectorAll('select.st').forEach(s=>s.onchange=()=>{const q=S.pres.find(x=>x.uid===s.dataset.uid);q.estado=s.value;if((s.value==='Realizado'||s.value==='Rechazado')&&!q.cierre)q.cierre=new Date().toISOString().slice(0,10);lsSet('pres',S.pres);touch();buildModel();refreshBadge();s.className='cell st '+s.value.replace(' ','-');toast('Estado actualizado');});
  $('presTable').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openQuote(b.dataset.open));
  $('presTable').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(confirm('¿Eliminar este presupuesto?')){S.pres=S.pres.filter(x=>x.uid!==b.dataset.del);lsSet('pres',S.pres);touch();recalc();}});
  const sumM=a=>a.reduce((s,q)=>s+(+q.monto||0),0), real=base.filter(q=>q.estado==='Realizado');
  $('presSum').innerHTML=`<span>Presupuestado <b>${f$(sumM(rows))}</b></span><span>Aceptado (realizados) <b>${f$(sumM(real))}</b></span><span>Conversión <b>${p$(ratio(real.length,base.length),0)}</b></span>`;
}
let loadTab='pres';
function openLoad(tab){loadTab=tab||loadTab;$('loadOverlay').classList.add('on');$('loadSearch').value='';renderLoad();setTimeout(()=>$('loadSearch').focus(),50);}
function clientsFromQuotes(){
  const m=new Map();
  S.pres.forEach(q=>{const nm=(q.cliente||'').trim();if(!nm)return;const k=_strip(nm);let c=m.get(k);
    if(!c){c={cliente:nm,fono:'',mail:'',contacto:'',autos:new Map(),n:0,ultimo:''};m.set(k,c);}
    c.n++;const newer=(q.fecha||'')>=c.ultimo;if(newer)c.ultimo=q.fecha||'';
    ['fono','mail','contacto'].forEach(f=>{if(q[f]&&(newer||!c[f]))c[f]=q[f];});
    const pat=(q.patente||'').toUpperCase().replace(/[^A-Z0-9]/g,'');const ak=pat||_strip([q.marca,q.modelo].join(' '));if(!ak)return;
    const a=c.autos.get(ak)||{patente:'',marca:'',modelo:'',anio:'',color:'',ultimo:''};
    const nw=(q.fecha||'')>=a.ultimo;['patente','marca','modelo','anio','color'].forEach(f=>{if(q[f]&&(nw||!a[f]))a[f]=q[f];});if(nw)a.ultimo=q.fecha||'';
    c.autos.set(ak,a);});
  return[...m.values()].sort((a,b)=>b.ultimo.localeCompare(a.ultimo));
}
function renderLoad(){
  $('loadTabs').querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.t===loadTab);b.onclick=()=>{loadTab=b.dataset.t;renderLoad();$('loadSearch').focus();};});
  $('loadSearch').placeholder=loadTab==='pres'?'Buscar presupuesto por cliente, patente, teléfono o N°':'Buscar cliente por nombre, teléfono o patente';
  const t=_strip($('loadSearch').value);
  if(loadTab==='pres'){
    const qs=S.pres.filter(q=>!t||_strip([q.cliente,q.patente,q.folio,q.marca,q.modelo,q.fono].join(' ')).includes(t)).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.savedAt||0)-(a.savedAt||0));
    $('loadList').innerHTML=qs.slice(0,200).map(q=>{const full=(q.sections||[]).length>0;return`<div class="saved-item"><span class="av">${esc(initials(q.cliente))}</span><div class="meta"><div class="t">${esc(q.cliente||'Sin cliente')} · N° ${esc(q.folio)}</div><div class="s">${fdate(q.fecha)} · ${esc([q.marca,q.modelo,q.patente].filter(Boolean).join(' ')||'—')} · ${f$(q.monto)}${full?'':' · <i>solo registro</i>'}</div></div><span class="st-chip st-${q.estado.replace(' ','-')}">${q.estado}</span><button class="btn-primary" data-op="${q.uid}">Abrir</button></div>`;}).join('')||'<div class="empty">Sin resultados.</div>';
    $('loadList').querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{$('loadOverlay').classList.remove('on');openQuote(b.dataset.op);});
    $('loadHint').textContent='"Solo registro" = viene de la planilla, sin detalle de partidas: ábrelo para completarlo.';
  }else{
    const cs=clientsFromQuotes().filter(c=>!t||_strip([c.cliente,c.fono,...[...c.autos.values()].map(a=>a.patente)].join(' ')).includes(t));
    $('loadList').innerHTML=cs.slice(0,200).map((c,i)=>{const autos=[...c.autos.values()];return`<div class="cli-item"><div class="saved-item" style="border:none"><span class="av">${esc(initials(c.cliente))}</span><div class="meta"><div class="t">${esc(c.cliente)}</div><div class="s">${esc(c.fono||'sin teléfono')}${c.mail?' · '+esc(c.mail):''} · ${c.n} presupuesto${c.n>1?'s':''}</div></div>${autos.length?'':`<button class="btn-primary" data-ci="${i}" data-ai="-1">Usar cliente</button>`}</div>
      ${autos.length?`<div class="autos">${autos.map((a,ai)=>`<button class="auto" data-ci="${i}" data-ai="${ai}">${IC.car}<span><b>${esc(a.patente||'sin patente')}</b> ${esc([a.marca,a.modelo,a.anio].filter(Boolean).join(' '))}${a.color?' · '+esc(a.color):''}</span></button>`).join('')}<button class="auto new" data-ci="${i}" data-ai="-1">+ Otro vehículo</button></div>`:''}</div>`;}).join('')||'<div class="empty">Sin resultados.</div>';
    $('loadList').querySelectorAll('[data-ci]').forEach(b=>b.onclick=()=>{const c=cs[+b.dataset.ci],ai=+b.dataset.ai;useClient(c,ai>=0?[...c.autos.values()][ai]:null);});
    $('loadHint').textContent='Elige el vehículo: se crea un presupuesto nuevo con los datos del cliente y del auto. Solo aparecen clientes de presupuestos (no proveedores ni trabajadores).';
  }
}
function useClient(c,a){
  $('loadOverlay').classList.remove('on');resetQuote();
  $('f_cliente').value=c.cliente;$('f_fono').value=c.fono||'';$('f_mail').value=c.mail||'';$('f_contacto').value=c.contacto||'';
  if(a){$('f_patente').value=a.patente||'';$('f_marca').value=a.marca||'';updateModelos();$('f_modelo').value=a.modelo||'';$('f_anio').value=a.anio||'';$('f_color').value=a.color||'';}
  go('pres','ed');updateBanner();toast(a?`Cliente y vehículo ${a.patente||''} cargados`:'Cliente cargado');
}
function updateBanner(){
  const q=S.pres.find(x=>x.uid===currentUid);
  $('edBanner').innerHTML=q?`Editando <b>N° ${esc(q.folio)}</b> · ${esc(q.cliente||'')} · guardado ${q.savedAt?new Date(q.savedAt).toLocaleString('es-CL'):'(del Excel)'}`:'Nuevo presupuesto · sin guardar';
}
function fillDatalists(){
  const cl=[...new Set(S.pres.map(q=>(q.cliente||'').trim()).concat(S.partidas.map(p=>(p.cli||'').trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  $('dl_clientes').innerHTML=cl.map(c=>`<option value="${esc(c)}">`).join('');
  $('dl_npres').innerHTML=S.pres.slice().sort((a,b)=>(num(b.folio)||0)-(num(a.folio)||0)).slice(0,300).map(q=>`<option value="${num(q.folio)}">${esc(q.cliente||'')} · ${esc(q.patente||'')}</option>`).join('');
}

/* --- motor del editor (sistema de presupuestos original) --- */
const CAR_DATA={
"Alfa Romeo":["Giulia","Giulietta","Stelvio","Tonale","MiTo","Junior"],
"Audi":["A1","A3","A4","A5","A6","A7","A8","Q2","Q3","Q4 e-tron","Q5","Q7","Q8","TT","R8","e-tron","RS3","RS6","S3"],
"BAIC":["X25","X35","X55","X7","BJ40","U5","Senova","Beijing X7"],
"BMW":["Serie 1","Serie 2","Serie 3","Serie 4","Serie 5","Serie 7","Serie 8","X1","X2","X3","X4","X5","X6","X7","Z4","i3","i4","iX","M3","M4","M5"],
"BYD":["Dolphin","Seal","Song","Yuan Plus","Han","Tang","Atto 3","Shark","King","Song Pro","Yuan Up"],
"Cadillac":["Escalade","XT4","XT5","XT6","CT4","CT5"],
"Changan":["Alsvin","Eado","CS15","CS35 Plus","CS55 Plus","CS75 Plus","Hunter","UNI-T","UNI-K","UNI-V"],
"Chery":["QQ","Tiggo 2","Tiggo 2 Pro","Tiggo 4","Tiggo 4 Pro","Tiggo 7 Pro","Tiggo 8 Pro","Arrizo 5","Arrizo 6","Fulwin","Omoda 5"],
"Chevrolet":["Spark","Sail","Onix","Onix Plus","Cavalier","Cruze","Malibu","Groove","Tracker","Captiva","Equinox","Trailblazer","Blazer","Traverse","Tahoe","Suburban","Montana","Colorado","S10","Silverado","N300","N400","Camaro","Corvette"],
"Chrysler":["300C","Pacifica","Town & Country"],
"Citroën":["C3","C3 Aircross","C4","C4 Cactus","C4 X","C5 Aircross","Berlingo","Jumpy","Jumper","C-Elysée"],
"Daihatsu":["Terios","Bego","Gran Max","Sirion"],
"Dodge":["Attitude","Journey","Durango","Charger","Challenger","Ram 700"],
"DFSK":["Glory 500","Glory 580","C31","C32","K01","Fengon 500","Fengon 580"],
"Fiat":["Mobi","Argo","Cronos","Pulse","Fastback","Strada","Toro","Ducato","Uno","Palio","500","Fiorino"],
"Ford":["Ka","Fiesta","Focus","Escort","EcoSport","Escape","Kuga","Edge","Territory","Explorer","Bronco","Bronco Sport","Ranger","Maverick","F-150","F-250","Mustang","Transit","Everest"],
"Foton":["Tunland","Terracota","View","Aumark","Toplander","Sauvana"],
"Geely":["Coolray","Azkarra","Emgrand","GX3 Pro","Okavango","Starray","Monjaro","Cityray"],
"GWM":["Wingle 5","Wingle 7","Poer","Ora 03","Jolion","Haval H6","Tank 300","Tank 500","Steed"],
"Haval":["H2","H6","Jolion","Dargo","Tank 300","Tank 500","H9"],
"Honda":["Fit","City","Civic","Accord","HR-V","CR-V","BR-V","WR-V","Pilot","Ridgeline"],
"Hyundai":["Grand i10","Accent","HB20","Elantra","i20","i30","Sonata","Venue","Creta","Bayon","Tucson","Santa Fe","Kona","Palisade","Porter","H1","Staria","Ioniq 5"],
"Isuzu":["D-Max","MU-X"],
"JAC":["S2","S3","S4","S7","JS2","JS4","JS6","T6","T8","T9","Sunray","E10X"],
"Jaguar":["XE","XF","XJ","E-Pace","F-Pace","I-Pace","F-Type"],
"Jeep":["Renegade","Compass","Cherokee","Grand Cherokee","Wrangler","Gladiator","Commander","Wagoneer","Avenger"],
"Jetour":["X70","X70 Plus","X90","Dashing","T2"],
"Kia":["Morning","Picanto","Rio","K3","Cerato","K5","Soul","Stonic","Seltos","Sportage","Sorento","Carnival","Niro","Frontier","EV5","EV6"],
"Land Rover":["Defender","Discovery","Discovery Sport","Range Rover","Range Rover Sport","Range Rover Evoque","Range Rover Velar","Freelander"],
"Lexus":["IS","ES","LS","UX","NX","RX","GX","LX","LC","RC","RZ"],
"Mahindra":["Pik Up","Scorpio","XUV500","XUV700","KUV100"],
"Maxus":["T60","T90","D90","G10","V80","Deliver 9"],
"Mazda":["Mazda 2","Mazda 3","Mazda 6","CX-3","CX-30","CX-5","CX-60","CX-9","CX-90","BT-50","MX-5"],
"Mercedes-Benz":["Clase A","Clase B","Clase C","Clase E","Clase S","CLA","CLS","GLA","GLB","GLC","GLE","GLS","Clase G","Sprinter","Vito","Citan"],
"MG":["MG3","MG5","MG6","ZS","ZST","HS","RX5","RX8","One","GT","MG4"],
"Mini":["Cooper","Countryman","Clubman","Paceman"],
"Mitsubishi":["Mirage","Attrage","Lancer","ASX","Eclipse Cross","Outlander","Montero","Montero Sport","L200","Xpander","Pajero"],
"Nissan":["March","Versa","Sentra","Note","Almera","Tiida","Kicks","Qashqai","X-Trail","Murano","Pathfinder","Juke","Navara","Frontier","NP300","Terra","Patrol","Leaf"],
"Opel":["Corsa","Astra","Mokka","Grandland","Crossland","Combo","Zafira"],
"Peugeot":["208","2008","301","308","408","3008","5008","Partner","Rifter","Landtrek","Expert","508","206","207","307"],
"Porsche":["911","718 Boxster","718 Cayman","944","928","968","Panamera","Macan","Cayenne","Taycan"],
"RAM":["700","1000","1200","1500","2500","3500","Rampage"],
"Renault":["Kwid","Sandero","Logan","Stepway","Duster","Oroch","Captur","Koleos","Kangoo","Kardian","Megane","Clio","Alaskan","Trafic","Fluence"],
"Skoda":["Fabia","Rapid","Octavia","Superb","Kamiq","Karoq","Kodiaq","Scala"],
"Ssangyong":["Tivoli","Korando","Rexton","Musso","Torres","Actyon","Kyron","Rodius"],
"Subaru":["Impreza","WRX","Legacy","XV","Crosstrek","Forester","Outback","Ascent","BRZ"],
"Suzuki":["Alto","Celerio","Swift","Baleno","Ciaz","Dzire","S-Presso","Ignis","Fronx","Vitara","Grand Vitara","S-Cross","Jimny","XL7","Ertiga"],
"Tesla":["Model 3","Model Y","Model S","Model X"],
"Toyota":["Yaris","Yaris Cross","Corolla","Corolla Cross","RAV4","Hilux","Land Cruiser","Land Cruiser Prado","4Runner","Tacoma","Fortuner","C-HR","Camry","Highlander","Rush","Prius","Etios","Avanza","Hiace","Raize"],
"Volkswagen":["Gol","Polo","Virtus","Vento","Voyage","Jetta","Passat","T-Cross","Nivus","Taos","Tiguan","Touareg","Amarok","Saveiro","Golf","Up"],
"Volvo":["XC40","XC60","XC90","S60","S90","V60","V90","EX30","EX90","C40"]
};
const BRANDS=Object.keys(CAR_DATA).sort((a,b)=>a.localeCompare(b,'es'));
function fillMarcas(){$('dl_marcas').innerHTML=BRANDS.map(b=>`<option value="${b}"></option>`).join('');}
function fillYears(){let o='';for(let y=2027;y>=1930;y--)o+=`<option value="${y}"></option>`;$('dl_anios').innerHTML=o;}
function updateModelos(){
  const b=($('f_marca').value||'').trim().toLowerCase();
  const key=BRANDS.find(x=>x.toLowerCase()===b);
  const models=key?CAR_DATA[key]:[];
  $('dl_modelos').innerHTML=models.map(m=>`<option value="${m}"></option>`).join('');
}


function defaultSections(){return [
  {id:sid(),title:'CAMBIAR',note:'',items:[],global:0},
  {id:sid(),title:'DESABOLLAR / CUADRAR / AJUSTAR',note:'',items:[],global:0},
  {id:sid(),title:'PINTURA PARTES AFECTADAS POLIURETANO GLASURIT HORNO',note:'',items:[],global:0},
  {id:sid(),title:'REPARACIONES PLÁSTICAS',note:'',items:[],global:0},
  {id:sid(),title:'DESMONTAR Y MONTAR ACCESORIOS',note:'',items:[],global:0},
  {id:sid(),title:'REPUESTOS',note:'',items:[],global:0},
];}
const DEFAULT_NOTES=
`1. Los precios mencionados NO INCLUYEN IVA.
2. Los precios de los repuestos están sujetos a variaciones.
3. Cualquier repuesto y/o mano de obra no mencionada será considerada ADICIONAL.
4. El presente presupuesto tiene una validez de 15 días.`;
const DEFAULT_SHOP={name:'Ghigliotto Hnos. Ltda.',addr:'Bellavista 0410, Providencia.',phone1:'+569 97129121',phone2:'+569 96110148'};

function renderEditor(){
  const cont=$('sections');
  cont.innerHTML=sections.map(s=>{
    const total=(s.global||0)+s.items.reduce((a,i)=>a+(+i.monto||0),0);
    const items=s.items.map((it,i)=>`<div class="li-row">
        <input class="desc" data-sid="${s.id}" data-i="${i}" data-k="desc" value="${esc(it.desc)}" placeholder="Descripción de pieza o trabajo">
        <input class="amt" type="number" data-sid="${s.id}" data-i="${i}" data-k="monto" value="${it.monto||0}" title="Deja en 0 si el precio va en el total de la partida">
        <button class="rm" data-rmi="${s.id}|${i}" title="Quitar línea">✕</button>
      </div>`).join('');
    return `<div class="section" data-sid="${s.id}">
      <div class="s-head">
        <span class="grip" draggable="true" data-grip="${s.id}">⠿</span>
        <input class="s-title" data-stitle="${s.id}" value="${esc(s.title)}" placeholder="NOMBRE DE LA PARTIDA">
        <span class="s-total">${fmt(total)}</span>
        <button class="s-del" data-sdel="${s.id}" title="Eliminar partida">🗑</button>
      </div>
      <div class="s-body">
        <input class="subnote" data-snote="${s.id}" value="${esc(s.note)}" placeholder="Nota / detalle de la partida (opcional)">
        ${items}
        <div class="s-foot">
          <button class="add-line" data-addline="${s.id}">＋ Agregar línea</button>
          <div class="glob"><label>Valor mano de obra (global)</label><div class="price"><span>$</span><input type="number" data-sglob="${s.id}" value="${s.global||0}"></div></div>
        </div>
      </div>
    </div>`;
  }).join('');

  // bind
  cont.querySelectorAll('input[data-stitle]').forEach(el=>el.onchange=()=>{find(el.dataset.stitle).title=el.value;});
  cont.querySelectorAll('input[data-snote]').forEach(el=>el.onchange=()=>{find(el.dataset.snote).note=el.value;});
  cont.querySelectorAll('input[data-sglob]').forEach(el=>el.onchange=()=>{find(el.dataset.sglob).global=+el.value||0;renderEditor();});
  cont.querySelectorAll('input[data-k]').forEach(el=>el.onchange=()=>{
    const s=find(el.dataset.sid); const it=s.items[+el.dataset.i];
    it[el.dataset.k]= el.dataset.k==='monto'?(+el.value||0):el.value;
    renderEditor();
  });
  cont.querySelectorAll('[data-addline]').forEach(b=>b.onclick=()=>{find(b.dataset.addline).items.push({desc:'',monto:0});renderEditor();focusLast(b.dataset.addline);});
  cont.querySelectorAll('[data-rmi]').forEach(b=>b.onclick=()=>{const[id,i]=b.dataset.rmi.split('|');find(id).items.splice(+i,1);renderEditor();});
  cont.querySelectorAll('[data-sdel]').forEach(b=>b.onclick=()=>{
    if(sections.length<=1)return;
    if(confirm('¿Eliminar esta partida completa?')){sections=sections.filter(s=>s.id!==b.dataset.sdel);renderEditor();}
  });
  // drag reorder
  cont.querySelectorAll('[data-grip]').forEach(g=>{
    const sec=g.closest('.section');
    g.addEventListener('dragstart',e=>{e.dataTransfer.setData('text',g.dataset.grip);sec.style.opacity=.4;});
    g.addEventListener('dragend',()=>sec.style.opacity=1);
  });
  cont.querySelectorAll('.section').forEach(secEl=>{
    secEl.addEventListener('dragover',e=>e.preventDefault());
    secEl.addEventListener('drop',e=>{
      e.preventDefault();
      const from=e.dataTransfer.getData('text'),to=secEl.dataset.sid;
      if(!from||from===to)return;
      const fi=sections.findIndex(s=>s.id===from),ti=sections.findIndex(s=>s.id===to);
      const[m]=sections.splice(fi,1);sections.splice(ti,0,m);renderEditor();
    });
  });

  computeTotals();
}
function find(id){return sections.find(s=>s.id===id);}
function focusLast(id){const rows=document.querySelectorAll(`.section[data-sid="${id}"] .li-row .desc`);if(rows.length)rows[rows.length-1].focus();}

/* ===== Totales ===== */
function computeTotals(){
  const sub=sections.reduce((a,s)=>a+(s.global||0)+s.items.reduce((b,i)=>b+(+i.monto||0),0),0);
  const descOn=$('descChk').checked;
  $('f_desc').disabled=!descOn;
  const desc=descOn?(+$('f_desc').value||0):0;
  const base=sub-desc;
  const ivaOn=$('ivaChk').checked;
  const iva=Math.round(base*0.19);
  $('t_sub').textContent=fmt(sub);
  $('t_iva').textContent=ivaOn?fmt(iva):'oculto';
  const totalOn=$('totalChk').checked;
  $('t_total').textContent=totalOn?fmt(base+(ivaOn?iva:0)):'oculto';
}

/* ===== Agregar partida ===== */
function addSection(title){
  sections.push({id:sid(),title:title||'NUEVA PARTIDA',note:'',items:[],global:0});
  renderEditor();
  const els=document.querySelectorAll('.section .s-title');
  if(!title&&els.length)els[els.length-1].focus();
}


function buildPrint(mode){
  mode=mode||'presupuesto';
  const showValues=mode!=='orden';
  const col2=showValues;
  const q=gather();
  const sub=sections.reduce((a,s)=>a+(s.global||0)+s.items.reduce((b,i)=>b+(+i.monto||0),0),0);
  const desc=q.descOn?(+q.desc||0):0;
  const base=sub-desc, iva=Math.round(base*0.19), total=base+(q.iva?iva:0);
  const secHtml=sections.map(s=>{
    const stot=(s.global||0)+s.items.reduce((b,i)=>b+(+i.monto||0),0);
    if(stot===0&&s.items.length===0)return'';
    const headAmt=(s.global||0)>0?fmt(s.global):'';
    let rows=`<tr><td style="padding:7px 8px 3px;font-weight:bold;font-style:italic">${esc(s.title)}${s.note?` <span style="font-weight:normal;font-style:normal;font-size:11px">(${esc(s.note)})</span>`:''}</td>${col2?`<td style="text-align:right;padding:7px 8px 3px;font-weight:bold">${headAmt}</td>`:''}</tr>`;
    rows+=s.items.map(it=>{
      if(!it.desc&&!it.monto)return'';
      const chk=showValues?'':'<span style="display:inline-block;width:11px;height:11px;border:1px solid #111;margin-right:9px;vertical-align:-1px"></span>';
      return `<tr><td style="padding:2px 8px;font-size:12px">${chk}${esc(it.desc||'')}</td>${col2?`<td style="text-align:right;padding:2px 8px;font-size:12px">${(+it.monto>0)?fmt(it.monto):''}</td>`:''}</tr>`;
    }).join('');
    return rows;
  }).join('');
  const emptyRow=col2?'<tr><td style="padding:8px;color:#888">Sin partidas con valor</td><td></td></tr>':'<tr><td style="padding:8px;color:#888">Sin trabajos ingresados</td></tr>';
  const notesHtml=esc(q.notas).split('\n').map(l=>`<div>${l}</div>`).join('');
  const fechaLabel=showValues?'Fecha presupuesto':'Fecha';
  const folioLabel=showValues?'N° presupuesto':'N° orden de trabajo';
  const titleBand=showValues?'':`<div style="text-align:center;font-weight:bold;font-size:15px;letter-spacing:2px;margin:12px 0 2px;padding:7px;border:1.5px solid #111;background:#e9e9e9">ORDEN DE TRABAJO</div>`;
  const totalsBlock=showValues?`
    <table style="width:280px;margin-left:auto;margin-top:12px;border-collapse:collapse;font-size:13px">
      <tr><td style="padding:4px 8px;border:1px solid #111">SUB-TOTAL</td><td style="text-align:right;padding:4px 8px;border:1px solid #111">${fmt(sub)}</td></tr>
      ${q.descOn?`<tr><td style="padding:4px 8px;border:1px solid #111">DESCUENTO</td><td style="text-align:right;padding:4px 8px;border:1px solid #111">- ${fmt(desc)}</td></tr>`:''}
      <tr><td style="padding:4px 8px;border:1px solid #111">IVA 19%</td><td style="text-align:right;padding:4px 8px;border:1px solid #111">${q.iva?fmt(iva):''}</td></tr>
      <tr><td style="padding:8px;border:1px solid #111;border-top:2.5px solid #111;font-weight:bold;font-size:14px;color:#111">TOTAL PRESUPUESTADO</td><td style="text-align:right;padding:8px;border:1px solid #111;border-top:2.5px solid #111;font-weight:bold;font-size:15px;color:#111">${q.totalOn!==false?fmt(total):''}</td></tr>
    </table>`:'';
  const footer=showValues
    ?`<div style="margin-top:auto;padding-top:24px;font-size:11px;color:#333;line-height:1.7">${notesHtml}</div>`
    :`<div style="margin-top:auto;padding-top:30px;font-size:11px;color:#555">
        <div style="margin-bottom:26px">Observaciones: __________________________________________________________</div>
        <div style="text-align:center;font-size:10px;color:#999">Orden de trabajo · N° ${esc(q.folio)} · ${esc(shop.name)}</div>
      </div>`;
  $('print-area').innerHTML=`
  <div style="font-family:Arial,Helvetica,sans-serif;color:#111;padding:40px 44px;max-width:780px;margin:0 auto;font-size:13px;min-height:100vh;display:flex;flex-direction:column;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact">
    <div style="border:1.5px solid #111">
      <div style="text-align:center;font-weight:bold;font-size:17px;padding:8px;border-bottom:1.5px solid #111">${esc(shop.name)}</div>
      <div style="display:flex;justify-content:space-between;padding:6px 12px;font-size:12px">
        <span>📍 ${esc(shop.addr||'')}</span><span>📞 ${esc(shop.phone1||'')} ${shop.phone2?' · '+esc(shop.phone2):''}</span>
      </div>
    </div>
    ${titleBand}
    <table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:12px">
      <tr><td style="border:1px solid #111;padding:5px 8px;font-weight:bold;width:50%">${fechaLabel}: <span style="font-weight:normal">${esc(q.fecha)}</span></td>
          <td style="border:1px solid #111;padding:5px 8px;font-weight:bold">${folioLabel}: <span style="font-weight:normal">${esc(q.folio)}</span></td></tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:12px">
      <tr><td style="border:1px solid #111;padding:4px 8px;width:50%"><b>Cliente:</b> ${esc(q.cliente)}</td><td style="border:1px solid #111;padding:4px 8px"><b>Marca:</b> ${esc(q.marca)}</td></tr>
      <tr><td style="border:1px solid #111;padding:4px 8px"><b>Contacto:</b> ${esc(q.contacto)}</td><td style="border:1px solid #111;padding:4px 8px"><b>Modelo:</b> ${esc(q.modelo)}</td></tr>
      <tr><td style="border:1px solid #111;padding:4px 8px"><b>Teléfono:</b> ${esc(q.fono)}</td><td style="border:1px solid #111;padding:4px 8px"><b>Año:</b> ${esc(q.anio)}</td></tr>
      <tr><td style="border:1px solid #111;padding:4px 8px"><b>Mail:</b> ${esc(q.mail)}</td><td style="border:1px solid #111;padding:4px 8px"><b>Color:</b> ${esc(q.color)}</td></tr>
      <tr><td style="border:1px solid #111;padding:4px 8px"></td><td style="border:1px solid #111;padding:4px 8px"><b>Patente:</b> ${esc((q.patente||'').toUpperCase())}</td></tr>
    </table>
    <table style="width:100%;border-collapse:collapse;margin-top:10px">
      <thead><tr><th style="text-align:left;border-bottom:2px solid #111;padding:6px 8px">DESCRIPCIÓN</th>${col2?'<th style="text-align:right;border-bottom:2px solid #111;padding:6px 8px">TOTAL</th>':''}</tr></thead>
      <tbody>${secHtml||emptyRow}</tbody>
    </table>
    ${totalsBlock}
    ${footer}
  </div>`;
}


const FIELD_MAP={nombre:'f_cliente',cliente:'f_cliente',telefono:'f_fono',fono:'f_fono',celular:'f_fono',tel:'f_fono',contacto:'f_contacto',mail:'f_mail',correo:'f_mail',email:'f_mail','e-mail':'f_mail',marca:'f_marca',modelo:'f_modelo',ano:'f_anio',anio:'f_anio',patente:'f_patente',ppu:'f_patente',color:'f_color'};
const SECTION_MAP=[
  {kw:'desabollar',title:'DESABOLLAR / CUADRAR / AJUSTAR'},
  {kw:'pintura',title:'PINTURA PARTES AFECTADAS POLIURETANO GLASURIT HORNO'},
  {kw:'reparaciones plasticas',title:'REPARACIONES PLÁSTICAS'},
  {kw:'plastico',title:'REPARACIONES PLÁSTICAS'},
  {kw:'desmontar',title:'DESMONTAR Y MONTAR ACCESORIOS'},
  {kw:'desmonte',title:'DESMONTAR Y MONTAR ACCESORIOS'},
  {kw:'repuesto',title:'REPUESTOS'},
  {kw:'cambiar',title:'CAMBIAR'},
  {kw:'mecanica',title:'MECÁNICA'},
  {kw:'fuera taller',title:'FUERA TALLER'},
  {kw:'adicional',title:'ADICIONALES'},
];
function _money(s){ if(!s) return null; const t=String(s); if(!/\$|\d{4,}|\d{1,3}(\.\d{3})/.test(t)) return null; const d=t.replace(/[^\d]/g,''); return d?parseInt(d,10):null; }
function _isUpperHeader(txt){ const letters=txt.replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g,''); return letters.length>=4 && txt===txt.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(txt); }
function parsePresupuesto(text){
  const fields={}, secs=[]; let total=null, cur=null;
  const lines=text.split(/\r?\n/);
  for(let raw of lines){
    const line=raw.trim(); if(!line) continue;
    const ci=line.indexOf(':');
    const left=ci>=0?line.slice(0,ci).trim():line;
    const right=ci>=0?line.slice(ci+1).trim():'';
    const kleft=_strip(left);
    // ¿total? (ignorar, solo referencia)
    if(/^(sub-?total|total)$/.test(kleft)){ const t=_money(right); if(t!=null)total=t; continue; }
    // ¿campo de cabecera? (Nombre, Teléfono, Marca, etc.)
    if(ci>=0 && FIELD_MAP[kleft]){ fields[FIELD_MAP[kleft]]=right; continue; }
    // ¿título de partida? → va en MAYÚSCULAS. Ese es el criterio para no confundir con ítems.
    if(_isUpperHeader(left)){
      const hit=SECTION_MAP.find(s=>kleft.includes(s.kw));
      cur={id:sid(),title:hit?hit.title:left.replace(/\s*:\s*$/,''),note:'',items:[],global:_money(right)||0};
      secs.push(cur); continue;
    }
    // si no, es un ítem de la partida actual (con o sin precio propio)
    if(cur){
      const m=_money(right);
      if(ci>=0 && m!=null) cur.items.push({desc:left,monto:m});
      else cur.items.push({desc:line.replace(/\s*:\s*$/,''),monto:0});
    }
  }
  return {fields,sections:secs,total};
}
function aplicarParsed(p){
  // datos del cliente/vehículo (mantiene folio y fecha actuales)
  for(const id in p.fields){ if($(id)) $(id).value=p.fields[id]; }
  if($('f_patente').value) $('f_patente').value=$('f_patente').value.toUpperCase();
  updateModelos();
  sections = p.sections.length ? p.sections : defaultSections();
  renderEditor();
  // verificación de total
  const sub=sections.reduce((a,s)=>a+(s.global||0)+s.items.reduce((b,i)=>b+(+i.monto||0),0),0);
  if(p.total!=null && p.total!==sub){
    toast('Generado · OJO: subtotal '+fmt(sub)+' ≠ total pegado '+fmt(p.total));
  } else {
    toast('Presupuesto generado ✓ Revísalo y guarda');
  }
}


function doPrint(mode){
  buildPrint(mode);
  const q=gather();
  const cli=(q.cliente||'').trim().replace(/[\\/:*?"<>|]/g,'');
  const prev=document.title;
  const base=(mode==='orden'?'Orden de trabajo ':'Presupuesto ')+((q.folio||'').replace('/','-'))+(cli?(' - '+cli):'');
  document.title=base;
  setTimeout(()=>{window.print();setTimeout(()=>{document.title=prev;},600);},80);
}

function gather(){
  const q={uid:currentUid||uid('q'),folio:$('f_folio').value.trim(),fecha:$('f_fecha').value,cliente:$('f_cliente').value.trim(),contacto:$('f_contacto').value,fono:$('f_fono').value,mail:$('f_mail').value,marca:$('f_marca').value,modelo:$('f_modelo').value,anio:$('f_anio').value,patente:$('f_patente').value.toUpperCase(),color:$('f_color').value,estado:$('f_estado').value,obs:$('f_obs').value,
    descOn:$('descChk').checked,desc:+$('f_desc').value||0,iva:$('ivaChk').checked,totalOn:$('totalChk').checked,notas:$('f_notas').value,sections:JSON.parse(JSON.stringify(sections)),savedAt:Date.now()};
  q.monto=calcMonto(q); return q;
}
function apply(q){
  currentUid=q.uid; const set=(i,v)=>$(i).value=v==null?'':v;
  ['folio','fecha','cliente','contacto','fono','mail','marca','modelo','anio','patente','color','obs'].forEach(k=>set('f_'+k,q[k]));
  set('f_estado',q.estado||'Pendiente');
  $('descChk').checked=!!q.descOn;$('f_desc').value=q.desc||0;$('ivaChk').checked=!!q.iva;$('totalChk').checked=q.totalOn!==false;$('f_notas').value=q.notas||DEFAULT_NOTES;
  sections=(q.sections&&q.sections.length)?JSON.parse(JSON.stringify(q.sections)):defaultSections();
  updateModelos();renderEditor();
}
function resetQuote(){
  currentUid=null;
  $('f_folio').value=pad4(folioSeq+1)+'/'+yy(); $('f_fecha').value=new Date().toISOString().slice(0,10);
  ['f_cliente','f_contacto','f_fono','f_mail','f_marca','f_modelo','f_anio','f_patente','f_color','f_obs'].forEach(i=>$(i).value='');
  $('f_estado').value='Pendiente';$('descChk').checked=false;$('f_desc').value=0;$('ivaChk').checked=false;$('totalChk').checked=true;$('f_notas').value=DEFAULT_NOTES;
  sections=defaultSections();updateModelos();renderEditor();
}
function openQuote(id){const q=S.pres.find(x=>x.uid===id);if(!q)return;apply(q);go('pres','ed');if(q.legacy&&!(q.sections&&q.sections.length))toast('Registro del Excel: agrega las partidas para generar el PDF');}
function newQuote(c){resetQuote();if(c){$('f_cliente').value=c.cliente||'';$('f_fono').value=c.fono||'';$('f_mail').value=c.mail||'';$('f_contacto').value=c.contacto||'';}go('pres','ed');}
function saveQuote(){
  const q=gather();
  if(!q.cliente&&!q.patente){toast('Ingresa al menos el cliente o la patente');return;}
  const n=num(q.folio); let i=S.pres.findIndex(x=>x.uid===q.uid);
  if(i<0&&n!=null)i=S.pres.findIndex(x=>num(x.folio)===n&&(x.legacy||true));
  if(i>=0&&S.pres[i].uid!==q.uid&&!S.pres[i].legacy&&!confirm(`Ya existe el presupuesto N° ${S.pres[i].folio} (${S.pres[i].cliente}). ¿Reemplazarlo?`))return;
  if((q.estado==='Realizado'||q.estado==='Rechazado'))q.cierre=(i>=0&&S.pres[i].cierre)||new Date().toISOString().slice(0,10);
  if(i>=0){q.uid=S.pres[i].uid;S.pres[i]=q;}else S.pres.push(q);
  currentUid=q.uid;
  if(n!=null&&n>folioSeq){folioSeq=n;S.folioSeq=n;lsSet('folioSeq',n);}
  lsSet('pres',S.pres);touch();buildModel();refreshBadge();updateBanner();fillDatalists();toast('Presupuesto guardado');
}

const _ic=p=>`<svg viewBox="0 0 24 24">${p}</svg>`;
const IC={user:_ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),hash:_ic('<path d="M5 9h14M5 15h14M10 3L8 21M16 3l-2 18"/>'),cal:_ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),phone:_ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/>'),car:_ic('<path d="M5 17h14M3 13l2-6h14l2 6v4H3z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>'),tag:_ic('<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 12h10"/>'),money:_ic('<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>'),circle:_ic('<circle cx="12" cy="12" r="8"/>'),folder:_ic('<path d="M3 7h6l2 2h10v10H3z"/>'),list:_ic('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),text:_ic('<path d="M4 6h16M4 12h16M4 18h10"/>'),bank:_ic('<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>')};
/* ================= PARTIDAS (planilla) ================= */
const isMobile=()=>window.matchMedia('(max-width:820px)').matches;
let pfId=null;
function renderPartCards(rows){
  const CC={'Ingresos por Ventas':'ing','Costos de Venta':'cos','Gastos Adm. y Ventas':'gas','Otros':'otr'};
  const list=rows.slice(0,partLimit);let last='';
  $('partCards').innerHTML=list.map(p=>{const d=p.fecha||'';const hd=d!==last?`<div class="pcday">${fdate(d)}</div>`:'';last=d;
    return hd+`<button class="pcard" data-id="${p.id}"><div class="pcm"><div class="pct">${esc(p.cli||'Sin nombre')}</div><div class="pcs"><span class="pcchip ${CC[p.cat]||''}">${esc(CATSHORT[p.cat]||p.cat)}</span>${esc(p.sub||'')}${p.desc?' · '+esc(p.desc):''}${p.npres!=null?' · N° '+p.npres:''}</div></div><div class="pcv ${p.monto<0?'neg':'pos'}">${f$(p.monto)}</div></button>`;}).join('')||'<div class="empty">Sin partidas para el período y filtros elegidos.</div>';
  $('partCards').querySelectorAll('.pcard').forEach(b=>b.onclick=()=>openPartSheet(b.dataset.id));
  $('partMore').style.display=rows.length>partLimit?'':'none';$('partMore').textContent=`Mostrar más (${rows.length-partLimit})`;
}
function openPartSheet(id){
  pfId=id;const p=id?S.partidas.find(x=>x.id===id):{fecha:new Date().toISOString().slice(0,10),npres:null,cli:'',pat:'',cat:partTab||'Ingresos por Ventas',sub:'',desc:'',monto:0,banco:''};
  $('psTitle').textContent=id?'Editar partida':'Nueva partida';$('psDel').style.display=id?'':'none';
  $('ps_cat').innerHTML=CATS.map(c=>`<option value="${c}">${CATSHORT[c]}</option>`).join('');$('ps_cat').value=p.cat;
  const fillSub=v=>{$('ps_sub').innerHTML=(SUBS[$('ps_cat').value]||[]).map(x=>`<option>${esc(x)}</option>`).join('');if(v)$('ps_sub').value=v;};
  fillSub(p.sub);$('ps_cat').onchange=()=>fillSub();
  $('ps_banco').innerHTML='<option value="">—</option>'+SEED.LISTS.cuentas.map(c=>`<option>${esc(c)}</option>`).join('');$('ps_banco').value=p.banco||'';
  $('ps_fecha').value=p.fecha;$('ps_npres').value=p.npres??'';$('ps_cli').value=p.cli||'';$('ps_pat').value=p.pat||'';$('ps_desc').value=p.desc||'';
  $('ps_monto').value=p.monto?Math.abs(p.monto):'';
  $('ps_npres').onchange=()=>{const n=num($('ps_npres').value),q=n!=null&&S.pres.find(x=>num(x.folio)===n);if(q){if(!$('ps_cli').value)$('ps_cli').value=q.cliente||'';if(!$('ps_pat').value)$('ps_pat').value=q.patente||'';}};
  $('partSheet').classList.add('on');
}
function savePartSheet(){
  const cat=$('ps_cat').value,sub=$('ps_sub').value,raw=$('ps_monto').value.replace(/[^\d]/g,'');
  if(!$('ps_fecha').value){toast('Falta la fecha');return;}if(!raw){toast('Falta el monto');return;}
  const p={id:pfId||uid('p'),fecha:$('ps_fecha').value,npres:$('ps_npres').value.trim()?num($('ps_npres').value):null,cli:$('ps_cli').value.trim(),pat:$('ps_pat').value.trim().toUpperCase(),cat,sub,desc:$('ps_desc').value.trim(),monto:signedAmt(cat,sub,+raw),banco:$('ps_banco').value,src:'app'};
  const i=S.partidas.findIndex(x=>x.id===p.id);if(i>=0)S.partidas[i]=p;else S.partidas.push(p);
  lsSet('partidas',S.partidas);touch();$('partSheet').classList.remove('on');recalc();toast(pfId?'Partida actualizada':'Partida agregada');
}
function delPartSheet(){if(!pfId||!confirm('¿Eliminar esta partida?'))return;S.partidas=S.partidas.filter(x=>x.id!==pfId);lsSet('partidas',S.partidas);touch();$('partSheet').classList.remove('on');recalc();toast('Partida eliminada');}

const PART_COLS=['fecha','npres','cli','pat','cat','sub','desc','monto','banco'];
function partColOrder(){const o=lsGet('partCols',null);return Array.isArray(o)&&o.length===PART_COLS.length&&PART_COLS.every(k=>o.includes(k))?o:PART_COLS.slice();}
function bindColDrag(){
  let src=null; const ths=[...$('partTable').querySelectorAll('th.dragcol')];
  ths.forEach(th=>{
    th.ondragstart=e=>{src=th.dataset.col;th.classList.add('dragging');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',src);}catch(_){}};
    th.ondragend=()=>{th.classList.remove('dragging');ths.forEach(x=>x.classList.remove('dropL','dropR'));};
    th.ondragover=e=>{if(!src||src===th.dataset.col)return;e.preventDefault();const b=th.getBoundingClientRect(),right=e.clientX>b.left+b.width/2;th.classList.toggle('dropR',right);th.classList.toggle('dropL',!right);};
    th.ondragleave=()=>th.classList.remove('dropL','dropR');
    th.ondrop=e=>{e.preventDefault();if(!src)return;const b=th.getBoundingClientRect(),right=e.clientX>b.left+b.width/2;moveCol(src,th.dataset.col,right);src=null;};
  });
  const r=$('colReset');if(r)r.onclick=()=>{lsSet('partCols',PART_COLS);renderPartidas();toast('Orden de columnas restablecido');};
}
function moveCol(from,to,after){const o=partColOrder().filter(k=>k!==from);let i=o.indexOf(to);if(after)i++;o.splice(i,0,from);lsSet('partCols',o);renderPartidas();}

let partTab='', partLimit=400, newIds=new Set();
const CATCLS={'Ingresos por Ventas':'ing','Costos de Venta':'cos','Gastos Adm. y Ventas':'gas','Otros':'otr'};
const CATSHORT={'Ingresos por Ventas':'Ingreso por venta','Costos de Venta':'Costo de venta','Gastos Adm. y Ventas':'Gasto adm.','Otros':'Otros'};
const moneyTxt=v=>v?f$(v):'';
const parseMoney=s=>{const t=String(s||'').trim();if(!t)return 0;const neg=/^-|^\(/.test(t);const n=+t.replace(/[^\d]/g,'')||0;return neg?-n:n;};
function partRows(){
  const t=_strip($('partSearch').value);
  return S.partidas.filter(p=>(newIds.has(p.id)||inSelDate(p.fecha))&&(!t||newIds.has(p.id)||_strip([p.cli,p.desc,p.pat,p.npres,p.sub,p.cat].join(' ')).includes(t)));
}
function renderPartidas(){
  const base=partRows();
  const tabs=[['','Todas'],['Ingresos por Ventas','Ingresos'],['Costos de Venta','Costos'],['Gastos Adm. y Ventas','Gastos'],['Otros','Otros']];
  $('partTabs').innerHTML=tabs.map(([k,l])=>`<button data-c="${k}" class="${partTab===k?'on':''}">${l}<span class="n">${k?base.filter(p=>p.cat===k).length:base.length}</span></button>`).join('');
  $('partTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{partTab=b.dataset.c;partLimit=400;renderPartidas();});
  const rows=base.filter(p=>!partTab||p.cat===partTab||newIds.has(p.id)).sort((a,b)=>(newIds.has(b.id)-newIds.has(a.id))||(b.fecha||'').localeCompare(a.fecha||'')||String(b.id).localeCompare(String(a.id)));
  $('partCount').textContent=`${rows.length} partidas`;
  if(isMobile()){renderPartCards(rows);return;}
  $('partCards').innerHTML='';
  const bancos=SEED.LISTS.cuentas;
  const opt=(arr,v)=>arr.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
  const C={
    fecha:{h:IC.cal+'Fecha',w:130,td:p=>`<input class="cell" type="date" data-f="fecha" value="${esc(p.fecha)}">`},
    npres:{h:IC.hash+'N° presup.',w:95,td:p=>`<input class="cell" data-f="npres" list="dl_npres" inputmode="numeric" value="${p.npres??''}">`},
    cli:{h:IC.user+'Cliente / proveedor',w:210,td:p=>`<input class="cell b" data-f="cli" value="${esc(p.cli)}" placeholder="—">`},
    pat:{h:IC.tag+'Patente',w:95,td:p=>`<input class="cell up" data-f="pat" value="${esc(p.pat)}">`},
    cat:{h:IC.folder+'Categoría',w:150,td:p=>`<select class="cell cat ${CATCLS[p.cat]||''}" data-f="cat">${CATS.map(c=>`<option value="${c}"${c===p.cat?' selected':''}>${CATSHORT[c]}</option>`).join('')}</select>`},
    sub:{h:IC.list+'Subcategoría',w:185,td:p=>`<select class="cell" data-f="sub">${opt(SUBS[p.cat]||[],p.sub)}</select>`},
    desc:{h:IC.text+'Descripción',w:240,td:p=>`<input class="cell" data-f="desc" value="${esc(p.desc)}" placeholder="—">`},
    monto:{h:IC.money+'Monto',w:120,r:1,td:p=>`<input class="cell r ${p.monto<0?'neg':''} ${p.monto?'':'zero'}" data-f="monto" inputmode="numeric" value="${moneyTxt(p.monto)}" placeholder="$0">`},
    banco:{h:IC.bank+'Cuenta',w:200,td:p=>`<select class="cell" data-f="banco"><option value="">—</option>${opt(bancos,p.banco)}</select>`}
  };
  const order=partColOrder();
  $('partTable').innerHTML=`<thead><tr>${order.map(k=>`<th draggable="true" data-col="${k}" class="dragcol ${C[k].r?'r':''}" style="width:${C[k].w}px" title="Arrastra para mover la columna">${C[k].h}</th>`).join('')}<th style="width:40px" title="Restablecer orden de columnas"><button class="del" id="colReset">↺</button></th></tr></thead><tbody>${rows.slice(0,partLimit).map(p=>`<tr data-id="${p.id}" class="${newIds.has(p.id)?'new':''}">${order.map(k=>`<td>${C[k].td(p)}</td>`).join('')}<td><button class="del" data-d="${p.id}" title="Eliminar fila">🗑</button></td></tr>`).join('')||'<tr><td colspan="10" class="empty">Sin partidas para el período y filtros elegidos. Usa "+ Nueva partida".</td></tr>'}</tbody>`;
  bindColDrag();
  $('partMore').style.display=rows.length>partLimit?'':'none';$('partMore').textContent=`Mostrar más (${rows.length-partLimit})`;
  bindSheet(); partSum(rows);
}
function partSum(rows){
  rows=rows||partRows().filter(p=>!partTab||p.cat===partTab);
  const ing=rows.filter(p=>p.monto>0).reduce((s,p)=>s+p.monto,0),egr=rows.filter(p=>p.monto<0).reduce((s,p)=>s+p.monto,0);
  $('partSum').innerHTML=`<span>Ingresos <b class="pos">${f$(ing)}</b></span><span>Costos y gastos <b class="neg">${f$(egr)}</b></span><span>Resultado <b>${f$(ing+egr)}</b></span>`;
}
let savedT;
function markSaved(){$('partSaved').textContent='Guardado ✓';clearTimeout(savedT);savedT=setTimeout(()=>$('partSaved').textContent='',1600);}
function bindSheet(){
  const tb=$('partTable');
  tb.querySelectorAll('.cell').forEach(el=>{
    const tr=el.closest('tr'), id=tr.dataset.id, f=el.dataset.f;
    if(f==='monto'){
      el.onfocus=()=>{const p=S.partidas.find(x=>x.id===id);el.value=p.monto?String(p.cat==='Ingresos por Ventas'||p.sub==='Otros Ingresos'?p.monto:Math.abs(p.monto)):'';el.select();};
      el.onblur=()=>{const p=S.partidas.find(x=>x.id===id);if(p){el.value=moneyTxt(p.monto);el.classList.toggle('neg',p.monto<0);el.classList.toggle('zero',!p.monto);}};
    }
    el.onchange=()=>updateCell(id,f,el.value,tr);
    el.onfocus=(fn=>()=>{tb.querySelectorAll('tr.act').forEach(x=>x.classList.remove('act'));tr.classList.add('act');if(fn)fn();})(el.onfocus);
    el.onkeydown=e=>{
      const go2=row=>{const nx=row&&row.querySelector(`[data-f="${f}"]`);if(nx){e.preventDefault();if(el.tagName==='INPUT')el.blur();nx.focus();}};
      if(e.key==='Enter'&&el.tagName==='INPUT')go2(tr.nextElementSibling);
      else if(e.key==='ArrowDown'&&el.tagName==='INPUT'&&el.type!=='date')go2(tr.nextElementSibling);
      else if(e.key==='ArrowUp'&&el.tagName==='INPUT'&&el.type!=='date')go2(tr.previousElementSibling);
      else if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&el.tagName==='INPUT'&&el.type!=='date'&&el.type!=='number'){
        const atEnd=el.selectionStart===el.value.length&&el.selectionEnd===el.value.length, atStart=el.selectionStart===0&&el.selectionEnd===0;
        if((e.key==='ArrowRight'&&atEnd)||(e.key==='ArrowLeft'&&atStart)){const cells=[...tr.querySelectorAll('.cell')],i=cells.indexOf(el),nx=cells[i+(e.key==='ArrowRight'?1:-1)];if(nx){e.preventDefault();nx.focus();}}
      }
    };
  });
  tb.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const p=S.partidas.find(x=>x.id===b.dataset.d);if(p&&(!p.monto&&!p.desc&&!p.cli||confirm('¿Eliminar esta partida?'))){S.partidas=S.partidas.filter(x=>x.id!==b.dataset.d);newIds.delete(b.dataset.d);lsSet('partidas',S.partidas);touch();buildModel();renderPartidas();}});
}
function updateCell(id,f,v,tr){
  const p=S.partidas.find(x=>x.id===id); if(!p)return;
  if(f==='monto'){p.monto=signedAmt(p.cat,p.sub,parseMoney(v));}
  else if(f==='cat'){const abs=Math.abs(p.monto);p.cat=v;p.sub=(SUBS[v]||[''])[0];p.monto=signedAmt(p.cat,p.sub,abs);
    tr.querySelector('[data-f=sub]').innerHTML=(SUBS[v]||[]).map(x=>`<option${x===p.sub?' selected':''}>${esc(x)}</option>`).join('');
    tr.querySelector('[data-f=cat]').className='cell cat '+(CATCLS[v]||'');
    const m=tr.querySelector('[data-f=monto]');m.value=moneyTxt(p.monto);m.classList.toggle('neg',p.monto<0);}
  else if(f==='sub'){const abs=Math.abs(p.monto);p.sub=v;p.monto=signedAmt(p.cat,p.sub,abs);const m=tr.querySelector('[data-f=monto]');m.value=moneyTxt(p.monto);m.classList.toggle('neg',p.monto<0);}
  else if(f==='npres'){p.npres=v.trim()?num(v):null;const q=p.npres!=null&&S.pres.find(x=>num(x.folio)===p.npres);
    if(q){if(!p.cli){p.cli=q.cliente||'';tr.querySelector('[data-f=cli]').value=p.cli;}if(!p.pat){p.pat=q.patente||'';tr.querySelector('[data-f=pat]').value=p.pat;}}}
  else if(f==='pat'){p.pat=v.trim().toUpperCase();}
  else p[f]=v.trim();
  p.src='app'; lsSet('partidas',S.partidas); touch(); buildModel(); partSum(); markSaved();
}
function newPartida(){
  if(isMobile()){openPartSheet(null);return;}
  const last=S.partidas.find(x=>newIds.has(x.id));
  const p={id:uid('p'),fecha:new Date().toISOString().slice(0,10),npres:null,cli:'',pat:'',cat:'Ingresos por Ventas',sub:SUBS['Ingresos por Ventas'][0],desc:'',monto:0,banco:'',src:'app'};
  if(partTab){p.cat=partTab;p.sub=SUBS[partTab][0];}
  S.partidas.push(p);newIds.add(p.id);lsSet('partidas',S.partidas);touch();renderPartidas();
  const r=$('partTable').querySelector(`tr[data-id="${p.id}"] [data-f=cli]`);if(r)r.focus();
}
function csvPartidas(){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const rows=S.partidas.slice().sort((a,b)=>a.fecha.localeCompare(b.fecha));
  downloadFile('partidas-'+new Date().toISOString().slice(0,10)+'.csv','﻿Fecha,N° Presupuesto,Cliente / Proveedor,Patente,Categoría,Subcategoría,Descripción,Monto ($),Cuenta Banco\n'+rows.map(p=>[p.fecha,p.npres,p.cli,p.pat,p.cat,p.sub,p.desc,p.monto,p.banco].map(q).join(',')).join('\n'),'text/csv;charset=utf-8');}

/* ================= AJUSTES ================= */
function downloadFile(name,text,mime){const blob=new Blob([text],{type:mime||'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},150);}
function exportAll(){downloadFile('respaldo-ghigliotto-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({app:'ghigliotto-sistema',version:5,exportedAt:new Date().toISOString(),partidas:S.partidas,pres:S.pres,banco:S.banco,cxc:S.cxc,shop:S.shop,folioSeq:S.folioSeq}));lsSet('lastBackup',Date.now());checkBackupWarn();toast('Respaldo descargado');}
function normQuote(q){const n={...q,uid:q.uid||uid('q')};n.estado=ESTADOS.includes(q.estado)?q.estado:'Pendiente';n.monto=calcMonto(n);n.fecha=n.fecha||'';return n;}
async function importAll(file){
  try{const d=JSON.parse(await file.text());
    if(d.app==='ghigliotto-sistema'){if(!confirm('Esto reemplaza TODOS los datos de la nube (para ti y tu papá) por los del respaldo. ¿Continuar?'))return;S.partidas=d.partidas||[];S.pres=d.pres||[];S.banco=d.banco||[];S.cxc=d.cxc||[];S.shop=d.shop||S.shop;S.folioSeq=d.folioSeq||S.folioSeq;}
    else if(Array.isArray(d.quotes)){let n=0;d.quotes.forEach(q=>{if(!q||!q.uid)return;const nq=normQuote(q),f=num(nq.folio);let i=S.pres.findIndex(x=>x.uid===nq.uid);if(i<0&&f!=null)i=S.pres.findIndex(x=>x.legacy&&num(x.folio)===f);
        if(i>=0){const o=S.pres[i];if(!q.estado)nq.estado=o.estado||nq.estado;nq.cierre=o.cierre;nq.obs=nq.obs||o.obs;S.pres[i]=nq;}else S.pres.push(nq);n++;});
      if(d.shop)S.shop=d.shop;if(d.folioSeq&&+d.folioSeq>S.folioSeq)S.folioSeq=+d.folioSeq;toast(`Importados ${n} presupuestos`);}
    else{alert('El archivo no es un respaldo válido.');return;}
    shop=S.shop;folioSeq=S.folioSeq;saveAll();touch();recalc();renderAjustes();
  }catch(e){alert('No se pudo leer el archivo de respaldo.');}
}
function renderAjustes(){
  $('c_shop').value=shop.name||'';$('c_addr').value=shop.addr||'';$('c_phone1').value=shop.phone1||'';$('c_phone2').value=shop.phone2||'';$('c_nextfolio').value=folioSeq+1;
  const lb=lsGet('lastBackup',null);
  $('storeStatus').innerHTML=`Datos guardados en la nube (Supabase) · sesión: <b>${esc(ME?ME.email:'—')}</b><br>Último respaldo descargado en este equipo: ${lb?new Date(lb).toLocaleString('es-CL'):'nunca'}<br>${S.partidas.length} partidas · ${S.pres.length} presupuestos`;
}
function saveConfig(){lsSet('shopSet',true);S.shop={name:$('c_shop').value||'Taller',addr:$('c_addr').value,phone1:$('c_phone1').value,phone2:$('c_phone2').value};shop=S.shop;const n=parseInt($('c_nextfolio').value,10);if(!isNaN(n)&&n>0){folioSeq=n-1;S.folioSeq=folioSeq;}lsSet('shop',S.shop);lsSet('folioSeq',S.folioSeq);touch();toast('Ajustes guardados');}
function checkBackupWarn(){const lb=lsGet('lastBackup',null),lc=lsGet('lastChange',0);const on=lc&&(!lb||(lc>lb&&Date.now()-lb>7*864e5));$('bkWarn').classList.toggle('on',!!on);if(on)$('bkWarn').querySelector('span').textContent=lb?'Tus datos están en la nube. Igual conviene descargar un respaldo semanal (el último fue el '+new Date(lb).toLocaleDateString('es-CL')+').':'Aún no descargas ningún respaldo de tus datos.';}

/* ================= Tema ================= */
function setTheme(t){document.documentElement.dataset.theme=t;lsSet('theme',t);if(curView)refresh();}

/* ================= Eventos ================= */
function bind(){
  $('hamb').onclick=()=>{$('side').classList.add('open');$('scrim').classList.add('on');};$('scrim').onclick=closeSide;
  $('themeBtn').onclick=()=>setTheme(document.documentElement.dataset.theme==='light'?'dark':'light');
  $('cfgBtn').onclick=()=>{renderAjustes();$('cfgOverlay').classList.add('on');closeSide();};
  $('perBtn').onclick=e=>{e.stopPropagation();$('perPop').classList.toggle('on');};
  $('perPop').onclick=e=>e.stopPropagation();
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('perPop').classList.remove('on');document.querySelectorAll('.overlay.on').forEach(o=>o.classList.remove('on'));}});
  document.addEventListener('click',e=>{$('perPop').classList.remove('on');const g=e.target.closest('[data-go]');if(g&&!e.target.closest('.perpop'))go(g.dataset.go,g.dataset.tab);});
  $('presSearch').oninput=renderPres;$('presNew').onclick=()=>newQuote();
  $('btnSave').onclick=saveQuote;$('btnNew').onclick=()=>{resetQuote();updateBanner();toast('Nuevo presupuesto');};
  $('btnPaste').onclick=()=>{$('pasteOverlay').classList.add('on');setTimeout(()=>$('pasteText').focus(),50);};
  $('btnParse').onclick=()=>{const tx=$('pasteText').value.trim();if(!tx){toast('Pega primero los datos');return;}const p=parsePresupuesto(tx);if(!Object.keys(p.fields).length&&!p.sections.length){toast('No pude reconocer datos. Revisa el formato.');return;}aplicarParsed(p);$('pasteOverlay').classList.remove('on');$('pasteText').value='';};
  $('btnPrint').onclick=$('btnPrint2').onclick=()=>doPrint('presupuesto');$('btnOrden').onclick=$('btnOrden2').onclick=()=>doPrint('orden');$('btnSave2').onclick=saveQuote;$('btnLoad').onclick=()=>openLoad();$('loadSearch').oninput=renderLoad;$('btnOldImp').onclick=()=>{const n=importOldSystem(false);if(n){toast(window._oldMsg);buildModel();renderLoad();refreshBadge();}};$('vCliSearch').oninput=()=>{cliLimit=15;renderVentas();};$('vCliMore').onclick=()=>{cliLimit+=50;renderVentas();};
  $('f_marca').addEventListener('input',updateModelos);$('f_desc').oninput=computeTotals;['descChk','ivaChk','totalChk'].forEach(i=>$(i).onchange=computeTotals);
  $('f_patente').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase());
  document.querySelectorAll('.addsec [data-add]').forEach(b=>b.onclick=()=>addSection(b.dataset.add));
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=e=>e.target.closest('.overlay').classList.remove('on'));
  document.querySelectorAll('.overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('on');}));
  $('partSearch').oninput=()=>{partLimit=400;renderPartidas();};$('partMore').onclick=()=>{partLimit+=300;renderPartidas();};$('partCsv').onclick=csvPartidas;$('partNew').onclick=newPartida;$('psSave').onclick=savePartSheet;$('psDel').onclick=delPartSheet;window.matchMedia('(max-width:820px)').addEventListener('change',()=>{if(curView==='partidas')renderPartidas();});
  $('btnSaveConfig').onclick=saveConfig;$('btnExport').onclick=exportAll;$('bkNow').onclick=exportAll;
  $('btnImport').onclick=()=>$('importFile').click();$('importFile').onchange=e=>{const f=e.target.files[0];if(f)importAll(f);e.target.value='';};
  $('lgForm').onsubmit=doLogin;$('logoutBtn').onclick=logout;$('emptyReload').onclick=()=>location.reload();
}

/* ================= Init ================= */
async function init(){
  document.documentElement.dataset.theme=lsGet('theme','dark');
  $('verdate').textContent=BUILD;
  buildNav();fillMarcas();fillYears();bind();
  if(!window.supabase){$('login').classList.add('on');$('lgErr').textContent='No se pudo cargar la conexión con la nube. Revisa tu internet y recarga.';return;}
  sb=window.supabase.createClient(SB_URL,SB_KEY);
  const {data}=await sb.auth.getSession();
  if(!data||!data.session){showLogin();return;}
  ME=data.session.user;await startData();
}
const NOMBRES={'benjamin.abadie.hagemann@gmail.com':'Benjamín Abadie'};
function userName(u){const m=u&&u.user_metadata||{};if(m.nombre)return m.nombre;const e=(u&&u.email||'').toLowerCase();if(NOMBRES[e])return NOMBRES[e];
  const w=e.split('@')[0].split(/[._-]+/).filter(x=>x&&!/\d/.test(x)).slice(0,2);return w.length?w.map(x=>x[0].toUpperCase()+x.slice(1)).join(' '):(e||'Usuario');}
async function startData(){
  const nm=userName(ME);$('meEmail').textContent=nm;$('meEmail').title=ME.email;$('meAv').textContent=nm.trim()[0].toUpperCase();
  try{await loadCloud();}catch(e){console.error(e);showLogin('No se pudieron cargar los datos ('+(e.message||e)+'). Vuelve a entrar.');return;}
  if(!S.partidas.length&&!SEED.FIN.length){$('emptyCloud').classList.add('on');}
  buildModel();resetQuote();fillDatalists();applyPreset('last');go('resumen');
}
window.addEventListener('DOMContentLoaded',init);
