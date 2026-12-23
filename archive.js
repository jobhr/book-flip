/* Book flip: archive. Ring (books stand in a slow circle) and Shelf (spines fall in with gravity).
   Saved books live in db "books"; their PDF, cover and back images are artifact assets. */
{
const $=id=>document.getElementById(id), T=THREE, PI=Math.PI, rnd=(a=1)=>(Math.random()*2-1)*a;
const U=1/100; /* scene units per millimetre */
const CAL={offset:1.25,cream:1.5,recycled:1.2,newsprint:1.35,matte:.95,silk:.9,gloss:.8};
const COVER={soft:'Softcover',hard:'Hardcover',round:'Hardcover, round spine',swiss:'Swiss binding',staple:'Stapled'};
const isHard=r=>r.cover==='hard'||r.cover==='round';
const FINISH={matte:'Matte',gloss:'Gloss',cloth:'Cloth'};
const A={books:[],sample:false,view:'ring',sel:null,inspect:null,db:null,assets:null,loaded:false,list:false};
const esc=s=>String(s??'');

/* ---------- small helpers ---------- */
function thickMM(r){const leaves=Math.ceil((r.pages||24)/2),cal=(+r.weight||115)*(CAL[r.paper]||1.2)/1000;
  return Math.max(.7,leaves*cal+({soft:.6,hard:5.4,round:5.4,swiss:.6,staple:.4}[r.cover]||.6))}
function lum(hex){const c=parseInt(hex.slice(1),16);return(.299*(c>>16)+.587*(c>>8&255)+.114*(c&255))/255}
const ink=hex=>lum(hex)>.58?'#111':'#f4f4f2';
function dominant(canvas){
  const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');x.drawImage(canvas,0,0,32,32);
  const d=x.getImageData(0,0,32,32).data,bins=new Map();
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0;
    const k=(r>>4)<<8|(g>>4)<<4|(b>>4),w=.6+sat*6;const o=bins.get(k)||{w:0,r:0,g:0,b:0};o.w+=w;o.r+=r*w;o.g+=g*w;o.b+=b*w;bins.set(k,o)}
  let best=null;for(const o of bins.values())if(!best||o.w>best.w)best=o;
  const h=v=>Math.round(v/best.w).toString(16).padStart(2,'0');return'#'+h(best.r)+h(best.g)+h(best.b);
}
function noise(n,a){const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),d=x.createImageData(n,n);
  for(let i=0;i<d.data.length;i+=4){const v=128+rnd(a);d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);return c}
function toBlob(c,type='image/jpeg',q=.88){return new Promise(r=>c.toBlob(r,type,q))}
function scaled(src,maxH){const k=Math.min(1,maxH/src.height),c=document.createElement('canvas');c.width=Math.round(src.width*k);c.height=Math.round(src.height*k);c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c}

/* ---------- generated surfaces ---------- */
function spineCanvas(r){
  const tmm=thickMM(r),H=Math.max(1400,Math.min(8192,Math.ceil(26*r.h_mm/tmm))),W=Math.max(6,Math.round(H*tmm/r.h_mm)),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const col=r.spineColor||(r.finish==='cloth'?r.cloth||r.color:r.color)||'#ddd',up=r.spineDir==='up';
  if(r.cover==='swiss'){ /* open spine: folded signatures, glue, thread */
    x.fillStyle='#efece4';x.fillRect(0,0,W,H);const sig=Math.max(3,Math.round(W/9));
    for(let i=0;i<W;i+=sig){x.fillStyle=`rgba(90,84,70,${.18+Math.random()*.1})`;x.fillRect(i,0,1.4,H)}
    x.fillStyle='rgba(220,210,170,.35)';x.fillRect(0,0,W,H);
    x.strokeStyle='rgba(60,50,40,.6)';x.lineWidth=1.2;for(let i=sig/2;i<W;i+=sig)for(let y=H*.08;y<H*.95;y+=H*.21){x.beginPath();x.moveTo(i,y);x.lineTo(i,y+H*.06);x.stroke()}
    return c}
  x.fillStyle=col;x.fillRect(0,0,W,H);
  if(r.finish==='cloth'){x.globalAlpha=.3;x.fillStyle=x.createPattern(clothPattern(),'repeat');x.fillRect(0,0,W,H);x.globalAlpha=1}
  if(r.cover==='staple'){x.fillStyle='rgba(0,0,0,.18)';x.fillRect(W/2-.5,0,1,H);
    for(const y of[.27,.73]){x.fillStyle='#b9bbbe';x.fillRect(Math.max(0,W/2-2),H*(y-.026),Math.min(4,W),H*.052)}return c}
  if(W>=16){x.save();if(up){x.translate(W/2,H*.955);x.rotate(-PI/2)}else{x.translate(W/2,H*.045);x.rotate(PI/2)}x.fillStyle=ink(col);const fs=Math.min(W*.5,64);
    x.font=`900 ${fs}px Rubik,Helvetica,Arial,sans-serif`;x.textBaseline='middle';x.fillText(esc(r.spine!=null&&r.spine!==''?r.spine:r.title).toUpperCase().slice(0,80),0,0);
    if(r.credit&&W>=26){x.font=`500 ${fs*.62}px Rubik,Helvetica,Arial,sans-serif`;const tw=x.measureText(esc(r.credit)).width;x.fillText(esc(r.credit).slice(0,40),H*.91-tw,0)}
    x.restore()}
  x.globalCompositeOperation='multiply';const g=x.createLinearGradient(0,0,W,0);g.addColorStop(0,'rgba(0,0,0,.18)');g.addColorStop(.35,'rgba(0,0,0,0)');g.addColorStop(.7,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.22)');x.fillStyle=g;x.fillRect(0,0,W,H);
  return c;
}
let clothC=null;
function clothPattern(){if(clothC)return clothC;const n=32,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,n,n);
  for(let i=0;i<n;i+=2){x.fillStyle=`rgba(255,255,255,${.18+Math.random()*.14})`;x.fillRect(0,i,n,1);x.fillStyle=`rgba(0,0,0,${.14+Math.random()*.1})`;x.fillRect(i,0,1,n)}return clothC=c}
function edgeCanvas(vertical){const n=256,c=document.createElement('canvas');c.width=vertical?n:4;c.height=vertical?4:n;const x=c.getContext('2d');
  for(let i=0;i<n;i++){const v=214+Math.random()*30-(Math.random()<.15?30:0);x.fillStyle=`rgb(${v},${v-3},${v-9})`;vertical?x.fillRect(i,0,1,4):x.fillRect(0,i,4,1)}return c}
const EDGE_U=edgeCanvas(true),EDGE_V=edgeCanvas(false);

