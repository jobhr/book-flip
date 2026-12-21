/* Sign-in popup: finishes the Google login, tells the Book flip page and closes. */
(async()=>{
const m=document.getElementById('m');
const sb=window.supabase.createClient('https://klbkhuupwwfdnngjeiga.supabase.co','sb_publishable__aDLfhdsaedOquT5pLHZ8Q_FGn3cTug',{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true}});
const err=new URLSearchParams(location.search).get('error_description')||new URLSearchParams(location.hash.slice(1)).get('error_description');
let ok=false;
if(!err){for(let i=0;i<20&&!ok;i++){const {data}=await sb.auth.getSession();ok=!!data.session;if(!ok)await new Promise(r=>setTimeout(r,250))}}
const msg={type:'bookflip-auth',ok,error:err||(ok?'':'Sign-in did not finish')};
if(window.opener&&!window.opener.closed){window.opener.postMessage(msg,location.origin);m.textContent=ok?'Signed in. You can close this window.':msg.error;setTimeout(()=>window.close(),ok?300:4000)}
else{m.textContent=ok?'Signed in.':msg.error;setTimeout(()=>location.replace('./'),ok?600:4000)}
})();
