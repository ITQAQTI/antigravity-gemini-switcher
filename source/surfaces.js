'use strict';
const {ipcMain,WebContentsView}=require('electron');
const path=require('node:path');
const ORIGIN='https://gemini.google.com';
function usageURL(url){
  try{
    const u=new URL(url);
    if(u.origin===ORIGIN&&!u.username&&!u.password&&/^\/(?:u\/\d+\/)?usage\/?$/.test(u.pathname))return u;
  }catch{}
}
function matches(event,wc){
  return wc&&!wc.isDestroyed()&&event.sender===wc&&event.senderFrame===wc.mainFrame;
}
function cleanPeriod(value){
  if(!value||!Number.isFinite(value.remaining)||value.remaining<0||value.remaining>100)return null;
  const reset=typeof value.reset==='string'&&value.reset.length<=48&&!/[<>@\r\n]/.test(value.reset)?value.reset:'';
  return {remaining:value.remaining,reset};
}
function rect(win,hub,r){
  if(!r||!['x','y','width','height'].every(k=>Number.isFinite(r[k])&&Math.abs(r[k])<30000))return;
  const [w,h]=win.getContentSize(),z=hub.getZoomFactor()||1;
  if(w<100||h<100)return;
  const x=Math.max(0,Math.round(r.x*z)),y=Math.max(0,Math.round(r.y*z));
  const width=Math.min(w-x,Math.round(r.width*z)),height=Math.min(h-y,Math.round(r.height*z));
  if(width<5||height<5)return;
  return {x,y,width,height};
}
exports.connect=function connect({win,hub,alive,remote,syncView,tint,watchTheme,isGemini,canShowPet}){
  const root=win.contentView;
  let usage=null,detail=null,attached=false,live=false,waiting=false,deadline=0,release=0;
  let fetched=0,lastTry=0,account='',snapshot=null,blocked=false,seen=false;
  const send=(name,...args)=>{if(alive())hub.send('ag-rail:'+name,...args)};
  const getPrefix=()=>{
    try{
      const u=new URL(remote()?.getURL());
      if(u.origin===ORIGIN)return u.pathname.match(/^\/u\/\d+(?=\/)/)?.[0]||'';
    }catch{}
    return account;
  };
  function publish(status){
    send('usage',{status,stamp:fetched,data:snapshot});
    paintPet();
  }
  function retire(){
    clearTimeout(release);clearTimeout(deadline);
    const v=usage;usage=null;live=false;waiting=false;
    if(!v)return;
    if(attached&&!win.isDestroyed())root.removeChildView(v);
    attached=false;
    if(!v.webContents.isDestroyed())v.webContents.close();
  }
  function releaseSoon(){
    clearTimeout(release);
    if(!detail&&!waiting)release=setTimeout(()=>{if(!detail&&!waiting)retire()},45000);
  }
  function positionUsage(){
    if(!detail||!usage||!live||!alive())return;
    const frame=rect(win,hub,detail);
    if(!frame)return;
    if(!attached){root.addChildView(usage);attached=true}
    usage.setBounds(frame);usage.setVisible(true);
  }
  function showDetails(r){
    if(!rect(win,hub,r))return;
    clearTimeout(release);detail=r;syncView();
    if(!usage||!live)refresh(true);
    positionUsage();
  }
  function closeDetails(){
    if(!detail)return;
    detail=null;
    if(usage)usage.setVisible(false);
    syncView();releaseSoon();
    if(win.isFocused())hub.focus();
    send('close-usage');
  }
  function fail(status){
    clearTimeout(deadline);waiting=false;live=false;
    if(status==='login'){snapshot=null;fetched=0}
    if(usage&&detail)usage.setVisible(false);
    publish(status);releaseSoon();
  }
  function createUsage(){
    const v=usage=new WebContentsView({webPreferences:{
      partition:'persist:ag-gemini-switch',sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,
      devTools:false,webviewTag:false,focusOnNavigation:false,backgroundThrottling:false,preload:path.join(__dirname,'usage.js')
    }});
    v.setVisible(false);v.setBounds({x:0,y:0,width:1120,height:760});watchTheme(v);v.setBorderRadius?.(13);
    const wc=v.webContents;
    wc.setWindowOpenHandler(()=>({action:'deny'}));
    const limit=(event,value)=>{
      const url=typeof event.url==='string'?event.url:value;
      if(event.isMainFrame===false||usageURL(url))return;
      event.preventDefault();
      if(usage===v&&waiting)fail(/^https:\/\/accounts\.google\.com\//i.test(url)?'login':'unavailable');
    };
    wc.on('will-navigate',limit);wc.on('will-redirect',limit);
    wc.on('render-process-gone',()=>{if(usage===v){fail('error');retire()}});
    wc.on('did-finish-load',()=>{
      if(usage!==v||!alive())return;
      if(usageURL(wc.getURL())){live=true;if(detail)positionUsage()}
      else if(waiting)fail('login');
    });
    wc.on('before-input-event',(e,input)=>{
      if(detail&&input.type==='keyDown'&&input.key==='Escape'){e.preventDefault();closeDetails()}
      if(detail&&input.type==='keyDown'&&(input.key==='F5'||(input.control&&input.key.toLowerCase()==='r'))){
        e.preventDefault();refresh(true);
      }
    });
    return v;
  }
  function refresh(force=false){
    if(!alive())return;
    const prefix=getPrefix();
    if(account!==prefix){retire();snapshot=null;fetched=0;lastTry=0;account=prefix}
    if(waiting||(!force&&Date.now()-lastTry<(snapshot?150000:25000)))return;
    waiting=true;lastTry=Date.now();clearTimeout(release);clearTimeout(deadline);
    const v=usage||createUsage();
    publish('loading');
    deadline=setTimeout(()=>{
      if(!waiting||usage!==v)return;
      if(detail&&live){waiting=false;publish('unknown');return}
      fail(live?'unknown':'error');
    },17000);
    const url=ORIGIN+account+'/usage';
    v.webContents.loadURL(url).catch(err=>{
      if(usage===v&&waiting&&err.code!=='ERR_ABORTED'&&err.errno!==-3)fail('error');
    });
  }
  function read(e,data){
    if(!usage||!alive()||!matches(e,usage.webContents)||!usageURL(usage.webContents.getURL()))return;
    const current=cleanPeriod(data?.current),week=cleanPeriod(data?.week);
    if(!current&&!week)return;
    clearTimeout(deadline);waiting=false;live=true;
    snapshot={current,week,tier:['PLUS','PRO','ULTRA','FREE'].includes(data.tier)?data.tier:''};
    fetched=Date.now();publish('ready');positionUsage();releaseSoon();
  }
  function check(){
    if(!alive()||win.isMinimized?.()||!win.isFocused())return;
    if(detail||seen||isGemini())refresh();
  }
  function signChanged(){
    if(account!==getPrefix()){retire();snapshot=null;fetched=0;lastTry=0;publish('loading')}
    if(seen||isGemini())refresh();
  }
  const timer=setInterval(check,40000);
  win.on('focus',check);ipcMain.on('ag-rail:reading',read);
  function command(cmd,data){
    if(cmd==='overlay'){
      blocked=!!data;syncView();return true;
    }
    if(cmd==='usage-visible'){seen=!!data;if(seen)refresh();return true}
    if(cmd==='usage-refresh'){refresh(true);return true}
    if(cmd==='usage-show'){showDetails(data);return true}
    if(cmd==='usage-close'){closeDetails();return true}
    if(cmd==='pet'){setPet(data);return true}
    return false;
  }
  // The companion renderer is local, transparent and has no network or navigation.
  let pet=null,petReady=false,model=null,petShown=false,skin='',imgKey='',lastPaint='';
  function dropPet(){
    const v=pet;pet=null;petReady=false;petShown=false;lastPaint='';
    if(v){
      if(!win.isDestroyed())root.removeChildView(v);
      if(!v.webContents.isDestroyed())v.webContents.close();
    }
  }
  function createPet(){
    const v=pet=new WebContentsView({webPreferences:{
      sandbox:true,nodeIntegration:false,contextIsolation:true,transparent:true,webSecurity:true,webviewTag:false,
      devTools:false,focusOnNavigation:false,preload:path.join(__dirname,'pet.js')
    }});
    v.setVisible(false);v.setBackgroundColor('#00000000');
    const wc=v.webContents;
    wc.setWindowOpenHandler(()=>({action:'deny'}));
    const guard=e=>e.preventDefault();
    wc.on('will-navigate',guard);wc.on('will-redirect',guard);
    wc.once('render-process-gone',()=>{if(v===pet){dropPet();send('pet-on',false)}});
    wc.once('did-finish-load',()=>{
      if(pet!==v||!alive())return;
      petReady=true;root.addChildView(v);
      wc.setZoomFactor(hub.getZoomFactor()||1);
      paintPet(true);
    });
    const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'"><title>桌宠</title><body></body></html>';
    wc.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html)).catch(()=>{if(pet===v)dropPet()});
  }
  function setPet(data){
    if(!data){model=null;skin='';imgKey='';paintPet();return}
    const {x,y,width,height,opacity,pose,side,top,bubble,source,key,scale}=data;
    if(!rect(win,hub,data)||width<36||width>240||height<36||height>240)return;
    if(typeof source==='string'&&source.length<8000000&&/^data:image\/(?:png|webp|gif|jpeg|avif);base64,/i.test(source)){
      skin=source;imgKey=key;
    }
    if(!skin||key!==imgKey)return;
    model={x,y,width,height,scale,opacity,pose,side,top,bubble,key};
    paintPet(!!source);
  }
  function paintPet(force=false){
    if(!alive())return;
    const allowed=!!model&&!blocked&&!detail&&canShowPet();
    if(!allowed){
      if(petShown){pet?.setVisible(false);petShown=false;send('pet-on',false)}
      return;
    }
    if(!pet){createPet();return}
    if(!petReady||pet.webContents.isDestroyed())return;
    const z=hub.getZoomFactor()||1,[winW,winH]=win.getContentSize();
    if(winW<200||winH<160)return;
    if(Math.abs(pet.webContents.getZoomFactor()-z)>.001)pet.webContents.setZoomFactor(z);
    const cfg={...model};
    const pad=4,bw=Math.min(240,Math.round(206*(cfg.scale||1))),bh=Math.round(bw*.54);
    const extra=cfg.bubble?bh+13:0;
    const width=Math.min(winW/z,Math.max(cfg.width+pad*2,cfg.bubble?bw+pad*2:0));
    const height=cfg.height+extra+pad;
    const x=Math.min(Math.max(0,cfg.x+(cfg.side?-pad:cfg.width-width+pad)),Math.max(0,winW/z-width));
    const y=Math.min(Math.max(0,cfg.y-(cfg.top?0:extra+pad)),Math.max(0,winH/z-height));
    const b=rect(win,hub,{x,y,width,height});
    if(!b)return;
    const r=remote();
    cfg.left=Math.max(0,Math.round(cfg.x-x));cfg.up=Math.max(0,Math.round(cfg.y-y));
    cfg.bw=bw;cfg.bh=bh;
    if(cfg.bubble?.kind==='quota'&&snapshot)cfg.bubble={kind:'quota',now:snapshot.current?.remaining,week:snapshot.week?.remaining};
    const painted=JSON.stringify([cfg,b]);
    if(force||!petShown||lastPaint!==painted){
      pet.setBounds(b);
      if(force||!petShown)cfg.source=skin;
      pet.webContents.send('ag-rail:draw-pet',cfg);
      lastPaint=painted;
    }
    if(!petShown&&r){pet.setVisible(true);petShown=true;send('pet-on',true)}
  }
  function petEvent(e,kind,a,b){
    if(!alive()||!petShown||!model||!matches(e,pet?.webContents))return;
    if(!['down','move','up','cancel','context','bubble','enter','leave'].includes(kind))return;
    const q=pet.getBounds(),z=hub.getZoomFactor()||1;
    if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>20000||Math.abs(b)>20000)return;
    send('pet-event',kind,a+q.x/z,b+q.y/z);
  }
  ipcMain.on('ag-rail:pet-input',petEvent);
  function destroy(){
    clearInterval(timer);
    ipcMain.off('ag-rail:reading',read);ipcMain.off('ag-rail:pet-input',petEvent);
    win.off('focus',check);
    retire();dropPet();
  }
  function ready(){
    if(fetched||waiting)publish(waiting?'loading':'ready');
    if(petShown)send('pet-on',true);
  }
  function reset(){blocked=false;seen=false;detail=null;usage?.setVisible(false);model=null;paintPet();syncView()}
  return {command,ready,reset,signChanged,destroy,repaint:()=>tint(usage),occluded:()=>blocked||!!detail,
    position(){positionUsage();paintPet()},paintPet};
};