/* hinge groove: a soft dent beside the spine, drawn as a decal */
const GROOVE=(()=>{const c=document.createElement('canvas');c.width=64;c.height=4;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,64,0);
  g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.25,'rgba(255,255,255,.22)');g.addColorStop(.42,'rgba(0,0,0,.42)');g.addColorStop(.62,'rgba(0,0,0,.16)');g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,64,4);return c})();
function bandCanvas(col){const c=document.createElement('canvas');c.width=8;c.height=64;const x=c.getContext('2d');
  for(let i=0;i<64;i+=8){x.fillStyle=col;x.fillRect(0,i,8,5);x.fillStyle='rgba(255,255,255,.75)';x.fillRect(0,i+5,8,3)}return c}

/* ---------- 3D books ---------- */
const texCache=new Map();
function texFrom(src,key){if(texCache.has(key))return texCache.get(key);
  const t=typeof src==='string'?new T.TextureLoader().load(src,()=>A.dirty=true):new T.CanvasTexture(src);
  t.encoding=T.sRGBEncoding;t.anisotropy=8;texCache.set(key,t);return t}
function plainCover(r,label){const c=document.createElement('canvas');c.width=400;c.height=Math.round(400*r.h_mm/r.w_mm);const x=c.getContext('2d');
  x.fillStyle=r.finish==='cloth'?r.cloth||r.color:r.color||'#ddd';x.fillRect(0,0,c.width,c.height);
  if(r.finish==='cloth'){x.globalAlpha=.28;x.fillStyle=x.createPattern(clothPattern(),'repeat');x.fillRect(0,0,c.width,c.height);x.globalAlpha=1;x.fillStyle=r.cloth||r.color}
  if(label){x.fillStyle=ink(x.fillStyle);x.font=`900 26px Rubik,Helvetica,sans-serif`;x.fillText(esc(r.title).toUpperCase().slice(0,22),28,52)}return c}
function coverSrc(r,back){const id=back?r.backId:r.coverId;if(id)return __blob(id);const c=back?r._back:r._cover;return c||plainCover(r,!back)}
function mat(r,map,kind){
  const fin=r.finish||'matte';
  if(kind==='paper')return new T.MeshStandardMaterial({map,roughness:r.edge?.8:.95,color:r.edge?new T.Color(r.edge).lerp(new T.Color(1,1,1),.08):0xf3f0e8});
  if(fin==='cloth'&&kind!=='label')return new T.MeshStandardMaterial({map,roughness:.97,bumpMap:texFrom(clothPattern(),'cloth'),bumpScale:.004});
  if(fin==='gloss')return new T.MeshPhysicalMaterial({map,roughness:.35,clearcoat:.6,clearcoatRoughness:.12});
  return new T.MeshStandardMaterial({map,roughness:.82});
}
function clothCover(r,withLabel){ /* cloth board with the cover tipped on as a label */
  const c=plainCover(r,false),x=c.getContext('2d');
  if(withLabel&&r._coverImg){const w=c.width*.62,h=w*r._coverImg.height/r._coverImg.width;x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=6;x.drawImage(r._coverImg,(c.width-w)/2,c.height*.12,w,h)}
  return c}
function buildBook(r,lying){
  const g=new T.Group(),w=r.w_mm*U,h=r.h_mm*U,t=thickMM(r)*U,key=r.id;
  const front=texFrom(coverSrc(r,false),key+':f'),back=texFrom(coverSrc(r,true),key+':b'),spine=texFrom(spineCanvas(r),key+':s'+r.cover+r.finish+(r.cloth||'')+(r.spine||'')+(r.spineDir||'')+(r.spineColor||'')+(r.credit||''));
  const eu=texFrom(EDGE_U,'eu'),ev=texFrom(EDGE_V,'ev');
  const box=(W,H,D,mats)=>{const m=new T.Mesh(new T.BoxGeometry(W,H,D),mats);m.castShadow=m.receiveShadow=true;return m};
  const paperE=[mat(r,eu,'paper'),mat(r,eu,'paper'),mat(r,ev,'paper'),mat(r,ev,'paper')];
  if(isHard(r)){
    const sq=3*U,bd=2.4*U,blockT=t-2*bd,cw=w+sq,ch=h+2*sq;
    const block=box(w,h,blockT,[paperE[0],paperE[1],paperE[2],paperE[3],mat(r,eu,'paper'),mat(r,eu,'paper')]);block.position.x=sq*.0;g.add(block);
    const cloth=r.finish==='cloth',ftex=cloth?texFrom(clothCover(r,true),key+':cf'+(r.cloth||'')):front,btex=cloth?texFrom(plainCover(r,false),key+':cb'+(r.cloth||'')):back;
    const side=new T.MeshStandardMaterial({color:cloth?r.cloth||r.color:0xe8e4da,roughness:.9});
    const fb=box(cw,ch,bd,[side,side,side,side,mat(r,ftex),side]);fb.position.set(sq/2,0,blockT/2+bd/2);g.add(fb);
    const bb=box(cw,ch,bd,[side,side,side,side,side,mat(r,btex)]);bb.position.set(sq/2,0,-blockT/2-bd/2);g.add(bb);
    let back_=bd*.8;
    if(r.cover==='round'){ /* rounded back: a flattened half cylinder wrapped in the cover */
      const k=.5,cyl=new T.Mesh(new T.CylinderGeometry(t/2,t/2,ch,40,1,false,PI,PI),[mat(r,spine),side,side]);
      cyl.scale.x=k;cyl.position.x=-w/2-bd*.15;cyl.castShadow=cyl.receiveShadow=true;g.add(cyl);back_=t/2*k+bd*.15;
    }else{const sp=box(bd*.8,ch,t,[side,mat(r,spine),side,side,side,side]);sp.position.set(-w/2-bd*.4,0,0);g.add(sp)}
    /* groove (Falz) on both boards, 7 mm from the spine */
    const gm=new T.MeshBasicMaterial({map:texFrom(GROOVE,'groove'),transparent:true,depthWrite:false});
    for(const sgn of[1,-1]){const d=new T.Mesh(new T.PlaneGeometry(3.2*U,ch),gm);d.position.set(-w/2+7*U,0,sgn*(blockT/2+bd+.04*U));if(sgn<0)d.rotation.y=PI;g.add(d)}
    /* headband (Kapitalband) at head and tail of the block */
    const bm=new T.MeshStandardMaterial({map:texFrom(bandCanvas(r.band||'#e9e2cf'),'band'+(r.band||'')),roughness:.6});
    for(const sgn of[1,-1]){const hb=new T.Mesh(new T.CylinderGeometry(1.1*U,1.1*U,blockT*.97,10),bm);hb.rotation.x=PI/2;hb.position.set(-w/2+1*U,sgn*h/2,0);g.add(hb)}
    /* ribbon (Lesebändchen): out of the tail, then lying on the table */
    if(r.ribbon){const rm=new T.MeshStandardMaterial({color:r.ribbon,roughness:.5,side:T.DoubleSide}),rw=3.2*U,x0=-w/2+w*.36,z0=blockT*.12;
      const up=new T.Mesh(new T.PlaneGeometry(rw,sq+.2*U),rm);
      if(lying){const L=34*U,p=new T.Mesh(new T.PlaneGeometry(rw,L),rm);p.position.set(x0+3*U,-h/2-L/2+1*U,-t/2+.25*U);p.rotation.z=.18;p.castShadow=true;g.add(p)}
      else{up.position.set(x0,-h/2-sq/2,z0);g.add(up);const L=32*U,fl=new T.Mesh(new T.PlaneGeometry(rw,L).rotateX(-PI/2).translate(0,0,L/2),rm);
        fl.position.set(x0,-ch/2+.06*U,z0);fl.rotation.y=-.35;fl.receiveShadow=true;g.add(fl)}}
    g.userData.size=[cw+back_,ch,t];
  }else if(r.cover==='swiss'){
    const ct=.35*U,blockT=t-2*ct;
    const block=box(w,h,blockT,[paperE[0],mat(r,spine),paperE[2],paperE[3],mat(r,eu,'paper'),mat(r,eu,'paper')]);g.add(block);
    const side=new T.MeshStandardMaterial({color:0xece8de,roughness:.9});
    const fc=box(w,h,ct,[side,side,side,side,mat(r,front),side]);fc.position.set(.4*U,0,blockT/2+ct/2+.15*U);g.add(fc);
    const bc=box(w,h,ct,[side,side,side,side,side,mat(r,back)]);bc.position.z=-blockT/2-ct/2;g.add(bc);
    g.userData.size=[w,h,t];
  }else{
    const m=box(w,h,t,[paperE[0],mat(r,spine),paperE[2],paperE[3],mat(r,front),mat(r,back)]);g.add(m);
    g.userData.size=[w,h,t];
  }
  g.userData.rec=r;return g;
}

