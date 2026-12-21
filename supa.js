/* Book flip on the open web: one shared archive on Supabase.
   Signing in with Google is needed to see the archive and to add books.
   Everyone signed in sees the same books; only the person who added a book can change or remove it.
   Files are private: they are opened through short-lived signed links. Downloads go to the browser. */
(()=>{
if(window.top!==window.self){document.documentElement.style.display='none';try{window.top.location=window.self.location}catch(e){}return}  /* never inside someone else's frame */
if(window.claude)return;
/* a newer version online? load it, instead of running what the browser kept */
const BUILD='23202d11a7';
fetch('version.txt',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(v=>{v=v.trim();
  if(v&&v!==BUILD&&sessionStorage.getItem('bf-reload')!==v){sessionStorage.setItem('bf-reload',v);location.reload()}}).catch(()=>{});
const URL_='https://klbkhuupwwfdnngjeiga.supabase.co',KEY='sb_publishable__aDLfhdsaedOquT5pLHZ8Q_FGn3cTug';
const sb=window.supabase.createClient(URL_,KEY,{auth:{flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:true}});
const $=id=>document.getElementById(id);
const busy=(m,ms)=>{const b=$('busy');if(!b)return;b.textContent=m;if(ms)setTimeout(()=>{if(b.textContent===m)b.textContent=''},ms)};

/* ---------- signed links for private files ---------- */
const signed=new Map();
window.__blob=id=>signed.get(id)||'';
async function sign(ids){
  ids=[...new Set(ids.filter(id=>typeof id==='string'&&/^[0-9a-f-]{36}\/[a-z0-9]+\.(pdf|jpg|png|webp)$/.test(id)))];
  for(let i=0;i<ids.length;i+=100){const {data}=await sb.storage.from('files').createSignedUrls(ids.slice(i,i+100),7200);
    for(const d of data||[])if(d.signedUrl&&!d.error)signed.set(d.path,d.signedUrl)}
}

/* ---------- sign in through a popup, so an open PDF is not lost ---------- */
let user=null,pending=null;
function paint(){
  window.__me=user?user.id:null;const a=$('auth');if(!a)return;
  a.classList.toggle('in',!!user);a.title=user?who(user):'Sign in';a.setAttribute('aria-label',user?'Account':'Sign in');
  
}
/* username accounts: no email is ever sent; the name maps to an internal address that is never mailed */
const UDOM='users.book-flip.app';
const who=u=>(u.user_metadata&&u.user_metadata.username)||(u.email||'').replace('@'+UDOM,'')||'Signed in';
async function done(menu){const {data}=await sb.auth.getSession();user=data.session?data.session.user:null;paint();menu.hidden=true;
  if(user){await refresh();const f=pending;pending=null;if(f)f()}}
async function nameSignIn(create){
  const menu=$('authMenu'),name=$('uName').value.trim().toLowerCase(),pw=$('uPass').value,msg=$('uMsg');msg.textContent='';
  if(!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(name)){msg.textContent='Username: 3–24 letters, numbers, . _ -';return}
  if(pw.length<6){msg.textContent='Password: at least 6 characters';return}
  $('uGo').disabled=true;
  try{
    if(create){const r=await fetch(URL_+'/functions/v1/account',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({username:name,password:pw})});
      const j=await r.json().catch(()=>({}));if(!r.ok){msg.textContent=j.error||'Could not create the account';return}}
    const {error}=await sb.auth.signInWithPassword({email:name+'@'+UDOM,password:pw});
    if(error){msg.textContent=/invalid/i.test(error.message)?'Wrong username or password':'Sign-in did not work';return}
    $('uPass').value='';await done(menu);
  }catch(e){msg.textContent='No connection'}finally{$('uGo').disabled=false}
}
/* Google's own button: the account screen then names jobhr.github.io, not the database address */
const GID='354454728693-lbkvu63b38f6eqbgfgh7oi826nlvcrs5.apps.googleusercontent.com';
let gsi=null;
function loadGsi(){return gsi||(gsi=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>{gsi=null;no()};document.head.append(s)}))}
async function signIn(then){
  pending=then||null;const menu=$('authMenu');menu.hidden=false;$('authMail').textContent='Sign in to see and add books';
  const box=$('gbtn');box.replaceChildren();box.hidden=false;$('authOut').hidden=true;$('uForm').hidden=false;$('uMsg').textContent='';
  try{await loadGsi()}catch(e){busy('Google sign-in could not load',4000);return}
  const raw=crypto.getRandomValues(new Uint8Array(24)).reduce((t,b)=>t+b.toString(16).padStart(2,'0'),'');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))].map(b=>b.toString(16).padStart(2,'0')).join('');
  google.accounts.id.initialize({client_id:GID,nonce:hash,ux_mode:'popup',use_fedcm_for_button:true,
    callback:async r=>{const {error}=await sb.auth.signInWithIdToken({provider:'google',token:r.credential,nonce:raw});
      if(error){busy('Sign-in did not work',4000);return}
      await done(menu)}});
  google.accounts.id.renderButton(box,{type:'standard',theme:'outline',size:'medium',text:'signin_with',shape:'pill',logo_alignment:'left'});
}
sb.auth.onAuthStateChange((ev,s)=>{const was=user&&user.id;user=s?s.user:null;paint();
  if((user&&user.id)!==was){refresh();if(!user&&document.body.dataset.mode==='archive')document.querySelector('#tabs button[data-m=flip]')?.click()}});

