/* Book flip outside Claude: downloads go to the browser, the archive and its files live in this browser (IndexedDB). */
(()=>{
if(window.claude)return;
const open=new Promise((ok,no)=>{const r=indexedDB.open('bookflip',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('books',{keyPath:'id'});r.result.createObjectStore('files')};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(store,mode,fn)=>{const d=await open;return new Promise((ok,no)=>{const t=d.transaction(store,mode),s=t.objectStore(store),q=fn(s);
  t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})};
const urls=new Map();
window.__blob=id=>urls.get(id)||'';
const ready=(async()=>{try{const d=await open;await new Promise(ok=>{const c=d.transaction('files').objectStore('files').openCursor();
  c.onsuccess=()=>{const k=c.result;if(!k)return ok();urls.set(k.key,URL.createObjectURL(k.value));k.continue()};c.onerror=()=>ok()})}catch(e){}})();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const subs=new Set();
async function snap(){const list=await tx('books','readonly',s=>s.getAll());
  const s={docs:list.map(r=>({id:r.id,data:()=>{const{id,...x}=r;return x}})),metadata:{fromCache:false}};subs.forEach(f=>f(s))}
const books={
  onSnapshot(f,err){subs.add(f);snap().catch(e=>err&&err(e));return()=>subs.delete(f)},
  async add(o){const id=uid();await tx('books','readwrite',s=>s.put({...o,id}));snap();return{id}},
  doc:id=>({async update(f){const r=await tx('books','readonly',s=>s.get(id));await tx('books','readwrite',s=>s.put({...r,...f,id}));snap()},
    async delete(){await tx('books','readwrite',s=>s.delete(id));snap()}})
};
const caps={
  downloads:{async save({filename,data}){const a=document.createElement('a'),u=URL.createObjectURL(data);a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return{status:'saved'}}},
  db:{collection:n=>n==='books'?books:null},
  assets:{async upload(blob){const id=uid();await tx('files','readwrite',s=>s.put(blob,id));urls.set(id,URL.createObjectURL(blob));return{id}},
    async delete(id){await tx('files','readwrite',s=>s.delete(id));const u=urls.get(id);if(u)URL.revokeObjectURL(u);urls.delete(id)}}
};
try{navigator.storage?.persist?.()}catch(e){}
window.claude={use:async k=>{await ready;return caps[k]||null}};
})();
