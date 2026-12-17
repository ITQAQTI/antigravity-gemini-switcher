'use strict';
const {WebContentsView,ipcMain,shell,Menu}=require('electron');
const path=require('node:path');
const HOME='https://gemini.google.com/app';
const ORIGIN='https://gemini.google.com';
const sites=new Set(['gemini.google.com','accounts.google.com','accounts.google.cn','consent.google.com','myaccount.google.com']);
function urlOf(value){
  try{const u=new URL(value);if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password)return u}catch{}
  return null;
}
function belongs(event,wc){
  return !!wc&&!wc.isDestroyed()&&event.sender===wc&&event.senderFrame===wc.mainFrame;
}
function fallback(){
  return 'data:text/html;charset=UTF-8,'+encodeURIComponent('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>body{display:grid;place-content:center;text-align:center;margin:0;height:100vh;background:Canvas;color:CanvasText;color-scheme:light dark;font:14px system-ui}h2{margin:0 0 12px;font-weight:500}p{color:#b3b6ba;margin:0}</style><h2>暂时无法加载 Gemini</h2><p>请检查网络后按 F5 重试。</p></html>');
}
exports.mount=function mount(win,hub,options={}){
  if(!win||!hub||!win.contentView||win.isDestroyed())return;
  const root=win.contentView;
  let disposed=false,guest=null,frame=null,connected=false,shown=false,failed=false;
  let mode='work',active='work',history={state:'loading',rows:[],current:'',more:false},request=null;
  let popup=null,warmTimer=null,appearance='dark',readyToWarm=false;
  const background=()=>appearance==='dark'?'#131314':'#fff';
  function tint(view){
    if(!view||view.webContents.isDestroyed())return;
    const wc=view.webContents;
    view.setBackgroundColor(background());
    if(urlOf(wc.getURL())?.origin===ORIGIN)wc.send('ag-rail:appearance',appearance);
  }
  function watchTheme(view){
    const wc=view.webContents,s=wc.session;
    const id='ag-switcher-palette';
    if(!s.getPreloadScripts().some(p=>p.id===id)){
      s.registerPreloadScript({type:'frame',id,filePath:path.join(__dirname,'palette.js')});
    }
    view.setBackgroundColor(background());
    wc.on('dom-ready',()=>tint(view));
  }
  function warm(){
    if(!readyToWarm||options.preload===false||guest||warmTimer||!alive())return;
    warmTimer=setTimeout(()=>{
      warmTimer=null;
      if(alive()&&!guest&&mode==='work'&&active==='work'&&win.isVisible()&&!win.isMinimized()){
        prepare();
      }
    },900);
  }
  const actions=new Set(['rename','pin','unpin','delete']);
  const names={rename:'重命名',pin:'固定',unpin:'取消固定',delete:'删除'};
  const currentRow=()=>active==='gemini'&&atGemini()&&history.rows.find(row=>row.key===history.current);
  function caption(){
    if(active!=='gemini')return null;
    const row=currentRow();
    if(row)return {key:row.key,title:row.title};
    const path=urlOf(remote()?.getURL())?.pathname||'';
    const fresh=atGemini()&&/^\/(?:u\/\d+\/)?app\/?$/.test(path)&&history.state!=='login';
    return {key:'',title:fresh?'新建 Gemini 会话':history.state==='login'?'登录 Gemini':'Gemini'};
  }
  const alive=()=>!disposed&&!win.isDestroyed()&&!hub.isDestroyed()&&(!options.trusted||options.trusted());
  const remote=()=>guest&&!guest.webContents.isDestroyed()?guest.webContents:null;
  const atGemini=()=>urlOf(remote()?.getURL())?.origin===ORIGIN;
  const surfaces=require('./surfaces.js').connect({
    win,hub,alive,remote,syncView,tint,watchTheme,
    isGemini:()=>mode==='gemini'||active==='gemini',
    canShowPet:()=>shown&&active==='gemini'&&!popup&&atGemini()&&!failed
  });
  function send(){
    if(alive()&&connected)hub.send('ag-rail:state',{mode,active,caption:caption(),history:mode==='gemini'?history:null});
  }
  function layout(){
    if(!alive())return;
    surfaces.position();
    if(!guest||!frame)return;
    const [w,h]=win.getContentSize();
    if(w<70||h<70)return;
    const z=hub.getZoomFactor()||1;
    const x=Math.max(0,Math.min(w-100,Math.round(frame.left*z)));
    const y=Math.max(28,Math.min(h-55,Math.round(frame.top*z)));
    const r=Math.max(0,Math.min(w-x-60,Math.round(frame.right*z)));
    const bottom=Math.max(0,Math.min(h-y-40,Math.round(frame.bottom*z)));
    guest.setBounds({x,y,width:Math.max(1,w-x-r),height:Math.max(1,h-y-bottom)});
  }
  function syncView(){
    if(!alive())return;
    if(!guest){surfaces.paintPet();return}
    const temporary=popup?.phase==='dialog'&&active!=='gemini';
    const visible=connected&&(active==='gemini'||temporary)&&!!frame&&!surfaces.occluded();
    if(shown&&!visible){
      const focused=remote()?.isFocused();
      guest.setVisible(false);shown=false;
      if(focused&&win.isFocused())hub.focus();
    }
    guest.setBackgroundColor(temporary?'#00000000':background());
    if(!shown&&visible){layout();guest.setVisible(true);shown=true}
    surfaces.paintPet();
  }
  function reply(id,phase,options){
    if(alive()&&connected)hub.send('ag-rail:actions',id,phase,options);
  }
  function endPopup(reason='closed',dismiss=false){
    if(!popup)return;
    const old=popup;popup=null;
    clearTimeout(old.timer);clearTimeout(old.closeTimer);
    if(old.native&&!win.isDestroyed())try{old.native.closePopup(win)}catch{}
    if(dismiss&&atGemini())remote()?.send('ag-rail:page','dismiss',old.id);
    if(old.phase==='dialog'){syncView();if(win.isFocused()&&active==='work')hub.focus()}
    surfaces.paintPet();
    reply(old.id,reason);
  }
  function startPopup(data,fromTitle=false){
    if(!data||!Number.isSafeInteger(data.id)||data.id<1)return;
    if(popup&&['choosing','dialog'].includes(popup.phase)){reply(data.id,'busy');return}
    endPopup('closed',true);
    const row=history.rows.find(r=>r.key===data.key);
    if(!atGemini()||!row){reply(data.id,'stale');return}
    if(fromTitle&&(!shown||surfaces.occluded()||row!==currentRow()||data.title!==row.title||
       !Number.isFinite(data.x)||!Number.isFinite(data.y))){reply(data.id,'stale');return}
    popup={id:data.id,key:row.key,title:row.title,phase:'opening',fromTitle,quick:!!data.quick,x:data.x,y:data.y};
    popup.timer=setTimeout(()=>endPopup('unavailable',true),5200);
    remote().send('ag-rail:page','manage',{id:data.id,key:row.key,title:row.title,currentOnly:fromTitle});
  }
  function matchesTitle(job){
    const row=currentRow();
    return shown&&!surfaces.occluded()&&row&&job.key===row.key&&job.title===row.title;
  }
  function openCaptionMenu(job){
    if(!matchesTitle(job))return endPopup('stale',true);
    if(job.quick&&job.options.includes('rename'))return chooseOption({id:job.id,action:'rename'});
    // An OS menu belongs to the window, above both WebContentsViews. A DOM
    // dropdown in the host title bar would be clipped by the guest renderer.
    const entries=[];
    for(const action of actions){
      if(!job.options.includes(action))continue;
      if(action==='delete'&&entries.length)entries.push({type:'separator'});
      entries.push({label:names[action],click:()=>{
        if(popup!==job||job.phase!=='menu')return;
        clearTimeout(job.closeTimer);
        job.native=null;
        chooseOption({id:job.id,action});
      }});
    }
    try{
      const z=hub.getZoomFactor()||1,[width,height]=win.getContentSize();
      const x=Math.max(0,Math.min(width-155,Math.round(job.x*z)));
      const y=Math.max(0,Math.min(height-120,Math.round(job.y*z)));
      job.native=Menu.buildFromTemplate(entries);
      job.native.popup({window:win,x,y,callback:()=>{
        // On Windows the close callback can precede the item click.
        job.closeTimer=setTimeout(()=>{
          if(popup===job&&job.phase==='menu'){job.native=null;endPopup('closed',true)}
        },120);
      }});
    }catch{endPopup('unavailable',true)}
  }
  function chooseOption(data){
    if(!popup||popup.phase!=='menu'||popup.id!==data?.id||!popup.options.includes(data.action))return;
    if(popup.fromTitle&&!matchesTitle(popup))return endPopup('stale',true);
    popup.phase='choosing';
    popup.timer=setTimeout(()=>endPopup('unavailable',true),6000);
    remote()?.send('ag-rail:page','choose',{id:popup.id,action:data.action,temporary:active!=='gemini'});
  }
  function onActions(event,id,phase,options){
    if(!alive()||!belongs(event,remote())||!atGemini()||!popup||popup.id!==id)return;
    if(phase==='menu'&&popup.phase==='opening'&&Array.isArray(options)){
      clearTimeout(popup.timer);
      popup.options=options.filter(k=>actions.has(k)).slice(0,4);
      if(!popup.options.length){endPopup('unavailable',true);return}
      popup.phase='menu';
      if(popup.fromTitle)openCaptionMenu(popup);
      else reply(id,'menu',popup.options);
      return;
    }
    if(phase==='dialog'&&popup.phase==='choosing'){
      clearTimeout(popup.timer);
      popup.phase='dialog';syncView();reply(id,'dialog');
      if(win.isFocused()&&shown)remote()?.focus();
      return;
    }
    if(['stale','closed','unavailable','busy','missing'].includes(phase))endPopup(phase);
  }
  function showPane(next){
    if(!alive())return;
    active=next;
    if(guest){layout();syncView()}
    send();
    if(win.isFocused()&&next==='gemini'&&shown)remote()?.focus();
  }
  function fail(){
    const wc=remote();
    if(!wc||!alive()||failed)return;
    endPopup('unavailable');
    failed=true;request=null;history={state:'error',rows:[],current:'',more:false};
    send();
    wc.loadURL(fallback()).catch(()=>{});
  }
  function load(url=HOME){
    const wc=remote();if(!wc)return;
    failed=false;
    history={state:'loading',rows:[],current:'',more:false};
    send();
    wc.loadURL(url).catch(err=>{if(err.code!=='ERR_ABORTED'&&err.errno!==-3)fail()});
  }
  function prepare(){
    clearTimeout(warmTimer);warmTimer=null;
    if(guest)return;
    guest=new WebContentsView({webPreferences:{
      partition:'persist:ag-gemini-switch',sandbox:true,contextIsolation:true,nodeIntegration:false,
      webSecurity:true,webviewTag:false,allowRunningInsecureContent:false,focusOnNavigation:false,
      devTools:false,preload:path.join(__dirname,'gemini.js')
    }});
    guest.setVisible(false);
    watchTheme(guest);
    guest.setBorderRadius?.(11);
    layout();
    root.addChildView(guest);
    const wc=guest.webContents;
    const safe=value=>sites.has(urlOf(value)?.hostname);
    const guard=(event,value)=>{if(!safe(value))event.preventDefault()};
    wc.on('will-navigate',guard);wc.on('will-redirect',guard);
    wc.setWindowOpenHandler(({url})=>{
      if(!alive()||!shown||!win.isFocused())return{action:'deny'};
      const dest=urlOf(url);
      if(dest&&safe(url))setImmediate(()=>{if(!wc.isDestroyed())wc.loadURL(url).catch(()=>{})});
      else if(dest)shell.openExternal(dest.href).catch(()=>{});
      return {action:'deny'};
    });
    wc.on('render-process-gone',fail);
    wc.on('did-start-navigation',(_e,_url,inPage,main)=>{
      if(main&&!inPage){
        endPopup();history={state:'loading',rows:[],current:'',more:false};send();
      }
    });
    wc.on('did-fail-load',(_e,code,_message,_url,main)=>{if(main&&code!==-3)fail()});
    wc.on('did-navigate',()=>{
      if(failed)return;
      surfaces.signChanged();surfaces.paintPet();
      if(!atGemini()){history={state:'login',rows:[],current:'',more:false};send()}
    });
    wc.on('did-navigate-in-page',(_e,_url,mainFrame)=>{
      if(!mainFrame)return;
      surfaces.signChanged();
      if(atGemini())wc.send('ag-rail:page','refresh');
    });
    wc.on('focus',()=>{if(shown&&connected&&alive())hub.send('ag-rail:guest-focus')});
    wc.on('before-input-event',(e,input)=>{
      if(input.type!=='keyDown'||!shown)return;
      if(input.control&&!input.shift&&!input.alt&&(input.key===','||input.code==='Comma')){
        e.preventDefault();hub.focus();hub.send('ag-rail:settings');return;
      }
      if((input.control&&input.key.toLowerCase()==='r')||input.key==='F5'){
        e.preventDefault();if(failed)load();else wc.reload();
      }
      if(input.alt&&input.key==='ArrowLeft'&&wc.navigationHistory.canGoBack()){
        e.preventDefault();wc.navigationHistory.goBack();
      }
    });
    load();
  }
  function selectMode(next){
    // Sidebar selection never touches the visibility, route or focus of the current page.
    mode=next;
    if(next==='gemini')prepare();
    send();
    if(next==='gemini'&&atGemini())remote()?.send('ag-rail:page','refresh');
  }
  function navigateGemini(action,key){
    prepare();
    showPane('gemini');
    if(failed){load();return}
    if(action==='resume'||!atGemini())return;
    if(action==='new'&&history.state==='loading'){request='new';return}
    if(action==='new'||(action==='pick'&&history.rows.some(r=>r.key===key))){
      remote()?.send('ag-rail:page',action,key);
    }
  }
  function onCommand(event,cmd,data){
    if(!alive()||!belongs(event,hub))return;
    if(cmd==='appearance'&&(data==='dark'||data==='light')){
      appearance=data;tint(guest);surfaces.repaint();syncView();return;
    }
    if(cmd==='sidebar-ready'){readyToWarm=true;warm();return}
    if(surfaces.command(cmd,data))return;
    if(cmd==='box'&&data&&['left','top','right','bottom'].every(k=>Number.isFinite(data[k])&&data[k]>=0&&data[k]<20000)){
      frame=data;layout();
      if(guest&&!shown&&(active==='gemini'||popup?.phase==='dialog'))syncView();
      return;
    }
    if(cmd==='dismiss'){
      if(popup&&data===popup.id&&['opening','menu'].includes(popup.phase))endPopup('closed',true);
      return;
    }
    if(popup&&['dialog','choosing'].includes(popup.phase)){
      if(shown&&win.isFocused())remote()?.focus();
      send();return;
    }
    if(cmd==='title-manage'&&active==='gemini'){startPopup(data,true);return}
    if(mode==='gemini'&&cmd==='manage'){startPopup(data);return}
    if(mode==='gemini'&&cmd==='choose'){chooseOption(data);return}
    if(popup&&['mode','work','pick','new','resume'].includes(cmd))endPopup('closed',true);
    if(cmd==='mode'&&(data==='work'||data==='gemini'))selectMode(data);
    else if(cmd==='work'){if(active!=='work')showPane('work')}
    else if(mode==='gemini'){
      if(['pick','new','resume'].includes(cmd))navigateGemini(cmd,data);
      else if(cmd==='more'&&atGemini())remote()?.send('ag-rail:page','more');
      else if(cmd==='retry'){if(failed)load();else if(atGemini())remote()?.send('ag-rail:page','refresh')}
    }
  }
  function onHistory(event,data){
    if(!alive()||!belongs(event,remote())||!atGemini()||!data||!Array.isArray(data.rows))return;
    const rows=data.rows.slice(0,500).filter(r=>r&&typeof r.key==='string'&&/^row[0-9]+$/.test(r.key)&&typeof r.title==='string')
      .map(r=>({key:r.key,title:r.title.slice(0,240)}));
    history={state:['ready','login','loading','empty'].includes(data.state)?data.state:'loading',rows,
      current:rows.some(r=>r.key===data.current)?data.current:'',more:!!data.more};
    if(popup?.fromTitle&&['opening','menu'].includes(popup.phase)&&!matchesTitle(popup))endPopup('stale',true);
    if(mode==='gemini'||active==='gemini')send();
    if(request&&history.state!=='loading'){request=null;if(active==='gemini')remote()?.send('ag-rail:page','new')}
  }
  function bind(){
    if(!alive())return;
    connected=true;
    if(guest)syncView();
    hub.send('ag-rail:attach-v3');
    send();
    surfaces.ready();
  }
  function leaving(_event,_url,inPage,main){
    if(!main||inPage||!options.trusted)return;
    connected=false;readyToWarm=false;clearTimeout(warmTimer);warmTimer=null;
    if(guest){guest.setVisible(false);shown=false}
    surfaces.reset();
  }
  function close(){
    if(disposed)return;
    disposed=true;clearTimeout(warmTimer);
    surfaces.destroy();
    if(popup){clearTimeout(popup.timer);clearTimeout(popup.closeTimer)}
    ipcMain.off('ag-rail:command',onCommand);
    ipcMain.off('ag-rail:history',onHistory);
    ipcMain.off('ag-rail:actions',onActions);
    win.off('show',warm);win.off('restore',warm);
    win.off('resize',layout);root.off('bounds-changed',layout);
    if(!hub.isDestroyed()){
      hub.off('did-start-navigation',leaving);
      hub.off('did-finish-load',bind);hub.off('dom-ready',bind);hub.off('zoom-changed',layout);hub.off('did-navigate',surfaces.reset);
    }
    if(guest){
      if(!win.isDestroyed())root.removeChildView(guest);
      remote()?.close();guest=null;
    }
  }
  ipcMain.on('ag-rail:command',onCommand);
  ipcMain.on('ag-rail:history',onHistory);
  ipcMain.on('ag-rail:actions',onActions);
  hub.on('did-start-navigation',leaving);
  hub.on('did-navigate',surfaces.reset);
  hub.on('dom-ready',bind);hub.on('did-finish-load',bind);hub.on('zoom-changed',layout);
  win.on('show',warm);win.on('restore',warm);
  win.on('resize',layout);root.on('bounds-changed',layout);win.once('closed',close);
  hub.once('destroyed',close);
  return bind;
};