/* ---------- renderer for ring and inspect ---------- */
const cv=$('ring3d'),R3=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
R3.outputEncoding=T.sRGBEncoding;R3.toneMapping=T.ACESFilmicToneMapping;R3.toneMappingExposure=1.05;R3.shadowMap.enabled=true;R3.shadowMap.type=T.VSMShadowMap;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.05,300);
{const pm=new T.PMREMGenerator(R3),es=new T.Scene();es.add(new T.Mesh(new T.BoxGeometry(30,30,30),new T.MeshBasicMaterial({color:0x151515,side:T.BackSide})));
  const sb=new T.Mesh(new T.PlaneGeometry(8,6),new T.MeshBasicMaterial({color:new T.Color(3,3,3),side:T.DoubleSide}));sb.position.set(-6,8,6);sb.lookAt(0,0,0);es.add(sb);
  scene.environment=pm.fromScene(es,.02).texture;pm.dispose()}
scene.add(new T.HemisphereLight(0xffffff,0x202020,.55));
const key=new T.DirectionalLight(0xfff4e6,1.1);key.position.set(-3,24,8);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:60});key.shadow.radius=14;key.shadow.bias=-.0004;scene.add(key);
const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.28}));floor.rotation.x=-PI/2;floor.receiveShadow=true;scene.add(floor);
const ring=new T.Group();scene.add(ring);
const solo=new T.Group();scene.add(solo);
let books3d=[],ringR=3,spin=0,spinV=.0012,camT={p:new T.Vector3(),l:new T.Vector3()},camL=new T.Vector3();
let rt=0;function relayout(){clearTimeout(rt);rt=setTimeout(()=>{layoutRing();if(A.view==='stack')layoutStack()},200)}
function layoutRing(){
  for(const b of books3d){ring.remove(b);b.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
  books3d=A.books.map(buildBook);
  const span=books3d.reduce((s,b)=>s+b.userData.size[0]+.9,0);ringR=Math.max(3.6,span/(2*PI));
  let acc=0;books3d.forEach(b=>{const w=b.userData.size[0]+.9,a=(acc+w/2)/ringR;acc+=w;b.userData.a=a;b.userData.turn=0;
    b.position.set(Math.sin(a)*ringR,b.userData.size[1]/2,Math.cos(a)*ringR);b.rotation.y=a;ring.add(b)});
  A.dirty=true;
}
function aimRing(){
  const sel=A.sel!=null&&books3d[A.sel];
  if(sel){const s=sel.userData.size,d=Math.max(s[1]*2.4,s[0]*3);camT.p.set(0,s[1]*.55,ringR+d);camT.l.set(0,s[1]*.5,ringR)}
  else{const hf=Math.atan(Math.tan(15*PI/180)*cam.aspect),d=(ringR+1.6)/Math.tan(hf)+ringR*.5;camT.p.set(0,d*.36,d);camT.l.set(0,.7,0)}
}
/* ---------- stack: books lying in a few offset piles, spines towards you ---------- */
const stackG=new T.Group();scene.add(stackG);let stack3d=[],stackYaw=0,stackC=new T.Vector3(),stackR=3;
function layoutStack(){
  for(const b of stack3d){stackG.remove(b);b.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
  const items=A.books.map((r,i)=>({r,i,t:thickMM(r)})),total=items.reduce((s,o)=>s+o.t,0);
  const np=Math.max(1,Math.min(6,Math.ceil(total/240),Math.ceil(items.length/14))),per=total/np,piles=[[]];let acc=0;
  for(const o of items.sort(()=>Math.random()-.5)){if(acc>=per*piles.length&&piles.length<np)piles.push([]);piles[piles.length-1].push(o);acc+=o.t}
  stack3d=[];let x=0;const xs=[];
  for(const pile of piles){pile.sort((a,b)=>b.r.w_mm*b.r.h_mm*(1+rnd(.2))-a.r.w_mm*a.r.h_mm*(1+rnd(.2)));
    const span=Math.max(...pile.map(o=>o.r.h_mm))*U+.06;let y=0;const cx=x+span/2;
    for(const o of pile){const b=buildBook(o.r,true),s=b.userData.size;b.rotation.order='YXZ';b.rotation.x=-PI/2;b.rotation.y=PI/2+rnd(.06);
      b.position.set(cx+rnd(.05),y+s[2]/2,-s[0]/2+Math.random()*.12);y+=s[2];b.userData.i=o.i;b.userData.base=b.position.clone();stackG.add(b);stack3d.push(b)}
    x+=span+.7}
  stackG.position.x=-(x-.7)/2;
  const box=new T.Box3().setFromObject(stackG);box.getCenter(stackC);stackR=box.getSize(new T.Vector3()).length()/2;A.dirty=true;
}
function aimStack(t){
  const sel=A.sel!=null&&stack3d.find(b=>b.userData.i===A.sel);
  for(const b of stack3d){const out=b===sel?b.userData.size[0]*.42:0;b.position.z+=(b.userData.base.z+out-b.position.z)*.12}
  const yaw=stackYaw+(drag?0:Math.sin(t/7000)*.12),el=.36;
  if(sel){const p=sel.getWorldPosition(new T.Vector3()),d=Math.max(...sel.userData.size)*2.7,wide=innerWidth>820;
    camT.l.copy(p);if(wide)camT.l.x-=d*.18;camT.p.set(camT.l.x+Math.sin(yaw)*d*Math.cos(el),p.y+Math.sin(el)*d,p.z+Math.cos(yaw)*d*Math.cos(el))}
  else{const vf=15*PI/180,hf=Math.atan(Math.tan(vf)*cam.aspect),d=stackR*1.08/Math.sin(Math.min(vf,hf));
    camT.l.copy(stackC);camT.p.set(stackC.x+Math.sin(yaw)*d*Math.cos(el),stackC.y+Math.sin(el)*d,stackC.z+Math.cos(yaw)*d*Math.cos(el))}
}
/* ---------- shelf: real 3D books standing spine out on a board, like a studio mockup.
   Hover pulls a book a little, a click draws it out and turns its cover to you, a second click looks closely. ---------- */
const shelfG=new T.Group();scene.add(shelfG);let shelf3d=[],shelfW=1,shelfH=1,shelfD=1,shelfPan=0,shelfHover=null;
const boardMat=new T.MeshStandardMaterial({color:0xefe9e2,roughness:.85});
function layoutShelf(){
  for(const o of [...shelfG.children]){shelfG.remove(o);o.traverse(c=>{if(c.geometry)c.geometry.dispose()})}
  const order=A.books.map((_,i)=>i).sort((a,b)=>(A.books[a].created||0)-(A.books[b].created||0));
  shelf3d=[];let x=0;shelfH=.1;shelfD=.1;
  for(const i of order){const b=buildBook(A.books[i]),s=b.userData.size;b.rotation.y=PI/2;b.userData.i=i;
    b.userData.x=x+s[2]/2;x+=s[2]+.01;b.position.set(b.userData.x,s[1]/2,-s[0]/2);shelfG.add(b);shelf3d.push(b);shelfH=Math.max(shelfH,s[1]);shelfD=Math.max(shelfD,s[0])}
  shelfW=Math.max(.1,x-.01);
  const board=new T.Mesh(new T.BoxGeometry(shelfW+.6,.07,shelfD+.12),boardMat);board.position.set(shelfW/2,-.035,-shelfD/2+.04);board.castShadow=board.receiveShadow=true;shelfG.add(board);
  shelfG.position.set(-shelfW/2,.07,0);shelfPan=0;A.dirty=true;
}
function aimShelf(){
  const sel=A.sel!=null&&shelf3d.find(b=>b.userData.i===A.sel),vf=15*PI/180,hf=Math.atan(Math.tan(vf)*cam.aspect),wide=innerWidth>820;
  if(sel){const p=sel.getWorldPosition(new T.Vector3()),s=sel.userData.size,d=Math.max(s[1]*1.45/Math.tan(vf),s[0]*1.6/Math.tan(hf));
    camT.l.set(p.x-(wide?d*.12:0),p.y,p.z);camT.p.set(camT.l.x+Math.sin(SY)*d,p.y+d*.22,p.z+Math.cos(SY)*d);return}
  const dFit=Math.max(shelfH*.78/Math.tan(vf),(shelfW/2+.25)/Math.tan(hf)),dMax=shelfH*1.9/Math.tan(vf),d=Math.min(dFit,dMax);
  const half=Math.tan(hf)*d,lim=Math.max(0,shelfW/2+.25-half);shelfPan=Math.max(-lim,Math.min(lim,shelfPan));
  const yaw=SY+(drag?0:Math.sin(performance.now()/6000)*.05);
  camT.l.set(shelfPan,shelfH*.46,-shelfD*.3);camT.p.set(shelfPan+Math.sin(yaw)*d,shelfH*.46+d*.24,-shelfD*.3+Math.cos(yaw)*d)}
const SY=-.38; /* a three-quarter view, so the shelf and the books show their depth */
function animShelf(){
  for(const b of shelf3d){const s=b.userData.size,sel=b.userData.i===A.sel,hov=b===shelfHover&&!sel;
    const tz=-s[0]/2+(sel?s[0]*.95:hov?s[0]*.14:0),ty=s[1]/2+(hov?.025:0),tyaw=sel?.32:PI/2;
    b.position.z+=(tz-b.position.z)*.22;b.position.y+=(ty-b.position.y)*.22;b.rotation.y+=(tyaw-b.rotation.y)*.16}}
function frame3d(){
  const w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio||1,2);
  if(cv.width!==Math.round(w*pr)||cv.height!==Math.round(h*pr)){R3.setPixelRatio(pr);R3.setSize(w,h,false)}
  cam.aspect=w/h;cam.updateProjectionMatrix();
}
let drag=null,last=0;
function loop(t){
  requestAnimationFrame(loop);
  if(document.body.dataset.mode!=='archive')return;
  frame3d();const dt=Math.min(50,t-last||16);last=t;
  if(A.inspect){
    ring.visible=stackG.visible=shelfG.visible=false;solo.visible=true;const b=A.inspect.obj,s=b.userData.size;
    if(!drag){A.inspect.vel*=.94;A.inspect.rot+=A.inspect.vel;A.inspect.rot+=(A.inspect.target-A.inspect.rot)*(A.inspect.snap?.12:0)}
    b.rotation.y=A.inspect.rot;b.position.y=s[1]/2+.05*Math.sin(t/900);
    const wide=innerWidth>820,d=Math.max(s[1]*3.3,s[0]*4.4)/Math.min(1,cam.aspect*1.2);cam.position.set(wide?-s[0]*.6:0,s[1]*.6,d);camL.set(wide?-s[0]*.6:0,wide?s[1]*.5:s[1]*.2,0);cam.lookAt(camL);
  }else if(A.view==='shelf'){
    ring.visible=solo.visible=stackG.visible=false;shelfG.visible=true;animShelf();aimShelf();cam.position.lerp(camT.p,.1);camL.lerp(camT.l,.1);cam.lookAt(camL);
  }else if(A.view==='stack'){
    ring.visible=solo.visible=shelfG.visible=false;stackG.visible=true;aimStack(t);cam.position.lerp(camT.p,.07);camL.lerp(camT.l,.07);cam.lookAt(camL);
  }else{
    ring.visible=true;solo.visible=stackG.visible=shelfG.visible=false;
    if(A.sel==null&&!drag)spin+=spinV*dt/16;
    if(A.sel!=null){const a=books3d[A.sel].userData.a;let target=-a;while(target-spin>PI)target-=2*PI;while(target-spin<-PI)target+=2*PI;spin+=(target-spin)*.08}
    ring.rotation.y=spin;
    books3d.forEach((b,i)=>{const tt=i===A.sel?b.userData.turn:0;b.rotation.y=b.userData.a+tt;b.userData.turn*=i===A.sel?1:.9});
    aimRing();cam.position.lerp(camT.p,.07);camL.lerp(camT.l,.07);cam.lookAt(camL);
  }
  R3.render(scene,cam);
}
requestAnimationFrame(loop);

/* pointer: drag spins the ring (or turns the selected book), a click selects */
const ray=new T.Raycaster(),ptr=new T.Vector2();
function hit(e,objs){ptr.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(ptr,cam);
  const h=ray.intersectObjects(objs,true)[0];if(!h)return null;let o=h.object;while(o&&!o.userData.rec)o=o.parent;return o}
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0,t:performance.now()};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;drag.x=e.clientX;drag.moved+=Math.abs(dx);
  if(A.inspect){A.inspect.rot+=dx*.01;A.inspect.vel=dx*.01;A.inspect.snap=false}
  else if(A.view==='stack'){stackYaw=Math.max(-.9,Math.min(.9,stackYaw+dx*.004))}
  else if(A.view==='shelf'){shelfPan-=dx*(shelfW+1)/innerWidth}
  else if(A.sel!=null){books3d[A.sel].userData.turn+=dx*.01}else spin+=dx*.004});
