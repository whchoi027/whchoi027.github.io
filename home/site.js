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
