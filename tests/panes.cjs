const {app,BaseWindow,WebContentsView,session}=require('electron'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.setPath('userData',path.join(__dirname,'ui-profile'))
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const file=path.join(__dirname,'panes.log');fs.writeFileSync(file,'')
const log=(...a)=>fs.appendFileSync(file,a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')+'\n')
app.on('window-all-closed',()=>{})
app.whenReady().then(async()=>{
 const assets=path.resolve(__dirname,'..','source')
 const win=new BaseWindow({width:1220,height:818,frame:false,show:false})
 const hub=new WebContentsView({webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,preload:path.join(__dirname,'..','dist','hub.js')}})
 const wc=hub.webContents
 wc.on('console-message',(_,d)=>{if(d.level==='error')log('error',d.message)})
 win.contentView.addChildView(hub)
 hub.setBounds({x:0,y:0,width:1220,height:818})
 {
 // All guest traffic uses local, synthetic HTML in a separate test profile.
 const s=session.fromPartition('persist:ag-gemini-switch')
 let pass=0;
 const usage=()=>'<main><h1>用量限额<span>PRO</span></h1><ul aria-label="用量周期"><li>当前用量<span>已使用 '+(++pass===1?'12':'13')+'%</span><span>重置时间：8:58</span></li><li>每周限额<span>重置时间：12月19日7:58</span><span>已使用 1%</span></li></ul></main>'
 s.protocol.handle('https',request=>new Response(new URL(request.url).pathname.endsWith('/usage')?usage():fs.readFileSync(path.join(__dirname,'rename','fixture.html')),{headers:{'Content-Type':'text/html;charset=utf-8'}}))
 }
 require(path.join(assets,'inline.js')).mount(win,wc,{preload:false})
 const html='<!doctype html><html><head><meta charset="utf-8"><title>Antigravity</title><style>body{margin:0;color:white;background:#111114}aside{width:256px;height:100vh;display:flex;flex-direction:column;box-sizing:border-box;padding-top:46px}.tools{display:flex;flex-direction:column;padding:0 8px;gap:4px}button,a{text-decoration:none;font:14px "Microsoft YaHei UI",sans-serif;color:white;display:flex;align-items:center;justify-content:start;background:none;border:none;height:32px;padding-left:8px}#conversations{margin-top:13px;flex:1;overflow:auto}#ag-sa-trigger{min-height:48px}main{position:absolute;left:257px;right:8px;top:46px;bottom:8px;background:#080809;}</style></head><body><aside data-testid="sidebar"><div class="tools"><a href="/" data-testid="new-conversation-button">新建会话</a><button data-testid="automations-button">自动化</button><a data-testid="plugins-button">插件</a><div style="height:32px"></div></div><div id="conversations"><div data-testid="conversation-row-sidebar"><a href="/c/test">测试记录</a></div></div><button id="ag-sa-trigger">设置</button></aside><main><input id="draft" value="draft"></main><script>window.nav=0;document.addEventListener("click",e=>{if(e.target.closest("a")){e.preventDefault();window.nav++}})</script></body></html>'
 win.setSkipTaskbar(true);win.setIgnoreMouseEvents(true);win.setOpacity(0.01);win.showInactive(); await wc.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html))
 await wait(650)
 const query=code=>wc.executeJavaScript('(()=>{const root=document.querySelector("#ag-inline-side-switch");const el=root&&root.shadowRoot;'+code+'})()')
 const point=async(x,y)=>{
    await wc.executeJavaScript('0')
    const {debugger:dbg}=wc
    if(!dbg.isAttached())dbg.attach('1.3')
    for(const type of ['mousePressed','mouseReleased'])await dbg.sendCommand('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
    await wait(190)
 }
 const shape=async()=>{
   const dbg=wc.debugger
   if(!dbg.isAttached())dbg.attach('1.3')
   const {nodes}=await dbg.sendCommand('Accessibility.getFullAXTree')
   return nodes.filter(n=>!n.ignored&&['button','menuitemradio','group','region','link'].includes(n.role?.value)).map(n=>n.name?.value).filter(n=>n)
 }
 const until=async (fn,text,ms=3300)=>{
  for(const stop=Date.now()+ms;Date.now()<stop;){if(await fn())return;await wait(65)}
  throw Error(text)
 }
 const ax=async()=>(await wc.debugger.sendCommand('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored)
 async function click(name){
  const el=(await ax()).find(n=>n.name?.value===name&&n.role?.value==='button')
  assert(el,'Missing button '+name)
  const {model:{border}}=await wc.debugger.sendCommand('DOM.getBoxModel',{backendNodeId:el.backendDOMNodeId})
  const x=Math.round((border[0]+border[4])/2),y=Math.round((border[1]+border[5])/2)
  await point(x,y)
 }
 await shape()
 if(await query('return document.visibilityState')!=='visible'){win.hide();await wait(110);win.showInactive();await wait(360)}
 const addSettings=()=>query('const node=document.createElement("div");node.className="agy-dialog settings-modal-container";node.setAttribute("role","dialog");node.id="hostSettings";node.style.cssText="position:fixed;z-index:5000;inset:70px 120px;background:#282828";node.innerHTML=\'<button id="settings-apply" onclick="this.dataset.clicked=1">应用设置</button><div id="ag-cm-host-accounts-page"><section id="ag-ac-root"><header>账号与额度</header></section></div>\';document.body.appendChild(node)')
 const dismiss=()=>query('document.getElementById("hostSettings")?.remove()')
 await wait(840)
 assert.equal(win.contentView.children.length,1,'preload opt-out must leave the session idle')
 log('PASS optional on-demand loading')
 await point(52,62);await point(94,114)
 await until(async()=>(await shape()).includes('上周的行程'),'sidebar not populated')
 const view=win.contentView.children[1],g=view.webContents
 const read=src=>g.executeJavaScript(src)
 assert(!view.getVisible())
 await click('上周的行程')
 await until(()=>view.getVisible()&&g.getURL().endsWith('/one'),'guest failed')
 await read('window.draftEditor=document.querySelector("[contenteditable=true]");draftEditor.textContent="草稿未发送"')
 const themeOK=(guest,mode)=>guest.executeJavaScript(
   'document.body.classList.contains("'+mode+'-theme") && getComputedStyle(document.documentElement).colorScheme==="'+mode+'"')
 await until(()=>themeOK(g,'dark'),'initial host theme not reflected in Gemini')
 await query('document.body.classList.add("theme-light")')
 await until(()=>themeOK(g,'light'),'theme changes should not require reloading')
 assert.equal(await query('return root.hasAttribute("data-light")'),true)
 await read('document.body.className="dark-theme extra"')
 await until(()=>themeOK(g,'light'),'Gemini rerender lost host theme')
 assert(await read('document.body.classList.contains("extra")'))
 const {nativeTheme}=require('electron')
 const savedTheme=nativeTheme.themeSource
 await query('document.body.className="";document.body.style.backgroundColor="transparent"')
 for(const mode of ['dark','light']){
   nativeTheme.themeSource=mode
   await until(()=>themeOK(g,mode),'transparent host did not follow the OS '+mode+' theme')
 }
 await query('document.body.className="theme-light";document.body.style.backgroundColor=""')
 nativeTheme.themeSource=savedTheme
 log('PASS transparent host follows the system theme in both directions')
 assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 log('PASS theme follows host and survives guest rerender without reloading the draft')
 await addSettings()
 await until(()=>!view.getVisible(),'BUG: Gemini is still covering Antigravity settings',1050)
 await until(async()=>await query('return !!document.querySelector("#ag-gemini-usage-account")'),'usage missing from settings')
 await wait(150)
 await click('应用设置')
 assert.equal(await query('return document.querySelector("#settings-apply").dataset.clicked'),'1')
 await dismiss()
 await until(()=>view.getVisible(),'Guest did not return')
 assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 assert(g.getURL().endsWith('/one'))
 log('settings click and restore original thread + draft')
 await query('let p=document.createElement("div");p.id="modal-stack";p.setAttribute("aria-modal","true");p.style="position:fixed;inset:120px 180px;background:black";document.body.appendChild(p)')
 await until(()=>!view.getVisible(),'aria-modal still covered')
 await addSettings()
 await query('document.querySelector("#modal-stack").remove()')
 await wait(280);assert.equal(view.getVisible(),false)
 await dismiss();await until(()=>view.getVisible(),'nested modal restore failed')
 log('stacked dialogs')
 await until(async()=>(await ax()).some(n=>n.name?.value?.includes('88%')),'usage not printed')
 assert((await ax()).some(n=>n.name?.value?.includes('99%')))
 await click('刷新 Gemini 额度')
 await until(async()=>(await ax()).some(n=>n.name?.value?.includes('87%')),'refresh not printed')
 await click('查看 Gemini 额度')
 await until(()=>!view.getVisible(),'details failed to hide guest')
 const findDetails=()=>win.contentView.children.find(v=>v.webContents?.getURL().endsWith('/usage')&&v.getVisible())
 await until(()=>!!findDetails(),'usage document not on top')
 await until(()=>themeOK(findDetails().webContents,'light'),'usage page theme missing')
 await query('document.body.className="theme-dark"')
 await until(()=>themeOK(findDetails().webContents,'dark'),'usage page did not update')
 await until(()=>themeOK(g,'dark'),'hidden guest did not follow host')
 assert.equal(await query('return root.hasAttribute("data-light")'),false)
 await click('关闭用量详情')
 await until(()=>view.getVisible(),'closing details failed to restore guest')
 assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 log('Gemini usage readings, refresh and details')
 await click('查看 Gemini 额度')
 await until(()=>!!findDetails(),'missing after reopen')
 for(const type of ['keyDown','keyUp'])await wc.debugger.sendCommand('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
 await until(()=>view.getVisible()&&!findDetails(),'Esc failed to restore guest')
 await query(`const h=document.createElement("div"),m=document.createElement("div");
   h.id="ag-sidebar-account-host";m.id="ag-sidebar-account-popover-host";m.hidden=true;
   m.style.cssText="position:fixed;bottom:30px;left:8px;width:325px;height:100px;background:#222";
   h.attachShadow({mode:"open"}).innerHTML='<button id="ag-sa-trigger">Account</button>';
   m.attachShadow({mode:"open"}).innerHTML='<button id="ag-sa-act-settings">Preferences</button>';
   h.shadowRoot.firstChild.onclick=()=>m.hidden=false;
   m.shadowRoot.firstChild.onclick=()=>{window.requested=true;m.hidden=true};
   document.querySelector("aside").appendChild(h);document.body.appendChild(m)`)
 let captured=false
 g.emit('before-input-event',{preventDefault:()=>captured=true},{type:'keyDown',key:',',code:'Comma',control:true})
 assert(captured)
 await until(()=>query('return !!window.requested'),'shortcut did not reach the host via the account plug-in')
 await until(()=>view.getVisible(),'should restore after account menu')
 await query('document.getElementById("ag-sidebar-account-host").remove();document.getElementById("ag-sidebar-account-popover-host").remove()')
 log('Escape from details and Ctrl+, through the two native shadow roots')
 await query('const rootPet=document.createElement("div");rootPet.id="gemini-neko-pet-root";rootPet.style="position:fixed;bottom:0;right:0;width:112px;height:112px;z-index:2147482800";document.body.appendChild(rootPet);')
 const image=require('electron').nativeImage.createFromBitmap(Buffer.alloc(64,244),{width:4,height:4}).toDataURL()
 await query('const rootPet=document.getElementById("gemini-neko-pet-root");rootPet.innerHTML=\'<button class="gn-avatar-btn" aria-label="Gemini 猫娘挂件"><img class="gn-frame is-active" src="'+image+'"></button><div class="gn-thought-hit"><div class="gn-th-bars">5h 额度</div></div>\';const b=rootPet.firstChild;window.clicks=0;window.moves=0;b.onpointerdown=()=>window.pressed=true;b.onpointerup=()=>{window.clicks++;window.pressed=false;rootPet.classList.toggle("is-bubble-open")};b.onpointermove=()=>{if(window.pressed)window.moves++};b.oncontextmenu=e=>{e.preventDefault();rootPet.classList.toggle("is-panel-open")}')
 const getPet=()=>win.contentView.children.find(x=>x.webContents?.getURL().startsWith('data:text/html')&&x!==hub&&x.getVisible())
 await until(()=>!!getPet(),'no pet overlay')
 const pet=getPet(),pw=pet.webContents
 // WindowStyle Hidden hides the native surface at startup. Reapply showInactive
 // so the child viewport also gets compositor resizes while bubble sizes change.
 win.hide();await wait(120);win.showInactive();
 await wait(280)
 const petState=()=>pw.executeJavaScript('[document.querySelector("img")?.naturalWidth,document.querySelector("#thought")?.hidden,document.querySelector("#thought")?.innerText]')
 assert.equal((await petState())[0],4)
 assert(pet.getBounds().x>1000&&pet.getBounds().y>640)
 const tap=async(right,move=false)=>{
  await until(async()=>Math.abs(await pw.executeJavaScript('innerWidth')-pet.getBounds().width)<2,'pet viewport out of sync')
  const loc=await pw.executeJavaScript('(()=>{let b=document.querySelector("#avatar").getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()')
  if(!pw.debugger.isAttached())pw.debugger.attach('1.3')
  for(const type of ['mousePressed',...(move?['mouseMoved']:[]),'mouseReleased']){
   await pw.debugger.sendCommand('Input.dispatchMouseEvent',{type,button:right?'right':'left',x:loc.x+(move&&type!=='mousePressed'?15:0),y:loc.y,buttons:type==='mouseReleased'?0:right?2:1,clickCount:1})
   await wait(45)
  }
  await wait(230)
 }
 await tap(false)
 await until(async()=>await query('return window.clicks===1'),'pet not clickable')
 await until(async()=>!(await petState())[1],'no thought')
 assert((await petState())[2].includes('87%'))
 await tap(false,true)
 assert((await query('return window.moves'))>0)
 assert.equal(await query('return window.clicks'),2)
 await tap(true)
 await until(()=>!pet.getVisible()&&!view.getVisible(),'pet menu still covered')
 await query('document.querySelector("#gemini-neko-pet-root").classList.remove("is-panel-open")')
 await until(()=>pet.getVisible()&&view.getVisible(),'pet did not return')
 await addSettings();await until(()=>!pet.getVisible()&&!view.getVisible(),'settings behind pet')
 await dismiss();await until(()=>pet.getVisible()&&view.getVisible(),'pet not restored after settings')
 await query('document.querySelector("#gemini-neko-pet-root").remove()')
 await until(()=>!pet.getVisible(),'deleted pet lingering')
 assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 log('PASS pet, drag, native clicks and context menu, settings above both views')
 wc.debugger.detach();win.close();wc.close();app.quit()
}).catch(err=>{log('FAIL',err.stack);app.quit()})
setTimeout(()=>{log('TIMEOUT');app.quit()},36000)
