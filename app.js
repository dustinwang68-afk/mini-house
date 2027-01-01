// 界面与数据。每件物品、每个收纳位各存一条：items/ spots/ rooms/
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const view=$('view'),D={items:new Map(),spots:new Map(),rooms:new Map()};
let db=null,assets=null,ready=0,V={v:'home'},H=null,moving=null,draftPic=null;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const spots=()=>{const m=new Map(BASE.map(s=>[s.id,s]));D.spots.forEach((s,id)=>m.set(id,{...(m.get(id)||{}),...s,id}));return[...m.values()].filter(s=>!s.gone&&TYPES[s.type]&&Array.isArray(s.levels))};
const spot=id=>spots().find(s=>s.id===id),items=()=>[...D.items.values()].sort((a,b)=>(b.at||0)-(a.at||0));
const rn=id=>D.rooms.get(id)?.name||ROOMS.find(r=>r.id===id)?.name||'未知房间';
const roomOf=i=>spot(i.spot)?.room||i.room;
const path=i=>{const s=spot(i.spot),l=s?.levels.find(l=>l.i===i.level);return[rn(roomOf(i)),s?.name,l?.n].filter(Boolean).join(' › ')};
const n=a=>a.length?a.length+' 件':'空';
let tm;function say(t,act,fn){clearTimeout(tm);const b=$('say');b.textContent=t+' ';if(act){const k=document.createElement('button');k.textContent=act;k.onclick=()=>{b.hidden=true;fn()};b.append(k)}b.hidden=false;tm=setTimeout(()=>b.hidden=true,act?7000:3000)}
async function save(col,id,data){if(!db){say('还没连上存储，暂时存不了');return false}
 try{const r=db.doc(col+'/'+id);if(data)await r.set(data);else await r.delete();if(data)D[col].set(id,{...data,id});else D[col].delete(id);sync();return true}catch(e){say('没存上，请再试一次');return false}}
const strip=o=>{const c={...o};delete c.id;return JSON.parse(JSON.stringify(c))};