cv.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d||d.moved>6)return;
  if(A.inspect){const o=hit(e,[A.inspect.obj]);if(!o)closeInspect();return}
  if(A.view==='shelf'){const o=hit(e,shelf3d);if(!o)select(null);else if(o.userData.i===A.sel)openInspect(A.sel);else select(o.userData.i);return}
  if(A.view==='stack'){const o=hit(e,stack3d);if(!o)select(null);else if(o.userData.i===A.sel)openInspect(A.sel);else select(o.userData.i);return}
  const o=hit(e,books3d);if(o){const i=books3d.indexOf(o);select(i===A.sel?null:i)}else select(null)});
cv.style.touchAction='none';
cv.addEventListener('pointermove',e=>{if(drag||A.view!=='shelf'||A.inspect)return;const o=hit(e,shelf3d);shelfHover=o;cv.style.cursor=o?'pointer':'grab'});
cv.addEventListener('pointerleave',()=>{shelfHover=null});

/* ---------- details panel ---------- */
function showInfo(r){
  const box=$('ainfo');if(!r){box.hidden=true;return}box.hidden=false;
  $('aTitle').textContent=r.title||'Untitled';
  const bits=[r.credit,`${r.w_mm} × ${r.h_mm} mm`,`${r.pages||'?'} pages`,COVER[r.cover]||'',FINISH[r.finish]||''].filter(Boolean);
  $('aMeta').textContent=bits.join('  ·  ');$('aBy').textContent=r.by?'by '+r.by:'';$('aBy').hidden=!r.by;
  $('aDesc').textContent=r.desc||'';$('aDesc').hidden=!r.desc;
  const L=$('aLinks');L.replaceChildren();if(r.link&&/^https:\/\//.test(r.link)){const a=document.createElement('a');a.href=r.link;a.target='_blank';a.rel='noopener';a.textContent=r.linkText||r.link.replace(/^https:\/\//,'');L.append(a)}
  $('aEdit').hidden=$('aDel').hidden=!(A.assets&&!r._sample&&r.owner&&r.owner===window.__me);$('aDel').textContent='Remove';$('aDel').dataset.armed='';
}
function current(){return A.inspect?A.inspect.rec:A.sel!=null?A.books[A.sel]:null}
function select(i){A.sel=i;showInfo(i==null?null:A.books[i]);markList()}
function openInspect(i){
  const r=A.books[i];solo.clear();const obj=buildBook(r);solo.add(obj);
  A.inspect={rec:r,obj,rot:-.5,vel:.02,target:0,snap:false};showInfo(r);$('arch').classList.add('inspecting');
}
function closeInspect(){A.inspect=null;solo.clear();showInfo(A.sel!=null?A.books[A.sel]:null);$('arch').classList.remove('inspecting');shelfWake()}
$('aBack').onclick=()=>{if(!A.inspect&&A.view==='stack'&&A.sel!=null){openInspect(A.sel);Object.assign(A.inspect,{rot:0,vel:0})}const b=A.inspect||null;if(b){b.target=Math.round(b.rot/PI)*PI+PI;b.snap=true;b.vel=0}else if(A.sel!=null){const u=books3d[A.sel].userData;u.turn=u.turn>PI/2?0:PI}};
$('aClose').onclick=()=>A.inspect?closeInspect():select(null);
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.dataset.mode==='archive'){A.inspect?closeInspect():select(null)}});
/* Flip through opens its own page for looking closely, it does not touch the Flip settings */
$('aFlip').onclick=async()=>{const r=current();if(!r)return;
  if(r._sample||!(r.pdfId||(r.pdfParts&&r.pdfParts.length))){busy('This book has no PDF',3000);return}
  busy('Opening '+(r.title||'book'));
  try{const f=await fetchPdf(r);$('arch').hidden=true;shelfRun=false;
    await BF.view(f,{title:r.title,meta:[r.by?'by '+r.by:'',$('aMeta').textContent].filter(Boolean).join('  ·  '),archiveId:r.id,pdfParts:r.pdfParts||[r.pdfId],
      settings:{paper:r.paper,weight:r.weight,bind:{staple:'staple',swiss:'swiss',hard:'hard',round:'hard'}[r.cover]||'glue'}},()=>setMode('archive'))}
  catch(err){busy('Could not open this PDF',3000);if(document.body.dataset.mode==='view')BF.closeView()}};

