// Loaded on the GitHub Pages frontend only. Never send account cookies across sites.
const publisher=document.querySelector('meta[name=whc-publisher]').content;
const siteBase=document.querySelector('meta[name=whc-base]').content;
function readerHeaders(create=false){
 try{
  let id=localStorage.getItem('whc:reader');
  if(!id&&create){
   id=crypto.randomUUID();
   localStorage.setItem('whc:reader',id);
  }
  if(id)return {'X-WHC-Reader':id};
 }catch{
  if(create)throw new Error('Allow site storage to leave and manage your comments.');
 }
 return {};
}
async function pagesComment(action,fields){
 const r=await fetch(publisher+'/api/'+action,{
  method:'POST',credentials:'omit',redirect:'error',
  headers:{...readerHeaders(true),'X-WHC':'1','Content-Type':'application/json'},
  body:JSON.stringify(fields)
 });
 const data=await r.json();
 if(!r.ok)throw new Error(data.error||'Please try again.');
 return data;
}
function adaptLinks(root){
 for(const link of root.querySelectorAll('a[href^="/"]')){
  const src=link.getAttribute('href');
  if(/^\/(?:admin|media)(?:[/?#]|$)/.test(src))link.href=publisher+src;
  else if(/^\/blog\/[a-z0-9-]+(?:#.*)?$/.test(src))link.href=siteBase+src.replace('/blog/','/blog/?post=');
  else link.href=siteBase+src.replace(/^\/(cv|research|travel|teaching|blog)(?=[?#]|$)/,'/$1/');
 }
 for(const img of root.querySelectorAll('img[src^="/media/"]')){
  img.src=publisher+img.getAttribute('src');
 }
 for(const img of root.querySelectorAll('img[src="/profile.jpg"]'))img.src=siteBase+'/profile.jpg';
}
async function latest(){
 const main=document.querySelector('main'),footer=main.querySelector('footer');
 const path=location.pathname.slice(siteBase.length).replace(/\/(?:index\.html)?$/,'')||'/';
 const query=new URLSearchParams(location.search);
 const slug=path==='/blog'?query.get('post'):null;
 if(slug&&!/^[a-z0-9-]{1,120}$/.test(slug))return;
 const viewPath=slug?'/blog/'+slug:path;
 const url=new URL('/api/pages',publisher);
 url.searchParams.set('path',viewPath);
 if(!slug&&query.has('topic'))url.searchParams.set('topic',query.get('topic'));
 const notice=document.createElement('p');
 notice.role='status';
 notice.className='empty';
 if(slug){
  notice.textContent='Loading post…';
  main.replaceChildren(notice,footer);
 }
 main.setAttribute('aria-busy','true');
 try{
  const result=await fetch(url,{
   credentials:'omit',redirect:'error',headers:slug?readerHeaders():{},signal:AbortSignal.timeout(10000)
  });
  if(result.status===404&&slug){
   notice.textContent='This post is unavailable. ';
   const back=document.createElement('a');
   back.href=siteBase+'/blog/';
   back.textContent='All posts';
   notice.append(back);
   return;
  }
  if(!result.ok)throw new Error('No response');
  const view=await result.json();
  if(typeof view.body!=='string')throw new Error('No content');
  const template=document.createElement('template');
  template.innerHTML=view.body;
  adaptLinks(template.content);
  const selected=main.querySelector('[role=tab][aria-selected=true]')?.id;
  const focused=main.contains(document.activeElement)?document.activeElement.id:'';
  main.replaceChildren(template.content,footer);
  footer.querySelector('span').textContent='© '+view.name;
  document.title=[view.title,view.name].filter(Boolean).join(' — ');
  document.documentElement.lang=view.lang||'en';
  // Only a published article has a distinct canonical URL. Ignore tracking and filters.
  if(slug){
   const article=location.origin+siteBase+'/blog/?post='+slug;
   document.querySelector('link[rel=canonical]').href=article;
   document.querySelector('meta[property="og:url"]').content=article;
   document.querySelector('meta[property="og:title"]').content=document.title;
   if(view.description){
    document.querySelector('meta[name=description]').content=view.description;
    document.querySelector('meta[property="og:description"]').content=view.description;
   }
  }
  bindPage();
  if(selected)document.getElementById(selected)?.click();
  if(focused)document.getElementById(focused)?.focus({preventScroll:true});
  if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
 }catch{
  // Static academic pages remain readable if the publisher is offline or private.
  if(path==='/blog'||path==='/'){
   notice.textContent='Live writing is unavailable. ';
   const link=document.createElement('a');
   link.href=publisher+viewPath;
   link.textContent='Open on the author’s site';
   notice.append(link);
   if(!slug)main.querySelector(path==='/'?'#writing-panel .empty':'.empty')?.replaceWith(notice);
  }
 }finally{main.removeAttribute('aria-busy');}
}
latest();
