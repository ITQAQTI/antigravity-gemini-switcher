
// Antigravity inline sidebar. Enabled only for local Hub windows by the main process.
;(()=>{
  'use strict';
  const {ipcRenderer:ipc}=require('electron');
  if(window.top!==window)return;
  let mounted=false;
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&location.port){
    const hello=()=>ipc.send('ag-rail:hello-v3');
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hello,{once:true});
    else queueMicrotask(hello);
  }
  ipc.on('ag-rail:attach-v3',()=>{
    if(mounted)return;
    mounted=true;
    setup();
  });
  function setup(){
    const send=(cmd,data)=>ipc.send('ag-rail:command',cmd,data);
    let mode='work',active='work',opened=false,selectedIndex=1;
    let history={state:'loading',rows:[],current:'',more:false};
    let sidebar=null,newChat=null,slot=null,listPanel=null,queued=0,lastBox='',cachedList=null;
    let originalTop=46,expanded=true,modeHeaderVisible=true,typing=false;
    // @include shell.js
    // @include caption.js
    // @include usage-card.js

    // @include history.js
    // @include overlays.js
    // @include pet-bridge.js
    // @include appearance.js
    // @include layout.js
    function isNew(target){return !!target&&!!newChat&&(newChat===target||newChat.contains(target))}
    window.addEventListener('click',e=>{
      const t=e.target;
      if(!t||t===layer||!sidebar||!sidebar.contains(t))return;
      if(isNew(t)&&mode==='gemini'){
        e.preventDefault();e.stopImmediatePropagation();send('new');return;
      }
      if(active!=='gemini')return;
      if(isNew(t)||t.closest?.('[data-testid="conversation-row-sidebar"],[data-testid="new-conversation-button"],a[href^="/c/"],[data-testid="automations-button"],[data-testid="plugins-button"],a[href^="/"]')){
        send('work');
      }
    },true);
    ipc.on('ag-rail:state',(_e,state)=>{
      const before=mode;
      mode=state.mode;active=state.active;
      updateCaption(active==='gemini'?(state.caption||{title:'Gemini',key:''}):null);
      if(state.history)history=state.history;
      if(before!==mode)dismiss();
      renderMode();
    });
    layout();
    const check=setInterval(()=>{
      if(!layer.isConnected){clearInterval(check);stopAppearance();resize.disconnect();observe.disconnect();overlays.disconnect();petWatch.disconnect();coverWorkTitle(new Set());for(const st of fitted.values())st.remove();send('pet',null);send('overlay',false);return}
      if(!slot?.isConnected||!newChat?.isConnected||!sidebar?.isConnected||mode==='gemini'||active==='gemini'||lastBlocked)schedule();
    },1200);
  }
})();
