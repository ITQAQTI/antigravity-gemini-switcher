const {app,BaseWindow,WebContentsView,session}=require('electron'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.setPath('userData',path.join(__dirname,'title-profile'))
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const file=path.join(__dirname,'title.log');fs.writeFileSync(file,'')
const log=(...a)=>fs.appendFileSync(file,a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')+'\n')
app.on('window-all-closed',()=>{})
app.whenReady().then(async()=>{
 const assets=path.resolve(__dirname,'..','source')
 const {Menu}=require('electron')
 let native=null
 Menu.prototype.popup=function(options){native=this;this.testArgs=options}
 Menu.prototype.closePopup=function(){const m=native;native=null;m?.testArgs.callback?.()}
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
 require(path.join(assets,'inline.js')).mount(win,wc)
 const html='<!doctype html><html><head><meta charset="utf-8"><title>Antigravity</title><style>body{margin:0;color:white;background:#111114}aside{width:256px;height:100vh;display:flex;flex-direction:column;box-sizing:border-box;padding-top:46px}.tools{display:flex;flex-direction:column;padding:0 8px;gap:4px}button,a{text-decoration:none;font:14px "Microsoft YaHei UI",sans-serif;color:white;display:flex;align-items:center;justify-content:start;background:none;border:none;height:32px;padding-left:8px}#conversations{margin-top:13px;flex:1;overflow:auto}#ag-sa-trigger{min-height:48px}main{position:absolute;left:257px;right:8px;top:46px;bottom:8px;background:#080809;}</style></head><body><nav aria-label="Breadcrumb" style="position:fixed;left:265px;height:28px;top:10px;display:flex"><ol style="display:flex;margin:0;padding:0"><li style="display:flex"><button id="oldLabel" onclick="window.renamed=true">工作会话旧标题</button><div id="ag-session-status-pill-host"><button>草稿</button></div></li></ol></nav><div id="ag-v2-mtb-shell" style="position:fixed;top:10px;right:80px;width:400px;height:28px"></div><aside data-testid="sidebar"><div class="tools"><a href="/" data-testid="new-conversation-button">新建会话</a><button data-testid="automations-button">自动化</button><a data-testid="plugins-button">插件</a><div style="height:32px"></div></div><div id="conversations"><div data-testid="conversation-row-sidebar"><a href="/c/test">测试记录</a></div></div><button id="ag-sa-trigger">设置</button></aside><main><input id="draft" value="draft"></main><script>window.nav=0;document.addEventListener("click",e=>{if(e.target.closest("a")){e.preventDefault();window.nav++}})</script></body></html>'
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
 await until(()=>win.contentView.children.length===2,'Gemini was not preloaded before the first click')
 const warm=win.contentView.children[1]
 await until(()=>warm.webContents.getURL()==='https://gemini.google.com/app'&&!warm.webContents.isLoading(),'Gemini did not warm up')
 assert.equal(warm.getVisible(),false)
 assert.equal(warm.webContents.isFocused(),false)
 assert.equal(await query('return document.querySelector("#draft").value'),'draft')
 assert.equal((await shape()).includes('上周的行程'),false)
 log('PASS background preload before any click keeps work visible, no guest focus')
 await point(52,62)
 if (process.argv.includes('--screenshots')) {
   const menu=await wc.capturePage({x:0,y:26,width:256,height:194})
   fs.writeFileSync(path.join(__dirname,'switch.png'),menu.toPNG())
 }
 await point(94,114)
 await until(async()=>(await shape()).includes('上周的行程'),'sidebar not populated')
 const view=win.contentView.children[1],g=view.webContents
 assert.equal(view,warm)
 const read=src=>g.executeJavaScript(src)
 assert(!view.getVisible())
 assert((await shape()).includes('草稿')&&(await shape()).includes('工作会话旧标题'),'list selection changed native title')
 await click('上周的行程')
 await until(()=>view.getVisible()&&g.getURL().endsWith('/one'),'guest failed')
 await read('window.draftEditor=document.querySelector("[contenteditable=true]");draftEditor.textContent="草稿未发送"')

 const label=t=>'管理 Gemini 会话，'+t
 const shows=async t=>(await shape()).includes(t)
 const caption=async t=>until(()=>shows(label(t)),'Missing active title: '+t)
 await caption('上周的行程')
 if (process.argv.includes('--screenshots')) {
   const rail=await wc.capturePage({x:0,y:25,width:256,height:360})
   const title=await wc.capturePage({x:257,y:0,width:215,height:46})
   fs.writeFileSync(path.join(__dirname,'sidebar.png'),rail.toPNG())
   fs.writeFileSync(path.join(__dirname,'heading.png'),title.toPNG())
   await query('const style=document.createElement("style");style.id="preview-light";style.textContent="body{background:#fafafa}body,button,a{color:#202124}";document.head.append(style);document.body.className="theme-light"')
   await until(()=>query('return root.hasAttribute("data-light")'),'light preview not ready')
   await wait(250)
   const light=await wc.capturePage({x:0,y:25,width:256,height:360})
   fs.writeFileSync(path.join(__dirname,'light.png'),light.toPNG())
   await query('document.getElementById("preview-light").remove();document.body.className=""')
   await until(()=>query('return !root.hasAttribute("data-light")'),'dark preview not restored')
   assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 }
 assert(!await shows('工作会话旧标题')&&!await shows('草稿'))
 assert(!await shows('共享记忆'))
 const repeat=async t=>{await click(label(t));await until(()=>native,'missing desktop popup');assert(native.testArgs.window===win)}
 const actions=()=>native.items.filter(i=>i.type!=='separator').map(i=>i.label)
 const choose=async name=>{
  const pick=native.items.find(i=>i.label===name);assert(pick)
  const m=native;pick.click();m.closePopup();await wait(200)
 }
 const dialog=async id=>until(async()=>await read('document.querySelector("[role=dialog][data-chat]")?.dataset.chat')===id,'wrong dialog '+id)
 const cancel=async()=>{await read('document.querySelector("#cancel").click()');await wait(400)}
 await repeat('上周的行程');assert.deepEqual(actions(),['重命名','固定','删除'])
 assert(native.testArgs.x>244&&native.testArgs.y>18&&native.testArgs.y<62)
 native.closePopup();await wait(320)
 assert(!await read('!!document.querySelector(".cdk-overlay-container [role=menu]")'))
 log('PASS native title and status hidden only after actual guest opens. Real menu actions and dismissal')
 await query('let pop=document.createElement("div");pop.id="ag-sidebar-account-popover-host";pop.style="position:fixed;z-index:5000;left:8px;top:300px;width:274px;height:350px";let sr=pop.attachShadow({mode:"open"});sr.innerHTML=\'<div id="ag-sa-popover" style="position:fixed;left:8px;bottom:60px;width:274px;min-width:269px;height:310px;background:#222"><button id="account-work">账号详情</button></div>\';document.body.appendChild(pop)')
 await wait(470)
 assert(view.getVisible(),'account menu exposed work conversation')
 assert(await query('return document.getElementById("ag-sidebar-account-popover-host").shadowRoot.getElementById("ag-sa-popover").getBoundingClientRect().right <= 256'),'account menu clipped')
 assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 await query('document.getElementById("ag-sidebar-account-popover-host").remove()')
 await wait(220);await addSettings()
 await until(()=>!view.getVisible(),'real settings should be above Gemini')
 await dismiss();await until(()=>view.getVisible(),'guest not restored after dialog')
 log('PASS account menu stays within sidebar and keeps Gemini visible. Full settings still on top')
 await click('Gemini');await point(88,164)
 await until(()=>shows('测试记录'),'switch to work list')
 await caption('上周的行程');assert(view.getVisible())
 await repeat('上周的行程');await choose('重命名');await dialog('one')
 await read('document.querySelector("[role=dialog] input").value="改名后的标题";document.querySelector("#save").click()')
 await caption('改名后的标题')
 assert.equal(await query('return !!window.renamed'),false)
 await repeat('改名后的标题');await choose('固定')
 await until(()=>read('chats[0].pinned===true'),'pin')
 await wait(220)
 await repeat('改名后的标题');assert(actions().includes('取消固定'))
 await choose('删除');await dialog('one');await cancel()
 assert.equal(await read('chats.length'),3)
 log('PASS title rename, pin, delete cancellation with work list selected never change the old AG chat')
 await read('chats[1].title=chats[0].title;render();history.pushState({},"","/app/two")')
 await wait(540)
 await repeat('改名后的标题');await choose('重命名');await dialog('two');await cancel()
 await repeat('改名后的标题')
 const old=native.items.find(item=>item.label==='删除')
 await read('history.pushState({},"","/app/three")')
 await caption('周末计划')
 old.click();await wait(350)
 assert(!await read('!!document.querySelector("[role=dialog][data-chat]")'))
 assert(!native)
 assert.equal(await read('chats.length'),3)
 log('PASS duplicate labels, in-page navigation and stale native callback')
 await query('const x=document.querySelector("nav");x.replaceWith(x.cloneNode(true))')
 await wait(200)
 assert(!await shows('工作会话旧标题')&&!await shows('草稿'))
 await caption('周末计划')
 await read('history.pushState({},"","/app")')
 await until(()=>shows('新建 Gemini 会话'),'new session still using old chat title')
 assert(!await shows(label('周末计划')))
 await query('document.querySelector("a[href^=\\"/c/\\"]").click()')
 await until(async()=>!view.getVisible()&&await shows('工作会话旧标题')&&await shows('草稿'),'native title or work status missing')
 assert(!await shows('新建 Gemini 会话'))
 assert.equal(await query('return document.querySelector("#draft").value'),'draft')
 assert.equal(await read('draftEditor.textContent'),'草稿未发送')
 log('PASS new page, rerender, native status restored, both drafts preserved')
 app.quit()
}).catch(e=>{log('FAIL',e.stack);app.exit(1)})
setTimeout(()=>{log('FAIL timeout');app.exit(1)},47000)
