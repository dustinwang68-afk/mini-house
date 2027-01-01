// 登录、解密私有内容、把 Supabase 接成 app.js 需要的存储接口
{
const $=i=>document.getElementById(i);
const sb=supabase.createClient('https://takprsfxhbacbetaaeol.supabase.co','sb_publishable_1yMw4Dm746q-VrFut7ckJw_HUB644pD',{auth:{storageKey:'mini-house'}});
const COLS=['items','spots','rooms'];
let started=false,writes=0;
const show=(hint,o={})=>{$('hint').textContent=hint;$('hint').hidden=!hint;$('fields').style.display=o.form?'grid':'none';$('fields').hidden=!o.form;$('again').hidden=!o.again;$('swap').hidden=!o.swap;$('err').hidden=!o.err;$('err').textContent=o.err||''};
const ok=r=>{if(r.error)throw r.error;return r.data};

const urls=new Map();window.photoUrl=id=>urls.get(id)||'';
async function sign(ids){const need=ids.filter(i=>i&&!urls.has(i));for(let i=0;i<need.length;i+=100){const d=ok(await sb.storage.from('home-photos').createSignedUrls(need.slice(i,i+100),86400));d.forEach(x=>x.signedUrl&&urls.set(x.path,x.signedUrl))}}

const subs={},last={};
async function readAll(){const out=[];for(let a=0;;a+=1000){const d=ok(await sb.from('home_docs').select('col,id,data').in('col',COLS).order('col').order('id').range(a,a+999));out.push(...d);if(d.length<1000)return out}}
async function pull(){const w=writes,all=await readAll();try{await sign(all.filter(r=>r.col==='items').map(r=>r.data.photo))}catch(e){console.warn(e)}
 if(w!==writes)return;// 读的时候又存了东西，这次结果作废
 COLS.forEach(c=>{const rows=all.filter(r=>r.col===c),s=JSON.stringify(rows);if(s===last[c]||!subs[c])return;last[c]=s;subs[c].next({docs:rows.map(r=>({id:r.id,data:()=>r.data}))})})}
const db={collection:c=>({onSnapshot(next,fail){subs[c]={next,fail};if(COLS.every(k=>subs[k]))pull().catch(()=>COLS.forEach(k=>subs[k].fail()))}}),
 doc(p){const[col,id]=p.split('/');return{
  async set(data){writes++;try{ok(await sb.from('home_docs').upsert({col,id,data,updated_at:new Date().toISOString()}))}finally{writes++}},
  async delete(){writes++;try{ok(await sb.from('home_docs').delete().eq('col',col).eq('id',id))}finally{writes++}}}}};
const assets={async upload(blob){const id=crypto.randomUUID()+'.jpg';ok(await sb.storage.from('home-photos').upload(id,blob,{contentType:'image/jpeg'}));await sign([id]);return{id}}};
window.claude={use:async n=>({db,assets})[n]||null};
window.homeLogout=async()=>{await sb.auth.signOut({scope:'local'});location.reload()};
const refresh=()=>{if(started&&!document.hidden)pull().catch(()=>{})};
document.addEventListener('visibilitychange',refresh);setInterval(refresh,30000);

const run=(src,blob)=>new Promise((y,n)=>{const s=document.createElement('script');s.src=blob?URL.createObjectURL(new Blob([src],{type:'text/javascript'})):src;s.onload=y;s.onerror=()=>n(Error('load'));document.body.append(s)});
async function open(){show('正在打开…');
 try{
  const k=ok(await sb.from('home_docs').select('data').eq('col','config').eq('id','bundle').maybeSingle());
  if(!k){show('',{err:'这个账号还没有权限，需要先登记。',again:1,swap:1});return}
  const res=await fetch('home.bin',{cache:'no-cache'});if(!res.ok)throw Error('bundle');
  const bin=new Uint8Array(await res.arrayBuffer()),raw=Uint8Array.from(k.data.key.match(/../g),h=>parseInt(h,16));
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const home=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bin.slice(0,12)},key,bin.slice(12))));
  // 第一次打开时，把原来的记录搬进数据库，只做一次
  if(!ok(await sb.from('home_docs').select('id').eq('col','meta').eq('id','seeded').maybeSingle())){
   ok(await sb.from('home_docs').upsert(home.seed.map(s=>({col:'items',id:s.id,data:s.data})),{onConflict:'col,id',ignoreDuplicates:true}));
   ok(await sb.from('home_docs').upsert({col:'meta',id:'seeded',data:{at:Date.now()}}))}
  started=true;await run(home.plan,1);await run(home.scene,1);await run('app.js');$('gate').remove();
 }catch(e){console.error(e);started=false;show('',{err:'没打开，可能是网络不稳定。',again:1,swap:1})}}
$('again').onclick=()=>location.reload();$('swap').onclick=()=>window.homeLogout();
$('login').onsubmit=async e=>{e.preventDefault();if($('enter').disabled)return;$('enter').disabled=true;$('err').hidden=true;
 const{error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('pw').value}).catch(error=>({error}));$('enter').disabled=false;
 if(error){show('登录后查看和记录家里的东西。',{form:1,err:error.code==='invalid_credentials'?'邮箱或密码不对。':error.code==='email_not_confirmed'?'这个邮箱还没有确认。':'登录失败，请检查网络后再试。'});return}
 $('pw').value='';open()};
sb.auth.getSession().then(({data})=>data.session?open():show('登录后查看和记录家里的东西。',{form:1}),()=>show('登录后查看和记录家里的东西。',{form:1}));
sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&started)location.reload()});
}
