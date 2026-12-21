/* Book flip on the open web: one shared archive on Supabase. Everyone can look,
   anyone signed in with Google can add books and change or remove their own. Downloads go to the browser. */
(()=>{
if(window.claude)return;
const URL_='https://klbkhuupwwfdnngjeiga.supabase.co',KEY='sb_publishable__aDLfhdsaedOquT5pLHZ8Q_FGn3cTug';
const sb=window.supabase.createClient(URL_,KEY);
window.__blob=id=>id?`${URL_}/storage/v1/object/public/files/${id}`:'';
window.__me=null;
const $=id=>document.getElementById(id);
const busy=(m,ms)=>{const b=$('busy');if(!b)return;b.textContent=m;if(ms)setTimeout(()=>{if(b.textContent===m)b.textContent=''},ms)};

/* ---------- sign in ---------- */
let user=null;
function paint(){
  window.__me=user?user.id:null;const a=$('auth');if(!a)return;
  a.textContent=user?'Sign out':'Sign in';a.title=user?(user.email||''):'Sign in with Google to add books';
}
function signIn(){sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}})}
addEventListener('DOMContentLoaded',()=>{
  const tabs=$('tabs');if(tabs){const b=document.createElement('button');b.id='auth';b.type='button';tabs.append(b);
    b.onclick=async()=>{if(user){await sb.auth.signOut()}else signIn()}}
  paint();
  /* adding needs an account: ask before the dialog opens */
  $('add')?.addEventListener('click',e=>{if(user)return;e.stopImmediatePropagation();e.preventDefault();
    busy('Sign in with Google to add books. Then open the PDF again.',5000);setTimeout(signIn,1600)},true);
});
sb.auth.onAuthStateChange((_e,s)=>{const was=user&&user.id;user=s?s.user:null;paint();if((user&&user.id)!==was)refresh()});

/* ---------- books ---------- */
const subs=new Set();
const toDoc=r=>({id:r.id,data:()=>({...r.data,owner:r.owner,created:r.data.created||r.created})});
async function refresh(){
  const {data,error}=await sb.from('books').select('*').order('created');
  if(error){subs.forEach(s=>s.err&&s.err(error));return}
  const snap={docs:data.map(toDoc),metadata:{fromCache:false}};subs.forEach(s=>s.f(snap));
}
sb.channel('books').on('postgres_changes',{event:'*',schema:'public',table:'books'},()=>refresh()).subscribe();
const need=()=>{if(!user){signIn();throw new Error('Sign in first')}};
const books={
  onSnapshot(f,err){const s={f,err};subs.add(s);refresh();return()=>subs.delete(s)},
  async add(o){need();const {data,error}=await sb.from('books').insert({data:o,created:o.created||Date.now()}).select('id').single();if(error)throw error;refresh();return{id:data.id}},
  doc:id=>({
    async update(f){need();const {data:r,error:e1}=await sb.from('books').select('data').eq('id',id).single();if(e1)throw e1;
      const {error}=await sb.from('books').update({data:{...r.data,...f}}).eq('id',id);if(error)throw error;refresh()},
    async delete(){need();const {error}=await sb.from('books').delete().eq('id',id);if(error)throw error;refresh()}})
};
const EXT={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const caps={
  downloads:{async save({filename,data}){const a=document.createElement('a'),u=URL.createObjectURL(data);a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return{status:'saved'}}},
  db:{collection:n=>n==='books'?books:null},
  assets:{
    async upload(blob,o={}){need();const type=o.type||blob.type||'application/octet-stream';
      const path=`${user.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2,8)}.${EXT[type]||'bin'}`;
      const {error}=await sb.storage.from('files').upload(path,blob,{contentType:type,cacheControl:'31536000'});if(error)throw error;return{id:path}},
    async delete(id){await sb.storage.from('files').remove([id])}}
};
const ready=sb.auth.getSession().then(({data})=>{user=data.session?data.session.user:null;paint()}).catch(()=>{});
window.claude={use:async k=>{await ready;return caps[k]||null}};
})();