const photo=i=>i.photo?`<img src="${esc(window.photoUrl(i.photo))}" alt="">`:'';
const irow=(i,p)=>`<button class="row" data-a="${p?'goto':'item'}" data-id="${esc(i.id)}">${photo(i)}<span>${esc(i.name)}${p||i.note?`<small>${esc([p&&path(i),i.note].filter(Boolean).join('，'))}</small>`:''}</span>${i.qty>1?`<em>× ${esc(i.qty)}</em>`:''}</button>`;
const top=(t,back)=>`<div class="top"><h1>${esc(t)}</h1><button data-a="${back}">返回</button></div>`;
const opts=(a,s)=>a.map(([v,t])=>`<option value="${esc(v)}"${v===s?' selected':''}>${esc(t)}</option>`).join('');
const qlist=()=>items().filter(i=>i.spot===V.id&&i.level===V.l).map(i=>irow(i)).join('')||'<p>这一格还没有记东西。</p>';
const VIEWS={
 home(){const a=items();return`<div class="top"><h1>我的家</h1>${a.length?`<button class="txt" data-a="copy">复制清单</button>`:''}</div><p>${a.length?`记了 ${a.length} 件东西`:'还没有记东西。点一个房间，或直接点房子里的柜子开始。'}</p>`+
  ROOMS.map(r=>`<button class="row" data-a="room" data-id="${r.id}"><span>${esc(rn(r.id))}<small>${r.area} m²，${spots().filter(s=>s.room===r.id).length} 个收纳位</small></span><em>${n(a.filter(i=>roomOf(i)===r.id))}</em></button>`).join('')+'<div class="acts"><button class="txt" data-a="logout">退出登录</button></div>'},
 room(){const a=items().filter(i=>roomOf(i)===V.id),loose=a.filter(i=>!spot(i.spot)),ss=spots().filter(s=>s.room===V.id);
  return top(rn(V.id),'home')+(ss.length?ss.map(s=>`<button class="row" data-a="spot" data-id="${esc(s.id)}"><span>${esc(s.name)}<small>${esc(s.levels.map(l=>l.n).join('、'))}</small></span><em>${n(a.filter(i=>i.spot===s.id))}</em></button>`).join(''):'<p>这里还没有柜子或架子，先加一个收纳位。</p>')+
  (loose.length?`<h2>放在房间里</h2>${loose.map(i=>irow(i)).join('')}`:'')+`<div class="acts"><button class="go" data-a="newspot">加收纳位</button><button data-a="add">记东西</button><button class="txt" data-a="rename">改房间名</button></div>`},
 spot(){const s=spot(V.id);if(!s){V={v:'home'};return VIEWS.home()}const a=items().filter(i=>i.spot===s.id),rest=a.filter(i=>!s.levels.some(l=>l.i===i.level));
  return top(s.name,'toroom')+`<p>${esc(rn(s.room))}。点上面的${s.levels.length>1?'某一格':'家具'}，或在这里选，就能记东西。</p>`+s.levels.map(l=>{const k=a.filter(i=>i.level===l.i);return`<button class="row" data-a="level" data-id="${esc(s.id)}" data-l="${esc(l.i)}"><span>${esc(l.n)}${k.length?`<small>${esc(k.map(i=>i.name).join('、'))}</small>`:''}</span><em>${n(k)}</em></button>`}).join('')+
  (rest.length?`<h2>没写哪一层</h2>${rest.map(i=>irow(i)).join('')}`:'')+`<div class="acts"><button data-a="move">挪位置</button><button data-a="editspot">改名称、分层、尺寸</button></div>`},
 level(){const s=spot(V.id),j=s?s.levels.findIndex(l=>l.i===V.l):-1;if(j<0){V=s?{v:'spot',id:V.id}:{v:'home'};return VIEWS[V.v]()}const l=s.levels[j];
  return top(l.n,'tospot')+`<p>${esc(rn(s.room))} › ${esc(s.name)}</p><form id="fq"><label for="qname">放了什么（一次可写多件，用顿号隔开）</label><div class="quick"><input id="qname" maxlength="300" value="${esc(V.t)}" placeholder="护照、户口本" autocomplete="off" enterkeyhint="done"><button class="go">记下</button></div></form><div id="qlist">${qlist()}</div><div class="acts">${s.levels.length>1?'<button data-a="step" data-d="-1">上一格</button><button data-a="step" data-d="1">下一格</button>':''}<button class="txt" data-a="add" data-l="${esc(l.i)}">带数量和照片记录</button></div>`},
 item(){const i=V.id?D.items.get(V.id):null;const g=V.f||i||{room:V.room,spot:V.spot,level:V.level,qty:1};const s=spot(g.spot);
  return top(i?'修改物品':'记东西','back')+`<form id="fi"><label>名称${i?'':'（可以一次写多件，用顿号隔开）'}<input id="iname" required maxlength="300" value="${esc(g.name)}" placeholder="护照、户口本" autocomplete="off"></label>
  <label>放在哪<select id="ispot">${ROOMS.map(r=>`<optgroup label="${esc(rn(r.id))}">${opts([['room:'+r.id,rn(r.id)+'（不放柜子里）'],...spots().filter(s=>s.room===r.id).map(s=>[s.id,rn(r.id)+' › '+s.name])],s?s.id:'room:'+g.room)}</optgroup>`).join('')}</select></label>
  <label id="lwrap"${s?'':' hidden'}>哪一层<select id="ilevel">${s?opts([['','不写'],...s.levels.map(l=>[l.i,l.n])],g.level):''}</select></label>
  <label>数量<input id="iqty" type="number" inputmode="numeric" min="1" max="9999" value="${esc(g.qty||1)}"></label>
  <label>备注<input id="inote" maxlength="300" value="${esc(g.note)}" placeholder="在蓝色文件袋里" autocomplete="off"></label>
  ${draftPic||g.photo?`<img id="pic" src="${draftPic?draftPic.url:esc(window.photoUrl(g.photo))}" alt="物品照片">`:''}
  ${assets?`<label>照片<input id="ifile" type="file" accept="image/*"></label>`:''}
  <div class="acts"><button class="go">保存</button>${i?'<button type="button" class="txt" data-a="delitem">删除</button>':''}</div></form>`},
 editspot(){const s=V.id?spot(V.id):null,t=V.f?.type||s?.type||'wardrobe',T=TYPES[t],g=V.f||s||{};
  return top(s?'修改收纳位':'加收纳位','back')+`<form id="fs"><label>类型<select id="stype">${opts(Object.entries(TYPES).map(([k,v])=>[k,v[0]]),t)}</select></label>
  <label>名称<input id="sname" required maxlength="40" value="${esc(g.name??T[0])}" autocomplete="off"></label>
  <label>分层，从上到下，用顿号隔开<input id="slev" required maxlength="300" value="${esc(g.lev??(s?s.levels.map(l=>l.n).join('、'):T[4]))}" autocomplete="off"></label>
  <div class="duo">${[['w','宽',1],['d','深',2],['h','高',3]].map(([k,l,j])=>`<label>${l}（厘米）<input id="s${k}" type="number" inputmode="numeric" min="10" max="600" required value="${esc(g[k+'c']??Math.round((s?s[k]:T[j])*100))}"></label>`).join('')}</div>
  <div class="acts"><button class="go">${s?'保存':'放进房间'}</button>${s?'<button type="button" class="txt" data-a="delspot">删除</button>':''}</div></form>`},
 rename(){return top('改房间名','back')+`<form id="fr"><label>名称<input id="rname" required maxlength="20" value="${esc(V.f?.name??rn(V.id))}" autocomplete="off"></label><div class="acts"><button class="go">保存</button></div></form>`},
 find(){const q=$('q').value.trim().toLowerCase(),w=q.split(/\s+/),a=items().filter(i=>{const t=[i.name,i.note,path(i)].join(' ').toLowerCase();return w.every(k=>t.includes(k))});V.hits=a;
  return`<h1>${a.length?`找到 ${a.length} 件`:'没找到'}</h1>`+(a.length?a.map(i=>irow(i,1)).join(''):'<p>换个叫法试试，也可以搜房间名或柜子名。</p>')}};
