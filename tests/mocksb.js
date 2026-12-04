// Mock de supabase-js para pruebas: los datos viven en Node (compartidos entre contextos = "la nube")
const fs=require('fs');
const STORE={partidas:new Map(),presupuestos:new Map(),saldos:new Map(),config:new Map()};
const KEYS={partidas:'id',presupuestos:'uid',saldos:'id',config:'clave'};
const USERS={'benja@test.cl':'clave123','papa@test.cl':'clave456'};
let FAIL=0;
async function handle(src,op){
  const t=op.table, k=KEYS[t];
  if(op.type==='auth'){return USERS[op.email]===op.password?{user:{id:op.email,email:op.email}}:{error:'Invalid login credentials'};}
  if(!op.user)return {error:{message:'JWT expired',code:'401'}};
  if(FAIL>0&&op.type!=='select'){FAIL--;return {error:{message:'Failed to fetch'}};}
  if(op.type==='select'){const all=[...STORE[t].values()].sort((a,b)=>String(a[k]).localeCompare(String(b[k])));return {data:all.slice(op.from,op.to+1)};}
  if(op.type==='upsert'){op.rows.forEach(r=>{const old=STORE[t].get(String(r[k]));STORE[t].set(String(r[k]),{...(old||{creado_por:op.user}),...r});});return {data:null};}
  if(op.type==='delete'){op.vals.forEach(v=>STORE[t].delete(String(v)));return {data:null};}
}
const CLIENT=`(function(){
 const call=op=>window.__sbmock(op);
 function sess(){try{return JSON.parse(localStorage.getItem('mock-sb-session'));}catch(e){return null;}}
 function q(t){
  const b={_t:t,_op:null,
   select(){b._op={type:'select',table:t,from:0,to:999};return b;},
   order(){return b;},
   range(a,z){b._op.from=a;b._op.to=z;return b;},
   upsert(rows){b._op={type:'upsert',table:t,rows:JSON.parse(JSON.stringify(rows))};return b;},
   delete(){b._op={type:'delete',table:t};return b;},
   in(col,vals){b._op.vals=vals;return b;},
   then(res,rej){const s=sess();return call({...b._op,user:s&&s.user.email}).then(r=>({data:r.data||null,error:r.error||null})).then(res,rej);}
  };return b;}
 window.supabase={createClient(){return{
   auth:{async getSession(){const s=sess();return{data:{session:s}};},
     async signInWithPassword({email,password}){const r=await call({type:'auth',email,password});if(r.error)return{data:{},error:{message:r.error}};const s={user:r.user};localStorage.setItem('mock-sb-session',JSON.stringify(s));return{data:{user:r.user,session:s},error:null};},
     async signOut(){localStorage.removeItem('mock-sb-session');return{error:null};}},
   from:q}}};
})();`;
async function setup(ctx){
  await ctx.exposeBinding('__sbmock',handle);
  await ctx.route('**/supabase-js@2.49.4/dist/umd/supabase.js',r=>r.fulfill({body:CLIENT,contentType:'application/javascript'}));
  await ctx.route('**/chart.umd.min.js',r=>r.fulfill({body:fs.readFileSync(require('path').join(__dirname,'node_modules/chart.js/dist/chart.umd.js'),'utf8'),contentType:'application/javascript'}));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
}
module.exports={STORE,setup,setFail:n=>{FAIL=n;}};
