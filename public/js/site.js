/* Athena Drug Store – front-end interactions (no dependencies) */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const seg=(p,a,b)=>ease(clamp((p-a)/(b-a)));
const NS='http://www.w3.org/2000/svg';
const el=(tag,attrs,parent)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent&&parent.appendChild(e);return e};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ADS=window.ADS||{};
const WA=ADS.whatsapp||'';

/* ---------- missing images → branded placeholder ---------- */
const PH='/img/placeholder.svg';
const fixImg=img=>{if(img.dataset.fb||img.src.endsWith(PH))return;img.dataset.fb='1';img.src=PH};
document.addEventListener('error',e=>{if(e.target&&e.target.tagName==='IMG')fixImg(e.target)},true);
$$('img').forEach(img=>{if(img.complete&&img.naturalWidth===0&&img.getAttribute('src'))fixImg(img)});

/* ---------- mobile drawer ---------- */
$('.burger')&&$('.burger').addEventListener('click',()=>document.body.classList.toggle('menu-open'));
$('.drawer')&&$('.drawer').addEventListener('click',e=>{if(e.target.closest('a'))document.body.classList.remove('menu-open')});

/* ---------- cinematic hero ---------- */
let heroFrame=null;const hero=$('.hero');
if(hero&&$('#cv')&&ADS.logo){
  const LOGO=ADS.logo,stage=$('#stage'),cv=$('#cv'),ctx=cv.getContext('2d');
  const intro=$('#intro'),cue=$('#cue'),outro=$('#outro'),hd=$$('#hdots i');
  const WORD=LOGO.word.map(d=>new Path2D(d)),THENA=LOGO.thena.map(d=>new Path2D(d)),MOON=LOGO.moon;
  let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const BLUE='#1356A0',SKY='#B9E2FA';
  const TP=(()=>{const p=[],add=(x,y,r)=>p.push([x,y,r]);
    for(let i=0;i<=17;i++){const k=i/17;add(lerp(130,500,k),lerp(184,72,k),lerp(7,5.5,k));if(i<17)add(lerp(870,500,k),lerp(184,72,k),lerp(7,5.5,k))}
    for(let i=0;i<9;i++)add(380+i*30,160,3);for(let i=0;i<5;i++)add(440+i*30,134,3);add(500,106,3);
    for(let x=140;x<=860;x+=20){add(x,206,6);add(x,228,4.5)}
    for(let c=0;c<8;c++){const x=178+c*92;add(x-11,247,4.5);add(x+11,247,4.5);for(let y=268;y<=460;y+=19)add(x,y,lerp(7,8.5,(y-268)/192))}
    for(let x=120;x<=880;x+=19)add(x,482,5.5);for(let x=100;x<=900;x+=19)add(x,502,6);for(let x=80;x<=920;x+=19)add(x,522,6.5);
    return p})();
  const order=TP.map((q,i)=>i).sort((a,b)=>TP[a][1]-TP[b][1]);
  const logoSlots=new Set(order.slice(0,LOGO.dots.length));const P=[];
  LOGO.dots.forEach((d,i)=>P.push({logo:1,lx:d[0],ly:d[1],lr:d[2],sx:rnd()*1.3-.15,sy:rnd()*1.1-.05,ph:rnd()*6.28,sp:.6+rnd(),ad:rnd()*.08,t:TP[order[i]],arc:(rnd()-.5)*160}));
  const rest=TP.filter((q,i)=>!logoSlots.has(i)).sort((a,b)=>a[0]-b[0]);const sxs=rest.map(()=>rnd()).sort((a,b)=>a-b);
  rest.forEach((q,i)=>P.push({sx:sxs[i],sy:rnd()*.8,sr:.6+rnd()*1.4,ph:rnd()*6.28,sp:.5+rnd()*1.5,t:q,arc:(rnd()-.5)*220}));
  const GROUND=46;for(let i=0;i<GROUND;i++)P.push({ground:i/(GROUND-1),sx:rnd(),sy:rnd()*.8,sr:.5+rnd(),ph:rnd()*6.28,sp:.5+rnd(),arc:(rnd()-.5)*120});
  P.forEach(q=>{const ty=q.ground!==undefined?540:q.t[1];q.d=(560-ty)/560*.13+rnd()*.025});
  let W=0,H=0,DPR=1;const L={};
  const layout=()=>{const w=stage.clientWidth,h=stage.clientHeight;if(W&&Math.abs(w-W)<2&&Math.abs(h-H)<120)return;W=w;H=h;DPR=Math.min(2,devicePixelRatio||1);
    cv.width=W*DPR;cv.height=H*DPR;cv.style.width=W+'px';cv.style.height=H+'px';
    const lw=Math.min(W*.78,560);L.sL=lw/560;L.ox=(W-lw)/2-115*L.sL;L.oy=H*.48-212*L.sL-125*L.sL;
    const tw=Math.min(W*.94,H*.95,1080);L.sT=tw/1000;L.tX=(W-tw)/2;L.tY=H-548*L.sT;
    L.mfx=W/2;L.mfy=L.tY+118*L.sT;L.mfr=128*L.sT;outro.style.bottom=(H-L.tY+H*.03)+'px'};
  const lpx=x=>L.ox+x*L.sL,lpy=y=>L.oy+y*L.sL;
  const draw=(p,t)=>{ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
    const mIn=seg(p,.19,.27),mv=seg(p,.4,.6),txt=1-seg(p,.35,.43);
    const mx=lerp(lpx(MOON[0]),L.mfx,mv),my=lerp(lpy(MOON[1]),L.mfy,mv),mr=lerp(MOON[2]*L.sL*mIn,L.mfr,mv);
    if(mr>.5){ctx.globalAlpha=1;ctx.fillStyle=SKY;ctx.beginPath();ctx.arc(mx,my,mr,0,7);ctx.fill();
      const ta=mIn*txt;if(ta>.01){ctx.save();ctx.globalAlpha=ta;ctx.translate(mx,my);ctx.scale(mr/MOON[2],mr/MOON[2]);ctx.translate(-MOON[0],-MOON[1]);ctx.fillStyle=BLUE;THENA.forEach(pp=>ctx.fill(pp));ctx.restore()}}
    const wa=seg(p,.22,.3)*txt;
    if(wa>.01){ctx.save();ctx.globalAlpha=wa;ctx.translate(L.ox,L.oy+(1-seg(p,.22,.3))*18*L.sL-(1-txt)*20);ctx.scale(L.sL,L.sL);ctx.fillStyle='#fff';WORD.forEach(pp=>ctx.fill(pp));ctx.restore()}
    for(const q of P){let ax,ay,ar,aa;
      if(q.logo){const A=seg(p,.02+q.ad,.18+q.ad),f=(1-A)*14;ax=lerp(q.sx*W+Math.sin(t*q.sp+q.ph)*f,lpx(q.lx),A);ay=lerp(q.sy*H+Math.cos(t*q.sp*.8+q.ph)*f,lpy(q.ly),A);ar=q.lr*L.sL;aa=lerp(.6,1,A)}
      else{ax=q.sx*W;ay=q.sy*H;ar=q.sr;aa=.2+.4*(.5+.5*Math.sin(t*q.sp*2+q.ph))}
      let tx,ty,tr;if(q.ground!==undefined){tx=q.ground*W;ty=L.tY+540*L.sT;tr=Math.max(1.4,2.2*L.sT)}else{tx=L.tX+q.t[0]*L.sT;ty=L.tY+q.t[1]*L.sT;tr=Math.max(1.6,q.t[2]*L.sT)}
      const B=seg(p,.4+q.d,.58+q.d);const x=lerp(ax,tx,B)+Math.sin(Math.PI*B)*q.arc*Math.min(1,W/900),y=lerp(ay,ty,B);
      const r=lerp(ar,tr,B)*(1+.05*B*Math.sin(t*1.6+q.ph));ctx.globalAlpha=lerp(aa,q.ground!==undefined?.55:1,B);
      ctx.fillStyle=((x-mx)**2+(y-my)**2<mr*mr&&mv>.5)?BLUE:'#fff';ctx.beginPath();ctx.arc(x,y,Math.max(.4,r),0,7);ctx.fill()}
    ctx.globalAlpha=1};
  heroFrame=now=>{layout();const r=hero.getBoundingClientRect(),total=hero.offsetHeight-innerHeight,p=reduce?1:clamp(-r.top/total);
    if(r.bottom>0)draw(p,now/1000);
    intro.style.opacity=1-seg(p,0,.1);intro.style.transform=`translateY(${-seg(p,0,.1)*30}px)`;cue.style.opacity=1-seg(p,0,.05);
    const o=seg(p,.7,.8);outro.style.opacity=o;outro.style.transform=`translateY(${(1-o)*26}px)`;outro.style.pointerEvents=o>.5?'auto':'none';
    const st=p<.15?0:p<.36?1:p<.68?2:3;hd.forEach((d,i)=>d.classList.toggle('on',i===st))};
}