const isForm=()=>['item','editspot','rename'].includes(V.v);
function paint(){view.innerHTML=VIEWS[V.v]()}
function marks(){const ss=spots(),cnt=f=>{const k=items().filter(f).length;return k?' '+k:''};let L=[],hot=[];
 if(V.v==='find'){hot=[...new Set(V.hits.map(i=>i.spot))].filter(spot);const by={};V.hits.forEach(i=>{const s=spot(i.spot),r=ROOMS.find(r=>r.id===roomOf(i));if(!r)return;const k=s?s.id:r.id;(by[k]=by[k]||{s,r,a:[]}).a.push(i.name)});
  L=Object.values(by).slice(0,12).map(({s,r,a})=>({text:a[0].slice(0,10)+(a.length>1?` 等 ${a.length} 件`:''),on:1,x:s?s.x:X(r.at[0]),y:s?topOf(s)+.25:.1,z:s?s.z:Z(r.at[1])}))}
 else{const f=V.spot||(['spot','level','editspot'].includes(V.v)?V.id:null),R=V.v==='room'?V.id:spot(f)?.room||V.room;
  if(f&&spot(f))hot=[f];
  const lev=V.v==='level'?V.l:null;if(H&&f&&(V.v==='spot'||lev)){const s=spot(f);L=H.zones(f).map(z=>{const k=items().filter(i=>i.spot===f&&i.level===z.level).length,on=z.level===lev;return{text:on?s.levels.find(l=>l.i===z.level).n:k?String(k):'+',on,dot:!on,spot:f,level:z.level,x:z.x,y:z.y,z:z.z}});if(s.levels.length>1||L.length){H.setLabels(L);H.light(hot,false,lev);return}}
  L=R?ss.filter(s=>s.room===R).map(s=>({text:s.name+cnt(i=>i.spot===s.id),on:s.id===f,x:s.x,y:topOf(s)+.2,z:s.z})):ROOMS.map(r=>({text:rn(r.id)+cnt(i=>roomOf(i)===r.id),x:X(r.at[0]),y:.1,z:Z(r.at[1])}))}
 if(H){H.setLabels(L);H.light(hot,V.v==='find'||!!moving)}}