addEventListener('DOMContentLoaded',()=>{
  const tabs=$('tabs');
  /* account circle, bottom left */
  const b=document.createElement('button');b.id='auth';b.type='button';document.body.append(b);
  const menu=document.createElement('div');menu.id='authMenu';menu.className='chip';menu.hidden=true;
  const mail=document.createElement('span');mail.id='authMail';const out=document.createElement('button');out.type='button';out.className='L';out.id='authOut';out.textContent='Sign out';
  const g=document.createElement('div');g.id='gbtn';g.hidden=true;
  const f=document.createElement('form');f.id='uForm';f.hidden=true;f.autocomplete='on';
  f.innerHTML='<span class="uOr">or with a username</span><input id="uName" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Username" maxlength="24" required><input id="uPass" name="password" type="password" autocomplete="current-password" placeholder="Password" minlength="6" maxlength="72" required><span id="uMsg" role="status"></span><button id="uGo" class="L" type="submit">Sign in</button><button id="uNew" type="button">New here? Create an account</button>';
  menu.append(mail,g,f,out);document.body.append(menu);
  let create=false;
  const mode=c=>{create=c;$('uGo').textContent=c?'Create account':'Sign in';$('uNew').textContent=c?'I have an account':'New here? Create an account';$('uPass').autocomplete=c?'new-password':'current-password';$('uMsg').textContent=''};
  $('uNew').onclick=e=>{e.stopPropagation();mode(!create)};
  f.onsubmit=e=>{e.preventDefault();nameSignIn(create)};
  f.addEventListener('click',e=>e.stopPropagation());
  b.onclick=e=>{e.stopPropagation();if(!menu.hidden){menu.hidden=true;return}if(user){$('gbtn').hidden=true;$('uForm').hidden=true;out.hidden=false;$('authMail').textContent=who(user);menu.hidden=false}else signIn()};
  out.onclick=async()=>{menu.hidden=true;await sb.auth.signOut();signed.clear()};
  addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target))menu.hidden=true});
  if(tabs){
    /* the archive is for signed-in visitors */
    const arch=tabs.querySelector('button[data-m=archive]');
    arch?.addEventListener('click',e=>{if(user)return;e.stopImmediatePropagation();e.preventDefault();busy('Sign in to see the archive',3000);signIn(()=>arch.click())},true);}
  const add=$('add');
  add?.addEventListener('click',e=>{if(user)return;e.stopImmediatePropagation();e.preventDefault();busy('Sign in to archive',3000);signIn(()=>add.click())},true);
  paint();
});