/* ---------- save a cut-out picture of the book (PNG, transparent, with its shadow) ---------- */
let dlA=null;(async()=>{try{dlA=await window.claude?.use?.('downloads')}catch(e){}})();
async function saveImage(){
  const r=current();if(!r)return;if(!dlA){busy('Saving is not available here',3000);return}
  const W=1600,H=2000,obj=buildBook(r),s=obj.userData.size,grp=new T.Group();grp.add(obj);
  obj.rotation.y=A.inspect?A.inspect.rot:-.55;obj.position.y=s[1]/2;
  const vis=[ring.visible,stackG.visible,solo.visible];ring.visible=stackG.visible=solo.visible=false;scene.add(grp);
  const c2=new T.PerspectiveCamera(24,W/H,.05,300),rad=new T.Vector3(...s).length()/2,vf=12*PI/180,hf=Math.atan(Math.tan(vf)*W/H),d=rad*1.12/Math.sin(Math.min(vf,hf));
  const ctr=new T.Vector3(0,s[1]/2,0),dir=new T.Vector3(.12,.34,1).normalize();c2.position.copy(ctr).addScaledVector(dir,d);c2.lookAt(ctr);
  const pr=R3.getPixelRatio();R3.setPixelRatio(1);R3.setSize(W,H,false);R3.render(scene,c2);const url=R3.domElement.toDataURL('image/png');
  scene.remove(grp);obj.traverse(o=>{if(o.geometry)o.geometry.dispose()});[ring.visible,stackG.visible,solo.visible]=vis;R3.setPixelRatio(pr);frame3d();
  const name=(r.title||'book').replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,60)||'book';
  try{await dlA.save({filename:name+'.png',data:await (await fetch(url)).blob()});busy('Image saved',2000)}
  catch(err){busy(err&&err.code==='declined'?'Not saved':'Could not save the image',3000)}
}
$('aSave').onclick=saveImage;