function sync(){if(moving)return;H?.setSpots(spots());if(V.v==='level'&&$('qlist')&&spot(V.id)?.levels.some(l=>l.i===V.l))$('qlist').innerHTML=qlist();else if(!isForm())paint();marks()}
const at=v=>['spot','level','editspot'].includes(v.v)?v.id:v.spot;
function show(v,still){const was=at(V);V=v;draftPic=still?draftPic:null;paint();$('sheet').scrollTop=0;marks();if(!H)return;
 if(v.v==='home')H.home();else if(v.v==='room')H.room(v.id);else{const s=spot(at(v));if(s){if(was!==s.id)H.spot(s)}else if(v.room)H.room(v.room)}}
const back=()=>{const f=V.from;show(f||{v:'home'})};
const loc=()=>V.v==='spot'||V.v==='level'?{spot:V.id,room:spot(V.id).room}:{room:V.id};
function values(){const g=i=>$(i)?.value;if(V.v==='item'){const p=g('ispot'),s=spot(p);return{name:g('iname'),spot:s?p:'',room:s?s.room:p.slice(5),level:s?g('ilevel'):'',qty:Math.max(1,parseInt(g('iqty'))||1),note:g('inote').trim(),photo:D.items.get(V.id)?.photo||''}}
 if(V.v==='editspot')return{type:g('stype'),name:g('sname'),lev:g('slev'),wc:g('sw'),dc:g('sd'),hc:g('sh')};if(V.v==='rename')return{name:g('rname')}}