/* ---------- books: nothing from the database reaches the page unchecked ---------- */
const HEX=/^#[0-9a-fA-F]{6}$/,str=(v,n)=>typeof v==='string'?v.slice(0,n):'',num=(v,lo,hi,d)=>{v=+v;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
const pick=(v,list,d)=>list.includes(v)?v:d,hex=(v,d='')=>typeof v==='string'&&HEX.test(v)?v:d,fid=v=>typeof v==='string'&&/^[0-9a-f-]{36}\/[a-z0-9]+\.(pdf|jpg|png|webp)$/.test(v)?v:null;
function clean(d){d=d&&typeof d==='object'?d:{};return{
  title:str(d.title,200),credit:str(d.credit,200),desc:str(d.desc,4000),spine:str(d.spine,120),
  link:typeof d.link==='string'&&/^https:\/\/[^\s"'<>\\]+$/.test(d.link)?d.link.slice(0,500):'',
  cover:pick(d.cover,['soft','hard','round','swiss','staple'],'soft'),finish:pick(d.finish,['matte','gloss','cloth'],'matte'),
  spineDir:pick(d.spineDir,['down','up'],'down'),paper:str(d.paper,20),weight:num(d.weight,40,400,115),
  color:hex(d.color,'#cccccc'),cloth:hex(d.cloth,''),spineColor:hex(d.spineColor,''),edge:hex(d.edge,''),ribbon:hex(d.ribbon,''),band:hex(d.band,''),
  w_mm:num(d.w_mm,20,1000,148),h_mm:num(d.h_mm,20,1000,210),pages:num(d.pages,1,5000,8),
  pdfParts:Array.isArray(d.pdfParts)?d.pdfParts.map(fid).filter(Boolean).slice(0,40):[],coverId:fid(d.coverId),backId:fid(d.backId),created:num(d.created,0,1e15,0)}}
const subs=new Set();let rows=[];
async function refresh(){
  if(!user){rows=[];emit();return}
  const {data,error}=await sb.from('books').select('id,owner,created,data').order('created');
  if(error){subs.forEach(s=>s.err&&s.err(error));return}
  rows=data.map(r=>({id:r.id,owner:r.owner,created:r.created,d:clean(r.data)}));
  await sign(rows.flatMap(r=>[r.d.coverId,r.d.backId,...r.d.pdfParts]));emit();
}
function emit(){const snap={docs:rows.map(r=>({id:r.id,data:()=>({...r.d,owner:r.owner,created:r.d.created||r.created})})),metadata:{fromCache:false}};subs.forEach(s=>s.f(snap))}
sb.channel('books').on('postgres_changes',{event:'*',schema:'public',table:'books'},()=>refresh()).subscribe();
setInterval(()=>{if(user)refresh()},90*60*1000); /* signed links last two hours */
const need=()=>{if(!user)throw new Error('Sign in first')};
const books={
  onSnapshot(f,err){const s={f,err};subs.add(s);refresh();return()=>subs.delete(s)},
  async add(o){need();const {data,error}=await sb.from('books').insert({data:o,created:o.created||Date.now()}).select('id').single();if(error)throw error;await refresh();return{id:data.id}},
  doc:id=>({
    async update(f){need();const {data:r,error:e1}=await sb.from('books').select('data').eq('id',id).single();if(e1)throw e1;
      const {error}=await sb.from('books').update({data:{...r.data,...f}}).eq('id',id);if(error)throw error;await refresh()},
    async delete(){need();const {error}=await sb.from('books').delete().eq('id',id);if(error)throw error;await refresh()}})
};
const EXT={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const caps={
  downloads:{async save({filename,data}){const a=document.createElement('a'),u=URL.createObjectURL(data);a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return{status:'saved'}}},
  db:{collection:n=>n==='books'?books:null},
  assets:{
    async upload(blob,o={}){need();const type=o.type||blob.type;if(!EXT[type])throw new Error('Unsupported file type');
      const path=`${user.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2,10)}.${EXT[type]}`;
      const {error}=await sb.storage.from('files').upload(path,blob,{contentType:type,cacheControl:'3600',upsert:false});
      if(error)throw error;await sign([path]);return{id:path}},
    async delete(id){if(fid(id))await sb.storage.from('files').remove([id])}}
};
const ready=sb.auth.getSession().then(({data})=>{user=data.session?data.session.user:null;paint()}).catch(()=>{});
window.claude={use:async k=>{await ready;return caps[k]||null}};
})();