/* ---------- favourites horizontal scroll ---------- */
const hs=$('#products.hs'),track=$('#track'),prog=$('#prog');
const sizeHS=()=>{if(!hs)return;const extra=Math.max(0,track.scrollWidth-innerWidth+innerWidth*.05);hs.style.height=(innerHeight+extra)+'px';hs.dataset.extra=extra};
const hsFrame=()=>{if(!hs)return;const r=hs.getBoundingClientRect(),extra=+hs.dataset.extra||1,p=clamp(-r.top/extra);track.style.transform=`translateX(${-p*extra}px)`;prog.style.width=p*100+'%'};

/* ---------- regional map ---------- */
const mapSvg=$('#mapSvg');
if(mapSvg){
  const proj=(lon,lat)=>[(lon-28)/(60-28)*600+20,(36.5-lat)/(36.5-14)*420+20];
  const bg=el('g',{fill:'#1d4c86'},mapSvg);for(let x=10;x<640;x+=16)for(let y=10;y<460;y+=16)el('circle',{cx:x,cy:y,r:1.6},bg);
  const C=[['Beirut',35.5,33.9,-8,-14],['Palestine',35.2,31.9,-82,6],['Cairo',31.24,30.04,-50,-12],['Baghdad',44.37,33.31,10,-8],['Kuwait',47.98,29.37,10,4],['Riyadh',46.68,24.71,10,4],['Jeddah',39.19,21.49,10,4],['Doha',51.53,25.29,-8,-12],['Dubai',55.27,25.2,-30,-14],['Muscat',58.4,23.6,-58,18]];
  const [hx,hy]=proj(35.93,31.95);const routes=el('g',{},mapSvg);
  C.forEach((c,i)=>{const [x,y]=proj(c[1],c[2]);const mx=(hx+x)/2,my=(hy+y)/2-Math.hypot(x-hx,y-hy)*.25;
    const path=el('path',{d:`M${hx} ${hy} Q${mx} ${my} ${x} ${y}`,class:'route'},routes);path.style.setProperty('--l',path.getTotalLength());path.style.transitionDelay=(i*.12)+'s';
    const g=el('g',{class:'node'},mapSvg);g.style.transitionDelay=(1+i*.12)+'s';el('circle',{cx:x,cy:y,r:5,fill:'#B9E2FA'},g);el('text',{x:x+c[3],y:y+c[4]},g).textContent=c[0]});
  const hub=el('g',{},mapSvg);el('circle',{cx:hx,cy:hy,r:9,fill:'#B9E2FA',class:'pulse'},hub);el('circle',{cx:hx,cy:hy,r:9,fill:'#fff'},hub);el('circle',{cx:hx,cy:hy,r:4,fill:'#1356A0'},hub);
  el('text',{x:hx+14,y:hy+5,style:'font-size:16px;fill:#fff;font-weight:700'},hub).textContent='Amman · ADS';
}