// 输入框里还有没保存的字，先别切走
const pending=()=>{if(V.v==='level'&&$('qname')?.value.trim()){say('先点“记下”保存这一格');return true}return false};
const A={
 logout(){window.homeLogout()},
 home(){$('q').value='';show({v:'home'})},room:d=>show({v:'room',id:d.id}),spot(d){const s=spot(d.id);if(s)show(s.levels.length===1?{v:'level',id:s.id,l:s.levels[0].i}:{v:'spot',id:s.id})},
 level:d=>show({v:'level',id:d.id,l:d.l}),tospot(){const s=spot(V.id);s&&s.levels.length>1?show({v:'spot',id:s.id}):A.toroom()},
 step(d){const s=spot(V.id),k=s.levels.length;if(pending())return;show({v:'level',id:s.id,l:s.levels[(s.levels.findIndex(l=>l.i===V.l)+ +d.d+k)%k].i})},toroom(){show({v:'room',id:spot(V.id)?.room||'liv'})},back,
 add(d){show({v:'item',...loc(),level:d.l||'',from:V});$('iname').focus({preventScroll:true})},
 item(d){const i=D.items.get(d.id);if(i)show({v:'item',id:i.id,spot:i.spot,room:roomOf(i),from:V})},
 goto(d){const i=D.items.get(d.id);if(!i)return;$('q').blur();const s=spot(i.spot);show(s?s.levels.some(l=>l.i===i.level)?{v:'level',id:s.id,l:i.level}:{v:'spot',id:s.id}:{v:'room',id:roomOf(i)});say(i.name+'：'+path(i))},
 newspot(){show({v:'editspot',room:V.id,from:V})},editspot(){show({v:'editspot',id:V.id,from:V})},rename(){show({v:'rename',id:V.id,room:V.id,from:V})},
 async delitem(){const i=D.items.get(V.id);if(i&&await save('items',i.id,null)){back();say('已删除 '+i.name,'撤销',()=>save('items',i.id,strip(i)))}},
 async delspot(){const s=spot(V.id),k=items().filter(i=>i.spot===s.id).length;if(k){say(`里面还记着 ${k} 件东西，先把它们移走或删掉`);return}
  if(await save('spots',s.id,{...strip(s),gone:true})){show({v:'room',id:s.room});say('已删除 '+s.name,'撤销',()=>save('spots',s.id,strip(s)))}},
 move(){if(!H)return;const s={...spot(V.id)};moving=s;H.move(s);H.light([s.id],true);$('move').hidden=false;$('find').hidden=true;view.innerHTML=`<h1>挪动${esc(s.name)}</h1><p>按住黄色的${esc(s.name)}拖动，拖不进墙里。拖别处可以转动视角。</p>`;H.room(s.room)},
 turn(){const s=moving;for(let k=1;k<4;k++){const t={...s,r:(s.r+k)%4},r=ROOMS.find(r=>r.id===s.room);for(const[x,z]of[[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2],[.45,0],[-.45,0],[0,.45],[0,-.45]]){const u={...t,x:t.x+x,z:t.z+z};if(fits(r,u)){Object.assign(s,u);H.lift(s);return}}}say('这里转不开，先拖到宽一点的地方')},
 async moved(){const s=moving;H.move(null);moving=null;$('move').hidden=true;$('find').hidden=false;await save('spots',s.id,strip(s));H.setSpots(spots());V={v:'home'};show({v:'spot',id:s.id})},
 async copy(){const t=ROOMS.map(r=>{const a=items().filter(i=>roomOf(i)===r.id);return a.length?`【${rn(r.id)}】\n`+a.map(i=>`${i.name}${i.qty>1?' × '+i.qty:''}：${path(i)}${i.note?'（'+i.note+'）':''}`).join('\n'):''}).filter(Boolean).join('\n\n');try{await navigator.clipboard.writeText(t);say('清单已复制')}catch{say('复制失败，请再点一次')}}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a]?.(b.dataset)});
$('home').onclick=()=>{if(!moving)A.home()};
$('q').oninput=()=>{if($('q').value.trim()){V={v:'find'};paint();marks();H?.home()}else show({v:'home'})};
$('q').onkeydown=e=>{if(e.key==='Enter')$('q').blur()};
view.addEventListener('change',e=>{const id=e.target.id;
 if(id==='ispot'){V.f=values();V.f.level='';paint()}
 if(id==='stype'){const o=V.f?.type||spot(V.id)?.type||'wardrobe',f=values(),T=TYPES[f.type];if(f.name===TYPES[o][0])f.name=T[0];if(!V.id){f.lev=T[4];f.wc=T[1]*100;f.dc=T[2]*100;f.hc=Math.round(T[3]*100)}V.f=f;paint()}
 if(id==='ifile'&&e.target.files[0])shrink(e.target.files[0]).then(p=>{V.f=values();draftPic=p;paint()},()=>say('这张照片读不出来，换一张试试'))});
