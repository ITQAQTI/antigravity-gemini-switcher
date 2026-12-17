// Sandbox preload for this switcher's Gemini partition. Keep the change local
// to the rendered document. No account setting, cookie or storage is written.
;(()=>{
  'use strict';
  if(window.top!==window||location.origin!=='https://gemini.google.com')return;
  const {ipcRenderer}=require('electron');
  let mode,body;
  const watch=new MutationObserver(apply);
  function apply(){
    const root=document.documentElement;
    if(!mode||!root||!document.body)return;
    if(body!==document.body){
      body=document.body;
      watch.disconnect();
      watch.observe(root,{childList:true,attributes:true,attributeFilter:['style']});
      watch.observe(body,{attributes:true,attributeFilter:['class']});
    }
    const opposite=mode==='dark'?'light-theme':'dark-theme';
    if(body.classList.contains(opposite))body.classList.remove(opposite);
    if(!body.classList.contains(mode+'-theme'))body.classList.add(mode+'-theme');
    if(root.style.colorScheme!==mode)root.style.colorScheme=mode;
  }
  ipcRenderer.on('ag-rail:appearance',(_e,next)=>{
    if(next!=='dark'&&next!=='light')return;
    mode=next;
    apply();
  });
  document.addEventListener('DOMContentLoaded',apply,{once:true});
  addEventListener('pageshow',apply);
})();