/* ---------- gift line drawings ---------- */
$$('.gift .draw').forEach(p=>{try{p.style.setProperty('--len',Math.ceil(p.getTotalLength()+2))}catch(e){}});

/* ---------- cart ---------- */
const STORE=ADS.store||{},PR=ADS.products||{};
const fmt=n=>(STORE.currency||'JOD')+' '+Number(n||0).toFixed(3);
const Cart={
  key:'ads_cart',
  read(){try{const a=JSON.parse(localStorage.getItem(this.key)||'[]');return Array.isArray(a)?a:[]}catch(e){return this._mem||[]}},
  write(a){this._mem=a;try{localStorage.setItem(this.key,JSON.stringify(a))}catch(e){}render()},
  price(it){const p=PR[it.slug];if(!p)return 0;if(p.variants&&p.variants.length){const v=p.variants.find(x=>x.name===it.variant)||p.variants[0];return Number(v.price)||0}return p.price},
  items(){return this.read().filter(it=>PR[it.slug]&&PR[it.slug].buy)},
  add(slug,variant,qty){const p=PR[slug];if(!p||!p.buy)return;const a=this.read();const ex=a.find(x=>x.slug===slug&&(x.variant||'')===(variant||''));
    if(ex)ex.qty=Math.min(20,ex.qty+qty);else a.push({slug,variant:variant||'',qty:Math.min(20,qty)});this.write(a);bump();addedToast(p.name)},
  set(i,qty){const a=this.read();if(!a[i])return;if(qty<1)a.splice(i,1);else a[i].qty=Math.min(20,qty);this.write(a)},
  count(){return this.items().reduce((s,x)=>s+x.qty,0)},
  subtotal(){return this.items().reduce((s,x)=>s+this.price(x)*x.qty,0)}
};
const BAGSVG='<svg viewBox="0 0 24 24"><path d="M7 8V7a5 5 0 0110 0v1h2.2a1 1 0 011 .92l1 12A1 1 0 0120.2 22H3.8a1 1 0 01-1-1.08l1-12A1 1 0 014.8 8zm2 0h6V7a3 3 0 00-6 0z"/></svg>';
const escH=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function freeMsg(sub){if(!STORE.freeOver)return'';if(sub>=STORE.freeOver)return'🎉 You get free delivery!';const left=STORE.freeOver-sub;return`Add ${fmt(left)} more for free delivery<div class="bar"><i style="width:${Math.min(100,sub/STORE.freeOver*100)}%"></i></div>`}
function render(){
  const n=Cart.count();$$('.cart-count').forEach(b=>{b.textContent=n;b.hidden=!n});
  const box=$('#cartItems');if(!box)return;const items=Cart.read();
  if(!Cart.items().length){box.innerHTML=`<div class="cart-empty"><div class="ic">${BAGSVG}</div><b>Your cart is empty</b><p style="margin:6px 0 16px">Browse our products and add your favourites.</p><a class="btn" href="/products-of-athena-drug-store/">Shop products</a></div>`;$('.cart-foot').style.display='none';return}
  $('.cart-foot').style.display='';
  box.innerHTML=items.map((it,i)=>{const p=PR[it.slug];if(!p||!p.buy)return'';const pr=Cart.price(it);
    return`<div class="ci"><a href="/product/${it.slug}/"><img src="${escH(p.image)}" alt=""></a><div><b>${escH(p.name)}</b>${it.variant?`<small>${escH(it.variant)}</small>`:''}<small>${fmt(pr)}</small><div class="qty"><button type="button" data-ci="${i}" data-d="-1" aria-label="Less">−</button><input value="${it.qty}" readonly aria-label="Quantity"><button type="button" data-ci="${i}" data-d="1" aria-label="More">+</button></div><br><button type="button" class="rm" data-rm="${i}">Remove</button></div><div class="lt">${fmt(pr*it.qty)}</div></div>`}).join('');
  const sub=Cart.subtotal();$('#cartSub').textContent=fmt(sub);$('#cartFree').innerHTML=freeMsg(sub);
}
function bump(){$$('.cart-count').forEach(b=>{b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')})}
let toastEl;function addedToast(name){if(!toastEl){toastEl=document.createElement('div');toastEl.className='toast-add';document.body.appendChild(toastEl)}
  toastEl.innerHTML=`✓ ${escH(name)} added <button type="button">View cart</button>`;toastEl.querySelector('button').onclick=openCart;toastEl.classList.add('show');clearTimeout(toastEl._t);toastEl._t=setTimeout(()=>toastEl.classList.remove('show'),3200)}
const openCart=()=>{if(!$('#cart'))return;render();document.body.classList.add('cart-open');$('#cart').setAttribute('aria-hidden','false')};
const closeCart=()=>{document.body.classList.remove('cart-open');$('#cart')&&$('#cart').setAttribute('aria-hidden','true')};
document.addEventListener('click',e=>{
  if(e.target.closest('[data-cart-open]')){openCart();return}
  if(e.target.closest('[data-cart-close]')){closeCart();return}
  const add=e.target.closest('[data-add]');if(add){e.preventDefault();Cart.add(add.dataset.add,add.dataset.variant||'',1);add.classList.add('added');const t=add.innerHTML;add.innerHTML='✓ Added';setTimeout(()=>{add.classList.remove('added');add.innerHTML=t},1400);return}
  const q=e.target.closest('[data-ci]');if(q){const i=+q.dataset.ci,a=Cart.read();Cart.set(i,a[i].qty+(+q.dataset.d));return}
  const rm=e.target.closest('[data-rm]');if(rm){Cart.set(+rm.dataset.rm,0);return}
  const qb=e.target.closest('.qty [data-q]');if(qb){const inp=qb.parentElement.querySelector('input');inp.value=Math.max(1,Math.min(20,(+inp.value||1)+(+qb.dataset.q)))}
});
addEventListener('keydown',e=>{if(e.key==='Escape')closeCart()});
addEventListener('storage',e=>{if(e.key===Cart.key)render()});
render();

/* product page buy box */
$$('form.buybox').forEach(f=>{
  const slug=f.dataset.slug,priceEl=$('#pdPrice');
  const upd=()=>{const v=f.querySelector('input[name=variant]:checked');if(v&&priceEl)priceEl.textContent=fmt(v.dataset.price)};
  f.addEventListener('change',upd);upd();
  const go=(buyNow)=>{const v=f.querySelector('input[name=variant]:checked');Cart.add(slug,v?v.value:'',Math.max(1,+f.qty.value||1));if(buyNow)location.href='/checkout/';else openCart()};
  f.addEventListener('submit',e=>{e.preventDefault();go(false)});
  f.querySelector('[data-buynow]').addEventListener('click',()=>go(true));
});

/* ---------- catalog: filters, search, quick view ---------- */
const cgrid=$('#cgrid');
if(cgrid){
  let tab=cgrid.dataset.initial||'all';const tabs=$('#tabs'),q=$('#q'),empty=$('#empty');
  const filt=()=>{const s=(q&&q.value||'').trim().toLowerCase();let n=0;$$('#cgrid .citem').forEach(e=>{const ok=(tab==='all'||e.dataset.k===tab)&&(!s||e.dataset.s.includes(s));e.classList.toggle('hide',!ok);if(ok)n++});if(empty)empty.style.display=n?'none':'block'};
  const setTab=k=>{tab=k;tabs&&tabs.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.k===k));filt()};
  tabs&&tabs.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setTab(b.dataset.k)});
  q&&q.addEventListener('input',filt);
  $$('.pc[data-k]').forEach(a=>a.addEventListener('click',()=>{if(a.getAttribute('href').startsWith('#'))setTab(a.dataset.k)}));
  setTab(tab);
  const modal=$('#modal');let cur=null;
  const openM=slug=>{const c=PR[slug];if(!c||!modal)return false;cur=slug;const img=$('#mImg');img.style.visibility='visible';img.src=c.image;img.alt=c.name;
    $('.mbox .mi').classList.toggle('fit-contain',c.fit==='contain');
    $('#mBrand').textContent=c.partnerName+' · '+c.country;$('#mTitle').textContent=c.name;
    const meta=$('#mMeta');meta.innerHTML='';[c.priceLabel].concat(c.sizes||[]).concat(c.out?['Out of stock']:[]).forEach(s=>{const sp=document.createElement('span');sp.textContent=s;meta.appendChild(sp)});
    $('#mDesc').textContent=c.description;const ul=$('#mList');ul.innerHTML='';(c.points||[]).forEach(x=>{const li=document.createElement('li');li.textContent=x;ul.appendChild(li)});
    const w=$('#mWarn');w.textContent=c.warning||'';w.style.display=c.warning?'block':'none';
    const buy=$('#mBuy');buy.hidden=!c.buy;$('#mQty').value=1;
    $('#mVar').innerHTML=(c.variants||[]).map((v,i)=>`<label class="vp"><input type="radio" name="mvar" value="${escH(v.name)}"${i?'':' checked'}><span>${escH(v.name)}<small>${fmt(v.price)}</small></span></label>`).join('');
    const ord=$('#mOrder');ord.href='https://wa.me/'+WA+'?text='+encodeURIComponent('Hello Athena Drug Store, I would like to ask about: '+c.name);ord.textContent=c.buy?'Ask on WhatsApp':'Ask about this product';
    $('#mMore').href='/product/'+slug+'/';modal.classList.add('open');document.body.style.overflow='hidden';return true};
  const closeM=()=>{modal.classList.remove('open');document.body.style.overflow=''};
  cgrid.addEventListener('click',e=>{const a=e.target.closest('.citem .cover');if(!a||e.metaKey||e.ctrlKey||e.shiftKey)return;if(openM(a.parentElement.dataset.slug))e.preventDefault()});
  modal&&modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('.x'))closeM()});
  $('#mAdd')&&$('#mAdd').addEventListener('click',()=>{const v=document.querySelector('input[name=mvar]:checked');Cart.add(cur,v?v.value:'',Math.max(1,+$('#mQty').value||1));closeM();openCart()});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&modal)closeM()});
}