/* ---------- list, coloured like each cover ---------- */
function renderList(){
  const L=$('alist');L.replaceChildren();
  A.books.forEach((r,i)=>{const b=document.createElement('button');b.className='row';b.style.background=r.color||'#ddd';b.style.color=ink(r.color||'#ddd');
    const t=document.createElement('span');t.textContent=r.title||'Untitled';const m=document.createElement('span');m.textContent=`${r.w_mm} × ${r.h_mm} mm`;
    const by=document.createElement('small');by.textContent=[r.by?'by '+r.by:'',`${r.pages||'?'} pages`].filter(Boolean).join('  ·  ');b.append(t,m,by);b.onclick=()=>select(i);L.append(b)});
  markList();
}
function markList(){[...$('alist').children].forEach((b,i)=>b.classList.toggle('on',i===A.sel))}
$('aList').onclick=()=>{A.list=!A.list;$('alist').hidden=!A.list;$('aList').classList.toggle('on',A.list)};

/* ---------- shelf: all spines stand in one row at once, like the Stripe Press shelf.
   Hover lifts a book a little, a click pulls it out into the close look. No physics, no waiting. ---------- */
const sc=$('shelf2d');let shelfRun=false;
function buildShelf(){if(!shelf3d.length||shelf3d.length!==A.books.length)layoutShelf();shelfRun=true}
function shelfWake(){}


/* ---------- views ---------- */
function setView(v){A.view=v;closeInspect();select(null);
  for(const k of['Ring','Stack','Shelf'])$('a'+k).classList.toggle('on',v===k.toLowerCase());
  sc.hidden=true;$('arch').classList.toggle('shelf',v==='shelf');if(v==='shelf')buildShelf();else shelfRun=false
  if(v==='stack'){stackYaw=0;layoutStack()}}
$('aRing').onclick=()=>setView('ring');$('aStack').onclick=()=>setView('stack');$('aShelf').onclick=()=>setView('shelf');
function busy(m,ms){const b=$('busy');b.textContent=m;if(ms)setTimeout(()=>{if(b.textContent===m)b.textContent=''},ms)}

/* ---------- mode switch ---------- */
const GROUND={black:'#0b0b0b',paper:'#e6e6e3',pink:'linear-gradient(rgba(238,224,223,.62),rgba(238,224,223,.62)),#ecdcdb url(pink.jpg) center/cover',pad:'#ffffff'};
function setMode(m){document.body.dataset.mode=m;$('arch').hidden=m!=='archive';
  document.body.style.background=m==='archive'?(BF.S.bgc==='color'?BF.S.gcol:GROUND[BF.S.bgc]||''):'';floor.material.opacity=BF.S.bgc==='black'?.5:.28;
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  if(m==='archive'){if(!A.loaded)startArchive();else if(A.view==='shelf')buildShelf()}else{closeInspect();select(null);shelfRun=false;BF.show()}}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
document.body.dataset.mode='flip';

/* ---------- samples, shown only while nothing is saved ---------- */
function samples(){return [];
  const S_=[['Field Notes','#d8452b',148,210,64,'offset',115,'soft','matte','Studio'],['Concrete Poems','#2b2b2b',170,240,120,'matte',115,'hard','cloth','Edition'],
    ['Pink','#f0a6b8',125,190,40,'recycled',115,'staple','matte','Zine'],['Hardbrücke','#3a5bd9',200,265,180,'silk',135,'swiss','matte','Atlas'],
    ['Paper Rooms','#e8e1cf',150,150,48,'cream',115,'soft','matte','Catalogue'],['Index','#11643f',140,220,260,'offset',80,'hard','cloth','Reader'],
    ['Smear','#9a9893',210,297,32,'gloss',170,'staple','gloss','Magazine'],['Utopia','#f2c94c',135,205,96,'offset',115,'swiss','matte','Essay']];
  return S_.map((s,i)=>{const [title,color,w,h,pages,paper,weight,cover,finish,credit]=s;const r={id:'sample'+i,_sample:true,title,color,w_mm:w,h_mm:h,pages,paper,weight,cover,finish,credit,cloth:color,desc:'Sample book. Open a PDF in Flip and add it to the archive to replace these.'};
    const c=document.createElement('canvas');c.width=500;c.height=Math.round(500*h/w);const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,c.width,c.height);
    x.fillStyle=ink(color);x.font=`900 ${c.width*.13}px Rubik,Helvetica,sans-serif`;title.split(' ').forEach((wd,j)=>x.fillText(wd.toUpperCase(),c.width*.08,c.height*.2+j*c.width*.13));
    x.font=`500 ${c.width*.045}px Rubik,Helvetica,sans-serif`;x.fillText(credit,c.width*.08,c.height*.92);
    x.globalAlpha=.25;x.fillRect(c.width*.08,c.height*.5,c.width*(.3+.5*Math.random()),c.width*.02);x.globalAlpha=1;
    x.globalCompositeOperation='soft-light';x.globalAlpha=.35;x.drawImage(noise(128,40),0,0,c.width,c.height);
    Object.assign(r,[{},{ribbon:'#c9b27c',band:'#2b2b2b'},{},{},{edge:'#d9a3ad'},{cover:'round',ribbon:'#f2c94c',band:'#f2efe6',edge:'#11643f'},{},{}][i]);
    r._cover=c;r._coverImg=c;const bc=document.createElement('canvas');bc.width=300;bc.height=Math.round(300*h/w);const bx=bc.getContext('2d');bx.fillStyle=color;bx.fillRect(0,0,bc.width,bc.height);
    bx.fillStyle=ink(color);bx.globalAlpha=.6;bx.font=`500 14px Rubik,Helvetica,sans-serif`;bx.fillText(title,20,bc.height-30);r._back=bc;return r});
}

