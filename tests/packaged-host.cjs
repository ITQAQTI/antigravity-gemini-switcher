'use strict'
// Inside a minimal packaged Electron test host. No real accounts or requests.
const {app,session,BaseWindow,WebContentsView}=require('electron')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const root=process.env.AG_RECOVERY_QA_ROOT
const {windows}=require('./utils.js')
const update=process.env.AG_TEST_UPDATE==='1'
const updater=update?require('electron-updater').autoUpdater:null
app.setPath('userData',path.join(root,'profile'))
const output=path.join(root,'host.log')

const log=s=>fs.appendFileSync(output,s+'\n')
const fail=e=>{log('FAIL '+e);app.exit(1)}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
setTimeout(()=>fail('timeout'),13000)
app.on('window-all-closed',()=>{})
app.whenReady().then(async()=>{
  const page='<style>body{margin:0;background:#111114}aside{width:258px;height:100vh}button{width:218px;height:35px}</style><aside data-testid="sidebar"><button data-testid="new-conversation-button">New chat</button></aside><main><textarea>draft</textarea></main>'
  const html=s=>new Response(s,{headers:{'content-type':'text/html;charset=utf-8'}})
  session.defaultSession.protocol.handle('http',()=>html(page))
  let requests=0
  const guestSession=session.fromPartition('persist:ag-gemini-switch')
  guestSession.protocol.handle('https',request=>{
    requests++
    assert.equal(request.url,'https://gemini.google.com/app')
    return html('<body class="light-theme"><main>Test Gemini</main></body>')
  })
  function create(local){
    const w=new BaseWindow({width:1080,height:700,show:false,frame:false})
    const v=new WebContentsView({webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
    w.contentView.addChildView(v)
    v.setBounds({x:0,y:0,width:1080,height:700})
    w.setOpacity(.01)
    w.setSkipTaskbar(true)
    w.setIgnoreMouseEvents(true)
    w.showInactive()
    const wc=v.webContents
    if(local)windows.set(w,wc)
    wc.on('preload-error',(_event,file,e)=>log('preload error '+path.basename(file)+' '+e.message))
    wc.on('console-message',(_,d)=>{if(d.level==='error')log(d.message.slice(0,140))})
    return {w,wc}
  }
  const {w,wc}=create(true),other=create(false)
  if(process.env.AG_TEST_LEGACY==='1'){
    require('./ag-inline/inline.js').mount(w,wc)
    assert.equal(await require('./ag-inline/restart.js').prepare({}),null)
  }
  const count=contents=>contents.executeJavaScript('document.querySelectorAll("#ag-inline-side-switch").length')
  await Promise.all([wc.loadURL('http://127.0.0.1:43155/'),other.wc.loadURL('http://127.0.0.1:43155/other')])
  await wait(1900)
  assert.equal(require('node:inspector').url(),undefined,'debug listener was not closed')
  assert(!app.commandLine.hasSwitch('inspect'),'startup switch must not be forwarded')
  assert(!app.commandLine.hasSwitch('inspect-publish-uid'))
  assert.equal(await count(wc),1,'one switcher on local Hub')
  assert.equal(await count(other.wc),0,'foreign window not eligible')
  assert.equal(await wc.executeJavaScript('document.querySelector("textarea").value'),'draft')
  const warm=process.env.AG_TEST_WARM==='1'
  assert.equal(requests,warm?1:0,'preload request count')
  if(warm){
    const guest=w.contentView.children[1]
    assert(!guest.getVisible())
    assert(await guest.webContents.executeJavaScript('document.body.classList.contains("dark-theme")'))
  }
  wc.reload()
  await wait(1400)
  assert.equal(await count(wc),1)
  assert.equal(requests,warm?1:0,'reloading the hub must reuse the guest')
  if(update&&!process.argv.includes('--updated')){
    updater.quitAndInstall(true,true)
    assert.equal(updater.forceRun,true,'leave silent installs alone')
    updater.quitAndInstallCalled=false
    updater.downloadedUpdateHelper.downloadedFileInfo.isAdminRightsRequired=true
    updater.quitAndInstall(false,true)
    assert.equal(updater.forceRun,true,'leave elevated installs alone')
    updater.quitAndInstallCalled=false
    updater.downloadedUpdateHelper.downloadedFileInfo.isAdminRightsRequired=false
    updater.quitAndInstall(false,true)
    assert.deepEqual(updater.args,[false,true],'preserve the interactive updater')
    assert.equal(updater.forceRun,false,'the companion needs to own this relaunch')
    assert.equal(updater.autoRunAppAfterInstall,true,'restore the original updater setting')
    log('handoff')
    app.exit(0)
    return
  }
  if(update)log('PASS resumed through launcher')
  log('PASS isolated host, one eligible Hub, no debug listener, '+(warm?'warm':'on-demand')+' and reload')
  app.exit(0)
}).catch(fail)