/* ---------- checkout ---------- */
const coForm=$('#coForm');
if(coForm){
  const zoneSel=$('#oZone');
  const draw=()=>{const items=Cart.items();
    if(!items.length){coForm.hidden=true;$('#coEmpty').hidden=false;return}
    $('#coItems').innerHTML=items.map(it=>{const p=PR[it.slug],pr=Cart.price(it);return`<div class="oline"><img src="${escH(p.image)}" alt=""><div><b>${escH(p.name)}</b>${it.variant?`<small>${escH(it.variant)}</small>`:''}<small>${it.qty} × ${fmt(pr)}</small></div><b>${fmt(pr*it.qty)}</b></div>`}).join('');
    const sub=Cart.subtotal();const opt=zoneSel.selectedOptions[0];const fee=opt&&opt.value?(STORE.freeOver&&sub>=STORE.freeOver?0:+opt.dataset.fee):null;
    $('#coSub').textContent=fmt(sub);$('#coDel').textContent=fee===null?'Select area':fee?fmt(fee):'Free';$('#coTotal').textContent=fmt(sub+(fee||0));$('#coFree').innerHTML=freeMsg(sub);
    if(STORE.minOrder&&sub<STORE.minOrder){$('#coMsg').textContent='Minimum order is '+fmt(STORE.minOrder);$('#coMsg').style.color='#C31D37'}};
  zoneSel.addEventListener('change',draw);draw();addEventListener('storage',draw);
  coForm.addEventListener('input',e=>e.target.classList.remove('invalid'));
  try{const saved=JSON.parse(localStorage.getItem('ads_customer')||'{}');['name','phone','email','zone','address'].forEach(k=>{if(saved[k]&&coForm.elements[k])coForm.elements[k].value=saved[k]});draw()}catch(e){}
  coForm.addEventListener('submit',async e=>{e.preventDefault();const msg=$('#coMsg'),btn=$('#coBtn');msg.textContent='';
    let bad=null;['name','phone','zone','address'].forEach(k=>{const el=coForm.elements[k];const ok=k==='phone'?el.value.replace(/\D/g,'').length>=7:!!el.value.trim();el.classList.toggle('invalid',!ok);if(!ok&&!bad)bad=el});
    if(bad){bad.focus();msg.textContent='Please complete the highlighted fields.';msg.style.color='#C31D37';return}
    const d=Object.fromEntries(new FormData(coForm).entries());
    btn.disabled=true;btn.textContent='Placing order…';
    try{const r=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({website:d.website,payment:d.payment,customer:{name:d.name,phone:d.phone,email:d.email,zone:d.zone,address:d.address,notes:d.notes},items:Cart.items()})});
      const j=await r.json().catch(()=>({}));if(!r.ok||!j.url)throw new Error(j.error||'Could not place the order. Please try again.');
      try{localStorage.setItem('ads_customer',JSON.stringify({name:d.name,phone:d.phone,email:d.email,zone:d.zone,address:d.address}))}catch(e){}
      Cart.write([]);location.href=j.url}
    catch(err){msg.textContent=err.message;msg.style.color='#C31D37';btn.disabled=false;btn.textContent='Place order'}});
}