/* ---------- storage ---------- */
function setBooks(list,isSample){
  A.books=list;A.sample=isSample;$('asample').hidden=list.length>0;$('asample').textContent='No books yet. Open a PDF in Flip and add it to the archive.';
  for(const r of list)if(r.coverId&&!r._coverImg){const im=new Image();im.onload=()=>{if(r.finish==='cloth'&&isHard(r)){for(const k of[...texCache.keys()])if(k.startsWith(r.id+':cf'))texCache.delete(k);relayout()}};im.src= __blob(r.coverId);r._coverImg=im}
  layoutRing();if(A.view==='stack')layoutStack();renderList();shelf3d=[];if(A.view==='shelf')layoutShelf();select(null);
}
async function startArchive(){
  A.loaded=true;setBooks(samples(),true);
  try{A.db=await window.claude?.use?.('db')}catch(e){A.db=null}
  try{A.assets=await window.claude?.use?.('assets')}catch(e){A.assets=null}
  $('add').hidden=!(A.db&&A.assets);
  if(!A.db)return;
  const timer=setTimeout(()=>busy('The archive cannot be reached yet',4000),10000);
  A.db.collection('books').onSnapshot(snap=>{clearTimeout(timer);
    const list=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.created||0)-(b.created||0));
    if(list.length)setBooks(list,false);else if(!snap.metadata.fromCache)setBooks(samples(),true)},
    err=>{clearTimeout(timer);busy('The archive cannot be reached',4000)});
}
/* the Add button also lives in Flip, so check storage early */
(async()=>{try{A.db=await window.claude?.use?.('db');A.assets=await window.claude?.use?.('assets')}catch(e){}$('add').hidden=!(A.db&&A.assets)})();

/* ---------- big PDFs: the archive keeps what the book shows ----------
   Every page is drawn once at up to 2400 px on the long side (about 300 dpi for A4) and stored as a JPEG
   inside a new, plain PDF with the same page sizes. A 100 MB+ export from InDesign usually shrinks to a
   tenth of that. The original stays on the user's computer; if the copy is not smaller, the original is kept. */
const COMPACT_FROM=20*1024*1024,LONG=2400;window.compactPdf=(...a)=>compactPdf(...a);
async function compactPdf(file){
  const lib=await loadPdfJs(),doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true}).promise;
  const N=doc.numPages,enc=new TextEncoder(),chunks=[],offs=[];let len=0;
  const push=b=>{if(typeof b==='string')b=enc.encode(b);chunks.push(b);len+=b.length};
  push(new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x34,0x0a,0x25,0xe2,0xe3,0xcf,0xd3,0x0a]));
  offs[1]=len;push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offs[2]=len;push(`2 0 obj\n<< /Type /Pages /Kids [${[...Array(N)].map((_,i)=>`${3+3*i} 0 R`).join(' ')}] /Count ${N} >>\nendobj\n`);
  const cv=document.createElement('canvas'),cx=cv.getContext('2d');
  for(let i=1;i<=N;i++){busy(`Preparing for the archive, page ${i} of ${N}`);
    const pg=await doc.getPage(i),v1=pg.getViewport({scale:1}),sc=Math.min(LONG/Math.max(v1.width,v1.height),300/72),vp=pg.getViewport({scale:sc});
    cv.width=Math.max(1,Math.round(vp.width));cv.height=Math.max(1,Math.round(vp.height));cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);
    await pg.render({canvasContext:cx,viewport:vp}).promise;
    const jpg=new Uint8Array(await (await new Promise(r=>cv.toBlob(r,'image/jpeg',.86))).arrayBuffer());
    const p=3+3*(i-1),c=p+1,im=p+2,W=v1.width.toFixed(2),H=v1.height.toFixed(2),cs=`q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    offs[p]=len;push(`${p} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${c} 0 R >>\nendobj\n`);
    offs[c]=len;push(`${c} 0 obj\n<< /Length ${cs.length} >>\nstream\n${cs}\nendstream\nendobj\n`);
    offs[im]=len;push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    push(jpg);push('\nendstream\nendobj\n');pg.cleanup()}
  const n=2+3*N,xref=len;let x=`xref\n0 ${n+1}\n0000000000 65535 f \n`;for(let k=1;k<=n;k++)x+=String(offs[k]).padStart(10,'0')+' 00000 n \n';
  push(x+`trailer\n<< /Size ${n+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  cv.width=cv.height=1;await doc.destroy();
  return new File(chunks,file.name||'book.pdf',{type:'application/pdf'});
}
/* ---------- PDFs over the 32 MB file limit are stored in parts ---------- */
const PART=30*1024*1024;
async function uploadPdf(file){
  if(file.size>COMPACT_FROM){try{const small=await compactPdf(file);if(small.size<file.size)file=small}catch(e){console.warn('keeping the original PDF',e)}}
  if(file.size<=PART)return[(await A.assets.upload(file,{type:'application/pdf'})).id];
  const ids=[],count=Math.ceil(file.size/PART);let pos=0,i=0;
  while(pos<file.size){let end=Math.min(file.size,pos+PART);
    if(end<file.size){const peek=new Uint8Array(await file.slice(end,end+256).arrayBuffer());let k=0;while(k<peek.length&&[0x3c,0x20,0x0a,0x0d,0x09,0x0c,0x00].includes(peek[k]))k++;end+=k}
    busy(`Saving PDF, part ${++i} of ${count}`);ids.push((await A.assets.upload(file.slice(pos,end,'application/pdf'),{type:'application/pdf'})).id);pos=end}
  return ids;
}
async function fetchPdf(r){const ids=r.pdfParts||(r.pdfId?[r.pdfId]:[]),parts=[];
  for(let i=0;i<ids.length;i++){if(ids.length>1)busy(`Opening ${r.title}, part ${i+1} of ${ids.length}`);parts.push(await (await fetch( __blob(ids[i]))).blob())}
  return new File(parts,(r.title||'book')+'.pdf',{type:'application/pdf'})}

