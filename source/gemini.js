'use strict';
(()=>{
  if(window.top!==window||location.origin!=='https://gemini.google.com')return;
  const {ipcRenderer}=require('electron');
  const target='bard-sidenav,side-navigation-content,nav[aria-label*=Gemini]';
  let timer=0,last='',nav,loadedAt=0,seq=0;
  const pageId=crypto.getRandomValues(new Uint32Array(1))[0].toString().padStart(10,'0');
  const tokens=new Map();
  let links=new Map();
  function token(key){
    if(!tokens.has(key))tokens.set(key,'row'+pageId+(++seq));
    return tokens.get(key);
  }
  function internal(a){
    try{const u=new URL(a.getAttribute('href'),location.origin);if(u.origin===location.origin)return u}catch{}
    return null;
  }
  function normal(path){return path.replace(/^\/u\/\d+(?=\/)/,'').replace(/\/+$/,'')}
  function chat(u){
    const p=normal(u.pathname);
    return /^\/app\/[\w-]+$/.test(p)||/^\/gem\/[\w-]+\/[\w-]+$/.test(p);
  }
  function titleOf(a){
    const named=a.querySelector('.conversation-title,.conversation-title-text,[data-test-id="conversation-title"],.conversation-title-container,.mdc-list-item__primary-text');
    const s=named?.textContent||a.getAttribute('aria-label')||a.getAttribute('title')||a.textContent||'';
    return s.replace(/\s+/g,' ').trim().slice(0,240);
  }
  function scrollParent(node){
    for(let p=node?.parentElement;p&&p!==document.body;p=p.parentElement){
      if(p.scrollHeight>p.clientHeight+8&&/auto|scroll/.test(getComputedStyle(p).overflowY))return p;
    }
    return null;
  }
  function report(){
    timer=0;
    if(location.origin!=='https://gemini.google.com')return;
    nav=document.querySelector(target);
    const next=new Map(),rows=[];
    let current='';
    const here=normal(location.pathname);
    if(nav){
      for(const a of nav.querySelectorAll('a[href]')){
        const url=internal(a);
        if(!url||!chat(url))continue;
        const text=titleOf(a);
        if(!text)continue;
        const key=token(url.pathname);
        if(next.has(key))continue;
        if(here===normal(url.pathname))current=key;
        rows.push({key,title:text});next.set(key,a);
        if(rows.length===500)break;
      }
    }
    links=next;
    const signedOut=!!document.querySelector('a[href*="accounts.google.com/ServiceLogin"],a[href*="accounts.google.com/AccountChooser"][aria-label="登录"]');
    const state=rows.length?'ready':signedOut?'login':(performance.now()-loadedAt>7500?'empty':'loading');
    const scroller=scrollParent(Array.from(links.values()).pop());
    const info={rows,current,state,more:!!scroller&&rows.length<500&&scroller.scrollTop+scroller.clientHeight<scroller.scrollHeight-3};
    const value=JSON.stringify(info);
    if(last!==value){last=value;ipcRenderer.send('ag-rail:history',info)}
  }
  function queue(){if(!timer)timer=setTimeout(report,135)}
  // Use only the menu belonging to this exact sidebar anchor. The web app owns all
  // confirmations, user input and updates. No chat messages or form values cross IPC.
  const menuSelector='[role="menu"],.mat-mdc-menu-panel';
  const dialogSelector='[role="dialog"],[role="alertdialog"],dialog[open],mat-dialog-container,.mat-mdc-dialog-container';
  let task=null;
  function visibleDialog(){
    return Array.from(document.querySelectorAll(dialogSelector)).find(el=>
      !el.closest('[hidden],[inert],[aria-hidden="true"]')&&el.offsetWidth>0&&el.offsetHeight>0&&
      getComputedStyle(el).visibility!=='hidden');
  }
  function emit(job,phase,values){
    ipcRenderer.send('ag-rail:actions',job.id,phase,values);
  }
  function moreButton(a){
    if(!a?.isConnected||!nav?.contains(a))return null;
    for(let node=a,level=0;node&&node!==nav&&level<6;node=node.parentElement,level++){
      if(Array.from(node.querySelectorAll('a[href]')).some(x=>x!==a&&chat(internal(x)||{pathname:''})))break;
      const controls=node.querySelectorAll('.mat-mdc-menu-trigger,button[aria-haspopup="menu"],.hovered-trailing-content button');
      if(controls.length===1)return controls[0];
      if(controls.length>1)break;
    }
    return null;
  }
  function stillMatches(job){
    const a=links.get(job.key),u=a&&internal(a);
    return a===job.anchor&&a?.isConnected&&u&&chat(u)&&tokens.get(u.pathname)===job.key&&
      (!job.currentOnly||(location.pathname===job.path&&normal(location.pathname)===normal(u.pathname)))&&
      titleOf(a)===job.title&&job.trigger===moreButton(a)&&!job.trigger.disabled;
  }
  function itemType(item){
    if(item.disabled||item.getAttribute('aria-disabled')==='true'||item.hidden)return '';
    const text=(item.querySelector('.mat-mdc-menu-item-text')||item).cloneNode(true);
    text.querySelectorAll('mat-icon,svg,md-icon,[aria-hidden="true"],.material-symbols-outlined').forEach(el=>el.remove());
    for(const s of [text.textContent,item.getAttribute('aria-label')]){
      const n=(s||'').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().replace(/(?:…|\.\.\.)$/,'').trim();
      if(/^(重命名|重新命名|修改名称|更名)(对话|對話|聊天)?$|^rename( chat| conversation)?$/i.test(n))return 'rename';
      if(/^(固定|置顶|置頂|釘選)(对话|對話|聊天)?$|^pin( chat| conversation)?$/i.test(n))return 'pin';
      if(/^(取消固定|取消置顶|取消置頂|取消釘選|解除固定)(对话|對話|聊天)?$|^unpin( chat| conversation)?$/i.test(n))return 'unpin';
      if(/^(删除|刪除)(对话|對話|聊天)?$|^delete( chat| conversation)?$/i.test(n))return 'delete';
    }
    return '';
  }
  function finish(job,phase='closed',dismiss=false){
    if(!job||job!==task)return;
    task=null;
    job.watch?.disconnect();clearTimeout(job.timer);
    if(dismiss&&job.panel?.isConnected&&job.backdrop?.isConnected){
      job.backdrop.click();
    }else if(dismiss&&job.trigger?.isConnected&&job.trigger.getAttribute('aria-expanded')==='true'){
      job.trigger.click();
    }
    document.documentElement.removeAttribute('data-ag-rail-opening');
    document.documentElement.removeAttribute('data-ag-rail-modal');
    emit(job,phase);
    queue();setTimeout(report,650);setTimeout(report,2200);
  }
  function inspect(job){
    if(job!==task)return;
    if(job.phase==='dialog'){
      if(!job.dialog.isConnected||job.dialog.hidden)finish(job);
      return;
    }
    if(job.phase==='choosing'){
      const dialog=visibleDialog();
      if(!dialog&&job.currentOnly&&['pin','unpin'].includes(job.action)&&!job.panel.isConnected){
        finish(job);return;
      }
      if(!dialog)return;
      clearTimeout(job.timer);
      job.dialog=dialog;job.phase='dialog';
      if(job.temporary)document.documentElement.setAttribute('data-ag-rail-modal','');
      emit(job,'dialog');
      return;
    }
    if(!stillMatches(job)){finish(job,'stale',true);return}
    if(job.phase==='menu'){
      // Angular inserts the panel and only then marks its trigger expanded.
      // Do not interpret that initial false attribute as a dismissal.
      if(!job.panel.isConnected)finish(job);
      else if(job.trigger.getAttribute('aria-expanded')==='true')job.expanded=true;
      else if(job.expanded&&job.trigger.getAttribute('aria-expanded')==='false')finish(job);
      return;
    }
    const owned=job.trigger.getAttribute('aria-controls');
    let panel=owned&&document.getElementById(owned);
    if(!panel){
      const panels=Array.from(document.querySelectorAll(menuSelector)).filter(m=>
        !job.previousMenus.has(m)&&!m.parentElement?.closest(menuSelector)&&m.closest('.cdk-overlay-container'));
      if(panels.length!==1)return;
      panel=panels[0];
    }
    if(!panel.matches(menuSelector)&&!panel.querySelector(menuSelector))return;
    job.panel=panel;
    job.backdrop=Array.from(document.querySelectorAll('.cdk-overlay-backdrop')).find(b=>!job.prior.has(b));
    if(job.trigger.getAttribute('aria-expanded')==='false')return;
    const options=new Map();
    for(const el of panel.querySelectorAll('[role="menuitem"],.mat-mdc-menu-item')){
      const key=itemType(el);
      if(key)options.set(key,options.has(key)?null:el);
    }
    for(const [k,el] of options)if(!el)options.delete(k);
    if(!options.size)return;
    panel.setAttribute('data-ag-rail-source','');
    document.documentElement.removeAttribute('data-ag-rail-opening');
    clearTimeout(job.timer);job.options=options;job.phase='menu';
    job.expanded=job.trigger.getAttribute('aria-expanded')==='true';
    emit(job,'menu',[...options.keys()]);
  }
  function manage(data){
    if(task&&['opening','menu'].includes(task.phase))finish(task,'closed',true);
    if(!links.get(data.key)?.isConnected)report();
    const anchor=links.get(data.key),trigger=moreButton(anchor);
    if(!trigger){emit(data,'missing');return}
    // Gemini also keeps unrelated, zero-width role=menu lists in the DOM.
    // Only an active modal or a currently open Material overlay can block this row.
    const previousMenus=new Set(document.querySelectorAll(menuSelector));
    const activeMenu=Array.from(previousMenus).some(m=>m.closest('.cdk-overlay-container')&&
      m.offsetWidth&&m.offsetHeight&&!m.closest('[data-ag-rail-source]')&&m.checkVisibility({visibilityProperty:true,opacityProperty:true}));
    if(task||visibleDialog()||activeMenu||trigger.getAttribute('aria-expanded')==='true'){emit(data,'busy');return}
    const prior=new Set(document.querySelectorAll('.cdk-overlay-backdrop'));
    const job=task={id:data.id,key:data.key,anchor,trigger,title:data.title,phase:'opening',prior,previousMenus,
      currentOnly:!!data.currentOnly,path:location.pathname};
    if(!stillMatches(job)){finish(job,'stale');return}
    job.watch=new MutationObserver(()=>inspect(job));
    job.watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-expanded','aria-controls','hidden','href','aria-hidden']});
    job.timer=setTimeout(()=>finish(job,'unavailable',true),3000);
    document.documentElement.setAttribute('data-ag-rail-opening','');
    trigger.click();
    inspect(job);
  }
  function choose(data){
    const job=task;
    if(!job||data.id!==job.id||job.phase!=='menu')return;
    const el=job.options.get(data.action);
    if(!stillMatches(job)||!el?.isConnected||!job.panel.contains(el)||itemType(el)!==data.action||
        job.trigger.getAttribute('aria-expanded')==='false'||visibleDialog()){
      finish(job,'stale',true);return;
    }
    job.phase='choosing';job.action=data.action;job.temporary=!!data.temporary;
    // Never click buttons in a confirmation dialog, even when the dialog is delayed.
    job.timer=setTimeout(()=>{
      inspect(job);
      if(job.phase==='choosing')finish(job,data.action==='rename'?'unavailable':'closed');
    },data.action==='pin'||data.action==='unpin'?850:2500);
    el.click();
    inspect(job);
  }
  function mount(){
    loadedAt=performance.now();
    const css=document.createElement('style');
    css.id='ag-single-sidebar';
    css.textContent='bard-sidenav-container>bard-sidenav{position:absolute!important;left:-12000px!important;right:auto!important;width:288px!important;max-width:288px!important;height:100%!important;pointer-events:none!important;opacity:0!important}bard-sidenav-container>bard-sidenav-content{margin-inline:0!important;left:0!important;width:100%!important;max-width:none!important;flex:1 1 100%!important}';
    css.textContent+=
      'html[data-ag-rail-opening] :is(.mat-mdc-menu-panel,[role=menu]),[data-ag-rail-source]{opacity:0!important;pointer-events:none!important}'+
      'html[data-ag-rail-modal],html[data-ag-rail-modal] body{background:transparent!important}'+
      'html[data-ag-rail-modal] body>:not(.cdk-overlay-container){visibility:hidden!important}'+
      'html[data-ag-rail-modal] :is(.cdk-overlay-container,[role=dialog],[role=alertdialog],dialog[open]){visibility:visible!important}';
    (document.head||document.documentElement).appendChild(css);
    const watch=new MutationObserver(changes=>{
      if(!nav?.isConnected||changes.some(change=>nav.contains(change.target)))queue();
    });
    watch.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','aria-current','aria-selected']});
    addEventListener('popstate',queue);
    document.addEventListener('visibilitychange',queue);
    [0,400,1500,3500,8200,13500].forEach(delay=>setTimeout(report,delay));
  }
  ipcRenderer.on('ag-rail:page',(_e,action,key)=>{
    if(location.origin!=='https://gemini.google.com')return;
    if(action==='manage'){manage(key);return}
    if(action==='choose'){choose(key);return}
    if(action==='dismiss'){
      if(task?.id===key&&['menu','opening'].includes(task.phase))finish(task,'closed',true);
      return;
    }
    if(action==='refresh'){last='';report();return}
    if(action==='pick'){
      const el=links.get(key),url=el&&internal(el);
      if(!el?.isConnected||!url||!chat(url)||tokens.get(url.pathname)!==key){report();return}
      if(normal(location.pathname)!==normal(url.pathname))el.click();
      setTimeout(report,200);setTimeout(report,900);
      return;
    }
    if(action==='new'){
      const here=normal(location.pathname);
      if(here==='/app'||here===''){
        document.querySelector('rich-textarea [contenteditable=true],[role=textbox][contenteditable=true]')?.focus();
        return;
      }
      const a=[...(nav?.querySelectorAll('a[href]')||[])].find(el=>{const u=internal(el);return u&&normal(u.pathname)==='/app'});
      if(a)a.click();
      else location.assign((location.pathname.match(/^\/u\/\d+/)?.[0]||'')+'/app');
      setTimeout(report,200);return;
    }
    if(action==='more'){
      const scroll=scrollParent(Array.from(links.values()).pop());
      if(scroll){scroll.scrollTop=scroll.scrollHeight;setTimeout(report,400);setTimeout(report,1200)}
    }
  });
  if(document.readyState==='loading')addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
