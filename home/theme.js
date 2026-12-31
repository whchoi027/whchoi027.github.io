// Run before stylesheets, including when storage is disabled.
(() => {
 const key='whc:theme', root=document.documentElement;
 const system=window.matchMedia('(prefers-color-scheme: dark)');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let choice='system',toggle,iris;
 function update(value){
  choice=['light','dark'].includes(value)?value:'system';
  root.dataset.theme=choice==='system'?(system.matches?'dark':'light'):choice;
  if(toggle){
   const next=root.dataset.theme==='dark'?'Light mode':'Dark mode';
   toggle.setAttribute('aria-label','Switch to '+next.toLowerCase());
   toggle.querySelector('.hint').textContent=next;
  }
 }
 function changeTheme(){
  const theme=(iris?.theme??root.dataset.theme)==='dark'?'light':'dark';
  // Only an explicit toggle should animate. Initial load and other tabs stay instant.
  iris?.transition?.skipTransition();
  const request={theme};
  iris=request;
  const apply=()=>{
   if(iris!==request)return;
   update(theme);
   try{localStorage.setItem(key,theme);}catch{}
  };
  const finish=()=>{
   if(iris!==request)return;
   iris=null;
   root.classList.remove('theme-iris');
   root.style.removeProperty('--iris-origin');
   root.style.removeProperty('--iris-radius');
  };
  if(document.startViewTransition && !reduced.matches){
   // The icon's viewport position works for pointer and keyboard activation,
   // including the sticky mobile navigation and the scaled visitor preview.
   const box=toggle.getBoundingClientRect();
   const x=box.left+box.width/2, y=box.top+box.height/2;
   const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
   root.style.setProperty('--iris-origin',x+'px '+y+'px');
   root.style.setProperty('--iris-radius',Math.ceil(radius)+'px');
   root.classList.add('theme-iris');
   try{
    const transition=request.transition=document.startViewTransition(apply);
    transition.ready.catch(()=>{}); // A second click can skip the previous reveal.
    transition.finished.then(finish,finish);
    return;
   }catch{}
  }
  apply();
  finish();
 }
 try{update(localStorage.getItem(key));}catch{update('system');}
 system.addEventListener('change',()=>update(choice));
 addEventListener('storage',event=>{if(event.key===key||event.key===null)update(event.newValue);});
 addEventListener('DOMContentLoaded',()=>{
  toggle=document.querySelector('.theme-toggle');
  if(!toggle)return;
  update(choice);
  toggle.addEventListener('click',changeTheme);
 });
})();