/* ---------- add / edit dialog ---------- */
const dlg=$('dlg');let editing=null;
function openDialog(r){
  editing=r||null;const c=BF.cur;
  $('dTitle').value=r?r.title||'':c.name||'';$('dCredit').value=r?r.credit||'':'';$('dDesc').value=r?r.desc||'':'';
  $('dLink').value=r?r.link||'':'';$('dCover').value=r?r.cover:({staple:'staple',swiss:'swiss',hard:'hard'}[BF.S.bind]||'soft');
  $('dFinish').value=r?r.finish:'matte';$('dCloth').value=r?.cloth||'#2b3a5b';
  $('dHead').textContent=r?'Edit book':'Add to archive';
  $('dSize').textContent=r?`${r.w_mm} × ${r.h_mm} mm · ${r.pages} pages`:`${c.wmm} × ${c.hmm} mm · ${BF.n} pages · ${BF.S.paper} ${BF.S.weight} g/m²`;
  $('dEdgeOn').checked=!!r?.edge;$('dEdge').value=r?.edge||'#c8382b';$('dRibOn').checked=r?!!r.ribbon:true;$('dRib').value=r?.ribbon||'#a3262a';$('dBand').value=r?.band||'#e9e2cf';
  $('dSpine').value=r?r.spine||'':'';$('dDir').value=r?.spineDir||'down';$('dSpineAuto').checked=!(r&&r.spineColor);$('dSpineCol').value=r?.spineColor||r?.color||'#d8452b';
  previewBase=r||{w_mm:c.wmm,h_mm:c.hmm,pages:BF.n,paper:BF.S.paper,weight:+BF.S.weight,color:dominant(scaled(BF.paper(0),200))};
  clothRow();dlg.showModal();preview();
}
let previewBase={};
function preview(){
  const r={...previewBase,title:$('dTitle').value||'Untitled',credit:$('dCredit').value,cover:$('dCover').value,finish:$('dFinish').value,cloth:$('dCloth').value,
    spine:$('dSpine').value,spineDir:$('dDir').value,spineColor:$('dSpineAuto').checked?'':$('dSpineCol').value};
  /* the spine lying flat; thin spines are shown close up, cropped to where the text starts */
  const sp=spineCanvas(r),pc=$('dPrev'),x=pc.getContext('2d'),L=300,T=36,z=Math.max(L/sp.height,T/sp.width);
  const t=sp.width*z,len=Math.min(sp.height,L/z),H_=sp.height,from=r.spineDir==='up'?Math.max(0,Math.min(H_-len,H_*.955-len*.96)):Math.max(0,Math.min(H_-len,H_*.045-len*.04));
  pc.width=L;pc.height=Math.ceil(t)+8;x.clearRect(0,0,L,pc.height);x.save();x.translate(0,(pc.height+t)/2);x.rotate(-PI/2);
  x.drawImage(sp,0,from,sp.width,len,0,0,t,len*z);x.restore();
  if(len<sp.height){const up=r.spineDir==='up',x0=up?0:L-40,g=x.createLinearGradient(up?40:L-40,0,up?0:L,0);g.addColorStop(0,'rgba(246,246,244,0)');g.addColorStop(1,'#f6f6f4');x.fillStyle=g;x.fillRect(x0,0,40,pc.height)}
  $('dSpineCol').disabled=$('dSpineAuto').checked;
}
['dTitle','dCredit','dSpine','dDir','dSpineAuto','dSpineCol','dCover','dFinish','dCloth'].forEach(id=>$(id).addEventListener('input',preview));
function clothRow(){$('dClothRow').hidden=$('dFinish').value!=='cloth';
  const st=$('dCover').value==='staple';for(const id of['dSpine','dDir','dSpineAuto','dPrev'])$(id).closest('.fl').hidden=st;$('dHardRow').hidden=!isHard({cover:$('dCover').value});$('dEdge').disabled=!$('dEdgeOn').checked;$('dRib').disabled=!$('dRibOn').checked}
['dCover','dEdgeOn','dRibOn'].forEach(id=>$(id).addEventListener('change',clothRow));
$('dFinish').onchange=clothRow;
$('add').onclick=e=>{e.stopPropagation();if(BF.cur.sample&&!BF.cur.file){busy('Open a PDF first',2500);return}openDialog(null)};
$('aEdit').onclick=()=>{const r=current();if(r)openDialog(r)};
$('dCancel').onclick=()=>dlg.close();
$('dForm').addEventListener('submit',async e=>{
  e.preventDefault();const f={title:$('dTitle').value.trim()||'Untitled',credit:$('dCredit').value.trim(),desc:$('dDesc').value.trim(),
    link:/^https:\/\//.test($('dLink').value.trim())?$('dLink').value.trim():'',cover:$('dCover').value,finish:$('dFinish').value,cloth:$('dCloth').value,
    spine:$('dSpine').value.trim(),spineDir:$('dDir').value,spineColor:$('dSpineAuto').checked?'':$('dSpineCol').value,
    edge:$('dEdgeOn').checked?$('dEdge').value:'',ribbon:$('dRibOn').checked?$('dRib').value:'',band:$('dBand').value};
  dlg.close();
  try{
    if(editing){await A.db.collection('books').doc(editing.id).update(f);busy('Saved',2000);return}
    const c=BF.cur,n=BF.n;busy('Saving to archive');
    const pdfParts=c.pdfParts||await uploadPdf(c.file);busy('Saving to archive');
    const cover=scaled(BF.paper(0),1100),back=n%2===0?scaled(BF.paper(n-1),900):null;
    const coverId=(await A.assets.upload(await toBlob(cover))).id,backId=back?(await A.assets.upload(await toBlob(back))).id:null;
    const rec={...f,w_mm:c.wmm,h_mm:c.hmm,pages:n,paper:BF.S.paper,weight:+BF.S.weight,color:dominant(cover),pdfParts,coverId,backId,created:Date.now()};
    await A.db.collection('books').add(rec);busy('Added to archive',2500);
  }catch(err){busy(err&&err.code==='quota_or_state'?'Archive storage is full':err&&err.code==='too_large'?'A part was too large to save':'Could not save to the archive',4000)}
});
$('aDel').onclick=async()=>{const r=current();if(!r||r._sample)return;const b=$('aDel');
  if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Remove for good?';return}
  try{await A.db.collection('books').doc(r.id).delete();for(const id of[r.pdfId,...(r.pdfParts||[]),r.coverId,r.backId])if(id)A.assets.delete(id).catch(()=>{});
    A.inspect?closeInspect():select(null);busy('Removed',2000)}catch(err){busy('Could not remove',3000)}};


window.__arch={A,setMode,setView,openInspect,select,saveImage,stack:()=>stack3d};
}
