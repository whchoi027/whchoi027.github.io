// Run before stylesheets, including when storage is disabled.
(() => {
 const key='whc:theme', root=document.documentElement;
 const system=window.matchMedia('(prefers-color-scheme: dark)');
 let choice='system',toggle;
 function update(value){
  choice=['light','dark'].includes(value)?value:'system';
  root.dataset.theme=choice==='system'?(system.matches?'dark':'light'):choice;
  if(toggle){
   const next=root.dataset.theme==='dark'?'Light mode':'Dark mode';
   toggle.setAttribute('aria-label','Switch to '+next.toLowerCase());
   toggle.querySelector('.hint').textContent=next;
  }
 }
 try{update(localStorage.getItem(key));}catch{update('system');}
 system.addEventListener('change',()=>update(choice));
 addEventListener('storage',event=>{if(event.key===key||event.key===null)update(event.newValue);});
 addEventListener('DOMContentLoaded',()=>{
  toggle=document.querySelector('.theme-toggle');
  if(!toggle)return;
  update(choice);
  toggle.addEventListener('click',()=>{
   update(root.dataset.theme==='dark'?'light':'dark');
   try{localStorage.setItem(key,choice);}catch{}
  });
 });
})();
