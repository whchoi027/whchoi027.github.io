async function api(action,fields){
 if(typeof pagesComment==='function' && ['comment','remove'].includes(action))return pagesComment(action,fields);
 const file=fields instanceof File;
 const response=await fetch('/api/'+action,{method:'POST',
  headers:{'X-WHC':'1','Content-Type':file?fields.type:'application/json'},body:file?fields:JSON.stringify(fields)});
 const payload=await response.json();
 if(!response.ok)throw new Error(payload.error||'Please try again.');
 return payload;
}
function bindVisitorPreview(preview){
 const choices=preview.querySelectorAll('.preview-tools [data-device]');
 const stage=preview.querySelector('.preview-stage');
 const screen=preview.querySelector('.preview-screen');
 const scroll=preview.querySelector('.preview-scroll');
 function fit(){
  const width=stage.clientWidth;
  // Fit a desktop layout even when the owner opens preview in a narrow window.
  screen.style.zoom=preview.dataset.device==='pc'&&width&&width<1024?String(width/1152):'';
 }
 fit();
 window.addEventListener('resize',fit);
 for(const choice of choices)choice.addEventListener('click',event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  const device=choice.dataset.device;
  if(device===preview.dataset.device)return;
  const progress=scroll.scrollTop/Math.max(1,scroll.scrollHeight-scroll.clientHeight);
  preview.dataset.device=device;
  fit();
  for(const tab of choices)tab.setAttribute('aria-current',String(tab===choice));
  // Resize the same document, keeping the open feed tab and comment form intact.
  for(const link of screen.querySelectorAll('a[href^="/"][href*="view=visitor"]')){
   const url=new URL(link.href);
   if(url.searchParams.get('view')!=='visitor'||url.origin!==location.origin)continue;
   if(device==='mobile')url.searchParams.set('device','mobile');
   else url.searchParams.delete('device');
   link.setAttribute('href',url.pathname+url.search+url.hash);
  }
  history.replaceState(history.state,'',choice.getAttribute('href')+location.hash);
  scroll.scrollTop=progress*(scroll.scrollHeight-scroll.clientHeight);
 });
}
function bindFeedSwipe(feeds,switchBy){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let drag,blockClick=false;
 function settle(panel,offset){
  panel.style.removeProperty('transform');
  if(offset && !reduced.matches){
   panel.animate?.([{transform:'translateX('+offset+'px)'},{transform:'translateX(0)'}],
    {duration:220,easing:'ease-out'});
  }
 }
 function cancel(){
  if(drag)settle(drag.panel,drag.offset);
  drag=null;
 }
 feeds.addEventListener('pointerdown',event=>{
  cancel();
  blockClick=false;
  if(!event.isPrimary){blockClick=true;return;}
  if(event.button!==0)return;
  // Mouse dragging is only enabled inside the author's simulated phone.
  const preview=event.pointerType==='mouse' && feeds.closest('.visitor-preview[data-device=mobile]');
  if(event.pointerType!=='touch' && !preview)return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,offset:0,
   panel:feeds.querySelector('[role=tabpanel]:not([hidden])')};
  if(preview)event.target.setPointerCapture?.(event.pointerId);
 });
 feeds.addEventListener('dragstart',event=>{if(drag)event.preventDefault();});
 feeds.addEventListener('pointermove',event=>{
  if(!drag || event.pointerId!==drag.id)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
  blockClick=true;
  if(Math.abs(dy)>=Math.abs(dx))return cancel();
  if(reduced.matches)return;
  drag.offset=Math.max(-16,Math.min(16,dx*.25));
  drag.panel.style.transform='translateX('+drag.offset+'px)';
 });
 feeds.addEventListener('pointerup',event=>{
  if(!drag || event.pointerId!==drag.id)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))>=10)blockClick=true;
  const threshold=Math.min(64,Math.max(36,feeds.clientWidth*.12));
  if(Math.abs(dx)<threshold || Math.abs(dx)<Math.abs(dy)*1.5)return cancel();
  const step=dx<0?1:-1;
  const {panel,offset}=drag;
  drag=null;
  const next=switchBy(step);
  settle(panel,next?0:offset);
  if(next)settle(next,step*16);
 });
 for(const type of ['pointercancel','lostpointercapture']){
  feeds.addEventListener(type,event=>{if(drag?.id===event.pointerId)cancel();});
 }
 // Some browsers synthesize a click on the link where a swipe started.
 feeds.addEventListener('click',event=>{
  if(!blockClick || event.detail===0)return;
  blockClick=false;
  event.preventDefault();
  event.stopPropagation();
 },true);
}
let feedObserver;
function bindFeedTabs(list,selectedId){
 feedObserver?.disconnect();
 if(!list)return;
 const tabs=[...list.querySelectorAll('[role=tab]')];
 const indicator=list.querySelector('.tab-indicator');
 let active=tabs.find(tab=>tab.id===selectedId)||tabs[0];
 function alignIndicator(){
  if(!indicator)return;
  indicator.style.left=active.offsetLeft+'px';
  indicator.style.width=active.offsetWidth+'px';
  indicator.hidden=false;
 }
 function chooseTab(current){
  active=current;
  for(const tab of tabs){
   const selected=tab===current;
   tab.setAttribute('aria-selected',String(selected));
   tab.tabIndex=selected?0:-1;
   document.getElementById(tab.getAttribute('aria-controls')).hidden=!selected;
  }
  alignIndicator();
 }
 for(const [i,tab] of tabs.entries()){
  tab.dataset.label=tab.textContent;
  tab.addEventListener('click',()=>chooseTab(tab));
  tab.addEventListener('keydown',event=>{
   const keys={Home:0,End:tabs.length-1,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length};
   if(!Object.hasOwn(keys,event.key))return;
   event.preventDefault();
   const next=tabs[keys[event.key]];
   chooseTab(next);
   next.focus({preventScroll:true});
  });
 }
 chooseTab(active);
 const feeds=list.closest('.feeds');
 bindFeedSwipe(feeds,step=>{
  const next=tabs[tabs.indexOf(active)+step];
  if(!next)return;
  const moveFocus=feeds.contains(document.activeElement);
  chooseTab(next);
  if(moveFocus)next.focus({preventScroll:true});
  return document.getElementById(next.getAttribute('aria-controls'));
 });
 if(window.ResizeObserver){
  feedObserver=new ResizeObserver(alignIndicator);
  for(const element of [list,...tabs])feedObserver.observe(element);
 }
}
function bindPage(selectedTabId){
 const visitor=document.querySelector('.visitor-preview');
 if(visitor)bindVisitorPreview(visitor);
 bindFeedTabs(document.querySelector('.feeds [role=tablist]'),selectedTabId);
 const form=document.querySelector('#comment-form');
 if(form){
  if(visitor){
   form.querySelector('.primary').disabled=true;
   form.querySelector('[role=status]').textContent='Comments cannot be submitted in visitor preview.';
  }
  const open=document.querySelector('#write');
  open.onclick=()=>{
   if(!document.querySelector('link[href$="/fonts/korean.css"]')){
    const css=document.createElement('link');
    css.rel='stylesheet';
    css.href='/fonts/korean.css';
    document.head.append(css);
   }
   form.hidden=false;open.hidden=true;form.elements.name.focus();
  };
  document.querySelector('#cancel').onclick=()=>{form.hidden=true;open.hidden=false;open.focus();};
  form.onsubmit=async ev=>{
   ev.preventDefault();
   if(visitor)return;
   const status=form.querySelector('[role=status]'), submit=form.querySelector('.primary');
   submit.disabled=true;
   status.textContent='Submitting…';
   try{
    const result=await api('comment',{post:form.dataset.id,...Object.fromEntries(new FormData(form))});
    form.reset();
    history.replaceState(null,'','#c-'+result.id);
    location.reload();
   }catch(err){
    status.textContent=err.message;
    submit.disabled=false;
   }
  };
 }
 for(const btn of document.querySelectorAll('[data-remove]')){
  btn.onclick=async()=>{
   if(!confirm('Delete your comment and any reply?'))return;
   try{
    await api('remove',{id:btn.dataset.remove});
    history.replaceState(null,'','#comments');
    location.reload();
   }catch(err){alert(err.message);}
  };
 }
 const geometry=document.querySelector('.geometry');
 if(geometry&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const mark=geometry.querySelector('g');
  geometry.addEventListener('pointermove',ev=>{
   const bounds=geometry.getBoundingClientRect();
   mark.style.transform='rotate('+(-24+28*((ev.clientX-bounds.left)/bounds.width-.5))+'deg)';
  });
  geometry.addEventListener('pointerleave',()=>mark.style.transform='');
 }
}
bindPage();

// Measure both icons in the current layout so the same motion works on mobile.
function slideRailSelection(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const active=document.querySelector('.rail nav a[aria-current="page"]');
 const activation=window.navigation?.activation;
 const source=activation?activation.from?.url:document.referrer;
 if(!active||!source||activation?.navigationType==='reload')return;
 const url=new URL(source);
 if(url.origin!==location.origin)return;
 const previous=[...active.parentElement.querySelectorAll('a')].find(link=>link.pathname===url.pathname);
 if(!previous||previous===active)return;
 const start=previous.getBoundingClientRect(),end=active.getBoundingClientRect();
 active.style.setProperty('--rail-x',(start.left-end.left)+'px');
 active.style.setProperty('--rail-y',(start.top-end.top)+'px');
 active.classList.add('rail-moving');
}
slideRailSelection();
addEventListener('pagehide',()=>document.querySelector('.rail-moving')?.classList.remove('rail-moving'));
addEventListener('pageshow',event=>{if(event.persisted)slideRailSelection();});