async function shrink(f){const u=URL.createObjectURL(f),im=new Image();im.src=u;await im.decode();const k=Math.min(1,1280/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);const blob=await new Promise((y,x)=>c.toBlob(b=>b?y(b):x(),'image/jpeg',.82));return{blob,url:URL.createObjectURL(blob)}}
let busy=false;
view.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;try{
 if(e.target.id==='fr'){const nm=$('rname').value.trim(),id=V.id;if(nm&&await save('rooms',id,{name:nm}))show({v:'room',id});return}
 if(e.target.id==='fi'){const f=values(),old=D.items.get(V.id),names=old?[f.name.trim()]:f.name.split(/[、\n]/).map(s=>s.trim()).filter(Boolean);if(!names[0])return;
  if(!db){say('还没连上存储，暂时存不了');return}
  if(draftPic&&assets)try{f.photo=(await assets.upload(draftPic.blob)).id}catch(x){say('照片没传上，请再试一次');return}
  const done=[];for(const nm of names){if(!await save('items',old?old.id:uid(),{...f,name:nm,at:Date.now()}))break;done.push(nm)}
  if(done.length<names.length){if(done.length){$('iname').value=names.slice(done.length).join('、')}return}
  show(f.spot?f.level?{v:'level',id:f.spot,l:f.level}:{v:'spot',id:f.spot}:{v:'room',id:f.room});say(names.length>1?`记好了 ${names.length} 件`:'记好了');return}
 if(e.target.id==='fq'){const s=spot(V.id),l=V.l,names=$('qname').value.split(/[、,，\n]/).map(t=>t.trim()).filter(Boolean);if(!s||!names.length)return;let k=0;for(const nm of names){if(!await save('items',uid(),{name:nm,spot:s.id,room:s.room,level:l,qty:1,note:'',photo:'',at:Date.now()}))break;k++}
  if(V.v==='level'&&V.l===l&&$('qname')){$('qname').value=names.slice(k).join('、');V.t=''}if(k===names.length)say(k>1?`记好了 ${k} 件`:'记好了');return}
 if(e.target.id==='fs'){const f=values(),old=spot(V.id),levels=lv(f.lev,old?.levels);if(!levels.length||!f.name.trim())return;
  let s={...(old||{id:uid(),room:V.room,r:0,x:0,z:0}),type:f.type,name:f.name.trim(),levels,w:f.wc/100,d:f.dc/100,h:f.hc/100};
  const others=spots().filter(o=>o.id!==s.id);if(!old||!fits(ROOMS.find(r=>r.id===s.room),s)&&(old.w!==s.w||old.d!==s.d))s=place(s,others);
  if(await save('spots',s.id,strip(s))){show({v:'spot',id:s.id});if(!old)say('放好了，位置不对可以点“挪位置”')}}
 }finally{busy=false}});
// 启动
paint();
requestAnimationFrame(()=>{try{H=makeScene($('gl'),$('stage'),$('tags'),u=>{if(moving||isForm()||pending())return;$('q').value='';if(!u.spot)return A.room({id:u.room});if(at(V)===u.spot&&u.level!==undefined)A.level({id:u.spot,l:u.level});else A.spot({id:u.spot})});$('load').remove();sync();
 const hot=window.claude?.hot,boot=d=>{if(d&&d.V){V=d.V;V.f=d.f||undefined;show(V)}};hot?.snapshot?.(()=>isForm()&&!moving?{V:{...V,f:undefined},f:values()}:{V:V.v==='find'?{v:'home'}:V.v==='level'?{...V,t:$('qname')?.value}:V});hot?.ready?hot.ready(boot):boot(hot?.data)}catch(e){console.error(e);$('load').textContent='这台设备显示不了 3D，下面的列表照常能用'}});
const warn=t=>{$('warn').textContent=t;$('warn').hidden=!t};
(async()=>{const off=setTimeout(()=>warn('正在连接存储，连上之前先别急着记东西。'),10000);
 try{db=await window.claude?.use?.('db')||null}catch{}
 if(!db){clearTimeout(off);warn('没连上存储，现在记的东西存不下来。请重新打开页面。');return}
 for(const c of['items','spots','rooms'])db.collection(c).onSnapshot(s=>{D[c]=new Map(s.docs.map(d=>[d.id,{...d.data(),id:d.id}]));if(++ready>=3){clearTimeout(off);warn('')}sync()},()=>warn('读取记录时出错了，请重新打开页面。'));
 try{assets=await window.claude.use('assets')}catch{}})();
}