/* ---------- forms ---------- */
const send=async(form,url,okMsg)=>{const out=form.querySelector('.form-msg');const btn=form.querySelector('button[type=submit],button:not([type])');
  const data=Object.fromEntries(new FormData(form).entries());btn&&(btn.disabled=true);
  try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||'Something went wrong');form.reset();if(out){out.textContent=okMsg;out.style.color='#1d8a4a'}else if(btn)btn.textContent='✓'}
  catch(err){if(out){out.textContent=err.message;out.style.color='#C31D37'}else alert(err.message)}finally{btn&&(btn.disabled=false)}};
$$('form[data-api]').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();send(f,f.dataset.api,f.dataset.ok||'Thank you!')}));

/* ---------- reveal on scroll ---------- */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.15,rootMargin:'0px 0px -40px 0px'});
$$('[data-reveal]').forEach(e=>io.observe(e));

/* ---------- main loop ---------- */
const hdr=$('#hdr'),pImg=$('#parallaxImg'),spImg=$('#spotImg');
const par=(img,a,b,extra)=>{if(!img)return;const r=img.parentElement.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const k=clamp(1-(r.top+r.height)/(innerHeight+r.height));img.style.transform=extra(lerp(a,b,k),k)};
function loop(now){
  heroFrame&&heroFrame(now);hsFrame();
  if(hero&&hdr&&!document.body.classList.contains('inner'))hdr.classList.toggle('solid',scrollY>hero.offsetHeight-innerHeight*.9);
  par(pImg,-6,6,v=>`scale(1.15) translateY(${v}%)`);par(spImg,-5,5,(v,k)=>`translateY(${v}%) scale(${lerp(1.08,1,k)})`);
  requestAnimationFrame(loop);
}
addEventListener('resize',sizeHS);addEventListener('load',sizeHS);sizeHS();
requestAnimationFrame(loop);
})();
